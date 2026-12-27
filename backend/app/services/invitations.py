"""An invitation to a team, from sending it to joining by it (CHT-2491).

The rules are here: who can be invited, what accepting one takes, and who
may be handed a code for one. ``TeamService`` stores what is decided. The
routes check that the caller may ask, and put each refusal into HTTP. One
question is asked here: whether a mailed code may verify the account's
address, because only here is it known that a code is a mailed one.
"""
from __future__ import annotations

import logging

from app.auth.authorize import authorize
from app.config import get_settings
from app.db.transactions import atomic
from app.enums import TeamActivityAction
from app.oxyde_models.email_verification import OxydeEmailVerificationCode
from app.oxyde_models.team import OxydeTeam, OxydeTeamInvitation, OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.schemas.team import TeamInvitationCreate
from app.services.email_service import EmailService
from app.services.email_verification_service import (
    CODE_NOT_NEEDED, INVALID_CODE_MESSAGE, EmailVerificationService, VerificationRefused,
)
from app.services.handle_changes import HandleWatch, take_writer_lock
from app.services.team_service import InvitationRefused, TeamService
from app.services.user_service import UserService
from app.utils.email_address import same_email

logger = logging.getLogger(__name__)

# What a VerificationRefused is made of.
EMAIL_UNVERIFIED = (
    403, "email_unverified",
    "Verify your email address before accepting an invitation: "
    "run `chaotic auth verify-email`, then accept again.",
)
INVITATION_CODE_STALE = (
    400, "invitation_code_expired",
    "The code a team admin gave you for this invitation has expired, been used up "
    "or been replaced. Ask the admin for a new one.",
)
INVALID_CODE = (400, "invalid_verification_code", INVALID_CODE_MESSAGE)
NOT_WAITING = (
    409, "no_verification_requested",
    "No unverified account with the invited address has asked for a verification code "
    "since this invitation was created (within the last 24 hours). Ask the invitee to "
    "sign up and request one (on the invitation page, or with `chaotic auth "
    "verify-email`); if it doesn't arrive, issue the code then. An invitee whose "
    "address is already verified can accept without one.",
)
AMBIGUOUS_ACCOUNT = (
    409, "ambiguous_account",
    "More than one account has the invited address (differing only in "
    "case). Ask the server's operator to remove the one that is not the invitee's.",
)


class AlreadyMember(Exception):
    """The invited address is a member's."""


class InvitationPending(Exception):
    """The address already has a live invitation to the team."""

    def __init__(self, invitation_id: str):
        self.invitation_id = invitation_id
        super().__init__(invitation_id)


async def invite(
    team: OxydeTeam, invitation_in: TeamInvitationCreate, sender: OxydeUser,
) -> tuple[OxydeTeamInvitation, str, bool]:
    """Invite an address and mail it the link. Returns the invitation, its
    accept link, and whether an email with it is on its way.

    Raises AlreadyMember, InvitationPending, or MembershipChanged when the
    sender may no longer send it."""
    teams = TeamService()
    async with atomic():
        # Checked under the lock: two sent together would both pass (CHT-2599).
        await take_writer_lock()
        # Already a member? Every account at the address, ignoring case: an
        # older database can hold two that differ only in case (left without
        # email_folded by migration 0034), and the address is a member if
        # either account is (CHT-1804).
        for account in await UserService().find_by_email_ignoring_case(invitation_in.email):
            if await teams.get_member(team.id, account.id):
                raise AlreadyMember

        # One live invitation per (team, address) (CHT-1265 review F5): with
        # two, accepting used up both and silently applied whichever role
        # the first claim carried. Cancel the old one to send another; the
        # refusal says so, with the id to cancel, since the usual reason to
        # invite again is that the first email never arrived (CHT-1824).
        pending = await teams.get_live_invitation(team.id, invitation_in.email)
        if pending:
            raise InvitationPending(pending.id)

        invitation = await teams.create_invitation(team, invitation_in, sender)

    # CHT-1251: the invitation token is otherwise undeliverable without DB
    # access (TeamInvitationResponse deliberately omits it) -- email the
    # accept link. send_invitation_email itself only schedules a
    # fire-and-forget task (never blocks, never raises in normal
    # operation) -- this try/except is the fail-soft backstop for that
    # dispatch call itself, so the invitation create can never 500 on
    # email trouble.
    accept_url = f"{get_settings().app_base_url.rstrip('/')}/invite/{invitation.token}"
    email = EmailService()
    dispatched = False
    try:
        email.send_invitation_email(
            invitation_in.email,
            team_name=team.name,
            role=invitation_in.role.value,
            invited_by_name=sender.name,
            accept_url=accept_url,
        )
        dispatched = True
    except Exception:
        logger.exception("Failed to dispatch invitation email for team=%s", team.id)
    # Without SMTP the send above only logs that it skipped.
    return invitation, accept_url, dispatched and email.is_configured()


