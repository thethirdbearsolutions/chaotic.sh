"""What a PATCH body says about a field (CHT-2474).

Left out, a field keeps its value. A value sets it. An explicit null
clears it, if it can be empty. A field that can't be (``never_empty``)
keeps its value: older clients send every field they know, with null for
"not set". Dropped from ``model_fields_set`` here, such a null reads
everywhere after as a field that was not sent.
"""
from typing import ClassVar

from pydantic import BaseModel, model_validator


class PartialUpdate(BaseModel):
    never_empty: ClassVar[frozenset[str]] = frozenset()

    @model_validator(mode="after")
    def _null_leaves_what_cannot_be_empty(self):
        for field in self.never_empty & self.model_fields_set:
            if getattr(self, field) is None:
                self.model_fields_set.discard(field)
        return self