async def accept(token: str, user: OxydeUser, code: str | None) -> OxydeTeamMember | None:
    """Join the team ``token`` invites to. None if there is no such
    invitation, or it can no longer be accepted.

    Raises VerificationRefused when the account's address has to be
    verified first and ``code`` doesn't do that, and InvitationRefused
    when the invitation is not for this account or can't give its role; and
    PolicyDenied when a mailed ``code`` would verify the address and the
    credential may not do that, so it needs somebody asking."""
    teams = TeamService()
    invitation = await teams.get_valid_invitation_by_token(token)
    if invitation is None:
        return None

    # CHT-1790: signup takes any address on trust, so with SMTP configured
    # the account must have proved it receives mail at its address. Checked
    # before the email match, so an unverified account gets this same
    # answer whichever address it has and cannot use the mismatch 403 to
    # guess the invitee's. Without SMTP nothing can verify an address and
    # the invitation link (handed over by hand) is the only delivery path,
    # so the token itself stays the credential, as before.
    if EmailService().is_configured() and user.email_verified_at is None:
        await _get_past_the_gate(invitation, user, code)

    # Ignoring case (CHT-1789): an address's case is not part of whose it is.
    if not same_email(invitation.email, user.email):
        raise InvitationRefused("Invitation is for a different email")

    # Joining can move @handles; whoever loses one is told (CHT-1778).
    # The writer lock first, so the snapshots bracket this join alone.
    refused = None
    async with atomic():
        await take_writer_lock()
        watch = await HandleWatch.start([await teams.get_by_id(invitation.team_id)])
        try:
            member = await teams.accept_invitation(invitation, user)
        except InvitationRefused as e:
            # Caught inside: the invitation it voided must commit.
            refused, member = e, None
        if member is not None:
            await watch.finish(subject=user, actor=user)
    if refused is not None:
        raise refused
    # None: accepted, declined or revoked by someone else meanwhile.
    return member


async def _get_past_the_gate(invitation: OxydeTeamInvitation, user: OxydeUser, code: str | None) -> None:
    """Spend ``code``: the one an admin issued for this invitation, or else
    a mailed one, which verifies the address."""
    if not code:
        raise VerificationRefused(*EMAIL_UNVERIFIED)
    verification = EmailVerificationService()
    # The admin's code vouches for this invitation and this account
    # only; nothing about the address is recorded (PR #446 review 1).
    # While one is live, only it is checked, so a wrong try costs one
    # of its attempts and never counts against the address's daily
    # failure cap; with none, the code can only be a mailed one.
    redeemed = await verification.redeem_for_invitation(user, invitation.id, code)
    if redeemed == "wrong":
        raise VerificationRefused(*INVALID_CODE)
    if redeemed == "stale":
        # Not tried as a mailed code: that would spend a mailed code's
        # attempt on what is almost surely the admin's old code.
        raise VerificationRefused(*INVITATION_CODE_STALE)
    if redeemed == "none":
        await authorize("account.manage")  # it verifies the account's address
        await verification.confirm(user, code)


async def issue_code(
    invitation: OxydeTeamInvitation, admin_id: str,
) -> tuple[str, OxydeEmailVerificationCode, OxydeUser]:
    """Make a code with which the invitee can accept without a verified
    address (CHT-1828). Returns it with its row and the account it is for.
    The invitation is one that can still be accepted, and ``admin_id`` an
    admin of its team: the caller has checked.
    Raises VerificationRefused."""
    verification = EmailVerificationService()
    if not verification.email.is_configured():
        raise VerificationRefused(*CODE_NOT_NEEDED)
    account = await _who_is_waiting(invitation, verification)
    # The code and its row in the team's log commit together (CHT-1845).
    async with atomic():
        code, row = await verification.issue_for_invitation(
            account, invitation.id, invitation.team_id, invitation.email,
        )
        await TeamService().record_activity(
            invitation.team_id, TeamActivityAction.VERIFICATION_CODE_ISSUED, actor_id=admin_id,
            target_user_id=account.id, invitation_id=invitation.id, email=invitation.email,
        )
    return code, row, account


async def _who_is_waiting(invitation: OxydeTeamInvitation, verification: EmailVerificationService) -> OxydeUser:
    """The one account a code for ``invitation`` may be for."""
    # People only: an agent account has no mailbox and cannot accept.
    # And only an unverified account that asked for a mailed code itself
    # since this invitation was created, which is what a stuck invitee
    # has done: anyone can make a team and
    # invite any address, so without this the answer would describe any
    # account (PR #446 self-review F1). With no account, the same query
    # runs for nobody, so both paths do the same work (review 6).
    accounts = [
        u for u in await UserService().find_by_email_ignoring_case(invitation.email)
        if not u.is_agent and u.is_active
    ]
    eligible = []
    for account in accounts or [None]:
        asked = await verification.asked_recently(
            account.id if account else "", invitation.email, invitation.created_at,
        )
        if account is not None and asked and account.email_verified_at is None:
            eligible.append(account)
    if not eligible:
        raise VerificationRefused(*NOT_WAITING)
    if len(eligible) > 1:
        # Only on a database older than case-insensitive signup (CHT-1790):
        # which one is the invitee's is for the operator to sort out.
        raise VerificationRefused(*AMBIGUOUS_ACCOUNT)
    return eligible[0]
