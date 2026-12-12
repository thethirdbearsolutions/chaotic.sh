var mC=Object.defineProperty;var fC=(tn,Ue,Gn)=>Ue in tn?mC(tn,Ue,{enumerable:!0,configurable:!0,writable:!0,value:Gn}):tn[Ue]=Gn;var ue=(tn,Ue,Gn)=>fC(tn,typeof Ue!="symbol"?Ue+"":Ue,Gn);(function(){"use strict";var Lp;function tn(){return{async:!1,breaks:!1,extensions:null,gfm:!0,hooks:null,pedantic:!1,renderer:null,silent:!1,tokenizer:null,walkTokens:null}}var Ue=tn();function Gn(e){Ue=e}var js={exec:()=>null};function ee(e,t=""){let n=typeof e=="string"?e:e.source;const i={replace:(s,o)=>{let a=typeof o=="string"?o:o.source;return a=a.replace(Ge.caret,"$1"),n=n.replace(s,a),i},getRegex:()=>new RegExp(n,t)};return i}var Ge={codeRemoveIndent:/^(?: {1,4}| {0,3}\t)/gm,outputLinkReplace:/\\([\[\]])/g,indentCodeCompensation:/^(\s+)(?:```)/,beginningSpace:/^\s+/,endingHash:/#$/,startingSpaceChar:/^ /,endingSpaceChar:/ $/,nonSpaceChar:/[^ ]/,newLineCharGlobal:/\n/g,tabCharGlobal:/\t/g,multipleSpaceGlobal:/\s+/g,blankLine:/^[ \t]*$/,doubleBlankLine:/\n[ \t]*\n[ \t]*$/,blockquoteStart:/^ {0,3}>/,blockquoteSetextReplace:/\n {0,3}((?:=+|-+) *)(?=\n|$)/g,blockquoteSetextReplace2:/^ {0,3}>[ \t]?/gm,listReplaceTabs:/^\t+/,listReplaceNesting:/^ {1,4}(?=( {4})*[^ ])/g,listIsTask:/^\[[ xX]\] /,listReplaceTask:/^\[[ xX]\] +/,anyLine:/\n.*\n/,hrefBrackets:/^<(.*)>$/,tableDelimiter:/[:|]/,tableAlignChars:/^\||\| *$/g,tableRowBlankLine:/\n[ \t]*$/,tableAlignRight:/^ *-+: *$/,tableAlignCenter:/^ *:-+: *$/,tableAlignLeft:/^ *:-+ *$/,startATag:/^<a /i,endATag:/^<\/a>/i,startPreScriptTag:/^<(pre|code|kbd|script)(\s|>)/i,endPreScriptTag:/^<\/(pre|code|kbd|script)(\s|>)/i,startAngleBracket:/^</,endAngleBracket:/>$/,pedanticHrefTitle:/^([^'"]*[^\s])\s+(['"])(.*)\2/,unicodeAlphaNumeric:/[\p{L}\p{N}]/u,escapeTest:/[&<>"']/,escapeReplace:/[&<>"']/g,escapeTestNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/,escapeReplaceNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,unescapeTest:/&(#(?:\d+)|(?:#x[0-9A-Fa-f]+)|(?:\w+));?/ig,caret:/(^|[^\[])\^/g,percentDecode:/%25/g,findPipe:/\|/g,splitPipe:/ \|/,slashPipe:/\\\|/g,carriageReturn:/\r\n|\r/g,spaceLine:/^ +$/gm,notSpaceStart:/^\S*/,endingNewline:/\n$/,listItemRegex:e=>new RegExp(`^( {0,3}${e})((?:[	 ][^\\n]*)?(?:\\n|$))`),nextBulletRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`),hrRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}((?:- *){3,}|(?:_ *){3,}|(?:\\* *){3,})(?:\\n+|$)`),fencesBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}(?:\`\`\`|~~~)`),headingBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}#`),htmlBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}<(?:[a-z].*>|!--)`,"i")},Ny=/^(?:[ \t]*(?:\n|$))+/,Oy=/^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/,Hy=/^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}\1[~`]* *(?=\n|$)|$)/,Ps=/^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/,Fy=/^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/,Fl=/(?:[*+-]|\d{1,9}[.)])/,Fp=/^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?!\s*?\n|bull |blockCode|fences|blockquote|heading|html|table))+?)\n {0,3}(=+|-+) *(?:\n+|$)/,Up=ee(Fp).replace(/bull/g,Fl).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}/).replace(/html/g,/ {0,3}<[^\n>]+>\n/).replace(/\|table/g,"").getRegex(),Uy=ee(Fp).replace(/bull/g,Fl).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}/).replace(/html/g,/ {0,3}<[^\n>]+>\n/).replace(/table/g,/ {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).getRegex(),Ul=/^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table| +\n)[^\n]+)*)/,Gy=/^[^\n]+/,Gl=/(?!\s*\])(?:\\.|[^\[\]\\])+/,zy=ee(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<.*?>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label",Gl).replace("title",/(?:"(?:\\"?|[^"\\])*"|'[^'\n]*(?:\n[^'\n]+)*\n?'|\([^()]*\))/).getRegex(),Vy=ee(/^( {0,3}bull)([ \t][^\n]+?)?(?:\n|$)/).replace(/bull/g,Fl).getRegex(),ka="address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul",zl=/<!--(?:-?>|[\s\S]*?(?:-->|$))/,Ky=ee("^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n+|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>\\n*|$)|<![A-Z][\\s\\S]*?(?:>\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>\\n*|$)|</?(tag)(?: +|\\n|/?>)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!script|pre|style|textarea)([a-z][\\w-]*)(?:attribute)*? */?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</(?!script|pre|style|textarea)[a-z][\\w-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))","i").replace("comment",zl).replace("tag",ka).replace("attribute",/ +[a-zA-Z:_][\w.:-]*(?: *= *"[^"\n]*"| *= *'[^'\n]*'| *= *[^\s"'=<>`]+)?/).getRegex(),Gp=ee(Ul).replace("hr",Ps).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("|lheading","").replace("|table","").replace("blockquote"," {0,3}>").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",ka).getRegex(),Wy=ee(/^( {0,3}> ?(paragraph|[^\n]*)(?:\n|$))+/).replace("paragraph",Gp).getRegex(),Vl={blockquote:Wy,code:Oy,def:zy,fences:Hy,heading:Fy,hr:Ps,html:Ky,lheading:Up,list:Vy,newline:Ny,paragraph:Gp,table:js,text:Gy},zp=ee("^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr",Ps).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("blockquote"," {0,3}>").replace("code","(?: {4}| {0,3}	)[^\\n]").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",ka).getRegex(),Yy={...Vl,lheading:Uy,table:zp,paragraph:ee(Ul).replace("hr",Ps).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("|lheading","").replace("table",zp).replace("blockquote"," {0,3}>").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",ka).getRegex()},Qy={...Vl,html:ee(`^ *(?:comment *(?:\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1> *(?:\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?> *(?:\\n{2,}|\\s*$))`).replace("comment",zl).replace(/tag/g,"(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(),def:/^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/,heading:/^(#{1,6})(.*)(?:\n+|$)/,fences:js,lheading:/^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/,paragraph:ee(Ul).replace("hr",Ps).replace("heading",` *#{1,6} *[^
]`).replace("lheading",Up).replace("|table","").replace("blockquote"," {0,3}>").replace("|fences","").replace("|list","").replace("|html","").replace("|tag","").getRegex()},Zy=/^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/,Xy=/^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/,Vp=/^( {2,}|\\)\n(?!\s*$)/,Jy=/^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/,_a=/[\p{P}\p{S}]/u,Kl=/[\s\p{P}\p{S}]/u,Kp=/[^\s\p{P}\p{S}]/u,ew=ee(/^((?![*_])punctSpace)/,"u").replace(/punctSpace/g,Kl).getRegex(),Wp=/(?!~)[\p{P}\p{S}]/u,tw=/(?!~)[\s\p{P}\p{S}]/u,nw=/(?:[^\s\p{P}\p{S}]|~)/u,iw=/\[[^[\]]*?\]\((?:\\.|[^\\\(\)]|\((?:\\.|[^\\\(\)])*\))*\)|`[^`]*?`|<[^<>]*?>/g,Yp=/^(?:\*+(?:((?!\*)punct)|[^\s*]))|^_+(?:((?!_)punct)|([^\s_]))/,sw=ee(Yp,"u").replace(/punct/g,_a).getRegex(),ow=ee(Yp,"u").replace(/punct/g,Wp).getRegex(),Qp="^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)",aw=ee(Qp,"gu").replace(/notPunctSpace/g,Kp).replace(/punctSpace/g,Kl).replace(/punct/g,_a).getRegex(),rw=ee(Qp,"gu").replace(/notPunctSpace/g,nw).replace(/punctSpace/g,tw).replace(/punct/g,Wp).getRegex(),lw=ee("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)","gu").replace(/notPunctSpace/g,Kp).replace(/punctSpace/g,Kl).replace(/punct/g,_a).getRegex(),cw=ee(/\\(punct)/,"gu").replace(/punct/g,_a).getRegex(),dw=ee(/^<(scheme:[^\s\x00-\x1f<>]*|email)>/).replace("scheme",/[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email",/[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex(),uw=ee(zl).replace("(?:-->|$)","-->").getRegex(),pw=ee("^comment|^</[a-zA-Z][\\w:-]*\\s*>|^<[a-zA-Z][\\w-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment",uw).replace("attribute",/\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex(),Ea=/(?:\[(?:\\.|[^\[\]\\])*\]|\\.|`[^`]*`|[^\[\]\\`])*?/,mw=ee(/^!?\[(label)\]\(\s*(href)(?:(?:[ \t]*(?:\n[ \t]*)?)(title))?\s*\)/).replace("label",Ea).replace("href",/<(?:\\.|[^\n<>\\])+>|[^ \t\n\x00-\x1f]*/).replace("title",/"(?:\\"?|[^"\\])*"|'(?:\\'?|[^'\\])*'|\((?:\\\)?|[^)\\])*\)/).getRegex(),Zp=ee(/^!?\[(label)\]\[(ref)\]/).replace("label",Ea).replace("ref",Gl).getRegex(),Xp=ee(/^!?\[(ref)\](?:\[\])?/).replace("ref",Gl).getRegex(),fw=ee("reflink|nolink(?!\\()","g").replace("reflink",Zp).replace("nolink",Xp).getRegex(),Wl={_backpedal:js,anyPunctuation:cw,autolink:dw,blockSkip:iw,br:Vp,code:Xy,del:js,emStrongLDelim:sw,emStrongRDelimAst:aw,emStrongRDelimUnd:lw,escape:Zy,link:mw,nolink:Xp,punctuation:ew,reflink:Zp,reflinkSearch:fw,tag:pw,text:Jy,url:js},hw={...Wl,link:ee(/^!?\[(label)\]\((.*?)\)/).replace("label",Ea).getRegex(),reflink:ee(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label",Ea).getRegex()},Yl={...Wl,emStrongRDelimAst:rw,emStrongLDelim:ow,url:ee(/^((?:ftp|https?):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/,"i").replace("email",/[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![-_])/).getRegex(),_backpedal:/(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/,del:/^(~~?)(?=[^\s~])((?:\\.|[^\\])*?(?:\\.|[^\s~\\]))\1(?=[^~]|$)/,text:/^([`~]+|[^`~])(?:(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|https?:\/\/|ftp:\/\/|www\.|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)))/},gw={...Yl,br:ee(Vp).replace("{2,}","*").getRegex(),text:ee(Yl.text).replace("\\b_","\\b_| {2,}\\n").replace(/\{2,\}/g,"*").getRegex()},xa={normal:Vl,gfm:Yy,pedantic:Qy},qs={normal:Wl,gfm:Yl,breaks:gw,pedantic:hw},vw={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"},Jp=e=>vw[e];function Dt(e,t){if(t){if(Ge.escapeTest.test(e))return e.replace(Ge.escapeReplace,Jp)}else if(Ge.escapeTestNoEncode.test(e))return e.replace(Ge.escapeReplaceNoEncode,Jp);return e}function em(e){try{e=encodeURI(e).replace(Ge.percentDecode,"%")}catch{return null}return e}function tm(e,t){var o;const n=e.replace(Ge.findPipe,(a,r,l)=>{let c=!1,d=r;for(;--d>=0&&l[d]==="\\";)c=!c;return c?"|":" |"}),i=n.split(Ge.splitPipe);let s=0;if(i[0].trim()||i.shift(),i.length>0&&!((o=i.at(-1))!=null&&o.trim())&&i.pop(),t)if(i.length>t)i.splice(t);else for(;i.length<t;)i.push("");for(;s<i.length;s++)i[s]=i[s].trim().replace(Ge.slashPipe,"|");return i}function Ns(e,t,n){const i=e.length;if(i===0)return"";let s=0;for(;s<i&&e.charAt(i-s-1)===t;)s++;return e.slice(0,i-s)}function bw(e,t){if(e.indexOf(t[1])===-1)return-1;let n=0;for(let i=0;i<e.length;i++)if(e[i]==="\\")i++;else if(e[i]===t[0])n++;else if(e[i]===t[1]&&(n--,n<0))return i;return n>0?-2:-1}function nm(e,t,n,i,s){const o=t.href,a=t.title||null,r=e[1].replace(s.other.outputLinkReplace,"$1");i.state.inLink=!0;const l={type:e[0].charAt(0)==="!"?"image":"link",raw:n,href:o,title:a,text:r,tokens:i.inlineTokens(r)};return i.state.inLink=!1,l}function yw(e,t,n){const i=e.match(n.other.indentCodeCompensation);if(i===null)return t;const s=i[1];return t.split(`
`).map(o=>{const a=o.match(n.other.beginningSpace);if(a===null)return o;const[r]=a;return r.length>=s.length?o.slice(s.length):o}).join(`
`)}var Ia=class{constructor(e){ue(this,"options");ue(this,"rules");ue(this,"lexer");this.options=e||Ue}space(e){const t=this.rules.block.newline.exec(e);if(t&&t[0].length>0)return{type:"space",raw:t[0]}}code(e){const t=this.rules.block.code.exec(e);if(t){const n=t[0].replace(this.rules.other.codeRemoveIndent,"");return{type:"code",raw:t[0],codeBlockStyle:"indented",text:this.options.pedantic?n:Ns(n,`
`)}}}fences(e){const t=this.rules.block.fences.exec(e);if(t){const n=t[0],i=yw(n,t[3]||"",this.rules);return{type:"code",raw:n,lang:t[2]?t[2].trim().replace(this.rules.inline.anyPunctuation,"$1"):t[2],text:i}}}heading(e){const t=this.rules.block.heading.exec(e);if(t){let n=t[2].trim();if(this.rules.other.endingHash.test(n)){const i=Ns(n,"#");(this.options.pedantic||!i||this.rules.other.endingSpaceChar.test(i))&&(n=i.trim())}return{type:"heading",raw:t[0],depth:t[1].length,text:n,tokens:this.lexer.inline(n)}}}hr(e){const t=this.rules.block.hr.exec(e);if(t)return{type:"hr",raw:Ns(t[0],`
`)}}blockquote(e){const t=this.rules.block.blockquote.exec(e);if(t){let n=Ns(t[0],`
`).split(`
`),i="",s="";const o=[];for(;n.length>0;){let a=!1;const r=[];let l;for(l=0;l<n.length;l++)if(this.rules.other.blockquoteStart.test(n[l]))r.push(n[l]),a=!0;else if(!a)r.push(n[l]);else break;n=n.slice(l);const c=r.join(`
`),d=c.replace(this.rules.other.blockquoteSetextReplace,`
    $1`).replace(this.rules.other.blockquoteSetextReplace2,"");i=i?`${i}
${c}`:c,s=s?`${s}
${d}`:d;const p=this.lexer.state.top;if(this.lexer.state.top=!0,this.lexer.blockTokens(d,o,!0),this.lexer.state.top=p,n.length===0)break;const f=o.at(-1);if((f==null?void 0:f.type)==="code")break;if((f==null?void 0:f.type)==="blockquote"){const h=f,v=h.raw+`
`+n.join(`
`),w=this.blockquote(v);o[o.length-1]=w,i=i.substring(0,i.length-h.raw.length)+w.raw,s=s.substring(0,s.length-h.text.length)+w.text;break}else if((f==null?void 0:f.type)==="list"){const h=f,v=h.raw+`
`+n.join(`
`),w=this.list(v);o[o.length-1]=w,i=i.substring(0,i.length-f.raw.length)+w.raw,s=s.substring(0,s.length-h.raw.length)+w.raw,n=v.substring(o.at(-1).raw.length).split(`
`);continue}}return{type:"blockquote",raw:i,tokens:o,text:s}}}list(e){let t=this.rules.block.list.exec(e);if(t){let n=t[1].trim();const i=n.length>1,s={type:"list",raw:"",ordered:i,start:i?+n.slice(0,-1):"",loose:!1,items:[]};n=i?`\\d{1,9}\\${n.slice(-1)}`:`\\${n}`,this.options.pedantic&&(n=i?n:"[*+-]");const o=this.rules.other.listItemRegex(n);let a=!1;for(;e;){let l=!1,c="",d="";if(!(t=o.exec(e))||this.rules.block.hr.test(e))break;c=t[0],e=e.substring(c.length);let p=t[2].split(`
`,1)[0].replace(this.rules.other.listReplaceTabs,k=>" ".repeat(3*k.length)),f=e.split(`
`,1)[0],h=!p.trim(),v=0;if(this.options.pedantic?(v=2,d=p.trimStart()):h?v=t[1].length+1:(v=t[2].search(this.rules.other.nonSpaceChar),v=v>4?1:v,d=p.slice(v),v+=t[1].length),h&&this.rules.other.blankLine.test(f)&&(c+=f+`
`,e=e.substring(f.length+1),l=!0),!l){const k=this.rules.other.nextBulletRegex(v),$=this.rules.other.hrRegex(v),E=this.rules.other.fencesBeginRegex(v),L=this.rules.other.headingBeginRegex(v),q=this.rules.other.htmlBeginRegex(v);for(;e;){const U=e.split(`
`,1)[0];let P;if(f=U,this.options.pedantic?(f=f.replace(this.rules.other.listReplaceNesting,"  "),P=f):P=f.replace(this.rules.other.tabCharGlobal,"    "),E.test(f)||L.test(f)||q.test(f)||k.test(f)||$.test(f))break;if(P.search(this.rules.other.nonSpaceChar)>=v||!f.trim())d+=`
`+P.slice(v);else{if(h||p.replace(this.rules.other.tabCharGlobal,"    ").search(this.rules.other.nonSpaceChar)>=4||E.test(p)||L.test(p)||$.test(p))break;d+=`
`+f}!h&&!f.trim()&&(h=!0),c+=U+`
`,e=e.substring(U.length+1),p=P.slice(v)}}s.loose||(a?s.loose=!0:this.rules.other.doubleBlankLine.test(c)&&(a=!0));let w=null,y;this.options.gfm&&(w=this.rules.other.listIsTask.exec(d),w&&(y=w[0]!=="[ ] ",d=d.replace(this.rules.other.listReplaceTask,""))),s.items.push({type:"list_item",raw:c,task:!!w,checked:y,loose:!1,text:d,tokens:[]}),s.raw+=c}const r=s.items.at(-1);if(r)r.raw=r.raw.trimEnd(),r.text=r.text.trimEnd();else return;s.raw=s.raw.trimEnd();for(let l=0;l<s.items.length;l++)if(this.lexer.state.top=!1,s.items[l].tokens=this.lexer.blockTokens(s.items[l].text,[]),!s.loose){const c=s.items[l].tokens.filter(p=>p.type==="space"),d=c.length>0&&c.some(p=>this.rules.other.anyLine.test(p.raw));s.loose=d}if(s.loose)for(let l=0;l<s.items.length;l++)s.items[l].loose=!0;return s}}html(e){const t=this.rules.block.html.exec(e);if(t)return{type:"html",block:!0,raw:t[0],pre:t[1]==="pre"||t[1]==="script"||t[1]==="style",text:t[0]}}def(e){const t=this.rules.block.def.exec(e);if(t){const n=t[1].toLowerCase().replace(this.rules.other.multipleSpaceGlobal," "),i=t[2]?t[2].replace(this.rules.other.hrefBrackets,"$1").replace(this.rules.inline.anyPunctuation,"$1"):"",s=t[3]?t[3].substring(1,t[3].length-1).replace(this.rules.inline.anyPunctuation,"$1"):t[3];return{type:"def",tag:n,raw:t[0],href:i,title:s}}}table(e){var a;const t=this.rules.block.table.exec(e);if(!t||!this.rules.other.tableDelimiter.test(t[2]))return;const n=tm(t[1]),i=t[2].replace(this.rules.other.tableAlignChars,"").split("|"),s=(a=t[3])!=null&&a.trim()?t[3].replace(this.rules.other.tableRowBlankLine,"").split(`
`):[],o={type:"table",raw:t[0],header:[],align:[],rows:[]};if(n.length===i.length){for(const r of i)this.rules.other.tableAlignRight.test(r)?o.align.push("right"):this.rules.other.tableAlignCenter.test(r)?o.align.push("center"):this.rules.other.tableAlignLeft.test(r)?o.align.push("left"):o.align.push(null);for(let r=0;r<n.length;r++)o.header.push({text:n[r],tokens:this.lexer.inline(n[r]),header:!0,align:o.align[r]});for(const r of s)o.rows.push(tm(r,o.header.length).map((l,c)=>({text:l,tokens:this.lexer.inline(l),header:!1,align:o.align[c]})));return o}}lheading(e){const t=this.rules.block.lheading.exec(e);if(t)return{type:"heading",raw:t[0],depth:t[2].charAt(0)==="="?1:2,text:t[1],tokens:this.lexer.inline(t[1])}}paragraph(e){const t=this.rules.block.paragraph.exec(e);if(t){const n=t[1].charAt(t[1].length-1)===`
`?t[1].slice(0,-1):t[1];return{type:"paragraph",raw:t[0],text:n,tokens:this.lexer.inline(n)}}}text(e){const t=this.rules.block.text.exec(e);if(t)return{type:"text",raw:t[0],text:t[0],tokens:this.lexer.inline(t[0])}}escape(e){const t=this.rules.inline.escape.exec(e);if(t)return{type:"escape",raw:t[0],text:t[1]}}tag(e){const t=this.rules.inline.tag.exec(e);if(t)return!this.lexer.state.inLink&&this.rules.other.startATag.test(t[0])?this.lexer.state.inLink=!0:this.lexer.state.inLink&&this.rules.other.endATag.test(t[0])&&(this.lexer.state.inLink=!1),!this.lexer.state.inRawBlock&&this.rules.other.startPreScriptTag.test(t[0])?this.lexer.state.inRawBlock=!0:this.lexer.state.inRawBlock&&this.rules.other.endPreScriptTag.test(t[0])&&(this.lexer.state.inRawBlock=!1),{type:"html",raw:t[0],inLink:this.lexer.state.inLink,inRawBlock:this.lexer.state.inRawBlock,block:!1,text:t[0]}}link(e){const t=this.rules.inline.link.exec(e);if(t){const n=t[2].trim();if(!this.options.pedantic&&this.rules.other.startAngleBracket.test(n)){if(!this.rules.other.endAngleBracket.test(n))return;const o=Ns(n.slice(0,-1),"\\");if((n.length-o.length)%2===0)return}else{const o=bw(t[2],"()");if(o===-2)return;if(o>-1){const r=(t[0].indexOf("!")===0?5:4)+t[1].length+o;t[2]=t[2].substring(0,o),t[0]=t[0].substring(0,r).trim(),t[3]=""}}let i=t[2],s="";if(this.options.pedantic){const o=this.rules.other.pedanticHrefTitle.exec(i);o&&(i=o[1],s=o[3])}else s=t[3]?t[3].slice(1,-1):"";return i=i.trim(),this.rules.other.startAngleBracket.test(i)&&(this.options.pedantic&&!this.rules.other.endAngleBracket.test(n)?i=i.slice(1):i=i.slice(1,-1)),nm(t,{href:i&&i.replace(this.rules.inline.anyPunctuation,"$1"),title:s&&s.replace(this.rules.inline.anyPunctuation,"$1")},t[0],this.lexer,this.rules)}}reflink(e,t){let n;if((n=this.rules.inline.reflink.exec(e))||(n=this.rules.inline.nolink.exec(e))){const i=(n[2]||n[1]).replace(this.rules.other.multipleSpaceGlobal," "),s=t[i.toLowerCase()];if(!s){const o=n[0].charAt(0);return{type:"text",raw:o,text:o}}return nm(n,s,n[0],this.lexer,this.rules)}}emStrong(e,t,n=""){let i=this.rules.inline.emStrongLDelim.exec(e);if(!i||i[3]&&n.match(this.rules.other.unicodeAlphaNumeric))return;if(!(i[1]||i[2]||"")||!n||this.rules.inline.punctuation.exec(n)){const o=[...i[0]].length-1;let a,r,l=o,c=0;const d=i[0][0]==="*"?this.rules.inline.emStrongRDelimAst:this.rules.inline.emStrongRDelimUnd;for(d.lastIndex=0,t=t.slice(-1*e.length+o);(i=d.exec(t))!=null;){if(a=i[1]||i[2]||i[3]||i[4]||i[5]||i[6],!a)continue;if(r=[...a].length,i[3]||i[4]){l+=r;continue}else if((i[5]||i[6])&&o%3&&!((o+r)%3)){c+=r;continue}if(l-=r,l>0)continue;r=Math.min(r,r+l+c);const p=[...i[0]][0].length,f=e.slice(0,o+i.index+p+r);if(Math.min(o,r)%2){const v=f.slice(1,-1);return{type:"em",raw:f,text:v,tokens:this.lexer.inlineTokens(v)}}const h=f.slice(2,-2);return{type:"strong",raw:f,text:h,tokens:this.lexer.inlineTokens(h)}}}}codespan(e){const t=this.rules.inline.code.exec(e);if(t){let n=t[2].replace(this.rules.other.newLineCharGlobal," ");const i=this.rules.other.nonSpaceChar.test(n),s=this.rules.other.startingSpaceChar.test(n)&&this.rules.other.endingSpaceChar.test(n);return i&&s&&(n=n.substring(1,n.length-1)),{type:"codespan",raw:t[0],text:n}}}br(e){const t=this.rules.inline.br.exec(e);if(t)return{type:"br",raw:t[0]}}del(e){const t=this.rules.inline.del.exec(e);if(t)return{type:"del",raw:t[0],text:t[2],tokens:this.lexer.inlineTokens(t[2])}}autolink(e){const t=this.rules.inline.autolink.exec(e);if(t){let n,i;return t[2]==="@"?(n=t[1],i="mailto:"+n):(n=t[1],i=n),{type:"link",raw:t[0],text:n,href:i,tokens:[{type:"text",raw:n,text:n}]}}}url(e){var n;let t;if(t=this.rules.inline.url.exec(e)){let i,s;if(t[2]==="@")i=t[0],s="mailto:"+i;else{let o;do o=t[0],t[0]=((n=this.rules.inline._backpedal.exec(t[0]))==null?void 0:n[0])??"";while(o!==t[0]);i=t[0],t[1]==="www."?s="http://"+t[0]:s=t[0]}return{type:"link",raw:t[0],text:i,href:s,tokens:[{type:"text",raw:i,text:i}]}}}inlineText(e){const t=this.rules.inline.text.exec(e);if(t){const n=this.lexer.state.inRawBlock;return{type:"text",raw:t[0],text:t[0],escaped:n}}}},nn=class Op{constructor(t){ue(this,"tokens");ue(this,"options");ue(this,"state");ue(this,"tokenizer");ue(this,"inlineQueue");this.tokens=[],this.tokens.links=Object.create(null),this.options=t||Ue,this.options.tokenizer=this.options.tokenizer||new Ia,this.tokenizer=this.options.tokenizer,this.tokenizer.options=this.options,this.tokenizer.lexer=this,this.inlineQueue=[],this.state={inLink:!1,inRawBlock:!1,top:!0};const n={other:Ge,block:xa.normal,inline:qs.normal};this.options.pedantic?(n.block=xa.pedantic,n.inline=qs.pedantic):this.options.gfm&&(n.block=xa.gfm,this.options.breaks?n.inline=qs.breaks:n.inline=qs.gfm),this.tokenizer.rules=n}static get rules(){return{block:xa,inline:qs}}static lex(t,n){return new Op(n).lex(t)}static lexInline(t,n){return new Op(n).inlineTokens(t)}lex(t){t=t.replace(Ge.carriageReturn,`
`),this.blockTokens(t,this.tokens);for(let n=0;n<this.inlineQueue.length;n++){const i=this.inlineQueue[n];this.inlineTokens(i.src,i.tokens)}return this.inlineQueue=[],this.tokens}blockTokens(t,n=[],i=!1){var s,o,a;for(this.options.pedantic&&(t=t.replace(Ge.tabCharGlobal,"    ").replace(Ge.spaceLine,""));t;){let r;if((o=(s=this.options.extensions)==null?void 0:s.block)!=null&&o.some(c=>(r=c.call({lexer:this},t,n))?(t=t.substring(r.raw.length),n.push(r),!0):!1))continue;if(r=this.tokenizer.space(t)){t=t.substring(r.raw.length);const c=n.at(-1);r.raw.length===1&&c!==void 0?c.raw+=`
`:n.push(r);continue}if(r=this.tokenizer.code(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="paragraph"||(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.at(-1).src=c.text):n.push(r);continue}if(r=this.tokenizer.fences(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.heading(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.hr(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.blockquote(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.list(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.html(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.def(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="paragraph"||(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.raw,this.inlineQueue.at(-1).src=c.text):this.tokens.links[r.tag]||(this.tokens.links[r.tag]={href:r.href,title:r.title});continue}if(r=this.tokenizer.table(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.lheading(t)){t=t.substring(r.raw.length),n.push(r);continue}let l=t;if((a=this.options.extensions)!=null&&a.startBlock){let c=1/0;const d=t.slice(1);let p;this.options.extensions.startBlock.forEach(f=>{p=f.call({lexer:this},d),typeof p=="number"&&p>=0&&(c=Math.min(c,p))}),c<1/0&&c>=0&&(l=t.substring(0,c+1))}if(this.state.top&&(r=this.tokenizer.paragraph(l))){const c=n.at(-1);i&&(c==null?void 0:c.type)==="paragraph"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=c.text):n.push(r),i=l.length!==t.length,t=t.substring(r.raw.length);continue}if(r=this.tokenizer.text(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=c.text):n.push(r);continue}if(t){const c="Infinite loop on byte: "+t.charCodeAt(0);if(this.options.silent){console.error(c);break}else throw new Error(c)}}return this.state.top=!0,n}inline(t,n=[]){return this.inlineQueue.push({src:t,tokens:n}),n}inlineTokens(t,n=[]){var r,l,c;let i=t,s=null;if(this.tokens.links){const d=Object.keys(this.tokens.links);if(d.length>0)for(;(s=this.tokenizer.rules.inline.reflinkSearch.exec(i))!=null;)d.includes(s[0].slice(s[0].lastIndexOf("[")+1,-1))&&(i=i.slice(0,s.index)+"["+"a".repeat(s[0].length-2)+"]"+i.slice(this.tokenizer.rules.inline.reflinkSearch.lastIndex))}for(;(s=this.tokenizer.rules.inline.anyPunctuation.exec(i))!=null;)i=i.slice(0,s.index)+"++"+i.slice(this.tokenizer.rules.inline.anyPunctuation.lastIndex);for(;(s=this.tokenizer.rules.inline.blockSkip.exec(i))!=null;)i=i.slice(0,s.index)+"["+"a".repeat(s[0].length-2)+"]"+i.slice(this.tokenizer.rules.inline.blockSkip.lastIndex);let o=!1,a="";for(;t;){o||(a=""),o=!1;let d;if((l=(r=this.options.extensions)==null?void 0:r.inline)!=null&&l.some(f=>(d=f.call({lexer:this},t,n))?(t=t.substring(d.raw.length),n.push(d),!0):!1))continue;if(d=this.tokenizer.escape(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.tag(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.link(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.reflink(t,this.tokens.links)){t=t.substring(d.raw.length);const f=n.at(-1);d.type==="text"&&(f==null?void 0:f.type)==="text"?(f.raw+=d.raw,f.text+=d.text):n.push(d);continue}if(d=this.tokenizer.emStrong(t,i,a)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.codespan(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.br(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.del(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.autolink(t)){t=t.substring(d.raw.length),n.push(d);continue}if(!this.state.inLink&&(d=this.tokenizer.url(t))){t=t.substring(d.raw.length),n.push(d);continue}let p=t;if((c=this.options.extensions)!=null&&c.startInline){let f=1/0;const h=t.slice(1);let v;this.options.extensions.startInline.forEach(w=>{v=w.call({lexer:this},h),typeof v=="number"&&v>=0&&(f=Math.min(f,v))}),f<1/0&&f>=0&&(p=t.substring(0,f+1))}if(d=this.tokenizer.inlineText(p)){t=t.substring(d.raw.length),d.raw.slice(-1)!=="_"&&(a=d.raw.slice(-1)),o=!0;const f=n.at(-1);(f==null?void 0:f.type)==="text"?(f.raw+=d.raw,f.text+=d.text):n.push(d);continue}if(t){const f="Infinite loop on byte: "+t.charCodeAt(0);if(this.options.silent){console.error(f);break}else throw new Error(f)}}return n}},Sa=class{constructor(e){ue(this,"options");ue(this,"parser");this.options=e||Ue}space(e){return""}code({text:e,lang:t,escaped:n}){var o;const i=(o=(t||"").match(Ge.notSpaceStart))==null?void 0:o[0],s=e.replace(Ge.endingNewline,"")+`
`;return i?'<pre><code class="language-'+Dt(i)+'">'+(n?s:Dt(s,!0))+`</code></pre>
`:"<pre><code>"+(n?s:Dt(s,!0))+`</code></pre>
`}blockquote({tokens:e}){return`<blockquote>
${this.parser.parse(e)}</blockquote>
`}html({text:e}){return e}heading({tokens:e,depth:t}){return`<h${t}>${this.parser.parseInline(e)}</h${t}>
`}hr(e){return`<hr>
`}list(e){const t=e.ordered,n=e.start;let i="";for(let a=0;a<e.items.length;a++){const r=e.items[a];i+=this.listitem(r)}const s=t?"ol":"ul",o=t&&n!==1?' start="'+n+'"':"";return"<"+s+o+`>
`+i+"</"+s+`>
`}listitem(e){var n;let t="";if(e.task){const i=this.checkbox({checked:!!e.checked});e.loose?((n=e.tokens[0])==null?void 0:n.type)==="paragraph"?(e.tokens[0].text=i+" "+e.tokens[0].text,e.tokens[0].tokens&&e.tokens[0].tokens.length>0&&e.tokens[0].tokens[0].type==="text"&&(e.tokens[0].tokens[0].text=i+" "+Dt(e.tokens[0].tokens[0].text),e.tokens[0].tokens[0].escaped=!0)):e.tokens.unshift({type:"text",raw:i+" ",text:i+" ",escaped:!0}):t+=i+" "}return t+=this.parser.parse(e.tokens,!!e.loose),`<li>${t}</li>
`}checkbox({checked:e}){return"<input "+(e?'checked="" ':"")+'disabled="" type="checkbox">'}paragraph({tokens:e}){return`<p>${this.parser.parseInline(e)}</p>
`}table(e){let t="",n="";for(let s=0;s<e.header.length;s++)n+=this.tablecell(e.header[s]);t+=this.tablerow({text:n});let i="";for(let s=0;s<e.rows.length;s++){const o=e.rows[s];n="";for(let a=0;a<o.length;a++)n+=this.tablecell(o[a]);i+=this.tablerow({text:n})}return i&&(i=`<tbody>${i}</tbody>`),`<table>
<thead>
`+t+`</thead>
`+i+`</table>
`}tablerow({text:e}){return`<tr>
${e}</tr>
`}tablecell(e){const t=this.parser.parseInline(e.tokens),n=e.header?"th":"td";return(e.align?`<${n} align="${e.align}">`:`<${n}>`)+t+`</${n}>
`}strong({tokens:e}){return`<strong>${this.parser.parseInline(e)}</strong>`}em({tokens:e}){return`<em>${this.parser.parseInline(e)}</em>`}codespan({text:e}){return`<code>${Dt(e,!0)}</code>`}br(e){return"<br>"}del({tokens:e}){return`<del>${this.parser.parseInline(e)}</del>`}link({href:e,title:t,tokens:n}){const i=this.parser.parseInline(n),s=em(e);if(s===null)return i;e=s;let o='<a href="'+e+'"';return t&&(o+=' title="'+Dt(t)+'"'),o+=">"+i+"</a>",o}image({href:e,title:t,text:n,tokens:i}){i&&(n=this.parser.parseInline(i,this.parser.textRenderer));const s=em(e);if(s===null)return Dt(n);e=s;let o=`<img src="${e}" alt="${n}"`;return t&&(o+=` title="${Dt(t)}"`),o+=">",o}text(e){return"tokens"in e&&e.tokens?this.parser.parseInline(e.tokens):"escaped"in e&&e.escaped?e.text:Dt(e.text)}},Ql=class{strong({text:e}){return e}em({text:e}){return e}codespan({text:e}){return e}del({text:e}){return e}html({text:e}){return e}text({text:e}){return e}link({text:e}){return""+e}image({text:e}){return""+e}br(){return""}},sn=class Hp{constructor(t){ue(this,"options");ue(this,"renderer");ue(this,"textRenderer");this.options=t||Ue,this.options.renderer=this.options.renderer||new Sa,this.renderer=this.options.renderer,this.renderer.options=this.options,this.renderer.parser=this,this.textRenderer=new Ql}static parse(t,n){return new Hp(n).parse(t)}static parseInline(t,n){return new Hp(n).parseInline(t)}parse(t,n=!0){var s,o;let i="";for(let a=0;a<t.length;a++){const r=t[a];if((o=(s=this.options.extensions)==null?void 0:s.renderers)!=null&&o[r.type]){const c=r,d=this.options.extensions.renderers[c.type].call({parser:this},c);if(d!==!1||!["space","hr","heading","code","table","blockquote","list","html","paragraph","text"].includes(c.type)){i+=d||"";continue}}const l=r;switch(l.type){case"space":{i+=this.renderer.space(l);continue}case"hr":{i+=this.renderer.hr(l);continue}case"heading":{i+=this.renderer.heading(l);continue}case"code":{i+=this.renderer.code(l);continue}case"table":{i+=this.renderer.table(l);continue}case"blockquote":{i+=this.renderer.blockquote(l);continue}case"list":{i+=this.renderer.list(l);continue}case"html":{i+=this.renderer.html(l);continue}case"paragraph":{i+=this.renderer.paragraph(l);continue}case"text":{let c=l,d=this.renderer.text(c);for(;a+1<t.length&&t[a+1].type==="text";)c=t[++a],d+=`
`+this.renderer.text(c);n?i+=this.renderer.paragraph({type:"paragraph",raw:d,text:d,tokens:[{type:"text",raw:d,text:d,escaped:!0}]}):i+=d;continue}default:{const c='Token with "'+l.type+'" type was not found.';if(this.options.silent)return console.error(c),"";throw new Error(c)}}}return i}parseInline(t,n=this.renderer){var s,o;let i="";for(let a=0;a<t.length;a++){const r=t[a];if((o=(s=this.options.extensions)==null?void 0:s.renderers)!=null&&o[r.type]){const c=this.options.extensions.renderers[r.type].call({parser:this},r);if(c!==!1||!["escape","html","link","image","strong","em","codespan","br","del","text"].includes(r.type)){i+=c||"";continue}}const l=r;switch(l.type){case"escape":{i+=n.text(l);break}case"html":{i+=n.html(l);break}case"link":{i+=n.link(l);break}case"image":{i+=n.image(l);break}case"strong":{i+=n.strong(l);break}case"em":{i+=n.em(l);break}case"codespan":{i+=n.codespan(l);break}case"br":{i+=n.br(l);break}case"del":{i+=n.del(l);break}case"text":{i+=n.text(l);break}default:{const c='Token with "'+l.type+'" type was not found.';if(this.options.silent)return console.error(c),"";throw new Error(c)}}}return i}},Ta=(Lp=class{constructor(e){ue(this,"options");ue(this,"block");this.options=e||Ue}preprocess(e){return e}postprocess(e){return e}processAllTokens(e){return e}provideLexer(){return this.block?nn.lex:nn.lexInline}provideParser(){return this.block?sn.parse:sn.parseInline}},ue(Lp,"passThroughHooks",new Set(["preprocess","postprocess","processAllTokens"])),Lp),ww=class{constructor(...e){ue(this,"defaults",tn());ue(this,"options",this.setOptions);ue(this,"parse",this.parseMarkdown(!0));ue(this,"parseInline",this.parseMarkdown(!1));ue(this,"Parser",sn);ue(this,"Renderer",Sa);ue(this,"TextRenderer",Ql);ue(this,"Lexer",nn);ue(this,"Tokenizer",Ia);ue(this,"Hooks",Ta);this.use(...e)}walkTokens(e,t){var i,s;let n=[];for(const o of e)switch(n=n.concat(t.call(this,o)),o.type){case"table":{const a=o;for(const r of a.header)n=n.concat(this.walkTokens(r.tokens,t));for(const r of a.rows)for(const l of r)n=n.concat(this.walkTokens(l.tokens,t));break}case"list":{const a=o;n=n.concat(this.walkTokens(a.items,t));break}default:{const a=o;(s=(i=this.defaults.extensions)==null?void 0:i.childTokens)!=null&&s[a.type]?this.defaults.extensions.childTokens[a.type].forEach(r=>{const l=a[r].flat(1/0);n=n.concat(this.walkTokens(l,t))}):a.tokens&&(n=n.concat(this.walkTokens(a.tokens,t)))}}return n}use(...e){const t=this.defaults.extensions||{renderers:{},childTokens:{}};return e.forEach(n=>{const i={...n};if(i.async=this.defaults.async||i.async||!1,n.extensions&&(n.extensions.forEach(s=>{if(!s.name)throw new Error("extension name required");if("renderer"in s){const o=t.renderers[s.name];o?t.renderers[s.name]=function(...a){let r=s.renderer.apply(this,a);return r===!1&&(r=o.apply(this,a)),r}:t.renderers[s.name]=s.renderer}if("tokenizer"in s){if(!s.level||s.level!=="block"&&s.level!=="inline")throw new Error("extension level must be 'block' or 'inline'");const o=t[s.level];o?o.unshift(s.tokenizer):t[s.level]=[s.tokenizer],s.start&&(s.level==="block"?t.startBlock?t.startBlock.push(s.start):t.startBlock=[s.start]:s.level==="inline"&&(t.startInline?t.startInline.push(s.start):t.startInline=[s.start]))}"childTokens"in s&&s.childTokens&&(t.childTokens[s.name]=s.childTokens)}),i.extensions=t),n.renderer){const s=this.defaults.renderer||new Sa(this.defaults);for(const o in n.renderer){if(!(o in s))throw new Error(`renderer '${o}' does not exist`);if(["options","parser"].includes(o))continue;const a=o,r=n.renderer[a],l=s[a];s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d||""}}i.renderer=s}if(n.tokenizer){const s=this.defaults.tokenizer||new Ia(this.defaults);for(const o in n.tokenizer){if(!(o in s))throw new Error(`tokenizer '${o}' does not exist`);if(["options","rules","lexer"].includes(o))continue;const a=o,r=n.tokenizer[a],l=s[a];s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d}}i.tokenizer=s}if(n.hooks){const s=this.defaults.hooks||new Ta;for(const o in n.hooks){if(!(o in s))throw new Error(`hook '${o}' does not exist`);if(["options","block"].includes(o))continue;const a=o,r=n.hooks[a],l=s[a];Ta.passThroughHooks.has(o)?s[a]=c=>{if(this.defaults.async)return Promise.resolve(r.call(s,c)).then(p=>l.call(s,p));const d=r.call(s,c);return l.call(s,d)}:s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d}}i.hooks=s}if(n.walkTokens){const s=this.defaults.walkTokens,o=n.walkTokens;i.walkTokens=function(a){let r=[];return r.push(o.call(this,a)),s&&(r=r.concat(s.call(this,a))),r}}this.defaults={...this.defaults,...i}}),this}setOptions(e){return this.defaults={...this.defaults,...e},this}lexer(e,t){return nn.lex(e,t??this.defaults)}parser(e,t){return sn.parse(e,t??this.defaults)}parseMarkdown(e){return(n,i)=>{const s={...i},o={...this.defaults,...s},a=this.onError(!!o.silent,!!o.async);if(this.defaults.async===!0&&s.async===!1)return a(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));if(typeof n>"u"||n===null)return a(new Error("marked(): input parameter is undefined or null"));if(typeof n!="string")return a(new Error("marked(): input parameter is of type "+Object.prototype.toString.call(n)+", string expected"));o.hooks&&(o.hooks.options=o,o.hooks.block=e);const r=o.hooks?o.hooks.provideLexer():e?nn.lex:nn.lexInline,l=o.hooks?o.hooks.provideParser():e?sn.parse:sn.parseInline;if(o.async)return Promise.resolve(o.hooks?o.hooks.preprocess(n):n).then(c=>r(c,o)).then(c=>o.hooks?o.hooks.processAllTokens(c):c).then(c=>o.walkTokens?Promise.all(this.walkTokens(c,o.walkTokens)).then(()=>c):c).then(c=>l(c,o)).then(c=>o.hooks?o.hooks.postprocess(c):c).catch(a);try{o.hooks&&(n=o.hooks.preprocess(n));let c=r(n,o);o.hooks&&(c=o.hooks.processAllTokens(c)),o.walkTokens&&this.walkTokens(c,o.walkTokens);let d=l(c,o);return o.hooks&&(d=o.hooks.postprocess(d)),d}catch(c){return a(c)}}}onError(e,t){return n=>{if(n.message+=`
Please report this to https://github.com/markedjs/marked.`,e){const i="<p>An error occurred:</p><pre>"+Dt(n.message+"",!0)+"</pre>";return t?Promise.resolve(i):i}if(t)return Promise.reject(n);throw n}}},zn=new ww;function X(e,t){return zn.parse(e,t)}X.options=X.setOptions=function(e){return zn.setOptions(e),X.defaults=zn.defaults,Gn(X.defaults),X},X.getDefaults=tn,X.defaults=Ue,X.use=function(...e){return zn.use(...e),X.defaults=zn.defaults,Gn(X.defaults),X},X.walkTokens=function(e,t){return zn.walkTokens(e,t)},X.parseInline=zn.parseInline,X.Parser=sn,X.parser=sn.parse,X.Renderer=Sa,X.TextRenderer=Ql,X.Lexer=nn,X.lexer=nn.lex,X.Tokenizer=Ia,X.Hooks=Ta,X.parse=X,X.options,X.setOptions,X.use,X.walkTokens,X.parseInline,sn.parse,nn.lex;/*! @license DOMPurify 3.3.1 | (c) Cure53 and other contributors | Released under the Apache license 2.0 and Mozilla Public License 2.0 | github.com/cure53/DOMPurify/blob/3.3.1/LICENSE */const{entries:im,setPrototypeOf:sm,isFrozen:$w,getPrototypeOf:kw,getOwnPropertyDescriptor:_w}=Object;let{freeze:ze,seal:mt,create:Zl}=Object,{apply:Xl,construct:Jl}=typeof Reflect<"u"&&Reflect;ze||(ze=function(t){return t}),mt||(mt=function(t){return t}),Xl||(Xl=function(t,n){for(var i=arguments.length,s=new Array(i>2?i-2:0),o=2;o<i;o++)s[o-2]=arguments[o];return t.apply(n,s)}),Jl||(Jl=function(t){for(var n=arguments.length,i=new Array(n>1?n-1:0),s=1;s<n;s++)i[s-1]=arguments[s];return new t(...i)});const La=Ke(Array.prototype.forEach),Ew=Ke(Array.prototype.lastIndexOf),om=Ke(Array.prototype.pop),Os=Ke(Array.prototype.push),xw=Ke(Array.prototype.splice),Aa=Ke(String.prototype.toLowerCase),ec=Ke(String.prototype.toString),tc=Ke(String.prototype.match),Hs=Ke(String.prototype.replace),Iw=Ke(String.prototype.indexOf),Sw=Ke(String.prototype.trim),xt=Ke(Object.prototype.hasOwnProperty),Ve=Ke(RegExp.prototype.test),Fs=Tw(TypeError);function Ke(e){return function(t){t instanceof RegExp&&(t.lastIndex=0);for(var n=arguments.length,i=new Array(n>1?n-1:0),s=1;s<n;s++)i[s-1]=arguments[s];return Xl(e,t,i)}}function Tw(e){return function(){for(var t=arguments.length,n=new Array(t),i=0;i<t;i++)n[i]=arguments[i];return Jl(e,n)}}function V(e,t){let n=arguments.length>2&&arguments[2]!==void 0?arguments[2]:Aa;sm&&sm(e,null);let i=t.length;for(;i--;){let s=t[i];if(typeof s=="string"){const o=n(s);o!==s&&($w(t)||(t[i]=o),s=o)}e[s]=!0}return e}function Lw(e){for(let t=0;t<e.length;t++)xt(e,t)||(e[t]=null);return e}function Mt(e){const t=Zl(null);for(const[n,i]of im(e))xt(e,n)&&(Array.isArray(i)?t[n]=Lw(i):i&&typeof i=="object"&&i.constructor===Object?t[n]=Mt(i):t[n]=i);return t}function Us(e,t){for(;e!==null;){const i=_w(e,t);if(i){if(i.get)return Ke(i.get);if(typeof i.value=="function")return Ke(i.value)}e=kw(e)}function n(){return null}return n}const am=ze(["a","abbr","acronym","address","area","article","aside","audio","b","bdi","bdo","big","blink","blockquote","body","br","button","canvas","caption","center","cite","code","col","colgroup","content","data","datalist","dd","decorator","del","details","dfn","dialog","dir","div","dl","dt","element","em","fieldset","figcaption","figure","font","footer","form","h1","h2","h3","h4","h5","h6","head","header","hgroup","hr","html","i","img","input","ins","kbd","label","legend","li","main","map","mark","marquee","menu","menuitem","meter","nav","nobr","ol","optgroup","option","output","p","picture","pre","progress","q","rp","rt","ruby","s","samp","search","section","select","shadow","slot","small","source","spacer","span","strike","strong","style","sub","summary","sup","table","tbody","td","template","textarea","tfoot","th","thead","time","tr","track","tt","u","ul","var","video","wbr"]),nc=ze(["svg","a","altglyph","altglyphdef","altglyphitem","animatecolor","animatemotion","animatetransform","circle","clippath","defs","desc","ellipse","enterkeyhint","exportparts","filter","font","g","glyph","glyphref","hkern","image","inputmode","line","lineargradient","marker","mask","metadata","mpath","part","path","pattern","polygon","polyline","radialgradient","rect","stop","style","switch","symbol","text","textpath","title","tref","tspan","view","vkern"]),ic=ze(["feBlend","feColorMatrix","feComponentTransfer","feComposite","feConvolveMatrix","feDiffuseLighting","feDisplacementMap","feDistantLight","feDropShadow","feFlood","feFuncA","feFuncB","feFuncG","feFuncR","feGaussianBlur","feImage","feMerge","feMergeNode","feMorphology","feOffset","fePointLight","feSpecularLighting","feSpotLight","feTile","feTurbulence"]),Aw=ze(["animate","color-profile","cursor","discard","font-face","font-face-format","font-face-name","font-face-src","font-face-uri","foreignobject","hatch","hatchpath","mesh","meshgradient","meshpatch","meshrow","missing-glyph","script","set","solidcolor","unknown","use"]),sc=ze(["math","menclose","merror","mfenced","mfrac","mglyph","mi","mlabeledtr","mmultiscripts","mn","mo","mover","mpadded","mphantom","mroot","mrow","ms","mspace","msqrt","mstyle","msub","msup","msubsup","mtable","mtd","mtext","mtr","munder","munderover","mprescripts"]),Cw=ze(["maction","maligngroup","malignmark","mlongdiv","mscarries","mscarry","msgroup","mstack","msline","msrow","semantics","annotation","annotation-xml","mprescripts","none"]),rm=ze(["#text"]),lm=ze(["accept","action","align","alt","autocapitalize","autocomplete","autopictureinpicture","autoplay","background","bgcolor","border","capture","cellpadding","cellspacing","checked","cite","class","clear","color","cols","colspan","controls","controlslist","coords","crossorigin","datetime","decoding","default","dir","disabled","disablepictureinpicture","disableremoteplayback","download","draggable","enctype","enterkeyhint","exportparts","face","for","headers","height","hidden","high","href","hreflang","id","inert","inputmode","integrity","ismap","kind","label","lang","list","loading","loop","low","max","maxlength","media","method","min","minlength","multiple","muted","name","nonce","noshade","novalidate","nowrap","open","optimum","part","pattern","placeholder","playsinline","popover","popovertarget","popovertargetaction","poster","preload","pubdate","radiogroup","readonly","rel","required","rev","reversed","role","rows","rowspan","spellcheck","scope","selected","shape","size","sizes","slot","span","srclang","start","src","srcset","step","style","summary","tabindex","title","translate","type","usemap","valign","value","width","wrap","xmlns","slot"]),oc=ze(["accent-height","accumulate","additive","alignment-baseline","amplitude","ascent","attributename","attributetype","azimuth","basefrequency","baseline-shift","begin","bias","by","class","clip","clippathunits","clip-path","clip-rule","color","color-interpolation","color-interpolation-filters","color-profile","color-rendering","cx","cy","d","dx","dy","diffuseconstant","direction","display","divisor","dur","edgemode","elevation","end","exponent","fill","fill-opacity","fill-rule","filter","filterunits","flood-color","flood-opacity","font-family","font-size","font-size-adjust","font-stretch","font-style","font-variant","font-weight","fx","fy","g1","g2","glyph-name","glyphref","gradientunits","gradienttransform","height","href","id","image-rendering","in","in2","intercept","k","k1","k2","k3","k4","kerning","keypoints","keysplines","keytimes","lang","lengthadjust","letter-spacing","kernelmatrix","kernelunitlength","lighting-color","local","marker-end","marker-mid","marker-start","markerheight","markerunits","markerwidth","maskcontentunits","maskunits","max","mask","mask-type","media","method","mode","min","name","numoctaves","offset","operator","opacity","order","orient","orientation","origin","overflow","paint-order","path","pathlength","patterncontentunits","patterntransform","patternunits","points","preservealpha","preserveaspectratio","primitiveunits","r","rx","ry","radius","refx","refy","repeatcount","repeatdur","restart","result","rotate","scale","seed","shape-rendering","slope","specularconstant","specularexponent","spreadmethod","startoffset","stddeviation","stitchtiles","stop-color","stop-opacity","stroke-dasharray","stroke-dashoffset","stroke-linecap","stroke-linejoin","stroke-miterlimit","stroke-opacity","stroke","stroke-width","style","surfacescale","systemlanguage","tabindex","tablevalues","targetx","targety","transform","transform-origin","text-anchor","text-decoration","text-rendering","textlength","type","u1","u2","unicode","values","viewbox","visibility","version","vert-adv-y","vert-origin-x","vert-origin-y","width","word-spacing","wrap","writing-mode","xchannelselector","ychannelselector","x","x1","x2","xmlns","y","y1","y2","z","zoomandpan"]),cm=ze(["accent","accentunder","align","bevelled","close","columnsalign","columnlines","columnspan","denomalign","depth","dir","display","displaystyle","encoding","fence","frame","height","href","id","largeop","length","linethickness","lspace","lquote","mathbackground","mathcolor","mathsize","mathvariant","maxsize","minsize","movablelimits","notation","numalign","open","rowalign","rowlines","rowspacing","rowspan","rspace","rquote","scriptlevel","scriptminsize","scriptsizemultiplier","selection","separator","separators","stretchy","subscriptshift","supscriptshift","symmetric","voffset","width","xmlns"]),Ca=ze(["xlink:href","xml:id","xlink:title","xml:space","xmlns:xlink"]),Bw=mt(/\{\{[\w\W]*|[\w\W]*\}\}/gm),Dw=mt(/<%[\w\W]*|[\w\W]*%>/gm),Mw=mt(/\$\{[\w\W]*/gm),Rw=mt(/^data-[\-\w.\u00B7-\uFFFF]+$/),jw=mt(/^aria-[\-\w]+$/),dm=mt(/^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i),Pw=mt(/^(?:\w+script|data):/i),qw=mt(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g),um=mt(/^html$/i),Nw=mt(/^[a-z][.\w]*(-[.\w]+)+$/i);var pm=Object.freeze({__proto__:null,ARIA_ATTR:jw,ATTR_WHITESPACE:qw,CUSTOM_ELEMENT:Nw,DATA_ATTR:Rw,DOCTYPE_NAME:um,ERB_EXPR:Dw,IS_ALLOWED_URI:dm,IS_SCRIPT_OR_DATA:Pw,MUSTACHE_EXPR:Bw,TMPLIT_EXPR:Mw});const Gs={element:1,text:3,progressingInstruction:7,comment:8,document:9},Ow=function(){return typeof window>"u"?null:window},Hw=function(t,n){if(typeof t!="object"||typeof t.createPolicy!="function")return null;let i=null;const s="data-tt-policy-suffix";n&&n.hasAttribute(s)&&(i=n.getAttribute(s));const o="dompurify"+(i?"#"+i:"");try{return t.createPolicy(o,{createHTML(a){return a},createScriptURL(a){return a}})}catch{return console.warn("TrustedTypes policy "+o+" could not be created."),null}},mm=function(){return{afterSanitizeAttributes:[],afterSanitizeElements:[],afterSanitizeShadowDOM:[],beforeSanitizeAttributes:[],beforeSanitizeElements:[],beforeSanitizeShadowDOM:[],uponSanitizeAttribute:[],uponSanitizeElement:[],uponSanitizeShadowNode:[]}};function fm(){let e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:Ow();const t=N=>fm(N);if(t.version="3.3.1",t.removed=[],!e||!e.document||e.document.nodeType!==Gs.document||!e.Element)return t.isSupported=!1,t;let{document:n}=e;const i=n,s=i.currentScript,{DocumentFragment:o,HTMLTemplateElement:a,Node:r,Element:l,NodeFilter:c,NamedNodeMap:d=e.NamedNodeMap||e.MozNamedAttrMap,HTMLFormElement:p,DOMParser:f,trustedTypes:h}=e,v=l.prototype,w=Us(v,"cloneNode"),y=Us(v,"remove"),k=Us(v,"nextSibling"),$=Us(v,"childNodes"),E=Us(v,"parentNode");if(typeof a=="function"){const N=n.createElement("template");N.content&&N.content.ownerDocument&&(n=N.content.ownerDocument)}let L,q="";const{implementation:U,createNodeIterator:P,createDocumentFragment:ie,getElementsByTagName:Z}=n,{importNode:S}=i;let G=mm();t.isSupported=typeof im=="function"&&typeof E=="function"&&U&&U.createHTMLDocument!==void 0;const{MUSTACHE_EXPR:x,ERB_EXPR:M,TMPLIT_EXPR:R,DATA_ATTR:me,ARIA_ATTR:tt,IS_SCRIPT_OR_DATA:nt,ATTR_WHITESPACE:Et,CUSTOM_ELEMENT:vn}=pm;let{IS_ALLOWED_URI:Zt}=pm,de=null;const ce=V({},[...am,...nc,...ic,...sc,...rm]);let Se=null;const Xt=V({},[...lm,...oc,...cm,...Ca]);let se=Object.seal(Zl(null,{tagNameCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},attributeNameCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},allowCustomizedBuiltInElements:{writable:!0,configurable:!1,enumerable:!0,value:!1}})),wi=null,B=null;const fe=Object.seal(Zl(null,{tagCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},attributeCheck:{writable:!0,configurable:!1,enumerable:!0,value:null}}));let Ls=!0,As=!0,ba=!1,ya=!0,bn=!1,Rl=!0,$i=!1,Ap=!1,Cp=!1,Cs=!1,jl=!1,Pl=!1,ky=!0,_y=!1;const oC="user-content-";let Bp=!0,wa=!1,Bs={},Jt=null;const Dp=V({},["annotation-xml","audio","colgroup","desc","foreignobject","head","iframe","math","mi","mn","mo","ms","mtext","noembed","noframes","noscript","plaintext","script","style","svg","template","thead","title","video","xmp"]);let Ey=null;const xy=V({},["audio","video","img","source","image","track"]);let Mp=null;const Iy=V({},["alt","class","for","id","label","name","pattern","placeholder","role","summary","title","value","style","xmlns"]),ql="http://www.w3.org/1998/Math/MathML",Nl="http://www.w3.org/2000/svg",yn="http://www.w3.org/1999/xhtml";let Ds=yn,Rp=!1,jp=null;const aC=V({},[ql,Nl,yn],ec);let Ol=V({},["mi","mo","mn","ms","mtext"]),Hl=V({},["annotation-xml"]);const rC=V({},["title","style","font","a","script"]);let $a=null;const lC=["application/xhtml+xml","text/html"],cC="text/html";let Le=null,Ms=null;const dC=n.createElement("form"),Sy=function(b){return b instanceof RegExp||b instanceof Function},Pp=function(){let b=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};if(!(Ms&&Ms===b)){if((!b||typeof b!="object")&&(b={}),b=Mt(b),$a=lC.indexOf(b.PARSER_MEDIA_TYPE)===-1?cC:b.PARSER_MEDIA_TYPE,Le=$a==="application/xhtml+xml"?ec:Aa,de=xt(b,"ALLOWED_TAGS")?V({},b.ALLOWED_TAGS,Le):ce,Se=xt(b,"ALLOWED_ATTR")?V({},b.ALLOWED_ATTR,Le):Xt,jp=xt(b,"ALLOWED_NAMESPACES")?V({},b.ALLOWED_NAMESPACES,ec):aC,Mp=xt(b,"ADD_URI_SAFE_ATTR")?V(Mt(Iy),b.ADD_URI_SAFE_ATTR,Le):Iy,Ey=xt(b,"ADD_DATA_URI_TAGS")?V(Mt(xy),b.ADD_DATA_URI_TAGS,Le):xy,Jt=xt(b,"FORBID_CONTENTS")?V({},b.FORBID_CONTENTS,Le):Dp,wi=xt(b,"FORBID_TAGS")?V({},b.FORBID_TAGS,Le):Mt({}),B=xt(b,"FORBID_ATTR")?V({},b.FORBID_ATTR,Le):Mt({}),Bs=xt(b,"USE_PROFILES")?b.USE_PROFILES:!1,Ls=b.ALLOW_ARIA_ATTR!==!1,As=b.ALLOW_DATA_ATTR!==!1,ba=b.ALLOW_UNKNOWN_PROTOCOLS||!1,ya=b.ALLOW_SELF_CLOSE_IN_ATTR!==!1,bn=b.SAFE_FOR_TEMPLATES||!1,Rl=b.SAFE_FOR_XML!==!1,$i=b.WHOLE_DOCUMENT||!1,Cs=b.RETURN_DOM||!1,jl=b.RETURN_DOM_FRAGMENT||!1,Pl=b.RETURN_TRUSTED_TYPE||!1,Cp=b.FORCE_BODY||!1,ky=b.SANITIZE_DOM!==!1,_y=b.SANITIZE_NAMED_PROPS||!1,Bp=b.KEEP_CONTENT!==!1,wa=b.IN_PLACE||!1,Zt=b.ALLOWED_URI_REGEXP||dm,Ds=b.NAMESPACE||yn,Ol=b.MATHML_TEXT_INTEGRATION_POINTS||Ol,Hl=b.HTML_INTEGRATION_POINTS||Hl,se=b.CUSTOM_ELEMENT_HANDLING||{},b.CUSTOM_ELEMENT_HANDLING&&Sy(b.CUSTOM_ELEMENT_HANDLING.tagNameCheck)&&(se.tagNameCheck=b.CUSTOM_ELEMENT_HANDLING.tagNameCheck),b.CUSTOM_ELEMENT_HANDLING&&Sy(b.CUSTOM_ELEMENT_HANDLING.attributeNameCheck)&&(se.attributeNameCheck=b.CUSTOM_ELEMENT_HANDLING.attributeNameCheck),b.CUSTOM_ELEMENT_HANDLING&&typeof b.CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements=="boolean"&&(se.allowCustomizedBuiltInElements=b.CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements),bn&&(As=!1),jl&&(Cs=!0),Bs&&(de=V({},rm),Se=[],Bs.html===!0&&(V(de,am),V(Se,lm)),Bs.svg===!0&&(V(de,nc),V(Se,oc),V(Se,Ca)),Bs.svgFilters===!0&&(V(de,ic),V(Se,oc),V(Se,Ca)),Bs.mathMl===!0&&(V(de,sc),V(Se,cm),V(Se,Ca))),b.ADD_TAGS&&(typeof b.ADD_TAGS=="function"?fe.tagCheck=b.ADD_TAGS:(de===ce&&(de=Mt(de)),V(de,b.ADD_TAGS,Le))),b.ADD_ATTR&&(typeof b.ADD_ATTR=="function"?fe.attributeCheck=b.ADD_ATTR:(Se===Xt&&(Se=Mt(Se)),V(Se,b.ADD_ATTR,Le))),b.ADD_URI_SAFE_ATTR&&V(Mp,b.ADD_URI_SAFE_ATTR,Le),b.FORBID_CONTENTS&&(Jt===Dp&&(Jt=Mt(Jt)),V(Jt,b.FORBID_CONTENTS,Le)),b.ADD_FORBID_CONTENTS&&(Jt===Dp&&(Jt=Mt(Jt)),V(Jt,b.ADD_FORBID_CONTENTS,Le)),Bp&&(de["#text"]=!0),$i&&V(de,["html","head","body"]),de.table&&(V(de,["tbody"]),delete wi.tbody),b.TRUSTED_TYPES_POLICY){if(typeof b.TRUSTED_TYPES_POLICY.createHTML!="function")throw Fs('TRUSTED_TYPES_POLICY configuration option must provide a "createHTML" hook.');if(typeof b.TRUSTED_TYPES_POLICY.createScriptURL!="function")throw Fs('TRUSTED_TYPES_POLICY configuration option must provide a "createScriptURL" hook.');L=b.TRUSTED_TYPES_POLICY,q=L.createHTML("")}else L===void 0&&(L=Hw(h,s)),L!==null&&typeof q=="string"&&(q=L.createHTML(""));ze&&ze(b),Ms=b}},Ty=V({},[...nc,...ic,...Aw]),Ly=V({},[...sc,...Cw]),uC=function(b){let T=E(b);(!T||!T.tagName)&&(T={namespaceURI:Ds,tagName:"template"});const j=Aa(b.tagName),be=Aa(T.tagName);return jp[b.namespaceURI]?b.namespaceURI===Nl?T.namespaceURI===yn?j==="svg":T.namespaceURI===ql?j==="svg"&&(be==="annotation-xml"||Ol[be]):!!Ty[j]:b.namespaceURI===ql?T.namespaceURI===yn?j==="math":T.namespaceURI===Nl?j==="math"&&Hl[be]:!!Ly[j]:b.namespaceURI===yn?T.namespaceURI===Nl&&!Hl[be]||T.namespaceURI===ql&&!Ol[be]?!1:!Ly[j]&&(rC[j]||!Ty[j]):!!($a==="application/xhtml+xml"&&jp[b.namespaceURI]):!1},en=function(b){Os(t.removed,{element:b});try{E(b).removeChild(b)}catch{y(b)}},ki=function(b,T){try{Os(t.removed,{attribute:T.getAttributeNode(b),from:T})}catch{Os(t.removed,{attribute:null,from:T})}if(T.removeAttribute(b),b==="is")if(Cs||jl)try{en(T)}catch{}else try{T.setAttribute(b,"")}catch{}},Ay=function(b){let T=null,j=null;if(Cp)b="<remove></remove>"+b;else{const Te=tc(b,/^[\r\n\t ]+/);j=Te&&Te[0]}$a==="application/xhtml+xml"&&Ds===yn&&(b='<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>'+b+"</body></html>");const be=L?L.createHTML(b):b;if(Ds===yn)try{T=new f().parseFromString(be,$a)}catch{}if(!T||!T.documentElement){T=U.createDocument(Ds,"template",null);try{T.documentElement.innerHTML=Rp?q:be}catch{}}const Fe=T.body||T.documentElement;return b&&j&&Fe.insertBefore(n.createTextNode(j),Fe.childNodes[0]||null),Ds===yn?Z.call(T,$i?"html":"body")[0]:$i?T.documentElement:Fe},Cy=function(b){return P.call(b.ownerDocument||b,b,c.SHOW_ELEMENT|c.SHOW_COMMENT|c.SHOW_TEXT|c.SHOW_PROCESSING_INSTRUCTION|c.SHOW_CDATA_SECTION,null)},qp=function(b){return b instanceof p&&(typeof b.nodeName!="string"||typeof b.textContent!="string"||typeof b.removeChild!="function"||!(b.attributes instanceof d)||typeof b.removeAttribute!="function"||typeof b.setAttribute!="function"||typeof b.namespaceURI!="string"||typeof b.insertBefore!="function"||typeof b.hasChildNodes!="function")},By=function(b){return typeof r=="function"&&b instanceof r};function wn(N,b,T){La(N,j=>{j.call(t,b,T,Ms)})}const Dy=function(b){let T=null;if(wn(G.beforeSanitizeElements,b,null),qp(b))return en(b),!0;const j=Le(b.nodeName);if(wn(G.uponSanitizeElement,b,{tagName:j,allowedTags:de}),Rl&&b.hasChildNodes()&&!By(b.firstElementChild)&&Ve(/<[/\w!]/g,b.innerHTML)&&Ve(/<[/\w!]/g,b.textContent)||b.nodeType===Gs.progressingInstruction||Rl&&b.nodeType===Gs.comment&&Ve(/<[/\w]/g,b.data))return en(b),!0;if(!(fe.tagCheck instanceof Function&&fe.tagCheck(j))&&(!de[j]||wi[j])){if(!wi[j]&&Ry(j)&&(se.tagNameCheck instanceof RegExp&&Ve(se.tagNameCheck,j)||se.tagNameCheck instanceof Function&&se.tagNameCheck(j)))return!1;if(Bp&&!Jt[j]){const be=E(b)||b.parentNode,Fe=$(b)||b.childNodes;if(Fe&&be){const Te=Fe.length;for(let ct=Te-1;ct>=0;--ct){const $n=w(Fe[ct],!0);$n.__removalCount=(b.__removalCount||0)+1,be.insertBefore($n,k(b))}}}return en(b),!0}return b instanceof l&&!uC(b)||(j==="noscript"||j==="noembed"||j==="noframes")&&Ve(/<\/no(script|embed|frames)/i,b.innerHTML)?(en(b),!0):(bn&&b.nodeType===Gs.text&&(T=b.textContent,La([x,M,R],be=>{T=Hs(T,be," ")}),b.textContent!==T&&(Os(t.removed,{element:b.cloneNode()}),b.textContent=T)),wn(G.afterSanitizeElements,b,null),!1)},My=function(b,T,j){if(ky&&(T==="id"||T==="name")&&(j in n||j in dC))return!1;if(!(As&&!B[T]&&Ve(me,T))){if(!(Ls&&Ve(tt,T))){if(!(fe.attributeCheck instanceof Function&&fe.attributeCheck(T,b))){if(!Se[T]||B[T]){if(!(Ry(b)&&(se.tagNameCheck instanceof RegExp&&Ve(se.tagNameCheck,b)||se.tagNameCheck instanceof Function&&se.tagNameCheck(b))&&(se.attributeNameCheck instanceof RegExp&&Ve(se.attributeNameCheck,T)||se.attributeNameCheck instanceof Function&&se.attributeNameCheck(T,b))||T==="is"&&se.allowCustomizedBuiltInElements&&(se.tagNameCheck instanceof RegExp&&Ve(se.tagNameCheck,j)||se.tagNameCheck instanceof Function&&se.tagNameCheck(j))))return!1}else if(!Mp[T]){if(!Ve(Zt,Hs(j,Et,""))){if(!((T==="src"||T==="xlink:href"||T==="href")&&b!=="script"&&Iw(j,"data:")===0&&Ey[b])){if(!(ba&&!Ve(nt,Hs(j,Et,"")))){if(j)return!1}}}}}}}return!0},Ry=function(b){return b!=="annotation-xml"&&tc(b,vn)},jy=function(b){wn(G.beforeSanitizeAttributes,b,null);const{attributes:T}=b;if(!T||qp(b))return;const j={attrName:"",attrValue:"",keepAttr:!0,allowedAttributes:Se,forceKeepAttr:void 0};let be=T.length;for(;be--;){const Fe=T[be],{name:Te,namespaceURI:ct,value:$n}=Fe,Rs=Le(Te),Np=$n;let qe=Te==="value"?Np:Sw(Np);if(j.attrName=Rs,j.attrValue=qe,j.keepAttr=!0,j.forceKeepAttr=void 0,wn(G.uponSanitizeAttribute,b,j),qe=j.attrValue,_y&&(Rs==="id"||Rs==="name")&&(ki(Te,b),qe=oC+qe),Rl&&Ve(/((--!?|])>)|<\/(style|title|textarea)/i,qe)){ki(Te,b);continue}if(Rs==="attributename"&&tc(qe,"href")){ki(Te,b);continue}if(j.forceKeepAttr)continue;if(!j.keepAttr){ki(Te,b);continue}if(!ya&&Ve(/\/>/i,qe)){ki(Te,b);continue}bn&&La([x,M,R],qy=>{qe=Hs(qe,qy," ")});const Py=Le(b.nodeName);if(!My(Py,Rs,qe)){ki(Te,b);continue}if(L&&typeof h=="object"&&typeof h.getAttributeType=="function"&&!ct)switch(h.getAttributeType(Py,Rs)){case"TrustedHTML":{qe=L.createHTML(qe);break}case"TrustedScriptURL":{qe=L.createScriptURL(qe);break}}if(qe!==Np)try{ct?b.setAttributeNS(ct,Te,qe):b.setAttribute(Te,qe),qp(b)?en(b):om(t.removed)}catch{ki(Te,b)}}wn(G.afterSanitizeAttributes,b,null)},pC=function N(b){let T=null;const j=Cy(b);for(wn(G.beforeSanitizeShadowDOM,b,null);T=j.nextNode();)wn(G.uponSanitizeShadowNode,T,null),Dy(T),jy(T),T.content instanceof o&&N(T.content);wn(G.afterSanitizeShadowDOM,b,null)};return t.sanitize=function(N){let b=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},T=null,j=null,be=null,Fe=null;if(Rp=!N,Rp&&(N="<!-->"),typeof N!="string"&&!By(N))if(typeof N.toString=="function"){if(N=N.toString(),typeof N!="string")throw Fs("dirty is not a string, aborting")}else throw Fs("toString is not a function");if(!t.isSupported)return N;if(Ap||Pp(b),t.removed=[],typeof N=="string"&&(wa=!1),wa){if(N.nodeName){const $n=Le(N.nodeName);if(!de[$n]||wi[$n])throw Fs("root node is forbidden and cannot be sanitized in-place")}}else if(N instanceof r)T=Ay("<!---->"),j=T.ownerDocument.importNode(N,!0),j.nodeType===Gs.element&&j.nodeName==="BODY"||j.nodeName==="HTML"?T=j:T.appendChild(j);else{if(!Cs&&!bn&&!$i&&N.indexOf("<")===-1)return L&&Pl?L.createHTML(N):N;if(T=Ay(N),!T)return Cs?null:Pl?q:""}T&&Cp&&en(T.firstChild);const Te=Cy(wa?N:T);for(;be=Te.nextNode();)Dy(be),jy(be),be.content instanceof o&&pC(be.content);if(wa)return N;if(Cs){if(jl)for(Fe=ie.call(T.ownerDocument);T.firstChild;)Fe.appendChild(T.firstChild);else Fe=T;return(Se.shadowroot||Se.shadowrootmode)&&(Fe=S.call(i,Fe,!0)),Fe}let ct=$i?T.outerHTML:T.innerHTML;return $i&&de["!doctype"]&&T.ownerDocument&&T.ownerDocument.doctype&&T.ownerDocument.doctype.name&&Ve(um,T.ownerDocument.doctype.name)&&(ct="<!DOCTYPE "+T.ownerDocument.doctype.name+`>
`+ct),bn&&La([x,M,R],$n=>{ct=Hs(ct,$n," ")}),L&&Pl?L.createHTML(ct):ct},t.setConfig=function(){let N=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};Pp(N),Ap=!0},t.clearConfig=function(){Ms=null,Ap=!1},t.isValidAttribute=function(N,b,T){Ms||Pp({});const j=Le(N),be=Le(b);return My(j,be,T)},t.addHook=function(N,b){typeof b=="function"&&Os(G[N],b)},t.removeHook=function(N,b){if(b!==void 0){const T=Ew(G[N],b);return T===-1?void 0:xw(G[N],T,1)[0]}return om(G[N])},t.removeHooks=function(N){G[N]=[]},t.removeAllHooks=function(){G=mm()},t}var Ba=fm();const ac="chaotic_";function it(e){try{return localStorage.getItem(ac+e)}catch{return null}}function ft(e,t){try{localStorage.setItem(ac+e,t)}catch{}}function Rt(e){try{localStorage.removeItem(ac+e)}catch{}}function rc(){return it("token")}function Fw(e){e?ft("token",e):Rt("token")}function Uw(){return it("theme")}function Gw(e){ft("theme",e)}function hm(){return it("last_project")}function lc(e){ft("last_project",e)}function zw(){return it("onboarding_complete")==="true"}function Vw(){ft("onboarding_complete","true")}function Kw(){Rt("onboarding_complete")}function Ww(e){return e?it(`issues_filters_${e}`):null}function Yw(e,t){e&&(t?ft(`issues_filters_${e}`,t):Rt(`issues_filters_${e}`))}function gm(e){return it(`comment_draft_${e}`)}function Da(e,t){t?ft(`comment_draft_${e}`,t):Rt(`comment_draft_${e}`)}function vm(e){try{const t=JSON.parse(e);return t&&typeof t=="object"&&typeof t.draft=="string"?t:null}catch{return null}}function _i(e){const t=it(`description_draft_${e}`);if(!t)return null;const n=vm(t);return n?n.draft:t}function bm(e){const t=it(`description_draft_${e}`);if(!t)return null;const n=vm(t);return n&&typeof n.basedOn=="string"?n.basedOn:null}function kn(e,t,n=""){t?ft(`description_draft_${e}`,JSON.stringify({draft:t,basedOn:n})):Rt(`description_draft_${e}`)}function ym(e){try{const t=JSON.parse(e);return t&&typeof t=="object"&&t.draft&&typeof t.draft=="object"?t:null}catch{return null}}function wm(e){var n;const t=it(`document_draft_${e}`);return t?((n=ym(t))==null?void 0:n.draft)??null:null}function Qw(e){const t=it(`document_draft_${e}`);if(!t)return null;const n=ym(t);return n&&n.basedOn&&typeof n.basedOn=="object"?n.basedOn:null}function Ma(e,t,n=null){t&&(t.title||t.content||t.icon)?ft(`document_draft_${e}`,JSON.stringify({draft:t,basedOn:n})):Rt(`document_draft_${e}`)}function Zw(){return{title:it("create_issue_title"),description:it("create_issue_description")}}function $m(e,t){e?ft("create_issue_title",e):Rt("create_issue_title"),t?ft("create_issue_description",t):Rt("create_issue_description")}function Xw(){Rt("create_issue_title"),Rt("create_issue_description")}function Jw(){return it("doc_view_mode")}function e$(e){ft("doc_view_mode",e)}function t$(){return it("composer_mode")==="markdown"?"markdown":"rich"}function km(e){ft("composer_mode",e==="markdown"?"markdown":"rich")}const n$="chaotic-boot-cache",cc="snapshot",dc="last",_m=1,i$=336*60*60*1e3,s$=250;let Vn=null;function o$(){return Vn||(Vn=new Promise((e,t)=>{var i;let n;try{n=(i=globalThis.indexedDB)==null?void 0:i.open(n$,1)}catch(s){t(s);return}if(!n){t(new Error("IndexedDB unavailable"));return}n.onupgradeneeded=()=>n.result.createObjectStore(cc),n.onsuccess=()=>{const s=n.result;s.onversionchange=()=>{s.close(),Vn=null},e(s)},n.onerror=()=>t(n.error),n.onblocked=()=>t(new Error("IndexedDB blocked"))}),Vn.catch(()=>{Vn=null}),Vn)}function uc(e,t){return o$().then(n=>new Promise((i,s)=>{const o=n.transaction(cc,e),a=t(o.objectStore(cc));o.oncomplete=()=>i(a==null?void 0:a.result),o.onerror=()=>s(o.error),o.onabort=()=>s(o.error)}))}function Em(e){var t;try{const n=String(e).split(".")[1];if(!n)return null;const i=atob(n.replace(/-/g,"+").replace(/_/g,"/")),s=(t=JSON.parse(i))==null?void 0:t.sub;return typeof s=="string"&&s?s:null}catch{return null}}function a$(e){if(!e)return Promise.resolve(null);const t=uc("readonly",i=>i.get(dc)).then(i=>!i||i.version!==_m||i.userId!==e||!(Date.now()-i.savedAt<i$)?null:i).catch(()=>null),n=new Promise(i=>setTimeout(()=>i(null),s$));return Promise.race([t,n])}function r$(e,t){if(!e)return Promise.resolve();const n={...t,version:_m,userId:e,savedAt:Date.now()};return uc("readwrite",i=>i.put(n,dc)).then(()=>{},()=>{})}function pc(){return uc("readwrite",e=>e.delete(dc)).then(()=>{},()=>{})}const zs=/^[0-9a-f-]{36}$/,l$=/^\/api\/attachments\/([0-9a-f-]{36})\/content$/;function xm(e){if(typeof e!="string"||e==="")return null;const t=window.location.origin;let n;try{n=new URL(e,t)}catch{return null}if(n.origin!==t||n.search!==""||n.hash!==""||n.username||n.password)return null;const i=l$.exec(n.pathname);return i?i[1]:null}function c$(e){for(const t of e.querySelectorAll("img[src]")){const n=xm(t.getAttribute("src"));n&&(t.removeAttribute("src"),t.removeAttribute("srcset"),t.setAttribute("data-attachment-id",n),t.classList.add("attachment-inline"),!t.closest("a[href]")&&(t.setAttribute("data-action","open-attachment"),t.setAttribute("tabindex","0"),t.setAttribute("role","button"),t.setAttribute("aria-label",`View ${t.getAttribute("alt")||"image"}`)))}for(const t of e.querySelectorAll("a[href]")){const n=xm(t.getAttribute("href"));n&&(t.setAttribute("data-attachment-ref",n),t.setAttribute("data-action","open-attachment"),t.classList.add("attachment-link"))}}const Im="/api";class d${constructor(){this.token=rc()}setToken(t){this.token=t,Fw(t)}getToken(){return this.token}async request(t,n,i=null,{headers:s=null}={}){const o={"Content-Type":"application/json","X-Chaotic-Interactive":"1"};this.token&&(o.Authorization=`Bearer ${this.token}`),s&&Object.assign(o,s);const a={method:t,headers:o},r=typeof Blob<"u"&&i instanceof Blob;r&&(o["Content-Type"]=i.type||"application/octet-stream"),i&&(t==="POST"||t==="PATCH"||t==="PUT")&&(a.body=r?i:JSON.stringify(i));let l;try{l=await fetch(`${Im}${n}`,a)}catch(d){const p=new Error("Network error - check your connection");throw p.isNetworkError=!0,p.cause=d,p}if(l.status===204)return null;let c;try{c=await l.json()}catch{const d=l.headers.get("content-type")||"unknown";throw l.ok?new Error(`Invalid response from server (expected JSON, got ${d})`):new Error(`Request failed (${l.status})`)}if(!l.ok){let d;typeof c.detail=="string"?d=c.detail:c.detail&&typeof c.detail=="object"&&c.detail.message?d=c.detail.message:d="An error occurred";const p=new Error(d);throw p.status=l.status,p.detail=c.detail,p}return c}async signup(t,n,i){return this.request("POST","/auth/signup",{name:t,email:n,password:i})}async login(t,n){const i=await this.request("POST","/auth/login",{email:t,password:n,client:"web"});return this.setToken(i.access_token),i}async getMe(){return this.request("GET","/auth/me")}async requestEmailVerification(){return this.request("POST","/auth/email-verification")}async confirmEmailVerification(t){return this.request("POST","/auth/email-verification/confirm",{code:t})}async changePassword(t,n){return this.request("POST","/auth/password",{current_password:t,new_password:n})}async getOAuthRequest(t){return this.request("GET",`/oauth/requests/${encodeURIComponent(t)}`)}async approveOAuthRequest(t,n){return this.request("POST",`/oauth/requests/${encodeURIComponent(t)}/approve`,n)}async denyOAuthRequest(t){return this.request("POST",`/oauth/requests/${encodeURIComponent(t)}/deny`,{})}logout(){this.setToken(null),pc()}async getUser(t){return this.request("GET",`/users/${t}`)}async updateMe(t){return this.request("PATCH","/users/me",t)}async uploadAvatar(t){return this.request("PUT","/users/me/avatar",t)}async deleteAvatar(){return this.request("DELETE","/users/me/avatar")}async uploadAgentAvatar(t,n){return this.request("PUT",`/agents/${t}/avatar`,n)}async deleteAgentAvatar(t){return this.request("DELETE",`/agents/${t}/avatar`)}async createTeam(t){return this.request("POST","/teams",t)}async getMyTeams(){return this.request("GET","/teams")}async getTeam(t){return this.request("GET",`/teams/${t}`)}async updateTeam(t,n){return this.request("PATCH",`/teams/${t}`,n)}async deleteTeam(t){return this.request("DELETE",`/teams/${t}`)}async getTeamMembers(t){return this.request("GET",`/teams/${t}/members`)}async updateMemberRole(t,n,i){return this.request("PATCH",`/teams/${t}/members/${n}`,{role:i})}async removeMember(t,n){return this.request("DELETE",`/teams/${t}/members/${n}`)}async createInvitation(t,n,i="member"){return this.request("POST",`/teams/${t}/invitations`,{email:n,role:i})}async getTeamInvitations(t){return this.request("GET",`/teams/${t}/invitations`)}async getInvitation(t){return this.request("GET",`/teams/invitations/${encodeURIComponent(t)}`)}async acceptInvitation(t,n){const i=`/teams/invitations/${encodeURIComponent(t)}/accept`;return n===void 0?this.request("POST",i):this.request("POST",i,{code:n})}async deleteInvitation(t,n){return this.request("DELETE",`/teams/${t}/invitations/${n}`)}async issueInvitationVerificationCode(t,n){return this.request("POST",`/teams/${t}/invitations/${encodeURIComponent(n)}/verification-code`)}async createProject(t,n){return this.request("POST",`/teams/${t}/projects`,n)}async getProjects(t){return this.request("GET",`/teams/${t}/projects`)}async getProject(t){return this.request("GET",`/projects/${t}`)}async updateProject(t,n){return this.request("PATCH",`/projects/${t}`,n)}async deleteProject(t){return this.request("DELETE",`/projects/${t}`)}async createIssue(t,n){return this.request("POST",`/projects/${t}/issues`,n)}async getIssues(t={}){const n=new URLSearchParams;return Object.entries(t).forEach(([i,s])=>{s==null||s===""||(Array.isArray(s)?s.forEach(o=>n.append(i,o)):n.append(i,s))}),this.request("GET",`/issues?${n.toString()}`)}async queryIssues({projectId:t=null,teamId:n=null,where:i=null,filter:s=null,order:o=null,skip:a=0,limit:r=100}={}){let l;if(t)l=`/projects/${encodeURIComponent(t)}/issues/query`;else if(n)l=`/teams/${encodeURIComponent(n)}/issues/query`;else throw new Error("queryIssues needs a projectId or a teamId");const c=new URLSearchParams;return i!=null&&i!==""&&c.set("where",i),s&&c.set("filter",typeof s=="string"?s:JSON.stringify(s)),o&&c.set("order",o),c.set("skip",String(a)),c.set("limit",String(r)),this.request("GET",`${l}?${c.toString()}`)}async searchIssues(t,n,i=null,s=0,o=50){let a=`/issues/search?team_id=${t}&q=${encodeURIComponent(n)}&skip=${s}&limit=${o}`;return i&&(a+=`&project_id=${i}`),this.request("GET",a)}async getTeamIssues(t,n={}){const i=new URLSearchParams({team_id:t});return Object.entries(n).forEach(([s,o])=>{o==null||o===""||(Array.isArray(o)?o.forEach(a=>i.append(s,a)):i.append(s,o))}),this.request("GET",`/issues?${i.toString()}`)}async getIssue(t){return this.request("GET",`/issues/${t}`)}async getIssueByIdentifier(t){return this.request("GET",`/issues/identifier/${t}`)}async updateIssue(t,n){return this.request("PATCH",`/issues/${t}`,n)}async deleteIssue(t){return this.request("DELETE",`/issues/${t}`)}async getIssueDescriptionRevisions(t){return this.request("GET",`/issues/${t}/description-revisions`)}async getIssueDescriptionRevision(t,n){return this.request("GET",`/issues/${t}/description-revisions/${n}`)}async createComment(t,n){return this.request("POST",`/issues/${t}/comments`,{content:n})}async getComments(t){return this.request("GET",`/issues/${t}/comments`)}async getCommentsPage(t,{skip:n,limit:i,after:s}={}){const o=new URLSearchParams;return n!==void 0&&o.set("skip",n),i!==void 0&&o.set("limit",i),s&&o.set("after",s),this.request("GET",`/issues/${t}/comments?${o}`)}async updateComment(t,n,i){return this.request("PATCH",`/issues/${t}/comments/${n}`,{content:i})}async deleteComment(t,n){return this.request("DELETE",`/issues/${t}/comments/${n}`)}async getActivities(t,n=0,i=50){return this.request("GET",`/issues/${t}/activities?skip=${n}&limit=${i}`)}async getTeamActivities(t,n=0,i=20,{projectId:s}={}){let o=`/issues/activities?team_id=${t}&skip=${n}&limit=${i}`;return s&&(o+=`&project_id=${s}`),this.request("GET",o)}async getProjectEpicProgress(t){return this.request("GET",`/projects/${t}/epics`)}async getEpicOverview(t,{activitySkip:n=0,activityLimit:i=50}={}){const s=new URLSearchParams({activity_skip:n,activity_limit:i});return this.request("GET",`/issues/${t}/epic-overview?${s.toString()}`)}async getTeamEpicProgress(t){return this.request("GET",`/teams/${t}/epics`)}async getSubIssues(t){return this.request("GET",`/issues/${t}/sub-issues`)}async getRelations(t){return this.request("GET",`/issues/${t}/relations`)}async createRelation(t,n,i="blocks"){return this.request("POST",`/issues/${t}/relations`,{related_issue_id:n,relation_type:i})}async deleteRelation(t,n){return this.request("DELETE",`/issues/${t}/relations/${n}`)}async getAttachments(t){return this.request("GET",`/issues/${t}/attachments`)}async uploadAttachment(t,n,{idempotencyKey:i}={}){const s=encodeURIComponent(n.name||"file"),o=i?{"Idempotency-Key":i}:null;return this.request("POST",`/issues/${t}/attachments?filename=${s}`,n,{headers:o})}async deleteAttachment(t){return this.request("DELETE",`/attachments/${encodeURIComponent(t)}`)}async fetchAttachmentContent(t){if(!zs.test(t))throw new Error("Not an attachment id");const n={};this.token&&(n.Authorization=`Bearer ${this.token}`);let i;try{i=await fetch(`${Im}/attachments/${t}/content`,{headers:n,credentials:"same-origin",redirect:"error"})}catch(s){const o=new Error("Network error - check your connection");throw o.isNetworkError=!0,o.cause=s,o}if(!i.ok){let s=null;try{s=(await i.json()).detail}catch{}const o=typeof s=="string"?s:(s==null?void 0:s.message)||`Request failed (${i.status})`,a=new Error(o);throw a.status=i.status,a.detail=s,a}return i.blob()}async getSprints(t,n=null){let i=`/projects/${t}/sprints`;return n&&(i+=`?sprint_status=${n}`),this.request("GET",i)}async getSprint(t){return this.request("GET",`/sprints/${t}`)}async updateSprint(t,n){return this.request("PATCH",`/sprints/${t}`,n)}async closeSprint(t){return this.request("POST",`/sprints/${t}/close`)}async getCurrentSprint(t){return this.request("GET",`/sprints/current?project_id=${t}`)}async getSprintTransactions(t){return this.request("GET",`/sprints/${t}/transactions`)}async createRitual(t,n){return this.request("POST",`/projects/${t}/rituals`,n)}async getRituals(t){return this.request("GET",`/projects/${t}/rituals`)}async getRitual(t){return this.request("GET",`/rituals/${t}`)}async updateRitual(t,n){return this.request("PATCH",`/rituals/${t}`,n)}async deleteRitual(t){return this.request("DELETE",`/rituals/${t}`)}async getLimboStatus(t){return this.request("GET",`/rituals/limbo?project_id=${t}`)}attestationBody(t,n){const i={};return t&&(i.note=t),n&&n.document_id&&(i.document_id=n.document_id),n&&n.url&&(i.url=n.url),i}async attestRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/attest?project_id=${n}`,this.attestationBody(i,s))}async approveAttestation(t,n){return this.request("POST",`/rituals/${t}/approve?project_id=${n}`,{})}async completeGateRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/complete?project_id=${n}`,this.attestationBody(i,s))}async getRitualGroups(t){return this.request("GET",`/rituals/groups?project_id=${t}`)}async createRitualGroup(t,n){return this.request("POST",`/rituals/groups?project_id=${t}`,n)}async updateRitualGroup(t,n){return this.request("PATCH",`/rituals/groups/${t}`,n)}async deleteRitualGroup(t){return this.request("DELETE",`/rituals/groups/${t}`)}async getTicketRitualsStatus(t){return this.request("GET",`/rituals/issue/${t}/pending`)}async attestTicketRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/attest-issue/${n}`,this.attestationBody(i,s))}async completeTicketGateRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/complete-issue/${n}`,this.attestationBody(i,s))}async approveTicketRitual(t,n){return this.request("POST",`/rituals/${t}/approve-issue/${n}`,{})}async rejectTicketRitual(t,n,i){return this.request("POST",`/rituals/${t}/reject-issue/${n}`,{note:i})}async createDocument(t,n){return this.request("POST",`/teams/${t}/documents`,n)}async getDocuments(t,n=null,i=null,s=null,o=null){let a=`/teams/${t}/documents`;const r=[];return n&&r.push(`project_id=${n}`),s&&r.push(`sprint_id=${s}`),i&&r.push(`search=${encodeURIComponent(i)}`),o&&r.push(`limit=${encodeURIComponent(o)}`),r.length&&(a+=`?${r.join("&")}`),this.request("GET",a)}async getDocument(t){return this.request("GET",`/documents/${encodeURIComponent(t)}`)}async updateDocument(t,n){return this.request("PATCH",`/documents/${encodeURIComponent(t)}`,n)}async deleteDocument(t){return this.request("DELETE",`/documents/${encodeURIComponent(t)}`)}async getDocumentRevisions(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/revisions`)}async getDocumentRevision(t,n){return this.request("GET",`/documents/${encodeURIComponent(t)}/revisions/${n}`)}async getDocumentIssues(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/issues`)}async linkDocumentToIssue(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/issues/${n}`)}async unlinkDocumentFromIssue(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/issues/${n}`)}async getIssueDocuments(t){return this.request("GET",`/issues/${t}/documents`)}async getDocumentComments(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/comments`)}async getDocumentCommentsPage(t,{skip:n=0,limit:i=100}={}){return this.request("GET",`/documents/${encodeURIComponent(t)}/comments?skip=${n}&limit=${i}`)}async createDocumentComment(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/comments`,{content:n})}async updateDocumentComment(t,n,i){return this.request("PATCH",`/documents/${encodeURIComponent(t)}/comments/${n}`,{content:i})}async deleteDocumentComment(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/comments/${n}`)}async getDocumentLabels(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/labels`)}async addLabelToDocument(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/labels/${n}`)}async removeLabelFromDocument(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/labels/${n}`)}async createLabel(t,n){return this.request("POST",`/teams/${t}/labels`,n)}async getLabels(t){return this.request("GET",`/teams/${t}/labels`)}async getLabel(t){return this.request("GET",`/labels/${t}`)}async updateLabel(t,n){return this.request("PATCH",`/labels/${t}`,n)}async deleteLabel(t){return this.request("DELETE",`/labels/${t}`)}async createApiKey(t){return this.request("POST","/api-keys",{name:t})}async getApiKeys(){return this.request("GET","/api-keys")}async revokeApiKey(t){return this.request("DELETE",`/api-keys/${t}`)}async getConnections(){return this.request("GET","/oauth/connections")}async revokeConnection(t){return this.request("DELETE",`/oauth/connections/${encodeURIComponent(t)}`)}async getPushDevices(){return this.request("GET","/push/devices")}async deletePushDevice(t){return this.request("DELETE",`/push/devices/${encodeURIComponent(t)}`)}async createTeamAgent(t,n,i=null,s=!1){const o={name:n,avatar_url:i};return s&&(o.can_register=!0),this.request("POST",`/teams/${t}/agents`,o)}async createProjectAgent(t,n,i=null,s=!1){const o={name:n,avatar_url:i};return s&&(o.can_register=!0),this.request("POST",`/projects/${t}/agents`,o)}async getTeamRoster(t,{includeIdle:n=!1}={}){const i=n?"?include_idle=true":"";return this.request("GET",`/teams/${t}/roster${i}`)}async getTeamAgents(t){return this.request("GET",`/teams/${t}/agents`)}async getAgent(t){return this.request("GET",`/agents/${t}`)}async updateAgent(t,n){return this.request("PATCH",`/agents/${t}`,n)}async deleteAgent(t){return this.request("DELETE",`/agents/${t}`)}async createAgentKey(t){return this.request("POST",`/agents/${t}/keys`)}async getAgentKeys(t){return this.request("GET",`/agents/${encodeURIComponent(t)}/keys`)}async getInbox(t,{unread:n=!1,kinds:i=null,includeArchived:s=!1,skip:o=0,limit:a=50}={}){const r=new URLSearchParams({team_id:t,skip:o,limit:a});n&&r.set("unread","true"),s&&r.set("include_archived","true");for(const l of i||[])r.append("kind",l);return this.request("GET",`/inbox?${r.toString()}`)}async getInboxUnreadCount(t){return this.request("GET",`/inbox/unread-count?team_id=${t}`)}async markInboxRead(t){return this.request("POST",`/inbox/${t}/read`,{})}async archiveInbox(t){return this.request("POST",`/inbox/${t}/archive`,{})}async markAllInboxRead(t){return this.request("POST",`/inbox/mark-all-read?team_id=${t}`,{})}}const g=new d$;function Ne(e){return e?e.replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase()):""}function Oe(e){return e?e==="no_priority"?"No Priority":e.replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase()):""}function Ae(e){if(!e)return"";const t=new Date(e);return isNaN(t.getTime())?"":t.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}function oe(e){if(typeof e!="string"||!/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(e))return"#888888";if(e.length===4){const[,t,n,i]=e;return`#${t}${t}${n}${n}${i}${i}`}return e}function u(e){if(!e)return"";const t={"&":"&amp;","<":"&lt;",">":"&gt;"};return String(e).replace(/[&<>]/g,n=>t[n])}function m(e){return u(e).replace(/'/g,"&#39;").replace(/"/g,"&quot;")}function u$(e,t=300){let n;const i=function(...s){clearTimeout(n),n=setTimeout(()=>e.apply(this,s),t)};return i.cancel=function(){clearTimeout(n)},i}function p$(e){const t={backlog:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-backlog"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>',todo:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-todo"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',in_progress:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-progress"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 0 12" fill="currentColor"/></svg>',in_review:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-review"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 6 6 6 6 0 0 1-6 6" fill="currentColor"/></svg>',done:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-done"><circle cx="8" cy="8" r="6" fill="currentColor"/><path d="M5 8l2 2 4-4" stroke="var(--bg-primary)" stroke-width="1.5" fill="none"/></svg>',canceled:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-canceled"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" stroke-width="1.5"/></svg>'};return t[e]||t.backlog}function Be(e){if(!e)return"";const t=new Date(e);if(isNaN(t.getTime()))return"";const i=new Date-t;if(i<0)return"in the future";const s=Math.floor(i/6e4),o=Math.floor(i/36e5),a=Math.floor(i/864e5);return s<1?"just now":s<60?`${s}m ago`:o<24?`${o}h ago`:a<7?`${a}d ago`:t.toLocaleDateString()}function We(e){return{task:"Task",bug:"Bug",feature:"Feature",chore:"Chore",docs:"Docs",tech_debt:"Tech Debt",refactor:"Refactor",epic:"Epic"}[e]||"Task"}const mc=/^\/api\/avatars\/[0-9a-f]{64}$/,m$=/^data:image\/(?:png|jpeg|webp|gif);base64,/;function fc(e){return typeof e=="string"&&(e.startsWith("https://")||m$.test(e)||mc.test(e))}function Sm(e){return typeof e!="string"||!e?null:fc(e)?e:/^[a-z][a-z0-9+.-]*:[\\/]{2}/i.test(e)||/^data:/i.test(e)||/^[\\/]/.test(e)?null:e}function ht(e,t="avatar-small"){const n=(e==null?void 0:e.name)||(e==null?void 0:e.email)||"User",i=Sm(e==null?void 0:e.avatar_url);return i?fc(i)?`<img class="${t} avatar-img" src="${m(i)}" alt="${m(n)}">`:`<div class="${t} avatar-emoji">${u(i)}</div>`:`<div class="${t}">${n.charAt(0).toUpperCase()}</div>`}function Tm(e,t=null){if(!e)return"";const n=t?`AI agent of ${t}`:"AI agent";return`<span class="badge badge-agent" title="${m(n)}">agent</span>`}function Ra(e){if(e!=null&&e.is_agent&&(e==null?void 0:e.kind)==="session"){const t=e.registered_by_name,n=t?`session · via ${t}`:"session",i=e.owner_name?`AI session identity of ${e.owner_name}`:"AI session identity";return`<span class="badge badge-agent" title="${m(i)}">${u(n)}</span>`}return Tm(e==null?void 0:e.is_agent,e==null?void 0:e.owner_name)}const f$=7,hc=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value"),Lm=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"selectedIndex"),h$='<svg class="picker-chevron" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>',g$='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';let Am=!1;function v$(){Am||(Am=!0,Object.defineProperty(HTMLSelectElement.prototype,"value",{...hc,set(e){var t;hc.set.call(this,e),(t=this._picker)==null||t.sync()}}),Object.defineProperty(HTMLSelectElement.prototype,"selectedIndex",{...Lm,set(e){var t;Lm.set.call(this,e),(t=this._picker)==null||t.sync()}}))}let $e=null,b$=0;function gc({restoreFocus:e=!0}={}){return $e?($e.close(e),!0):!1}function y$(e,{returnFocus:t=!1}={}){var i;const n=(i=e==null?void 0:e._picker)==null?void 0:i.button;if(!n||n.disabled||!n.isConnected||typeof n.checkVisibility=="function"&&!n.checkVisibility({visibilityProperty:!0}))return!1;if(($e==null?void 0:$e.select)!==e){const s=document.activeElement;vc(e,n,t?s&&s!==document.body?s:null:void 0)}return!0}function w$(e=document){e.querySelectorAll("select[data-picker]").forEach(Cm)}function Cm(e){var i;if(!e||e._picker)return((i=e==null?void 0:e._picker)==null?void 0:i.button)||null;const t=document.createElement("button");t.type="button",t.className="picker-btn",t.setAttribute("aria-haspopup","listbox"),t.setAttribute("aria-expanded","false"),e.id&&(t.dataset.pickerFor=e.id),t.innerHTML=`<span class="picker-label"></span>${h$}`,e.classList.add("picker-native"),e.setAttribute("aria-hidden","true"),e.tabIndex=-1,e.insertAdjacentElement("afterend",t);const n=()=>{Bm(e,t),($e==null?void 0:$e.select)===e&&$e.refresh()};return e._picker={button:t,sync:n},v$(),e.addEventListener("change",n),typeof MutationObserver<"u"&&new MutationObserver(n).observe(e,{childList:!0,subtree:!0,characterData:!0,attributes:!0,attributeFilter:["disabled","selected","hidden"]}),t.addEventListener("click",s=>{s.preventDefault(),($e==null?void 0:$e.select)===e?gc():vc(e,t)}),t.addEventListener("keydown",s=>{s.metaKey||s.ctrlKey||s.altKey||(["ArrowDown","ArrowUp","Enter"," "].includes(s.key)?(s.preventDefault(),s.stopPropagation(),($e==null?void 0:$e.select)!==e&&vc(e,t)):s.key.length===1&&e.dataset.pickerKeys!=="pass"&&s.stopPropagation())}),n(),t}function Bm(e,t){const n=e.options[e.selectedIndex],i=n?n.textContent.trim():"",s=(n==null?void 0:n.dataset.hint)||"",o=t.querySelector(".picker-label");o.textContent=i,s&&o.insertAdjacentHTML("afterbegin",`<span class="picker-label-hint">${u(s)}</span>`),t.disabled=e.disabled,t.title=i;const a=e.getAttribute("aria-label");a&&t.setAttribute("aria-label",i?`${a}: ${i}`:a)}function Dm(e){return[...e.options].filter(t=>!t.hidden).map(t=>({value:t.value,text:t.textContent.trim(),hint:t.dataset.hint||"",disabled:t.disabled}))}function $$(){const e=t=>{t.preventDefault(),t.stopPropagation()};document.addEventListener("click",e,{capture:!0,once:!0}),setTimeout(()=>document.removeEventListener("click",e,!0),1e3)}function vc(e,t,n){gc({restoreFocus:!1});const i=Dm(e),s=`picker-list-${++b$}`,o=i.length>=f$,a=e.getAttribute("aria-label")||"Options",r=document.createElement("div");r.className="picker-popover",r.tabIndex=-1,r.innerHTML=`
        ${o?`<input type="text" class="picker-search" placeholder="Filter…" aria-label="Filter ${m(a)}"
            role="combobox" aria-expanded="true" aria-controls="${s}" aria-autocomplete="list" autocomplete="off" spellcheck="false">`:""}
        <ul class="picker-list" role="listbox" id="${s}" tabindex="-1" aria-label="${m(a)}"></ul>
    `,document.body.appendChild(r);const l=r.querySelector(".picker-list"),c=r.querySelector(".picker-search"),d=x=>Math.max(0,x.findIndex(M=>!M.disabled));let p=i.findIndex(x=>x.value===e.value&&!x.disabled);p===-1&&(p=d(i));let f=i;const h=()=>{var M;l.innerHTML=f.length?f.map((R,me)=>`
                <li role="option" id="${s}-${me}" class="picker-option${me===p?" active":""}${R.disabled?" disabled":""}"
                    data-index="${me}" data-value="${m(R.value)}"
                    aria-selected="${R.value===e.value?"true":"false"}"${R.disabled?' aria-disabled="true"':""}>
                    <span class="picker-option-text">${u(R.text)}</span>
                    ${R.hint?`<span class="picker-option-hint">${u(R.hint)}</span>`:""}
                    ${R.value===e.value?`<span class="picker-check">${g$}</span>`:""}
                </li>`).join(""):'<li class="picker-empty" role="presentation">No matches</li>';const x=l.querySelector(".picker-option.active");x?(c||l).setAttribute("aria-activedescendant",x.id):(c||l).removeAttribute("aria-activedescendant"),(M=x==null?void 0:x.scrollIntoView)==null||M.call(x,{block:"nearest"})},v=()=>{var Zt,de;const x=l.scrollTop,M=t.getBoundingClientRect(),R=((Zt=window.visualViewport)==null?void 0:Zt.width)||window.innerWidth,me=((de=window.visualViewport)==null?void 0:de.height)||window.innerHeight;r.style.minWidth=`${Math.min(Math.max(M.width,220),R-16)}px`,r.style.maxHeight="",r.style.top="0px";const tt=r.offsetWidth||Math.max(M.width,220),nt=r.offsetHeight;r.style.left=`${Math.max(8,Math.min(M.left,R-tt-8))}px`;const Et=me-M.bottom-12,vn=M.top-12;if(nt>Et&&vn>Et){const ce=Math.max(120,vn);r.style.maxHeight=`${ce}px`,r.style.top=`${Math.max(8,M.top-4-Math.min(nt,ce))}px`}else r.style.maxHeight=`${Math.max(120,Et)}px`,r.style.top=`${M.bottom+4}px`;l.scrollTop=x},w=x=>{if(!x||x.disabled||e.disabled)return;if(![...e.options].some(R=>R.value===x.value&&!R.disabled)){S(!0);return}const M=x.value!==e.value;hc.set.call(e,x.value),Bm(e,t),S(!0),M&&e.dispatchEvent(new Event("change",{bubbles:!0}))},y=x=>{let M=p+x;for(;M>=0&&M<f.length&&f[M].disabled;)M+=x;M<0||M>=f.length||(p=M,h())},k=(x,M)=>{let R=x;for(;R>=0&&R<f.length&&f[R].disabled;)R+=M;R>=0&&R<f.length&&(p=R,h())},$=x=>{if(!(x.metaKey||x.ctrlKey))switch(x.stopPropagation(),x.key){case"ArrowDown":x.preventDefault(),y(1);break;case"ArrowUp":x.preventDefault(),y(-1);break;case"Home":c||(x.preventDefault(),k(0,1));break;case"End":c||(x.preventDefault(),k(f.length-1,-1));break;case"PageDown":x.preventDefault(),k(Math.min(f.length-1,p+8),-1);break;case"PageUp":x.preventDefault(),k(Math.max(0,p-8),1);break;case"Enter":x.preventDefault(),w(f[p]);break;case"Escape":x.preventDefault(),S(!0);break;case"Tab":S(!0);break;case" ":c||(x.preventDefault(),w(f[p]));break;default:if(!c&&x.key.length===1&&!x.metaKey&&!x.ctrlKey&&!x.altKey){E=(Date.now()-L<700?E:"")+x.key.toLowerCase(),L=Date.now();const M=f.findIndex(R=>!R.disabled&&R.text.toLowerCase().startsWith(E));M!==-1&&(p=M,h())}}};let E="",L=0;const q=()=>{const x=c.value.trim().toLowerCase();f=x?i.filter(R=>R.text.toLowerCase().includes(x)||R.hint.toLowerCase().includes(x)):i;const M=f.findIndex(R=>R.value===e.value&&!R.disabled);p=!x&&M!==-1?M:d(f),h()},U=x=>{if(r.contains(x.target)||t.contains(x.target))return;const M=t.closest("#modal-overlay");M&&M.contains(x.target)&&!x.target.closest(".modal")&&$$(),S(!1)},P=x=>{(x==null?void 0:x.type)==="scroll"&&x.target instanceof Node&&r.contains(x.target)||v()},ie=x=>{x.key!=="Escape"||r.contains(x.target)||(x.preventDefault(),x.stopPropagation(),S(!0))},Z=()=>S(!1);function S(x){var M,R;($e==null?void 0:$e.popover)===r&&($e=null,r.remove(),t.setAttribute("aria-expanded","false"),t.classList.remove("open"),t.removeAttribute("aria-controls"),document.removeEventListener("pointerdown",U,!0),document.removeEventListener("keydown",ie,!0),window.removeEventListener("popstate",Z),window.removeEventListener("resize",P),window.removeEventListener("scroll",P,!0),x&&(n===void 0?t.focus({preventScroll:!0}):n!=null&&n.isConnected?n.focus({preventScroll:!0}):(R=(M=document.activeElement)==null?void 0:M.blur)==null||R.call(M)))}l.addEventListener("click",x=>{const M=x.target.closest(".picker-option");M&&w(f[Number(M.dataset.index)])}),l.addEventListener("mousemove",x=>{const M=x.target.closest(".picker-option");if(!M)return;const R=Number(M.dataset.index);R!==p&&(p=R,h())}),r.addEventListener("keydown",$),c&&c.addEventListener("input",q),document.addEventListener("pointerdown",U,!0),document.addEventListener("keydown",ie,!0),window.addEventListener("popstate",Z),window.addEventListener("resize",P),window.addEventListener("scroll",P,!0),$e={select:e,button:t,popover:r,close:S,refresh:()=>{const x=Dm(e);!(x.length===i.length&&x.every((R,me)=>R.value===i[me].value&&R.text===i[me].text&&R.hint===i[me].hint&&R.disabled===i[me].disabled))||e.disabled?S(!1):h()}},t.setAttribute("aria-expanded","true"),t.setAttribute("aria-controls",s),t.classList.add("open"),h(),v(),(c||l).focus({preventScroll:!0})}let Ei=null;const k$='a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';let xi=null,Vs=!1,Ii=null;function bc(e){Ii=e||null}function _$(){return Ii?`Close this dialog? ${Ii[0].toUpperCase()}${Ii.slice(1)} will be kept as a draft; anything else you changed will be lost.`:"Close this dialog? Your changes will be lost."}function yc(){Vs=!0}function E$(){Vs=!1}function Mm(){var e;(e=document.querySelector('#modal-content input:not([type="hidden"]), #modal-content textarea')||document.querySelector("#modal-content select"))==null||e.focus()}function x$(){if(Vs)return!0;const e=document.getElementById("modal-content");if(!e)return!1;for(const t of e.querySelectorAll("input, textarea, select"))if(t.tagName==="SELECT"){const n=Array.from(t.options);if(t.multiple){if(n.some(i=>i.selected!==i.defaultSelected))return!0}else{const i=Math.max(0,n.findIndex(s=>s.defaultSelected));if(n.length&&t.selectedIndex!==i)return!0}}else{if(t.type==="hidden")continue;if(t.type==="checkbox"||t.type==="radio"){if(t.checked!==t.defaultChecked)return!0}else if(t.value!==t.defaultValue)return!0}return!1}function z(){Ii=null,xi=document.activeElement,Vs=!1,document.getElementById("modal-overlay").classList.remove("hidden"),setTimeout(()=>{try{const e=document.querySelector("#modal-content input, #modal-content textarea");e&&e.focus()}catch{}},50)}function F(){var e;Ii=null,on(),gc({restoreFocus:!1}),Vs=!1,document.getElementById("modal-overlay").classList.add("hidden"),(e=document.querySelector(".modal"))==null||e.classList.remove("modal-wide"),xi&&document.contains(xi)&&typeof xi.focus=="function"&&xi.focus(),xi=null}document.addEventListener("keydown",e=>{if(e.key!=="Tab")return;const t=document.getElementById("modal-overlay");if(!t||t.classList.contains("hidden"))return;const n=t.querySelector(".modal")||t,i=n.querySelectorAll(k$);if(i.length===0)return;const s=i[0],o=i[i.length-1];if(!n.contains(document.activeElement)){e.preventDefault(),s.focus();return}e.shiftKey&&document.activeElement===s?(e.preventDefault(),o.focus()):!e.shiftKey&&document.activeElement===o&&(e.preventDefault(),s.focus())});function Ye(){const e=document.getElementById("modal-overlay");return e?!e.classList.contains("hidden"):!1}function _(e,t="success"){const n=document.getElementById("toast-container"),i=document.createElement("div");i.className=`toast toast-${t}`,t==="error"&&i.setAttribute("role","alert");const s=document.createElement("span");s.className="toast-message",s.textContent=e,i.appendChild(s);const o=document.createElement("button");o.type="button",o.className="toast-close",o.setAttribute("aria-label","Dismiss"),o.textContent="×",i.appendChild(o),n.appendChild(i);const a=()=>{i.classList.add("toast-exit"),i.addEventListener("animationend",()=>i.remove(),{once:!0}),setTimeout(()=>{i.parentNode&&i.remove()},500)},l=Math.min(1e4,Math.max(t==="error"||t==="warning"?5e3:3e3,e.length*50));let c=l,d=Date.now(),p=setTimeout(a,l);return o.addEventListener("click",()=>{clearTimeout(p),a()}),i.addEventListener("mouseenter",()=>{clearTimeout(p),c-=Date.now()-d}),i.addEventListener("mouseleave",()=>{d=Date.now(),p=setTimeout(a,Math.max(c,500))}),i}function Si(e){const n=(Array.isArray(e==null?void 0:e.warnings)?e.warnings:[]).filter(s=>typeof s=="string"&&s);if(n.length===0)return 0;const i=_(n.join(`
`),"warning");return i==null||i.classList.add("toast-multiline"),n.length}function I$(e){if(!e)return"An unknown error occurred";if(Array.isArray(e.detail)){const n=e.detail.map(i=>i&&typeof i.msg=="string"?i.msg.replace(/^Value error, /,""):"").filter(Boolean);if(n.length)return n.join("; ")}if(typeof e.message=="string"&&e.message)return e.message;const t=e.detail;if(t){if(typeof t=="string")return t;if(typeof t=="object"&&t.message)return t.message}return"An unknown error occurred"}function I(e,t){const n=I$(t),i=t!=null&&t.isNetworkError?" (network)":(t==null?void 0:t.status)>=500?" (server)":"";_(`Failed to ${e}: ${n}${i}`,"error")}function on(){document.querySelectorAll(".inline-dropdown").forEach(e=>e.remove()),Ei&&(document.removeEventListener("keydown",Ei),Ei=null)}function S$(){var n;const e=document.activeElement,t=!!((n=e==null?void 0:e.closest)!=null&&n.call(e,".inline-dropdown"));on(),t&&Ye()&&Mm()}function Ks(e){Ei&&document.removeEventListener("keydown",Ei),Ei=e,e&&document.addEventListener("keydown",e)}function Ws(e,t={}){const{multiSelect:n=!1}=t,i=s=>{n&&e.contains(s.target)||(on(),document.removeEventListener("click",i,!0))};return setTimeout(()=>document.addEventListener("click",i,!0),0),()=>document.removeEventListener("click",i,!0)}let he={...{currentUser:null,currentView:"my-issues",issues:[],detailNavContext:[],assignees:[],labels:[],activeFilterCategory:"status",selectedIssueIndex:-1,selectedDocIndex:-1,selectedBoardIndex:-1,selectedInboxIndex:-1,selectedSprintIndex:-1,selectedEpicIndex:-1,inboxEntries:[],inboxUnreadCount:0,searchDebounceTimer:null,websocket:null,currentTeam:null,currentProject:null,currentDetailIssue:null,currentDetailSprints:null}};const wc=new Set;function ke(e,t){if(typeof e=="string"){const n=he[e];he[e]=t,Rm(e,t,n)}else if(typeof e=="object"){const n=[];for(const[i,s]of Object.entries(e)){const o=he[i];he[i]=s,n.push({key:i,value:s,oldValue:o})}n.forEach(({key:i,value:s,oldValue:o})=>{Rm(i,s,o)})}}function gt(e){return wc.add(e),()=>wc.delete(e)}function Rm(e,t,n){t!==n&&wc.forEach(i=>{try{i(e,t,n)}catch(s){console.error("State subscriber error:",s)}})}const J=()=>he.currentUser,jt=e=>ke("currentUser",e),C=()=>he.currentView,Kn=e=>ke("currentView",e),te=()=>he.issues,st=e=>ke("issues",e),Ys=()=>he.detailNavContext,Pt=e=>ke("detailNavContext",e),$c=()=>he.labels,Qs=e=>ke("labels",e),jm=()=>he.activeFilterCategory,T$=e=>ke("activeFilterCategory",e),Pm=()=>he.selectedIssueIndex,Wn=e=>ke("selectedIssueIndex",e),L$=()=>he.selectedDocIndex,qm=e=>ke("selectedDocIndex",e),Nm=()=>he.selectedBoardIndex,ja=e=>ke("selectedBoardIndex",e),A$=()=>he.selectedInboxIndex,Pa=e=>ke("selectedInboxIndex",e),C$=()=>he.selectedSprintIndex,Om=e=>ke("selectedSprintIndex",e),B$=()=>he.selectedEpicIndex,Zs=e=>ke("selectedEpicIndex",e),le=()=>he.inboxEntries,qt=e=>ke("inboxEntries",e),qa=()=>he.inboxUnreadCount,Xs=e=>ke("inboxUnreadCount",e),D$=()=>he.searchDebounceTimer,M$=e=>ke("searchDebounceTimer",e),R$=()=>he.websocket,kc=e=>ke("websocket",e),A=()=>he.currentTeam,Ti=e=>ke("currentTeam",e),Q=()=>he.currentProject,It=e=>ke("currentProject",e||null),j$=e=>{he.currentProject=e||null},pe=()=>he.currentDetailIssue,Li=e=>ke("currentDetailIssue",e),P$=()=>he.currentDetailSprints,Hm=e=>ke("currentDetailSprints",e),_c=["backlog","todo","in_progress","in_review","done","canceled"],Js=["backlog","todo","in_progress","in_review"],Fm=["urgent","high","medium","low","no_priority"],Ec=["no_priority","urgent","high","medium","low"],Um=["backlog","todo","in_progress","in_review","done"],Na="#issues-list > .issue-row, #issues-list .issue-group:not(.collapsed) .issue-row";function Yn(e){if(!e)return!1;const t=e.tagName;return t==="INPUT"||t==="TEXTAREA"||t==="SELECT"||!!e.isContentEditable}const xc={};function ae(e){Object.assign(xc,e)}function q$(e){var o;const t=e.target.closest("[data-action]");if(!t||t.tagName==="FORM")return;const n=e.type;if((n==="keydown"||n==="input")&&t!==e.target&&Yn(e.target)||n==="keydown"&&e.key!=="Enter"&&e.key!==" ")return;const i=t.dataset.action,s=xc[i];if(!s){typeof process<"u"&&((o=process.env)==null?void 0:o.NODE_ENV)!=="production"&&console.warn(`[event-delegation] No handler registered for action "${i}"`);return}s(e,t.dataset,t)}let Gm=!1;function N$(){if(!Gm){Gm=!0;for(const e of["click","change","input","keydown","dragstart","dragend","dragover","dragleave","drop"])document.addEventListener(e,q$);document.addEventListener("submit",e=>{const t=e.target;if(!t.dataset||!t.dataset.action)return;const n=xc[t.dataset.action];n&&(e.preventDefault(),n(e,t.dataset,t))})}}function O$(e){const t=document.createElement("template");return t.innerHTML=e,c$(t.content),t.innerHTML}const H$=["for","form","formaction","list","headers","usemap","popovertarget","popovertargetaction","commandfor","command","anchor","itemref"];function zm(e,t){t.tagName==="input"&&((e.getAttribute("type")||"").toLowerCase()!=="checkbox"?e.remove():e.setAttribute("disabled",""))}function vt(e){if(!e)return"";try{X.setOptions({breaks:!0,gfm:!0});const n=X.parse(e).replace(/<(\/?)(?:title|style|textarea|xmp)\b[^>]*>/gi,s=>s.replace(/</g,"&lt;").replace(/>/g,"&gt;"));Ba.addHook("uponSanitizeElement",zm);let i;try{i=Ba.sanitize(n,{FORCE_BODY:!0,ALLOW_DATA_ATTR:!1,SANITIZE_NAMED_PROPS:!0,FORBID_TAGS:["form","button","select","option","optgroup","datalist","fieldset","output"],FORBID_ATTR:H$,ALLOW_ARIA_ATTR:!1})}finally{Ba.removeHook("uponSanitizeElement",zm)}return i.includes("/api/attachments/")?O$(i):i}catch(t){return console.error("Markdown parsing error:",t),e.replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\n/g,"<br>")}}function F$(e){if(!e)return"";const t=new Date(e);if(isNaN(t.getTime()))return"";const i=new Date-t;if(i<0)return"just now";const s=Math.floor(i/1e3),o=Math.floor(s/60),a=Math.floor(o/60),r=Math.floor(a/24);return s<60?"just now":o<60?`${o}m ago`:a<24?`${a}h ago`:r===1?"yesterday":r<7?`${r}d ago`:t.toLocaleDateString()}function Y({icon:e,heading:t,description:n,cta:i,variant:s}){const o=i?`
        <button class="btn btn-primary empty-state-cta" data-action="${m(i.action)}"${i.data?Object.entries(i.data).map(([r,l])=>` data-${m(r)}="${m(l)}"`).join(""):""}>${u(i.label)}</button>
    `:"";return`
        <div class="empty-state${s==="error"?" empty-state-error":""}">
            <div class="empty-state-icon">${e}</div>
            <h3>${u(t)}</h3>
            <p>${u(n)}</p>
            ${o}
        </div>
    `}const W={issues:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',board:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>',sprints:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>',documents:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>',projects:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',dashboard:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>',epics:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',activity:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',search:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',rituals:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2v4"/><path d="m6.4 6.4 2.8 2.8"/><path d="M2 12h4"/><path d="m6.4 17.6 2.8-2.8"/><path d="M12 18v4"/><path d="m14.8 14.8 2.8 2.8"/><path d="M18 12h4"/><path d="m14.8 9.2 2.8-2.8"/></svg>',team:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',inbox:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>'},Oa={estimate:["gte","lte","eq","isnull"],priority:["eq","in","isnull"],issue_type:["eq","in","isnull"],status:["eq","in","isnull"],labels:["contains","isnull"]},Ha={eq:"equals",in:"in (comma-separated)",gte:">=",lte:"<=",contains:"contains",isnull:"is empty"};let Vm=0;function Km(e){Vm=0;let t="";if(e&&typeof e=="object")for(const[n,i]of Object.entries(e)){const[s,o]=n.split("__");t+=Wm(s,o,i)}return`
        <div class="form-group">
            <label>Conditions (optional)</label>
            <div id="condition-rows">
                ${t}
            </div>
            <button type="button" class="btn btn-secondary btn-small" data-action="add-condition-row">+ Add Condition</button>
            <p class="form-help">Filter which tickets this ritual applies to.</p>
            <p id="condition-error" class="form-error" style="display: none; color: #e53e3e;"></p>
        </div>
    `}function Wm(e="",t="",n=""){const i=Vm++,s=Object.keys(Oa).map(c=>`<option value="${c}" ${c===e?"selected":""}>${c}</option>`).join(""),a=(e?Oa[e]:Oa.estimate).map(c=>`<option value="${c}" ${c===t?"selected":""}>${Ha[c]}</option>`).join(""),r=n===!0?"":Array.isArray(n)?n.join(","):n??"",l=t==="isnull";return`
        <div class="condition-row" id="condition-row-${i}">
            <select class="condition-field" data-action="update-operator-options" data-row-id="${i}">
                <option value="">Select field...</option>
                ${s}
            </select>
            <select class="condition-operator" id="condition-operator-${i}" data-action="toggle-value-input" data-row-id="${i}">
                ${a}
            </select>
            <input type="text" class="condition-value" id="condition-value-${i}" value="${m(String(r))}" placeholder="Value"${l?' style="display: none;"':""}>
            <button type="button" class="btn btn-secondary btn-small" data-action="remove-condition-row" data-row-id="${i}">&times;</button>
        </div>
    `}function U$(){const e=document.getElementById("condition-rows");e&&e.insertAdjacentHTML("beforeend",Wm()),Fa()}function G$(e){const t=document.getElementById(`condition-row-${e}`);t&&t.remove(),Fa()}function z$(e){const t=document.getElementById(`condition-row-${e}`);if(!t)return;const n=t.querySelector(".condition-field"),i=t.querySelector(".condition-operator"),s=n.value;if(!s)return;const o=Oa[s]||[];i.innerHTML=o.map(a=>`<option value="${a}">${Ha[a]}</option>`).join(""),Ym(e),Fa()}function Ym(e){const t=document.getElementById(`condition-operator-${e}`),n=document.getElementById(`condition-value-${e}`);t&&n&&(n.style.display=t.value==="isnull"?"none":"")}function eo(e){const t=document.getElementById("condition-error");t&&(t.textContent=e,t.style.display="block")}function Fa(){const e=document.getElementById("condition-error");e&&(e.style.display="none")}function Qm(){var i,s,o;const e=document.querySelectorAll(".condition-row"),t={},n=new Set;for(const a of e){const r=(i=a.querySelector(".condition-field"))==null?void 0:i.value,l=(s=a.querySelector(".condition-operator"))==null?void 0:s.value,c=a.querySelector(".condition-value");let d=(o=c==null?void 0:c.value)==null?void 0:o.trim();if(!r&&!l)continue;if(!r)throw eo("Please select a field for all condition rows, or remove empty rows."),new Error("Incomplete condition row: missing field");if(!l)throw eo("Please select an operator for all condition rows."),new Error("Incomplete condition row: missing operator");const p=`${r}__${l}`;if(n.has(p))throw eo(`Duplicate condition: ${r} ${Ha[l]}. Each field+operator combination can only be used once.`),new Error(`Duplicate condition key: ${p}`);if(n.add(p),l==="isnull")t[p]=!0;else if(l==="in"||l==="contains")t[p]=d?d.split(",").map(f=>f.trim()).filter(f=>f):[];else if(l==="gte"||l==="lte"||r==="estimate"){if(!d)throw eo(`Please enter a numeric value for ${r} ${Ha[l]}.`),new Error(`Missing numeric value for ${p}`);const f=parseInt(d,10);if(isNaN(f))throw eo(`Invalid number "${d}" for ${r}. Please enter a valid integer.`),new Error(`Invalid numeric value for ${p}: ${d}`);t[p]=f}else t[p]=d}return Fa(),Object.keys(t).length>0?t:null}ae({"add-condition-row":()=>{U$()},"remove-condition-row":(e,t)=>{G$(Number(t.rowId))},"update-operator-options":(e,t)=>{z$(Number(t.rowId))},"toggle-value-input":(e,t)=>{Ym(Number(t.rowId))}});let _e=[];const Ua="project-switcher",Ic="all";function Ai(e){var t;return e&&(((t=_e.find(n=>n.id===e))==null?void 0:t.key)||e)}function V$(e){return typeof e=="string"&&K$.test(e)}const K$=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;function to(e){var n;if(!e)return e||null;if(_e.some(i=>i.id===e))return e;const t=e.toUpperCase();return((n=_e.find(i=>typeof i.key=="string"&&i.key.toUpperCase()===t))==null?void 0:n.id)||e}function no(e=Q()){const t=document.getElementById(Ua);t&&(t.value=e||"")}function W$(e){j$(e),e&&lc(e),no(e)}gt((e,t)=>{e==="currentProject"&&(t&&lc(t),no(t),gk(t||""))});function Zm(){lc(Ic),It(null)}const Y$=Object.freeze({value:0,label:"0 points"}),Sc='Charges nothing when the issue closes. "No estimate" counts as 1 point.',Ga={fibonacci:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:3,label:"3 points"},{value:5,label:"5 points"},{value:8,label:"8 points"},{value:13,label:"13 points"},{value:21,label:"21 points"}],linear:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:3,label:"3 points"},{value:4,label:"4 points"},{value:5,label:"5 points"},{value:6,label:"6 points"},{value:7,label:"7 points"},{value:8,label:"8 points"},{value:9,label:"9 points"},{value:10,label:"10 points"}],powers_of_2:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:4,label:"4 points"},{value:8,label:"8 points"},{value:16,label:"16 points"},{value:32,label:"32 points"},{value:64,label:"64 points"}],tshirt:[{value:null,label:"No estimate"},{value:1,label:"XS"},{value:2,label:"S"},{value:3,label:"M"},{value:5,label:"L"},{value:8,label:"XL"}]};function re(){return _e}function Q$(e){_e=e}function Ci(e){const t=_e.find(i=>i.id===e),n=(t==null?void 0:t.estimate_scale)||"fibonacci";return[...Ga[n]||Ga.fibonacci,Y$]}function _n(e,t){if(e==null)return"No estimate";const i=Ci(t).find(s=>s.value===e);return i?i.label:`${e} points`}function za(e,t){return e==null||e===0?!1:!Ci(t).some(i=>i.value===e)}function Z$(e){const t=_e.find(a=>a.id===e),n=(t==null?void 0:t.estimate_scale)||"fibonacci",i=(Ga[n]||Ga.fibonacci).filter(a=>a.value!==null);if(n==="tshirt")return`This project uses t-shirt estimates (${i.map(r=>`${r.label}=${r.value}pt`).join(", ")}). Budget is in points.`;const s=i.map(a=>a.value).join(", ");return`${{fibonacci:"Fibonacci",linear:"Linear",powers_of_2:"Powers of 2"}[n]||n} scale: ${s}`}async function bt(){var t,n;const e=(t=A())==null?void 0:t.id;if(e)try{const i=await g.getProjects(e);if(((n=A())==null?void 0:n.id)!==e)return;_e=i,Jm(),Xm()}catch(i){I("load projects",i)}}function Xm(){hk();const e=Q();if(e&&_e.some(s=>s.id===e))return;const t=new URLSearchParams(window.location.search),n=to(t.get("project"));if(n&&_e.some(s=>s.id===n)){It(n);return}const i=hm();if(i===Ic){e&&It(null);return}if(i&&_e.some(s=>s.id===i)){It(i);return}_e.length>0&&It(_e[0].id)}function Jm(){const e=document.getElementById(Ua);e&&(e.innerHTML='<option value="">All projects</option>'+_e.map(t=>`<option value="${m(t.id)}" data-hint="${m(t.key||"")}">${u(t.name)}</option>`).join(""),no())}function ef(){const e=hm();return e===Ic?null:e}function Qn(){const e=document.getElementById("projects-list");if(_e.length===0){e.innerHTML=Y({icon:W.projects,heading:"No projects yet",description:"Create your first project to get started",cta:{label:"Create project",action:"showCreateProjectModal"}});return}e.innerHTML=_e.map(t=>`
        <div class="grid-item" data-action="view-project" data-project-id="${m(t.id)}">
            <div class="grid-item-header">
                <div class="grid-item-icon" style="background: ${oe(t.color)}20; color: ${oe(t.color)}">
                    ${u(t.icon||t.key.charAt(0))}
                </div>
                <div class="grid-item-title">${u(t.name)}</div>
                <button class="grid-item-edit" data-action="view-project-settings" data-project-id="${m(t.id)}" title="Project settings">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                </button>
            </div>
            <div class="grid-item-description">${u(t.description||"No description")}</div>
            <div class="grid-item-footer">
                <span>${t.key}</span>
                <span>•</span>
                <span>${t.issue_count} issues</span>
            </div>
        </div>
    `).join("")}function X$(e){It(e),H("issues")}function tf(){document.getElementById("modal-title").textContent="Create Project",document.getElementById("modal-content").innerHTML=`
        <form data-action="create-project">
            <div class="form-group">
                <label for="project-name">Name</label>
                <input type="text" id="project-name" required>
            </div>
            <div class="form-group">
                <label for="project-key">Key (2-10 uppercase letters/numbers)</label>
                <input type="text" id="project-key" pattern="[A-Z0-9]{2,10}" required
                    style="text-transform: uppercase">
            </div>
            <div class="form-group">
                <label for="project-description">Description</label>
                <textarea id="project-description"></textarea>
            </div>
            <div class="form-group">
                <label for="project-color">Color</label>
                <input type="color" id="project-color" value="#6366f1">
            </div>
            <div class="form-group">
                <label for="project-estimate-scale">Estimate Scale</label>
                <select id="project-estimate-scale">
                    <option value="fibonacci">Fibonacci (1, 2, 3, 5, 8, 13, 21)</option>
                    <option value="linear">Linear (1-10)</option>
                    <option value="powers_of_2">Powers of 2 (1, 2, 4, 8, 16, 32, 64)</option>
                    <option value="tshirt">T-Shirt (XS, S, M, L, XL)</option>
                </select>
            </div>
            <div class="form-group">
                <label class="checkbox-label">
                    <input type="checkbox" id="project-human-rituals-required">
                    Require humans to complete rituals
                </label>
                <small class="form-hint">When unchecked, humans can close tickets without completing rituals</small>
            </div>
            <button type="submit" class="btn btn-primary">Create Project</button>
        </form>
    `,z()}async function J$(e){e.preventDefault();const t=A();if(!t){_("Create a team first before creating a project.","error");return}const n={name:document.getElementById("project-name").value,key:document.getElementById("project-key").value.toUpperCase(),description:document.getElementById("project-description").value,color:document.getElementById("project-color").value,estimate_scale:document.getElementById("project-estimate-scale").value,human_rituals_required:document.getElementById("project-human-rituals-required").checked};try{await g.createProject(t.id,n),await bt(),Qn(),F(),_("Project created!","success")}catch(i){I("create project",i)}return!1}async function ek(e,t){e.preventDefault();const n={name:document.getElementById("project-name").value,description:document.getElementById("project-description").value,color:document.getElementById("project-color").value,estimate_scale:document.getElementById("project-estimate-scale").value,human_rituals_required:document.getElementById("project-human-rituals-required").checked};try{await g.updateProject(t,n),await bt(),Qn(),F(),_("Project updated!","success")}catch(i){I("update project",i)}return!1}async function tk(e){const t=_e.find(n=>n.id===e);if(t&&confirm(`Are you sure you want to delete "${t.name}"? This will delete all issues in this project.`))try{await g.deleteProject(e),await bt(),Qn(),F(),_("Project deleted","success")}catch(n){I("delete project",n)}}let De=null;function nf(e,t){const n=document.getElementById(e);n&&(n.checked=t)}async function nk(e){const t=document.getElementById("ps-default-epic");if(!t)return;t.disabled=!0,t.innerHTML='<option value="">None</option>';let n;try{n=await g.getIssues({project_id:e.id,issue_type:"epic",limit:500})||[]}catch{return}if(De!==e.id)return;const i=n.filter(o=>o.id===e.default_epic_id||o.status!=="done"&&o.status!=="canceled"),s=e.default_epic_id&&!i.some(o=>o.id===e.default_epic_id)?`<option value="${m(e.default_epic_id)}">Current default (not an open epic)</option>`:"";t.innerHTML='<option value="">None</option>'+s+i.map(o=>`<option value="${m(o.id)}">${u(o.identifier)} ${u(o.title)}</option>`).join(""),t.value=e.default_epic_id||"",t.disabled=!1}async function Va(e,{tab:t="general",replace:n=!1,onlyIfView:i}={}){if(n||Ot(),_e.length===0&&(await bt(),i&&C()!==i))return;e!==De&&(Nt=[]),De=e,Kn("projects");const s=_e.find(r=>r.id===e);if(!s){_("Project not found","error"),H("projects");return}document.getElementById("project-settings-title").textContent=`${s.name} Settings`,document.getElementById("ps-name").value=s.name||"",document.getElementById("ps-key").value=s.key||"",document.getElementById("ps-description").value=s.description||"",document.getElementById("ps-color").value=s.color||"#6366f1",document.getElementById("ps-estimate-scale").value=s.estimate_scale||"fibonacci",document.getElementById("ps-default-sprint-budget").value=s.default_sprint_budget||"",document.getElementById("ps-unestimated-handling").value=s.unestimated_handling||"default_one_point",document.getElementById("ps-human-rituals-required").checked=s.human_rituals_required===!0,document.getElementById("ps-require-estimate-on-claim").checked=s.require_estimate_on_claim===!0,nf("ps-require-assignee-on-claim",s.require_assignee_on_claim===!0),nf("ps-require-epic-on-close",s.require_epic_on_close===!0),nk(s),document.querySelectorAll(".view").forEach(r=>r.classList.add("hidden")),document.getElementById("project-settings-view").classList.remove("hidden");const o=of(e,t),a=af(e,o.tab);n?window.history.replaceState(o,"",a):window.history.pushState(o,"",a),rf(t)}const sf=["general","rules","sprint-rituals","close-rituals","claim-rituals"];function of(e,t){return{view:"project-settings",settingsProjectId:e,tab:sf.includes(t)?t:"general"}}function af(e,t){const n=`/projects/${encodeURIComponent(e)}/settings`;return t==="general"?n:`${n}?tab=${t}`}function rf(e){sf.includes(e)||(e="general");const t=De;t&&window.location.pathname===`/projects/${encodeURIComponent(t)}/settings`&&window.history.replaceState(of(t,e),"",af(t,e)),document.querySelectorAll(".settings-tab").forEach(i=>{i.classList.toggle("active",i.dataset.tab===e)}),document.querySelectorAll(".settings-tab-content").forEach(i=>{i.classList.add("hidden")});const n=document.getElementById(`project-settings-tab-${e}`);n&&n.classList.remove("hidden"),e.endsWith("-rituals")&&(!Nt||Nt.length===0)&&Ka()}function ik(){De=null,Nt=[]}async function sk(){if(!De)return;const e=document.getElementById("ps-name").value.trim();if(!e){_("Project name is required","error");return}const t={name:e,description:document.getElementById("ps-description").value,color:document.getElementById("ps-color").value};try{await g.updateProject(De,t),await bt(),_("Settings saved","success");const n=_e.find(i=>i.id===De);n&&(document.getElementById("project-settings-title").textContent=`${n.name} Settings`)}catch(n){I("save project settings",n)}}async function ok(){if(!De)return;const e=document.getElementById("ps-default-sprint-budget").value,t=e?parseInt(e):null,n={estimate_scale:document.getElementById("ps-estimate-scale").value,default_sprint_budget:t,unestimated_handling:document.getElementById("ps-unestimated-handling").value,human_rituals_required:document.getElementById("ps-human-rituals-required").checked,require_estimate_on_claim:document.getElementById("ps-require-estimate-on-claim").checked},i=document.getElementById("ps-require-assignee-on-claim");i&&(n.require_assignee_on_claim=i.checked);const s=document.getElementById("ps-require-epic-on-close");s&&(n.require_epic_on_close=s.checked);const o=document.getElementById("ps-default-epic");o&&!o.disabled&&(n.default_epic_id=o.value||null);try{await g.updateProject(De,n),await bt(),_("Settings saved","success")}catch(a){I("save settings",a)}}let Nt=[];async function Ka(){const e=De;if(!e)return!1;try{const t=await g.getRituals(e);return e!==De?!1:(Nt=t,ak(),!0)}catch(t){return I("load rituals",t),!1}}function ak(){if(!document.getElementById("ps-sprint-rituals-list"))return;const e=Nt.filter(i=>!i.trigger||i.trigger==="every_sprint"),t=Nt.filter(i=>i.trigger==="ticket_close"),n=Nt.filter(i=>i.trigger==="ticket_claim");Tc("ps-sprint-rituals-list",e,"sprint"),Tc("ps-close-rituals-list",t,"close"),Tc("ps-claim-rituals-list",n,"claim")}function Tc(e,t,n){const i=document.getElementById(e);if(!i)return;if(t.length===0){const o={sprint:"sprint close",close:"ticket close",claim:"ticket claim"};i.innerHTML=`<p class="empty-state">No ${o[n]} rituals configured.</p>`;return}const s=o=>m(o||"auto");i.innerHTML=t.map(o=>{let a="";if(o.group_name){const r=o.weight!=null&&o.weight!==1?` w:${o.weight}`:o.percentage!=null?` ${o.percentage}%`:"";a=`<span class="badge badge-ritual-group">${u(o.group_name)}${r}</span>`}return`
    <div class="ritual-item mode-${s(o.approval_mode)}">
      <div class="ritual-item-info">
        <div class="ritual-item-name">${u(o.name)}</div>
        <div class="ritual-item-prompt-fade">
          <div class="ritual-item-prompt markdown-body">${vt(o.prompt)}</div>
        </div>
        <div class="ritual-item-mode">
          <span class="badge badge-ritual-${s(o.approval_mode)}">${u(o.approval_mode||"auto")}</span>
          ${a}
          ${!o.group_name&&o.approval_mode==="auto"?"Agent clears immediately":""}
          ${!o.group_name&&o.approval_mode==="review"?"Requires human approval":""}
          ${!o.group_name&&o.approval_mode==="gate"?"Human only":""}
          ${o.note_required===!1?'<span class="badge badge-no-note">no note</span>':""}
          ${o.artifact?`<span class="badge badge-artifact">${u(o.artifact)}</span>`:""}
        </div>
      </div>
      <div class="ritual-item-actions">
        <button class="btn btn-secondary btn-small" data-action="edit-project-ritual" data-ritual-id="${m(o.id)}">Edit</button>
        <button class="btn btn-danger btn-small" data-action="delete-project-ritual" data-ritual-id="${m(o.id)}" data-ritual-name="${m(o.name)}">Delete</button>
      </div>
    </div>
  `}).join("")}async function rk(e){if(!De)return;let t=[];try{t=await g.getRitualGroups(De)}catch{}document.getElementById("modal-title").textContent="Create Ritual",document.getElementById("modal-content").innerHTML=`
    <form data-action="create-project-ritual">
      <div class="form-group">
        <label for="ritual-name">Name</label>
        <input type="text" id="ritual-name" placeholder="e.g., run-tests, update-docs" required>
        <p class="form-help">Short identifier for the ritual.</p>
      </div>
      <div class="form-group">
        <label for="ritual-prompt">Prompt</label>
        <textarea id="ritual-prompt" placeholder="e.g., Did you run the test suite and verify all tests pass?" required></textarea>
        <p class="form-help">What the agent should consider/do.</p>
      </div>
      <div class="form-group">
        <label for="ritual-trigger">Trigger</label>
        <select id="ritual-trigger" data-action="toggle-ritual-conditions">
          <option value="every_sprint" ${e==="every_sprint"?"selected":""}>Every Sprint - Required when sprint closes</option>
          <option value="ticket_close" ${e==="ticket_close"?"selected":""}>Ticket Close - Required when closing a ticket</option>
          <option value="ticket_claim" ${e==="ticket_claim"?"selected":""}>Ticket Claim - Required when claiming a ticket, or closing a never-claimed one</option>
        </select>
        <p class="form-help">When this ritual is required.</p>
      </div>
      <div class="form-group">
        <label for="ritual-mode">Approval Mode</label>
        <select id="ritual-mode">
          <option value="auto">Auto - Agent clears immediately</option>
          <option value="review">Review - Requires human approval</option>
          <option value="gate">Gate - Human only (agent cannot attest)</option>
        </select>
        <p class="form-help">How attestations are approved.</p>
      </div>
      <div class="form-group">
        <label class="checkbox-label">
          <input type="checkbox" id="ritual-note-required" checked>
          Require note on attestation
        </label>
        <p class="form-help">When checked, agents must provide a note when attesting.</p>
      </div>
      <div class="form-group">
        <label for="ritual-artifact">Artifact</label>
        <select id="ritual-artifact">
          <option value="" selected>None - the note is the attestation</option>
          <option value="document" >Document - a Chaotic document the attester wrote for it</option>
          <option value="url" >Link - a URL to the artifact (a PR review, a report)</option>
        </select>
        <p class="form-help">What an attestation must point at. A document must be the attester's own and written for this sprint or ticket.</p>
      </div>
      <div class="form-group">
        <label for="ritual-group">Group</label>
        <select id="ritual-group" data-action="ritual-group-change">
          <option value="">None (always required)</option>
          ${t.map(n=>`<option value="${m(n.id)}" data-mode="${m(n.selection_mode)}">${u(n.name)} (${u(n.selection_mode)})</option>`).join("")}
          <option value="__create__">+ Create Group...</option>
        </select>
        <p class="form-help">Group rituals for random/round-robin/percentage selection.</p>
      </div>
      <div id="ritual-group-create-inline" class="form-group hidden">
        <div style="display: flex; gap: 8px; align-items: end;">
          <div style="flex: 1;">
            <label for="ritual-new-group-name">Group Name</label>
            <input type="text" id="ritual-new-group-name" placeholder="e.g., review-checks">
          </div>
          <div>
            <label for="ritual-new-group-mode">Mode</label>
            <select id="ritual-new-group-mode">
              <option value="random_one">Random One</option>
              <option value="round_robin">Round Robin</option>
              <option value="percentage">Percentage</option>
            </select>
          </div>
        </div>
      </div>
      <div id="ritual-weight-group" class="form-group hidden">
        <label for="ritual-weight">Weight</label>
        <input type="number" id="ritual-weight" value="1" min="0" step="0.1">
        <p class="form-help">Relative weight for random selection (higher = more likely).</p>
      </div>
      <div id="ritual-percentage-group" class="form-group hidden">
        <label for="ritual-percentage">Percentage (%)</label>
        <input type="number" id="ritual-percentage" value="" min="0" max="100" step="1" placeholder="e.g., 50">
        <p class="form-help">Independent chance this ritual is required each time (0-100).</p>
      </div>
      <div id="ritual-conditions-section"${e==="every_sprint"?' style="display: none;"':""}>
        ${Km(null)}
      </div>
      <button type="submit" class="btn btn-primary">Create Ritual</button>
    </form>
  `,z()}function lk(){var n;const e=(n=document.getElementById("ritual-trigger"))==null?void 0:n.value,t=document.getElementById("ritual-conditions-section");t&&(t.style.display=e==="every_sprint"?"none":"")}function ck(){const e=document.getElementById("ritual-group"),t=document.getElementById("ritual-group-create-inline"),n=document.getElementById("ritual-weight-group"),i=document.getElementById("ritual-percentage-group");if(e.value==="__create__")t.classList.remove("hidden"),n.classList.add("hidden"),i.classList.add("hidden");else if(t.classList.add("hidden"),e.value){const o=e.options[e.selectedIndex].dataset.mode;n.classList.toggle("hidden",o!=="random_one"),i.classList.toggle("hidden",o!=="percentage")}else n.classList.add("hidden"),i.classList.add("hidden")}async function lf(){const e=document.getElementById("ritual-group");if(e.value==="__create__"){const t=document.getElementById("ritual-new-group-name").value.trim();if(!t)throw _("Group name is required","error"),new Error("Group name required");const n=document.getElementById("ritual-new-group-mode").value;return(await g.createRitualGroup(De,{name:t,selection_mode:n})).id}return e.value||null}async function dk(e){var s;e.preventDefault();let t;try{t=Qm()}catch{return!1}let n;try{n=await lf()}catch{return!1}const i={name:document.getElementById("ritual-name").value,prompt:document.getElementById("ritual-prompt").value,trigger:document.getElementById("ritual-trigger").value,approval_mode:document.getElementById("ritual-mode").value,note_required:document.getElementById("ritual-note-required").checked,artifact:((s=document.getElementById("ritual-artifact"))==null?void 0:s.value)||null,conditions:t};if(n){i.group_id=n;const o=document.getElementById("ritual-weight"),a=document.getElementById("ritual-percentage");!document.getElementById("ritual-weight-group").classList.contains("hidden")&&o.value&&(i.weight=parseFloat(o.value)),!document.getElementById("ritual-percentage-group").classList.contains("hidden")&&a.value&&(i.percentage=parseFloat(a.value))}try{await g.createRitual(De,i),await Ka(),F(),_("Ritual created!","success")}catch(o){I("create ritual",o)}return!1}async function uk(e){const t=Nt.find(a=>a.id===e);if(!t)return;let n=[];try{n=await g.getRitualGroups(De)}catch{}const i=n.find(a=>a.id===t.group_id),s=i&&i.selection_mode==="random_one",o=i&&i.selection_mode==="percentage";document.getElementById("modal-title").textContent="Edit Ritual",document.getElementById("modal-content").innerHTML=`
    <form data-action="update-project-ritual" data-ritual-id="${m(e)}">
      <div class="form-group">
        <label for="ritual-name">Name</label>
        <input type="text" id="ritual-name" value="${m(t.name)}" required>
      </div>
      <div class="form-group">
        <label for="ritual-prompt">Prompt</label>
        <textarea id="ritual-prompt" required>${u(t.prompt)}</textarea>
      </div>
      <div class="form-group">
        <label for="ritual-trigger">Trigger</label>
        <select id="ritual-trigger" data-action="toggle-ritual-conditions">
          <option value="every_sprint" ${!t.trigger||t.trigger==="every_sprint"?"selected":""}>Every Sprint - Required when sprint closes</option>
          <option value="ticket_close" ${t.trigger==="ticket_close"?"selected":""}>Ticket Close - Required when closing a ticket</option>
          <option value="ticket_claim" ${t.trigger==="ticket_claim"?"selected":""}>Ticket Claim - Required when claiming a ticket, or closing a never-claimed one</option>
        </select>
      </div>
      <div class="form-group">
        <label for="ritual-mode">Approval Mode</label>
        <select id="ritual-mode">
          <option value="auto" ${t.approval_mode==="auto"?"selected":""}>Auto - Agent clears immediately</option>
          <option value="review" ${t.approval_mode==="review"?"selected":""}>Review - Requires human approval</option>
          <option value="gate" ${t.approval_mode==="gate"?"selected":""}>Gate - Human only</option>
        </select>
      </div>
      <div class="form-group">
        <label class="checkbox-label">
          <input type="checkbox" id="ritual-note-required" ${t.note_required!==!1?"checked":""}>
          Require note on attestation
        </label>
        <p class="form-help">When checked, agents must provide a note when attesting.</p>
      </div>
      <div class="form-group">
        <label for="ritual-artifact">Artifact</label>
        <select id="ritual-artifact">
          <option value="" ${t.artifact?"":"selected"}>None - the note is the attestation</option>
          <option value="document" ${t.artifact==="document"?"selected":""}>Document - a Chaotic document the attester wrote for it</option>
          <option value="url" ${t.artifact==="url"?"selected":""}>Link - a URL to the artifact (a PR review, a report)</option>
        </select>
        <p class="form-help">What an attestation must point at. A document must be the attester's own and written for this sprint or ticket.</p>
      </div>
      <div class="form-group">
        <label for="ritual-group">Group</label>
        <select id="ritual-group" data-action="ritual-group-change">
          <option value="">None (always required)</option>
          ${n.map(a=>`<option value="${m(a.id)}" data-mode="${m(a.selection_mode)}" ${t.group_id===a.id?"selected":""}>${u(a.name)} (${u(a.selection_mode)})</option>`).join("")}
          <option value="__create__">+ Create Group...</option>
        </select>
      </div>
      <div id="ritual-group-create-inline" class="form-group hidden">
        <div style="display: flex; gap: 8px; align-items: end;">
          <div style="flex: 1;">
            <label for="ritual-new-group-name">Group Name</label>
            <input type="text" id="ritual-new-group-name" placeholder="e.g., review-checks">
          </div>
          <div>
            <label for="ritual-new-group-mode">Mode</label>
            <select id="ritual-new-group-mode">
              <option value="random_one">Random One</option>
              <option value="round_robin">Round Robin</option>
              <option value="percentage">Percentage</option>
            </select>
          </div>
        </div>
      </div>
      <div id="ritual-weight-group" class="form-group ${s?"":"hidden"}">
        <label for="ritual-weight">Weight</label>
        <input type="number" id="ritual-weight" value="${t.weight||1}" min="0" step="0.1">
        <p class="form-help">Relative weight for random selection (higher = more likely).</p>
      </div>
      <div id="ritual-percentage-group" class="form-group ${o?"":"hidden"}">
        <label for="ritual-percentage">Percentage (%)</label>
        <input type="number" id="ritual-percentage" value="${t.percentage!=null?t.percentage:""}" min="0" max="100" step="1" placeholder="e.g., 50">
        <p class="form-help">Independent chance this ritual is required each time (0-100).</p>
      </div>
      <div id="ritual-conditions-section"${!t.trigger||t.trigger==="every_sprint"?' style="display: none;"':""}>
        ${Km(t.conditions)}
      </div>
      <button type="submit" class="btn btn-primary">Save Changes</button>
    </form>
  `,z()}function pk(e,t){const n=i=>i&&Object.keys(i).length?JSON.stringify(Object.keys(i).sort().map(s=>[s,i[s]])):"";return n(e)===n(t)}async function mk(e,t){var a,r;e.preventDefault();let n;try{n=Qm()}catch{return!1}let i;try{i=await lf()}catch{return!1}const s={name:document.getElementById("ritual-name").value,prompt:document.getElementById("ritual-prompt").value,trigger:document.getElementById("ritual-trigger").value,approval_mode:document.getElementById("ritual-mode").value,note_required:document.getElementById("ritual-note-required").checked,artifact:((a=document.getElementById("ritual-artifact"))==null?void 0:a.value)||null,conditions:n,group_id:i||""},o=((r=Nt.find(l=>l.id===t))==null?void 0:r.conditions)??null;if(pk(o,n)&&delete s.conditions,i){const l=document.getElementById("ritual-weight"),c=document.getElementById("ritual-percentage");!document.getElementById("ritual-weight-group").classList.contains("hidden")&&l.value&&(s.weight=parseFloat(l.value)),!document.getElementById("ritual-percentage-group").classList.contains("hidden")&&c.value&&(s.percentage=parseFloat(c.value))}try{await g.updateRitual(t,s),await Ka(),F(),_("Ritual updated!","success")}catch(l){I("update ritual",l)}return!1}async function fk(e,t){if(confirm(`Delete ritual "${t}"? This cannot be undone.`))try{await g.deleteRitual(e),await Ka(),_("Ritual deleted","success")}catch(n){I("delete ritual",n)}}ae({"view-project":(e,t)=>{X$(t.projectId)},"view-project-settings":(e,t)=>{Va(t.projectId)},"create-project":e=>{J$(e)},"update-project":(e,t)=>{ek(e,t.projectId)},"confirm-delete-project":(e,t)=>{tk(t.projectId)},"edit-project-ritual":(e,t)=>{uk(t.ritualId)},"delete-project-ritual":(e,t)=>{fk(t.ritualId,t.ritualName)},"create-project-ritual":e=>{dk(e)},"update-project-ritual":(e,t)=>{mk(e,t.ritualId)},"toggle-ritual-conditions":()=>{lk()},"ritual-group-change":()=>{ck()}});function cf(){const t=new URLSearchParams(window.location.search).get("project");return t?to(t):ef()}function hk(){const e=new URLSearchParams(window.location.search),t=e.get("project");if(!t)return;const n=Ai(to(t));!n||n===t||(e.set("project",n),history.replaceState(history.state,"",`${window.location.pathname}?${e.toString()}${window.location.hash}`))}function gk(e){const t=new URLSearchParams(window.location.search);e?t.set("project",Ai(e)):t.delete("project");const n=t.toString(),i=n?`${window.location.pathname}?${n}`:window.location.pathname;history.replaceState(history.state,"",i)}const Lc={},Bi=new Map;let Ac=null,Cc=null,Bc=null,io=null,Dc=null,Mc=null,Rc=null,df=!1,Zn=!1,an=0;const vk=200;function bk(e){Object.assign(Lc,e)}function yk({beforeNavigate:e,detailRoute:t,detailPopstate:n,restoreProject:i,issueNavigate:s,epicNavigate:o,beforeScrollRestore:a}={}){e&&(Ac=e),t&&(Cc=t),n&&(Bc=n),i&&(io=i),s&&(Dc=s),o&&(Mc=o),a&&(Rc=a)}function uf(){return Object.keys(Lc)}const pf=["issues","query","board","sprints","epics","documents","rituals","my-issues"],mf={issue:"issues",issues:"issues",epic:"epics",sprint:"sprints",document:"documents",projects:"projects",people:"people"},wk={board:"issues",rituals:"projects"};function $k(e){const t=e==="my-issues"?"/":`/${e}`,n=pf.includes(e)?Q():null;return n?`${t}?project=${encodeURIComponent(Ai(n))}`:t}function kk(){document.querySelectorAll(".sidebar-nav .nav-item[data-view], .issues-layout-toggle a[data-view]").forEach(jc)}function jc(e){var i;const t=(i=e==null?void 0:e.dataset)==null?void 0:i.view;if(!t)return;const n=$k(t);e.getAttribute("href")!==n&&e.setAttribute("href",n)}function so(e){const t=wk[e]||e;document.querySelectorAll(".nav-item").forEach(n=>{n.classList.toggle("active",n.dataset.view===t)})}function Pc(){Ac&&Ac()}function H(e,t=!0,{transition:n=!1}={}){if(t&&Ot(),Kn(e),t){let o;const a=cf(),r=a?encodeURIComponent(Ai(a)):null;e==="my-issues"?o=a?`/?project=${r}`:"/":e==="issues"&&window.location.search?o=`/issues${window.location.search}`:pf.includes(e)&&a?o=`/${e}?project=${r}`:o=`/${e}`,history.pushState({view:e},"",o)}so(e),Pc();const i=()=>{document.querySelectorAll(".view").forEach(a=>a.classList.add("hidden"));const o=document.getElementById(`${e}-view`);o&&o.classList.remove("hidden")};n&&document.startViewTransition?document.startViewTransition(i):i();const s=Lc[e];s&&s(),t&&window.scrollTo(0,0)}const oo={"gate-approvals":"inbox",approvals:"inbox",team:"people"},_k=new Set(["team","approvals","gate-approvals"]),Ek={approvals:"kind=approvals","gate-approvals":"kind=approvals"};function ff(){var i;Kn(null);const e=window.location.pathname.split("/").filter(Boolean),t=e.length===0?"my-issues":oo[e[0]]||e[0],n=e.length<=1&&uf().includes(t);document.querySelectorAll(".view").forEach(s=>s.classList.add("hidden")),n?((i=document.getElementById(`${t}-view`))==null||i.classList.remove("hidden"),so(t)):so(mf[e[0]]||null)}function qc(){var s;const t=window.location.pathname.split("/").filter(Boolean);io&&io(),C()||Kn("my-issues");let n="my-issues",i;if(t.length===0||t[0]==="")H("my-issues",!1);else if(Cc&&(i=Cc(t))){const o=mf[t[0]];return o&&so(o),i}else{if(n=t[0],oo[n]){if(t.length===1&&_k.has(n)){const a=Ek[n]||window.location.search.slice(1);history.replaceState({view:oo[n]},"",`/${oo[n]}${a?`?${a}`:""}`)}n=oo[n]}uf().includes(n)?H(n,!1):(n="my-issues",H("my-issues",!1))}(s=history.state)!=null&&s.view||history.replaceState({...history.state||{},view:n},"",window.location.href)}function Ot(){Zn=!1,an++,gf(window.scrollY)}function Wa(e){Ot(),history.pushState({view:"issue",identifier:e},"",`/issue/${e}`),Dc&&Dc(e)}function hf(e){Ot(),history.pushState({view:"epic",identifier:e},"",`/epic/${e}`),Mc&&Mc(e)}function Nc(e=Oc(),t=an){const n=e.map(i=>Bi.get(i)).find(i=>i!==void 0);n!==void 0?requestAnimationFrame(()=>{t===an&&(Rc&&Rc(),window.scrollTo(0,n),Zn=!1)}):t===an&&(Zn=!1)}let xk=0;function Oc(e=!1){var i;const t=window.location.href;let n=(i=history.state)==null?void 0:i.scrollKey;if(!n&&e){n=`s${Date.now().toString(36)}${++xk}`;try{history.replaceState({...history.state||{},scrollKey:n},"",t)}catch{n=null}}return n?[`entry:${n}`,t]:[t]}function gf(e){for(const t of Oc(!0))Bi.delete(t),Bi.set(t,e);for(;Bi.size>vk;)Bi.delete(Bi.keys().next().value)}function vf(e){const t=an,n=Oc();if(e&&typeof e.then=="function"){const i=()=>{t===an&&Nc(n,t)};e.then(i,()=>{t===an&&(Zn=!1)}),setTimeout(()=>{t===an&&(Zn=!1)},Ik)}else Nc(n,t)}const Ik=1e4;function bf(){df||(df=!0,window.addEventListener("scroll",()=>{Zn||gf(window.scrollY)},{passive:!0}),window.addEventListener("popstate",e=>{var n;Zn=!0,an++,io&&io({fromHistory:!0});const t=e.state&&Bc?Bc(e.state):!1;if(t){vf(t);return}(n=e.state)!=null&&n.view?(H(e.state.view,!1),Nc()):vf(qc())}))}let Hc=[];function Sk(e){const t=e.user_name||e.name||e.user_email||e.email||"Unknown";return{id:e.user_id||e.id,name:t,email:e.user_email||e.email||null,is_agent:!1,parent_user_id:null,parent_user_name:null}}function Tk(e){return{id:e.id,name:e.name,email:null,is_agent:!0,parent_user_id:e.parent_user_id||null,parent_user_name:e.parent_user_name||null,avatar_url:e.avatar_url||null,kind:e.kind||null,registered_by_id:e.registered_by_id||null,idle:e.idle===!0}}function ao(e,t){const n=e().map(Sk),i=t().map(Tk);Hc=[...n,...i]}function Ht(e){return e&&Hc.find(t=>t.id===e)||null}function St(e){return e?e.is_agent?e.name||"Agent":e.name||e.email||"User":null}function Ya(e,t=!1){const n=u(e.name||e.email||"Unknown");if(!e.is_agent)return n;const i=e.parent_user_name?` (${u(e.parent_user_name)})`:" (agent)",s=t===!0?1:Number(t)||0;return`${s?`${"&nbsp;&nbsp;".repeat(s)}- `:""}${n}${i}`}function ro({includeIdle:e=!1,keepId:t=null}={}){const n=Hc.filter(v=>e||!v.idle||v.id===t),i=n.filter(v=>!v.is_agent),s=new Set(i.map(v=>v.id)),o=n.filter(v=>v.is_agent),a=new Set(o.map(v=>v.id)),r=(v,w)=>v.name.localeCompare(w.name),l=v=>v.registered_by_id&&a.has(v.registered_by_id),c=new Map,d=new Map;o.forEach(v=>{const[w,y]=l(v)?[c,v.registered_by_id]:[d,v.parent_user_id];w.has(y)||w.set(y,[]),w.get(y).push(v)});const p=[],f=(v,w)=>{p.push({assignee:v,indent:w}),(c.get(v.id)||[]).sort(r).forEach(k=>p.push({assignee:k,indent:2}))};return i.forEach(v=>{p.push({assignee:v,indent:!1}),(d.get(v.id)||[]).sort(r).forEach(w=>f(w,!0))}),o.filter(v=>!l(v)&&!s.has(v.parent_user_id)).sort(r).forEach(v=>f(v,!1)),p}function Di({keepId:e=null}={}){const t=document.getElementById("assignee-filter");if(!t)return;const n=e||t.value;let i=`
        <option value="">All Assignees</option>
        <option value="me">Assigned to me</option>
        <option value="unassigned">Unassigned</option>
    `;ro({keepId:n}).forEach(({assignee:s,indent:o})=>{i+=`<option value="${m(s.id)}">${Ya(s,o)}</option>`}),t.innerHTML=i,n&&(t.value=n)}function Lk(e){const t=document.getElementById("assignee-filter");if(!t||!e)return;!Array.from(t.options).some(i=>i.value===e)&&Ht(e)&&Di({keepId:e}),t.value=e}let Mi=[];function dt(){return Mi}function Ak(e){Mi=Array.isArray(e)?e:[]}function Ck(e){const t=Sm(e==null?void 0:e.avatar_url),n=m((e==null?void 0:e.name)||"Agent");return t?fc(t)?`
        <div class="agent-avatar agent-avatar-purple">
          <img class="avatar-img" src="${m(t)}" alt="${n}">
        </div>
      `:`<div class="agent-avatar agent-avatar-purple avatar-emoji">${u(t)}</div>`:`
    <div class="agent-avatar agent-avatar-purple">
      <span class="agent-emoji">🤖</span>
      <span class="agent-initial">${n.charAt(0).toUpperCase()}</span>
    </div>
  `}async function Bk(e){var t,n;if(e||(e=(t=A())==null?void 0:t.id),!!e)try{const i=await g.getTeamAgents(e);if(((n=A())==null?void 0:n.id)!==e)return;Mi=i,ao(kt,dt),Di()}catch(i){console.error("Failed to load team agents:",i),I("load team agents",i)}}async function lo(e){var t;if(e||(e=(t=A())==null?void 0:t.id),!!e)try{Mi=await g.getTeamAgents(e),ao(kt,dt),Di(),Dk()}catch(n){I("load agents",n)}}function Dk(){var o;const e=document.getElementById("agents-list");if(!e)return;const t=(o=J())==null?void 0:o.id,n=Mi.filter(a=>a.parent_user_id===t&&a.kind!=="session");if(n.length===0){e.innerHTML=Y({icon:W.dashboard,heading:"No agents yet",description:"Create an agent to give CLI automation its own identity"});return}const i=re(),s=a=>{if(!a)return"Team-wide";const r=i.find(l=>l.id===a);return r?`Project ${r.key}`:"One project"};e.innerHTML=n.map(a=>{const r=m(a.id),l=Mi.filter(d=>d.registered_by_id===a.id).length,c=[s(a.agent_project_id),a.can_register?`Registrar · ${l} session${l===1?"":"s"}`:null,`Created ${Ae(a.created_at)}`].filter(Boolean).join(" · ");return`
      <a class="list-row-2line agent-link-row" href="/people/${r}" data-action="view-person" data-user-id="${r}">
        <div class="agent-link-avatar" aria-hidden="true">${Ck(a)}</div>
        <div class="list-row-main">
          <div class="list-row-title">${u(a.name)}${a.is_active===!1?' <span class="badge badge-neutral">Deactivated</span>':""}</div>
          <div class="list-row-sub">${u(c)}</div>
        </div>
        <span class="list-row-right list-row-sub">Open profile</span>
      </a>`}).join("")}function Mk(){const e=re();document.getElementById("modal-title").textContent="Create Agent",document.getElementById("modal-content").innerHTML=`
    <form data-action="create-agent">
      <div class="form-group">
        <label for="agent-name">Agent Name</label>
        <input type="text" id="agent-name" placeholder="e.g., claude-bot, ci-agent" required>
        <p class="form-help">A display name for this agent (shown in activity feeds).</p>
      </div>
      <div class="form-group">
        <label for="agent-avatar">Avatar (emoji)</label>
        <input type="text" id="agent-avatar" placeholder="🤖" maxlength="2">
        <p class="form-help">Optional emoji avatar (shown in issue lists and activity).</p>
      </div>
      <div class="form-group">
        <label>
          <input type="checkbox" id="agent-project-scoped">
          Project-scoped (can only access selected project)
        </label>
      </div>
      <div class="form-group">
        <label>
          <input type="checkbox" id="agent-registrar">
          Registrar (registers one identity per Claude Code session)
        </label>
        <p class="form-help">A registrar's key can only register session identities and read; it cannot write as itself. See docs/agents.md.</p>
      </div>
      <div class="form-group" id="agent-project-select" style="display: none;">
        <label for="agent-project">Project</label>
        <select id="agent-project">
          ${e.map(n=>`<option value="${n.id}">${u(n.name)}</option>`).join("")}
        </select>
      </div>
      <button type="submit" class="btn btn-primary">Create Agent</button>
    </form>
  `;const t=document.getElementById("agent-project-scoped");t&&t.addEventListener("change",function(){document.getElementById("agent-project-select").style.display=this.checked?"block":"none"}),z()}function yf(e,t,n=!1){const i=u(t),s=n?`<p>Then give each Claude Code session its own identity:</p>
        <code>chaotic config set-session-identity auto</code>`:"";document.getElementById("modal-title").textContent=e,document.getElementById("modal-content").innerHTML=`
    <div class="api-key-created">
      <p class="warning-text">Copy the agent's API key now. You won't be able to see it again!</p>
      <div class="api-key-display">
        <code id="new-agent-key">${i}</code>
        <button type="button" class="btn btn-secondary" data-action="copy-agent-key">Copy</button>
      </div>
      <div class="api-key-instructions">
        <p>Configure the CLI to use this agent:</p>
        <code>chaotic auth set-key ${i}</code>
        ${s}
      </div>
      <button type="button" class="btn btn-primary" data-action="dismiss-agent-modal">Done</button>
    </div>
  `,z()}async function Rk(e){var r,l,c,d;e.preventDefault();const t=(r=A())==null?void 0:r.id;if(!t)return _("No team selected","error"),!1;const n=document.getElementById("agent-name").value.trim(),i=((l=document.getElementById("agent-avatar"))==null?void 0:l.value.trim())||null,s=document.getElementById("agent-project-scoped").checked,o=(c=document.getElementById("agent-project"))==null?void 0:c.value,a=!!((d=document.getElementById("agent-registrar"))!=null&&d.checked);try{let p;s&&o?p=await g.createProjectAgent(o,n,i,a):p=await g.createTeamAgent(t,n,i,a),F(),yf("Agent Created",p.api_key,!!p.can_register),await lo(),Qa(p.id,{created:!0})}catch(p){I("create agent",p)}return!1}async function jk(e,t){if(confirm(`Generate a new API key for "${t}"? Existing keys will keep working.`))try{const n=await g.createAgentKey(e);yf("New Agent Key",n.key),Qa(e,{credentials:!0})}catch(n){I("generate agent key",n)}}async function Pk(e,t,n){const i=n?`Make "${t}" a registrar? Its keys will only be able to register session identities and read; it will no longer be able to write as itself.`:`Stop "${t}" being a registrar? It will write as itself again; the session identities it registered keep working until their keys expire, and cannot be renewed.`;if(confirm(i))try{await g.updateAgent(e,{can_register:n}),_(n?"Agent is now a registrar":"Agent is no longer a registrar","success"),await lo(),Qa(e)}catch(s){I("change registrar",s)}}function Qa(e,{deleted:t=!1,created:n=!1,credentials:i=!1}={}){window.dispatchEvent(new CustomEvent("chaotic:agent-changed",{detail:{agentId:e,deleted:t,created:n,credentials:i}}))}function qk(){const e=document.getElementById("new-agent-key").textContent;navigator.clipboard.writeText(e).then(()=>{_("Agent API key copied to clipboard","success")}).catch(()=>{_("Failed to copy","error")})}async function Nk(e,t){if(confirm(`Delete agent "${t}"? This will revoke all its API keys and cannot be undone.`))try{await g.deleteAgent(e),_("Agent deleted","success"),await lo(),Qa(e,{deleted:!0})}catch(n){I("delete agent",n)}}ae({"create-agent":e=>{Rk(e)},"copy-agent-key":()=>{qk()},"dismiss-agent-modal":()=>{F(),lo()},"delete-agent":(e,t)=>{e!=null&&e.type&&e.type!=="click"||Nk(t.agentId,t.agentName)},"generate-agent-key":(e,t)=>{e!=null&&e.type&&e.type!=="click"||jk(t.agentId,t.agentName)},"toggle-agent-registrar":(e,t)=>{e!=null&&e.type&&e.type!=="click"||Pk(t.agentId,t.agentName,t.canRegister!=="true")}});const wf=24,ot=new Map,Ee=new Map,Tt=new Map;let rn=null;function Ok(e){return Array.isArray(e)?[...e].map(String).sort():e}function $f(e){const t=Object.entries(e||{}).filter(([,n])=>n!=null&&n!==""&&!(Array.isArray(n)&&n.length===0)).map(([n,i])=>[n,Ok(i)]).sort(([n],[i])=>n<i?-1:n>i?1:0);return JSON.stringify(t)}function Za(e,t){for(Ee.delete(e),Ee.set(e,t);Ee.size>wf;){const n=Ee.keys().next().value;Ee.delete(n)}kf()}function kf(){if(ot.size===0)return;const e=new Set;Ee.forEach(t=>t.ids.forEach(n=>e.add(n))),ot.forEach((t,n)=>{e.has(n)||ot.delete(n)})}function Hk(e){return(e||[]).filter(t=>t&&t.id&&!t._isOptimistic)}function _f(e){const t=Ee.get(e);return t?(Za(e,t),t.ids.map(n=>ot.get(n)).filter(Boolean)):null}function co(e){return ot.get(e)}function Fk(e){var t;return((t=Ee.get(e))==null?void 0:t.meta)||{}}function Ef(e,t){if(!e||!t)return!1;const n=Date.parse(e),i=Date.parse(t);return Number.isNaN(n)||Number.isNaN(i)?e>t:n>i}function Fc(e){const t=ot.get(e.id);if(!Ef(t==null?void 0:t.updated_at,e.updated_at)){if(e.description==null&&(t==null?void 0:t.description)!=null&&t.updated_at===e.updated_at){ot.set(e.id,{...e,description:t.description});return}ot.set(e.id,e)}}const Uc=new Set;function Uk(e){return Uc.add(e),()=>Uc.delete(e)}function xf(e,t,n){if(!Array.isArray(t))return;const i=Hk(t);i.forEach(Fc);const s=Ee.get(e);Za(e,{ids:i.map(o=>o.id),meta:n??(s==null?void 0:s.meta)??{}}),Uc.forEach(o=>{try{o(e)}catch(a){console.error(a)}})}function Gk(e,t){const n=Ee.get(e);n&&(n.meta=t)}function Xa(e){e!=null&&e.id&&ot.has(e.id)&&Fc(e)}function zk(e){Ee.delete(e),Tt.forEach((t,n)=>{t===e&&Tt.delete(n)}),rn===e&&(rn=null),kf()}function Vk(e){ot.delete(e),Ee.forEach(t=>{t.ids.includes(e)&&(t.ids=t.ids.filter(n=>n!==e))})}function Ja(e){rn=e}function Kk(){return rn}function If(e,t){for(Tt.delete(e),Tt.set(e,t);Tt.size>wf;)Tt.delete(Tt.keys().next().value)}function Wk(e){const t=Tt.get(e);return t&&Ee.has(t)?t:null}function Yk({maxQueries:e=3}={}){const t=[...Ee.entries()].slice(-e),n=new Set(t.map(([s])=>s)),i=new Set;return t.forEach(([,s])=>s.ids.forEach(o=>i.add(o))),{queries:t.map(([s,o])=>[s,{ids:[...o.ids],meta:o.meta||{}}]),entities:[...i].map(s=>ot.get(s)).filter(Boolean),views:[...Tt.entries()].filter(([,s])=>n.has(s))}}function Qk(e){if(!e||!Array.isArray(e.queries))return;const t=new Map((e.entities||[]).filter(n=>n==null?void 0:n.id).map(n=>[n.id,n]));e.queries.forEach(([n,i])=>{Ee.has(n)||!Array.isArray(i==null?void 0:i.ids)||(i.ids.forEach(s=>{t.has(s)&&Fc(t.get(s))}),Za(n,{ids:i.ids.filter(s=>ot.has(s)),meta:i.meta||{}}))}),(e.views||[]).forEach(([n,i])=>{!Tt.has(n)&&Ee.has(i)&&If(n,i)})}function Sf(e){const t=(e.labels||[]).map(i=>`${i.id}:${i.name}:${i.color}`).join(","),n=[e.status,e.priority,e.estimate,e.assignee_id,e.issue_type,e.title].map(i=>i??"").join("|");return`${e.id}|${e.updated_at}|${e.sprint_id??""}|${t}|${e.description==null?0:1}|${n}`}function Tf(e,t){if(!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length)return!1;for(let n=0;n<e.length;n++)if(Sf(e[n])!==Sf(t[n]))return!1;return!0}const Lf=["status","priority"],Af=["assignee_id","sprint_id","issue_type"],Zk={assignee_id:"unassigned",sprint_id:"no_sprint"},Xk=["scope","project_id","sort_by","order","limit"],Xn=e=>(e||[]).map(t=>String(t).toLowerCase());function Jk(e,t){if(e.search||t.search||t.sort_by==="random"||Xk.some(n=>(e[n]??null)!==(t[n]??null))||t.label!==void 0&&t.label_match!=="any")return!1;for(const n of Lf)if(e[n]!==void 0&&(t[n]===void 0||!t[n].every(i=>e[n].includes(i))))return!1;for(const n of Af)if(e[n]!==void 0&&e[n]!==t[n])return!1;if(e.label!==void 0){if(t.label===void 0||e.label_match!==t.label_match)return!1;const n=Xn(e.label);if(!Xn(t.label).every(i=>n.includes(i)))return!1}if(e.exclude_label!==void 0){const n=Xn(t.exclude_label);if(!Xn(e.exclude_label).every(i=>n.includes(i)))return!1}return!0}function Cf(e){const t=e.label===void 0?null:Xn(e.label),n=e.exclude_label===void 0?null:Xn(e.exclude_label);return i=>{for(const s of Lf)if(e[s]!==void 0&&!e[s].includes(i[s]))return!1;for(const s of Af){if(e[s]===void 0)continue;const o=e[s]===Zk[s]?null:e[s];if((i[s]??null)!==o)return!1}if(t||n){const s=Xn((i.labels||[]).map(o=>o.name));if(t&&!t.some(o=>s.includes(o))||n&&n.some(o=>s.includes(o)))return!1}return!0}}function e_(e){if(e!=null&&e.search)return null;const t=Object.fromEntries(JSON.parse($f(e)));let n=null,i=null;if(Ee.forEach((r,l)=>{if(n&&r.ids.length>=n.ids.length)return;let c;try{c=Object.fromEntries(JSON.parse(l))}catch{return}Jk(c,t)&&(n=r,i=l)}),!n)return null;Za(i,n);const s=Cf(t),o=n.ids.map(r=>ot.get(r)).filter(r=>r&&s(r)),a=t.limit;return{rows:o,complete:!(typeof a=="number"&&n.ids.length>=a)}}function t_(){ot.clear(),Ee.clear(),Tt.clear(),rn=null}gt((e,t,n)=>{if(e==="currentTeam"){((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&t_();return}if(e!=="issues"||rn===null||!Ee.has(rn)||C()!=="issues")return;const i=Ee.get(rn);xf(rn,te(),i.meta)});let ln=0,Ri=!1,uo=null,er=null,po=0;const Jn=new Map;function tr(){const e=document.getElementById("ws-status-badge");e&&(e.classList.toggle("hidden",ln===0&&!Ri),e.textContent=Ri?"Stopped":"Offline",e.title=Ri?"Live updates stopped — reload to try again":"Live updates disconnected — reconnecting")}function we(e,t){return Jn.has(e)||Jn.set(e,new Set),Jn.get(e).add(t),()=>{var n;return(n=Jn.get(e))==null?void 0:n.delete(t)}}function n_(e){const t=Math.min(1e3*Math.pow(2,e),3e4),n=t*.25*(Math.random()*2-1);return Math.max(500,Math.round(t+n))}const i_=1e3;function nr(){er&&(clearTimeout(er),er=null)}const s_="chaotic",Gc=4001,o_=4003,a_="chaotic.bearer.";function r_(e){return[s_,a_+e]}function Bf(e,{isReconnect:t=!1}={}){uo&&(clearTimeout(uo),uo=null),nr();const n=R$();n&&(n.onopen=null,n.onmessage=null,n.onclose=null,n.onerror=null,n.close(),kc(null)),!t&&(ln>0||Ri)&&(ln=0,Ri=!1,tr());const i=g.getToken();if(!i)return;const s=++po,a=`${window.location.protocol==="https:"?"wss:":"ws:"}//${window.location.host}/ws?team_id=${encodeURIComponent(e)}`;try{const r=new WebSocket(a,r_(i));kc(r);let l=!1;const c=()=>{if(l||s!==po)return;l=!0,nr();const d=ln>0;d&&_("Live updates reconnected","success"),ln=0,tr(),d&&zc({type:"reconnected",entity:"connection",data:{}})};r.onopen=()=>{s===po&&(console.log("WebSocket connected"),nr(),er=setTimeout(c,i_))},r.onmessage=d=>{if(s!==po)return;c();let p;try{p=JSON.parse(d.data)}catch(f){console.error("WebSocket: malformed message",f);return}zc(p)},r.onclose=d=>{if(s!==po)return;console.log("WebSocket disconnected"),nr();const p=d==null?void 0:d.code;if(p===Gc||p===o_){kc(null),ln=0;const h=p===Gc&&rc()===i;Ri=!h,tr();let v="forbidden";p===Gc&&(v=h?"unauthorized":"superseded"),zc({type:v,entity:"connection",data:{code:p,teamId:e}});return}ln++,ln===1&&_("Live updates disconnected. Reconnecting...","warning"),tr();const f=n_(ln-1);uo=setTimeout(()=>{uo=null,A()&&A().id===e&&Bf(e,{isReconnect:!0})},f)},r.onerror=d=>{console.error("WebSocket error:",d)}}catch(r){console.error("Failed to connect WebSocket:",r)}}function zc(e){const{type:t,entity:n,data:i}=e;if(!t||!n){console.warn("WebSocket: ignoring message with missing type/entity",e);return}const s={type:t,entity:n},o=Jn.get(`${n}:${t}`);if(o)for(const l of o)try{l(i,s)}catch(c){console.error(`WebSocket handler error (${n}:${t}):`,c)}const a=Jn.get(n);if(a)for(const l of a)try{l(i,s)}catch(c){console.error(`WebSocket handler error (${n}):`,c)}const r=Jn.get("*");if(r)for(const l of r)try{l(i,s)}catch(c){console.error("WebSocket handler error (*):",c)}}gt(e=>{e==="currentProject"&&C()==="rituals"&&queueMicrotask(()=>Df())});async function Df(){const e=Q();if(e){Kn("projects"),await Va(e,{tab:"sprint-rituals",replace:!0,onlyIfView:"projects"});return}const t=document.getElementById("rituals-content");t&&(t.innerHTML=Y({icon:W.projects,heading:"Select a project",description:"Rituals live in each project's settings. Pick a project in the sidebar switcher, or press P."}))}async function l_(e,t){try{await g.approveAttestation(e,t),_("Ritual approved!","success"),await yo(),gd()}catch(n){I("approve ritual",n)}}function Vc(e){return e==="document"?`
            <div class="form-group">
                <label for="ritual-artifact-document">Document id (required)</label>
                <input type="text" id="ritual-artifact-document" placeholder="The document you wrote for this ritual" required>
                <p class="form-help">Must be yours and written for this sprint or ticket.</p>
            </div>
        `:e==="url"?`
            <div class="form-group">
                <label for="ritual-artifact-url">Link (required)</label>
                <input type="url" id="ritual-artifact-url" placeholder="https://..." required>
            </div>
        `:""}function Kc(e){var t,n;if(e==="document"){const i=(((t=document.getElementById("ritual-artifact-document"))==null?void 0:t.value)||"").trim();if(!i){_("This ritual requires the document you wrote for it.","error");return}return{document_id:i}}if(e==="url"){const i=(((n=document.getElementById("ritual-artifact-url"))==null?void 0:n.value)||"").trim();if(!i){_("This ritual requires a link to the artifact.","error");return}return{url:i}}return null}async function Mf(e,t,n,i="",s=null,o=!1,a=null){document.getElementById("modal-title").textContent=`Sign off: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="complete-gate-ritual-form">
            <div class="form-group">
                <label for="gate-note">Note${o?" (required)":""}</label>
                <textarea id="gate-note" placeholder="Describe what was done..." ${o?"required":""}></textarea>
            </div>
            ${Vc(i)}
            <button type="submit" class="btn btn-primary">Sign off</button>
        </form>
    `,document.getElementById("complete-gate-ritual-form").addEventListener("submit",r=>{c_(r,e,t,i,s,n,o,a)}),z()}async function c_(e,t,n,i="",s=null,o="",a=!1,r=null){var p,f;e.preventDefault();const l=document.getElementById("gate-note").value.trim();if(a&&!l)return _("This sign-off needs a note.","error"),document.getElementById("gate-note").focus(),!1;const c=Kc(i);if(c===void 0)return!1;const d=(f=(p=e.target)==null?void 0:p.querySelector)==null?void 0:f.call(p,'button[type="submit"]');if(d!=null&&d.disabled)return!1;d&&(d.disabled=!0);try{await g.completeGateRitual(t,n,l||null,c)}catch(h){return d&&(d.disabled=!1),I("complete gate ritual",h),r&&r(),!1}try{if(_(o?`Signed off on ${o}.`:"Signed off.","success"),await yo(),s)return F(),await s(),!1;const h=dE();h&&!h.in_limbo?(F(),_("Limbo cleared! Next sprint is now active.","success")):gd()}catch(h){console.error("Failed to refresh after a sign-off:",h)}return!1}function d_(e,t,n,i,s="",o=!0){document.getElementById("modal-title").textContent=`Attest: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="attest-ticket-ritual-form">
            ${i?`<p class="ritual-prompt-hint">${u(i)}</p>`:""}
            <div class="form-group">
                <label for="attest-ritual-note">Note (${o?"required":"optional"})</label>
                <textarea id="attest-ritual-note" placeholder="Describe what was done..." ${o?"required":""}></textarea>
            </div>
            ${Vc(s)}
            <button type="submit" class="btn btn-primary">Attest</button>
        </form>
    `,document.getElementById("attest-ticket-ritual-form").addEventListener("submit",a=>{u_(a,e,t,s,o)}),z()}async function u_(e,t,n,i="",s=!0){e.preventDefault();const o=document.getElementById("attest-ritual-note").value.trim();if(s&&!o)return _("A note is required for this attestation.","error"),!1;const a=Kc(i);if(a===void 0)return!1;try{await g.attestTicketRitual(t,n,o||null,a),_("Ritual attested!","success"),F(),await jo(n)}catch(r){I("attest ticket ritual",r)}return!1}async function p_(e,t){try{await g.attestTicketRitual(e,t),_("Ritual attested!","success"),await jo(t)}catch(n){I("attest ticket ritual",n)}}async function m_(e,t){try{await g.approveTicketRitual(e,t),_("Ritual approved!","success"),await jo(t)}catch(n){I("approve ticket ritual",n)}}function Rf(e,t,n,i=null){document.getElementById("modal-title").textContent=`Reject: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="reject-ticket-ritual-form">
            <p class="ritual-prompt-hint">The gate stays pending and the ticket does not move. The attester is told why and can try again.</p>
            <div class="form-group">
                <label for="reject-ritual-note">Reason (required)</label>
                <textarea id="reject-ritual-note" placeholder="What has to change before this can pass?" required></textarea>
            </div>
            <button type="submit" class="btn btn-danger">Reject</button>
        </form>
    `,document.getElementById("reject-ticket-ritual-form").addEventListener("submit",s=>{f_(s,e,t,n,i)}),z()}async function f_(e,t,n,i,s=null){e.preventDefault();const o=document.getElementById("reject-ritual-note").value.trim();if(!o)return _("A rejection needs a reason.","error"),!1;try{await g.rejectTicketRitual(t,n,o),_(`"${i}" rejected. The attester has been told why.`,"success"),F(),s&&await s()}catch(a){I("reject ritual",a)}return!1}function jf(e,t,n,i="",s=null,o=!1,a=null){document.getElementById("modal-title").textContent=`Sign off: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="complete-ticket-ritual-form">
            <div class="form-group">
                <label for="ticket-ritual-note">Note${o?" (required)":""}</label>
                <textarea id="ticket-ritual-note" placeholder="Describe what was done..." ${o?"required":""}></textarea>
            </div>
            ${Vc(i)}
            <button type="submit" class="btn btn-primary">Sign off</button>
        </form>
    `,document.getElementById("complete-ticket-ritual-form").addEventListener("submit",r=>{h_(r,e,t,i,s,o,a)}),z()}async function h_(e,t,n,i="",s=null,o=!1,a=null){var d,p;e.preventDefault();const r=document.getElementById("ticket-ritual-note").value.trim();if(o&&!r)return _("This sign-off needs a note.","error"),document.getElementById("ticket-ritual-note").focus(),!1;const l=Kc(i);if(l===void 0)return!1;const c=(p=(d=e.target)==null?void 0:d.querySelector)==null?void 0:p.call(d,'button[type="submit"]');if(c!=null&&c.disabled)return!1;c&&(c.disabled=!0);try{await g.completeTicketGateRitual(t,n,r||null,l)}catch(f){return c&&(c.disabled=!1),I("complete ticket ritual",f),a&&a(),!1}_("Signed off.","success"),F();try{s?await s():await jo(n)}catch(f){console.error("Failed to refresh after a sign-off:",f)}return!1}ae({"approve-ticket-ritual":(e,t)=>{m_(t.ritualId,t.issueId)},"reject-ticket-ritual":(e,t)=>{Rf(t.ritualId,t.issueId,t.ritualName,()=>jo(t.issueId))},"complete-ticket-ritual":(e,t)=>{jf(t.ritualId,t.issueId,t.ritualName,t.ritualArtifact||"",null,t.ritualNoteRequired==="1")},"attest-ticket-ritual-modal":(e,t)=>{d_(t.ritualId,t.issueId,t.ritualName,t.ritualPrompt,t.ritualArtifact||"",t.ritualNoteRequired!=="")},"attest-ticket-ritual":(e,t)=>{p_(t.ritualId,t.issueId)}});const Wc=/\[\[([^[\]\n]{0,80})$/;function g_(e){return String(e||"").replace(/\s+/g," ").trim().replace(/[\\[\]`*_~<>&!|]/g,"\\$&")}function Pf(e){return`/document/${encodeURIComponent(e)}`}function v_(e){return`[${g_(e.title)||"Untitled"}](${Pf(e.id)})`}function b_(e,t=(n=>(n=globalThis.location)==null?void 0:n.origin)()){if(!e||typeof e!="string")return null;let i;try{i=new URL(e,t||"http://localhost")}catch{return null}if(t&&i.origin!==t||!/^(\/|https?:\/\/)/i.test(e)||e.startsWith("//"))return null;const s=i.pathname.match(/^\/document\/([^/]+)\/?$/);if(!s)return null;let o;try{o=decodeURIComponent(s[1])}catch{return null}return y_.test(o)?o:null}const y_=/^[A-Za-z0-9_-]{1,64}$/;function w_(e){for(const t of e.querySelectorAll("a")){const n=b_(t.getAttribute("href"));if(!n){t.classList.remove("doc-link"),t.classList.length||t.removeAttribute("class");continue}t.classList.add("doc-link"),t.dataset.action="open-linked-document",t.dataset.documentId=n}}const qf=6;async function Nf(e){const t=A();if(!t)return[];const n=(e||"").trim();try{const i=await g.getDocuments(t.id,null,n||null,null,qf);return(Array.isArray(i)?i:[]).slice(0,qf).map(s=>({id:s.id,title:String(s.title||"").replace(/\s+/g," ").trim()||"Untitled",icon:s.icon||null}))}catch{return[]}}function Of(e){const t=vt(e),n=document.createElement("template");return n.innerHTML=t,k_(n.content,__),w_(n.content),n.innerHTML}function $_(e){return`/issue/${encodeURIComponent(e)}`}function k_(e,t){const n=document.createTreeWalker(e,NodeFilter.SHOW_TEXT,{acceptNode:function(o){let a=o.parentElement;for(;a&&a!==e;){if(a.tagName==="CODE"||a.tagName==="PRE"||a.tagName==="A")return NodeFilter.FILTER_REJECT;a=a.parentElement}return NodeFilter.FILTER_ACCEPT}},!1),i=[];let s;for(;s=n.nextNode();)i.push(s);i.forEach(o=>{t(o)})}function __(e){const t=e.textContent;if(!t)return;const n=/\b([A-Z]{2,10}-\d+)\b/g,i=/(^|\s)@([a-zA-Z0-9._-]+)/g,s=n.test(t),o=i.test(t);if(!s&&!o)return;const a=document.createDocumentFragment();let r=0,l=!1;const c=/\b([A-Z]{2,10}-\d+)\b|(^|\s)@([a-zA-Z0-9._-]+)/g;let d;for(;(d=c.exec(t))!==null;)if(l=!0,d.index>r&&a.appendChild(document.createTextNode(t.slice(r,d.index))),d[1]){const p=d[1],f=document.createElement("a");f.href=$_(p),f.className="issue-link",f.textContent=p,a.appendChild(f),r=d.index+d[0].length}else if(d[3]){d[2]&&a.appendChild(document.createTextNode(d[2]));const p=document.createElement("span");p.className="mention",p.textContent="@"+d[3],a.appendChild(p),r=d.index+d[0].length}l&&(r<t.length&&a.appendChild(document.createTextNode(t.slice(r))),e.parentNode.replaceChild(a,e))}function ji(e){return e?Of(e):""}function ei(e){return e?Of(e):""}const ir=new Map;function Yc(){var e;return`${((e=A())==null?void 0:e.id)??""}|${Q()??""}`}function Pi(e,t,n){ir.set(e,{key:t,value:n})}function sr(e,t){const n=ir.get(e);return n&&n.key===t?n.value:void 0}function mo(e,...t){for(const n of t)n!==e&&ir.delete(n)}function Qc(){ir.clear()}function or(e,t){if(e===t)return!0;try{return JSON.stringify(e)===JSON.stringify(t)}catch{return!1}}gt((e,t,n)=>{e==="currentTeam"&&((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&Qc(),e==="currentUser"&&((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&Qc()});function E_(e){if(e.mention_handle)return e.mention_handle;const t=e.user_name||e.name,n=e.user_email||e.email;return t?t.split(" ")[0].toLowerCase():n?n.split("@")[0].toLowerCase():"user"}function Hf(e=[],t=[],{projectId:n}={}){const i=new Set,s=[];for(const o of e){const a=o.user_id||o.id;i.has(a)||(i.add(a),s.push({id:a,name:o.user_name||o.name||o.user_email||o.email||"User",email:o.user_email||o.email||"",handle:E_(o),isAgent:!1}))}for(const o of t)!o.mention_handle||o.is_active===!1||o.idle||i.has(o.id)||n!==void 0&&o.agent_project_id&&o.agent_project_id!==n||(i.add(o.id),s.push({id:o.id,name:o.name||"Agent",email:"",handle:o.mention_handle,isAgent:!0}));return s}function Ff(e,t={},n=6){const i=(e||"").toLowerCase();return Hf(kt(),dt(),t).filter(s=>!i||s.handle.includes(i)||s.name.toLowerCase().includes(i)||s.email.toLowerCase().includes(i)).slice(0,n)}function x_(e,t){return!(e.slice(0,t)+"\0"+e.slice(t)).replace(/(`{3,})[\s\S]*?(?:\1|$)/g,"").replace(/(`{1,2})[\s\S]*?\1/g,"").includes("\0")}function ar(e="new-comment",t="mention-suggestions",n={}){const i=document.getElementById(e),s=document.getElementById(t);if(!i||!s||(i.mentionContext=n,i.dataset.mentionsBound==="true"))return;i.dataset.mentionsBound="true";let o=-1,a=null,r=0,l=null,c=null;const d=()=>{s.classList.add("hidden"),s.innerHTML="",o=-1,a=null,c=null,r++,clearTimeout(l)},p=k=>{var E,L;const $=s.querySelectorAll(".mention-suggestion");$.length!==0&&(o=(k%$.length+$.length)%$.length,$.forEach((q,U)=>q.classList.toggle("highlighted",U===o)),(L=(E=$[o]).scrollIntoView)==null||L.call(E,{block:"nearest"}))},f=k=>{const $=i.selectionStart||0,E=i.value.slice(0,$).replace(/@([a-zA-Z0-9._-]*)$/,`@${k} `),L=i.value.slice($);i.value=E+L,i.focus(),d()},h=k=>{const $=i.selectionStart||0,E=i.value.slice(0,$),L=E.match(Wc);if(!L){d();return}const q=E.slice(0,L.index)+v_(k);i.value=q+i.value.slice($),i.focus(),i.setSelectionRange(q.length,q.length),d(),i.dispatchEvent(new Event("input",{bubbles:!0}))},v=(k,$)=>{if(!k.length){d();return}c=$,s.innerHTML=k.map(E=>`
            <button type="button" class="mention-suggestion doc-ref-suggestion">
                <span class="mention-name">${E.icon?`${u(E.icon)} `:""}${u(E.title)}</span>
                <span class="mention-handle">document</span>
            </button>
        `).join(""),s.classList.remove("hidden"),a=E=>h(k[E]),s.querySelectorAll(".mention-suggestion").forEach((E,L)=>{E.addEventListener("click",()=>h(k[L])),E.addEventListener("mouseenter",()=>p(L))}),p(0)},w=k=>{const $=++r;clearTimeout(l),l=setTimeout(async()=>{const E=await Nf(k);if($!==r)return;const L=i.selectionStart||0,q=i.value.slice(0,L).match(Wc);!q||q[1]!==k||i.hidden||document.activeElement===i&&v(E,k)},150)},y=()=>{if(r++,clearTimeout(l),i.hidden){d();return}const k=i.selectionStart||0;if(x_(i.value,k)){d();return}const $=i.value.slice(0,k),E=$.match(Wc);if(E){c!==E[1]&&d(),c===null&&w(E[1]);return}const L=$.match(/(^|\s)@([a-zA-Z0-9._-]*)$/);if(!L){d();return}const q=L[2].toLowerCase(),U=Ff(q,i.mentionContext||{});if(!U.length){d();return}s.innerHTML=U.map(P=>`
            <button type="button" class="mention-suggestion" data-handle="${m(P.handle)}">
                <span class="mention-name">${u(P.name)}${P.isAgent?' <span class="mention-kind">agent</span>':""}</span>
                <span class="mention-handle">@${u(P.handle)}</span>
            </button>
        `).join(""),s.classList.remove("hidden"),a=P=>f(U[P].handle),s.querySelectorAll(".mention-suggestion").forEach((P,ie)=>{P.addEventListener("click",()=>f(P.dataset.handle)),P.addEventListener("mouseenter",()=>p(ie))}),p(0)};i.addEventListener("input",y),i.addEventListener("click",y),i.addEventListener("keydown",k=>{const $=!s.classList.contains("hidden");if(k.key==="Escape"&&$){k.preventDefault(),k.stopPropagation(),d();return}$&&(k.key==="ArrowDown"?(k.preventDefault(),p(o+1)):k.key==="ArrowUp"?(k.preventDefault(),p(o-1)):(k.key==="Enter"||k.key==="Tab")&&s.querySelectorAll(".mention-suggestion")[o]&&a&&(k.preventDefault(),a(o)))}),i.addEventListener("blur",()=>{setTimeout(d,150)})}let Me=null,Uf=!1,ti=!1,Gf="new-comment";function I_(){return Me||(Me=document.createElement("div"),Me.className="quote-tooltip",Me.setAttribute("role","button"),Me.setAttribute("tabindex","0"),Me.setAttribute("aria-label","Quote selection in comment"),Me.textContent="Quote",Me.addEventListener("keydown",e=>{(e.key==="Enter"||e.key===" ")&&(e.preventDefault(),e.stopPropagation(),rr())}),Me.addEventListener("mousedown",e=>{e.preventDefault(),e.stopPropagation()}),Me.addEventListener("click",e=>{e.preventDefault(),e.stopPropagation(),rr()}),document.body.appendChild(Me),Me)}function zf(e,t){const n=I_();n.style.display="flex",ti=!0,n.style.left=`${e}px`,n.style.top=`${t-8}px`,n.style.transform="translate(-50%, -100%)",requestAnimationFrame(()=>{if(!ti)return;const i=n.getBoundingClientRect();i.left<4&&(n.style.left=`${4+i.width/2}px`),i.right>window.innerWidth-4&&(n.style.left=`${window.innerWidth-4-i.width/2}px`),i.top<4&&(n.style.top=`${t+8}px`,n.style.transform="translate(-50%, 0)")})}function fo(){Me&&(Me.style.display="none"),ti=!1}function S_(){return ti}function Vf(e){if(!e)return null;const t=e.nodeType===Node.TEXT_NODE?e.parentElement:e;return t&&(t.closest(".description-content")||t.closest(".comment-content")||t.closest(".document-content"))||null}function Zc(){const e=window.getSelection();if(!e||e.isCollapsed||!e.rangeCount)return null;const t=e.getRangeAt(0),n=Vf(t.startContainer),i=Vf(t.endContainer);return!n||!i||n!==i?null:e.toString().trim()||null}function T_(e){return e.split(`
`).map(t=>`> ${t}`).join(`
`)}function rr(e=Gf){const t=Zc();if(!t)return!1;const n=document.getElementById(e);if(!n)return!1;const i=T_(t),s=n.value,o=s&&!s.endsWith(`

`)?s.endsWith(`
`)?`
`:`

`:"";return n.value=s+o+i+`

`,n.dispatchEvent(new Event("input",{bubbles:!0})),window.getSelection().removeAllRanges(),fo(),n.focus(),n.setSelectionRange(n.value.length,n.value.length),n.scrollIntoView&&n.scrollIntoView({behavior:"smooth",block:"nearest"}),!0}function L_(){var i;if(!Zc())return!1;const t=window.getSelection().getRangeAt(0),n=((i=t.getBoundingClientRect)==null?void 0:i.call(t))??{left:0,width:0,top:0};return zf(n.left+n.width/2,n.top),!0}function A_(e){const t=e.clientX,n=e.clientY;setTimeout(()=>{if(!Zc()){fo();return}zf(t,n)},10)}function Kf({containerId:e="issue-detail-content",textareaId:t="new-comment",signal:n}={}){const i=document.getElementById(e);i&&(Gf=t,i.addEventListener("mouseup",A_,n?{signal:n}:void 0),Uf||(Uf=!0,document.addEventListener("mousedown",s=>{ti&&Me&&!Me.contains(s.target)&&fo()}),document.addEventListener("selectionchange",()=>{ti&&setTimeout(()=>{const s=window.getSelection();(!s||s.isCollapsed)&&fo()},50)}),document.addEventListener("keydown",s=>{s.key==="Escape"&&ti&&(s.stopImmediatePropagation(),fo())}),document.addEventListener("keyup",s=>{s.key!=="Escape"&&L_()})))}function Wf(e){return e?e.replace(/^#{1,6}\s+/gm,"").replace(/\*\*([^*]+)\*\*/g,"$1").replace(/\*([^*]+)\*/g,"$1").replace(/__([^_]+)__/g,"$1").replace(/_([^_]+)_/g,"$1").replace(/`([^`]+)`/g,"$1").replace(/\[([^\]]+)\]\([^)]+\)/g,"$1").replace(/^[-*+]\s+/gm,"").replace(/^\d+\.\s+/gm,"").replace(/^>\s+/gm,"").replace(/\n+/g," ").trim():""}let En=[],ho=[],lr=null,ve=new Set,qi="list",ni=!1,Xc=null,cr=null,Jc=null,ed=null,go=null,td=0,Yf=0;function dr(e){if(go!==e)return!1;const t=document.getElementById("document-detail-view");return!!t&&!t.classList.contains("hidden")}const nd=Jw();(nd==="list"||nd==="grid")&&(qi=nd);function Qf(e){if(e!=="list"&&e!=="grid")return;qi=e,e==="grid"&&ni&&id(),e$(e);const t=document.getElementById("doc-view-list"),n=document.getElementById("doc-view-grid");t&&n&&(t.classList.toggle("active",e==="list"),n.classList.toggle("active",e==="grid"));const i=document.getElementById("doc-select-btn");i&&i.classList.toggle("hidden",e==="grid"),cn()}function Zf(){if(qi!=="list")return;ni=!0,ve.clear();const e=document.getElementById("doc-select-btn");e&&(e.textContent="Cancel",e.dataset.action="exit-selection-mode"),cn(),Oi()}function id(){ni=!1,ve.clear();const e=document.getElementById("doc-select-btn");e&&(e.textContent="Select",e.dataset.action="enter-selection-mode"),cn(),Oi()}function C_(){Xc&&clearTimeout(Xc),Xc=setTimeout(()=>{cn()},300)}function Xf(){const e=document.getElementById("doc-search");e&&(e.value=""),cn()}async function B_(){Xf()}function D_(){var i;const e=document.getElementById("doc-filter-chips");if(!e)return;const t=((i=document.getElementById("doc-search"))==null?void 0:i.value)||"",n=[];if(t&&n.push(`<span class="filter-chip">Search: "${u(t)}" <button class="chip-clear" data-action="clear-doc-search">×</button></span>`),n.length>0){let s=n.join(" ");n.length>1&&(s+=' <button class="btn btn-secondary btn-tiny" data-action="clear-all-doc-filters">Clear all</button>'),e.innerHTML=s,e.classList.remove("hidden")}else e.innerHTML="",e.classList.add("hidden")}function M_(){return En}function cn(){var n,i,s;const e=((i=(n=document.getElementById("doc-search"))==null?void 0:n.value)==null?void 0:i.toLowerCase())||"",t=((s=document.getElementById("doc-sort"))==null?void 0:s.value)||"updated_desc";D_(),ho=En.filter(o=>{var a,r;if(e){const l=(a=o.title)==null?void 0:a.toLowerCase().includes(e),c=(r=o.content)==null?void 0:r.toLowerCase().includes(e);if(!l&&!c)return!1}return!0}),ho.sort((o,a)=>{switch(t){case"title_asc":return(o.title||"").localeCompare(a.title||"");case"title_desc":return(a.title||"").localeCompare(o.title||"");case"updated_asc":return new Date(o.updated_at)-new Date(a.updated_at);case"updated_desc":default:return new Date(a.updated_at)-new Date(o.updated_at)}}),O_("",qi)}let Ni=0;async function R_(){var i;const e=lr||((i=A())==null?void 0:i.id);if(!e)return;const t=++Ni,n=Q()||null;try{const s=await g.getDocuments(e,n);if(t!==Ni)return;Pi("documents",`${e}|${n??""}`,s),En=s,cn()}catch(s){if(t!==Ni)return;const o=document.getElementById("documents-list");o&&(o.innerHTML=Y({icon:W.documents,heading:"Failed to load documents",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-documents"},variant:"error"})),I("load documents",s)}}gt(e=>{e==="currentProject"&&C()==="documents"&&R_()});async function ii(e,t=null,{fromMemory:n=!1}={}){var r;if(e||(e=(r=A())==null?void 0:r.id),!e)return;lr=e,qm(-1);const i=++Ni;t===null&&(t=Q()||null);const s=`${e}|${t??""}`,o=n?sr("documents",s):void 0,a=document.getElementById("documents-list");o?(En=o,cn()):a&&(a.innerHTML=Array(4).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="width: 24px"><div class="skeleton" style="width: 24px; height: 24px; border-radius: 4px;"></div></div>
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div class="skeleton skeleton-meta" style="margin-top: 6px;"></div>
            </div>
        </div>
    `).join(""));try{const l=await g.getDocuments(e,t);if(i!==Ni)return;Pi("documents",s,l);const c=o&&or(En,l);En=l;const d=document.getElementById("doc-view-list"),p=document.getElementById("doc-view-grid");d&&p&&(d.classList.toggle("active",qi==="list"),p.classList.toggle("active",qi==="grid")),c||cn()}catch(l){if(i!==Ni)return;const c=document.getElementById("documents-list");c&&(c.innerHTML=Y({icon:W.documents,heading:"Failed to load documents",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-documents"},variant:"error"})),I("load documents",l)}}function Jf(){var t,n;if(C()!=="documents"||!((t=document.getElementById("document-detail-view"))!=null&&t.classList.contains("hidden")))return;const e=lr||((n=A())==null?void 0:n.id);e&&ii(e).catch(i=>console.error("Failed to refresh documents list:",i))}function j_(){return go&&dr(go)?go:null}function sd(e){dr(e)&&xe(e,!1,{refresh:!0})}function eh(e,t){dr(e)&&(_(t?`Document "${t}" was deleted`:"This document was deleted, or you can no longer see it","warning"),H("documents"))}function P_(e){return!e||e.length===0?"":e.slice(0,2).map(t=>`<span class="issue-label" style="background: ${oe(t.color)}20; color: ${oe(t.color)}">${u(t.name)}</span>`).join(" ")+(e.length>2?` <span class="text-muted">+${e.length-2}</span>`:"")}function q_(e){const t=e.labels&&e.labels.length>0?`<div class="grid-item-labels">${P_(e.labels)}</div>`:"";return`
    <div class="grid-item" data-doc-id="${m(e.id)}" data-action="view-document" data-document-id="${m(e.id)}">
      <div class="grid-item-header">
        <div class="grid-item-icon" style="background: var(--bg-tertiary)">
          ${u(e.icon)||"📄"}
        </div>
        <div class="grid-item-title">${u(e.title)}</div>
      </div>
      ${t}
      <div class="grid-item-description">${e.content?u(Wf(e.content).substring(0,100))+"...":"No content"}</div>
      <div class="grid-item-footer">
        <span>${e.project_id?"":'<span class="badge badge-secondary" title="Team-wide document">Global</span> '}${e.sprint_id?'<span class="badge badge-info" title="Sprint document">Sprint</span> ':""}${e.author_name?`By ${u(e.author_name)} · `:""}Updated ${new Date(e.updated_at).toLocaleDateString()}</span>
      </div>
    </div>
  `}function N_(e){const t=e.labels&&e.labels.length>0?e.labels.slice(0,2).map(r=>`<span class="issue-label" style="background: ${oe(r.color)}20; color: ${oe(r.color)}">${u(r.name)}</span>`).join(" ")+(e.labels.length>2?` <span class="text-muted">+${e.labels.length-2}</span>`:""):"",n=[];e.project_id||n.push('<span class="badge badge-secondary badge-small">Global</span>'),e.sprint_id&&n.push('<span class="badge badge-info badge-small">Sprint</span>');const i=e.content?Wf(e.content).substring(0,80):"No content",s=ni?`<div class="document-list-checkbox" data-action="toggle-doc-selection" data-doc-id="${m(e.id)}">
         <input type="checkbox" id="doc-check-${e.id}" ${ve.has(e.id)?"checked":""}>
       </div>`:"";return`
    <div class="list-item document-list-item${ni&&ve.has(e.id)?" selected":""}" data-action="${ni?"toggle-doc-selection":"view-document"}" data-document-id="${m(e.id)}" data-doc-id="${m(e.id)}">
      ${s}
      <div class="document-list-icon">${u(e.icon)||"📄"}</div>
      <div class="document-list-main">
        <div class="document-list-title">${u(e.title)}</div>
        <div class="document-list-snippet text-muted">${u(i)}${e.content&&e.content.length>80?"...":""}</div>
      </div>
      <div class="document-list-meta">
        ${t?`<div class="document-list-labels">${t}</div>`:""}
        <div class="document-list-badges">${n.join(" ")}</div>
      </div>
      <div class="document-list-info">
        <span class="text-muted">${e.author_name?u(e.author_name):""}</span>
        <span class="text-muted">${new Date(e.updated_at).toLocaleDateString()}</span>
      </div>
    </div>
  `}function O_(e="",t="list"){var c;const n=document.getElementById("documents-list");if(!n)return;ve.clear(),Oi();const i=ho;if(i.length===0){const d=(c=document.getElementById("doc-search"))==null?void 0:c.value,p=Q(),f=d||p;n.innerHTML=Y({icon:f?W.search:W.documents,heading:f?"No documents match your filters":"No documents yet",description:f?"Try different search terms or filters":"Create your first document to get started",...!f&&{cta:{label:"Create document",action:"showCreateDocumentModal"}}});return}const s=t==="grid"?q_:N_,o=t==="grid"?"documents-grid":"documents-list-view";if(!e){n.innerHTML=`<div class="${o}">${i.map(s).join("")}</div>`;return}const a={},r=re();i.forEach(d=>{let p,f;if(e==="project")if(p=d.project_id||"__global__",p==="__global__")f="Global (Team-wide)";else{const h=r.find(v=>v.id===d.project_id);f=h?h.name:"Unknown Project"}else e==="sprint"&&(p=d.sprint_id||"__no_sprint__",f=d.sprint_id?"Sprint":"No Sprint");a[p]||(a[p]={label:f,docs:[]}),a[p].docs.push(d)});let l="";for(const[d,p]of Object.entries(a)){const f=t==="grid"?"doc-group-content grid":"doc-group-content";l+=`
      <div class="doc-group">
        <div class="doc-group-header">
          <span class="doc-group-title">${u(p.label)}</span>
          <span class="doc-group-count">${p.docs.length}</span>
        </div>
        <div class="${f}">
          ${p.docs.map(s).join("")}
        </div>
      </div>
    `}n.innerHTML=l}function H_(e){ve.has(e)?ve.delete(e):ve.add(e);const t=document.getElementById(`doc-check-${e}`);t&&(t.checked=ve.has(e));const n=document.querySelector(`.grid-item[data-doc-id="${e}"]`);n&&n.classList.toggle("selected",ve.has(e)),Oi()}function F_(){ho.forEach(e=>ve.add(e.id)),ho.forEach(e=>{const t=document.getElementById(`doc-check-${e.id}`);t&&(t.checked=!0);const n=document.querySelector(`.grid-item[data-doc-id="${e.id}"]`);n&&n.classList.add("selected")}),Oi()}function th(){ve.forEach(e=>{const t=document.getElementById(`doc-check-${e}`);t&&(t.checked=!1);const n=document.querySelector(`.grid-item[data-doc-id="${e}"]`);n&&n.classList.remove("selected")}),ve.clear(),Oi()}function Oi(){const e=document.getElementById("doc-bulk-actions");e&&(ni?(e.classList.remove("hidden"),ve.size>0?e.innerHTML=`
        <span class="bulk-count">${ve.size} selected</span>
        <button class="btn btn-secondary btn-small" data-action="show-bulk-move-modal">Move to Project</button>
        <button class="btn btn-danger btn-small" data-action="bulk-delete-documents">Delete</button>
        <button class="btn btn-secondary btn-small" data-action="select-all-docs">Select All</button>
        <button class="btn btn-secondary btn-small" data-action="clear-doc-selection">Clear</button>
        <button class="btn btn-secondary btn-small" data-action="exit-selection-mode">Done</button>
      `:e.innerHTML=`
        <span class="bulk-count">Select documents</span>
        <button class="btn btn-secondary btn-small" data-action="select-all-docs">Select All</button>
        <button class="btn btn-secondary btn-small" data-action="exit-selection-mode">Done</button>
      `):(e.classList.add("hidden"),e.innerHTML=""))}async function U_(){if(ve.size===0){_("No documents selected","error");return}const t=re().map(n=>`<option value="${n.id}">${u(n.name)}</option>`).join("");document.getElementById("modal-title").textContent=`Move ${ve.size} Document${ve.size>1?"s":""}`,document.getElementById("modal-content").innerHTML=`
    <form data-action="handle-bulk-move">
      <div class="form-group">
        <label for="bulk-move-project">Move to Project</label>
        <select id="bulk-move-project" required>
          <option value="">Global (Team-wide)</option>
          ${t}
        </select>
      </div>
      <p class="text-muted">This will move ${ve.size} selected document${ve.size>1?"s":""} to the chosen project.</p>
      <button type="submit" class="btn btn-primary">Move Documents</button>
    </form>
  `,z()}async function G_(e){var a,r;e.preventDefault();const t=document.getElementById("bulk-move-project").value||null,n=Array.from(ve);let i=0;const s=[];for(const l of n)try{await g.updateDocument(l,{project_id:t}),i++}catch(c){console.error(`Failed to move document ${l}:`,c),s.push(((a=En.find(d=>d.id===l))==null?void 0:a.title)||l)}F(),th(),s.length===0?_(`Moved ${i} document${i>1?"s":""}!`,"success"):_(`Moved ${i}, failed to move: ${s.join(", ")}`,"warning");const o=(r=A())==null?void 0:r.id;return await ii(o),!1}async function z_(){var o,a;if(ve.size===0){_("No documents selected","error");return}const e=ve.size;if(!confirm(`Are you sure you want to delete ${e} document${e>1?"s":""}? This cannot be undone.`))return;const t=Array.from(ve);let n=0;const i=[];for(const r of t)try{await g.deleteDocument(r),n++}catch(l){console.error(`Failed to delete document ${r}:`,l),i.push(((o=En.find(c=>c.id===r))==null?void 0:o.title)||r)}id(),i.length===0?_(`Deleted ${n} document${n>1?"s":""}!`,"success"):_(`Deleted ${n}, failed to delete: ${i.join(", ")}`,"warning");const s=(a=A())==null?void 0:a.id;await ii(s)}async function V_(e){const t=/Mac|iPhone|iPad/.test(navigator.userAgent)?"⌘":"Ctrl";try{const n=await g.getDocumentComments(e.id);return`
      <div class="comments-section" id="doc-comments-section">
        <h3>Comments</h3>
        <div class="comments-list">${n.length===0?'<div class="comments-empty">No comments yet</div>':n.map(s=>{var o,a;return`
          <div class="comment" data-comment-id="${m(s.id)}">
            <div class="comment-avatar">${((a=(o=s.author_name)==null?void 0:o.charAt(0))==null?void 0:a.toUpperCase())||"U"}</div>
            <div class="comment-body">
              <div class="comment-header">
                <span class="comment-author">${u(s.author_name||"Unknown")}</span>
                ${Ra(s.author)}
                <span class="comment-date">${Be(s.created_at)}</span>
              </div>
              <div class="comment-content markdown-body">${ji(s.content)}</div>
            </div>
          </div>
        `}).join("")}</div>
        <form class="comment-form comment-form-sticky" data-action="add-document-comment" data-document-id="${m(e.id)}">
          <textarea id="new-doc-comment" placeholder="Write a comment... (${t}+Enter to submit)" rows="1"></textarea>
          <div id="doc-mention-suggestions" class="mention-suggestions hidden"></div>
          <button type="submit" class="btn btn-primary btn-sm comment-submit-btn">Comment</button>
        </form>
      </div>
    `}catch(n){return console.error("Failed to load comments:",n),`
      <div class="comments-section" id="doc-comments-section">
        <h3>Comments</h3>
        <div class="comments-error">
          Couldn't load comments.
          <button type="button" class="btn btn-secondary btn-sm" data-action="retry-document-comments" data-document-id="${m(e.id)}">Retry</button>
        </div>
      </div>
    `}}function K_(e,t,n=null){const i=document.getElementById("new-doc-comment");if(!i)return;const s=gm(e);s&&(i.value=s),i.addEventListener("input",()=>{Da(e,i.value)},{signal:t}),i.addEventListener("keydown",o=>{var a;o.key==="Enter"&&(o.metaKey||o.ctrlKey)&&(o.preventDefault(),(a=i.closest("form"))==null||a.requestSubmit())},{signal:t}),ar("new-doc-comment","doc-mention-suggestions",{projectId:n})}async function xe(e,t=!0,{refresh:n=!1}={}){const i=n?td:++td,s=++Yf,o=()=>i!==td||n&&(s!==Yf||!dr(e));try{t&&Ot();const a=await g.getDocument(e);if(o())return;go=a.id,t&&history.pushState({documentId:e},"",`/document/${e}`);const r=document.getElementById("document-detail-view");n||(document.querySelectorAll(".view").forEach(S=>S.classList.add("hidden")),r.classList.remove("hidden"));const l=await V_(a);let c=null,d=null,p=!1;if(a.project_id){const G=re().find(x=>x.id===a.project_id);if(c=G?G.name:null,a.sprint_id)try{const x=await g.getSprint(a.sprint_id);d=x?x.name:null}catch(x){console.error("Failed to load sprint name:",x),p=!0}}let f=a.content||"";const h=X.lexer(f);a.title&&h.length>0&&h[0].type==="heading"&&h[0].depth===1&&h[0].text.trim()===a.title.trim()&&(f=f.slice(h[0].raw.length).trimStart());const v=M_(),w=v.findIndex(S=>S.id===a.id),y=w>0?v[w-1]:null,k=w>=0&&w<v.length-1?v[w+1]:null,$=w>=0,E=C()||"documents",L=a.labels&&a.labels.length>0?a.labels.map(S=>`
          <span class="issue-label" style="background: ${oe(S.color)}20; color: ${oe(S.color)}">
            ${u(S.name)}
            <button class="btn-remove-label" data-action="remove-label-from-doc" data-document-id="${m(a.id)}" data-label-id="${m(S.id)}" title="Remove label">&times;</button>
          </span>
        `).join(""):'<span class="text-muted">No Labels</span>';let q='<span class="text-muted">None</span>';try{const S=await g.getDocumentIssues(a.id);S.length>0&&(q=S.map(G=>`
          <div class="linked-item">
            <span class="linked-item-id">${u(G.identifier)}</span>
            <span class="linked-item-title">${u(G.title)}</span>
            <button class="btn btn-danger btn-tiny" data-action="unlink-document-issue" data-document-id="${m(a.id)}" data-issue-id="${m(G.id)}" title="Unlink">&times;</button>
          </div>
        `).join(""))}catch(S){console.error("Failed to load linked issues:",S),q=`<span class="sidebar-load-error">Couldn't load linked issues</span>`}if(o())return;r.querySelector("#document-detail-content").innerHTML=`
      <div class="detail-layout">
        <div class="detail-main">
          <div class="issue-detail-nav">
            <button class="back-link" data-action="navigate-to" data-view="${m(E)}">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
              Back
            </button>
            ${$?`
            <div class="issue-nav-arrows">
              <button class="issue-nav-btn" ${y?`data-action="view-document" data-document-id="${m(y.id)}"`:"disabled"} title="Previous document">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg>
              </button>
              <span class="issue-nav-counter">${w+1} / ${v.length}</span>
              <button class="issue-nav-btn" ${k?`data-action="view-document" data-document-id="${m(k.id)}"`:"disabled"} title="Next document">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
              </button>
            </div>
            `:""}
            <span class="issue-detail-breadcrumb">${c?u(c)+" ›":""} ${u(a.title)}</span>
          </div>

          <h1 class="issue-detail-title">${a.icon?u(a.icon)+" ":""}${u(a.title)}</h1>

          <div class="document-content markdown-body">${f?ei(f):'<p class="text-muted">No content</p>'}</div>

          ${l}
        </div>

        <aside class="detail-sidebar">
          <div class="sidebar-section">
            <h4>Properties</h4>

            <div class="property-row">
              <span class="property-label">Project</span>
              <span class="property-value-static">${c?u(c):'<span class="text-muted">Global</span>'}</span>
            </div>

            ${d||p?`
            <div class="property-row">
              <span class="property-label">Sprint</span>
              <span class="property-value-static">${p?`<span class="sidebar-load-error">Couldn't load</span>`:u(d)}</span>
            </div>
            `:""}

            <div class="property-row">
              <span class="property-label">Labels</span>
              <div class="property-value-static property-labels-btn">
                ${L}
                <button class="btn btn-secondary btn-tiny" data-action="show-add-label-to-doc-modal" data-document-id="${m(a.id)}" title="Add label">+</button>
              </div>
            </div>

            <div class="property-row">
              <span class="property-label">Author</span>
              <span class="property-value-static">${u(a.author_name||"Unknown")} ${Ra(a.author)}</span>
            </div>

            <div class="property-row">
              <span class="property-label">Created</span>
              <span class="property-value-static">${new Date(a.created_at).toLocaleDateString()}</span>
            </div>

            <div class="property-row">
              <span class="property-label">Updated</span>
              <span class="property-value-static">${new Date(a.updated_at).toLocaleDateString()}</span>
            </div>
          </div>

          <div class="sidebar-section">
            <h4>Linked Issues</h4>
            <div class="sidebar-linked-issues">
              ${q}
            </div>
            <button class="btn btn-secondary btn-small sidebar-link-btn" data-action="show-link-issue-modal" data-document-id="${m(a.id)}">+ Link Issue</button>
          </div>

          <div class="sidebar-section sidebar-actions">
            <div class="sidebar-overflow-menu">
              <button class="btn btn-secondary btn-sm sidebar-overflow-trigger" aria-label="More actions" aria-haspopup="true" aria-expanded="false">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg>
              </button>
              <div class="overflow-menu-dropdown hidden">
                <button class="overflow-menu-item" data-action="show-edit-document-modal" data-document-id="${m(a.id)}">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  Edit document
                </button>
                <button class="overflow-menu-item" data-action="open-channel" data-kind="document" data-ref="${m(a.id)}">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                  Comments as chat
                </button>
                <button class="overflow-menu-item" data-action="show-document-revisions" data-document-id="${m(a.id)}">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                  View history
                </button>
                <button class="overflow-menu-item overflow-menu-danger" data-action="delete-document" data-document-id="${m(a.id)}">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                  Delete document
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>
    `,cr&&cr.abort(),cr=new AbortController;const{signal:U}=cr,P=r.querySelector(".sidebar-overflow-trigger"),ie=r.querySelector(".overflow-menu-dropdown");if(P&&ie){const S=()=>{ie.classList.add("hidden"),P.setAttribute("aria-expanded","false")},G=()=>{const x=ie.classList.toggle("hidden");P.setAttribute("aria-expanded",String(!x))};P.addEventListener("click",G,{signal:U}),document.addEventListener("click",x=>{!P.contains(x.target)&&!ie.contains(x.target)&&S()},{signal:U}),ie.addEventListener("keydown",x=>{x.key==="Escape"&&(S(),P.focus())},{signal:U})}K_(a.id,U,a.project_id||null),Kf({containerId:"document-detail-content",textareaId:"new-doc-comment",signal:U}),Jc=y?y.id:null,ed=k?k.id:null;const Z=S=>{if((S.metaKey||S.ctrlKey)&&S.shiftKey&&(S.key===">"||S.key==="."||S.code==="Period")&&rr("new-doc-comment")){S.preventDefault();return}S.metaKey||S.ctrlKey||S.altKey||document.getElementById("document-detail-view").classList.contains("hidden")||S.target.tagName==="INPUT"||S.target.tagName==="TEXTAREA"||S.target.tagName==="SELECT"||S.target.isContentEditable||document.querySelector(".modal-overlay:not(.hidden)")||(S.key==="ArrowLeft"&&Jc?(S.preventDefault(),xe(Jc)):S.key==="ArrowRight"&&ed&&(S.preventDefault(),xe(ed)))};document.addEventListener("keydown",Z,{signal:U})}catch(a){o()||(n?(a==null?void 0:a.status)===404?eh(e):console.error("Failed to refresh document detail:",a):I("load document",a))}}async function ur(e,t,n=null,i=!1){const s=document.getElementById(e);if(s){if(!t){s.innerHTML='<option value="">Select project first</option>',s.disabled=!0;return}try{const o=await g.getSprints(t);let a=n;if(i&&!n){const l=o.find(c=>c.status==="active");l&&(a=l.id)}const r=o.map(l=>`<option value="${l.id}" ${l.id===a?"selected":""}>${u(l.name)}</option>`).join("");s.innerHTML=`<option value="">None</option>${r}`,s.disabled=!1}catch{s.innerHTML='<option value="">Error loading sprints</option>',s.disabled=!0}}}function od(e,t=""){return`
    <div class="form-group">
      <label for="${e}">Content</label>
      <div class="editor-tabs">
        <button type="button" class="editor-tab active" id="${e}-tab-write" data-action="set-doc-editor-mode" data-target="${e}" data-mode="write">Write</button>
        <button type="button" class="editor-tab" id="${e}-tab-preview" data-action="set-doc-editor-mode" data-target="${e}" data-mode="preview">Preview</button>
      </div>
      <textarea id="${e}" style="min-height: 200px">${u(t)}</textarea>
      <div id="${e}-preview" class="markdown-body editor-preview" style="display: none;"></div>
    </div>
  `}function W_(e,t){const n=document.getElementById(`${e}-tab-write`),i=document.getElementById(`${e}-tab-preview`),s=document.getElementById(e),o=document.getElementById(`${e}-preview`);if(!n||!i||!s||!o)return;const a=t==="preview";if(n.classList.toggle("active",!a),i.classList.toggle("active",a),s.style.display=a?"none":"block",o.style.display=a?"block":"none",a){const r=s.value.trim();o.innerHTML=r?ei(r):'<span class="text-muted">Nothing to preview.</span>'}}function ad(e,t={title:"doc-title",content:"doc-content",icon:"doc-icon"},n=null){bc("the title, content and icon");const i=document.getElementById(t.title),s=document.getElementById(t.content),o=document.getElementById(t.icon),a=wm(e);if(a){const l=Qw(e),c=n!==null&&l!==null&&l.title===n.title&&l.content===n.content&&l.icon===n.icon,d=document.getElementById(`${t.content}-draft-warning`);n===null?(a.title&&i&&(i.value=a.title),a.content&&s&&(s.value=a.content),a.icon&&o&&(o.value=a.icon)):c?(i&&(i.value=a.title||""),s&&(s.value=a.content||""),o&&(o.value=a.icon||""),d&&(d.textContent="Restored your unsaved draft.",d.classList.remove("hidden"))):d&&(d.textContent="You have an unsaved draft from an older version of this document — it was not loaded here, to avoid overwriting newer changes.",d.classList.remove("hidden"))}const r=()=>{const l={title:(i==null?void 0:i.value)||"",content:(s==null?void 0:s.value)||"",icon:(o==null?void 0:o.value)||""};if(n!==null&&l.title===n.title&&l.content===n.content&&l.icon===n.icon){Ma(e,null);return}Ma(e,l,n)};[i,s,o].forEach(l=>l==null?void 0:l.addEventListener("input",r))}async function nh(){vo=null;const e=re(),t=ef()||"",n=e.map(i=>`<option value="${i.id}" ${i.id===t?"selected":""}>${u(i.name)}</option>`).join("");document.getElementById("modal-title").textContent="Create Document",document.getElementById("modal-content").innerHTML=`
    <form data-action="create-document">
      <div class="form-group">
        <label for="doc-title">Title</label>
        <input type="text" id="doc-title" required>
      </div>
      <div class="form-group">
        <label for="doc-project">Project</label>
        <select id="doc-project" data-action="update-doc-sprint-dropdown" data-sprint-select="doc-sprint">
          <option value="">Global (Team-wide)</option>
          ${n}
        </select>
      </div>
      <div class="form-group">
        <label for="doc-sprint">Sprint (optional)</label>
        <select id="doc-sprint" disabled>
          <option value="">Select project first</option>
        </select>
      </div>
      ${od("doc-content")}
      <div class="form-group">
        <label for="doc-icon">Icon (emoji)</label>
        <input type="text" id="doc-icon" placeholder="📄" maxlength="2">
      </div>
      <button type="submit" class="btn btn-primary">Create Document</button>
    </form>
  `,z(),ad("new"),t&&await ur("doc-sprint",t,null,!0)}let vo=null;async function Y_(e,t,n){vo=n||null;const s=re().map(o=>`<option value="${m(o.id)}" ${o.id===t?"selected":""}>${u(o.name)}</option>`).join("");document.getElementById("modal-title").textContent="Create Sprint Document",document.getElementById("modal-content").innerHTML=`
    <form data-action="create-document">
      <div class="form-group">
        <label for="doc-title">Title</label>
        <input type="text" id="doc-title" required>
      </div>
      <div class="form-group">
        <label for="doc-project">Project</label>
        <select id="doc-project" data-action="update-doc-sprint-dropdown" data-sprint-select="doc-sprint">
          <option value="">Global (Team-wide)</option>
          ${s}
        </select>
      </div>
      <div class="form-group">
        <label for="doc-sprint">Sprint</label>
        <select id="doc-sprint" disabled>
          <option value="">Loading sprints...</option>
        </select>
      </div>
      ${od("doc-content")}
      <div class="form-group">
        <label for="doc-icon">Icon (emoji)</label>
        <input type="text" id="doc-icon" placeholder="📄" maxlength="2">
      </div>
      <button type="submit" class="btn btn-primary">Create Document</button>
    </form>
  `,z(),ad("new"),t&&await ur("doc-sprint",t,e)}async function Q_(e){var o;e.preventDefault();const t=(o=A())==null?void 0:o.id;if(!t)return _("No team selected","error"),!1;const n=document.getElementById("doc-project").value||null,i=document.getElementById("doc-sprint").value||null,s={title:document.getElementById("doc-title").value,content:document.getElementById("doc-content").value,icon:document.getElementById("doc-icon").value||null,project_id:n,sprint_id:i};try{if(await g.createDocument(t,s),Ma("new",null),await ii(t),F(),_("Document created!","success"),vo){const a=vo;vo=null,a()}}catch(a){I("create document",a)}return!1}let pr=null,rd=null,ld=null,cd=!1;async function ih(e){try{const t=await g.getDocument(e);pr=e,rd={title:t.title||"",content:t.content||""},ld=null;const i=re().map(s=>`<option value="${s.id}" ${s.id===t.project_id?"selected":""}>${u(s.name)}</option>`).join("");document.getElementById("modal-title").textContent="Edit Document",document.getElementById("modal-content").innerHTML=`
      <form data-action="update-document" data-document-id="${m(e)}">
        <div class="form-group">
          <label for="edit-doc-title">Title</label>
          <input type="text" id="edit-doc-title" value="${m(t.title)}" required>
        </div>
        <div class="form-group">
          <label for="edit-doc-project">Project</label>
          <select id="edit-doc-project" data-action="update-doc-sprint-dropdown" data-sprint-select="edit-doc-sprint">
            <option value="" ${t.project_id?"":"selected"}>Global (Team-wide)</option>
            ${i}
          </select>
        </div>
        <div class="form-group">
          <label for="edit-doc-sprint">Sprint (optional)</label>
          <select id="edit-doc-sprint" ${t.project_id?"":"disabled"}>
            <option value="">${t.project_id?"None":"Select project first"}</option>
          </select>
        </div>
        <div id="edit-doc-content-draft-warning" class="description-draft-warning hidden"></div>
        ${od("edit-doc-content",t.content||"")}
        <div class="form-group">
          <label for="edit-doc-icon">Icon (emoji)</label>
          <input type="text" id="edit-doc-icon" value="${m(t.icon||"")}" maxlength="2">
        </div>
        <button type="submit" class="btn btn-primary">Update Document</button>
      </form>
    `,z(),ad(e,{title:"edit-doc-title",content:"edit-doc-content",icon:"edit-doc-icon"},{title:t.title||"",content:t.content||"",icon:t.icon||""}),t.project_id&&await ur("edit-doc-sprint",t.project_id,t.sprint_id)}catch(t){I("load document",t)}}async function Z_(e,t){var a,r;e.preventDefault();const n=document.getElementById("edit-doc-project").value||null,i=document.getElementById("edit-doc-sprint").value||null,s={title:document.getElementById("edit-doc-title").value,content:document.getElementById("edit-doc-content").value,icon:document.getElementById("edit-doc-icon").value||null,project_id:n,sprint_id:i};if(cd)return!1;cd=!0;const o=(r=(a=e==null?void 0:e.target)==null?void 0:a.querySelector)==null?void 0:r.call(a,'button[type="submit"]');o&&(o.disabled=!0);try{return await X_(t,s)}finally{cd=!1,o&&(o.disabled=!1)}}async function X_(e,t){var o;const n=document.getElementById("edit-doc-content-draft-warning"),i=pr===e?rd:null,s=ld;if(n&&i){let a=null;try{a=await g.getDocument(e)}catch{}const r=a&&{title:a.title||"",content:a.content||""},l=(d,p)=>d.title!==p.title||d.content!==p.content,c={title:t.title||"",content:t.content||""};if(pr!==e)return!1;if(r&&l(r,i)&&l(r,c)&&(!s||l(r,s))){const d=s!==null;return ld=r,n.textContent=d?'This document was changed AGAIN by someone else since the last warning, so nothing was saved. Review your title and text, then save again to overwrite their newer version. It will stay recoverable via "View history".':'This document was changed by someone else while you were editing, so nothing was saved. Review your title and text, then save again to overwrite their version. It will stay recoverable via "View history".',(o=n.scrollIntoView)==null||o.call(n,{block:"nearest"}),n.classList.remove("hidden"),!1}}try{await g.updateDocument(e,t),pr=null,rd=null;const a=wm(e);a&&a.title===t.title&&a.content===t.content&&(a.icon||"")===(t.icon||"")&&Ma(e,null),F(),await xe(e),_("Document updated!","success")}catch(a){I("update document",a)}return!1}async function J_(e){var t;if(confirm("Are you sure you want to delete this document?"))try{await g.deleteDocument(e);const n=(t=A())==null?void 0:t.id;await ii(n),H("documents"),_("Document deleted!","success")}catch(n){I("delete document",n)}}function eE(e,t){ur(e,t)}async function tE(e){document.getElementById("modal-title").textContent="Link Issue",document.getElementById("modal-content").innerHTML=`
    <form>
      <div class="form-group">
        <label for="link-issue-search">Search Issues</label>
        <input type="text" id="link-issue-search" placeholder="Search by title or ID..." data-action="search-issues-to-link" data-document-id="${m(e)}">
      </div>
      <div id="link-issue-results" class="link-results">
        <p class="empty-state-small">Enter a search term to find issues</p>
      </div>
    </form>
  `,z()}async function nE(e,t){var i;const n=document.getElementById("link-issue-results");if(!e||e.length<2){n.innerHTML='<p class="empty-state-small">Enter a search term to find issues</p>';return}try{const s=(i=A())==null?void 0:i.id,o=await g.searchIssues(s,e);if(o.length===0){n.innerHTML='<p class="empty-state-small">No issues found</p>';return}n.innerHTML=o.map(a=>`
      <div class="link-result-item" data-action="link-to-issue" data-document-id="${m(t)}" data-issue-id="${m(a.id)}">
        <span class="link-result-id">${u(a.identifier)}</span>
        <span class="link-result-title">${u(a.title)}</span>
      </div>
    `).join("")}catch{n.innerHTML='<p class="empty-state-small error">Error searching issues</p>'}}async function iE(e,t){try{await g.linkDocumentToIssue(e,t),F(),_("Issue linked!","success"),await xe(e,!1)}catch(n){I("link issue",n)}}async function sE(e,t){if(confirm("Unlink this issue from the document?"))try{await g.unlinkDocumentFromIssue(e,t),_("Issue unlinked!","success"),await xe(e,!1)}catch(n){I("unlink issue",n)}}let dd=!1;async function oE(e,t){if(e.preventDefault(),dd)return!1;const n=document.getElementById("new-doc-comment"),i=n.value.trim();if(!i)return _("Please enter a comment","error"),!1;dd=!0;try{const s=await g.createDocumentComment(t,i);n.value="",_("Comment added!","success"),Si(s),await xe(t,!1)}catch(s){I("add comment",s)}finally{dd=!1}return!1}async function aE(e){var n;const t=(n=A())==null?void 0:n.id;if(!t){_("No team selected","error");return}try{const i=await g.getLabels(t);if(i.length===0){document.getElementById("modal-title").textContent="Add Label",document.getElementById("modal-content").innerHTML=`
        <p class="empty-state-small">No labels available. Create labels in Settings.</p>
      `,z();return}const s=i.map(o=>`
      <div class="label-select-item" data-action="add-label-to-doc" data-document-id="${m(e)}" data-label-id="${m(o.id)}" style="cursor: pointer; padding: 0.5rem; border-radius: 4px; margin-bottom: 0.5rem; display: flex; align-items: center; gap: 0.5rem;">
        <span class="badge" style="background-color: ${oe(o.color)}; color: white;">${u(o.name)}</span>
        ${o.description?`<span class="text-muted">${u(o.description)}</span>`:""}
      </div>
    `).join("");document.getElementById("modal-title").textContent="Add Label",document.getElementById("modal-content").innerHTML=`
      <div class="label-select-list">${s}</div>
    `,z()}catch(i){I("load labels",i)}}async function rE(e,t){try{await g.addLabelToDocument(e,t),F(),_("Label added!","success"),await xe(e,!1)}catch(n){I("add label",n)}}async function lE(e,t){try{await g.removeLabelFromDocument(e,t),_("Label removed!","success"),await xe(e,!1)}catch(n){I("remove label",n)}}ae({"view-document":(e,t)=>{e.preventDefault(),xe(t.documentId)},"set-doc-editor-mode":(e,t)=>{W_(t.target,t.mode)},"retry-load-documents":()=>{ii(lr)},"retry-document-comments":(e,t)=>{xe(t.documentId,!1)},"toggle-doc-selection":(e,t)=>{H_(t.docId)},"clear-doc-search":()=>{Xf()},"clear-all-doc-filters":()=>{B_()},"show-bulk-move-modal":()=>{U_()},"bulk-delete-documents":()=>{z_()},"select-all-docs":()=>{F_()},"clear-doc-selection":()=>{th()},"exit-selection-mode":()=>{id()},"enter-selection-mode":()=>{Zf()},"handle-bulk-move":e=>{G_(e)},"unlink-document-issue":(e,t)=>{sE(t.documentId,t.issueId)},"show-link-issue-modal":(e,t)=>{tE(t.documentId)},"add-document-comment":(e,t)=>{oE(e,t.documentId)},"remove-label-from-doc":(e,t)=>{lE(t.documentId,t.labelId)},"show-add-label-to-doc-modal":(e,t)=>{aE(t.documentId)},"show-edit-document-modal":(e,t)=>{ih(t.documentId)},"delete-document":(e,t)=>{J_(t.documentId)},"create-document":e=>{Q_(e)},"update-doc-sprint-dropdown":(e,t,n)=>{eE(t.sprintSelect,n.value)},"update-document":(e,t)=>{Z_(e,t.documentId)},"search-issues-to-link":(e,t,n)=>{nE(n.value,t.documentId)},"link-to-issue":(e,t)=>{iE(t.documentId,t.issueId)},"add-label-to-doc":(e,t)=>{rE(t.documentId,t.labelId)}});let Ft=[],mr={},fr=new Set,dn=null,ud=null,hr=[],bo=[],pd=[];function gr(){return mr}function cE(){return ud}function dE(){return dn}gt(e=>{e==="currentProject"&&C()==="sprints"&&xn()});let md=0;async function xn({fromMemory:e=!1}={}){Om(-1);const t=Q();if(!t){const a=document.getElementById("sprints-list");a&&(a.innerHTML=`
                <div class="empty-state">
                    <h3>Select a project</h3>
                    <p>Sprints belong to one project. Pick one in the sidebar switcher, or press P.</p>
                </div>
            `);return}const n=++md;IE();const i=document.getElementById("sprints-list"),s=Yc(),o=e?sr("sprints",s):void 0;o?(Ft=o,sh()):i&&(i.innerHTML=Array(3).fill(0).map(()=>`
            <div class="skeleton-list-item">
                <div style="flex: 1">
                    <div class="skeleton skeleton-title"></div>
                    <div class="skeleton skeleton-meta" style="margin-top: 6px;"></div>
                </div>
            </div>
        `).join(""));try{const[,a]=await Promise.all([g.getCurrentSprint(t),g.getSprints(t)]),r=a.some(c=>c.status==="active")?a:await g.getSprints(t);if(n!==md)return;const l=o&&or(Ft,r);Ft=r,Pi("sprints",s,r),l||sh(),await yo()}catch(a){return n!==md?void 0:(i&&(i.innerHTML=Y({icon:W.sprints,heading:"Failed to load sprints",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-sprints"},variant:"error"})),I("load sprints",a),!1)}return!0}function sh(){const e=document.getElementById("sprints-list");if(!e)return;const t=Ft.find(o=>o.status==="active"),n=Ft.find(o=>o.status==="planned"),i=Ft.filter(o=>o.status==="completed");let s="";if(t){const o=t.budget?`${t.points_spent||0} / ${t.budget} points`:"No budget set",a=t.budget&&(t.points_spent||0)>t.budget;s+=`
            <div class="sprint-card sprint-now ${t.limbo?"sprint-limbo":""} ${a?"sprint-arrears":""}"
                 data-action="view-sprint" data-sprint-id="${m(t.id)}" data-sprint-url="/sprint/${m(t.id)}" style="cursor: pointer;">
                <div class="sprint-card-header">
                    <div class="sprint-card-label">NOW</div>
                    ${t.limbo?'<span class="badge badge-limbo">IN LIMBO</span>':""}
                    ${a?'<span class="badge badge-arrears">IN ARREARS</span>':""}
                </div>
                <div class="sprint-card-title">${u(t.name)}</div>
                <div class="sprint-card-budget ${a?"budget-arrears":""}">
                    ${o}
                </div>
                <div class="sprint-card-actions" data-action="stop-propagation">
                    <button class="btn btn-secondary btn-small" data-action="show-edit-budget-modal" data-sprint-id="${m(t.id)}" data-sprint-name="${m(t.name)}" data-budget="${t.budget||""}" data-project-id="${m(t.project_id)}">Edit Sprint</button>
                    ${t.limbo?`
                        <button class="btn btn-primary btn-small" data-action="show-limbo-details-modal">View Rituals</button>
                    `:`
                        <button class="btn btn-primary btn-small" data-action="show-close-sprint-confirmation" data-sprint-id="${m(t.id)}">Close Sprint</button>
                    `}
                </div>
            </div>
        `,s+=uE(t)}if(n){const o=n.budget_explicit===!0?"set by hand":n.budget_explicit===!1?"follows project default":"",a=(n.budget?`${n.budget} point budget`:"No budget set")+(o?` <span class="text-muted">· ${o}</span>`:"");s+=`
            <div class="sprint-card sprint-next" data-action="view-sprint" data-sprint-id="${m(n.id)}" data-sprint-url="/sprint/${m(n.id)}" style="cursor: pointer;">
                <div class="sprint-card-header">
                    <div class="sprint-card-label">NEXT</div>
                </div>
                <div class="sprint-card-title">${u(n.name)}</div>
                <div class="sprint-card-budget">${a}</div>
                <div class="sprint-card-actions" data-action="stop-propagation">
                    <button class="btn btn-secondary btn-small" data-action="show-edit-budget-modal" data-sprint-id="${m(n.id)}" data-sprint-name="${m(n.name)}" data-budget="${n.budget||""}" data-project-id="${m(n.project_id)}">Edit Sprint</button>
                    ${n.budget_explicit===!0?`
                        <button class="btn btn-secondary btn-small" data-action="follow-default-budget" data-sprint-id="${m(n.id)}" title="Drop the hand-set budget: this sprint takes the project default and follows later changes to it">Follow project default</button>
                    `:""}
                </div>
            </div>
        `}i.length>0&&(s+=`
            <details class="sprint-history">
                <summary>Completed Sprints (${i.length})</summary>
                <div class="sprint-history-list">
                    ${i.map(o=>`
                        <div class="sprint-history-item" data-action="view-sprint" data-sprint-id="${m(o.id)}" data-sprint-url="/sprint/${m(o.id)}" style="cursor: pointer;">
                            <span class="sprint-history-name">${u(o.name)}</span>
                            <span class="sprint-history-budget">${o.points_spent||0}${o.budget?` / ${o.budget}`:""} pts</span>
                        </div>
                    `).join("")}
                </div>
            </details>
        `),e.innerHTML=s||Y({icon:W.sprints,heading:"No sprints yet",description:"Sprints are created automatically when you close the current one, or you can create one from the project settings."})}function oh(e){if(!e.activated_at)return"";const t=new Date(e.activated_at),n=e.closed_at?new Date(e.closed_at):new Date,i=Math.max(1,Math.round((n-t)/864e5));return e.closed_at?`activated ${bd(e.activated_at)}, closed ${bd(e.closed_at)} (${i} day${i===1?"":"s"})`:`activated ${bd(e.activated_at)}, ${i} day${i===1?"":"s"} so far`}function uE(e){if(!(e.budget!==null&&e.budget!==void 0))return`
            <div class="sprint-burndown-card">
                <div class="sprint-burndown-header">
                    <h4>Progress</h4>
                    <span class="text-muted">Set a sprint budget to see progress; a spent budget ends a sprint, not a date</span>
                </div>
            </div>
        `;const n=e.budget,i=e.points_spent||0,s=Math.max(n-i,0),o=Math.min(Math.round(i/n*100),100),a=i>n?" arrears":e.limbo?" limbo":"",r=i>n?`in arrears by ${i-n} pt${i-n===1?"":"s"}: close the sprint to continue`:e.limbo?"closed, waiting on sprint rituals":`${s} of ${n} pts remaining`;return`
        <div class="sprint-burndown-card">
            <div class="sprint-burndown-header">
                <h4>Progress</h4>
                <div class="sprint-burndown-meta">
                    <span>${u(oh(e))||"not yet activated"}</span>
                    <span>${u(r)}</span>
                </div>
            </div>
            <div class="sprint-status-progress" role="progressbar" aria-label="Sprint budget spent"
                 aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${Math.min(i,n)}">
                <div class="sprint-progress-bar">
                    <div class="sprint-progress-fill${a}" style="width: ${o}%"></div>
                </div>
                <span class="text-muted">${i}/${n} pts</span>
            </div>
        </div>
    `}let fd=0;async function Hi(e,t=!0){var n;try{t&&Ot();const i=++fd,s=C(),o=await g.getSprint(e);if(i!==fd)return;if(!o){_("Sprint not found","error"),H("sprints");return}ud=o;const a=(n=A())==null?void 0:n.id,[r,l,c]=await Promise.all([g.getIssues({sprint_id:e,limit:500}),g.getSprintTransactions(e).catch(d=>(console.error("Failed to load sprint transactions:",d),[])),a?g.getDocuments(a,o.project_id,null,e).catch(d=>(console.error("Failed to load sprint documents:",d),[])):[]]);if(i!==fd)return;hr=r,pd=l,bo=c,C()===s&&Pt(hr),t&&history.pushState({sprintId:e,view:"sprint"},"",`/sprint/${e}`),mE()}catch(i){console.error("Failed to load sprint:",i),_("Failed to load sprint","error"),H("sprints")}}async function pE(e){if(!e||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(e)){_("Invalid sprint ID","error"),H("sprints",!1);return}try{await Hi(e,!1)}catch{H("sprints",!1)}}function mE(){const e=ud,t=hr;document.querySelectorAll(".view").forEach(h=>h.classList.add("hidden"));let n=document.getElementById("sprint-detail-view");n||(n=document.createElement("div"),n.id="sprint-detail-view",n.className="view",document.querySelector(".main-content").appendChild(n)),n.classList.remove("hidden");const i=C()||"sprints",s=t.filter(h=>Js.includes(h.status)),o=t.filter(h=>h.status==="done"),a=t.filter(h=>h.status==="canceled"),r=h=>h.reduce((v,w)=>v+(w.estimate||0),0),l=r(t.filter(h=>h.status!=="canceled")),c=r(o),d=a.length>0?`<div class="stat-note">${a.length} canceled not counted</div>`:"";let p="";e.status==="active"?p='<span class="badge badge-status-active">Active</span>':e.status==="planned"?p='<span class="badge badge-status-planned">Planned</span>':e.status==="completed"&&(p='<span class="badge badge-status-completed">Completed</span>');const f=e.budget?`${e.points_spent||0} / ${e.budget} points`:`${e.points_spent||0} points spent`;n.innerHTML=`
        <div class="sprint-detail-header">
            <div class="sprint-detail-nav">
                <button class="btn btn-secondary btn-small" data-action="navigate-to" data-view="${m(i)}">
                    ← Back to Sprints
                </button>
            </div>
            <div class="sprint-detail-title-row">
                <h2>${u(e.name)}</h2>
                ${p}
                ${e.limbo?'<span class="badge badge-limbo">IN LIMBO</span>':""}
            </div>
            ${e.activated_at?`
                <div class="sprint-detail-dates">
                    ${u(oh(e))}
                </div>
            `:""}
        </div>

        <div class="sprint-detail-stats">
            <div class="stat-card">
                <div class="stat-value">${s.length}</div>
                <div class="stat-label">Open Issues</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${o.length}</div>
                <div class="stat-label">Completed</div>
            </div>
            <button type="button" class="stat-card stat-card-link" data-action="scroll-to-budget-ledger"
                title="Show the budget ledger: one transaction each time an issue moved to done while this sprint was active">
                <div class="stat-value">${f}</div>
                <div class="stat-label">Budget spent</div>
                <div class="stat-note">See ledger ↓</div>
            </button>
            <div class="stat-card">
                <div class="stat-value">${c} / ${l}</div>
                <div class="stat-label">Points done of scope</div>
                ${d}
            </div>
        </div>

        <div class="sprint-detail-sections">
            <div class="sprint-detail-section">
                <h3>Open Issues (${s.length})</h3>
                ${s.length===0?Y({icon:W.issues,heading:"No open issues",description:"All issues in this sprint are completed"}):`
                    <div class="sprint-issues-list">
                        ${s.map(h=>hd(h)).join("")}
                    </div>
                `}
            </div>

            <details class="sprint-detail-section" ${o.length>0?"open":""}>
                <summary><h3>Completed Issues (${o.length})</h3></summary>
                ${o.length===0?Y({icon:W.issues,heading:"No completed issues",description:"Issues will appear here once marked done"}):`
                    <div class="sprint-issues-list">
                        ${o.map(h=>hd(h)).join("")}
                    </div>
                `}
            </details>

            ${a.length>0?`
                <details class="sprint-detail-section">
                    <summary><h3>Canceled Issues (${a.length})</h3></summary>
                    <div class="sprint-issues-list">
                        ${a.map(h=>hd(h)).join("")}
                    </div>
                </details>
            `:""}

            <div class="sprint-detail-section sprint-budget-section" id="sprint-budget-ledger">
                <h3>Budget Ledger</h3>
                ${hE()}
            </div>

            <div class="sprint-detail-section">
                <div class="sprint-section-header">
                    <h3>Documents (${bo.length})</h3>
                    <button class="btn btn-secondary btn-small" data-action="create-sprint-document"
                        data-sprint-id="${m(e.id)}"
                        data-project-id="${m(e.project_id)}">
                        + New Document
                    </button>
                </div>
                ${bo.length>0?`
                    <div class="sprint-issues-list">
                        ${bo.map(h=>fE(h)).join("")}
                    </div>
                `:Y({icon:W.documents,heading:"No documents yet",description:"Create a sprint document to get started"})}
            </div>
        </div>
    `}function hd(e){const n=["urgent","high","medium","low"].includes(e.priority)?e.priority:"",i=[...Um,"canceled"].includes(e.status)?e.status:"backlog",s=n?`badge-priority-${n}`:"",o=`status-dot-${i}`;return`
        <div class="sprint-issue-row" data-action="navigate-sprint-issue" data-issue-id="${m(e.id)}" data-issue-url="/issue/${encodeURIComponent(e.identifier)}">
            <span class="status-dot ${o}"></span>
            <span class="sprint-issue-identifier">${u(e.identifier)}</span>
            <span class="sprint-issue-title">${u(e.title)}</span>
            <span class="sprint-issue-meta">
                ${n?`<span class="badge ${s}">${LE(n)}</span>`:""}
                ${e.estimate!=null?`<span class="badge badge-estimate">${e.estimate}pt</span>`:""}
            </span>
        </div>
    `}function fE(e){const t=u(e.icon)||"📄";return`
        <div class="sprint-issue-row" data-action="navigate-sprint-document" data-document-id="${m(e.id)}" data-document-url="/document/${m(encodeURIComponent(e.id))}">
            <span class="sprint-issue-identifier">${t}</span>
            <span class="sprint-issue-title">${u(e.title||"Untitled")}</span>
            <span class="sprint-issue-meta">
                <span class="text-muted">${Be(e.created_at)}</span>
            </span>
        </div>
    `}function hE(){const e=pd;if(!e||e.length===0)return`
            <div class="empty-state-small">
                <p>No budget transactions yet. Points are recorded when issues are marked done.</p>
            </div>
        `;const t=e.reduce((n,i)=>n+i.points,0);return`
        <div class="budget-ledger">
            <div class="budget-ledger-header">
                <span class="text-muted">${e.length} transaction${e.length===1?"":"s"}</span>
                <span class="budget-ledger-total">${t} points total</span>
            </div>
            <div class="budget-ledger-list">
                ${e.map(n=>`
                    <div class="budget-ledger-item">
                        <div class="ledger-item-info">
                            <span class="ledger-item-identifier">${u(n.issue_identifier)}</span>
                            <span class="ledger-item-title">${u(n.issue_title)}</span>
                        </div>
                        <div class="ledger-item-meta">
                            <span class="ledger-item-points">-${n.points} pt</span>
                            <span class="ledger-item-date">${gE(n.created_at)}</span>
                        </div>
                    </div>
                `).join("")}
            </div>
        </div>
    `}function gE(e){return e?new Date(e).toLocaleDateString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}):""}function vE(e,t,n,i){const s=i?Z$(i):"";document.getElementById("modal-title").textContent=`Edit Sprint: ${t}`,document.getElementById("modal-content").innerHTML=`
        <form data-action="handle-update-budget" data-sprint-id="${m(e)}" data-project-id="${m(i)}" data-current-budget="${m(n??"")}">
            <div class="form-group">
                <label for="sprint-name">Name</label>
                <input type="text" id="sprint-name" value="${m(t)}" placeholder="Sprint name">
            </div>
            <div class="form-group">
                <label for="sprint-budget">Point Budget</label>
                <input type="number" id="sprint-budget" min="1" value="${n||""}" placeholder="Leave empty for unlimited">
                <small class="form-hint">Set a point budget to track velocity. When exceeded, sprint enters arrears.</small>
                ${s?`<small class="form-hint">${u(s)}</small>`:""}
            </div>
            <div class="form-group">
                <label>Apply to:</label>
                <div class="radio-group">
                    <label class="radio-label">
                        <input type="radio" name="budget-scope" value="this" checked>
                        This sprint only
                    </label>
                    <label class="radio-label">
                        <input type="radio" name="budget-scope" value="planned">
                        This sprint + planned sprints
                    </label>
                    <label class="radio-label">
                        <input type="radio" name="budget-scope" value="default">
                        Also set as project default
                    </label>
                </div>
            </div>
            <button type="submit" class="btn btn-primary">Save</button>
        </form>
    `,z()}async function bE(e,t,n){var p,f,h,v;e.preventDefault();const i=(f=(p=document.getElementById("sprint-name"))==null?void 0:p.value)==null?void 0:f.trim(),s=document.getElementById("sprint-budget").value,o=s?parseInt(s):null,a=((h=document.querySelector('input[name="budget-scope"]:checked'))==null?void 0:h.value)||"this",r=(v=document.querySelector('form[data-action="handle-update-budget"]'))==null?void 0:v.dataset.currentBudget,l=r?parseInt(r):null,c=o!==l,d=Ft.find(w=>w.id===t);try{const w={};i&&(w.name=i);const y=a==="default"&&(d==null?void 0:d.status)==="planned"&&(d==null?void 0:d.budget_explicit)===!1;if(c&&!y&&(w.budget=o),Object.keys(w).length&&await g.updateSprint(t,w),a==="planned"){const $=Ft.filter(E=>E.status==="planned"&&E.id!==t);for(const E of $)await g.updateSprint(E.id,{budget:o})}a==="default"&&n&&await g.updateProject(n,{default_sprint_budget:o}),await xn(),F(),_(`Budget updated${a==="planned"?" (and planned sprints)":a==="default"?" (and set as project default)":""}!`,"success")}catch(w){I("update budget",w)}return!1}const ah="The project has no default sprint budget, so this sprint (and later sprints that follow the default) will have no budget and arrears will not apply. Set a default in the project settings.";async function yE(e,t=null){const n=Ft.find(c=>c.id===e),i=n?re().find(c=>c.id===n.project_id):null;if(i&&i.default_sprint_budget===null&&!confirm(`${ah}

Follow the project default anyway?`))return;const s=c=>c==null?"unlimited":`${c} points`;t&&(t.disabled=!0);let o;try{o=await g.updateSprint(e,{budget_follows_default:!0})}catch(c){I("reset budget to project default",c),t&&(t.disabled=!1);try{await xn()}catch{}return}const a=(o==null?void 0:o.name)||(n==null?void 0:n.name)||"Sprint",r=n&&"budget"in n?` (was ${s(n.budget)})`:"";let l;try{l=await xn()!==!1}catch{l=!1}_(`'${a}' follows the project default budget again: ${s(o==null?void 0:o.budget)}${r}.`+(l?"":" Refresh to see it."),"success"),((o==null?void 0:o.budget)===null||(o==null?void 0:o.budget)===void 0)&&_(ah,"warning")}async function wE(e){const t=Ft.find(l=>l.id===e);if(!t)return;document.getElementById("modal-title").textContent="Close Sprint",document.getElementById("modal-content").innerHTML=`
        <div style="text-align: center; padding: 12px 0;">
            <p style="color: var(--text-secondary); margin-bottom: 16px;">Loading sprint details...</p>
        </div>
    `,z();const n=Js;let i=0,s=!1,o=!1;try{const[l,c]=await Promise.all([g.getIssues({sprint_id:e,limit:500}),g.getRituals(t.project_id)]);i=l.filter(d=>n.includes(d.status)).length,s=c.some(d=>d.is_active&&d.trigger==="every_sprint")}catch(l){console.error("Failed to load sprint details:",l),o=!0}const a=t.points_spent||0,r=t.budget!==null&&t.budget!==void 0?`<strong>${a}</strong> / <strong>${t.budget}</strong> points spent`:`<strong>${a}</strong> points spent (no budget)`;document.getElementById("modal-content").innerHTML=`
        <div class="close-sprint-confirmation">
            <div class="info-box" style="background: var(--bg-tertiary); border: 1px solid var(--border-color); border-radius: 6px; padding: 16px; margin-bottom: 16px;">
                <p style="margin-bottom: 8px; font-size: 14px;"><strong>${u(t.name)}</strong></p>
                <p style="margin-bottom: 4px; font-size: 13px; color: var(--text-secondary);">${r}</p>
                ${o?'<p style="margin-bottom: 4px; font-size: 13px; color: var(--warning-color, #f59e0b);">Could not load issue details</p>':i>0?`<p style="margin-bottom: 4px; font-size: 13px; color: var(--text-secondary);"><strong>${i}</strong> incomplete issue${i===1?"":"s"} will migrate to next sprint</p>`:'<p style="margin-bottom: 4px; font-size: 13px; color: var(--text-secondary);">No incomplete issues</p>'}
                ${s?'<p style="margin-top: 8px; font-size: 13px; color: var(--accent-color);">Sprint will enter <strong>limbo</strong> until rituals are attested</p>':""}
            </div>
            <div style="display: flex; gap: 8px; justify-content: flex-end;">
                <button class="btn btn-secondary" data-action="close-modal">Cancel</button>
                <button class="btn btn-primary" data-action="confirm-close-sprint" data-sprint-id="${m(e)}">Close Sprint</button>
            </div>
        </div>
    `}async function $E(e){try{const t=await g.closeSprint(e);await xn(),ch(),t.limbo?_E(t):_("Sprint completed!","success")}catch(t){I("complete sprint",t)}}async function yo(){const e=Q();if(e)try{dn=await g.getLimboStatus(e),kE()}catch(t){console.error("Failed to load limbo status:",t)}}function kE(){const e=document.getElementById("limbo-banner");if(e&&e.remove(),!dn||!dn.in_limbo)return;const t=document.createElement("div");t.id="limbo-banner",t.className="limbo-banner",t.innerHTML=`
        <div class="limbo-banner-content">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
            <span><strong>Sprint in Limbo</strong> - ${dn.pending_rituals.length} ritual(s) pending</span>
            <button class="btn btn-small" data-action="show-limbo-details-modal">View Details</button>
        </div>
    `;const n=document.querySelector(".main-content");n&&n.insertBefore(t,n.firstChild)}function _E(e){const t=Q();document.getElementById("modal-title").textContent="Sprint In Limbo",document.getElementById("modal-content").innerHTML=`
        <div class="limbo-modal">
            <div class="limbo-alert">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="12" y1="8" x2="12" y2="12"></line>
                    <line x1="12" y1="16" x2="12.01" y2="16"></line>
                </svg>
                <div>
                    <strong>Sprint "${u(e.name)}" is now in limbo.</strong>
                    <p>Complete all pending rituals to activate the next sprint.</p>
                </div>
            </div>
            <div id="limbo-rituals-list" class="limbo-rituals">
                <p class="loading">Loading rituals...</p>
            </div>
            <button type="button" class="btn btn-primary" data-action="dismiss-limbo-modal">Got it</button>
        </div>
    `,z(),EE(t)}async function EE(e){try{const t=await g.getLimboStatus(e),n=document.getElementById("limbo-rituals-list");if(!n)return;if(t.pending_rituals.length===0){n.innerHTML="<p>No pending rituals.</p>";return}n.innerHTML=t.pending_rituals.map(i=>`
            <div class="limbo-ritual-item">
                <div class="ritual-status">
                    ${i.attestation?i.attestation.approved_at?'<span class="ritual-done">✓</span>':'<span class="ritual-pending">⏳</span>':'<span class="ritual-todo">○</span>'}
                </div>
                <div class="ritual-info">
                    <div class="ritual-name">${u(i.name)} <span class="ritual-mode">(${u(i.approval_mode)})</span></div>
                    <div class="ritual-prompt markdown-body">${vt(i.prompt)}</div>
                    ${vd(i.attestation)}
                </div>
            </div>
        `).join("")}catch(t){console.error("Failed to load limbo rituals:",t)}}function gd(){var t,n;if(!dn)return;const e=Q();document.getElementById("modal-title").textContent="Limbo Status",(t=document.querySelector(".modal"))==null||t.classList.add("modal-wide"),document.getElementById("modal-content").innerHTML=`
        <div class="limbo-details">
            <p>Complete all pending rituals to exit limbo and activate the next sprint.</p>
            <div class="limbo-rituals-detail">
                ${dn.pending_rituals.map(i=>`
                    <div class="limbo-ritual-detail-item">
                        <div class="ritual-header">
                            <span class="ritual-status-icon">
                                ${i.attestation?i.attestation.approved_at?"✓":"⏳":"○"}
                            </span>
                            <strong>${u(i.name)}</strong>
                            <span class="badge badge-ritual-${m(i.approval_mode)}">${u(i.approval_mode)}</span>
                        </div>
                        <div class="ritual-prompt markdown-body">${vt(i.prompt)}</div>
                        ${vd(i.attestation)}
                        ${xE(i,e)}
                    </div>
                `).join("")}
            </div>
            ${((n=dn.completed_rituals)==null?void 0:n.length)>0?`
                <h4>Completed</h4>
                <div class="completed-rituals">
                    ${dn.completed_rituals.map(i=>`
                        <div class="completed-ritual">
                            <div class="completed-ritual-header">✓ ${u(i.name)}</div>
                            ${vd(i.attestation)}
                        </div>
                    `).join("")}
                </div>
            `:""}
        </div>
    `,z()}function vd(e){return!e||!e.note?"":`
        <div class="ritual-attestation-note">
            <div class="attestation-note-header">
                <span class="attestation-by">${u(e.attested_by_name||"Unknown")}</span>
                ${e.attested_at?`<span class="attestation-time">${u(Be(e.attested_at))}</span>`:""}
            </div>
            <div class="attestation-note-content markdown-body">${vt(e.note)}</div>
        </div>
    `}function xE(e,t){return e.attestation&&e.attestation.approved_at?'<div class="ritual-actions"><span class="text-success">Completed</span></div>':e.attestation&&!e.attestation.approved_at?`
            <div class="ritual-actions">
                <span class="text-warning">Pending approval</span>
                <button class="btn btn-small btn-primary" data-action="approve-ritual" data-ritual-id="${m(e.id)}" data-project-id="${m(t)}">Approve</button>
            </div>
        `:e.approval_mode==="gate"?`
            <div class="ritual-actions">
                <button class="btn btn-small btn-primary" data-action="complete-gate-ritual" data-ritual-id="${m(e.id)}" data-project-id="${m(t)}" data-ritual-name="${m(e.name)}" data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Complete</button>
            </div>
        `:'<div class="ritual-actions"><span class="text-muted">Awaiting agent attestation</span></div>'}async function rh(e){for(const t of e)if(!fr.has(t))try{(await g.getSprints(t)).forEach(i=>{mr[i.id]=i}),fr.add(t)}catch(n){console.error("Failed to load sprints for project",t,n)}}function IE(){mr={},fr=new Set,hr=[],pd=[],bo=[],vr={}}function SE(e,t){t.forEach(n=>{mr[n.id]=n}),fr.add(e)}let vr={};function TE(e){return vr[e]}function lh(e,t){vr[e]=t??null}function ch(){vr={}}ae({"retry-load-sprints":()=>xn(),"view-sprint":(e,t,n)=>{if(!(e.type==="keydown"&&(n==null?void 0:n.tagName)==="BUTTON")){if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.sprintUrl,"_blank");return}Hi(t.sprintId)}},"stop-propagation":()=>{},"show-edit-budget-modal":(e,t)=>{const n=t.budget?parseFloat(t.budget):null;vE(t.sprintId,t.sprintName,n,t.projectId)},"follow-default-budget":(e,t,n)=>{yE(t.sprintId,n)},"show-limbo-details-modal":()=>{gd()},"show-close-sprint-confirmation":(e,t)=>{wE(t.sprintId)},"handle-update-budget":(e,t)=>{bE(e,t.sprintId,t.projectId)},"close-modal":()=>{F()},"confirm-close-sprint":(e,t,n)=>{n.disabled=!0,F(),$E(t.sprintId)},"dismiss-limbo-modal":()=>{F(),yo()},"approve-ritual":(e,t)=>{l_(t.ritualId,t.projectId)},"complete-gate-ritual":(e,t)=>{Mf(t.ritualId,t.projectId,t.ritualName,t.ritualArtifact||"",null,t.ritualNoteRequired==="1")},"scroll-to-budget-ledger":()=>{var e;(e=document.getElementById("sprint-budget-ledger"))==null||e.scrollIntoView({behavior:"smooth",block:"start"})},"navigate-sprint-issue":(e,t)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.issueUrl,"_blank");return}ge(t.issueId)},"create-sprint-document":async(e,t)=>{await Y_(t.sprintId,t.projectId,()=>{Hi(t.sprintId,!1)})},"navigate-sprint-document":(e,t)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.documentUrl,"_blank");return}xe(t.documentId)}});function bd(e){return e?new Date(e).toLocaleDateString("en-US",{month:"short",day:"numeric"}):""}function LE(e){return{urgent:"Urgent",high:"High",medium:"Medium",low:"Low"}[e]||e}let Ut=[],yd=[],br=-1,wd=null;const dh=5,AE=new Set(["done","canceled"]),uh=new Set;function CE(){return br}function BE(e){br=e;const t=e>=0?document.querySelectorAll("#my-issues-list .issue-row")[e]:null;wd=(t==null?void 0:t.dataset.issueId)??null}const ph=[{status:"in_progress",label:"In progress"},{status:"in_review",label:"In review"},{status:"todo",label:"Todo"},{status:"backlog",label:"Backlog"},{status:"done",label:"Done"},{status:"canceled",label:"Canceled"}];function mh(e){const t=new Set(ph.map(s=>s.status)),n=ph.map(s=>({...s,issues:e.filter(o=>o.status===s.status)})),i=e.filter(s=>!t.has(s.status));return i.length&&n.push({status:"other",label:"Other",issues:i}),n.filter(s=>s.issues.length)}gt(e=>{e==="currentProject"&&C()==="my-issues"&&(Fi(),wo(),Ui())});function Qe(){return Ut}function si(e){Ut=e}let $d=0;async function Fi(){var o;const e=A(),t=J();if(!e||!t)return;const n=++$d,i=(o=document.getElementById("my-issues-status-filter"))==null?void 0:o.value,s=Q();ME();try{const a={assignee_id:t.id,status:i||void 0,limit:1e3};let r;if(s?r=await g.getIssues({...a,project_id:s}):r=await g.getTeamIssues(e.id,a),n!==$d)return;Ut=mh(r).flatMap(l=>l.issues),C()==="my-issues"&&Pt(Ut),oi()}catch(a){if(n!==$d)return;const r=document.getElementById("my-issues-list");r&&(r.innerHTML=Y({icon:W.dashboard,heading:"Failed to load issues",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-my-issues"},variant:"error"})),I("load issues",a)}}async function Ui({showLoading:e=!0}={}){const t=A();if(!t)return;const n=document.getElementById("dashboard-activity-list");e&&n&&(n.innerHTML=`
            <div class="activity-item">
                <div class="activity-icon">⏳</div>
                <div class="activity-content">
                    <span class="activity-text">Loading activity...</span>
                </div>
            </div>
        `);try{const i=Q();yd=await g.getTeamActivities(t.id,0,10,{projectId:i}),DE()}catch{n&&(n.innerHTML=Y({icon:W.activity,heading:"Failed to load activity",description:"Check your connection and try again",variant:"error"}))}}function DE(){const e=document.getElementById("dashboard-activity-list");if(e){if(!yd.length){e.innerHTML=Y({icon:W.activity,heading:"No recent activity",description:"Create or update issues to see activity here"});return}e.innerHTML=yd.map(t=>{let n="";if(t.issue_identifier)n=` on <a href="#" class="activity-issue-link" data-action="navigate-to-issue-by-identifier" data-identifier="${m(t.issue_identifier)}"><strong>${u(t.issue_identifier)}</strong></a>`;else if(t.document_id&&t.document_title){const s=t.document_icon||"📄";n=` <a href="#" class="activity-doc-link" data-action="view-document" data-document-id="${m(t.document_id)}"><strong>${s} ${u(t.document_title)}</strong></a>`}else t.document_title&&(n=` <strong>${t.document_icon||"📄"} ${u(t.document_title)}</strong>`);const i=Ur(t);return`
        <div class="activity-item">
            <div class="activity-icon" aria-hidden="true">${Rg(t.activity_type)}</div>
            <div class="activity-content">
                <span class="activity-text">${Gr(t)}${n}</span>
                <span class="activity-actor">by ${u(i)}</span>
                <time class="activity-time" datetime="${m(t.created_at||"")}">${Be(t.created_at)}</time>
            </div>
        </div>
    `}).join("")}}function ME(){const e=document.getElementById("my-issues-list");e&&(e.innerHTML=Array(5).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge"></div>
                </div>
            </div>
        </div>
    `).join(""))}function fh(){Fi()}function oi(){var a,r;const e=document.getElementById("my-issues-list");if(!e)return;e.classList.add("issue-list-linear");const t=mh(Ut);Ut=t.flatMap(l=>l.issues),C()==="my-issues"&&Pt(Ut),br=-1;const n=document.getElementById("my-issues-count");if(n&&(n.textContent=Ut.length?String(Ut.length):""),Ut.length===0){e.innerHTML=Y({icon:W.dashboard,heading:"No issues assigned to you",description:"Issues assigned to you will appear here"});return}const i=document.activeElement,s=e.contains(i)?(a=i.closest(".issue-row"))==null?void 0:a.dataset.issueId:null,o=s?(r=i.dataset)==null?void 0:r.dropdownType:null;if(e.innerHTML=t.map(l=>{const c=AE.has(l.status)&&!uh.has(l.status)&&l.issues.length>dh,d=c?l.issues.slice(0,dh):l.issues;return`
        <div class="dash-group" role="group" aria-labelledby="dash-group-${l.status}">
            <h4 class="dash-group-header" id="dash-group-${l.status}">
                <span class="dash-group-dot status-${l.status}" aria-hidden="true"></span>
                ${u(l.label)} <span class="dash-group-count">${l.issues.length}</span>
            </h4>
            ${d.map(p=>di(p)).join("")}
            ${c?`<button type="button" class="dash-group-more" data-action="dash-show-all" data-status="${l.status}">Show all ${l.issues.length}</button>`:""}
        </div>`}).join(""),s){const l=[...e.querySelectorAll(".issue-row")].find(d=>d.dataset.issueId===s),c=l&&(o?l.querySelector(`[data-dropdown-type="${o}"]`):l.querySelector(".issue-title"));c==null||c.focus({preventScroll:!0})}if(wd){const l=[...e.querySelectorAll(".issue-row")],c=l.findIndex(d=>d.dataset.issueId===wd);c!==-1&&(l[c].classList.add("keyboard-selected"),br=c)}}let kd=0,yr=[],hh=null;async function wo(){var a;const e=document.getElementById("dashboard-sprint-status");if(!e)return;const t=++kd,n=Q(),i=`${((a=A())==null?void 0:a.id)??""}:${n??""}`;i!==hh&&(hh=i,$o=!1),yr=[];const s=re(),o=n?s.filter(r=>r.id===n):s;if(!o.length){e.innerHTML="";return}try{const r=o.map(async c=>{try{const d=await g.getCurrentSprint(c.id);if(!d)return null;let p={},f=!1;if(!n)return{project:c,sprint:d,statusCounts:p};try{const h=await g.getIssues({sprint_id:d.id,project_id:c.id,limit:500});for(const v of h)p[v.status]=(p[v.status]||0)+1}catch(h){console.error(`Failed to load issue counts for sprint ${d.id}:`,h),f=!0}return{project:c,sprint:d,statusCounts:p,countsFailed:f}}catch(d){return console.error(`Failed to load current sprint for project ${c.id}:`,d),null}}),l=(await Promise.all(r)).filter(Boolean);if(t!==kd)return;yr=l,$h(l,{single:!!n})}catch(r){if(t!==kd)return;console.error("Failed to load sprint status:",r),e.innerHTML=Y({icon:W.dashboard,heading:"Couldn't load sprint status",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-sprint-status"},variant:"error"})}}const gh=5;let $o=!1;const vh=["done","in_review","in_progress","todo","backlog"];function wr(e){const t=e.points_spent||0,n=e.budget!==null&&e.budget!==void 0,i=n?e.budget:null,s=n&&t>i,o=n?i>0?Math.min(100,Math.round(t/i*100)):t>0?100:0:null,a=e.limbo?"limbo":s?"arrears":n&&o>=80?"near":"";return{spent:t,budget:i,hasBudget:n,overBudget:s,pct:o,state:a}}function RE(e){const t=({sprint:n})=>{const i=wr(n);return n.limbo?[0,0]:i.overBudget?[1,-(i.spent-i.budget)]:i.hasBudget?[2,-i.pct]:[3,-i.spent]};return e.map((n,i)=>({d:n,r:t(n),i})).sort((n,i)=>n.r[0]-i.r[0]||n.r[1]-i.r[1]||n.i-i.i).map(n=>n.d)}function jE(e){if(!e.activated_at)return null;const t=Date.now()-new Date(e.activated_at);return Number.isFinite(t)?Math.max(0,Math.floor(t/864e5))+1:null}function PE(e){return e.hasBudget?e.overBudget?`<strong>${e.spent-e.budget}</strong> pts over budget <span class="sprint-focus-muted">· ${e.spent}/${e.budget}</span>`:`<strong>${e.budget-e.spent}</strong> pts left <span class="sprint-focus-muted">· ${e.spent}/${e.budget}</span>`:`<strong>${e.spent}</strong> pts spent <span class="sprint-focus-muted">· no budget</span>`}function qE(e,t){return e.limbo?'<span class="badge badge-warning" title="Closed, waiting on sprint rituals">Limbo</span>':t.overBudget?'<span class="badge badge-danger" title="Over budget: close the sprint to keep working">Arrears</span>':""}const NE={near:"is-near",arrears:"is-over",limbo:"is-limbo"};function bh(e){return NE[e.state]||""}function yh(e){return`<span class="meter ${bh(e)}" aria-hidden="true"><span class="meter-fill" style="width: ${e.pct}%"></span></span>`}function OE(e,t){return e.limbo?"in limbo":t.overBudget?"in arrears":t.state==="near"?"nearly spent":""}function wh(e){return`data-action="view-sprint" data-sprint-id="${m(e.id)}" data-sprint-url="/sprint/${m(e.id)}"`}function HE({sprint:e,statusCounts:t,countsFailed:n}){const i=wr(e),s=t||{},o=Object.values(s).reduce((d,p)=>d+p,0),a=jE(e),r=n?"Issue counts unavailable":o?`${o} issue${o===1?"":"s"}`:"No issues planned",l=[a?`Day ${a}`:"",r].filter(Boolean).join(" · ");let c="";return e.limbo?c="Closed and waiting on sprint rituals before the next sprint starts.":i.overBudget&&(c="Over budget. Close the sprint to keep moving tickets."),`
        <button type="button" class="sprint-focus ${i.state}" ${wh(e)}>
            <span class="sprint-focus-top">
                <span class="sprint-focus-name">${u(e.name)}</span>
                ${qE(e,i)}
                <span class="sprint-focus-meta">${u(l)}</span>
            </span>
            <span class="sprint-focus-headline">${PE(i)}</span>
            ${i.hasBudget?yh(i):""}
            ${o?`
                <span class="sprint-issue-breakdown">
                    <span class="sprint-stacked-bar" aria-hidden="true">
                        ${vh.filter(d=>s[d]).map(d=>`<span class="sprint-stacked-segment status-${d}" style="width: ${s[d]/o*100}%"></span>`).join("")}
                    </span>
                    <span class="sprint-status-counts">
                        ${vh.filter(d=>s[d]).map(d=>`<span class="sprint-count-label status-${d}">${s[d]} ${Ne(d)}</span>`).join("")}
                    </span>
                </span>
            `:""}
            ${c?`<span class="sprint-focus-note ${i.state}">${c}</span>`:""}
        </button>
    `}function FE({project:e,sprint:t}){const n=wr(t),i=n.hasBudget?`${n.spent}/${n.budget}`:`${n.spent}`,s=OE(t,n),o=`${e.name}: ${t.name}, ${n.hasBudget?`${n.spent} of ${n.budget} pts`:`${n.spent} pts, no budget`}${s?`, ${s}`:""}`;return`
        <li>
            <button type="button" class="sprint-row ${n.state}" ${wh(t)} title="${m(o)}">
                <span class="state-dot ${bh(n)}" aria-hidden="true"></span>
                <span class="sprint-row-project">${u(e.name)}</span>
                <span class="sprint-row-sprint">${u(t.name)}</span>
                ${n.hasBudget?yh(n):'<span class="sprint-row-nometer" aria-hidden="true"></span>'}
                <span class="meter-label">${i}<span class="sprint-row-unit"> pts</span>${n.hasBudget?"":'<span class="sr-only">, no budget</span>'}</span>
                ${s?`<span class="sr-only">, ${s}</span>`:""}
            </button>
        </li>
    `}function $h(e,{single:t=e.length===1&&!!Q()}={}){const n=document.getElementById("dashboard-sprint-status");if(!n)return;if(!e.length){n.innerHTML="";return}if(t){n.innerHTML=`
            <div class="section-header">
                <h3>Current sprint</h3>
            </div>
            ${HE(e[0])}
        `;return}const i=RE(e),s=i.filter(({sprint:d})=>d.limbo).length,o=i.filter(({sprint:d})=>!d.limbo&&wr(d).overBudget).length,a=[o?`${o} in arrears`:"",s?`${s} in limbo`:""].filter(Boolean).join(" · "),r=i.length>gh,l=$o?i:i.slice(0,gh),c=i.length-l.length;n.innerHTML=`
        <div class="section-header">
            <h3>Active sprints</h3>
            <span class="section-count">${i.length}</span>
            ${a?`<span class="sprint-attention">${a}</span>`:""}
        </div>
        <ul class="sprint-rows" id="dashboard-sprint-rows">
            ${l.map(FE).join("")}
        </ul>
        ${r?`<button type="button" class="dash-group-more sprint-rows-more" data-action="dash-sprints-toggle" aria-expanded="${$o}" aria-controls="dashboard-sprint-rows">${c>0?`Show all ${i.length}`:"Show fewer"}</button>`:""}
    `}ae({"filter-my-issues":()=>fh(),"navigate-to-issue-by-identifier":(e,t)=>{e.preventDefault(),Wa(t.identifier)},"retry-load-my-issues":()=>Fi(),"dash-show-all":(e,t)=>{uh.add(t.status),oi()},"retry-load-sprint-status":()=>wo(),"dash-sprints-toggle":()=>{var e;yr.length&&($o=!$o,$h(yr,{single:!1}),(e=document.querySelector('#dashboard-sprint-status [data-action="dash-sprints-toggle"]'))==null||e.focus())}});const kh=[{id:"none",label:"No template",title:"",description:""},{id:"bug",label:"Bug report",title:"Bug: ",description:`## Summary

## Steps to Reproduce
1.
2.
3.

## Expected Behavior

## Actual Behavior

## Environment
-

## Notes
`},{id:"feature",label:"Feature request",title:"Feature: ",description:`## Problem

## Proposed Solution

## Alternatives Considered

## Acceptance Criteria
-
`},{id:"task",label:"Task",title:"Task: ",description:`## Goal

## Plan
-

## Notes
`}];function ko(e=null){const t=e||Q()||"";Ph([]);const n=re().map(a=>`
        <option value="${m(a.id)}" data-hint="${m(a.key||"")}" ${a.id===t?"selected":""}>${u(a.name)}</option>
    `).join("");document.getElementById("modal-title").textContent="",document.getElementById("modal-content").innerHTML=`
        <div class="create-issue-modal">
            <div class="create-issue-header">
                <select id="create-issue-project" class="project-select" data-picker aria-label="Project" data-action="update-create-project">
                    <option value="">Select project</option>
                    ${n}
                </select>
                <span class="create-issue-breadcrumb">› New issue</span>
            </div>
            <div class="create-issue-body">
                <input type="text" id="create-issue-title" class="create-issue-title-input" placeholder="Issue title" autofocus>
                <textarea id="create-issue-description" class="create-issue-description-input" placeholder="Add description..." rows="4"></textarea>
            </div>
            <!-- Status, priority, type, labels, assignee, estimate and sprint
                 are what most issues are created with, so they show as chips
                 up front; only template and due date stay behind the
                 disclosure (CHT-1770). -->
            <div class="create-issue-toolbar">
                <div class="toolbar-buttons">
                    <button type="button" class="toolbar-btn" data-action="toggle-create-dropdown" data-dropdown-type="status">
                        ${pt("backlog")}
                        <span id="create-issue-status-label">Backlog</span>
                    </button>
                    <button type="button" class="toolbar-btn" data-action="toggle-create-dropdown" data-dropdown-type="priority">
                        ${wt("no_priority")}
                        <span id="create-issue-priority-label">Priority</span>
                    </button>
                    <button type="button" class="toolbar-btn" id="create-issue-type-btn" data-action="toggle-create-dropdown" data-dropdown-type="type">
                        <span class="issue-type-badge type-task">Task</span>
                        <span id="create-issue-type-label">Task</span>
                    </button>
                    <button type="button" class="toolbar-btn" id="create-issue-labels-btn" data-action="toggle-create-dropdown" data-dropdown-type="labels">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12.99V3h9.99l7.6 7.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>
                        <span id="create-issue-labels-label">Labels</span>
                    </button>
                    <button type="button" class="toolbar-btn" data-action="toggle-create-dropdown" data-dropdown-type="assignee">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>
                        <span id="create-issue-assignee-label">Assignee</span>
                    </button>
                    <button type="button" class="toolbar-btn" data-action="toggle-create-dropdown" data-dropdown-type="estimate">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                        <span id="create-issue-estimate-label">Estimate</span>
                    </button>
                    <button type="button" class="toolbar-btn" data-action="toggle-create-dropdown" data-dropdown-type="sprint">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                        <span id="create-issue-sprint-label">Sprint</span>
                    </button>
                </div>
            </div>
            <div class="create-issue-more">
                <button type="button" class="more-options-toggle" id="more-options-toggle" data-action="toggle-create-options" aria-expanded="false" aria-controls="create-issue-options-panel">
                    <svg class="chevron-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
                    Template and due date
                </button>
                <div class="create-issue-options collapsed" id="create-issue-options-panel" inert>
                    <div class="create-issue-options-content">
                        <div class="create-issue-template">
                            <label for="create-issue-template">Template</label>
                            <select id="create-issue-template" data-action="apply-template">
                                ${kh.map(a=>`<option value="${a.id}">${a.label}</option>`).join("")}
                            </select>
                        </div>
                        <div class="create-issue-meta">
                            <label for="create-issue-due-date">Due date</label>
                            <input type="date" id="create-issue-due-date" class="create-issue-date-input">
                        </div>
                    </div>
                </div>
            </div>
            <div class="create-issue-footer">
                <button type="button" id="btn-create-and-new" class="btn btn-secondary" data-action="create-issue-and-new">Create & New</button>
                <button type="button" id="btn-create-issue" class="btn btn-primary" data-action="create-issue-submit">Create issue</button>
            </div>
            <input type="hidden" id="create-issue-status" value="backlog">
            <input type="hidden" id="create-issue-priority" value="no_priority">
            <input type="hidden" id="create-issue-type" value="task">
            <input type="hidden" id="create-issue-assignee" value="">
            <input type="hidden" id="create-issue-estimate" value="">
            <input type="hidden" id="create-issue-sprint" value="">
        </div>
    `,Cm(document.getElementById("create-issue-project")),z(),xr(),bc("the title and description");const i=document.getElementById("create-issue-title"),s=document.getElementById("create-issue-description"),o=Zw();o.title&&(i.value=o.title),o.description&&(s.value=o.description),i.addEventListener("input",()=>{$m(i.value,s.value)}),s.addEventListener("input",()=>{$m(i.value,s.value)}),i.focus()}function UE(){const e=document.getElementById("create-issue-options-panel"),t=document.getElementById("more-options-toggle");if(e&&t){const n=e.classList.toggle("collapsed");t.classList.toggle("expanded"),e.toggleAttribute("inert",n),t.setAttribute("aria-expanded",String(!n))}}function GE(e){const t=kh.find(s=>s.id===e);if(!t)return;const n=document.getElementById("create-issue-title"),i=document.getElementById("create-issue-description");n&&t.title!==void 0&&(n.value=t.title),i&&t.description!==void 0&&(i.value=t.description)}function _h(e,t){const n=re().find(i=>i.id===t);Ph([]),document.getElementById("modal-title").textContent="",document.getElementById("modal-content").innerHTML=`
        <div class="create-issue-modal">
            <div class="create-issue-header">
                <span class="project-name">${n?u(n.name):"Project"}</span>
                <span class="create-issue-breadcrumb">› New sub-issue</span>
            </div>
            <div class="create-issue-body">
                <input type="text" id="create-issue-title" class="create-issue-title-input" placeholder="Sub-issue title" autofocus>
                <textarea id="create-issue-description" class="create-issue-description-input" placeholder="Add description..." rows="4"></textarea>
            </div>
            <!-- Every field here is a chip up front (CHT-1770) -->
            <div class="create-issue-toolbar">
                <div class="toolbar-buttons">
                    <button type="button" class="toolbar-btn" data-action="toggle-create-dropdown" data-dropdown-type="status">
                        ${pt("backlog")}
                        <span id="create-issue-status-label">Backlog</span>
                    </button>
                    <button type="button" class="toolbar-btn" data-action="toggle-create-dropdown" data-dropdown-type="priority">
                        ${wt("no_priority")}
                        <span id="create-issue-priority-label">Priority</span>
                    </button>
                    <button type="button" class="toolbar-btn" id="create-issue-type-btn" data-action="toggle-create-dropdown" data-dropdown-type="type">
                        <span class="issue-type-badge type-task">Task</span>
                        <span id="create-issue-type-label">Task</span>
                    </button>
                    <button type="button" class="toolbar-btn" id="create-issue-labels-btn" data-action="toggle-create-dropdown" data-dropdown-type="labels">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12.99V3h9.99l7.6 7.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>
                        <span id="create-issue-labels-label">Labels</span>
                    </button>
                    <button type="button" class="toolbar-btn" data-action="toggle-create-dropdown" data-dropdown-type="assignee">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>
                        <span id="create-issue-assignee-label">Assignee</span>
                    </button>
                    <button type="button" class="toolbar-btn" data-action="toggle-create-dropdown" data-dropdown-type="estimate">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                        <span id="create-issue-estimate-label">Estimate</span>
                    </button>
                </div>
            </div>
            <div class="create-issue-footer">
                <button type="button" class="btn btn-primary" data-action="create-sub-issue-submit" data-parent-id="${m(e)}" data-project-id="${m(t)}">Create sub-issue</button>
            </div>
            <input type="hidden" id="create-issue-status" value="backlog">
            <input type="hidden" id="create-issue-priority" value="no_priority">
            <input type="hidden" id="create-issue-type" value="task">
            <input type="hidden" id="create-issue-assignee" value="">
            <input type="hidden" id="create-issue-estimate" value="">
        </div>
    `,z(),xr(),document.getElementById("create-issue-title").focus()}async function zE(e,t){const n=document.getElementById("create-issue-title").value.trim(),i=document.getElementById("create-issue-description").value.trim(),s=document.getElementById("create-issue-status").value,o=document.getElementById("create-issue-priority").value,a=document.getElementById("create-issue-type").value||"task",r=document.getElementById("create-issue-assignee").value||null,l=document.getElementById("create-issue-estimate").value,c=l?parseInt(l):null;if(!n){_("Please enter a title","error");return}try{const d=await g.createIssue(t,{title:n,description:i||null,status:s,priority:o,issue_type:a,assignee_id:r,estimate:c,label_ids:jh(),parent_id:e});F(),_(`Created sub-issue ${d.identifier}`,"success"),ge(e)}catch(d){I("create sub-issue",d)}}async function VE(e,t,n){var a,r;on();const s=(n||t.currentTarget).getBoundingClientRect(),o=document.createElement("div");if(o.className="inline-dropdown dropdown-positioning",o.style.top=`${s.top-8}px`,o.style.left=`${s.left}px`,o.style.transform="translateY(-100%)",o.style.animation="none",e==="status"){const l=document.getElementById("create-issue-status").value;o.innerHTML=`
            <div class="dropdown-header">Status</div>
            ${Um.map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="status" data-value="${c}" data-label="${m(Ne(c))}">
                    ${pt(c)}
                    <span>${Ne(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="priority"){const l=document.getElementById("create-issue-priority").value;o.innerHTML=`
            <div class="dropdown-header">Priority</div>
            ${Ec.map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="priority" data-value="${c}" data-label="${m(Oe(c))}">
                    ${wt(c)}
                    <span>${Oe(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="type"){const l=document.getElementById("create-issue-type").value;o.innerHTML=`
            <div class="dropdown-header">Type</div>
            ${["task","bug","feature","chore","docs","tech_debt","refactor","epic"].map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="type" data-value="${c}" data-label="${m(We(c))}">
                    <span class="issue-type-badge type-${c}">${We(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="labels")if(!A())o.innerHTML='<div class="dropdown-header">Select a team first</div>';else{let l=$c(),c=!1;if(l.length===0)try{l=await g.getLabels(A().id),Qs(l)}catch(d){console.error("Failed to load labels:",d),c=!0}Id(o,{failed:c}),document.body.appendChild(o),requestAnimationFrame(()=>{requestAnimationFrame(()=>{o.classList.remove("dropdown-positioning")})}),Ws(o,{multiSelect:!0});return}else if(e==="assignee"){const l=document.getElementById("create-issue-assignee").value,c=ro({keepId:l});o.innerHTML=`
            <div class="dropdown-header">Assignee</div>
            <button class="dropdown-option ${l?"":"selected"}" data-action="set-create-field" data-field="assignee" data-value="" data-label="Assignee">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>
                <span>Unassigned</span>
            </button>
            ${c.length===0?`
                <div class="dropdown-empty">No team members or agents found</div>
            `:c.map(({assignee:d,indent:p})=>{const f=St(d)||"User";return`
                <button class="dropdown-option ${d.id===l?"selected":""}" data-action="set-create-field" data-field="assignee" data-value="${m(d.id)}" data-label="${m(f)}">
                    ${ht(d,"avatar-small")}
                    <span>${Ya(d,p)}</span>
                </button>
            `}).join("")}
        `}else if(e==="estimate"){const l=document.getElementById("create-issue-estimate").value,c=(a=document.getElementById("create-issue-project"))==null?void 0:a.value,d=Ci(c);o.innerHTML=`
            <div class="dropdown-header">Estimate</div>
            ${d.map(p=>{const f=p.value===null?"":String(p.value);return`
                <button class="dropdown-option ${f===l?"selected":""}${p.value===0?" dropdown-option-zero-estimate":""}" data-action="set-create-field" data-field="estimate" data-value="${m(f)}" data-label="${m(p.value!==null?p.label:"Estimate")}"${p.value===0?` title="${m(Sc)}"`:""}>
                    <span>${u(p.label)}</span>
                </button>
            `}).join("")}
        `}else if(e==="sprint"){const l=document.getElementById("create-issue-sprint").value,c=(r=document.getElementById("create-issue-project"))==null?void 0:r.value;if(!c)o.innerHTML='<div class="dropdown-header">Select a project first</div>';else try{const p=(await g.getSprints(c)).filter(f=>f.status!=="completed");o.innerHTML=`
                    <div class="dropdown-header">Sprint</div>
                    <button class="dropdown-option ${l?"":"selected"}" data-action="set-create-field" data-field="sprint" data-value="" data-label="Sprint">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                        <span>No Sprint</span>
                    </button>
                    ${p.map(f=>`
                        <button class="dropdown-option ${f.id===l?"selected":""}" data-action="set-create-field" data-field="sprint" data-value="${m(f.id)}" data-label="${m(f.name)}">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                            <span>${u(f.name)}${f.status==="active"?" (Active)":""}</span>
                        </button>
                    `).join("")}
                `}catch{o.innerHTML='<div class="dropdown-header">Failed to load sprints</div>'}}document.body.appendChild(o),requestAnimationFrame(()=>{requestAnimationFrame(()=>{o.classList.remove("dropdown-positioning")})}),Ws(o)}function KE(){const e=document.getElementById("create-issue-sprint"),t=document.getElementById("create-issue-sprint-label");e&&(e.value=""),t&&(t.textContent="Sprint")}function WE(e,t,n){document.getElementById(`create-issue-${e}`).value=t,document.getElementById(`create-issue-${e}-label`).textContent=n,yc();const i=u(n),s=document.querySelector(`.create-issue-modal .toolbar-btn[data-action="toggle-create-dropdown"][data-dropdown-type="${e}"]`);if(e==="status")s&&(s.innerHTML=`${pt(t)}<span id="create-issue-status-label">${i}</span>`);else if(e==="priority")s&&(s.innerHTML=`${wt(t)}<span id="create-issue-priority-label">${i}</span>`);else if(e==="type"){const o=document.getElementById("create-issue-type-btn");o&&(o.innerHTML=`<span class="issue-type-badge type-${t}">${We(t)}</span><span id="create-issue-type-label">${i}</span>`)}on(),s==null||s.focus()}async function Eh({keepOpen:e=!1}={}){var w,y;const t=document.getElementById("create-issue-project").value,n=document.getElementById("create-issue-title").value.trim(),i=document.getElementById("create-issue-description").value.trim(),s=document.getElementById("create-issue-status").value,o=document.getElementById("create-issue-priority").value,a=document.getElementById("create-issue-type").value||"task",r=document.getElementById("create-issue-assignee").value||null,l=document.getElementById("create-issue-estimate").value,c=l?parseInt(l):null,d=((w=document.getElementById("create-issue-sprint"))==null?void 0:w.value)||null,p=(y=document.getElementById("create-issue-due-date"))==null?void 0:y.value,f=p?new Date(`${p}T00:00:00Z`).toISOString():null;if(!t){_("Please select a project","error");return}if(!n){_("Please enter a title","error");return}const h=document.getElementById("btn-create-issue"),v=document.getElementById("btn-create-and-new");h&&(h.disabled=!0),v&&(v.disabled=!0);try{const k=await g.createIssue(t,{title:n,description:i||null,status:s,priority:o,issue_type:a,assignee_id:r,estimate:c,sprint_id:d,label_ids:jh(),due_date:f});_(`Created ${k.identifier}`,"success"),Xw(),C()==="issues"?zt():C()==="my-issues"&&Fi(),e?(document.getElementById("create-issue-title").value="",document.getElementById("create-issue-description").value="",E$(),document.getElementById("create-issue-title").focus()):(F(),ge(k.id))}catch(k){I("create issue",k)}finally{h&&(h.disabled=!1),v&&(v.disabled=!1)}}async function YE(){await Eh({keepOpen:!1})}async function QE(){await Eh({keepOpen:!0})}ae({"toggle-create-dropdown":(e,t,n)=>{VE(t.dropdownType,e,n)},"set-create-field":(e,t)=>{WE(t.field,t.value,t.label)},"create-issue-submit":()=>{YE()},"create-issue-and-new":()=>{QE()},"update-create-project":()=>{KE()},"apply-template":e=>{GE(e.target.value)},"toggle-create-options":()=>{UE()},"create-sub-issue-submit":(e,t)=>{zE(t.parentId,t.projectId)}});function _o(e){if(!e||typeof e!="object")return!1;let t=!1;e.open_children&&e.open_children.message&&(_(e.open_children.message,"warning"),t=!0);const n=e.parent_prompt;return n&&n.id&&(ZE(n,e.project_id),t=!0),t}function ZE(e,t){const n=document.getElementById("modal-title"),i=document.getElementById("modal-content");!n||!i||(n.textContent=`Close ${e.identifier}?`,i.innerHTML=`
        <div class="parent-prompt">
            <p>${u(e.message)}</p>
            <div class="modal-actions">
                <button type="button" class="btn btn-secondary" data-action="parent-prompt-dismiss">Not now</button>
                <button type="button" class="btn btn-secondary" data-action="parent-prompt-add"
                    data-parent-id="${m(e.id)}" data-project-id="${m(t||"")}">Add more</button>
                <button type="button" class="btn btn-primary" data-action="parent-prompt-close"
                    data-parent-id="${m(e.id)}" data-identifier="${m(e.identifier)}">Close ${u(e.identifier)}</button>
            </div>
        </div>
    `,z())}async function XE(e,t){try{const n=await g.updateIssue(e,{status:"done"});F(),_(`${t} closed`,"success"),_o(n)}catch(n){I(`close ${t}`,n)}}ae({"parent-prompt-dismiss":()=>F(),"parent-prompt-close":(e,t)=>XE(t.parentId,t.identifier),"parent-prompt-add":(e,t)=>{F(),_h(t.parentId,t.projectId)}});function In(){const e=document.getElementById("status-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function ai(){const e=document.getElementById("priority-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function ri(){const e=document.getElementById("label-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function li(){const e=document.getElementById("exclude-label-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function $r(){const e=document.getElementById("group-by-select");return e?e.value:""}const xh=[{key:"status",label:"Status"},{key:"priority",label:"Priority"},{key:"type",label:"Type"},{key:"assignee",label:"Assignee"},{key:"sprint",label:"Sprint"},{key:"labels",label:"Labels"},{key:"exclude_labels",label:"Exclude Labels"}],_d=["done","canceled"],JE=Js,ex="all";function Ih(e,t){return e.length===t.length&&t.every(n=>e.includes(n))}function Gi(e=In()){return e.length===0?"all":Ih(e,Js)?"open":Ih(e,_d)?"closed":null}function Sh(e){var t,n,i;switch(e){case"status":{const s=Gi();return s==="all"?0:s?1:In().length}case"priority":return ai().length;case"type":return(t=document.getElementById("issue-type-filter"))!=null&&t.value?1:0;case"assignee":return(n=document.getElementById("assignee-filter"))!=null&&n.value?1:0;case"sprint":return(i=document.getElementById("sprint-filter"))!=null&&i.value?1:0;case"labels":return ri().length;case"exclude_labels":return li().length;default:return 0}}function Ed(){let e=0;return xh.forEach(t=>{e+=Sh(t.key)}),e}function Th(){var v,w,y,k,$,E;const e=new URLSearchParams,t=In(),n=ai(),i=ri(),s=li(),o=(v=document.getElementById("assignee-filter"))==null?void 0:v.value,a=Q()||"",r=(w=document.getElementById("sprint-filter"))==null?void 0:w.value,l=(y=document.getElementById("issue-type-filter"))==null?void 0:y.value,c=(k=document.getElementById("group-by-select"))==null?void 0:k.value,d=($=document.getElementById("sort-by-select"))==null?void 0:$.value,p=Gi(t);p==="all"?e.append("status",ex):p!=="open"&&t.forEach(L=>e.append("status",L)),n.forEach(L=>e.append("priority",L)),i.forEach(L=>e.append("label",L)),s.forEach(L=>e.append("exclude_label",L)),o&&e.set("assignee",o),a&&e.set("project",Ai(a)),r&&e.set("sprint",r),l&&e.set("issue_type",l),c&&e.set("groupBy",c),d&&d!=="created-desc"&&e.set("sort",d);const f=e.toString(),h=f?`/issues?${f}`:"/issues";history.replaceState({view:"issues"},"",h),Yw((E=A())==null?void 0:E.id,f)}function tx(e){var y;let t=new URLSearchParams(window.location.search);if(!["status","priority","label","exclude_label","assignee","sprint","issue_type","groupBy","sort","project"].some(k=>t.has(k))){const k=Ww((y=A())==null?void 0:y.id);if(k){t=new URLSearchParams(k);const $=`/issues?${t.toString()}`;history.replaceState({view:"issues"},"",$)}}const s=t.getAll("status"),o=document.getElementById("status-filter-dropdown");if(o&&(s.length>0||!o.dataset.statusApplied)){const k=s.length>0?s:JE;o.querySelectorAll('input[type="checkbox"]').forEach(E=>{E.checked=k.includes(E.value)}),o.dataset.statusApplied="true",Lh()}const a=t.getAll("priority");if(a.length>0){const k=document.getElementById("priority-filter-dropdown");k&&(k.querySelectorAll('input[type="checkbox"]').forEach(E=>{E.checked=a.includes(E.value)}),Ah())}const r=t.get("assignee");r&&Lk(r);const l=to(t.get("project")),c=re();l&&(c.length?c.some(k=>k.id===l):V$(l))&&(e(!0),It(l),e(!1));const d=t.get("sprint");if(d){const k=document.getElementById("sprint-filter");k&&(k.value=d)}const p=t.get("issue_type");if(p){const k=document.getElementById("issue-type-filter");k&&(k.value=p)}const f=t.getAll("label");if(f.length>0){const k=document.getElementById("label-filter-dropdown");k&&(k.querySelectorAll('input[type="checkbox"]').forEach(E=>{E.checked=f.includes(E.value)}),kr())}const h=t.getAll("exclude_label");if(h.length>0){const k=document.getElementById("exclude-label-filter-dropdown");k&&(k.querySelectorAll('input[type="checkbox"]').forEach(E=>{E.checked=h.includes(E.value)}),_r())}const v=t.get("groupBy");if(v){const k=document.getElementById("group-by-select");k&&(k.value=v)}const w=t.get("sort");if(w){const k=document.getElementById("sort-by-select");k&&(k.value=w)}}function Lh(){const e=In(),t=document.getElementById("status-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(!n)return;const i=Gi(e);i==="all"?n.textContent="All Statuses":i==="open"||i==="closed"?n.textContent=i==="open"?"Open":"Closed":e.length===1?n.textContent=Ne(e[0]):n.innerHTML=`${e.length} statuses<span class="multi-select-badge">${e.length}</span>`}function Ah(){const e=ai(),t=document.getElementById("priority-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");n&&(e.length===0?n.textContent="All Priorities":e.length===1?n.textContent=Oe(e[0]):n.innerHTML=`${e.length} priorities<span class="multi-select-badge">${e.length}</span>`)}function kr(){var i,s;const e=ri(),t=document.getElementById("label-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(n)if(e.length===0)n.textContent="All Labels";else if(e.length===1){const o=t.querySelector(`input[value="${e[0]}"]`),a=((s=(i=o==null?void 0:o.closest("label"))==null?void 0:i.querySelector(".label-name"))==null?void 0:s.textContent)||"1 Label";n.textContent=a}else n.textContent=`${e.length} Labels`}function _r(){var i,s;const e=li(),t=document.getElementById("exclude-label-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(n)if(e.length===0)n.textContent="Exclude Labels";else if(e.length===1){const o=t.querySelector(`input[value="${e[0]}"]`),a=((s=(i=o==null?void 0:o.closest("label"))==null?void 0:i.querySelector(".label-name"))==null?void 0:s.textContent)||"1 Label";n.textContent=`Excl: ${a}`}else n.textContent=`Excl: ${e.length} Labels`}async function Ch(){if(!A())return;let e;try{e=await g.getLabels(A().id)}catch(t){console.error("Failed to load labels for filter:",t);return}Bh("label-filter-dropdown",e,"update-label-filter","clear-label-filter"),Bh("exclude-label-filter-dropdown",e,"update-exclude-label-filter","clear-exclude-label-filter")}function Bh(e,t,n,i){const s=document.getElementById(e);if(!s)return;const o=s.querySelector(".multi-select-options");o.innerHTML="",t.length===0?o.innerHTML='<div class="multi-select-empty">No labels available</div>':t.forEach(r=>{const l=document.createElement("label");l.className="multi-select-option",l.innerHTML=`
                <input type="checkbox" value="${r.id}" data-action="${n}">
                <span class="label-badge" style="background: ${oe(r.color)}; color: white; padding: 2px 6px; border-radius: 4px; font-size: 12px;">
                    <span class="label-name">${u(r.name)}</span>
                </span>
            `,o.appendChild(l)});const a=document.createElement("div");a.className="multi-select-actions",a.innerHTML=`<button type="button" class="btn btn-small" data-action="${i}">Clear</button>`,o.appendChild(a)}const Dh=_c,nx=["task","bug","feature","chore","docs","tech_debt","refactor","epic"];let Gt=[],Mh=Promise.resolve();const ix={status:"status",priority:"priority",type:"issue_type",assignee:"assignee_id",sprint:"sprint_id"};let zi=null;function sx(e){zi=e}function un(e){return zi==null?void 0:zi.get(e)}function Er(e){const t=document.querySelectorAll(`.issue-row[data-issue-id="${e}"]`);for(const n of t)if(!n.closest(".view.hidden"))return n;return t[0]||null}const ox={status:"status",priority:"priority",assignee_id:"assignee",estimate:"estimate",sprint_id:"sprint"};function Rh(e,t){const n={ArrowDown:1,ArrowUp:-1,Home:"first",End:"last"}[e.key];if(n===void 0)return!1;const i=Array.from(t.querySelectorAll(".dropdown-option[data-action]"));if(i.length===0)return!1;e.preventDefault();const s=i.indexOf(document.activeElement);let o;return n==="first"?o=i[0]:n==="last"?o=i[i.length-1]:n===1?o=i[s<0?0:Math.min(i.length-1,s+1)]:o=i[s<0?i.length-1:Math.max(0,s-1)],o&&o.focus(),!0}function ci(){return!!document.querySelector(".inline-dropdown")}function jh(){return Gt}function Ph(e){Gt=e}async function xd(e,t,n,i){var p,f,h,v;e.preventDefault(),on();const o=(i||e.currentTarget).getBoundingClientRect(),a=document.createElement("div");if(a.className="inline-dropdown",t==="status")a.innerHTML=`
            <div class="dropdown-header">Change status...</div>
            ${Dh.map((w,y)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="status" data-value="${w}">
                    ${pt(w)}
                    <span>${Ne(w)}</span>
                    <span class="dropdown-shortcut">${y+1}</span>
                </button>
            `).join("")}
        `;else if(t==="priority")a.innerHTML=`
            <div class="dropdown-header">Change priority...</div>
            ${Ec.map((w,y)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="priority" data-value="${w}">
                    ${wt(w)}
                    <span>${Oe(w)}</span>
                    <span class="dropdown-shortcut">${y}</span>
                </button>
            `).join("")}
        `;else if(t==="type")a.innerHTML=`
            <div class="dropdown-header">Change type...</div>
            ${nx.map(w=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="issue_type" data-value="${w}">
                    <span class="issue-type-badge type-${w}">${We(w)}</span>
                </button>
            `).join("")}
        `;else if(t==="assignee"){const w=pe(),y=te().find($=>$.id===n)||Qe().find($=>$.id===n)||((w==null?void 0:w.id)===n?w:null)||un(n),k=ro({keepId:(y==null?void 0:y.assignee_id)||null});a.innerHTML=`
            <div class="dropdown-header">Assign to...</div>
            <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="assignee_id" data-value="__null__">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>
                <span>Unassigned</span>
                <span class="dropdown-shortcut">0</span>
            </button>
            ${k.length===0?`
                <div class="dropdown-empty">No team members or agents found</div>
            `:k.map(({assignee:$,indent:E},L)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="assignee_id" data-value="${m($.id)}">
                    ${ht($,"avatar-small")}
                    <span>${Ya($,E)}</span>
                    ${L<9?`<span class="dropdown-shortcut">${L+1}</span>`:""}
                </button>
            `).join("")}
        `}else if(t==="estimate"){const w=document.querySelector(`.issue-row[data-issue-id="${n}"]`),y=(w==null?void 0:w.dataset.projectId)||((p=pe())==null?void 0:p.project_id),k=Ci(y);a.innerHTML=`
            <div class="dropdown-header">Set estimate...</div>
            ${k.map(($,E)=>`
                <button class="dropdown-option${$.value===0?" dropdown-option-zero-estimate":""}" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="estimate" data-value="${$.value}"${$.value===0?` title="${m(Sc)}"`:""}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                    <span>${$.label}</span>
                    ${E<9&&$.value!==0?`<span class="dropdown-shortcut">${E}</span>`:""}
                </button>
            `).join("")}
        `}else if(t==="labels"){const w=te(),y=Qe(),k=pe(),$=w.find(x=>x.id===n)||y.find(x=>x.id===n)||un(n)||k,E=new Set((($==null?void 0:$.labels)||[]).map(x=>x.id));a.innerHTML='<div class="dropdown-header">Loading labels...</div>',a.classList.add("dropdown-positioning"),document.body.appendChild(a);const L=a.getBoundingClientRect();let q=o.bottom+4,U=o.left;U+L.width>window.innerWidth-8&&(U=o.right-L.width),q+L.height>window.innerHeight-8&&(q=o.top-L.height-4),a.style.top=`${q}px`,a.style.left=`${Math.max(8,U)}px`,Ws(a,{multiSelect:!0});let P=[];const ie=A();if(ie)try{P=await g.getLabels(ie.id)}catch(x){console.error("Failed to load labels:",x)}if(!a.parentNode)return;Nh(a,n,P,E);const Z=a.getBoundingClientRect();let S=o.bottom+4,G=o.left;G+Z.width>window.innerWidth-8&&(G=o.right-Z.width),S+Z.height>window.innerHeight-8&&(S=o.top-Z.height-4),a.style.top=`${S}px`,a.style.left=`${Math.max(8,G)}px`,a.classList.remove("dropdown-positioning");return}else if(t==="sprint"){const w=te(),y=Qe(),k=pe(),$=w.find(M=>M.id===n)||y.find(M=>M.id===n)||un(n)||k,E=($==null?void 0:$.project_id)||((f=document.querySelector(`.issue-row[data-issue-id="${n}"]`))==null?void 0:f.dataset.projectId);a.innerHTML='<div class="dropdown-header">Loading sprints...</div>',a.classList.add("dropdown-positioning"),document.body.appendChild(a);const L=a.getBoundingClientRect();let q=o.bottom+4,U=o.left;U+L.width>window.innerWidth-8&&(U=o.right-L.width),q+L.height>window.innerHeight-8&&(q=o.top-L.height-4),a.style.top=`${q}px`,a.style.left=`${Math.max(8,U)}px`,Ws(a);let P=[];if(E)try{P=await g.getSprints(E),SE(E,P)}catch(M){console.error("Failed to load sprints:",M)}if(!a.parentNode)return;const ie=P.filter(M=>M.status!=="completed"||M.id===($==null?void 0:$.sprint_id));a.innerHTML=`
            <div class="dropdown-header">Assign to sprint...</div>
            <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="sprint_id" data-value="__null__">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                <span>No Sprint</span>
                <span class="dropdown-shortcut">0</span>
            </button>
            ${ie.map((M,R)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="sprint_id" data-value="${m(M.id)}">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                    <span>${u(M.name)}${M.status==="active"?" (Active)":""}</span>
                    ${R<9?`<span class="dropdown-shortcut">${R+1}</span>`:""}
                </button>
            `).join("")}
        `;const Z=a.getBoundingClientRect();let S=o.bottom+4,G=o.left;G+Z.width>window.innerWidth-8&&(G=o.right-Z.width),S+Z.height>window.innerHeight-8&&(S=o.top-Z.height-4),a.style.top=`${S}px`,a.style.left=`${Math.max(8,G)}px`,a.classList.remove("dropdown-positioning");const x=M=>{const R=M.key;if(R==="Escape"||R==="Tab"){on(),document.removeEventListener("keydown",x),Ks(null);return}if(Rh(M,a))return;const me=parseInt(R);if(isNaN(me))return;const tt=a.querySelectorAll(".dropdown-option");let nt=!1;me===0?(Vi(n,"sprint_id",null),nt=!0):me>=1&&me<tt.length&&(tt[me].click(),nt=!0),nt&&(document.removeEventListener("keydown",x),Ks(null))};Ks(x),document.addEventListener("keydown",x),(h=a.querySelector(".dropdown-option[data-action]"))==null||h.focus();return}a.classList.add("dropdown-positioning"),document.body.appendChild(a);const r=a.getBoundingClientRect();let l=o.bottom+4,c=o.left;c+r.width>window.innerWidth-8&&(c=o.right-r.width),l+r.height>window.innerHeight-8&&(l=o.top-r.height-4),a.style.top=`${l}px`,a.style.left=`${Math.max(8,c)}px`,a.classList.remove("dropdown-positioning");const d=w=>{var E;const y=w.key;if(y==="Escape"||y==="Tab"){on(),document.removeEventListener("keydown",d);return}if(Rh(w,a))return;const k=parseInt(y);if(isNaN(k))return;let $=!1;if(t==="status"&&k>=1&&k<=6)Vi(n,"status",Dh[k-1]),$=!0;else if(t==="priority"&&k>=0&&k<=4)Vi(n,"priority",Ec[k]),$=!0;else if(t==="estimate"){const L=document.querySelector(`.issue-row[data-issue-id="${n}"]`),q=Ci((L==null?void 0:L.dataset.projectId)||((E=pe())==null?void 0:E.project_id));k>=0&&k<q.length&&q[k].value!==0&&(Vi(n,"estimate",q[k].value),$=!0)}$&&(document.removeEventListener("keydown",d),Ks(null))};Ks(d),document.addEventListener("keydown",d),(v=a.querySelector(".dropdown-option[data-action]"))==null||v.focus(),Ws(a)}function ax(e,t,n,i){xd(e,t,n,i)}function rx(e,t,n){Mh=Mh.then(()=>qh(e,t,n))}async function qh(e,t,n){const i=te(),s=Qe(),o=pe(),a=i.find(d=>d.id===e)||s.find(d=>d.id===e)||un(e)||o;if(!a)return;const r=(a.labels||[]).map(d=>d.id),l=r.indexOf(t);let c;if(l>=0?c=r.filter(d=>d!==t):c=[...r,t],n){const d=l<0;n.classList.toggle("selected",d),n.querySelector(".label-check").textContent=d?"✓":""}try{const d=await g.updateIssue(e,{label_ids:c}),p=d.labels||[],f=$=>({...$,labels:p,updated_at:d.updated_at??$.updated_at}),h=te();h.some($=>$.id===e)&&st(h.map($=>$.id===e?f($):$));const v=Qe();v.some($=>$.id===e)&&si(v.map($=>$.id===e?f($):$));const w=pe();(w==null?void 0:w.id)===e&&Li(f(w));const y=Er(e);if(y&&y.parentNode){const $=te().find(E=>E.id===e)||Qe().find(E=>E.id===e);$&&(y.outerHTML=di($))}const k=document.querySelector(".property-labels-btn");k&&(k.innerHTML=p.length>0?p.map($=>`
                    <span class="issue-label" style="background: ${oe($.color)}20; color: ${oe($.color)}">${u($.name)}</span>
                `).join(""):'<span class="text-muted">No Labels</span>')}catch(d){if(I("update labels",d),n){const p=l>=0;n.classList.toggle("selected",p),n.querySelector(".label-check").textContent=p?"✓":""}}}function Nh(e,t,n,i){e.dataset.dropdownType="labels",e.dataset.issueId=t,e.innerHTML=`
        <div class="dropdown-header">Toggle labels...</div>
        <div class="label-create-row">
            <input type="text" class="label-create-input" placeholder="New label..." data-action="label-create-key" data-issue-id="${m(t)}">
            <button class="btn btn-small" data-action="create-label-from-dropdown" data-issue-id="${m(t)}">Add</button>
        </div>
        ${n.length===0?'<div class="dropdown-option" style="opacity: 0.5; pointer-events: none"><span>No labels available</span></div>':""}
        ${n.map(s=>{const o=i.has(s.id);return`
                <button class="dropdown-option label-toggle ${o?"selected":""}" data-action="toggle-issue-label" data-issue-id="${m(t)}" data-label-id="${m(s.id)}">
                    <span class="label-check">${o?"✓":""}</span>
                    <span class="issue-label" style="background: ${oe(s.color)}20; color: ${oe(s.color)}">${u(s.name)}</span>
                </button>
            `}).join("")}
    `}async function Oh(e){const t=document.querySelector(`.inline-dropdown[data-dropdown-type="labels"][data-issue-id="${e}"]`),n=t==null?void 0:t.querySelector(".label-create-input"),i=A();if(!n||!i)return;const s=n.value.trim();if(s){n.disabled=!0;try{const o=await g.createLabel(i.id,{name:s}),a=await g.getLabels(i.id);Qs(a),o!=null&&o.id&&await qh(e,o.id,null);const r=te(),l=Qe(),c=pe(),d=r.find(f=>f.id===e)||l.find(f=>f.id===e)||un(e)||c,p=new Set(((d==null?void 0:d.labels)||[]).map(f=>f.id));t&&Nh(t,e,a,p),n.value=""}catch(o){I("create label",o)}finally{n.disabled=!1,n.focus()}}}function xr(){const e=document.getElementById("create-issue-labels-label");e&&(Gt.length===0?e.textContent="Labels":e.textContent=`Labels (${Gt.length})`)}function Id(e,{failed:t=!1}={}){const n=$c();e.dataset.dropdownType="create-labels",e.innerHTML=`
        <div class="dropdown-header">Labels</div>
        <div class="label-create-row">
            <input type="text" class="label-create-input" placeholder="New label..." data-action="create-issue-label-key">
            <button class="btn btn-small" data-action="create-label-for-create-issue">Add</button>
        </div>
        ${n.length===0?t?`<div class="dropdown-option dropdown-option-error" style="pointer-events: none"><span>Couldn't load labels</span></div>`:'<div class="dropdown-option" style="opacity: 0.5; pointer-events: none"><span>No labels available</span></div>':""}
        ${n.map(i=>{const s=Gt.includes(i.id);return`
                <button class="dropdown-option label-toggle ${s?"selected":""}" data-action="toggle-create-issue-label" data-label-id="${m(i.id)}">
                    <span class="label-check">${s?"✓":""}</span>
                    <span class="issue-label" style="background: ${oe(i.color)}20; color: ${oe(i.color)}">${u(i.name)}</span>
                </button>
            `}).join("")}
    `}function lx(e){const t=Gt.indexOf(e);t>=0?Gt.splice(t,1):Gt.push(e),yc(),xr();const n=document.querySelector('.inline-dropdown[data-dropdown-type="create-labels"]');n&&Id(n)}async function Hh(){const e=A();if(!e)return;const t=document.querySelector('.inline-dropdown[data-dropdown-type="create-labels"]'),n=t==null?void 0:t.querySelector(".label-create-input");if(!n)return;const i=n.value.trim();if(i){n.disabled=!0;try{const s=await g.createLabel(e.id,{name:i}),o=await g.getLabels(e.id);Qs(o),s!=null&&s.id&&!Gt.includes(s.id)&&(Gt.push(s.id),yc()),xr(),t&&Id(t),n.value=""}catch(s){I("create label",s)}finally{n.disabled=!1,n.focus()}}}async function Vi(e,t,n){var r;on();const i=px(e,t,n),s=hx(e,t),o=(r=co(e))==null?void 0:r[t],a=Uh(e,t,()=>n);a&&Sd(e,t,{focus:!0});try{const l={};l[t]=n;const c=await g.updateIssue(e,l);if(!c||!c.id)throw new Error("Invalid response from server");if(_o(c),Fh(e,t,i)){const d={...c,...fx(e,t)};gx(e,{issue:d,myIssue:d,detail:d}),Xa(d),Sd(e,t,{focus:!a})}}catch(l){if(I("update issue",l),Fh(e,t,i)){Uh(e,t,(d,p)=>d[t]===n?s[p]:d[t]);const c=co(e);c&&c[t]===n&&Xa({...c,[t]:o}),Sd(e,t,{focus:!1})}return}finally{mx(e,t,i)}if(_("Issue updated","success"),t==="status")try{const l=Q();if(l){const d=(await g.getSprints(l)).find(p=>p.status==="active");Td(d||null)}}catch{}}const cx=new Set(["sprint_id","status","priority","assignee_id","estimate","issue_type"]),Sn=new Map;function dx(e){const t=e&&Sn.get(e.id);if(!(t!=null&&t.size))return e;const n={...e};return t.forEach((i,s)=>{n[s]=i.value}),n}let ux=0;function px(e,t,n){const i=++ux;return Sn.has(e)||Sn.set(e,new Map),Sn.get(e).set(t,{seq:i,value:n}),i}function Fh(e,t,n){var i,s;return((s=(i=Sn.get(e))==null?void 0:i.get(t))==null?void 0:s.seq)===n}function mx(e,t,n){var s;const i=Sn.get(e);((s=i==null?void 0:i.get(t))==null?void 0:s.seq)===n&&(i.delete(t),i.size===0&&Sn.delete(e))}function fx(e,t){var i;const n={};return(i=Sn.get(e))==null||i.forEach((s,o)=>{o!==t&&(n[o]=s.value)}),n}function hx(e,t){var i,s,o;const n=pe();return{issue:(i=te().find(a=>a.id===e))==null?void 0:i[t],myIssue:(s=Qe().find(a=>a.id===e))==null?void 0:s[t],detail:(n==null?void 0:n.id)===e?n[t]:void 0,extra:(o=un(e))==null?void 0:o[t]}}function Uh(e,t,n){const i=(c,d)=>({...c,[t]:n(c,d)});let s=!1;const o=te();o.some(c=>c.id===e)&&(s=!0,st(o.map(c=>c.id===e?i(c,"issue"):c)));const a=Qe();a.some(c=>c.id===e)&&(s=!0,si(a.map(c=>c.id===e?i(c,"myIssue"):c)));const r=pe();(r==null?void 0:r.id)===e&&(s=!0,Li(i(r,"detail")));const l=un(e);return l&&(s=!0,zi.set(i(l,"extra"))),s}function gx(e,t){var s;const n=te();t.issue&&n.some(o=>o.id===e)&&st(n.map(o=>o.id===e?t.issue:o));const i=Qe();t.myIssue&&i.some(o=>o.id===e)&&si(i.map(o=>o.id===e?t.myIssue:o)),t.detail&&((s=pe())==null?void 0:s.id)===e&&Li(t.detail),t.issue&&un(e)&&zi.set(t.issue)}function vx(e){return e==="estimate"||ix[$r()]===e}function bx(e,t,n,{focus:i}){var d;const s=Er(e);if(!s||!s.parentNode||!n)return;const o=s.contains(document.activeElement);if(s.closest("#issues-list")&&!s.closest(".view.hidden")&&vx(t)&&te().some(p=>p.id===e))yt();else if(t==="status"&&s.closest("#my-issues-list"))oi();else{const p=s.classList.contains("keyboard-selected");s.outerHTML=di(n),p&&((d=Er(e))==null||d.classList.add("keyboard-selected"))}if(!i&&!o)return;const r=Er(e),l=ox[t],c=l&&(r==null?void 0:r.querySelector(`[data-dropdown-type="${l}"]`));c&&c.focus({preventScroll:!0})}function Sd(e,t,{focus:n}){const i=te().find(o=>o.id===e)||Qe().find(o=>o.id===e)||un(e);i&&Xa(i),bx(e,t,i,{focus:n});const s=pe();(s==null?void 0:s.id)===e&&cx.has(t)&&yx(t,s)}function yx(e,t){const n=document.getElementById("issue-detail-view");if(!n||n.classList.contains("hidden"))return;let i=e;e==="assignee_id"&&(i="assignee"),e==="sprint_id"&&(i="sprint"),e==="issue_type"&&(i="type");const s=n.querySelector(`.property-row[data-field="${i}"]`);if(!s)return;const o=s.querySelector(".property-value");if(o){if(e==="status")o.innerHTML=`
            ${pt(t.status)}
            <span>${Ne(t.status)}</span>
        `;else if(e==="priority")o.innerHTML=`
            ${wt(t.priority)}
            <span>${Oe(t.priority)}</span>
        `;else if(e==="issue_type")o.innerHTML=`
            <span class="issue-type-badge type-${t.issue_type||"task"}">${We(t.issue_type)}</span>
        `;else if(e==="assignee_id"){const a=t.assignee_id?Ht(t.assignee_id):null,r=a?St(a):null;o.innerHTML=r?`${ht(a,"avatar-small")}<span>${u(r)}</span>`:'<span class="text-muted">Unassigned</span>'}else if(e==="sprint_id"){const a=P$(),r=t.sprint_id&&a?a.find(l=>l.id===t.sprint_id):null;o.innerHTML=`
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
            <span>${r?u(r.name):'<span class="text-muted">No Sprint</span>'}</span>
        `}else e==="estimate"&&(o.innerHTML=`
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            <span>${_n(t.estimate,t.project_id)}</span>
        `);o.classList.add("updated"),setTimeout(()=>o.classList.remove("updated"),500),o==null||o.focus()}}ae({"update-issue-field":(e,t)=>{e.type==="keydown"&&e.preventDefault();const n=t.value==="__null__"?null:t.value,i=t.field;i==="estimate"?Vi(t.issueId,i,n==="null"?null:Number(n)):Vi(t.issueId,i,n)},"toggle-issue-label":(e,t,n)=>{e.type==="keydown"&&e.preventDefault(),rx(t.issueId,t.labelId,n)},"create-label-from-dropdown":(e,t)=>{Oh(t.issueId)},"toggle-create-issue-label":(e,t)=>{lx(t.labelId)},"create-label-for-create-issue":()=>{Hh()},"label-create-key":(e,t)=>{e.key==="Enter"&&(e.preventDefault(),Oh(t.issueId))},"create-issue-label-key":e=>{e.key==="Enter"&&(e.preventDefault(),Hh())}});function Ir(e){const n=document.getElementById(e).querySelector(".multi-select-options"),i=!n.classList.contains("hidden");document.querySelectorAll(".multi-select-options").forEach(s=>{s.classList.add("hidden")}),i||(n.classList.remove("hidden"),setTimeout(()=>{document.addEventListener("click",Gh)},0))}function Gh(e){e.target.closest(".multi-select-dropdown")||(document.querySelectorAll(".multi-select-options").forEach(t=>{t.classList.add("hidden")}),document.removeEventListener("click",Gh))}function wx(){const e=document.getElementById("filter-menu-dropdown"),t=document.getElementById("display-menu-dropdown");if(!e)return;t&&!t.classList.contains("hidden")&&t.classList.add("hidden"),!e.classList.contains("hidden")?(e.classList.add("hidden"),document.removeEventListener("click",Ki)):(e.classList.remove("hidden"),e.classList.remove("show-options"),Ze(),at(jm()),setTimeout(()=>{document.addEventListener("click",Ki)},0))}function $x(){const e=document.getElementById("display-menu-dropdown"),t=document.getElementById("filter-menu-dropdown");if(!e)return;t&&!t.classList.contains("hidden")&&t.classList.add("hidden"),!e.classList.contains("hidden")?(e.classList.add("hidden"),document.removeEventListener("click",Ki)):(e.classList.remove("hidden"),Ax(),setTimeout(()=>{document.addEventListener("click",Ki)},0))}function Ki(e){const t=document.getElementById("filter-menu-dropdown"),n=document.getElementById("display-menu-dropdown"),i=e.composedPath(),s=document.querySelector(".filter-menu-container"),o=document.querySelector(".display-menu-container"),a=s&&i.includes(s),r=o&&i.includes(o);!a&&!r&&(t&&t.classList.add("hidden"),n&&n.classList.add("hidden"),document.removeEventListener("click",Ki))}function Wi(){const e=document.getElementById("filter-menu-dropdown"),t=document.getElementById("display-menu-dropdown");e&&e.classList.add("hidden"),t&&t.classList.add("hidden"),document.removeEventListener("click",Ki)}function Ze(){const e=document.getElementById("filter-menu-categories");if(!e)return;const t=Q();e.innerHTML=xh.map(n=>{const i=Sh(n.key),s=jm()===n.key,o=n.key==="sprint"&&!t;return`
            <div class="filter-menu-category ${s?"active":""} ${o?"disabled":""}"
                 data-action="show-filter-category" data-category="${m(n.key)}" tabindex="-1">
                <span>${n.label}</span>
                ${i>0?`<span class="filter-menu-category-count">${i}</span>`:""}
                <span class="filter-menu-category-arrow">→</span>
            </div>
        `}).join("")}function at(e){T$(e),Ze();const t=document.getElementById("filter-menu-options");if(!t)return;switch(e){case"status":_x(t);break;case"priority":Ex(t);break;case"type":xx(t);break;case"assignee":Ix(t);break;case"sprint":Sx(t);break;case"labels":Tx(t);break;case"exclude_labels":Lx(t);break}const n=t.querySelector(".filter-options-header");if(n){const i=document.createElement("button");i.type="button",i.className="filter-options-back",i.dataset.action="filter-menu-back",i.setAttribute("aria-label","Back to filter categories"),i.textContent="←",n.prepend(i)}}function kx(){const e=document.getElementById("filter-menu-dropdown");e&&e.classList.remove("show-options"),Ze()}function _x(e){const t=In(),n=[{value:"backlog",label:"Backlog",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-backlog"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>'},{value:"todo",label:"Todo",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-todo"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>'},{value:"in_progress",label:"In Progress",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-in-progress"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 0 12" fill="currentColor"/></svg>'},{value:"in_review",label:"In Review",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-in-review"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 6 6 6 6 0 0 1-6 6" fill="currentColor"/></svg>'},{value:"done",label:"Done",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-done"><circle cx="8" cy="8" r="6" fill="currentColor"/><path d="M5 8l2 2 4-4" stroke="var(--bg-primary)" stroke-width="1.5" fill="none"/></svg>'},{value:"canceled",label:"Canceled",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-canceled"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" stroke-width="1.5"/></svg>'}],i=Gi(t);let s=`
        <div class="filter-options-header">
            <span class="filter-options-title">Status</span>
            ${t.length>0?'<button class="filter-options-clear" data-action="clear-status-filter-new">Clear</button>':""}
        </div>
        <div class="filter-presets">
            <button class="filter-preset-btn ${i==="open"?"active":""}" data-action="set-status-preset" data-value="open">Open</button>
            <button class="filter-preset-btn ${i==="closed"?"active":""}" data-action="set-status-preset" data-value="closed">Closed</button>
            <button class="filter-preset-btn ${i==="all"?"active":""}" data-action="set-status-preset" data-value="all">All</button>
        </div>
    `;n.forEach(o=>{s+=`
            <label class="filter-option">
                <input type="checkbox" value="${o.value}" ${t.includes(o.value)?"checked":""} data-action="toggle-status-option" data-filter-value="${m(o.value)}">
                <span class="filter-option-icon">${o.icon}</span>
                <span class="filter-option-label">${o.label}</span>
            </label>
        `}),e.innerHTML=s}function Ex(e){const t=ai(),n=[{value:"urgent",label:"Urgent",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="priority-urgent"><rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor"/><text x="8" y="11.5" text-anchor="middle" fill="var(--bg-primary)" font-size="10" font-weight="bold">!</text></svg>'},{value:"high",label:"High",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-high"><rect x="1" y="3" width="3" height="12" rx="1"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"medium",label:"Medium",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-medium"><rect x="1" y="6" width="3" height="9" rx="1" opacity="0.3"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"low",label:"Low",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-low"><rect x="1" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="6" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"no_priority",label:"No Priority",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="priority-none"><line x1="3" y1="8" x2="13" y2="8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/><line x1="3" y1="11" x2="13" y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/></svg>'}];let i=`
        <div class="filter-options-header">
            <span class="filter-options-title">Priority</span>
            ${t.length>0?'<button class="filter-options-clear" data-action="clear-priority-filter-new">Clear</button>':""}
        </div>
    `;n.forEach(s=>{i+=`
            <label class="filter-option">
                <input type="checkbox" value="${s.value}" ${t.includes(s.value)?"checked":""} data-action="toggle-priority-option" data-filter-value="${m(s.value)}">
                <span class="filter-option-icon">${s.icon}</span>
                <span class="filter-option-label">${s.label}</span>
            </label>
        `}),e.innerHTML=i}function xx(e){const t=document.getElementById("issue-type-filter"),n=(t==null?void 0:t.value)||"",i=[{value:"",label:"All Types"},{value:"task",label:"Task"},{value:"bug",label:"Bug"},{value:"feature",label:"Feature"},{value:"chore",label:"Chore"},{value:"docs",label:"Docs"},{value:"tech_debt",label:"Tech Debt"},{value:"refactor",label:"Refactor"},{value:"epic",label:"Epic"}];let s=`
        <div class="filter-options-header">
            <span class="filter-options-title">Type</span>
            ${n?'<button class="filter-options-clear" data-action="set-type-filter" data-value="">Clear</button>':""}
        </div>
    `;i.forEach(o=>{s+=`
            <label class="filter-option" data-action="set-type-filter" data-value="${m(o.value)}">
                <input type="radio" name="type-filter-radio" value="${o.value}" ${n===o.value?"checked":""}>
                <span class="filter-option-label">${o.label}</span>
            </label>
        `}),e.innerHTML=s}function Ix(e){const t=document.getElementById("assignee-filter"),n=(t==null?void 0:t.value)||"";let i=`
        <div class="filter-options-header">
            <span class="filter-options-title">Assignee</span>
            ${n?'<button class="filter-options-clear" data-action="set-assignee-filter" data-value="">Clear</button>':""}
        </div>
        <label class="filter-option" data-action="set-assignee-filter" data-value="">
            <input type="radio" name="assignee-filter-radio" value="" ${n?"":"checked"}>
            <span class="filter-option-label">All Assignees</span>
        </label>
        <label class="filter-option" data-action="set-assignee-filter" data-value="me">
            <input type="radio" name="assignee-filter-radio" value="me" ${n==="me"?"checked":""}>
            <span class="filter-option-label">Assigned to me</span>
        </label>
        <label class="filter-option" data-action="set-assignee-filter" data-value="unassigned">
            <input type="radio" name="assignee-filter-radio" value="unassigned" ${n==="unassigned"?"checked":""}>
            <span class="filter-option-label">Unassigned</span>
        </label>
    `;ro({keepId:n||null}).forEach(({assignee:s,indent:o})=>{i+=`
            <label class="filter-option" data-action="set-assignee-filter" data-value="${m(s.id)}">
                <input type="radio" name="assignee-filter-radio" value="${m(s.id)}" ${n===s.id?"checked":""}>
                <span class="filter-option-label">${Ya(s,o)}</span>
            </label>
        `}),e.innerHTML=i}function Sx(e){if(!Q()){e.innerHTML=`
            <div class="filter-options-header">
                <span class="filter-options-title">Sprint</span>
            </div>
            <div class="filter-options-empty">Select a project first</div>
        `;return}const n=document.getElementById("sprint-filter"),i=(n==null?void 0:n.value)||"",s=n?Array.from(n.options):[];let o=`
        <div class="filter-options-header">
            <span class="filter-options-title">Sprint</span>
            ${i?'<button class="filter-options-clear" data-action="set-sprint-filter" data-value="">Clear</button>':""}
        </div>
    `;s.forEach(a=>{o+=`
            <label class="filter-option" data-action="set-sprint-filter" data-value="${m(a.value)}">
                <input type="radio" name="sprint-filter-radio" value="${m(a.value)}" ${i===a.value?"checked":""}>
                <span class="filter-option-label">${u(a.text)}</span>
            </label>
        `}),e.innerHTML=o}function Tx(e){const t=ri(),n=document.getElementById("label-filter-dropdown"),i=(n==null?void 0:n.querySelectorAll('.multi-select-option input[type="checkbox"]'))||[];let s=`
        <div class="filter-options-header">
            <span class="filter-options-title">Labels</span>
            ${t.length>0?'<button class="filter-options-clear" data-action="clear-label-filter-new">Clear</button>':""}
        </div>
    `;i.length===0?s+='<div class="filter-options-empty">No labels available</div>':i.forEach(o=>{const a=o.closest("label"),r=a==null?void 0:a.querySelector(".label-name"),l=a==null?void 0:a.querySelector(".label-badge"),c=(r==null?void 0:r.textContent)||"Label",d=(l==null?void 0:l.style.background)||"#6366f1";s+=`
                <label class="filter-option">
                    <input type="checkbox" value="${m(o.value)}" ${t.includes(o.value)?"checked":""} data-action="toggle-label-option" data-filter-value="${m(o.value)}">
                    <span class="filter-option-icon" style="width: 12px; height: 12px; border-radius: 3px; background: ${oe(d)};"></span>
                    <span class="filter-option-label">${u(c)}</span>
                </label>
            `}),e.innerHTML=s}function Lx(e){const t=li(),n=document.getElementById("exclude-label-filter-dropdown"),i=(n==null?void 0:n.querySelectorAll('.multi-select-option input[type="checkbox"]'))||[];let s=`
        <div class="filter-options-header">
            <span class="filter-options-title">Exclude Labels</span>
            ${t.length>0?'<button class="filter-options-clear" data-action="clear-exclude-label-filter-new">Clear</button>':""}
        </div>
    `;i.length===0?s+='<div class="filter-options-empty">No labels available</div>':i.forEach(o=>{const a=o.closest("label"),r=a==null?void 0:a.querySelector(".label-name"),l=a==null?void 0:a.querySelector(".label-badge"),c=(r==null?void 0:r.textContent)||"Label",d=(l==null?void 0:l.style.background)||"#6366f1";s+=`
                <label class="filter-option">
                    <input type="checkbox" value="${m(o.value)}" ${t.includes(o.value)?"checked":""} data-action="toggle-exclude-label-option" data-filter-value="${m(o.value)}">
                    <span class="filter-option-icon" style="width: 12px; height: 12px; border-radius: 3px; background: ${oe(d)};"></span>
                    <span class="filter-option-label">${u(c)}</span>
                </label>
            `}),e.innerHTML=s}function Ax(){const e=document.getElementById("display-menu-dropdown");if(!e)return;const t=document.getElementById("sort-by-select"),n=document.getElementById("group-by-select"),i=(t==null?void 0:t.value)||"created-desc",s=(n==null?void 0:n.value)||"",o=[{value:"created-desc",label:"Newest"},{value:"created-asc",label:"Oldest"},{value:"updated-desc",label:"Recently Updated"},{value:"updated-asc",label:"Least Recently Updated"},{value:"priority-asc",label:"Priority ↑"},{value:"priority-desc",label:"Priority ↓"},{value:"title-asc",label:"Title A-Z"},{value:"title-desc",label:"Title Z-A"},{value:"random",label:"Random"}],a=[{value:"",label:"No grouping"},{value:"status",label:"Status"},{value:"priority",label:"Priority"},{value:"type",label:"Type"},{value:"assignee",label:"Assignee"},{value:"sprint",label:"Sprint"}];let r=`
        <div class="display-section">
            <div class="display-section-title">Sort by</div>
            ${o.map(l=>`
                <div class="display-option ${i===l.value?"active":""}" data-action="set-sort" data-value="${m(l.value)}">
                    <span>${l.label}</span>
                    ${i===l.value?'<span class="display-option-check">✓</span>':""}
                </div>
            `).join("")}
        </div>
        <div class="display-section">
            <div class="display-section-title">Group by</div>
            ${a.map(l=>`
                <div class="display-option ${s===l.value?"active":""}" data-action="set-group-by" data-value="${m(l.value)}">
                    <span>${l.label}</span>
                    ${s===l.value?'<span class="display-option-check">✓</span>':""}
                </div>
            `).join("")}
        </div>
    `;e.innerHTML=r}function Xe(){const e=document.getElementById("filter-chips-row");if(!e)return;const t=[],n=In();if(n.length>0){const d=Gi(n),p=d==="open"?"Open":d==="closed"?"Closed":n.map(f=>Ne(f)).join(", ");t.push({category:"status",label:"Status",value:p,clearAction:"clear-status-filter-new"})}const i=ai();if(i.length>0){const d=i.map(p=>Oe(p)).join(", ");t.push({category:"priority",label:"Priority",value:d,clearAction:"clear-priority-filter-new"})}const s=document.getElementById("issue-type-filter");if(s!=null&&s.value){const d=s.options[s.selectedIndex];t.push({category:"type",label:"Type",value:d?d.text:s.value,clearAction:"clear-type-filter"})}const o=document.getElementById("assignee-filter");if(o!=null&&o.value){let d;o.value==="me"?d="Me":o.value==="unassigned"?d="Unassigned":d=St(Ht(o.value))||"Unknown",t.push({category:"assignee",label:"Assignee",value:d,clearAction:"clear-assignee-filter"})}const a=document.getElementById("sprint-filter");if(a!=null&&a.value){const d=a.options[a.selectedIndex];t.push({category:"sprint",label:"Sprint",value:(d==null?void 0:d.text)||a.value,clearAction:"clear-sprint-filter"})}const r=ri();if(r.length>0){const d=document.getElementById("label-filter-dropdown"),p=r.map(f=>{var w;const h=d==null?void 0:d.querySelector(`input[value="${f}"]`),v=(w=h==null?void 0:h.closest("label"))==null?void 0:w.querySelector(".label-name");return(v==null?void 0:v.textContent)||"Label"}).join(", ");t.push({category:"labels",label:"Labels",value:p,clearAction:"clear-label-filter-new"})}const l=li();if(l.length>0){const d=document.getElementById("exclude-label-filter-dropdown"),p=l.map(f=>{var w;const h=d==null?void 0:d.querySelector(`input[value="${f}"]`),v=(w=h==null?void 0:h.closest("label"))==null?void 0:w.querySelector(".label-name");return(v==null?void 0:v.textContent)||"Label"}).join(", ");t.push({category:"labels",label:"Excluded Labels",value:p,clearAction:"clear-exclude-label-filter-new"})}if(t.length===0){e.classList.add("hidden"),e.innerHTML="";return}e.classList.remove("hidden");let c=t.map(d=>`
        <span class="filter-chip" title="${m(d.label)}: ${m(d.value)}">
            <span class="filter-chip-label">${d.label}:</span>
            <span class="filter-chip-value">${u(d.value)}</span>
            <button class="filter-chip-remove" data-action="${d.clearAction}" title="Remove filter">×</button>
        </span>
    `).join("");t.length>1&&(c+='<button class="filter-chips-clear-all" data-action="clear-all-filters">Clear all</button>'),e.innerHTML=c}function Je(){const e=document.getElementById("filter-count-badge");if(!e)return;const t=Ed();t===0?e.classList.add("hidden"):(e.textContent=t,e.classList.remove("hidden"))}async function zh(){const e=document.getElementById("sprint-filter");if(!e)return;const t=Q(),n=e.value;if(!t){e.innerHTML='<option value="">All Sprints</option>',e.value="",Td(null);return}let i=`
        <option value="">All Sprints</option>
        <option value="no_sprint">No Sprint</option>
    `;try{const s=await g.getSprints(t),o=s.find(a=>a.status==="active");o&&(i+=`<option value="current">Current Sprint (${u(o.name)})</option>`),lh(t,o==null?void 0:o.id),Td(o||null),s.forEach(a=>{const r=a.status==="active"?" (Active)":a.status==="completed"?" (Done)":"";i+=`<option value="${a.id}">${u(a.name)}${r}</option>`})}catch(s){console.error("Failed to load sprints:",s)}e.innerHTML=i,n&&Array.from(e.options).some(o=>o.value===n)&&(e.value=n)}function Td(e){const t=document.getElementById("sprint-budget-bar");if(!t)return;if(!e){t.classList.add("hidden");return}const n=e.points_spent||0,i=e.budget;if(i==null){t.classList.remove("hidden","arrears"),t.innerHTML=`
            <span class="budget-label">${u(e.name)}</span>
            <span class="budget-text">${n} points spent (no budget)</span>
        `;return}const s=i>0?Math.min(n/i*100,100):0,o=n>i,a=s>=80&&!o,r=o?"budget-over":a?"budget-warning":"";t.classList.remove("hidden"),t.classList.toggle("arrears",o),t.innerHTML=`
        <span class="budget-label">${u(e.name)}</span>
        <div class="budget-progress">
            <div class="budget-progress-fill ${r}" style="width: ${s}%"></div>
        </div>
        <span class="budget-text">${n} / ${i} points</span>
        ${o?'<span class="arrears-badge">In Arrears</span>':""}
    `}function Cx(){const e=document.getElementById("issues-list");e.innerHTML=Array(5).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge"></div>
                </div>
            </div>
        </div>
    `).join("")}let Vh=!1;gt(e=>{if(e!=="currentProject"||C()!=="issues"||Vh)return;const t=document.getElementById("sprint-filter");t&&(t.value=""),Promise.all([zh(),Ch()]).then(()=>{const n=document.getElementById("label-filter-dropdown");n==null||n.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=!1});const i=document.getElementById("exclude-label-filter-dropdown");i==null||i.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=!1}),kr(),_r(),ut(),Xe(),Je()}).catch(n=>{console.error("Failed to update filters on project switch:",n),ut(),Xe(),Je()})});function Bx(){tx(e=>{Vh=e})}function Sr(){Lh(),ut(),Xe(),Je()}function Tr(){const e=document.getElementById("status-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),Sr()}function Ld(){Ah(),ut(),Xe(),Je()}function Ad(){const e=document.getElementById("priority-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),Ld()}function Cd(){kr(),ut(),Xe(),Je()}function Lr(){const e=document.getElementById("label-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),Cd()}function Bd(){_r(),ut(),Xe(),Je()}function Ar(){const e=document.getElementById("exclude-label-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),Bd()}function Dx(e){return e.replace(/\\/g,"\\\\").replace(/"/g,'\\"')}function Kh(e,t){if(e.length===0)return[];const n=document.getElementById(t);return e.map(i=>{var s,o,a;return(a=(o=(s=n==null?void 0:n.querySelector(`input[value="${Dx(i)}"]`))==null?void 0:s.closest("label"))==null?void 0:o.querySelector(".label-name"))==null?void 0:a.textContent}).filter(Boolean)}let Eo=0;function xo(e){const t=document.getElementById("issues-hidden-closed-hint");if(t){if(!e){t.classList.add("hidden"),t.innerHTML="";return}t.innerHTML=`<span>${e} closed match${e===1?"":"es"} hidden by the Open filter</span> · <button type="button" class="btn-link" data-action="show-all-statuses">Show all statuses</button>`,t.classList.remove("hidden")}}function Wh(){var t,n,i,s,o,a;const e=new URLSearchParams(window.location.search);return JSON.stringify({team:((t=A())==null?void 0:t.id)||"",project:Q()||"",status:[...In()].sort(),priority:[...ai()].sort(),assignee:((n=document.getElementById("assignee-filter"))==null?void 0:n.value)||"",type:((i=document.getElementById("issue-type-filter"))==null?void 0:i.value)||"",sort:((s=document.getElementById("sort-by-select"))==null?void 0:s.value)||"",sprint:e.get("sprint")||"",label:e.getAll("label").sort(),excludeLabel:e.getAll("exclude_label").sort(),search:((a=(o=document.getElementById("issue-search"))==null?void 0:o.value)==null?void 0:a.trim())||""})}let Tn=null;function Mx(){document.querySelectorAll("#issues-list .keyboard-selected").forEach(e=>e.classList.remove("keyboard-selected"))}function Yi(e){var t;(t=document.getElementById("issues-list"))==null||t.classList.toggle("is-refreshing",!!e)}function Yh(e,t){Yi(!1),Ja(e),st(t),C()==="issues"&&Pt(t),yt(),Tn=e,xo(Fk(e).hiddenClosed||0)}function Rx(e,t,{loading:n}){Ja(null),st(t),C()==="issues"&&Pt(t),yt(),Yi(n),Tn=e,xo(0)}function Qh(){Ja(null),Tn=null,Yi(!1),Cx(),xo(0)}function jx(){const e=document.getElementById("issues-list");xo(0),e!=null&&e.querySelector(".issue-row")?Yi(!0):Qh()}function Px(){const e=Wk(Wh()),t=e?_f(e):null;return t?(Wn(-1),Yh(e,t),!0):(Qh(),!1)}function qx(e,t,n,i=()=>!0){if(!Array.isArray(t))return t;const s=new Map(e.map(c=>[c.id,c])),o=new Set(t.map(c=>c.id)),a=new Set(t.filter(c=>!n.has(c.id)).map(c=>c.title)),r=e.filter(c=>!n.has(c.id)&&!o.has(c.id)&&!(c._isOptimistic&&a.has(c.title))&&(c._isOptimistic||i(c))),l=[];for(const c of t){const d=s.get(c.id);if(!d&&n.has(c.id))continue;const p=d&&Ef(d.updated_at,c.updated_at)?d:c;l.push(dx(p))}return r.length?[...r,...l]:l}async function zt(){var y,k,$,E,L,q,U;Wn(-1),Mx();const e=++Eo;if(!A())return;const t=Q()||"",n=In(),i=ai(),s=(y=document.getElementById("assignee-filter"))==null?void 0:y.value,o=($=(k=document.getElementById("issue-search"))==null?void 0:k.value)==null?void 0:$.trim();if(!t&&re().length===0){Tn=null,document.getElementById("issues-list").innerHTML=Y({icon:W.projects,heading:"No projects yet",description:"Create a project first to add issues",cta:{label:"Create project",action:"showCreateProjectModal"}});return}const a=Wh(),r={limit:1e3},l=((E=document.getElementById("sort-by-select"))==null?void 0:E.value)||"created-desc",[c,d]=l.includes("-")?l.split("-"):[l,null];r.sort_by=c,d&&(r.order=d),n.length>0&&(r.status=n),i.length>0&&(r.priority=i),s&&(s==="me"?r.assignee_id=(L=J())==null?void 0:L.id:r.assignee_id=s);const p=(q=document.getElementById("sprint-filter"))==null?void 0:q.value;if(p)if(p==="current"){if(t){const P=TE(t);if(P!==void 0)P&&(r.sprint_id=P);else try{const Z=(await g.getSprints(t)).find(S=>S.status==="active");lh(t,Z==null?void 0:Z.id),Z&&(r.sprint_id=Z.id)}catch(ie){console.error("Failed to resolve current sprint:",ie)}}}else r.sprint_id=p;const f=(U=document.getElementById("issue-type-filter"))==null?void 0:U.value;f&&(r.issue_type=f),o&&o.length>=1?r.search=o:r.fields="list";let h=!1,v=!1,w=null;try{const P=Kh(ri(),"label-filter-dropdown");P.length>0&&(r.label=P,r.label_match="any");const ie=Kh(li(),"exclude-label-filter-dropdown");ie.length>0&&(r.exclude_label=ie),t&&(r.project_id=t);const Z=t||`team:${A().id}`;w=$f({...r,scope:Z});const S=_f(w);if(S)h=!0,Tn===w&&Kk()===w&&Tf(te(),S)||Yh(w,S);else{const ce=e_({...r,scope:Z});ce&&(ce.complete||ce.rows.length>0)?(v=!0,Rx(w,ce.rows,{loading:!ce.complete})):jx()}const G=ce=>t?g.getIssues(ce):re().length>0?g.getTeamIssues(A().id,ce):Promise.resolve(void 0),x=r.search&&Gi(n)==="open"?G({...r,status:_d}).then(ce=>Array.isArray(ce)?ce.length:0).catch(ce=>(console.error("Failed to count closed search matches:",ce),0)):Promise.resolve(0),M=new Set(te().map(ce=>ce.id)),R=await G(r);if(xf(w,R),e!==Eo)return;If(a,w);const me=(h||v)&&Tn===w,tt=me?qx(te(),R,M,Cf(r)):R,nt=me&&Tf(te(),tt);Ja(w),st(tt),C()==="issues"&&Pt(Array.isArray(tt)?tt.filter(ce=>!ce._isOptimistic):tt);const Et=[...new Set(tt.map(ce=>ce.project_id).filter(Boolean))],vn=Object.keys(gr()).length;if(await rh(Et),e!==Eo)return;const Zt=Object.keys(gr()).length!==vn;(!nt||Zt)&&yt(),Tn=w,Yi(!1);const de=await x;if(Gk(w,{hiddenClosed:de}),e!==Eo)return;xo(de)}catch(P){if(e!==Eo)return;Yi(!1);const ie=(P==null?void 0:P.status)===403||(P==null?void 0:P.status)===404;if(h&&!ie){I("refresh issues",P);return}ie&&w&&zk(w),Tn=null;const Z=document.getElementById("issues-list");Z&&(Z.innerHTML=Y({icon:W.issues,heading:"Failed to load issues",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-issues"},variant:"error"})),I("load issues",P)}}function Nx(){clearTimeout(D$()),M$(setTimeout(()=>{zt()},300))}function ut(){Th(),zt()}async function Zh(){if(Th(),$r()==="sprint"){const e=te(),t=[...new Set(e.map(n=>n.project_id))];await rh(t)}yt()}function Ox(){Xe(),Je()}function Hx(e){const t=e==="open"?Js:e==="closed"?_d:[],n=document.getElementById("status-filter-dropdown");if(!n)return;n.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=t.includes(s.value)}),Sr(),Ze(),at("status")}function Fx(e,t){const n=document.getElementById("status-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,Sr()),Ze(),at("status")}function Ux(){Tr(),Ze(),at("status"),Xe(),Je()}function Gx(e,t){const n=document.getElementById("priority-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,Ld()),Ze(),at("priority")}function zx(){Ad(),Ze(),at("priority"),Xe(),Je()}function Xh(e){const t=document.getElementById("issue-type-filter");t&&(t.value=e,ut()),Ze(),at("type"),Xe(),Je(),Wi()}function Vx(){Xh("")}function Jh(e){const t=document.getElementById("assignee-filter");t&&(t.value=e,ut()),Ze(),at("assignee"),Xe(),Je(),Wi()}function Kx(){Jh("")}function eg(e){const t=document.getElementById("sprint-filter");t&&(t.value=e,ut()),Ze(),at("sprint"),Xe(),Je(),Wi()}function Wx(){eg("")}function Yx(e,t){const n=document.getElementById("label-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,Cd()),Ze(),at("labels")}function Qx(){Lr(),Ze(),at("labels"),Xe(),Je()}function Zx(e,t){const n=document.getElementById("exclude-label-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,Bd()),Ze(),at("exclude_labels")}function Xx(){Ar(),Ze(),at("exclude_labels"),Xe(),Je()}function Jx(e){const t=document.getElementById("sort-by-select");t&&(t.value=e,zt()),Wi()}function e0(e){const t=document.getElementById("group-by-select");t&&(t.value=e,Zh()),Wi()}function t0(){Tr(),Ad();const e=document.getElementById("issue-type-filter");e&&(e.value="");const t=document.getElementById("assignee-filter");t&&(t.value="");const n=document.getElementById("sprint-filter");n&&(n.value="");const i=document.getElementById("issue-search");i&&(i.value=""),Lr(),Ar(),ut(),Xe(),Je()}ae({"update-label-filter":()=>Cd(),"clear-label-filter":()=>Lr(),"update-exclude-label-filter":()=>Bd(),"clear-exclude-label-filter":()=>Ar(),"show-filter-category":(e,t)=>{var n,i;at(t.category),(n=document.getElementById("filter-menu-dropdown"))==null||n.classList.add("show-options"),(i=document.querySelector("#filter-menu-options .filter-options-back"))==null||i.focus()},"filter-menu-back":()=>{kx();const e=document.getElementById("filter-menu-categories"),t=(e==null?void 0:e.querySelector(".filter-menu-category.active"))||(e==null?void 0:e.querySelector(".filter-menu-category"));t==null||t.focus()},"clear-status-filter-new":()=>Ux(),"set-status-preset":(e,t)=>Hx(t.value),"show-all-statuses":()=>Tr(),"toggle-status-option":(e,t)=>Fx(t.filterValue,e),"clear-priority-filter-new":()=>zx(),"toggle-priority-option":(e,t)=>Gx(t.filterValue,e),"set-type-filter":(e,t)=>Xh(t.value),"clear-type-filter":()=>Vx(),"set-assignee-filter":(e,t)=>Jh(t.value),"clear-assignee-filter":()=>Kx(),"set-sprint-filter":(e,t)=>eg(t.value),"clear-sprint-filter":()=>Wx(),"clear-label-filter-new":()=>Qx(),"toggle-label-option":(e,t)=>Yx(t.filterValue,e),"clear-exclude-label-filter-new":()=>Xx(),"toggle-exclude-label-option":(e,t)=>Zx(t.filterValue,e),"set-sort":(e,t)=>Jx(t.value),"set-group-by":(e,t)=>e0(t.value),"clear-all-filters":()=>t0(),"retry-load-issues":()=>zt()});const tg=["task","bug","feature","chore","docs","tech_debt","refactor","epic"];function Ln(e){return e.reduce((t,n)=>t+(n.estimate||0),0)}function Qi(e){const t=Ln(e);return`<div class="issue-list-summary">${e.length} issues · ${t}pt</div>`}const n0=60,i0=150;let et=[],Io=1/0,An=null,Cr=null,So=null;const Br=new Map;let Zi=null,Dr=[],To=null;const ng=e=>{var t;return`${((t=J())==null?void 0:t.id)??""}|${e}`},s0=24;function o0(){const e=typeof window.scrollY=="number"?window.scrollY:0,t=window.innerHeight||0;return Math.max(n0,Math.ceil((e+2*t)/s0))}function Cn(e,t){if(e!==null&&(Zi!=null&&Zi.has(String(e))))return Dr.push({groupKey:e,ids:t.map(i=>i.id)}),"";const n=t.slice(0,Math.max(0,Io));return Io-=n.length,n.length<t.length&&et.push({groupKey:e,ids:t.slice(n.length).map(i=>i.id)}),n.map(i=>di(i)).join("")}function ig(e,t){if(t===null)return e;const n=Array.prototype.find.call(e.querySelectorAll(".issue-group"),i=>i.dataset.group===String(t));return(n==null?void 0:n.querySelector(".issue-group-content"))||null}function sg(){clearTimeout(An),An=null,Md++,et=[],Cr=null,To=null,So=null}function Dd(e=1/0){if(et.length===0)return;const t=document.getElementById("issues-list");if(!t||!(So!=null&&So.isConnected)){sg();return}const n=new Map(te().map(s=>[s.id,s]));let i=e;for(;et.length>0&&i>0;){const s=et[0],o=s.ids.slice(0,i),a=ig(t,s.groupKey),r=o.map(l=>n.get(l)).filter(Boolean).map(l=>di(l)).join("");a==null||a.insertAdjacentHTML("beforeend",r),i-=o.length,o.length===s.ids.length?et.shift():s.ids=s.ids.slice(o.length)}if(To){const s=To;Mr(t,s.issueId)&&(To=null,cg(t,s))}if(et.length===0){clearTimeout(An),An=null;const s=Cr;Cr=null,s&&!t.querySelector(".issue-row.keyboard-selected")&&og(s)}}const a0=e=>typeof requestAnimationFrame=="function"?requestAnimationFrame(()=>{An=setTimeout(e,0)}):An=setTimeout(e,16);let Md=0;function r0(){if(clearTimeout(An),et.length===0)return;const e=++Md;a0(function t(){e===Md&&(Dd(i0),et.length>0&&(An=setTimeout(t,0)))})}function yt(){var d,p;const e=document.getElementById("issues-list");if(!e)return;const t=e.querySelector(".issue-row.keyboard-selected"),n=t==null?void 0:t.dataset.issueId,i=v0(e),s=f=>{var h;return((h=f==null?void 0:f.closest(".issue-group"))==null?void 0:h.dataset.group)??null},o=[[n,s(t)],[i==null?void 0:i.issueId,s(i==null?void 0:i.row)]];e.classList.add("issue-list-linear"),sg(),Io=o0();const a=te();if(a.length===0){const f=(p=(d=document.getElementById("issue-search"))==null?void 0:d.value)==null?void 0:p.trim(),h=Ed()>0,v=f&&f.length>=2;if(h||v){const w=Ed(),y=[];v&&y.push(`search "${f}"`),h&&y.push(`${w} active filter${w>1?"s":""}`),e.innerHTML=Y({icon:W.issues,heading:"No matching issues",description:`No issues match your ${y.join(" and ")}`,cta:{label:"Clear all",action:"clear-all-filters"}})}else e.innerHTML=Y({icon:W.issues,heading:"No issues found",description:"Create your first issue to get started",cta:{label:"Create issue",action:"showCreateIssueModal"}});Wn(-1),Io=1/0;return}const r=$r();Zi=Br.get(ng(r))||null,Dr=[],r==="status"?l0(e,a):r==="priority"?c0(e,a):r==="type"?d0(e,a):r==="assignee"?u0(e,a):r==="sprint"?p0(e,a):e.innerHTML=Qi(a)+Cn(null,a),Io=1/0,So=e.firstElementChild,et.push(...Dr),Dr=[];const l=Zi;Zi=null,l!=null&&l.size&&(e.querySelectorAll(".issue-group").forEach(f=>{l.has(f.dataset.group)&&rg(f,!0)}),o.forEach(([f,h])=>{f&&g0(f,e,h)})),i&&(Mr(e,i.issueId)?cg(e,i):et.length>0&&(To=i));const c=!!n&&Array.prototype.some.call(e.querySelectorAll(".issue-row"),f=>f.dataset.issueId===n);n&&et.length>0&&!c?Cr=n:og(n),r0()}function og(e){const t=Pm();if(t<0)return;const n=document.querySelectorAll(Na);if(n.length===0){Wn(-1);return}let i=e?Array.prototype.findIndex.call(n,s=>s.dataset.issueId===e):-1;i<0&&(i=Math.min(t,n.length-1)),Wn(i),n[i].classList.add("keyboard-selected")}function l0(e,t){const n={};_c.forEach(s=>n[s]=[]),t.forEach(s=>{n[s.status]&&n[s.status].push(s)});let i=Qi(t);_c.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${pt(s)}</span>
                    <span class="group-title">${Ne(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${Ln(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Cn(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function c0(e,t){const n={};Fm.forEach(s=>n[s]=[]),t.forEach(s=>{n[s.priority]&&n[s.priority].push(s)});let i=Qi(t);Fm.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${wt(s)}</span>
                    <span class="group-title">${Oe(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${Ln(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Cn(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function d0(e,t){const n={};tg.forEach(s=>n[s]=[]),t.forEach(s=>{const o=s.issue_type||"task";n[o]&&n[o].push(s)});let i=Qi(t);tg.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon"><span class="issue-type-badge type-${s}">${We(s)}</span></span>
                    <span class="group-title">${We(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${Ln(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Cn(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function u0(e,t){const n={},i="__unassigned__";n[i]=[];const s=ro({includeIdle:!0});s.forEach(({assignee:a})=>{n[a.id]=[]}),t.forEach(a=>{a.assignee_id&&n[a.assignee_id]?n[a.assignee_id].push(a):n[i].push(a)});let o=Qi(t);n[i].length>0&&(o+=`
            <div class="issue-group" data-group="${i}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${i}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg></span>
                    <span class="group-title">Unassigned</span>
                    <span class="group-count">${n[i].length}</span>
                    <span class="group-points">${Ln(n[i])}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Cn(i,n[i])}
                </div>
            </div>
        `),s.forEach(({assignee:a})=>{const r=n[a.id];if(!r||r.length===0)return;const l=St(a)||"Unknown",c=a.is_agent?a.parent_user_name?` (${a.parent_user_name})`:" (agent)":"";o+=`
            <div class="issue-group" data-group="${m(a.id)}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${m(a.id)}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${ht(a,"avatar-small")}</span>
                    <span class="group-title">${u(l)}${u(c)}</span>
                    <span class="group-count">${r.length}</span>
                    <span class="group-points">${Ln(r)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Cn(a.id,r)}
                </div>
            </div>
        `}),e.innerHTML=o}function p0(e,t){const n="__no_sprint__",i={};i[n]=[];const s=[];t.forEach(l=>{l.sprint_id?(i[l.sprint_id]||(i[l.sprint_id]=[],s.push(l.sprint_id)),i[l.sprint_id].push(l)):i[n].push(l)});const o={active:0,planned:1,completed:2},a=gr();s.sort((l,c)=>{const d=a[l],p=a[c],f=d?o[d.status]??3:3,h=p?o[p.status]??3:3;return f-h});let r=Qi(t);s.forEach(l=>{const c=i[l];if(c.length===0)return;const d=a[l],p=d?d.name:l,f=d?d.status==="active"?" (Active)":d.status==="completed"?" (Done)":"":"",h=l.replace(/[^a-zA-Z0-9_-]/g,"_");r+=`
            <div class="issue-group" data-group="${h}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${h}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg></span>
                    <span class="group-title">${u(p)}${f}</span>
                    <span class="group-count">${c.length}</span>
                    <span class="group-points">${Ln(c)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Cn(h,c)}
                </div>
            </div>
        `}),i[n].length>0&&(r+=`
            <div class="issue-group" data-group="${n}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${n}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg></span>
                    <span class="group-title">No Sprint</span>
                    <span class="group-count">${i[n].length}</span>
                    <span class="group-points">${Ln(i[n])}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Cn(n,i[n])}
                </div>
            </div>
        `),e.innerHTML=r}function ag(e,t){return Array.prototype.find.call(e.querySelectorAll(".issue-group"),n=>n.dataset.group===String(t))||null}function Mr(e,t){return Array.prototype.find.call(e.querySelectorAll(".issue-row"),n=>n.dataset.issueId===t)||null}function m0(e,t){const n=ig(e,t);if(!n)return;const i=new Map(te().map(s=>[s.id,s]));et=et.filter(s=>{if(String(s.groupKey)!==String(t))return!0;const o=s.ids.map(a=>i.get(a)).filter(Boolean).map(a=>di(a)).join("");return n.insertAdjacentHTML("beforeend",o),!1})}function rg(e,t){var n;e.classList.toggle("collapsed",t),(n=e.querySelector(".issue-group-header"))==null||n.setAttribute("aria-expanded",String(!t))}function f0(e,t){const n=Array.from(document.querySelectorAll(Na)),i=e.querySelector(".issue-row.keyboard-selected");if(!i)return;let s=n.indexOf(i);s<0&&(i.classList.remove("keyboard-selected"),s=n.findIndex(o=>t.compareDocumentPosition(o)&Node.DOCUMENT_POSITION_FOLLOWING&&!t.contains(o)),s<0&&(s=n.length-1),s>=0&&n[s].classList.add("keyboard-selected")),Wn(s)}function lg(e,t,n){rg(t,n);const i=ng($r());Br.has(i)||Br.set(i,new Set);const s=Br.get(i);n?s.add(t.dataset.group):(s.delete(t.dataset.group),m0(e,t.dataset.group)),f0(e,t)}function h0(e){const t=document.getElementById("issues-list"),n=t&&ag(t,e);n&&lg(t,n,!n.classList.contains("collapsed"))}function g0(e,t=document.getElementById("issues-list"),n=void 0){var o;if(!e||!t)return;const i=et.find(a=>a.ids.includes(e)),s=i?i.groupKey===null?null:ag(t,i.groupKey):(o=Mr(t,e))==null?void 0:o.closest(".issue-group");s!=null&&s.classList.contains("collapsed")&&(n!==void 0&&s.dataset.group===n||lg(t,s,!1))}function v0(e){var i;const t=document.activeElement;if(!t||t===e||!e.contains(t))return null;const n=t.closest(".issue-row");return n!=null&&n.dataset.issueId?{issueId:n.dataset.issueId,row:n,dropdownType:((i=t.dataset)==null?void 0:i.dropdownType)||null,isTitle:t.classList.contains("issue-title")}:null}function cg(e,{issueId:t,dropdownType:n,isTitle:i}){if(e.contains(document.activeElement))return;const s=Mr(e,t);if(!s)return;const o=n?s.querySelector(`[data-dropdown-type="${n}"]`):i?s.querySelector(".issue-title"):s.querySelector("a[href], button");o==null||o.focus({preventScroll:!0})}function dg(e,t){if(!e)return"";if(!t)return u(e);const n=e.toLowerCase().indexOf(t.toLowerCase());if(n===-1)return u(e);const i=e.slice(0,n),s=e.slice(n,n+t.length),o=e.slice(n+t.length);return`${u(i)}<mark class="search-match">${u(s)}</mark>${u(o)}`}function b0(e,t,n=40){if(!e||!t)return null;const i=e.toLowerCase().indexOf(t.toLowerCase());if(i===-1)return null;const s=Math.max(0,i-n),o=Math.min(e.length,i+t.length+n),a=e.slice(s,o),r=dg(a,t);return`${s>0?"…":""}${r}${o<e.length?"…":""}`}const y0=new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric"});function di(e){var f,h,v;const t=e.assignee_id?Ht(e.assignee_id):null,n=t?St(t):null,i=new Date(e.created_at),s=Number.isNaN(i.getTime())?"":y0.format(i),o=e.estimate!=null?_n(e.estimate,e.project_id):"",a=za(e.estimate,e.project_id),r=e.sprint_id?gr()[e.sprint_id]:null,l=r?r.name:null,c=(h=(f=document.getElementById("issue-search"))==null?void 0:f.value)==null?void 0:h.trim(),d=!!c&&((v=e.title)==null?void 0:v.toLowerCase().includes(c.toLowerCase())),p=c&&!d?b0(e.description,c):null;return`
        <div class="issue-row" data-issue-id="${m(e.id)}" data-status="${e.status}" data-priority="${e.priority}" data-issue-type="${e.issue_type||"task"}" data-project-id="${m(e.project_id)}">
            <div class="issue-row-left">
                <button class="issue-icon-btn priority-btn" data-action="show-inline-dropdown" data-dropdown-type="priority" data-issue-id="${m(e.id)}" title="Priority: ${Oe(e.priority)}">
                    ${wt(e.priority)}
                </button>
                <button class="issue-icon-btn status-btn" data-action="show-inline-dropdown" data-dropdown-type="status" data-issue-id="${m(e.id)}" title="Status: ${Ne(e.status)}">
                    ${pt(e.status)}
                </button>
                <span class="issue-identifier">${e.identifier}</span>
                <span class="issue-type-badge type-${e.issue_type||"task"}">${We(e.issue_type)}</span>
                <a class="issue-title" href="/issue/${encodeURIComponent(e.identifier)}" data-action="navigate-issue" data-issue-id="${m(e.id)}">${dg(e.title,c)}${p?` <span class="issue-search-snippet" title="Matched in description">— ${p}</span>`:""}</a>
            </div>
            <div class="issue-row-right">
                ${e.labels&&e.labels.length>0?`
                    <div class="issue-labels">
                        ${e.labels.slice(0,2).map(w=>`
                            <span class="issue-label" style="background: ${oe(w.color)}20; color: ${oe(w.color)}">${u(w.name)}</span>
                        `).join("")}
                    </div>
                `:""}
                <button class="issue-icon-btn sprint-btn" data-action="show-inline-dropdown" data-dropdown-type="sprint" data-issue-id="${m(e.id)}" title="Sprint: ${l?u(l):"None"}">
                    ${l?`<span class="sprint-badge">${u(l)}</span>`:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" opacity="0.4"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>'}
                </button>
                <button class="issue-icon-btn estimate-btn" data-action="show-inline-dropdown" data-dropdown-type="estimate" data-issue-id="${m(e.id)}" title="${a?"Estimate outside current scale":`Estimate: ${o||"None"}`}">
                    ${o?`<span class="estimate-badge${a?" out-of-scale":""}">${o}</span>`:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" opacity="0.4"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'}
                </button>
                <span class="issue-date">${s}</span>
                <button class="issue-icon-btn assignee-btn" data-action="show-inline-dropdown" data-dropdown-type="assignee" data-issue-id="${m(e.id)}" title="${m(n||"Unassigned")}">
                    ${n?ht(t,"avatar-small"):'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>'}
                </button>
            </div>
        </div>
    `}function wt(e){const t={urgent:'<svg width="16" height="16" viewBox="0 0 16 16" class="priority-urgent"><rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor"/><text x="8" y="11.5" text-anchor="middle" fill="var(--bg-primary)" font-size="10" font-weight="bold">!</text></svg>',high:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-high"><rect x="1" y="3" width="3" height="12" rx="1"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',medium:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-medium"><rect x="1" y="6" width="3" height="9" rx="1" opacity="0.3"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',low:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-low"><rect x="1" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="6" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',no_priority:'<svg width="16" height="16" viewBox="0 0 16 16" class="priority-none"><line x1="3" y1="8" x2="13" y2="8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/><line x1="3" y1="11" x2="13" y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/></svg>'};return t[e]||t.no_priority}function pt(e){const t={backlog:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-backlog"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>',todo:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-todo"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',in_progress:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-progress"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 0 12" fill="currentColor"/></svg>',in_review:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-review"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 6 6 6 6 0 0 1-6 6" fill="currentColor"/></svg>',done:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-done"><circle cx="8" cy="8" r="6" fill="currentColor"/><path d="M5 8l2 2 4-4" stroke="var(--bg-primary)" stroke-width="1.5" fill="none"/></svg>',canceled:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-canceled"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" stroke-width="1.5"/></svg>'};return t[e]||t.backlog}ae({"toggle-group":(e,t)=>{if((e==null?void 0:e.type)==="keydown"){if(e.repeat)return;e.preventDefault()}h0(t.group)},"show-inline-dropdown":(e,t,n)=>{xd(e,t.dropdownType,t.issueId,n)},"navigate-issue":(e,t)=>{e.metaKey||e.ctrlKey||e.shiftKey||e.button===1||(e.preventDefault(),ge(t.issueId))}});const Lo=new Set(["image/png","image/jpeg","image/gif","image/webp"]),Rd={file:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',clip:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',remove:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>'},Ao=new Map,Bn=new Map;function jd(e){for(const t of e||[])t&&zs.test(t.id)&&Ao.set(t.id,t)}function Co(e){return String(e||"").split(";")[0].trim().toLowerCase()}function ug(e){let t=Bn.get(e);return t||(t={promise:null,url:null,type:null},Bn.set(e,t),t.promise=g.fetchAttachmentContent(e).then(n=>(t.type=Co(n.type),Bn.get(e)===t&&Lo.has(t.type)&&(t.url=URL.createObjectURL(n)),t)),t.promise.catch(()=>{Bn.get(e)===t&&Bn.delete(e)})),t.promise}function w0(e){const t=Bn.get(e);t!=null&&t.url&&URL.revokeObjectURL(t.url),Bn.delete(e)}function pg(){for(const e of[...Bn.keys()])document.querySelector(`img[data-attachment-id="${e}"]`)||w0(e)}function $0(e){return`/api/attachments/${e}/content`}function mg(e,t){const n=document.createElement("a");return n.className="attachment-link",n.href=$0(e),n.setAttribute("data-action","open-attachment"),n.setAttribute("data-attachment-ref",e),t&&n.setAttribute("data-filename",t),n.innerHTML=Rd.clip,n.append(` ${t||"Download attachment"}`),n}function k0(e,t){const n=document.createElement("span");n.className="attachment-unavailable";const i=(e==null?void 0:e.status)===410?"file no longer stored":(e==null?void 0:e.status)===404?"not found":"could not be loaded";return n.textContent=`${t||"Attachment"}: ${i}`,n}function Rr(e=document){var n;const t=e.querySelectorAll("img[data-attachment-id]:not([data-attachment-state])");for(const i of t){const s=i.getAttribute("data-attachment-id");if(!zs.test(s)){i.setAttribute("data-attachment-state","invalid");continue}const o=i.getAttribute("alt")||((n=Ao.get(s))==null?void 0:n.filename)||"",a=Ao.get(s);if(a&&!Lo.has(Co(a.content_type))){i.replaceWith(mg(s,a.filename||o));continue}i.setAttribute("data-attachment-state","loading"),ug(s).then(r=>{r.url?(i.src=r.url,i.setAttribute("data-attachment-state","loaded")):i.isConnected&&i.replaceWith(mg(s,o))},r=>{i.setAttribute("data-attachment-state","failed"),i.isConnected&&!i.closest(".attachment-thumb")&&i.replaceWith(k0(r,o))}).finally(qd)}}let Pd=!1;function qd(){Pd||(Pd=!0,queueMicrotask(()=>{Pd=!1,!(typeof document>"u")&&(Rr(document),pg())}))}let Nd=null;function _0(){Nd||typeof MutationObserver>"u"||!document.body||(Nd=new MutationObserver(qd),Nd.observe(document.body,{childList:!0,subtree:!0}),document.addEventListener("auxclick",H0),qd())}async function fg(e,t){try{const n=await g.fetchAttachmentContent(e),i=URL.createObjectURL(n),s=document.createElement("a");s.href=i,s.download=t||"attachment",s.rel="noopener",s.style.display="none",document.body.appendChild(s),s.click(),s.remove(),setTimeout(()=>URL.revokeObjectURL(i),1e4)}catch(n){I("download attachment",n)}}let Dn=null;function E0(){Dn==null||Dn.disconnect(),Dn=null;const e=document.getElementById("modal-overlay");!e||typeof MutationObserver>"u"||(Dn=new MutationObserver(()=>{var t;e.classList.contains("hidden")&&(Dn.disconnect(),Dn=null,(t=document.querySelector("#modal-content .attachment-viewer"))==null||t.remove(),pg())}),Dn.observe(e,{attributes:!0,attributeFilter:["class"]}))}function x0(e,t){var n,i;document.getElementById("modal-title").textContent=t||"Attachment",document.getElementById("modal-content").innerHTML=`
        <figure class="attachment-viewer">
            <img data-attachment-id="${m(e)}" alt="${m(t||"")}">
            <figcaption class="attachment-viewer-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-action="download-attachment" data-attachment-id="${m(e)}" data-filename="${m(t||"")}">Download</button>
            </figcaption>
        </figure>`,(n=document.querySelector(".modal"))==null||n.classList.add("modal-wide"),z(),E0(),(i=document.querySelector("#modal-content .attachment-viewer-actions button"))==null||i.focus(),Rr(document.getElementById("modal-content"))}async function I0(e,{filename:t="",contentType:n=""}={}){if(!zs.test(e||""))return;const i=Ao.get(e),s=t||(i==null?void 0:i.filename)||"";let o=Co(n||(i==null?void 0:i.content_type));if(!o)try{o=(await ug(e)).type}catch(a){I("open attachment",a);return}Lo.has(o)?x0(e,s):fg(e,s)}let ne=null;function Od(e){const t=Number(e)||0;return t<1024?`${t} B`:t<1024*1024?`${(t/1024).toFixed(t<10*1024?1:0)} KB`:`${(t/(1024*1024)).toFixed(1)} MB`}function S0(e,{userId:t,isAdmin:n}){return n!==!1||!!t&&e.uploader_id===t}function T0(e,t){const n=Lo.has(Co(e.content_type)),i=e.filename||"attachment",s=[Od(e.size),e.uploader_name||"Unknown",Be(e.created_at)].filter(Boolean).map(u).join(" · ");return`
        <li class="attachment-item">
            <button type="button" class="attachment-open" data-action="open-attachment" data-attachment-id="${m(e.id)}" data-filename="${m(i)}" data-content-type="${m(e.content_type||"")}" title="${n?"View":"Download"} ${m(i)}">
                <span class="attachment-thumb">${n?`<img data-attachment-id="${m(e.id)}" alt="">`:Rd.file}</span>
                <span class="attachment-name">${u(i)}</span>
                <span class="attachment-meta">${s}</span>
            </button>
            ${S0(e,t)?`<button type="button" class="attachment-delete" data-action="delete-attachment" data-attachment-id="${m(e.id)}" data-filename="${m(i)}" title="Delete" aria-label="Delete ${m(i)}">${Rd.remove}</button>`:""}
        </li>`}const hg=10*1024*1024,L0=/^(image\/|video\/|audio\/|font\/)|^application\/(zip|gzip|x-gzip|x-tar|x-7z-compressed|x-rar-compressed|vnd\.rar|x-bzip2|x-xz|java-archive|vnd\.android\.package-archive|x-msdownload|wasm)$/,A0=2*1024*1024;function C0(e){const t=(e==null?void 0:e.name)||"file",n=Co(e==null?void 0:e.type);return!e||e.size===0&&!n?`${t} is empty or a folder`:e.size>hg?`${t} is ${Od(e.size)}; the limit is ${Od(hg)}`:n&&!Lo.has(n)&&L0.test(n)?`${t} can't be attached: only PNG, JPEG, GIF, WebP, PDF or plain text`:null}const B0="Drop files here, or use Add. PNG, JPEG, GIF, WebP, PDF or text, up to 10 MB.";function gg(e,t){return e===null?'<p class="attachments-hint">Attachments could not be loaded.</p>':e.length?`<ul class="attachment-grid">${e.map(n=>T0(n,t)).join("")}</ul>`:`<p class="attachments-hint">${B0}</p>`}function D0(e,t,{userId:n=null,isAdmin:i=!1}={}){ne={issueId:e,attachments:t?[...t]:null,userId:n,isAdmin:i},jd(t||[]);const s=(t==null?void 0:t.length)||0;return`
        <section class="attachments${Array.isArray(t)&&!s?" is-empty":""}" id="issue-attachments" aria-label="Attachments" data-issue-id="${m(e)}">
            <div class="related-head">
                <h3 id="attachments-heading" tabindex="-1">Attachments <span class="section-count">${s||""}</span></h3>
                <label class="ticket-gate-text-btn attachments-add">
                    + Add
                    <input type="file" multiple class="sr-only" data-action="pick-attachments" data-issue-id="${m(e)}" aria-label="Attach files">
                </label>
            </div>
            <div class="attachments-status" role="status" aria-live="polite"></div>
            <div class="attachments-body">${gg(ne.attachments,{userId:n,isAdmin:i})}</div>
        </section>`}function Hd(e){const t=document.getElementById("issue-attachments");return t&&ne&&ne.issueId===e&&t.dataset.issueId===e?t:null}function Fd(e,t){var i;const n=(i=Hd(e))==null?void 0:i.querySelector(".attachments-status");n&&(n.textContent=t)}function vg(e){const t=Hd(e);if(!t)return;const{attachments:n,userId:i,isAdmin:s}=ne;t.querySelector(".section-count").textContent=n!=null&&n.length?String(n.length):"",t.classList.toggle("is-empty",Array.isArray(n)&&n.length===0);const o=t.querySelector(".attachments-body");o.innerHTML=gg(n,{userId:i,isAdmin:s}),Rr(o)}function M0(){if(typeof crypto<"u"&&typeof crypto.randomUUID=="function")return crypto.randomUUID();const e=crypto.getRandomValues(new Uint8Array(16));e[6]=e[6]&15|64,e[8]=e[8]&63|128;const t=[...e].map(n=>n.toString(16).padStart(2,"0")).join("");return`${t.slice(0,8)}-${t.slice(8,12)}-${t.slice(12,16)}-${t.slice(16,20)}-${t.slice(20)}`}const R0=e=>new Promise(t=>setTimeout(t,e)),bg={inFlightRetryMs:1e3,inFlightTries:3},yg=e=>{var t;return((t=e==null?void 0:e.detail)==null?void 0:t.error_code)==="idempotency_in_flight"};async function j0(e,t){const n=M0(),i=()=>g.uploadAttachment(e,t,{idempotencyKey:n});try{return await i()}catch(s){if(!(s!=null&&s.isNetworkError)||t.size>A0)throw s}for(let s=1;;s++)try{return await i()}catch(o){if(!yg(o)||s>=bg.inFlightTries)throw o;await R0(bg.inFlightRetryMs)}}async function P0(e){try{const t=await g.getAttachments(e);return jd(t),(ne==null?void 0:ne.issueId)===e&&(ne.attachments=[...t]),t}catch{return null}}let wg=Promise.resolve();function $g(e,t){const n=[...t||[]],i=wg.then(()=>q0(e,n));return wg=i.catch(()=>0),i}async function q0(e,t){if(!t.length)return 0;let n=0,i=!1;for(const[s,o]of t.entries()){const a=C0(o);if(a){_(a,"error");continue}Fd(e,t.length>1?`Uploading ${o.name} (${s+1} of ${t.length})…`:`Uploading ${o.name}…`);try{const r=await j0(e,o);n+=1,jd([r]),(ne==null?void 0:ne.issueId)===e&&ne.attachments&&(ne.attachments=[...ne.attachments.filter(l=>l.id!==r.id),r])}catch(r){r!=null&&r.isNetworkError||yg(r)?(i=!0,_(`${o.name} may not have been attached; the list shows what was`,"error")):I(`attach ${o.name}`,r)}}return(ne==null?void 0:ne.issueId)===e&&(i||n&&ne.attachments===null)&&await P0(e),vg(e),Fd(e,n?n===1?"1 file attached":`${n} files attached`:""),n&&_(n===1?"File attached":`${n} files attached`,"success"),n}async function N0(e,t){if(!zs.test(e||"")||!confirm(`Delete ${t||"this attachment"}? Comments that show it will show it as missing.`))return!1;try{await g.deleteAttachment(e)}catch(a){return I("delete attachment",a),!1}Ao.delete(e);const n=ne==null?void 0:ne.issueId,i=(ne==null?void 0:ne.attachments)||[],s=i.findIndex(a=>a.id===e);ne!=null&&ne.attachments&&(ne.attachments=i.filter(a=>a.id!==e)),vg(n);const o=Hd(n);if(o){const a=ne.attachments||[],r=a[Math.min(Math.max(s,0),a.length-1)],l=r?o.querySelector(`.attachment-open[data-attachment-id="${r.id}"]`):(o.classList.contains("is-empty")?document.querySelector('.sidebar-actions input[data-action="pick-attachments"]'):null)||o.querySelector("#attachments-heading");l==null||l.focus(),Fd(n,`${t||"Attachment"} deleted`)}return _("Attachment deleted","success"),!0}function O0(e,t,n){if(!e)return;const i=r=>{var l;return Array.from(((l=r.dataTransfer)==null?void 0:l.types)||[]).includes("Files")},s=r=>{var l;return(l=document.getElementById("issue-attachments"))==null?void 0:l.classList.toggle("is-dragover",r)};e.addEventListener("dragover",r=>{i(r)&&(r.preventDefault(),r.dataTransfer&&(r.dataTransfer.dropEffect="copy"),s(!0))},{signal:n}),e.addEventListener("dragleave",r=>{r.relatedTarget&&e.contains(r.relatedTarget)||s(!1)},{signal:n}),e.addEventListener("drop",r=>{i(r)&&(r.preventDefault(),s(!1),$g(t,r.dataTransfer.files))},{signal:n});const o=new AbortController;n==null||n.addEventListener("abort",()=>o.abort(),{once:!0});const a=()=>e.isConnected&&!e.closest(".hidden");for(const r of["dragover","drop"])document.addEventListener(r,l=>{var c,d;if(!a()){o.abort();return}!i(l)||l.defaultPrevented||e.contains(l.target)||(d=(c=l.target)==null?void 0:c.closest)!=null&&d.call(c,'input[type="file"]')||(l.preventDefault(),l.dataTransfer&&(l.dataTransfer.dropEffect="none"),r==="drop"&&s(!1))},{signal:o.signal})}const Ud=(e,t)=>e.type==="click"||e.type==="keydown"&&t.tagName!=="A"&&t.tagName!=="BUTTON";function kg(e){I0(e.dataset.attachmentId||e.dataset.attachmentRef,{filename:e.dataset.filename||e.getAttribute("alt")||"",contentType:e.dataset.contentType||""})}function H0(e){var n,i;if(e.button!==1)return;const t=(i=(n=e.target)==null?void 0:n.closest)==null?void 0:i.call(n,'[data-action="open-attachment"]');t&&(e.preventDefault(),kg(t))}ae({"open-attachment":(e,t,n)=>{Ud(e,n)&&(e.preventDefault(),kg(n))},"download-attachment":(e,t,n)=>{Ud(e,n)&&fg(t.attachmentId,t.filename)},"delete-attachment":(e,t,n)=>{Ud(e,n)&&N0(t.attachmentId,t.filename)},"pick-attachments":(e,t,n)=>{if(e.type!=="change")return;const i=[...n.files||[]];n.value="",$g(t.issueId,i)}});const Xi={check:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>',ring:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="12" cy="12" r="8"/></svg>',link:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>'};function Mn(e){return!!(e&&e.attestation&&!e.attestation.approved_at)}function Bo(e){return!!(e&&e.approval_mode==="gate"&&!e.attestation)}function Gd(e){const t=e&&e.last_rejection;return t&&!t.superseded_at?t:null}function jr(e){return Bo(e)&&!!Gd(e)}function Pr(e,{canAct:t=!1}={}){const n=e&&e.pending_rituals||[],i=e&&e.completed_rituals||[],s=[],o=[];for(const a of n)((Mn(a)||Bo(a)&&!jr(a))&&t?s:o).push(a);return{needsYou:s,waiting:o,done:i,total:n.length+i.length}}function zd(e,t,n){return e===1?t:n}function Do(e){return Mn(e)?"Review":jr(e)?"Ask again for":Bo(e)?"Sign off on":Gd(e)?"Re-attest":"Attest"}function Vd(e,t){return Mn(e)?"an admin":Bo(e)&&!jr(e)?"a person":t||"the assignee"}function F0(e){return e&&e.trigger==="ticket_claim"?"needed to start":"needed to close"}function _g(e,t){return`<div class="ticket-gate-kicker">Waiting on ${u(e)}<span class="ticket-gate-when"> · ${F0(t)}</span></div>`}function Eg(e){const t=e&&e.artifact_ref;if(!t||typeof t!="string")return"";if(/^https?:\/\//i.test(t))return`<a class="ticket-gate-artifact" href="${m(t)}" target="_blank" rel="noopener noreferrer">${Xi.link}${u(t.replace(/^https?:\/\//i,""))}</a>`;const n=`/document/${encodeURIComponent(t)}`;return`<a class="ticket-gate-artifact" href="${m(n)}" data-action="open-gate-document" data-document-id="${m(t)}">${Xi.link}Linked document</a>`}function xg(e){const t=e.attestation;return t?`
        <div class="ticket-gate-attestation">
            <div class="ticket-gate-by">${u(t.attested_by_name||"Someone")} attested ${u(Be(t.attested_at))}</div>
            ${t.note?`<div class="ticket-gate-note markdown-body">${vt(t.note)}</div>`:""}
            ${Eg(t)}
        </div>`:""}function Ig(e){const t=u(e.rejected_by_name||"Someone"),n=e.rejected_at?` ${u(Be(e.rejected_at))}`:"";return`${t} sent it back${n}: “${u(e.note||"")}”`}function Kd(e){const t=e&&e.last_rejection;return!t||!t.superseded_at||!Mn(e)?"":`<div class="ticket-gate-earlier">Sent back before: ${Ig(t)}</div>`}const Ji=(e,t)=>`data-ritual-id="${m(e.id)}" data-issue-id="${m(t)}" data-ritual-name="${m(e.name)}"`;function U0(e,t){const n=`<button type="button" class="ticket-gate-text-btn" data-action="reject-ticket-ritual" ${Ji(e,t)}>Send back…</button>`;return Mn(e)?`
            <button type="button" class="btn btn-primary" data-action="approve-ticket-ritual" ${Ji(e,t)}>Approve</button>
            ${n}`:`
        <button type="button" class="btn btn-primary" data-action="complete-ticket-ritual" ${Ji(e,t)} data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Sign off</button>
        ${n}`}function G0(e,t,n){return jr(e)?n?`<button type="button" class="ticket-gate-text-btn" data-action="complete-ticket-ritual" ${Ji(e,t)} data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Sign off anyway</button>`:"":Mn(e)||Bo(e)?"":e.note_required||e.artifact?`<button type="button" class="ticket-gate-text-btn" data-action="attest-ticket-ritual-modal" ${Ji(e,t)} data-ritual-prompt="${m(e.prompt||"")}" data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Attest it yourself…</button>`:`<button type="button" class="ticket-gate-text-btn" data-action="attest-ticket-ritual" ${Ji(e,t)}>Attest it yourself</button>`}function Sg(e,t){if(e.length===0)return"";const[n,...i]=e,s=i.length?`, and ${i.length} more`:"";return`<div class="ticket-gate-then">${t}: ${u(Do(n).toLowerCase())} <b>${u(n.name)}</b>${s}.</div>`}function Wd(e,t){const{needsYou:n,waiting:i,done:s,total:o}=e,a=(l,c,d,p)=>`<li class="${c}"><span class="ticket-gate-li-ic">${l}</span><span class="ticket-gate-li-name">${u(d)}</span><span class="ticket-gate-li-who">${u(p)}</span></li>`,r=[...s.map(l=>{var c;return a(Xi.check,"done",l.name,(c=l.attestation)!=null&&c.attested_by_name?`by ${l.attestation.attested_by_name}`:"done")}),...n.map(l=>a(Xi.ring,"you",l.name,"waiting on you")),...i.map(l=>a(Xi.ring,"",l.name,`waiting on ${Vd(l,t)}`))];return`
        <details class="ticket-gate-list">
            <summary>${s.length} of ${o} ${zd(o,"ritual","rituals")} done</summary>
            <ul>${r.join("")}</ul>
        </details>`}function z0(e,{canAct:t=!1}={}){const{needsYou:n,waiting:i}=Pr(e,{canAct:t});return n[0]||i[0]||null}function V0(e,{canAct:t=!1,assigneeName:n=null}={}){const{needsYou:i,waiting:s,total:o}=Pr(e,{canAct:t});if(o===0)return"";const a=i[0]||s[0];return a?`Waiting on ${i.length?"you":Vd(a,n)}: ${Do(a).toLowerCase()} ${a.name}.`:`All ${o} ${zd(o,"ritual","rituals")} done.`}function K0(e,t,{canAct:n=!1,assigneeName:i=null}={}){const s=Pr(e,{canAct:n}),{needsYou:o,waiting:a,total:r}=s;if(r===0)return"";if(o.length===0&&a.length===0)return`
            <section class="ticket-gate clear" aria-label="Rituals" tabindex="-1">
                <span class="ticket-gate-clear-ic">${Xi.check}</span>
                ${Wd(s,i).replace(/<summary>[^<]*<\/summary>/,`<summary>All ${r} ${zd(r,"ritual","rituals")} done</summary>`)}
            </section>`;if(o.length>0){const p=o[0];return`
            <section class="ticket-gate you" aria-label="Rituals" tabindex="-1" data-ritual-id="${m(p.id)}">
                ${_g("you",p)}
                <h2 class="ticket-gate-step">${u(Do(p))} <b>${u(p.name)}</b></h2>
                ${p.prompt?`<div class="ticket-gate-asks markdown-body">${vt(p.prompt)}</div>`:""}
                ${xg(p)}
                ${Kd(p)}
                <div class="ticket-gate-actions">${U0(p,t)}</div>
                ${Sg([...o.slice(1),...a],"Then")}
                ${Wd(s,i)}
            </section>`}const l=a[0],c=l.attestation?null:Gd(l),d=G0(l,t,n);return`
        <section class="ticket-gate waiting" aria-label="Rituals" tabindex="-1" data-ritual-id="${m(l.id)}">
            ${_g(Vd(l,i),l)}
            <h2 class="ticket-gate-step">${u(Do(l))} <b>${u(l.name)}</b></h2>
            ${c?`<div class="ticket-gate-asks">${Ig(c)}</div>`:l.prompt?`<div class="ticket-gate-asks markdown-body">${vt(l.prompt)}</div>`:""}
            ${xg(l)}
            ${Kd(l)}
            ${d?`<div class="ticket-gate-actions">${d}</div>`:""}
            ${Sg(a.slice(1),"After that")}
            ${Wd(s,i)}
        </section>`}function W0(e,{canAct:t=!1}={}){const{needsYou:n}=Pr(e,{canAct:t});if(n.length===0)return"";const i=n[0],s=n.length>1?`<span class="ticket-gate-sticky-more"> and ${n.length-1} more</span>`:"";return`
        <span class="ticket-gate-sticky-text">Waiting on you: ${u(Do(i).toLowerCase())} <b>${u(i.name)}</b>${s}</span>
        <button type="button" class="ticket-gate-text-btn accent" data-action="scroll-to-ticket-gate">Go to it ↑</button>`}const Tg={doc:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',remove:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'},Lg=(e,t,n)=>`<a href="/issue/${encodeURIComponent(t)}" class="related-link" data-action="navigate-issue" data-issue-id="${m(e)}" data-identifier="${m(t)}"><span class="related-id">${u(t)}</span><span class="related-title">${u(n)}</span></a>`;function Y0(e){return e.relation_type==="blocked_by"||e.relation_type==="blocks"&&e.direction==="incoming"?"Blocked by":e.relation_type==="blocks"?"Blocks":e.relation_type==="duplicates"?e.direction==="incoming"?"Duplicated by":"Duplicates":"Related"}const Ag={"Blocked by":0,"Sub-issue":1,Blocks:2,Duplicates:3,"Duplicated by":3,Related:4,Document:5},Q0=e=>`<a href="/document/${encodeURIComponent(e.id)}" class="related-link" data-action="open-linked-document" data-document-id="${m(e.id)}"><span class="related-title">${u(e.title||"Untitled")}</span></a>`;function Z0(e,t=[],n=[],{formatEstimate:i=null,documents:s=[]}={}){const o=r=>r.estimate==null?"":` · ${u(i?i(r.estimate,r.project_id||e.project_id):`${r.estimate} pts`)}`,a=[...(t||[]).map(r=>({kind:"Sub-issue",html:`
                <li class="related-row">
                    <span class="related-status">${pt(r.status)}</span>
                    ${Lg(r.id,r.identifier,r.title)}
                    <span class="related-kind">Sub-issue${o(r)}</span>
                </li>`})),...(n||[]).map(r=>{const l=Y0(r);return{kind:l,html:`
                <li class="related-row">
                    <span class="related-status">${pt(r.related_issue_status)}</span>
                    ${Lg(r.related_issue_id,r.related_issue_identifier,r.related_issue_title)}
                    <span class="related-kind${l==="Blocked by"?" blocked":""}">${l}</span>
                    <button type="button" class="related-remove" data-action="remove-relation" data-issue-id="${m(e.id)}" data-relation-id="${m(r.id)}" title="Remove link" aria-label="Remove link to ${m(r.related_issue_identifier)}">${Tg.remove}</button>
                </li>`}}),...(s||[]).map(r=>({kind:"Document",html:`
                <li class="related-row">
                    <span class="related-status">${Tg.doc}</span>
                    ${Q0(r)}
                    <span class="related-kind">Document</span>
                </li>`}))].sort((r,l)=>Ag[r.kind]-Ag[l.kind]);return`
        <section class="related-work" aria-label="Related work">
            <div class="related-head">
                <h3>Related work</h3>
                <details class="related-add">
                    <summary class="ticket-gate-text-btn">+ Add</summary>
                    <div class="related-add-menu">
                        <button type="button" data-action="show-create-sub-issue-modal" data-issue-id="${m(e.id)}" data-project-id="${m(e.project_id)}">Sub-issue</button>
                        <button type="button" data-action="show-add-relation-modal" data-issue-id="${m(e.id)}">Link an issue</button>
                    </div>
                </details>
            </div>
            ${a.length?`<ul class="related-list">${a.map(r=>r.html).join("")}</ul>`:""}
            ${s===null?'<p class="related-note">Linked documents could not be loaded.</p>':""}
        </section>`}const X0=e=>e&&e.is_agent?` title="${m(e.owner_name?`AI agent of ${e.owner_name}`:"AI agent")}"`:"";function J0(e){return`
        <li class="comment timeline-comment">
            <div class="comment-avatar">${u((e.author_name||"U").charAt(0).toUpperCase())}</div>
            <div class="comment-body">
                <div class="comment-header">
                    <span class="comment-author"${X0(e.author)}>${u(e.author_name||"User")}</span>
                    <span class="comment-date">${u(Be(e.created_at))}</span>
                </div>
                <div class="comment-content markdown-body">${ji(e.content).trim()}</div>
            </div>
        </li>`}const Cg=(e,t,n=!1)=>`<details class="timeline-note"${n?" open":""}><summary>${e}</summary><div class="markdown-body comment-content">${ji(t).trim()}</div></details>`;function eI(e,{formatText:t,formatActor:n,gateShowsIt:i,awaitingReview:s}){let o,a="",r="";return e.activity_type==="ritual_attested"?(o=`Attested <b>${u(e.field_name||"a ritual")}</b>`,i?a=' · <button type="button" class="ticket-gate-text-btn accent" data-action="scroll-to-ticket-gate">waiting for review ↑</button>':(s&&(a=" · waiting for review"),e.new_value&&(r=Cg("Note",e.new_value)))):e.activity_type==="ritual_rejected"?(o=`Sent back <b>${u(e.field_name||"a ritual")}</b>`,e.new_value&&(r=Cg("Reason",e.new_value,!0))):o=t(e),`
        <li class="timeline-event${e.activity_type==="ritual_rejected"?" sent-back":""}">
            <span class="timeline-dot" aria-hidden="true"></span>
            <div class="timeline-event-body">
                <span class="timeline-text">${o}</span>${a}
                <span class="timeline-meta">· ${u(n(e))} · ${u(Be(e.created_at))}</span>
                ${r}
            </div>
        </li>`}function tI(e,t){const n=new Set((e||[]).filter(s=>s.activity_type==="ritual_attested").map(s=>s.field_name));return[...t&&t.pending_rituals||[],...t&&t.completed_rituals||[]].filter(s=>s.attestation&&!n.has(s.name)).map(s=>({activity_type:"ritual_attested",field_name:s.name,new_value:s.attestation.note||null,user_name:s.attestation.attested_by_name||null,user:s.attestation.attester||null,created_at:s.attestation.attested_at}))}function nI(e){const t=[];let n=[];const i=()=>{n.length>1?t.push(`<li class="timeline-run"><details><summary>${n.length} updates</summary><ol class="timeline timeline-run-list">${n.join("")}</ol></details></li>`):t.push(...n),n=[]};for(const s of e)s.fold?n.push(s.html):(i(),t.push(s.html));return i(),t.join("")}function iI({comments:e=[],activities:t=[],ritualStatus:n=null,gateRitualName:i=null,activitiesTruncated:s=!1,commentsLoadFailed:o=!1,issueId:a},r){const l=new Set((n&&n.pending_rituals||[]).filter(h=>h.attestation&&!h.attestation.approved_at).map(h=>h.name)),c=[...t||[],...tI(t,n)],d=new Map;for(const h of c){if(h.activity_type!=="ritual_attested"||!l.has(h.field_name))continue;const v=d.get(h.field_name);(!v||new Date(h.created_at)>new Date(v.created_at))&&d.set(h.field_name,h)}const p=[...(e||[]).map(h=>({at:h.created_at,html:J0(h),fold:!1})),...c.filter(h=>h.activity_type!=="commented").map(h=>{const v=d.get(h.field_name)===h;return{at:h.created_at,html:eI(h,{...r,awaitingReview:v,gateShowsIt:v&&h.field_name===i}),fold:!v&&h.activity_type!=="ritual_rejected"}})].sort((h,v)=>new Date(h.at)-new Date(v.at)),f=(e||[]).length;return`
        <section class="issue-detail-section ticket-timeline" id="comments-section" aria-label="Comments and activity">
            <h3>Activity${f?` <span class="section-count">· ${f} ${f===1?"comment":"comments"}</span>`:""}</h3>
            ${o?`
                <div class="comments-error">
                    Comments failed to load.
                    <button type="button" class="btn btn-secondary btn-sm" data-action="retry-issue-comments" data-issue-id="${m(a)}">Retry</button>
                </div>`:""}
            ${s?'<div class="timeline-truncated">Older activity is not shown.</div>':""}
            ${p.length?`<ol class="timeline comments-list">${nI(p)}</ol>`:o?"":'<div class="comments-empty">No comments yet</div>'}
        </section>`}async function Bg(e){try{const t=await g.getIssue(e),n=await g.getSprints(t.project_id),s=Ci(t.project_id).map(a=>`
            <option value="${a.value===null?"":a.value}" ${t.estimate===a.value?"selected":""}${a.value===0?` title="${m(Sc)}"`:""}>${u(a.label)}</option>
        `).join("");document.getElementById("modal-title").textContent="Edit Issue",document.getElementById("modal-content").innerHTML=`
            <form data-action="update-issue" data-issue-id="${m(e)}">
                <div class="form-group">
                    <label for="edit-issue-title">Title</label>
                    <input type="text" id="edit-issue-title" value="${m(t.title)}" required>
                </div>
                <div class="form-group">
                    <label for="edit-issue-description">Description</label>
                    <div id="edit-issue-description-draft-warning" class="description-draft-warning hidden"></div>
                    <textarea id="edit-issue-description">${u(t.description||"")}</textarea>
                </div>
                <div class="form-group">
                    <label for="edit-issue-status">Status</label>
                    <select id="edit-issue-status" data-original="${m(t.status)}">
                        <option value="backlog" ${t.status==="backlog"?"selected":""}>Backlog</option>
                        <option value="todo" ${t.status==="todo"?"selected":""}>Todo</option>
                        <option value="in_progress" ${t.status==="in_progress"?"selected":""}>In Progress</option>
                        <option value="in_review" ${t.status==="in_review"?"selected":""}>In Review</option>
                        <option value="done" ${t.status==="done"?"selected":""}>Done</option>
                        <option value="canceled" ${t.status==="canceled"?"selected":""}>Canceled</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="edit-issue-priority">Priority</label>
                    <select id="edit-issue-priority">
                        <option value="no_priority" ${t.priority==="no_priority"?"selected":""}>No Priority</option>
                        <option value="low" ${t.priority==="low"?"selected":""}>Low</option>
                        <option value="medium" ${t.priority==="medium"?"selected":""}>Medium</option>
                        <option value="high" ${t.priority==="high"?"selected":""}>High</option>
                        <option value="urgent" ${t.priority==="urgent"?"selected":""}>Urgent</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="edit-issue-type">Type</label>
                    <select id="edit-issue-type">
                        <option value="task" ${t.issue_type==="task"?"selected":""}>Task</option>
                        <option value="bug" ${t.issue_type==="bug"?"selected":""}>Bug</option>
                        <option value="feature" ${t.issue_type==="feature"?"selected":""}>Feature</option>
                        <option value="chore" ${t.issue_type==="chore"?"selected":""}>Chore</option>
                        <option value="docs" ${t.issue_type==="docs"?"selected":""}>Docs</option>
                        <option value="tech_debt" ${t.issue_type==="tech_debt"?"selected":""}>Tech Debt</option>
                        <option value="refactor" ${t.issue_type==="refactor"?"selected":""}>Refactor</option>
                        <option value="epic" ${t.issue_type==="epic"?"selected":""}>Epic</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="edit-issue-estimate">Estimate</label>
                    <select id="edit-issue-estimate">
                        ${s}
                    </select>
                </div>
                <div class="form-group">
                    <label for="edit-issue-sprint">Sprint</label>
                    <select id="edit-issue-sprint">
                        <option value="">No Sprint</option>
                        ${n.filter(a=>a.status!=="completed").map(a=>`
                            <option value="${a.id}" ${t.sprint_id===a.id?"selected":""}>${u(a.name)}</option>
                        `).join("")}
                    </select>
                </div>
                <button type="submit" class="btn btn-primary">Update Issue</button>
            </form>
        `,z();const o=document.getElementById("edit-issue-description");if(o){const a=_i(e);let r=!1;const l=t.description||"";if(a&&a===l)kn(e,null),Xd(e);else if(a){const c=bm(e),d=document.getElementById("edit-issue-description-draft-warning");c!==null&&c===l?(o.value=a,d&&(d.textContent="Restored your unsaved description draft.",d.classList.remove("hidden"))):(r=!0,o.readOnly=!0,o.classList.add("field-locked"),d&&(o.setAttribute("aria-describedby",d.id),d.textContent="You have an unsaved description draft that was not written against the current description. Review it in the description editor on the issue page; until then the description can't be edited here. Other fields can.",d.classList.remove("hidden")))}r||bc("the description"),o.addEventListener("input",()=>{if(r)return;const c=o.value;c!==(t.description||"")?kn(e,c,t.description||""):kn(e,null),Xd(e)})}}catch(t){I("load issue",t)}}async function sI(e,t){try{const n=document.getElementById("edit-issue-title"),i=document.getElementById("edit-issue-description"),s=document.getElementById("edit-issue-status"),o=document.getElementById("edit-issue-priority"),a=document.getElementById("edit-issue-type"),r=document.getElementById("edit-issue-estimate"),l=document.getElementById("edit-issue-sprint");if(!n||!s||!o||!a)throw new Error("Required form fields not found");const c={title:n.value,description:i?i.value:"",priority:o.value,issue_type:a.value,estimate:r&&r.value?parseInt(r.value):null,sprint_id:l&&l.value?l.value:null};(!s.dataset.original||s.value!==s.dataset.original)&&(c.status=s.value);const d=await g.updateIssue(t,c);_i(t)===c.description&&kn(t,null),F(),await ge(t),_("Issue updated!","success"),_o(d)}catch(n){I("update issue",n)}}async function oI(e){if(confirm("Are you sure you want to delete this issue?"))try{await g.deleteIssue(e),await zt(),await bt(),H("issues"),_("Issue deleted!","success")}catch(t){I("delete issue",t)}}ae({"update-issue":(e,t)=>{sI(e,t.issueId)}});const aI=1,rI={bold:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/></svg>',italic:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="19" y1="5" x2="10" y2="5"/><line x1="14" y1="19" x2="5" y2="19"/><line x1="15" y1="5" x2="9" y2="19"/></svg>',code:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',link:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',bulletList:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg>',blockquote:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="5" y1="5" x2="5" y2="19"/><line x1="10" y1="8" x2="19" y2="8"/><line x1="10" y1="12" x2="19" y2="12"/><line x1="10" y1="16" x2="16" y2="16"/></svg>'},lI=[["bold","Bold"],["italic","Italic"],["code","Code"],["link","Link"],["bulletList","Bulleted list"],["blockquote","Quote"]],cI="This comment uses markdown the editor would change, so it stays as markdown.";let es=null;function dI(){const e=document.querySelector('meta[name="chaotic-version"]'),t=e?e.getAttribute("data-editor"):"";return`/static/js/editor.bundle.js${!!t&&/^[0-9a-f]{8}$/.test(t)?`?v=${t}`:""}`}function qr(e){return e&&e.API_VERSION===aI?e:null}function uI(){const e=qr(window.ChaoticEditor);return e?Promise.resolve(e):es||(es=new Promise((t,n)=>{const i=document.createElement("script");i.src=dI(),i.async=!0,i.onload=()=>{const s=qr(window.ChaoticEditor);s?t(s):n(new Error("editor bundle is a different version"))},i.onerror=()=>{i.remove(),n(new Error("editor bundle failed to load"))},document.head.appendChild(i)}).then(t=>(es=null,t),t=>{throw es=null,t}),es)}const ts=new Map;function pI(e,{signal:t,mentionContext:n={},placeholder:i="",restore:s=null}={}){const o=document.getElementById(e);if(!o||o.dataset.richComposer==="true")return null;o.dataset.richComposer="true";const a=o.closest("form"),r={textarea:o,form:a,editor:null,api:null,wrapper:null,toolbar:null,note:null,mode:"markdown",syncing:!1,composing:!1,pendingApi:null,destroyed:!1,mentionContext:n,placeholder:i||o.getAttribute("placeholder")||"",start:null};return ts.set(e,r),mI(r,t),o.addEventListener("compositionstart",()=>{r.composing=!0},{signal:t}),o.addEventListener("compositionend",()=>{if(r.composing=!1,r.pendingApi){const l=r.pendingApi;r.pendingApi=null,Yd(r,l,{focus:document.activeElement===o})}},{signal:t}),r.start=({focus:l=!1,restoreTo:c=null}={})=>{if(r.editor||r.destroyed||t$()==="markdown")return;const d=qr(window.ChaoticEditor);if(d){Yd(r,d,{focus:l,restore:c});return}uI().then(p=>{if(!(r.destroyed||r.editor||!p)){if(r.composing){r.pendingApi=p;return}Yd(r,p,{focus:l||document.activeElement===o})}}).catch(()=>{})},o.addEventListener("focus",()=>r.start(),{signal:t}),Zd(r,"markdown",{}),qr(window.ChaoticEditor)&&r.start({restoreTo:s}),a==null||a.addEventListener("focusin",()=>a.classList.add("composer-active"),{signal:t}),a==null||a.addEventListener("focusout",l=>{!a.contains(l.relatedTarget)&&!o.value&&a.classList.remove("composer-active")},{signal:t}),s&&(a==null||a.classList.add("composer-active")),o.addEventListener("input",()=>{var l,c;if(!(r.syncing||r.mode!=="rich"||!r.editor)){if(!r.api.roundTripsCleanly(r.editor,o.value,ji)){Qd(r,{focus:!0,refused:!0});return}r.editor.commands.setContent(o.value,{contentType:"markdown",emitUpdate:!1}),r.editor.commands.focus("end"),(c=(l=r.wrapper).scrollIntoView)==null||c.call(l,{behavior:"smooth",block:"nearest"})}},{signal:t}),t==null||t.addEventListener("abort",()=>gI(e,r)),r}function mI(e,t){const{textarea:n,form:i}=e,s=document.createElement("div");s.className="toolbar rich-composer-toolbar",s.setAttribute("role","toolbar"),s.setAttribute("aria-label","Formatting"),s.innerHTML=`${lI.map(([r,l])=>`<button type="button" class="icon-btn" data-tool="${r}" title="${l}" aria-label="${l}" aria-pressed="false" tabindex="-1">${rI[r]}</button>`).join("")}
        <span class="toolbar-spacer"></span>
        <button type="button" class="btn-link rich-mode-toggle" data-tool="mode" aria-pressed="false" tabindex="0">Markdown</button>`;const o=document.createElement("div");o.className="rich-composer-note",o.setAttribute("role","status"),o.hidden=!0,s.addEventListener("mousedown",r=>{r.target.closest("button")&&r.preventDefault()},{signal:t}),s.addEventListener("click",r=>{const l=r.target.closest("button[data-tool]");if(l){if(l.dataset.tool==="mode"){e.mode==="rich"?Qd(e,{focus:!0,remember:!0}):Dg(e,{focus:!0});return}if(!(!e.editor||e.mode!=="rich")){if(l.dataset.tool==="link"){const c=e.editor.getAttributes("link").href||"",d=window.prompt("Link URL (leave empty to remove the link)",c);if(d===null){e.editor.commands.focus();return}e.api.COMMANDS.link(e.editor,d)||_("That link can’t be added. Use an http, https or mailto address.","error")}else e.api.COMMANDS[l.dataset.tool](e.editor);Nr(e)}}},{signal:t}),s.addEventListener("keydown",r=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(r.key))return;const l=[...s.querySelectorAll("button")].filter(p=>!p.disabled&&!p.hidden),c=l.indexOf(document.activeElement);if(c<0||!l.length)return;r.preventDefault();const d=r.key==="Home"?0:r.key==="End"?l.length-1:(c+(r.key==="ArrowRight"?1:-1)+l.length)%l.length;l.forEach(p=>{p.tabIndex=-1}),l[d].tabIndex=0,l[d].focus()},{signal:t});const a=i==null?void 0:i.querySelector(".comment-box-foot");a?(a.prepend(s),i.append(o),i.classList.add("has-rich-composer")):i?(i.append(s,o),i.classList.add("has-rich-composer")):(n.insertAdjacentElement("afterend",s),s.insertAdjacentElement("afterend",o)),e.toolbar=s,e.note=o}function Yd(e,t,{focus:n=!1,restore:i=null}={}){fI(e,t)&&(Dg(e,{focus:n||!!i,remember:!1}),i&&e.mode==="rich"&&hI(e,i))}function fI(e,t){const{textarea:n,form:i}=e,s=document.createElement("div");s.className="rich-composer",s.hidden=!0,n.insertAdjacentElement("beforebegin",s);try{e.editor=t.createEditor({element:s,markdown:"",placeholder:e.placeholder,getMentionItems:o=>Ff(o,e.mentionContext),getDocumentItems:async o=>(await Nf(o)).map(a=>({...a,href:Pf(a.id)})),onUpdate:o=>{e.syncing=!0,n.value=o,n.dispatchEvent(new Event("input",{bubbles:!0})),e.syncing=!1,Nr(e)},onSubmit:()=>i==null?void 0:i.requestSubmit(),onEscape:()=>e.editor.commands.blur()})}catch{return s.remove(),e.editor=null,!1}return e.wrapper=s,e.api=t,e.editor.on("selectionUpdate",()=>Nr(e)),!0}function Dg(e,{focus:t=!1,remember:n=!0}={}){if(n&&km("rich"),!e.editor){e.start({focus:t});return}if(!e.api.roundTripsCleanly(e.editor,e.textarea.value,ji)){Qd(e,{focus:t,refused:!0});return}e.editor.commands.setContent(e.textarea.value||"",{contentType:"markdown",emitUpdate:!1}),Zd(e,"rich",{focus:t})}function Qd(e,{focus:t=!1,remember:n=!1,refused:i=!1}={}){n&&km("markdown"),Zd(e,"markdown",{focus:t,refused:i})}function Zd(e,t,{focus:n=!1,refused:i=!1}={}){const{textarea:s,editor:o,wrapper:a,toolbar:r,note:l}=e,c=t==="rich"&&!!o;e.mode=c?"rich":"markdown",s.hidden=c,a&&(a.hidden=!c),r.classList.toggle("markdown-mode",!c);const d=r.querySelector(".rich-mode-toggle");d.setAttribute("aria-pressed",String(!c)),d.title=c?"Write raw markdown":"Back to the formatted editor",l.hidden=!i,l.textContent=i?cI:"",n&&(c?o.commands.focus("end"):(s.focus(),s.setSelectionRange(s.value.length,s.value.length))),Nr(e)}function Nr(e){if(!e.toolbar)return;const t=!!e.editor&&e.mode==="rich",n=t?e.api.activeMarks(e.editor):{};e.toolbar.querySelectorAll(".icon-btn[data-tool]").forEach(o=>{const a=!!n[o.dataset.tool];o.setAttribute("aria-pressed",String(a)),o.classList.toggle("is-active",a),o.disabled=!t,o.hidden=!t});const i=[...e.toolbar.querySelectorAll("button")],s=i.filter(o=>!o.disabled&&!o.hidden);s.some(o=>o.tabIndex===0)||(i.forEach(o=>{o.tabIndex=-1}),(s[0]||i.at(-1)).tabIndex=0)}function hI(e,{from:t,to:n}){const i=e.editor.state.doc.content.size,s=o=>Math.max(1,Math.min(o,i));try{e.editor.chain().focus().setTextSelection({from:s(t),to:s(n)}).run()}catch{e.editor.commands.focus("end")}}function gI(e,t){t.destroyed=!0,t.editor&&t.editor.destroy(),t.editor=null,document.querySelectorAll(".rich-mention-suggestions").forEach(n=>n.remove()),ts.get(e)===t&&ts.delete(e)}function vI(e){var i,s,o;const t=ts.get(e);if(t&&t.editor&&t.mode==="rich")return t.editor.commands.focus("end"),(s=(i=t.wrapper).scrollIntoView)==null||s.call(i,{behavior:"smooth",block:"nearest"}),!0;const n=document.getElementById(e);return n?(n.focus(),(o=n.scrollIntoView)==null||o.call(n,{behavior:"smooth",block:"nearest"}),!0):!1}function bI(e){const t=ts.get(e);if(!t||!t.editor||t.mode!=="rich"||!t.editor.isFocused)return null;const{from:n,to:i}=t.editor.state.selection;return{from:n,to:i}}function yI(){for(const e of ts.values())if(e.editor&&(e.editor.view.composing||e.editor.isFocused&&document.querySelector(".rich-mention-suggestions:not([hidden])")))return!0;return!1}function Mg(e){return e?'<span class="draft-indicator" title="Unsaved draft">Draft</span><span class="sr-only">: edit description (unsaved draft)</span>':'Edit<span class="sr-only"> description</span>'}function Xd(e){const t=!!_i(e);document.querySelectorAll(".description-edit-btn[data-issue-id]").forEach(n=>{n.dataset.issueId===e&&n.classList.contains("has-draft")!==t&&(n.classList.toggle("has-draft",t),n.innerHTML=Mg(t))})}let Jd=!1,eu=!1,Or=null,Mo=null,Ro=null,Hr=null,tu=!1,Fr=null;function nu(e=null){tu=!0,e&&(Fr=e)}function Rg(e){return{created:"✨",updated:"✏️",status_changed:"🔄",priority_changed:"⚡",assigned:"👤",unassigned:"👤",commented:"💬",labeled:"🏷️",unlabeled:"🏷️",moved_to_sprint:"🏃",removed_from_sprint:"🏃",doc_created:"📄",doc_updated:"📝",doc_deleted:"🗑️",doc_commented:"💬",ritual_attested:"✅",ritual_rejected:"⛔",ritual_approved:"✅",intent_opened:"🚦",intent_cleared:"🔓",intent_canceled:"✖️",lease_expired:"⌛",email_delivery_failed:"⚠️",moved:"📦"}[e]||"•"}function Ur(e){return e.user_name||e.user_email||"Unknown"}const iu=e=>String(e||"").toLowerCase()==="claim"?"start":"close";function wI(e,t){var i,s;if(!e)return null;const n=(t==null?void 0:t(e))||((i=co(e))==null?void 0:i.identifier)||((s=(te()||[]).find(o=>o.id===e))==null?void 0:s.identifier);return n?`<strong>${u(n)}</strong>`:null}function su(e,t){var o,a;const n=((o=co(t.issue_id))==null?void 0:o.project_id)||((a=pe())==null?void 0:a.project_id),i=Number(e);if(Number.isNaN(i))return String(e);const s=_n(i,n);return s==="1 points"?"1 point":s}function $I(e){const t=new Date(String(e).replace(" ","T"));return Number.isNaN(t.getTime())?String(e):t.toLocaleDateString(void 0,{timeZone:"UTC"})}function kI(e,t,n){const{field_name:i,old_value:s,new_value:o}=e,a=r=>r!=null&&r!=="";switch(i){case"parent_id":{if(!a(o))return"Removed from its parent issue";const r=wI(o,n);return r?`Moved under ${r}`:"Moved under another issue"}case"title":{if(!a(o))return"Renamed";const r=o.length>100?`${o.substring(0,100)}...`:o;return`Renamed to <strong>${u(r)}</strong>`}case"description":return a(o)?a(s)?"Edited the description":"Added a description":"Removed the description";case"estimate":return a(o)?a(s)?`Changed the estimate from <strong>${u(su(s,e))}</strong> to <strong>${u(su(o,e))}</strong>`:`Estimated at <strong>${u(su(o,e))}</strong>`:"Removed the estimate";case"due_date":return a(o)?`Set the due date to <strong>${u($I(o))}</strong>`:"Removed the due date";default:{const r=t[i]||String(i).replace(/_id$/,"").replace(/_/g," ").trim();return`Updated ${u(r)}`}}}function Gr(e,t={}){const n={status:"status",priority:"priority",assignee_id:"assignee",sprint_id:"sprint",title:"title",description:"description",estimate:"estimate"};switch(e.activity_type){case"created":return"Created issue";case"commented":{const i=e.new_value?u(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"",s=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return i?`<a href="#comments-section" class="activity-comment-link" title="${s}" data-action="scroll-to-comments">Added a comment</a>`:"Added a comment"}case"status_changed":return`Changed status from <strong>${u(Ne(e.old_value))}</strong> to <strong>${u(Ne(e.new_value))}</strong>`;case"priority_changed":return`Changed priority from <strong>${u(Oe(e.old_value))}</strong> to <strong>${u(Oe(e.new_value))}</strong>`;case"assigned":return"Assigned to someone";case"unassigned":return"Removed assignee";case"moved_to_sprint":return e.sprint_name?`Moved to sprint <strong>${u(e.sprint_name)}</strong>`:"Moved to sprint";case"moved":return e.old_value?`Moved from <strong>${u(e.old_value)}</strong> to <strong>${u(e.new_value||"")}</strong>`:"Moved to another project";case"removed_from_sprint":return e.sprint_name?`Removed from sprint <strong>${u(e.sprint_name)}</strong>`:"Removed from sprint";case"doc_created":return"Created document";case"doc_updated":return"Updated document";case"doc_deleted":return"Deleted document";case"doc_commented":return"Commented on document";case"ritual_attested":{const i=u(e.field_name||"ritual"),s=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return s?`<span class="activity-attestation-link" title="${s}">Attested to <strong>${i}</strong></span>`:`Attested to <strong>${i}</strong>`}case"ritual_rejected":{const i=u(e.field_name||"ritual"),s=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return s?`<span class="activity-attestation-link" title="${s}">Rejected <strong>${i}</strong></span>`:`Rejected <strong>${i}</strong>`}case"ritual_approved":return`Approved <strong>${u(e.new_value||"a ritual")}</strong>`;case"intent_opened":return`Tried to ${iu(e.new_value)} it; waiting on rituals`;case"intent_cleared":return`No longer waiting on rituals to ${iu(e.new_value)}`;case"intent_canceled":return`Canceled the pending ${iu(e.new_value)}`;case"lease_expired":return"Claim expired; moved back to <strong>Todo</strong>";case"email_delivery_failed":return u(e.new_value||"An email could not be delivered");case"updated":return e.field_name==="issue_type"&&e.new_value?e.old_value?`Changed type from <strong>${u(We(e.old_value))}</strong> to <strong>${u(We(e.new_value))}</strong>`:`Changed type to <strong>${u(We(e.new_value))}</strong>`:e.field_name?kI(e,n,t.identifierOf):"Updated issue";default:{const i=String(e.activity_type||"").replace(/_/g," ").trim().toLowerCase();return i?u(i.charAt(0).toUpperCase()+i.slice(1)):"Activity"}}}async function jo(e){const t=()=>{var i;const n=(i=pe())==null?void 0:i.id;return!n||n===e};try{const n=await g.getTicketRitualsStatus(e);if(!t())return;Or=n,lu(e)}catch(n){if(console.error("Failed to load ticket rituals:",n),!t())return;Or=null,lu(e)}}function jg(){const e=J();if(!e||e.is_agent)return!1;const t=kt();if(!t||t.length===0)return!0;const n=t.find(i=>i.user_id===e.id);return!!n&&(n.role==="admin"||n.role==="owner")}function _I(e){const t=J(),n=re().find(a=>a.id===(e==null?void 0:e.project_id)),i=A(),s=kt()||[];if(!n||!i||n.team_id!==i.id||s.length===0)return{userId:(t==null?void 0:t.id)||null,isAdmin:null};const o=s.find(a=>a.user_id===(t==null?void 0:t.id));return{userId:(t==null?void 0:t.id)||null,isAdmin:!!o&&(o.role==="admin"||o.role==="owner")}}let Po=null,ou=!0;function au(){var o;const e=document.getElementById("ticket-gate-sticky");if(!e)return;const n=e.innerHTML.trim()!==""&&!ou;e.classList.toggle("hidden",!n);const i=document.getElementById("issue-detail-view"),s=n&&((o=e.firstElementChild)==null?void 0:o.offsetHeight)||0;i&&i.style.setProperty("--gate-bar-h",`${s}px`)}function Pg(){Po&&(Po.disconnect(),Po=null),ou=!0,au()}const EI=()=>typeof CSS>"u"||typeof CSS.supports!="function"||CSS.supports("selector(:has(*))");function xI(){Pg();const e=document.getElementById("ticket-gate");!e||typeof IntersectionObserver>"u"||!EI()||(Po=new IntersectionObserver(t=>{ou=t[t.length-1].isIntersecting,au()}),Po.observe(e))}function II(){var n,i;const e=document.getElementById("ticket-gate");if(!e||e.classList.contains("hidden"))return;(n=e.scrollIntoView)==null||n.call(e,{behavior:"smooth",block:"start"});const t=e.querySelector(".ticket-gate-actions .btn-primary");(i=t==null?void 0:t.focus)==null||i.call(t,{preventScroll:!0})}let ru=null;function lu(e){var h;const t=document.getElementById("ticket-gate"),n=document.getElementById("ticket-gate-sticky"),i=!!t&&t.dataset.issueId===e&&ru===e,s=document.activeElement,o=!!t&&!!s&&(t.contains(s)||s===document.body),a=Or,r=jg(),l=pe(),c=l&&l.id===e?l:null,d=c!=null&&c.assignee_id?Ht(c.assignee_id):null,p=d?St(d):(c==null?void 0:c.assignee_name)||null;if(((v,w)=>{v&&(v.innerHTML=w,v.classList.toggle("hidden",w.trim()===""))})(t,a?K0(a,e,{canAct:r,assigneeName:p}):""),t&&(t.dataset.issueId=e),ru=e,n){const v=a?W0(a,{canAct:r}):"";n.innerHTML=v?`<div class="ticket-gate-sticky-bar">${v}</div>`:"",au()}if(i){const v=document.getElementById("ticket-gate-live");if(v&&(v.textContent=a?V0(a,{canAct:r,assigneeName:p}):""),o&&t&&!t.classList.contains("hidden")){const w=t.querySelector(".ticket-gate-actions .btn-primary")||t.querySelector(".ticket-gate");(h=w==null?void 0:w.focus)==null||h.call(w,{preventScroll:!0})}}}function zr({focus:e=!1}={}){var n;const t=document.querySelector("#issue-detail-view details.related-add[open]");return t?(t.open=!1,e&&((n=t.querySelector("summary"))==null||n.focus()),!0):!1}function SI(e){document.addEventListener("keydown",t=>{t.key==="Escape"&&zr({focus:!0})&&(t.stopPropagation(),t.preventDefault())},{capture:!0,signal:e}),document.addEventListener("click",t=>{var n,i;(i=(n=t.target).closest)!=null&&i.call(n,"details.related-add")||zr()},{signal:e})}async function qo(e,{scrollToTop:t=!1}={}){t&&zg()&&(Rn(!0),window.scrollTo(0,0));try{let n;return e.includes("-")?n=await g.getIssueByIdentifier(e):n=await g.getIssue(e),n?(await ge(n.id,!1,{scrollToTop:t}),!0):(Rn(!1),H("my-issues",!1),!1)}catch{return Rn(!1),H("my-issues",!1),!1}}let Vt={issueId:null,identifier:null,prev:null,next:null},Vr=null,ns=null;function cu(e){return du=!0,ge(e)}let du=!1;function is(e){const t=Ys(),n=ns===e?-1:t.findIndex(i=>i.id===e);if(n<0){const i=Vt.issueId===e;return{issueList:t,currentIndex:n,inList:!1,byNumber:!0,loading:!i,prevIssue:i?Vt.prev:null,nextIssue:i?Vt.next:null}}return{issueList:t,currentIndex:n,prevIssue:n>0?t[n-1]:null,nextIssue:n>=0&&n<t.length-1?t[n+1]:null,inList:n>=0,byNumber:!1}}const qg=50;async function Ng(e,{force:t=!1}={}){var c,d;if(!(e!=null&&e.id)||!e.project_id||typeof e.identifier!="string")return;const n=`${e.id}|${e.identifier}`;if(Vr===n||!t&&Vt.issueId===e.id&&Vt.identifier===e.identifier||!is(e.id).byNumber)return;const i=e.identifier.lastIndexOf("-"),s=e.identifier.slice(0,i),o=Number.isInteger(e.number)?e.number:Number(e.identifier.slice(i+1));if(i<1||!Number.isInteger(o)||o<1)return;const a=(p,f)=>{const h=[];for(let v=p;v>=1&&h.length<qg;v+=f)h.push(`${s}-${v}`);return h},r=(p,f)=>p.length?g.queryIssues({projectId:e.project_id,where:`identifier=${p.join(",")}`,order:f,limit:1}):null,l=p=>{var h;const f=(h=p==null?void 0:p.issues)==null?void 0:h[0];return f?{id:f.id,identifier:f.identifier,title:f.title}:null};Vr=n;try{const[p,f]=await Promise.all([r(a(o-1,-1),"-identifier"),r(a(o+1,1),"identifier")]);if(((c=pe())==null?void 0:c.id)!==e.id)return;Vt={issueId:e.id,identifier:e.identifier,prev:l(p),next:l(f)},pu()}catch(p){console.error("Failed to load adjacent issues:",p),((d=pe())==null?void 0:d.id)===e.id&&(Vt={issueId:e.id,identifier:e.identifier,prev:null,next:null},pu())}finally{Vr===n&&(Vr=null)}}function Og(e){const t=pe(),n=document.getElementById("issue-detail-view");!t||!n||n.classList.contains("hidden")||Vt.issueId===t.id&&(e!=null&&e.project_id&&e.project_id!==t.project_id||Ng(t,{force:!0}))}function uu({issueList:e,currentIndex:t,prevIssue:n,nextIssue:i,inList:s,byNumber:o,loading:a}){if(!s&&!o)return"";const r=(c,d)=>o?d?`${c} issue (${d.identifier})`:a?`${c} issue (loading)`:`${c} issue (none within ${qg} numbers)`:`${c} issue`,l=o?'<span class="issue-nav-counter" title="Not opened from a list: the arrows step through this project by issue number">by number</span>':`<span class="issue-nav-counter">${t+1} / ${e.length}</span>`;return`
                        <div class="issue-nav-arrows"${o&&a?' aria-busy="true"':""}>
                            <button class="issue-nav-btn" ${n?`data-action="${o?"navigate-issue-by-number":"navigate-issue"}" data-issue-id="${m(n.id)}" data-identifier="${m(n.identifier)}"`:"disabled"} title="${m(r("Previous",n))}" aria-label="${m(r("Previous",n))}">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg>
                            </button>
                            ${l}
                            <button class="issue-nav-btn" ${i?`data-action="${o?"navigate-issue-by-number":"navigate-issue"}" data-issue-id="${m(i.id)}" data-identifier="${m(i.identifier)}"`:"disabled"} title="${m(r("Next",i))}" aria-label="${m(r("Next",i))}">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                            </button>
                        </div>`}function pu(){var a;const e=document.getElementById("issue-detail-view");if(!e||e.classList.contains("hidden"))return;const t=pe();if(!t)return;const n=is(t.id);Mo=n.prevIssue?n.prevIssue.id:null,Ro=n.nextIssue?n.nextIssue.id:null;const i=e.querySelector(".issue-detail-nav");if(!i)return;const s=i.querySelector(".issue-nav-arrows"),o=uu(n);s?o?s.outerHTML=o:s.remove():o&&((a=i.querySelector(".back-link"))==null||a.insertAdjacentHTML("afterend",o))}gt(e=>{e==="detailNavContext"&&pu()});let No=0;const Hg=500;function TI(){No++,Rn(!1)}let Fg=0,mu={seq:0,issueId:null},Kr=!1;function Ug(){if(document.querySelector(".description-inline-editor"))return"editor";if(ci())return"transient";const e=document.getElementById("issue-detail-view");if(e!=null&&e.querySelector("details.related-add[open]")||e!=null&&e.querySelector(".timeline-run details[open]"))return"transient";const t=document.getElementById("mention-suggestions");return t&&!t.classList.contains("hidden")||Kr||yI()?"transient":null}function Gg(e){return nu(),e==="editor"?"deferred":"retry"}function LI(e){var n;const t=document.getElementById("issue-detail-view");return!!t&&!t.classList.contains("hidden")&&((n=pe())==null?void 0:n.id)===e}function AI(e){return te().find(t=>t.id===e)||co(e)||Ys().find(t=>t.id===e)||null}function zg(){const e=document.getElementById("issue-detail-view");return!!e&&!e.classList.contains("hidden")}function Rn(e){const t=e?document.querySelector("#issue-detail-view:not(.hidden) #issue-detail-content"):document.getElementById("issue-detail-content");t&&(t.classList.toggle("detail-loading",e),e?t.setAttribute("aria-busy","true"):t.removeAttribute("aria-busy"))}function CI(e){const t=document.getElementById("issue-detail-view"),n=t==null?void 0:t.querySelector("#issue-detail-content");if(!n)return;Pg(),ru=null,Li(e);const i=is(e.id);Mo=i.prevIssue?i.prevIssue.id:null,Ro=i.nextIssue?i.nextIssue.id:null;const s=re().find(r=>r.id===e.project_id),o=e.assignee_id?Ht(e.assignee_id):null,a=C()||"my-issues";document.querySelectorAll(".view").forEach(r=>r.classList.add("hidden")),t.classList.remove("hidden"),Rn(!1),n.innerHTML=`
            <div class="detail-layout detail-from-row" aria-busy="true">
                <div class="detail-main">
                    <div class="issue-detail-nav">
                        <button class="back-link" data-action="navigate-to" data-view="${m(a)}" title="Back" aria-label="Back">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        </button>
                        ${uu(i)}
                        <span class="issue-detail-breadcrumb">${s?u(s.name):"Project"} › ${u(e.identifier)}</span>
                    </div>
                    <h1 class="issue-detail-title">${u(e.title)}</h1>
                    <div class="issue-state" role="group" aria-label="Status, assignee and priority">
                        <div class="property-row"><span class="property-label sr-only">Status</span><span class="property-value">${pt(e.status)}<span>${Ne(e.status)}</span></span></div>
                        <div class="property-row"><span class="property-label sr-only">Assignee</span><span class="property-value">${o?`${ht(o,"avatar-small")}<span>${u(St(o))}</span>`:'<span class="text-muted">Unassigned</span>'}</span></div>
                        <div class="property-row"><span class="property-label sr-only">Priority</span><span class="property-value">${wt(e.priority)}<span>${Oe(e.priority)}</span></span></div>
                    </div>
                    ${e.parent_id?'<div class="parent-issue-link"><span class="skeleton skeleton-line" style="width: 16em"></span></div>':""}
                    <div class="issue-detail-description">
                        <div class="section-header description-edit-row"></div>
                        <div class="description-content">
                            <div class="skeleton skeleton-line"></div>
                            <div class="skeleton skeleton-line" style="width: 85%"></div>
                            <div class="skeleton skeleton-line" style="width: 60%"></div>
                        </div>
                    </div>
                </div>
                <aside class="detail-sidebar">
                    <div class="detail-sidebar-inner">
                    <div class="sidebar-section">
                        <h4>Details</h4>
                        <div class="property-row"><span class="property-label">Type</span><span class="property-value"><span class="issue-type-badge type-${m(e.issue_type||"task")}">${We(e.issue_type)}</span></span></div>
                        <div class="property-row"><span class="property-label">Sprint</span><span class="property-value"><span class="skeleton skeleton-line" style="width: 6em"></span></span></div>
                        <div class="property-row"><span class="property-label">Labels</span><span class="property-value property-labels-btn">${Array.isArray(e.labels)&&e.labels.length>0?e.labels.map(r=>`<span class="issue-label" style="background: ${oe(r.color)}20; color: ${oe(r.color)}">${u(r.name)}</span>`).join(""):'<span class="text-muted">No Labels</span>'}</span></div>
                        ${s?`<div class="property-row"><span class="property-label">Project</span><span class="property-value-static">${u(s.name)}</span></div>`:""}
                        <div class="property-row"><span class="property-label">Estimate</span><span class="property-value"><span>${_n(e.estimate,e.project_id)}</span></span></div>
                    </div>
                    </div>
                </aside>
            </div>`}async function ge(e,t=!0,{refresh:n=!1,scrollToTop:i=!1}={}){var d,p,f,h;const s=n?No:++No,o=zg()?(d=pe())==null?void 0:d.id:null,a=!n&&o!==e;let r=!1;const l=()=>{a&&(t||i)&&!r&&(r=!0,window.scrollTo(0,0))},c=++Fg;if(n){const v=Ug();if(v)return Gg(v)}try{t&&Ot();let v=!1;if(!n&&Vt.issueId!==null&&(Vt={issueId:null,identifier:null,prev:null,next:null}),!n){const B=!t&&((p=history.state)==null?void 0:p.byNumber)&&history.state.issueId===e;ns=du||B?e:null,du=!1}if(!n){const B=AI(e);B?CI(B):a&&o&&Rn(!0),B&&(t&&(history.pushState({issueId:e,view:C(),...ns===e?{byNumber:!0}:{}},"",`/issue/${B.identifier}`),v=!0),l())}let w=!1;const[y,k,$,E,L,q,U,P]=await Promise.all([g.getIssue(e),g.getComments(e).catch(B=>(console.error("Failed to load comments:",B),w=!0,[])),g.getActivities(e,0,Hg),g.getSubIssues(e),g.getRelations(e),g.getTicketRitualsStatus(e).catch(()=>({pending_rituals:[],completed_rituals:[]})),g.getAttachments(e).catch(B=>(console.error("Failed to load attachments:",B),null)),g.getIssueDocuments(e).catch(B=>(console.error("Failed to load linked documents:",B),null))]),ie=[...k].sort((B,fe)=>new Date(B.created_at)-new Date(fe.created_at)),Z=[y.parent_id?g.getIssue(y.parent_id):Promise.resolve(null),g.getSprints(y.project_id).catch(B=>(console.error("Failed to load sprints:",B),[]))],[S,G]=await Promise.all(Z);if(s!==No)return"dropped";if(!n&&mu.issueId===e&&mu.seq>c){if(t&&!v){const B=((f=pe())==null?void 0:f.identifier)||y.identifier;history.pushState({issueId:e,view:C(),...ns===e?{byNumber:!0}:{}},"",`/issue/${B}`)}return"dropped"}let x=null,M=null,R=null;if(n){if(c!==Fg||!LI(e))return"dropped";const B=Ug();if(B)return Gg(B);R=window.scrollY;const fe=document.activeElement;M=bI("new-comment"),fe!=null&&fe.id&&document.getElementById("issue-detail-view").contains(fe)&&(x={id:fe.id,start:fe.selectionStart,end:fe.selectionEnd})}Or=q,t&&!v&&history.pushState({issueId:e,view:C(),...ns===e?{byNumber:!0}:{}},"",`/issue/${y.identifier}`),Li(y),Hm(G),tu=!1,Fr=null,document.querySelectorAll(".view").forEach(B=>B.classList.add("hidden"));const me=document.getElementById("issue-detail-view");me.classList.remove("hidden");const tt=C()||"my-issues",nt=re().find(B=>B.id===y.project_id),Et=y.assignee_id?Ht(y.assignee_id):null,vn=Et?St(Et):null,Zt=y.sprint_id?G.find(B=>B.id===y.sprint_id):null,de=is(y.id),{prevIssue:ce,nextIssue:Se}=de;l(),Rn(!1),me.querySelector("#issue-detail-content").innerHTML=`
            <div class="detail-layout">
                <div class="detail-main">
                    <div id="ticket-gate-sticky" class="ticket-gate-sticky hidden" role="region" aria-label="Rituals waiting on you"></div>
                    <div class="issue-detail-nav">
                        <button class="back-link" data-action="navigate-to" data-view="${m(tt)}" title="Back" aria-label="Back">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        </button>
                        ${uu(de)}
                        <span class="issue-detail-breadcrumb">${nt?u(nt.name):"Project"} › ${u(y.identifier)}</span>
                        <a class="issue-chat-link" href="/issue/${encodeURIComponent(y.identifier)}/chat" data-action="open-channel" data-kind="issue" data-ref="${m(y.identifier)}" title="This ticket's comments as a live chat">Chat</a>
                    </div>

                    <h1 class="issue-detail-title">${u(y.title)}</h1>
                    <div class="issue-state" role="group" aria-label="Status, assignee and priority">
                    <div class="property-row" data-field="status" data-action="show-detail-dropdown" data-dropdown-type="status" data-issue-id="${m(y.id)}">
                        <span class="property-label sr-only" id="issue-state-status-label">Status</span>
                        <button class="property-value" id="issue-state-status" aria-labelledby="issue-state-status-label issue-state-status">
                            ${pt(y.status)}
                            <span>${Ne(y.status)}</span>
                        </button>
                    </div>
                    <div class="property-row" data-field="assignee" data-action="show-detail-dropdown" data-dropdown-type="assignee" data-issue-id="${m(y.id)}">
                        <span class="property-label sr-only" id="issue-state-assignee-label">Assignee</span>
                        <button class="property-value" id="issue-state-assignee" aria-labelledby="issue-state-assignee-label issue-state-assignee">
                            ${vn?`${ht(Et,"avatar-small")}<span>${u(vn)}</span>`:'<span class="text-muted">Unassigned</span>'}
                        </button>
                    </div>
                    <div class="property-row" data-field="priority" data-action="show-detail-dropdown" data-dropdown-type="priority" data-issue-id="${m(y.id)}">
                        <span class="property-label sr-only" id="issue-state-priority-label">Priority</span>
                        <button class="property-value" id="issue-state-priority" aria-labelledby="issue-state-priority-label issue-state-priority">
                            ${wt(y.priority)}
                            <span>${Oe(y.priority)}</span>
                        </button>
                    </div>
                    </div>

                    ${S?`
                    <div class="parent-issue-link">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                        Sub-issue of <a href="/issue/${encodeURIComponent(S.identifier)}" data-action="navigate-issue" data-issue-id="${m(S.id)}" data-identifier="${m(S.identifier)}">${S.identifier}: ${u(S.title)}</a>
                    </div>
                    `:""}

                    <div id="ticket-gate" class="ticket-gate-slot hidden"></div>
                    <div id="ticket-gate-live" class="sr-only" role="status" aria-live="polite"></div>

                    <div class="issue-detail-description">
                        <div class="section-header description-edit-row">
                            <button type="button" class="description-edit-btn${_i(y.id)?" has-draft":""}" data-action="edit-description" data-issue-id="${m(y.id)}">
                                ${Mg(!!_i(y.id))}
                            </button>
                        </div>
                        <div class="description-content markdown-body ${y.description?"":"empty"}" data-action="edit-description" data-issue-id="${m(y.id)}">
                            ${y.description?ei(y.description):'<span class="add-description-link">Add description...</span>'}
                        </div>
                    </div>

                    ${D0(y.id,U,_I(y))}

                    ${Z0(y,E,L,{formatEstimate:_n,documents:P})}

                    ${iI({comments:ie,activities:$,ritualStatus:q,commentsLoadFailed:w,issueId:y.id,gateRitualName:((h=z0(q,{canAct:jg()}))==null?void 0:h.name)||null,activitiesTruncated:$.length>=Hg},{formatText:B=>Gr(B,{identifierOf:fe=>fe===y.parent_id?y.parent_identifier:void 0}),formatActor:Ur})}

                    <form class="comment-form comment-form-sticky" data-action="save-comment" data-issue-id="${m(y.id)}">
                        <div class="comment-box">
                            <textarea id="new-comment" placeholder="Add a comment…" aria-label="Add a comment" rows="1"></textarea>
                            <div id="mention-suggestions" class="mention-suggestions hidden"></div>
                            <div class="comment-box-foot">
                                <span class="toolbar-spacer"></span>
                                <button type="submit" class="icon-btn comment-submit-btn" aria-label="Comment" title="Comment (${/Mac|iPhone|iPad/.test(navigator.userAgent)?"⌘":"Ctrl"}+Enter)">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
                                </button>
                            </div>
                        </div>
                    </form>
                </div>

                <aside class="detail-sidebar">
                    <div class="detail-sidebar-inner">
                    <div class="sidebar-section">
                        <h4>Details</h4>

                        <div class="property-row" data-field="type" data-action="show-detail-dropdown" data-dropdown-type="type" data-issue-id="${m(y.id)}">
                            <span class="property-label">Type</span>
                            <button class="property-value">
                                <span class="issue-type-badge type-${y.issue_type||"task"}">${We(y.issue_type)}</span>
                            </button>
                        </div>

                        <div class="property-row" data-field="sprint" data-action="show-detail-dropdown" data-dropdown-type="sprint" data-issue-id="${m(y.id)}">
                            <span class="property-label">Sprint</span>
                            <button class="property-value">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                                <span>${Zt?u(Zt.name):'<span class="text-muted">No Sprint</span>'}</span>
                            </button>
                        </div>

                        <div class="property-row" data-field="labels" data-action="show-detail-dropdown" data-dropdown-type="labels" data-issue-id="${m(y.id)}">
                            <span class="property-label">Labels</span>
                            <button class="property-value property-labels-btn">
                                ${y.labels&&y.labels.length>0?y.labels.map(B=>`
                                        <span class="issue-label" style="background: ${oe(B.color)}20; color: ${oe(B.color)}">${u(B.name)}</span>
                                    `).join(""):'<span class="text-muted">No Labels</span>'}
                            </button>
                        </div>

                        ${nt?`
                        <div class="property-row">
                            <span class="property-label">Project</span>
                            <span class="property-value-static">${u(nt.name)}</span>
                        </div>
                        `:""}

                        <div class="property-row" data-field="estimate" data-action="show-detail-dropdown" data-dropdown-type="estimate" data-issue-id="${m(y.id)}">
                            <span class="property-label">Estimate</span>
                            <button class="property-value${za(y.estimate,y.project_id)?" out-of-scale":""}" ${za(y.estimate,y.project_id)?'title="Estimate outside current scale"':""}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                                <span>${_n(y.estimate,y.project_id)}</span>
                            </button>
                        </div>

                        ${y.due_date?`
                        <div class="property-row">
                            <span class="property-label">Due date</span>
                            <span class="property-value-static">${new Date(y.due_date).toLocaleDateString()}</span>
                        </div>
                        `:""}

                        <div class="property-row">
                            <span class="property-label">Created by</span>
                            <span class="property-value-static">${y.creator?ht(y.creator,"avatar-small"):""}<span>${u(y.creator_name||"Unknown")}</span> ${Ra(y.creator)}</span>
                        </div>

                        <div class="property-row">
                            <span class="property-label">Created</span>
                            <span class="property-value-static">${new Date(y.created_at).toLocaleDateString()}</span>
                        </div>
                    </div>

                    <div class="sidebar-section sidebar-actions toolbar" aria-label="Issue actions">
                        <button class="icon-btn" data-action="edit" data-issue-id="${m(y.id)}" title="Edit all fields" aria-label="Edit all fields">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                        <label class="icon-btn" title="Attach files">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
                            <input type="file" multiple class="sr-only" data-action="pick-attachments" data-issue-id="${m(y.id)}" aria-label="Attach files">
                        </label>
                        <button class="icon-btn" data-action="show-issue-description-revisions" data-issue-id="${m(y.id)}" title="Description history" aria-label="Description history">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                        </button>
                        <button class="icon-btn icon-btn-danger" data-action="delete" data-issue-id="${m(y.id)}" title="Delete issue" aria-label="Delete issue">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                        </button>
                    </div>
                    </div>
                </aside>
            </div>
        `,Hr&&Hr.abort(),Hr=new AbortController;const{signal:Xt}=Hr;xI(),lu(y.id),ar("new-comment","mention-suggestions",{projectId:y.project_id}),Kf({signal:Xt}),SI(Xt),O0(me.querySelector(".detail-main"),y.id,Xt),Rr(me);const se=document.getElementById("new-comment");if(Kr=!1,se){se.addEventListener("compositionstart",()=>{Kr=!0},{signal:Xt}),se.addEventListener("compositionend",()=>{Kr=!1},{signal:Xt});const B=gm(y.id);B&&(se.value=B),se.addEventListener("input",()=>{Da(y.id,se.value)}),se.addEventListener("keydown",fe=>{var Ls;fe.key==="Enter"&&(fe.metaKey||fe.ctrlKey)&&(fe.preventDefault(),(Ls=se.closest("form"))==null||Ls.requestSubmit())}),pI("new-comment",{signal:Xt,mentionContext:{projectId:y.project_id},placeholder:"Add a comment…",restore:M})}Mo=ce?ce.id:null,Ro=Se?Se.id:null,Ng(y);const wi=B=>{var ba,ya;if((B.metaKey||B.ctrlKey)&&B.shiftKey&&(B.key===">"||B.key==="."||B.code==="Period")&&rr()){B.preventDefault();return}if(B.metaKey||B.ctrlKey||B.altKey||document.getElementById("issue-detail-view").classList.contains("hidden")||B.target.tagName==="INPUT"||B.target.tagName==="TEXTAREA"||B.target.tagName==="SELECT"||B.target.isContentEditable||document.querySelector(".modal-overlay:not(.hidden)")||document.querySelector(".description-inline-editor")||ci())return;const fe=is((ba=pe())==null?void 0:ba.id).byNumber?cu:ge;B.key==="ArrowLeft"&&Mo?(B.preventDefault(),fe(Mo)):B.key==="ArrowRight"&&Ro?(B.preventDefault(),fe(Ro)):B.key==="c"?(B.preventDefault(),B.stopImmediatePropagation(),vI("new-comment")):B.key==="j"?(B.preventDefault(),B.stopImmediatePropagation(),Wr(1)):B.key==="k"?(B.preventDefault(),B.stopImmediatePropagation(),Wr(-1)):B.key==="d"&&(B.preventDefault(),(ya=document.querySelector('[data-action="edit-description"]'))==null||ya.click());const As={s:"status",p:"priority",a:"assignee",l:"labels",e:"estimate",t:"type"}[B.key];if(As){const bn=document.querySelector(`.property-row[data-field="${As}"]`);bn&&(B.preventDefault(),bn.click())}};if(document.addEventListener("keydown",wi,{signal:Xt}),x){const B=document.getElementById(x.id);if(B&&(B.focus({preventScroll:!0}),typeof x.start=="number"&&typeof B.setSelectionRange=="function"))try{B.setSelectionRange(x.start,x.end)}catch{}}return R!==null&&window.scrollTo(0,R),n&&(mu={seq:c,issueId:e}),"rendered"}catch(v){if(n)console.error("Failed to refresh issue detail:",v);else{if(s!==No)return"dropped";Rn(!1),I("load issue",v);const w=document.querySelector("#issue-detail-content .detail-from-row .issue-detail-description");if(w){const y=(v==null?void 0:v.status)===403||(v==null?void 0:v.status)===404;w.innerHTML=Y(y?{icon:W.issues,heading:"Issue not found",description:"It may have been deleted, or you no longer have access to it",variant:"error"}:{icon:W.issues,heading:"Failed to load issue",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-issue-comments",data:{"issue-id":e}},variant:"error"})}}return"failed"}}async function BI(e,t){if(e.preventDefault(),Jd)return!1;const n=document.getElementById("new-comment").value;Da(t,null),Jd=!0;try{const i=await g.createComment(t,n);_("Comment added!","success"),Si(i),await ge(t)}catch(i){Da(t,n),I("add comment",i)}finally{Jd=!1}return!1}async function DI(e){const t=pe()||await g.getIssue(e),n=document.querySelector(".issue-detail-description");if(!n||n.querySelector(".description-inline-editor"))return;const i=n.querySelector(".section-header");i&&(i.style.display="none");const s=n.querySelector(".description-content");if(!s)return;s.innerHTML=`
        <div class="description-inline-editor">
            <div class="editor-tabs">
                <button type="button" class="editor-tab active" id="edit-description-tab-write" data-action="set-description-editor-mode" data-mode="write">Write</button>
                <button type="button" class="editor-tab" id="edit-description-tab-preview" data-action="set-description-editor-mode" data-mode="preview">Preview</button>
            </div>
            <div id="description-draft-warning" class="description-draft-warning hidden"></div>
            <textarea id="edit-description" rows="8" placeholder="Add a description...">${u(t.description||"")}</textarea>
            <div id="edit-description-mention-suggestions" class="mention-suggestions hidden"></div>
            <div id="edit-description-preview" class="markdown-body editor-preview" style="display: none;"></div>
            <div class="description-inline-actions">
                <button type="button" class="btn btn-secondary btn-sm" id="cancel-description-edit">Cancel</button>
                <button type="button" class="btn btn-primary btn-sm" id="save-description-edit">Save</button>
            </div>
        </div>
    `,s.classList.remove("empty");const o=document.getElementById("edit-description"),a=_i(e),r=document.getElementById("description-draft-warning");if(a){o.value=a;const c=bm(e);r&&(c===null||c!==(t.description||""))&&(r.textContent="This description has changed since your draft — review before saving. If you overwrite it, the current version stays recoverable via Description history.",r.classList.remove("hidden"))}ar("edit-description","edit-description-mention-suggestions",{projectId:t.project_id}),o.addEventListener("input",()=>{const c=o.value;c!==(t.description||"")?kn(e,c,t.description||""):kn(e,null);const d=document.getElementById("edit-description-preview");d&&d.style.display!=="none"&&Vg()}),o.addEventListener("keydown",c=>{var d,p;c.key==="Enter"&&(c.metaKey||c.ctrlKey)&&(c.preventDefault(),(d=document.getElementById("save-description-edit"))==null||d.click()),c.key==="Escape"&&(c.preventDefault(),c.stopPropagation(),(p=document.getElementById("cancel-description-edit"))==null||p.click())}),o.focus(),document.getElementById("cancel-description-edit").addEventListener("click",()=>{var p,f;if(!((((p=document.getElementById("edit-description"))==null?void 0:p.value)??"")!==(t.description||"")&&!confirm("Discard your unsaved description changes?"))){if(kn(e,null),tu){ge(e,!1);return}i&&(i.style.display=""),Xd(e),s.className=`description-content markdown-body ${t.description?"":"empty"}`,s.setAttribute("data-action","edit-description"),s.setAttribute("data-issue-id",t.id),s.innerHTML=t.description?ei(t.description):'<span class="add-description-link">Add description...</span>',(f=n.querySelector('[data-action="edit-description"]'))==null||f.focus()}});let l=null;document.getElementById("save-description-edit").addEventListener("click",async()=>{var h,v,w;if(eu)return;const c=(h=document.getElementById("edit-description"))==null?void 0:h.value;if(c===void 0)return;const d=Fr?Fr.description||"":null;if(d!==null&&d!==(t.description||"")&&d!==c&&d!==l){const y=l!==null;l=d;const k=document.getElementById("description-draft-warning");k&&(k.textContent=y?"This description was changed AGAIN by someone else since the last warning, so nothing was saved. Review your text, then Save again to overwrite their newer version. It will stay recoverable via Description history.":"This description was changed by someone else while you were editing, so nothing was saved. Review your text, then Save again to overwrite their version. It will stay recoverable via Description history.",(v=k.scrollIntoView)==null||v.call(k,{block:"nearest"}),k.classList.remove("hidden"));return}const p=document.getElementById("save-description-edit");eu=!0,p&&(p.disabled=!0);const f=window.scrollY;try{await g.updateIssue(e,{description:c}),kn(e,null),_("Description updated","success"),await ge(e,!1),window.scrollTo(0,f),(w=document.querySelector('.issue-detail-description [data-action="edit-description"]'))==null||w.focus()}catch(y){I("update description",y)}finally{eu=!1,p&&(p.disabled=!1)}})}function Vg(){const e=document.getElementById("edit-description"),t=document.getElementById("edit-description-preview");if(!e||!t)return;const n=e.value.trim();t.innerHTML=n?ei(n):'<span class="text-muted">Nothing to preview.</span>'}function MI(e){const t=document.getElementById("edit-description-tab-write"),n=document.getElementById("edit-description-tab-preview"),i=document.getElementById("edit-description"),s=document.getElementById("edit-description-preview");if(!t||!n||!i||!s)return;const o=e==="preview";t.classList.toggle("active",!o),n.classList.toggle("active",o),i.style.display=o?"none":"block",s.style.display=o?"block":"none",o?Vg():i.focus()}function RI(e){document.getElementById("modal-title").textContent="Add Relation",document.getElementById("modal-content").innerHTML=`
        <form data-action="handle-add-relation" data-issue-id="${m(e)}">
            <div class="form-group">
                <label for="relation-type">Relation Type</label>
                <select id="relation-type" required>
                    <option value="blocks">Blocks</option>
                    <option value="blocked_by">Blocked by</option>
                    <option value="relates_to">Relates to</option>
                </select>
            </div>
            <div class="form-group">
                <label for="relation-issue-search">Search Issues</label>
                <input type="text" id="relation-issue-search" placeholder="Search by title or ID..." data-action="search-issues-to-relate" data-issue-id="${m(e)}">
                <input type="hidden" id="selected-related-issue-id">
            </div>
            <div id="relation-search-results" class="link-results">
                <p class="empty-state-small">Enter a search term to find issues</p>
            </div>
            <div id="selected-issue-display" class="selected-issue-display" style="display: none;">
                <span class="selected-issue-label">Selected:</span>
                <span id="selected-issue-info"></span>
                <button type="button" class="btn btn-danger btn-tiny" data-action="clear-selected-relation">&#215;</button>
            </div>
            <button type="submit" class="btn btn-primary" id="add-relation-btn" disabled>Add Relation</button>
        </form>
    `,z(),document.getElementById("relation-issue-search").focus()}async function jI(e,t){var i;const n=document.getElementById("relation-search-results");if(!e||e.length<2){n.innerHTML='<p class="empty-state-small">Enter a search term to find issues</p>';return}try{const s=(i=A())==null?void 0:i.id,a=(await g.searchIssues(s,e)).filter(r=>r.id!==t);if(a.length===0){n.innerHTML='<p class="empty-state-small">No issues found</p>';return}n.innerHTML=a.map(r=>`
            <div class="link-result-item" data-action="select-issue-for-relation" data-issue-id="${m(r.id)}" data-identifier="${m(r.identifier)}" data-title="${m(r.title)}">
                <span class="link-result-id">${u(r.identifier)}</span>
                <span class="link-result-title">${u(r.title)}</span>
            </div>
        `).join("")}catch{n.innerHTML='<p class="empty-state-small error">Error searching issues</p>'}}function PI(e,t,n){document.getElementById("selected-related-issue-id").value=e,document.getElementById("selected-issue-info").textContent=`${t}: ${n}`,document.getElementById("selected-issue-display").style.display="flex",document.getElementById("relation-search-results").style.display="none",document.getElementById("relation-issue-search").value=t,document.getElementById("add-relation-btn").disabled=!1}function qI(){document.getElementById("selected-related-issue-id").value="",document.getElementById("selected-issue-display").style.display="none",document.getElementById("relation-search-results").style.display="block",document.getElementById("relation-issue-search").value="",document.getElementById("add-relation-btn").disabled=!0,document.getElementById("relation-issue-search").focus()}async function NI(e,t){e.preventDefault();const n=document.getElementById("relation-type").value,i=document.getElementById("selected-related-issue-id").value;if(!i)return _("Please select an issue","error"),!1;try{n==="blocked_by"?await g.createRelation(i,t,"blocks"):await g.createRelation(t,i,n),F(),_("Relation added","success"),ge(t)}catch(s){I("add relation",s)}return!1}async function OI(e,t){try{await g.deleteRelation(e,t),_("Relation removed","success"),ge(e)}catch(n){I("remove relation",n)}}function Wr(e){const t=pe();if(!t)return;const n=Ys()||[],i=ns===t.id?-1:n.findIndex(o=>o.id===t.id);if(i===-1){const o=is(t.id),a=e>0?o.nextIssue:o.prevIssue;o.byNumber&&a&&cu(a.id);return}const s=i+e;s<0||s>=n.length||ge(n[s].id)}function Kg(e,t){e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button===1||(e.preventDefault(),xe(t))}ae({"navigate-issue-by-number":(e,t)=>{e.metaKey||e.ctrlKey||e.shiftKey||e.button===1||(e.preventDefault(),cu(t.issueId))},"retry-issue-comments":(e,t)=>{ge(t.issueId,!1)},"show-detail-dropdown":(e,t,n)=>{ax(e,t.dropdownType,t.issueId,n)},"edit-description":(e,t)=>{if(e.target.closest("a"))return;const n=window.getSelection();n&&!n.isCollapsed&&n.toString().trim()||DI(t.issueId)},"open-gate-document":(e,t)=>Kg(e,t.documentId),"open-linked-document":(e,t)=>Kg(e,t.documentId),"scroll-to-ticket-gate":()=>{II()},"save-comment":(e,t)=>{BI(e,t.issueId)},"show-add-relation-modal":(e,t)=>{zr(),RI(t.issueId)},"remove-relation":(e,t)=>{OI(t.issueId,t.relationId)},"show-create-sub-issue-modal":(e,t)=>{zr(),_h(t.issueId,t.projectId)},"handle-add-relation":(e,t)=>{NI(e,t.issueId)},"search-issues-to-relate":(e,t,n)=>{jI(n.value,t.issueId)},"select-issue-for-relation":(e,t)=>{PI(t.issueId,t.identifier,t.title)},"clear-selected-relation":()=>{qI()},"set-description-editor-mode":(e,t)=>{MI(t.mode)},"scroll-to-comments":e=>{var t;e.preventDefault(),(t=document.getElementById("comments-section"))==null||t.scrollIntoView({behavior:"smooth"})},"navigate-prev-issue":()=>Wr(-1),"navigate-next-issue":()=>Wr(1),edit:(e,t)=>Bg(t.issueId),delete:(e,t)=>oI(t.issueId)});function HI(e){return e==="gate"?"Sign off":"Approve"}function FI(e){return Object.entries(e||{}).filter(([,t])=>t!=null).map(([t,n])=>`data-${t.replace(/[A-Z]/g,i=>`-${i.toLowerCase()}`)}="${m(String(n))}"`).join(" ")}function Wg(e,{approveAction:t,sendBackAction:n=null,data:i={},busy:s=!1,size:o="",sendBackClass:a="ticket-gate-text-btn"}={}){const r=FI(i),l=s?' aria-disabled="true" aria-busy="true"':"",d=[`<button type="button" class="${o==="sm"?"btn btn-primary btn-sm":"btn btn-primary"}" data-action="${m(t)}" ${r}${l}>${HI(e)}</button>`];return n&&d.push(`<button type="button" class="${m(a)}" data-action="${m(n)}" ${r}${l}>Send back…</button>`),d}const UI={gate_pending:"Gate pending",mention:"Mention",assignment:"Assignment",review_requested:"Review requested",agent_status:"Agent",gate_rejected:"Rejected",push_device_added:"New device",children_closed:"Nothing left open",sprint_ritual:"Sprint"};let ss=0,Kt=!1,Ie=null,jn=null;const os=new Set,Oo=new Map,Yg=new Set(["review_requested","gate_pending","sprint_ritual"]),fu={all:null,approvals:["review_requested","gate_pending","sprint_ritual"],mentions:["mention"],assigned:["assignment"]};let rt="all";const Lt=new Map,pn=new Set,as=new Map,Yr=new Set,Wt=new Map,$t=new Map;function Qg(e){Wt.get(e)===null&&Wt.set(e,ss)}function hu(e){const t=$t.get(e);t&&t.confirmedAfter===null&&(t.confirmedAfter=ss)}const Qr="inbox-list";let Re={id:Qr};function GI(e,t,{empty:n="",reload:i=null}={}){Re={id:e,empty:n,reload:i},Ie=null,qt(Zg(t||[])),us()}function Zg(e){return e.filter(t=>!Wt.has(t.id)).map(t=>{const n=$t.get(t.id);return n&&!t.read_at?{...t,read_at:n.readAt}:t}).filter(t=>!(Kt&&$t.has(t.id)&&t.id!==Ie))}function zI(e){for(const[t,n]of Wt)n!==null&&e>n&&Wt.delete(t);for(const[t,n]of $t)n.confirmedAfter!==null&&e>n.confirmedAfter&&$t.delete(t)}function VI(e,t){t!=null&&t.id&&(e==="archived"?(Wt.has(t.id)||Wt.set(t.id,null),Qg(t.id)):e==="read"&&hu(t.id))}async function rs(){const e=A();if(e){try{const t=await g.getInboxUnreadCount(e.id);Xs(t.unread_count||0)}catch(t){console.error("Failed to refresh inbox unread count:",t)}ls()}}function ls(){const e=document.getElementById("inbox-unread-badge");if(!e)return;const t=qa();e.textContent=t>99?"99+":String(t),e.classList.toggle("hidden",t===0);const n=document.getElementById("inbox-header-count");n&&(n.textContent=t>0&&rt==="all"?`${t} unread`:"")}async function ui({focusFirst:e=!1,background:t=!1}={}){var o;const n=A();if(!n)return;if(Re.id!==Qr){const a=document.getElementById(Re.id);if(a&&!a.closest(".view.hidden")&&C()!=="inbox"){t&&((o=Re.reload)==null||o.call(Re));return}Re={id:Qr}}const i=document.getElementById("inbox-list");if(!i)return;const s=++ss;t||(jn={focusFirst:e||!!(jn!=null&&jn.focusFirst)},Ie=null,KI(i));try{const a=await g.getInbox(n.id,{unread:Kt,kinds:fu[rt],limit:100,includeArchived:rt==="approvals"});if(s!==ss)return;const r=new Set(Wt.keys());zI(s);const l=av(Zg(a||[])),c=jn;jn=null,c?(qt(l),us(),c.focusFirst&&!Ye()&&QI()):WI(l,r)}catch(a){if(s!==ss)return;jn?(jn=null,i.innerHTML=Y({icon:W.inbox,heading:"Failed to load inbox",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-inbox"},variant:"error"}),I("load inbox",a)):console.error("Failed to refresh inbox:",a)}rs()}function KI(e){e.innerHTML=Array(3).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge" style="width: 100px"></div>
                </div>
            </div>
        </div>
    `).join("")}function Zr(e){return e&&[...document.querySelectorAll(`#${Re.id} .inbox-row`)].find(t=>t.dataset.entryId===e)||null}function Xg(e){return(e==null?void 0:e.querySelector(".inbox-row-toggle"))||e||null}function Jg(){var n,i;const e=document.activeElement,t=(n=e==null?void 0:e.closest)==null?void 0:n.call(e,`#${Re.id} .inbox-row`);return t?{entryId:t.dataset.entryId,inPanel:!!e.closest(".inbox-row-expanded-panel"),action:((i=e.dataset)==null?void 0:i.action)||null}:null}function ev(e,t){if(!e)return;const n=Zr(e.entryId);let i=null;n&&e.action&&(i=[...n.querySelectorAll(`[data-action="${e.action}"]`)].find(s=>!!s.closest(".inbox-row-expanded-panel")===e.inPanel)||null),i||(i=Xg(n||t)),i==null||i.focus({preventScroll:!0})}function WI(e,t){const n=document.getElementById(Re.id);if(!n)return;const i=le(),s=[...n.querySelectorAll(".inbox-row")],o=n.querySelector(".inbox-row.keyboard-selected"),a=(o==null?void 0:o.dataset.entryId)||null,r=o?s.indexOf(o):-1,l=Jg(),c=window.scrollY,d=n.scrollTop;let p=e,f=null;if(Ie&&!e.some(w=>w.id===Ie)){const w=i.find(y=>y.id===Ie);if(w&&Kt&&!t.has(Ie)){p=[...e];const y=p.findIndex(k=>k.created_at<w.created_at);p.splice(y===-1?p.length:y,0,w),p=av(p),Yg.has(w.kind)&&(f=w)}else Ie=null}qt(p),us(),f&&cs(f);let h=-1;a&&(h=p.findIndex(w=>w.id===a),h===-1&&p.length&&(h=Math.min(r,p.length-1))),h>=0?Ho(h,{focus:!1}):Pa(-1);const v=h>=0?n.querySelectorAll(".inbox-row")[h]:null;ev(l,v),n.scrollTop!==d&&(n.scrollTop=d),window.scrollY!==c&&window.scrollTo(0,c)}function YI(e,t){if(!(t!=null&&t.id))return!1;const n=le().find(i=>i.id===t.id);return e==="read"?!n||!!n.read_at:e==="archived"?!n:!1}function Pn(e){const t=le();for(const n of new Set(e)){const i=Zr(n),s=t.find(l=>l.id===n);if(!i||!s)continue;const o=i.contains(document.activeElement)?Jg():null,a=document.createElement("template");a.innerHTML=Xr(s).trim();const r=a.content.firstElementChild;i.classList.contains("keyboard-selected")&&r.classList.add("keyboard-selected"),i.replaceWith(r),ev(o,r)}}function Ho(e,{focus:t=!0}={}){const n=document.querySelectorAll(`#${Re.id} .inbox-row`);if(n.forEach(s=>s.classList.remove("keyboard-selected")),n.length===0){Pa(-1);return}const i=Math.max(0,Math.min(e,n.length-1));n[i].classList.add("keyboard-selected"),Pa(i),t&&Xg(n[i]).focus({preventScroll:!0})}function QI(){Ho(0)}async function pi(e){const t=le(),n=t.findIndex(a=>a.id===e);if(n===-1)return;const i=t[n],s=!i.read_at,o=!!i.archived_at;if(Ie===e&&(Ie=null),Oo.delete(e),Lt.delete(e),Yr.delete(e),as.delete(e),Wt.set(e,null),qt(t.filter(a=>a.id!==e)),s&&Xs(Math.max(0,qa()-1)),us(),ls(),Ho(n,{focus:!Ye()}),!o)try{await g.archiveInbox(e),Qg(e)}catch(a){Wt.delete(e),console.error("Failed to archive inbox entry:",a)}}function tv(e){var s,o;const t=le(),n=t.findIndex(a=>a.id===e);if(n===-1)return;const i=Ie;Ie=i===e?null:e,Ie===e&&(nv(e),cs(t[n])),Pn([i,e]),Ho(n),Ie===e&&((o=(s=Zr(e))==null?void 0:s.scrollIntoView)==null||o.call(s,{block:"nearest"}))}function nv(e){const t=le(),n=t.find(s=>s.id===e);if(!n||n.read_at)return;const i=new Date().toISOString();n.read_at=i,$t.set(e,{readAt:i,confirmedAfter:null}),qt([...t]),Xs(Math.max(0,qa()-1)),ls(),g.markInboxRead(e).then(()=>hu(e),s=>{var a;((a=$t.get(e))==null?void 0:a.readAt)===i&&$t.delete(e);const o=le().find(r=>r.id===e);o&&o.read_at===i&&(o.read_at=null,qt([...le()]),Pn([e])),rs(),I("mark inbox entry read",s)})}function ZI(e){var i;const n=le().findIndex(s=>s.id===e);if(n!==-1){if(nv(e),Kt)Ie===e&&(Ie=null),qt(le().filter(s=>s.id!==e)),us(),Ho(n);else if(Pn([e]),!document.activeElement||document.activeElement===document.body){const s=Zr(e);(i=s==null?void 0:s.querySelector(".inbox-row-toggle"))==null||i.focus({preventScroll:!0})}}}function XI(){if(Ie===null)return!1;const e=Ie;return Ie=null,Pn([e]),!0}function iv(e,t){document.querySelectorAll(`#${Re.id} [data-action="reassign-inbox-entry"]`).forEach(n=>{n.dataset.entryId===e&&(t?(n.setAttribute("aria-disabled","true"),n.setAttribute("aria-busy","true")):(n.removeAttribute("aria-disabled"),n.removeAttribute("aria-busy")))})}function JI(e){if(os.has(e))return;const t=le().find(d=>d.id===e);if(!t||!t.issue_id||!t.source_user_id)return;const n=t.source_user_name||"sender",i=t.issue_identifier||"this ticket",s=Oo.get(e)||"",o=s?`Already posted on ${u(i)}. Submitting reassigns it to ${u(n)} without posting it again, unless you change it.`:`Posted on ${u(i)} before it is reassigned, so ${u(n)} knows why.`;document.getElementById("modal-title").textContent=`Reassign ${i} back to ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="inbox-reassign-form" class="inbox-reassign-form" novalidate>
            <div class="form-group">
                <label for="inbox-reassign-comment">Comment for ${u(n)}</label>
                <textarea id="inbox-reassign-comment" rows="4" required
                    aria-describedby="inbox-reassign-help"
                    placeholder="Why is this coming back, and what should happen next?">${u(s)}</textarea>
                <p class="form-help" id="inbox-reassign-help">${o}</p>
                <p class="form-error hidden" id="inbox-reassign-error" role="alert">Add a comment first.</p>
            </div>
            <div class="inbox-reassign-actions">
                <button type="button" class="btn btn-secondary" data-action="close-inbox-reassign">Cancel</button>
                <button type="submit" class="btn btn-primary" id="inbox-reassign-submit">Comment and reassign</button>
            </div>
        </form>
    `;const a=document.getElementById("inbox-reassign-form"),r=document.getElementById("inbox-reassign-comment"),l=document.getElementById("inbox-reassign-error");r.addEventListener("input",()=>{r.value.trim()&&l.classList.add("hidden")}),r.addEventListener("keydown",d=>{d.key==="Enter"&&(d.metaKey||d.ctrlKey)&&(d.preventDefault(),a.requestSubmit?a.requestSubmit():a.dispatchEvent(new Event("submit",{cancelable:!0})))});let c=!1;a.addEventListener("submit",async d=>{var w;if(d.preventDefault(),c)return;if(!le().some(y=>y.id===e)){_(`That inbox item is gone, so ${i} was not reassigned.`,"warning"),a.isConnected&&F();return}const p=r.value.trim();if(!p){l.classList.remove("hidden"),r.focus();return}const f=document.getElementById("inbox-reassign-submit");c=!0,f&&(f.disabled=!0);const h=await eS(e,p);c=!1;const v=a.isConnected&&Ye();if(h){if(v&&(F(),!document.activeElement||document.activeElement===document.body)){const y=document.querySelector(`#${Re.id} .inbox-row.keyboard-selected`);(w=y==null?void 0:y.querySelector(".inbox-row-toggle"))==null||w.focus({preventScroll:!0})}}else f&&f.isConnected&&(f.disabled=!1)}),z()}async function eS(e,t){if(os.has(e))return!1;const n=le().find(r=>r.id===e);if(!n||!n.issue_id||!n.source_user_id)return!1;const i=typeof t=="string"?t.trim():"";if(!i)return!1;const s=n.source_user_name||"sender",o=n.issue_identifier||"issue";os.add(e),iv(e,!0);const a=(r,l)=>(os.delete(e),iv(e,!1),I(r,l),!1);if(Oo.get(e)!==i){let r;try{r=await g.createComment(n.issue_id,i)}catch(l){return a(`comment on ${o}`,l)}Oo.set(e,i),Si(r)}try{await g.updateIssue(n.issue_id,{assignee_id:n.source_user_id})}catch(r){return a(`reassign ${o} back to ${s}`,r)}return os.delete(e),Oo.delete(e),pi(e),!0}function tS(){sv(!Kt)}function sv(e){e!==Kt&&(Kt=e,document.querySelectorAll('[data-action="set-inbox-filter"]').forEach(t=>{const n=t.dataset.filter==="unread"===Kt;t.classList.toggle("active",n),t.setAttribute("aria-pressed",n?"true":"false")}),ui({focusFirst:!0}))}function nS(e){!(e in fu)||e===rt||(rt=e,ov(),ui({focusFirst:!0}))}function iS(){const e=new URLSearchParams(window.location.search).get("kind");!e||!(e in fu)||e===rt||(rt=e,ov())}function ov(){document.querySelectorAll('[data-action="mark-all-inbox-read"]').forEach(e=>{e.disabled=rt!=="all",e.title=rt==="all"?"":"Only on Everything: it marks every kind read"}),ls(),document.querySelectorAll('[data-action="set-inbox-kind"]').forEach(e=>{const t=e.dataset.kind===rt;e.classList.toggle("active",t),e.setAttribute("aria-pressed",t?"true":"false")})}async function cs(e,{force:t=!1}={}){var o;if(!e||!gu(e)||e.state==="resolved")return;const n=Lt.get(e.id),i={};Lt.set(e.id,(n==null?void 0:n.state)==="ready"&&!t?{...n,token:i}:{state:"loading",token:i}),t&&Pn([e.id]);let s;try{if(e.kind==="sprint_ritual"){const a=await g.getLimboStatus(e.project_id);s={state:"ready",ritual:a!=null&&a.in_limbo&&(a.pending_rituals||[]).find(l=>l.id===e.ritual_id)||null,decided:null,sprintClosed:!(a!=null&&a.in_limbo)}}else{const a=await g.getTicketRitualsStatus(e.issue_id),r=((a==null?void 0:a.pending_rituals)||[]).find(c=>c.id===e.ritual_id)||null,l=r?null:((a==null?void 0:a.completed_rituals)||[]).find(c=>c.id===e.ritual_id)||null;s={state:"ready",ritual:r,decided:l}}}catch(a){console.error("Failed to load ritual for inbox entry:",a),s=(n==null?void 0:n.state)==="ready"&&!t?n:{state:"error"}}((o=Lt.get(e.id))==null?void 0:o.token)===i&&(Lt.set(e.id,s),Pn([e.id]))}function av(e){if(rt!=="approvals")return e;const t=e.filter(n=>n.kind==="sprint_ritual");return t.length?[...t,...e.filter(n=>n.kind!=="sprint_ritual")]:e}function sS(e){e&&Q()===e&&yo()}function gu(e){return!Yg.has(e.kind)||!e.ritual_id?!1:e.kind==="sprint_ritual"?!!e.project_id:!!e.issue_id}function vu(e,t){return e.kind==="sprint_ritual"?(t==null?void 0:t.approval_mode)==="gate"?"gate":"review":e.kind==="review_requested"?"review":"gate"}function oS(e){return(e.actions||[]).some(t=>t.kind==="approve")}function aS(e){return(e.actions||[]).length>0}function rS(e){var c;const t=d=>({meta:"",body:`<div class="inbox-decision-status">${d}</div>`});if(e.state==="resolved")return t("Already decided. Nothing is waiting on you here.");const n=Lt.get(e.id);if(!n||n.state==="loading")return{meta:"",body:'<div class="inbox-decision-status" role="status">Loading the attestation…</div>'};if(n.state==="error")return t(`Couldn’t load the attestation.
            <button type="button" class="ticket-gate-text-btn accent" data-action="retry-inbox-decision"
                data-entry-id="${m(e.id)}">Try again</button>`);const i=n.ritual;if(!i){if(n.sprintClosed)return t("The sprint has closed. Nothing is waiting on you here.");if(e.kind==="sprint_ritual")return t("Already done. Nothing is waiting on you here.");if(n.decided){const d=(c=n.decided.attestation)==null?void 0:c.approved_by_name;return t(`Already decided${d?` by ${u(d)}`:""}. Nothing is waiting on you here.`)}return t("This ritual no longer applies to the ticket. Open it to see where it stands.")}const s=vu(e,i)==="review",o=i.last_rejection&&!i.last_rejection.superseded_at?i.last_rejection:null,a=i.prompt?`<details class="inbox-decision-asks" data-entry-id="${m(e.id)}"${Yr.has(e.id)?" open":""}><summary>What ${u(i.name)} asks</summary>
               <div class="inbox-decision-asks-text markdown-body">${vt(i.prompt)}</div></details>`:"";let r="";e.kind==="sprint_ritual"&&s&&!i.attestation?r='<div class="inbox-decision-status">Waiting on an attestation.</div>':s&&!Mn(i)?r=o?`<div class="inbox-decision-status">Sent back by ${u(o.rejected_by_name||"someone")}: “${u(o.note||"")}”. Waiting on a new attestation.</div>`:'<div class="inbox-decision-status">Not attested any more. Waiting on a new attestation.</div>':!s&&o&&(r=`<div class="inbox-decision-status">Sent back by ${u(o.rejected_by_name||"someone")}: “${u(o.note||"")}”.</div>`);const l=i.attestation;return s?l?{meta:rv(l.attested_by_name||"Someone","attested"),body:`<div class="inbox-expanded-body inbox-expanded-markdown">
                ${l.note?`<div class="markdown-body">${vt(l.note)}</div>`:'<div class="text-muted">No note.</div>'}
                ${Eg(l)}
            </div>`,after:Kd(i)+a+r}:{meta:"",body:"",after:a+r}:{meta:"Waiting on a sign-off",body:i.prompt?`<div class="inbox-expanded-body inbox-expanded-markdown"><div class="markdown-body">${vt(i.prompt)}</div></div>`:"",after:r}}function rv(e,t){return`${u(e)} ${u(t)}`}const lS={assignment:"assigned you this",mention:"mentioned you",review_requested:"attested",gate_rejected:"sent it back",agent_status:"changed your agent"};function ds(e){const t=Lt.get(e.id),n=(t==null?void 0:t.state)==="ready"?t.ritual:null;if(!n||!oS(e))return null;if(e.kind==="sprint_ritual")return n.approval_mode==="gate"?n.attestation?null:n:n.attestation&&!n.attestation.approved_at?n:null;if(e.kind==="review_requested")return Mn(n)?n:null;const i=n.last_rejection&&!n.last_rejection.superseded_at;return!n.attestation&&!i?n:null}function cS(e){if(!gu(e))return[];const t=ds(e);if(e.kind==="sprint_ritual"){if(!t)return[];const a=vu(e,t);return Wg(a,{approveAction:a==="review"?"approve-inbox-entry":"sign-off-inbox-entry",size:"sm",busy:pn.has(e.id),data:{entryId:e.id,ritualId:t.id,projectId:e.project_id,ritualName:t.name,...a==="gate"?{ritualArtifact:t.artifact||""}:{}}})}const n=aS(e)?`<button type="button" class="inbox-action-btn" data-action="comment-inbox-entry"
        data-entry-id="${m(e.id)}">Comment…</button>`:"";if(!t)return n?[n]:[];const i=e.kind==="review_requested",[s,o]=Wg(i?"review":"gate",{approveAction:i?"approve-inbox-entry":"sign-off-inbox-entry",sendBackAction:"send-back-inbox-entry",size:"sm",sendBackClass:"inbox-action-btn",busy:pn.has(e.id),data:{entryId:e.id,ritualId:t.id,issueId:e.issue_id,ritualName:t.name,...i?{}:{ritualArtifact:t.artifact||""}}});return[s,o,n].filter(Boolean)}const dS=()=>["approve-inbox-entry","sign-off-inbox-entry","send-back-inbox-entry","comment-inbox-entry"].map(e=>`#${Re.id} [data-action="${e}"]`).join(", ");function lv(e,t){document.querySelectorAll(dS()).forEach(n=>{n.dataset.entryId===e&&(t?(n.setAttribute("aria-disabled","true"),n.setAttribute("aria-busy","true")):(n.removeAttribute("aria-disabled"),n.removeAttribute("aria-busy")))})}async function bu(e,{comment:t=null}={}){if(pn.has(e))return!1;const n=le().find(l=>l.id===e),i=n?ds(n):null;if(!i)return n&&_("This is no longer waiting on a decision from you.","error"),!1;const s=vu(n,i)==="review",o=n.kind==="sprint_ritual";pn.add(e),lv(e,!0);const a=`${s?"approve":"sign off on"} ${i.name}`;try{t&&s&&as.get(e)!==t&&(Si(await g.createComment(n.issue_id,t)),as.set(e,t)),o?s?await g.approveAttestation(i.id,n.project_id):await g.completeGateRitual(i.id,n.project_id,t||null):s?await g.approveTicketRitual(i.id,n.issue_id):await g.completeTicketGateRitual(i.id,n.issue_id,t||null)}catch(l){return pn.delete(e),lv(e,!1),I(a,l),cs(n,{force:!0}),!1}pn.delete(e),Lt.delete(e),as.delete(e);const r=n.issue_identifier?` on ${n.issue_identifier}`:"";return o&&sS(n.project_id),_(`${s?"Approved":"Signed off on"} ${i.name}${r}.`,"success"),pi(e),!0}function uS(e){if(pn.has(e.entryId))return;const t=le().find(s=>s.id===e.entryId);if((t==null?void 0:t.kind)==="sprint_ritual"){const s=e.entryId,o=ds(t);Mf(e.ritualId,e.projectId,e.ritualName,e.ritualArtifact||"",()=>{Lt.delete(s),pi(s)},!!(o!=null&&o.note_required),()=>cs(t,{force:!0}));return}const n=t?ds(t):null,i=!!(n!=null&&n.note_required);if(e.ritualArtifact||i){const s=e.entryId;jf(e.ritualId,e.issueId,e.ritualName,e.ritualArtifact||"",()=>{Lt.delete(s),pi(s)},i,()=>{t&&cs(t,{force:!0})});return}bu(e.entryId)}function pS(e){const t=e.entryId;pn.has(t)||Rf(e.ritualId,e.issueId,e.ritualName,()=>{Lt.delete(t),pi(t)})}function mS(e){const t=le().find(c=>c.id===e);if(!t||!t.issue_id||pn.has(e))return;const n=ds(t),i=!!n&&!(t.kind==="gate_pending"&&n.artifact),s=t.kind==="review_requested"?"Comment and approve":"Comment and sign off",o=t.issue_identifier||"the ticket";document.getElementById("modal-title").textContent=`Comment on ${o}`,document.getElementById("modal-content").innerHTML=`
        <form id="inbox-comment-form" class="inbox-comment-form" novalidate>
            <div class="form-group">
                <label for="inbox-comment-text">Comment</label>
                <textarea id="inbox-comment-text" rows="5" required aria-describedby="inbox-comment-help"
                    placeholder="${m(n?"Questions, or what has to change.":"Your comment")}"></textarea>
                <p class="form-help" id="inbox-comment-help">${i&&t.kind==="gate_pending"?`Comment posts it on ${u(o)}; Comment and sign off saves it as the sign-off note.`:`Posted on ${u(o)}.`}${n?" To stop it until something changes, use Send back instead.":""}</p>
                <p class="form-error hidden" id="inbox-comment-error" role="alert">Add a comment first.</p>
            </div>
            <div class="inbox-comment-actions">
                <button type="button" class="btn btn-secondary" data-action="close-inbox-comment">Cancel</button>
                ${i?`<button type="submit" class="btn btn-secondary" value="comment">Comment</button>
                       <button type="submit" class="btn btn-primary" value="decide">${u(s)}</button>`:'<button type="submit" class="btn btn-primary" value="comment">Comment</button>'}
            </div>
        </form>
    `;const a=document.getElementById("inbox-comment-form"),r=document.getElementById("inbox-comment-text"),l=document.getElementById("inbox-comment-error");r.addEventListener("input",()=>{r.value.trim()&&l.classList.add("hidden")}),r.addEventListener("keydown",c=>{if(c.key==="Enter"&&(c.metaKey||c.ctrlKey)){c.preventDefault();const d=a.querySelector('button.btn-primary[type="submit"]');a.requestSubmit?a.requestSubmit(d||void 0):d==null||d.click()}}),a.addEventListener("submit",async c=>{var v,w;if(c.preventDefault(),!r.value.trim()){l.classList.remove("hidden"),r.focus();return}const d=[...a.querySelectorAll('button[type="submit"]')];d.forEach(y=>{y.disabled=!0});const p=((v=c.submitter)==null?void 0:v.value)==="decide";if(await fS(e,r.value,{decide:p})){F();return}d.forEach(y=>{document.contains(y)&&(y.disabled=!1)});const h=le().find(y=>y.id===e);(!h||!ds(h))&&((w=a.querySelector('button[value="decide"]'))==null||w.remove())}),z(),r.focus()}async function fS(e,t,{decide:n=!1}={}){const i=(t||"").trim(),s=le().find(a=>a.id===e);if(!i||!s||!s.issue_id)return!1;if(n)return bu(e,{comment:i});if(as.get(e)===i)return as.delete(e),_(`Comment posted on ${s.issue_identifier||"the ticket"}.`,"success"),!0;let o;try{o=await g.createComment(s.issue_id,i)}catch(a){return I(`comment on ${s.issue_identifier||"the ticket"}`,a),!1}return Si(o),_(`Comment posted on ${s.issue_identifier||"the ticket"}.`,"success"),!0}const hS='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>',gS='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="12" height="3" rx="1"/><path d="M3 6v6.5a1 1 0 001 1h8a1 1 0 001-1V6M6.5 9h3"/></svg>';function vS(e){const t=[...(e||"").trim()][0];return t?t.toUpperCase():"•"}function Xr(e){const t=!e.read_at,n=e.id===Ie,i=UI[e.kind]||e.kind,s=`badge badge-inbox-${e.kind}`,o=e.kind==="sprint_ritual"&&e.project_id?re().find(c=>c.id===e.project_id):null,a=e.issue_identifier||e.document_title||(o==null?void 0:o.name)||"",r=[`data-entry-id="${m(e.id)}"`,e.issue_id?`data-issue-id="${m(e.issue_id)}"`:"",e.document_id?`data-document-id="${m(e.document_id)}"`:""].filter(Boolean).join(" "),l=`inbox-panel-${e.id}`;return`
        <div class="inbox-row${t?" inbox-row-unread":""}${n?" inbox-row-expanded":""}"
             ${r}>
            <div class="inbox-row-main">
                <button type="button" class="inbox-row-toggle" data-action="toggle-inbox-expand"
                        data-entry-id="${m(e.id)}"
                        aria-expanded="${n?"true":"false"}"${n?` aria-controls="${m(l)}"`:""}>
                    ${t?'<span class="inbox-row-unread-dot" title="Unread"></span>':'<span class="inbox-row-dot-spacer" aria-hidden="true"></span>'}
                    <span class="inbox-row-avatar" aria-hidden="true">${u(vS(e.source_user_name))}</span>
                    <span class="inbox-row-header">
                        <span class="${m(s)}">${u(i)}</span>
                        ${a?`<span class="inbox-row-source">${u(a)}</span>`:""}
                        ${e.archived_at?'<span class="inbox-row-archived text-muted">archived</span>':""}
                    </span>
                    <span class="inbox-row-text">
                        <span class="inbox-row-title">${u(e.title)}</span>
                        ${!n&&e.body?`<span class="inbox-row-body">${u(e.body)}</span>`:""}
                    </span>
                </button>
                ${n?bS(e,a,l):""}
            </div>
            <div class="inbox-row-meta">
                <span class="inbox-row-hover-actions">
                    ${t?`<button type="button" class="inbox-row-action" data-action="mark-inbox-read"
                        data-entry-id="${m(e.id)}" title="Mark read" aria-label="Mark read">${hS}</button>`:""}
                    ${e.archived_at?"":`<button type="button" class="inbox-row-archive inbox-row-action" data-action="archive-inbox-entry"
                        data-entry-id="${m(e.id)}" title="Archive (e)" aria-label="Archive">${gS}</button>`}
                </span>
                <span class="inbox-row-time">${u(F$(e.created_at))}</span>
            </div>
        </div>
    `}function bS(e,t,n){const i=e.kind==="assignment"&&e.source_user_id&&e.issue_id,s=e.issue_id||e.document_id,o=e.source_user_name,a=t?`Open ${u(t)}`:"Open",r=gu(e),l=[...r?cS(e):[],i?`<button type="button" class="inbox-action-btn" data-action="reassign-inbox-entry"
                    data-entry-id="${m(e.id)}"${os.has(e.id)?' aria-disabled="true" aria-busy="true"':""}>Reassign back${o?` to ${u(o)}`:""}</button>`:"",s?`<button type="button" class="inbox-action-btn" data-action="open-inbox-full"
                    data-entry-id="${m(e.id)}"
                    ${e.issue_id?`data-issue-id="${m(e.issue_id)}"`:""}
                    ${e.document_id?`data-document-id="${m(e.document_id)}"`:""}>${a}</button>`:"",e.archived_at?"":`<button type="button" class="inbox-action-btn" data-action="archive-inbox-entry"
                data-entry-id="${m(e.id)}">Archive</button>`].filter(Boolean).join(""),c=r?rS(e):null,d=lS[e.kind],p=o&&e.source_user_id!==e.recipient_user_id,f=c?c.meta:p&&d?rv(o,d):"",h=c?c.body:e.body?`<div class="inbox-expanded-body">${u(e.body)}</div>`:"";return`
        <div class="inbox-row-expanded-panel" id="${m(n)}" role="region"
             aria-label="${m(e.title)}">
            ${f?`<div class="inbox-expanded-source">${f}</div>`:""}
            ${h||""}
            ${(c==null?void 0:c.after)||""}
            <div class="inbox-action-bar">${l}</div>
        </div>
    `}const cv={all:{noun:"items",heading:"Inbox zero",description:"Approvals, mentions, assignments, and more will show up here."},approvals:{noun:"approvals",heading:"Nothing to approve",description:"Reviews, gates and sprint rituals waiting on you show up here. Rituals are the checks a project runs when tickets are claimed or closed and when a sprint closes."},mentions:{noun:"mentions",heading:"No mentions",description:"Comments that @mention you will show up here."},assigned:{noun:"assignments",heading:"Nothing newly assigned",description:"Tickets someone assigns to you will show up here."}};function us(){const e=document.getElementById(Re.id);if(!e)return;const t=le();if(Re.id!==Qr){e.innerHTML=t.length?t.map(Xr).join(""):Re.empty||"";return}if(t.length===0){const n=cv[rt]||cv.all;e.innerHTML=Y({icon:W.inbox,heading:Kt?`No unread ${n.noun}`:n.heading,description:Kt?"Nothing unread right now.":n.description});return}e.innerHTML=wS(t)}function yS(e,t=new Date){const n=new Date(e);if(Number.isNaN(n.getTime()))return"Older";const i=o=>new Date(o.getFullYear(),o.getMonth(),o.getDate()).getTime(),s=Math.round((i(t)-i(n))/864e5);return s<=0?"Today":s===1?"Yesterday":s<7?"Last 7 days":"Older"}function wS(e){let t="";if(rt==="approvals"){const i=[];for(;e.length&&e[0].kind==="sprint_ritual";)i.push(e[0]),e=e.slice(1);i.length&&(t=`
        <section class="inbox-group inbox-sprint-close" aria-labelledby="inbox-group-sprint">
            <h3 class="inbox-group-header" id="inbox-group-sprint">Sprint close <span class="section-count">${i.length}</span></h3>
            <p class="inbox-group-note text-muted">The sprint closes when these are done.</p>
            ${i.map(s=>Xr(s)).join("")}
        </section>`)}const n=[];for(const i of e){const s=yS(i.created_at),o=n[n.length-1];o&&o.label===s?o.entries.push(i):n.push({label:s,entries:[i]})}return t+n.map((i,s)=>`
        <section class="inbox-group" aria-labelledby="inbox-group-${s}">
            <h3 class="inbox-group-header" id="inbox-group-${s}">${u(i.label)}</h3>
            ${i.entries.map(o=>Xr(o)).join("")}
        </section>
    `).join("")}async function $S(e){var s;const t=le().find(o=>o.id===e);if(!t||t.read_at)return;const n=new Date().toISOString();$t.set(e,{readAt:n,confirmedAfter:null});try{await g.markInboxRead(e)}catch(o){((s=$t.get(e))==null?void 0:s.readAt)===n&&$t.delete(e);const a=le().find(r=>r.id===e);a&&a.read_at===n&&(a.read_at=null,qt([...le()]),Pn([e])),console.error("Failed to mark inbox entry read:",o);return}hu(e);const i=le().find(o=>o.id===e);i&&!i.read_at?(i.read_at=n,qt([...le()]),Xs(Math.max(0,qa()-1)),ls(),Pn([e])):rs()}async function kS(){const e=A();if(!(!e||rt!=="all"))try{await g.markAllInboxRead(e.id);const t=new Date().toISOString();for(const n of le())n.read_at||$t.set(n.id,{readAt:t,confirmedAfter:ss});qt(le().map(n=>({...n,read_at:n.read_at||t}))),Xs(0),ls(),us(),C()==="inbox"&&ui({background:!0})}catch(t){I("mark all inbox entries read",t)}}function _S(e){e.entryId&&$S(e.entryId),e.issueId?ge(e.issueId):e.documentId&&xe(e.documentId)}function ES(e){var n,i;const t=(n=e==null?void 0:e.dataset)==null?void 0:n.entryId;t&&((i=le().find(s=>s.id===t))!=null&&i.archived_at||pi(t))}function xS(e){var t;(t=e==null?void 0:e.dataset)!=null&&t.entryId&&tv(e.dataset.entryId)}const IS='a[href], button, input, textarea, select, label, summary, [contenteditable]:not([contenteditable="false"])';function SS(e,t){if(!e||e===t||!e.closest)return!1;const n=e.closest(IS);return n&&n!==t&&(t!=null&&t.contains(n))?!0:!!e.closest(".inbox-row-expanded-panel")}function TS(e){var n;const t=typeof window<"u"?(n=window.getSelection)==null?void 0:n.call(window):null;return!t||t.isCollapsed||t.toString()===""||!e?!1:e.contains(t.anchorNode)||e.contains(t.focusNode)}typeof document<"u"&&document.addEventListener("toggle",e=>{var n;const t=e.target;!((n=t==null?void 0:t.classList)!=null&&n.contains("inbox-decision-asks"))||!t.dataset.entryId||(t.open?Yr.add(t.dataset.entryId):Yr.delete(t.dataset.entryId))},!0),ae({"toggle-inbox-expand":(e,t,n)=>{var i;e.type==="keydown"&&e.defaultPrevented||e.type==="click"&&TS((i=n==null?void 0:n.closest)==null?void 0:i.call(n,".inbox-row"))||SS(e.target,n)||(e.preventDefault(),t.entryId&&tv(t.entryId))},"open-inbox-full":(e,t)=>{e.preventDefault(),_S(t)},"reassign-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&JI(t.entryId)},"close-inbox-reassign":e=>{e.preventDefault(),F()},"archive-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&pi(t.entryId)},"toggle-inbox-unread-filter":()=>tS(),"set-inbox-filter":(e,t)=>sv(t.filter==="unread"),"mark-inbox-read":(e,t)=>{e.preventDefault(),t.entryId&&ZI(t.entryId)},"mark-all-inbox-read":()=>kS(),"set-inbox-kind":(e,t)=>nS(t.kind),"approve-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&bu(t.entryId)},"sign-off-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&uS(t)},"send-back-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&pS(t)},"close-inbox-comment":e=>{e.preventDefault(),F()},"comment-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&mS(t.entryId)},"retry-inbox-decision":(e,t)=>{e.preventDefault();const n=le().find(i=>i.id===t.entryId);n&&cs(n,{force:!0})},"retry-load-inbox":()=>ui({focusFirst:!0})});let Fo=[],ps=[],mi=[];function yu(){return Fo}function dv(e){Fo=Array.isArray(e)?e:[],uv()}function kt(){return ps}async function Jr(e=null){try{Fo=await(e||g.getMyTeams()),uv()}catch(t){I("load teams",t)}}function uv(){const e=document.getElementById("team-list");Fo.length===0?e.innerHTML='<div class="dropdown-item" style="color: var(--text-secondary)">No teams yet</div>':e.innerHTML=Fo.map(t=>`
            <button class="dropdown-item" data-action="select-team" data-team-json="${m(JSON.stringify(t))}">${u(t.name)}</button>
        `).join("")}async function el(e,t=!1,{seed:n=null}={}){fi=null,Ti(e),hv(),document.getElementById("current-team-name").textContent=e.name;const i=document.getElementById("mobile-team-name");i&&(i.textContent=e.name);const s=document.getElementById("team-description-text");if(s&&(s.textContent=e.description||""),document.getElementById("team-dropdown").classList.add("hidden"),Bf(e.id),n&&AS(n)){let o=!1;try{CS(n),fi=e.id,t?qc():H(C()||"my-issues"),o=!0}catch(a){console.error("Failed to paint from the boot cache:",a),fi=null}if(o){pv(e).catch(a=>console.error("Failed to refresh team data:",a));return}}await pv(e),t?qc():H(C()||"my-issues")}let fi=null;function LS(){var e;return fi&&fi===((e=A())==null?void 0:e.id)?fi:null}async function pv(e){var t;await Promise.all([bt(),YS(),DS(),Bk(),rs()]),((t=A())==null?void 0:t.id)===e.id&&(fi=e.id)}function AS(e){const t=new URLSearchParams(window.location.search).get("project"),n=t==null?void 0:t.toUpperCase();return!t||Array.isArray(e.projects)&&e.projects.some(i=>i.id===t||typeof i.key=="string"&&i.key.toUpperCase()===n)}function CS(e){Q$(Array.isArray(e.projects)?e.projects:[]),Jm(),Xm(),Qs(Array.isArray(e.labels)?e.labels:[]),ps=Array.isArray(e.members)?e.members:[],Ak(e.agents),ao(kt,dt),Di(),Qk(e.issues)}function mv(){document.getElementById("team-dropdown").classList.toggle("hidden")}function BS(){document.getElementById("user-dropdown").classList.toggle("hidden")}async function DS(){var t,n;const e=(t=A())==null?void 0:t.id;if(e)try{const i=await g.getTeamMembers(e);if(((n=A())==null?void 0:n.id)!==e)return;ps=i,ao(kt,dt),Di()}catch(i){console.error("Failed to load team members:",i),I("load team members",i)}}function MS(){return Array(3).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
            </div>
        </div>
    `).join("")}let wu=0;async function fv(){var n,i;const e=(n=A())==null?void 0:n.id;if(!e)return;const t=++wu;try{const s=await g.getTeamMembers(e);if(t!==wu||((i=A())==null?void 0:i.id)!==e)return;ps=s,ao(kt,dt),Di()}catch(s){if(t!==wu)return;ps=[],I("load team members",s)}RS()}function ms(){var n;const e=(n=J())==null?void 0:n.id,t=ps.find(i=>i.user_id===e);return(t==null?void 0:t.role)==="admin"||(t==null?void 0:t.role)==="owner"}function RS(){var t;const e=ms();for(const n of["invite-member-btn","edit-team-btn"])(t=document.getElementById(n))==null||t.classList.toggle("hidden",!e)}let tl=0;async function nl(){var i;if(!A())return;const e=++tl,t=A().id,n=document.getElementById("team-invitations-list");n&&(n.innerHTML=MS());try{const s=await g.getTeamInvitations(t);if(e!==tl||((i=A())==null?void 0:i.id)!==t)return;mi=s,$u()}catch(s){if(e!==tl)return;if((s==null?void 0:s.status)===403){mi=[],$u();return}console.error("Failed to load team invitations:",s),gv(!0),document.getElementById("team-invitations-list").innerHTML=`
      <div class="empty-state empty-state-error" style="padding: 1rem">
        <h3>Couldn't load invitations</h3>
        <button class="btn btn-secondary btn-small" data-action="retry-load-team-invitations">Retry</button>
      </div>
    `}}function hv(){tl++,mi=[],$u()}function gv(e){var t;(t=document.getElementById("people-invitations"))==null||t.classList.toggle("hidden",!e)}function $u(){const e=document.getElementById("team-invitations-list");if(!e)return;const t=document.getElementById("people-invitations-count");if(t&&(t.textContent=String(mi.length)),gv(mi.length>0),mi.length===0){e.innerHTML="";return}const n=ms();e.innerHTML=mi.map(i=>`
        <div class="list-row-2line">
            <div class="list-row-main">
                <div class="list-row-title">${u(i.email)}</div>
                <div class="list-row-sub">Invited as ${u(i.role)} · expires ${new Date(i.expires_at).toLocaleDateString()}</div>
            </div>
            ${n?`<div class="list-row-right">
            <button class="btn btn-secondary btn-small" data-action="issue-invitation-code" data-invitation-id="${m(i.id)}" title="For an invitee whose verification email never arrives">Code for invitee</button>
            <button class="btn btn-danger-outline btn-small" data-action="delete-invitation" data-invitation-id="${m(i.id)}">Cancel</button>
            </div>`:""}
        </div>
    `).join("")}function vv(){document.getElementById("modal-title").textContent="Invite Team Member",document.getElementById("modal-content").innerHTML=`
        <form data-action="invite-member">
            <div class="form-group">
                <label for="invite-email">Email</label>
                <input type="email" id="invite-email" required>
            </div>
            <div class="form-group">
                <label for="invite-role">Role</label>
                <select id="invite-role">
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                </select>
            </div>
            <button type="submit" class="btn btn-primary">Send Invitation</button>
        </form>
    `,z()}async function jS(e){e.preventDefault();const t=document.getElementById("invite-email").value,n=document.getElementById("invite-role").value;try{const i=await g.createInvitation(A().id,t,n);if(await nl(),i&&i.accept_url)return NS(t,qS(i.accept_url),i.email_queued===!0),!1;F(),_("Invitation created. An email was queued; delivery isn't confirmed.","info")}catch(i){PS(i)?_(`${i.message} Its Cancel button is under Pending Invitations.`,"error"):I("send invitation",i)}return!1}function PS(e){if((e==null?void 0:e.status)!==409)return!1;const t=e.detail;return t&&typeof t=="object"?t.error_code==="invitation_pending":typeof t=="string"&&t.includes("pending invitation")}function bv(e){let t=String(e??"").trim();if(!t||/[/?#@\\\s%]/.test(t))return!1;t.includes(":")&&!t.startsWith("[")&&(t=`[${t}]`);let n;try{n=new URL(`http://${t}/`).hostname}catch{return!1}return n=n.replace(/\.$/,""),n==="localhost"||n.endsWith(".localhost")||/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(n)||n==="0.0.0.0"?!0:/^\[::(1|ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}|ffff:0:0)?\]$/.test(n)}function qS(e,t=window.location.origin){let n,i;try{n=new URL(e),i=new URL(t)}catch{return e}return!bv(n.hostname)||bv(i.hostname)?e:i.origin+n.pathname}function NS(e,t,n=!1){var o;const i=u(e),s=n?`An email was queued to ${i}; delivery isn't confirmed, so you can also pass on this link. You won't be able to see it again.`:`This server does not send email: send this link to ${i} yourself. You won't be able to see it again.`;document.getElementById("modal-title").textContent="Invitation Created",document.getElementById("modal-content").innerHTML=`
        <div class="api-key-created">
            <p class="warning-text">${s}</p>
            <div class="api-key-display">
                <code id="invite-link">${u(t)}</code>
                <button type="button" class="btn btn-secondary" data-action="copy-invite-link">Copy link</button>
            </div>
            <button type="button" class="btn btn-secondary" data-action="dismiss-invite-link">Done</button>
        </div>
    `,Ye()||z(),(o=document.querySelector('[data-action="copy-invite-link"]'))==null||o.focus(),yv()}function yv(e="invite-link"){const t=document.getElementById("modal-overlay");if(!t||typeof MutationObserver>"u")return;const n=new MutationObserver(()=>{if(!t.classList.contains("hidden"))return;n.disconnect(),document.getElementById(e)&&(document.getElementById("modal-content").innerHTML="")});n.observe(t,{attributes:!0,attributeFilter:["class"]})}async function OS(){const e=document.getElementById("invite-link");if(e)try{await navigator.clipboard.writeText(e.textContent),_("Invitation link copied","success")}catch{const t=document.createRange();t.selectNodeContents(e);const n=window.getSelection();n.removeAllRanges(),n.addRange(t),_("Could not copy: the link is selected, copy it by hand","error")}}async function HS(e){let t;try{t=await g.issueInvitationVerificationCode(A().id,e)}catch(n){I("get a verification code",n);return}US(t)}function FS(e,t){const n=new Date(e).getTime(),i=new Date(t).getTime();if(Number.isNaN(n)||Number.isNaN(i))return"invitation time unknown";const s=Math.abs(n-i)/1e3;let o;return s<3600?o=`${Math.max(1,Math.round(s/60))} min`:s<2*86400?o=`${Math.round(s/3600)} h`:o=`${Math.round(s/86400)} days`,`${o} ${n>=i?"after":"before"} the invitation was created`}function US(e){const t=(e==null?void 0:e.account)||{},n=t.created_at?new Date(t.created_at).toLocaleString():"",i=FS(t.created_at,e==null?void 0:e.invitation_created_at),s=e!=null&&e.expires_at?new Date(e.expires_at).toLocaleTimeString():"";document.getElementById("modal-title").textContent="Invitation Code",document.getElementById("modal-content").innerHTML=`
        <div class="api-key-created">
            <p class="warning-text">Send this code only through a channel you already trust for the invitee, never to whoever asked you for it. Anyone who saw the link can sign up with their address and ask, and chooses the name shown below.</p>
            <p>The account it is for:</p>
            <ul class="invitation-code-account">
                <li>Name: <strong>${u(t.name||"")}</strong></li>
                <li>Email: ${u(t.email||"")}</li>
                <li>Signed up: ${u(n)} (${u(i)})</li>
                <li>Already in a team: ${t.member_of_any_team?"yes":"no"}</li>
            </ul>
            <p class="warning-text">A signup shortly after you sent the link fits both the invitee and someone who saw the link: confirm with the invitee directly. One that predates the invitation was not made from the link, but check that the invitee recognises it. If they don't, don't give out the code: cancel the invitation.</p>
            <div class="api-key-display">
                <code id="invitation-code">${u((e==null?void 0:e.code)||"")}</code>
            </div>
            <p>Expires at ${u(s)}. It lets that account accept this invitation only: they enter it on the invitation page, or run <code>chaotic team accept-invite &lt;link&gt; --code &lt;code&gt;</code>. You won't be able to see it again.</p>
            <button type="button" class="btn btn-secondary" data-action="dismiss-invite-link">Done</button>
        </div>
    `,Ye()||z(),yv("invitation-code")}async function GS(e){if(confirm("Are you sure you want to remove this member?"))try{await g.removeMember(A().id,e),await fv(),_("Member removed!","success"),window.dispatchEvent(new CustomEvent("chaotic:member-removed",{detail:{userId:e}}))}catch(t){I("remove member",t)}}async function zS(e){try{await g.deleteInvitation(A().id,e),await nl(),_("Invitation canceled!","success")}catch(t){I("cancel invitation",t)}}function wv(){mv(),document.getElementById("modal-title").textContent="Create Team",document.getElementById("modal-content").innerHTML=`
        <form data-action="create-team">
            <div class="form-group">
                <label for="team-name">Team Name</label>
                <input type="text" id="team-name" required>
            </div>
            <div class="form-group">
                <label for="team-key">Team Key (2-10 uppercase letters/numbers)</label>
                <input type="text" id="team-key" pattern="[A-Z0-9]{2,10}" required
                    style="text-transform: uppercase">
            </div>
            <div class="form-group">
                <label for="team-description">Description</label>
                <textarea id="team-description"></textarea>
            </div>
            <button type="submit" class="btn btn-primary">Create Team</button>
        </form>
    `,z()}function VS(){A()&&(document.getElementById("modal-title").textContent="Edit Team",document.getElementById("modal-content").innerHTML=`
        <form data-action="update-team">
            <div class="form-group">
                <label for="team-name">Team Name</label>
                <input type="text" id="team-name" value="${m(A().name)}" required>
            </div>
            <div class="form-group">
                <label for="team-key">Team Key</label>
                <input type="text" id="team-key" value="${m(A().key)}" disabled class="input-disabled">
                <small class="form-hint">Team key cannot be changed</small>
            </div>
            <div class="form-group">
                <label for="team-description">Description</label>
                <textarea id="team-description">${u(A().description||"")}</textarea>
            </div>
            <div class="form-actions">
                <button type="submit" class="btn btn-primary">Save Changes</button>
            </div>
        </form>
    `,z())}async function KS(e){e.preventDefault();const t={name:document.getElementById("team-name").value,key:document.getElementById("team-key").value.toUpperCase(),description:document.getElementById("team-description").value};try{const n=await g.createTeam(t);await Jr(),await el(n),F(),_("Team created!","success")}catch(n){I("create team",n)}return!1}async function WS(e){if(e.preventDefault(),!A())return!1;const t={name:document.getElementById("team-name").value,description:document.getElementById("team-description").value};try{const n=await g.updateTeam(A().id,t);Ti(n),document.getElementById("current-team-name").textContent=n.name;const i=document.getElementById("team-description-text");i&&(i.textContent=n.description||""),await Jr(),F(),_("Team updated!","success")}catch(n){I("update team",n)}return!1}async function YS(){var t,n;const e=(t=A())==null?void 0:t.id;if(e)try{const i=await g.getLabels(e);if(((n=A())==null?void 0:n.id)!==e)return;Qs(i)}catch(i){console.error("Failed to load labels:",i),I("load labels",i)}}document.addEventListener("click",e=>{if(!e.target.closest(".team-selector")&&!e.target.closest("#team-dropdown")){const t=document.getElementById("team-dropdown");t&&t.classList.add("hidden")}if(!e.target.closest(".user-menu")&&!e.target.closest("#user-dropdown")){const t=document.getElementById("user-dropdown");t&&t.classList.add("hidden")}}),ae({"select-team":(e,t)=>{el(JSON.parse(t.teamJson))},"remove-member":(e,t)=>{e!=null&&e.type&&e.type!=="click"||GS(t.userId)},"delete-invitation":(e,t)=>{e!=null&&e.type&&e.type!=="click"||zS(t.invitationId)},"issue-invitation-code":(e,t)=>{e!=null&&e.type&&e.type!=="click"||HS(t.invitationId)},"retry-load-team-invitations":()=>{nl()},"invite-member":e=>{jS(e)},"copy-invite-link":()=>{OS()},"dismiss-invite-link":()=>{F()},"create-team":e=>{KS(e)},"update-team":e=>{WS(e)}});let Yt=null,mn=0,fs=null,hs=null,Uo=null,ku=!1;function QS(){return zw()}function $v(){Vw()}function kv(e){const t=e.trim().toUpperCase().split(/\s+/).filter(Boolean);return t.length===0?"":t.length===1?t[0].substring(0,4):t.slice(0,4).map(n=>n[0]).join("")}function ZS(){Yt||(Yt=document.createElement("div"),Yt.id="onboarding-overlay",Yt.className="onboarding-overlay",document.getElementById("app").appendChild(Yt))}function Go(){if(!Yt)return;const e=ku?Ev():_v(),t=e[mn],n=e.map((i,s)=>`<span class="onboarding-dot${s===mn?" active":""}${s<mn?" completed":""}"></span>`).join("");Yt.innerHTML=`
        <div class="onboarding-container">
            <div class="onboarding-progress">${n}</div>
            <div class="onboarding-step">
                ${t.html}
            </div>
        </div>
    `,t.onMount&&t.onMount()}function _v(){return[{html:`
                <h2>Welcome to Chaotic!</h2>
                <p class="onboarding-subtitle">A lightweight issue tracker built for teams that ship from the command line.</p>
                <p class="onboarding-description">Let's set up your workspace. This takes about 30 seconds.</p>
                <div class="onboarding-actions">
                    <button class="btn btn-primary" data-action="onboarding-next">Get Started</button>
                </div>
                <div class="onboarding-skip">
                    <a href="#" data-action="onboarding-skip">Skip setup</a>
                </div>
            `},{html:`
                <h2>Create Your Team</h2>
                <p class="onboarding-subtitle">Teams organize your people and projects.</p>
                <form id="onboarding-team-form" data-action="onboarding-create-team">
                    <div class="form-group">
                        <label for="onboarding-team-name">Team Name</label>
                        <input type="text" id="onboarding-team-name" class="form-input" placeholder="e.g. Engineering" required>
                    </div>
                    <div class="form-group">
                        <label for="onboarding-team-key">Team Key <span class="form-hint">(2-10 chars, used in issue IDs)</span></label>
                        <input type="text" id="onboarding-team-key" class="form-input" pattern="[A-Za-z0-9]{2,10}" style="text-transform: uppercase" placeholder="e.g. ENG" required>
                    </div>
                    <div id="onboarding-team-error" class="onboarding-error hidden"></div>
                    <div class="onboarding-actions">
                        <button type="submit" class="btn btn-primary" id="onboarding-team-submit">Create Team</button>
                    </div>
                </form>
                <div class="onboarding-skip">
                    <a href="#" data-action="onboarding-skip">Skip setup</a>
                </div>
            `,onMount(){const e=document.getElementById("onboarding-team-name"),t=document.getElementById("onboarding-team-key");e.addEventListener("input",()=>{t.dataset.manual||(t.value=kv(e.value))}),t.addEventListener("input",()=>{t.dataset.manual="true"}),e.focus()}},{html:`
                <h2>Create Your First Project</h2>
                <p class="onboarding-subtitle">Projects group related issues. One per repo or component.</p>
                <form id="onboarding-project-form" data-action="onboarding-create-project">
                    <div class="form-group">
                        <label for="onboarding-project-name">Project Name</label>
                        <input type="text" id="onboarding-project-name" class="form-input" placeholder="e.g. Backend API" required>
                    </div>
                    <div class="form-group">
                        <label for="onboarding-project-key">Project Key <span class="form-hint">(2-10 chars)</span></label>
                        <input type="text" id="onboarding-project-key" class="form-input" pattern="[A-Za-z0-9]{2,10}" style="text-transform: uppercase" placeholder="e.g. API" required>
                    </div>
                    <div id="onboarding-project-error" class="onboarding-error hidden"></div>
                    <div class="onboarding-actions">
                        <button type="submit" class="btn btn-primary" id="onboarding-project-submit">Create Project</button>
                    </div>
                </form>
                <div class="onboarding-skip">
                    <a href="#" data-action="onboarding-skip">Skip setup</a>
                </div>
            `,onMount(){const e=document.getElementById("onboarding-project-name"),t=document.getElementById("onboarding-project-key");e.addEventListener("input",()=>{t.dataset.manual||(t.value=kv(e.value))}),t.addEventListener("input",()=>{t.dataset.manual="true"}),e.focus()}},{html:`
                <h2>Create Your First Issue</h2>
                <p class="onboarding-subtitle">What's the first thing your team needs to work on?</p>
                <form id="onboarding-issue-form" data-action="onboarding-create-issue">
                    <div class="form-group">
                        <label for="onboarding-issue-title">Issue Title</label>
                        <input type="text" id="onboarding-issue-title" class="form-input" placeholder="e.g. Set up CI pipeline" required>
                    </div>
                    <div id="onboarding-issue-error" class="onboarding-error hidden"></div>
                    <div class="onboarding-actions">
                        <button type="submit" class="btn btn-primary" id="onboarding-issue-submit">Create Issue</button>
                    </div>
                </form>
                <div class="onboarding-skip">
                    <a href="#" data-action="onboarding-skip">Skip setup</a>
                </div>
            `,onMount(){document.getElementById("onboarding-issue-title").focus()}},{html:`
                <h2>You're all set!</h2>
                <div class="onboarding-summary">
                    <div class="onboarding-summary-item">
                        <span class="onboarding-check">&#10003;</span>
                        <span>Team: <strong id="onboarding-done-team"></strong></span>
                    </div>
                    <div class="onboarding-summary-item">
                        <span class="onboarding-check">&#10003;</span>
                        <span>Project: <strong id="onboarding-done-project"></strong></span>
                    </div>
                    <div class="onboarding-summary-item">
                        <span class="onboarding-check">&#10003;</span>
                        <span>Issue: <strong id="onboarding-done-issue"></strong></span>
                    </div>
                </div>
                <div class="onboarding-tips">
                    <h3>Quick reference</h3>
                    <div class="onboarding-tip"><kbd>C</kbd> Create a new issue</div>
                    <div class="onboarding-tip"><kbd>/</kbd> Search issues</div>
                    <div class="onboarding-tip"><kbd>Cmd+K</kbd> Command palette</div>
                </div>
                <div class="onboarding-actions">
                    <button class="btn btn-primary" data-action="onboarding-finish">Go to Home</button>
                </div>
            `,onMount(){const e=document.getElementById("onboarding-done-team"),t=document.getElementById("onboarding-done-project"),n=document.getElementById("onboarding-done-issue");e&&fs&&(e.textContent=`${fs.name} (${fs.key})`),t&&hs&&(t.textContent=`${hs.name} (${hs.key})`),n&&Uo&&(n.textContent=`${Uo.identifier} - ${Uo.title}`)}}]}function Ev(){const e='<div class="onboarding-skip"><a href="#" data-action="onboarding-finish">Close tour</a></div>';return[{html:`
                <h2>Welcome Back!</h2>
                <p class="onboarding-subtitle">Here's a quick tour of Chaotic.</p>
                <div class="onboarding-tips">
                    <h3>Your Home</h3>
                    <p class="onboarding-description">Home shows your assigned issues and recent activity across all projects.</p>
                </div>
                <div class="onboarding-actions">
                    <button class="btn btn-primary" data-action="onboarding-next">Next</button>
                </div>
                ${e}
            `},{html:`
                <h2>Keyboard Shortcuts</h2>
                <p class="onboarding-subtitle">Work faster with shortcuts.</p>
                <div class="onboarding-tips">
                    <div class="onboarding-tip"><kbd>C</kbd> Create a new issue</div>
                    <div class="onboarding-tip"><kbd>/</kbd> Search issues</div>
                    <div class="onboarding-tip"><kbd>Cmd+K</kbd> Command palette</div>
                    <div class="onboarding-tip"><kbd>B</kbd> Switch to board view</div>
                    <div class="onboarding-tip"><kbd>D</kbd> Go to dashboard</div>
                </div>
                <div class="onboarding-actions">
                    <button class="btn btn-primary" data-action="onboarding-next">Next</button>
                </div>
                ${e}
            `},{html:`
                <h2>CLI Integration</h2>
                <p class="onboarding-subtitle">Manage issues from your terminal.</p>
                <div class="onboarding-tips">
                    <div class="onboarding-tip"><code>chaotic issue list</code> List issues</div>
                    <div class="onboarding-tip"><code>chaotic issue create "Title"</code> Create an issue</div>
                    <div class="onboarding-tip"><code>chaotic issue update ID --status done</code> Close an issue</div>
                    <div class="onboarding-tip"><code>chaotic status</code> Show current context</div>
                </div>
                <div class="onboarding-actions">
                    <button class="btn btn-primary" data-action="onboarding-finish">Got it!</button>
                </div>
                ${e}
            `}]}function _u(e,t){const n=document.getElementById(e);n&&(n.textContent=t,n.classList.remove("hidden"))}function Eu(e){const t=document.getElementById(e);t&&(t.textContent="",t.classList.add("hidden"))}function gs(e,t){const n=document.getElementById(e);n&&(n.disabled=t,t?(n.dataset.originalText=n.textContent,n.textContent="Creating..."):n.dataset.originalText&&(n.textContent=n.dataset.originalText))}function XS(){const e=ku?Ev():_v();mn<e.length-1&&(mn++,Go())}function JS(){$v(),Iv(),hi()}function e1(){$v(),Iv(),hi()}async function t1(e){e.preventDefault(),Eu("onboarding-team-error"),gs("onboarding-team-submit",!0);const t=document.getElementById("onboarding-team-name").value.trim(),n=document.getElementById("onboarding-team-key").value.toUpperCase().trim();try{fs=await g.createTeam({name:t,key:n}),mn++,Go()}catch(i){_u("onboarding-team-error",i.message||"Failed to create team"),gs("onboarding-team-submit",!1)}}async function n1(e){e.preventDefault(),Eu("onboarding-project-error"),gs("onboarding-project-submit",!0);const t=document.getElementById("onboarding-project-name").value.trim(),n=document.getElementById("onboarding-project-key").value.toUpperCase().trim();try{hs=await g.createProject(fs.id,{name:t,key:n}),mn++,Go()}catch(i){_u("onboarding-project-error",i.message||"Failed to create project"),gs("onboarding-project-submit",!1)}}async function i1(e){e.preventDefault(),Eu("onboarding-issue-error"),gs("onboarding-issue-submit",!0);const t=document.getElementById("onboarding-issue-title").value.trim();try{Uo=await g.createIssue(hs.id,{title:t}),mn++,Go()}catch(n){_u("onboarding-issue-error",n.message||"Failed to create issue"),gs("onboarding-issue-submit",!1)}}function xv(e=!1){ku=e,mn=0,fs=null,hs=null,Uo=null,ZS(),Go()}function Iv(){Yt&&(Yt.remove(),Yt=null)}function Sv(){Kw(),xv(!0)}ae({"onboarding-next":e=>{e.preventDefault(),XS()},"onboarding-skip":e=>{e.preventDefault(),JS()},"onboarding-finish":e=>{e.preventDefault(),e1()},"onboarding-create-team":e=>{t1(e)},"onboarding-create-project":e=>{n1(e)},"onboarding-create-issue":e=>{i1(e)}});const Tv="/oauth/consent/";function s1(e){if(!e||!e.startsWith(Tv))return null;const t=e.slice(Tv.length);return/^[A-Za-z0-9_-]{16,64}$/.test(t)?t:null}function o1(e){let t;try{t=new URL(e).protocol}catch{return!1}return e.startsWith(t)?t==="https:"||t==="http:"?!0:/^[a-z][a-z0-9+-]*(\.[a-z0-9+-]+)+:$/.test(t):!1}function a1(){let e=document.getElementById("oauth-consent-screen");return e||(e=document.createElement("div"),e.id="oauth-consent-screen",e.className="screen",(document.getElementById("app")||document.body).appendChild(e)),e}function r1(e){document.querySelectorAll(".screen").forEach(t=>t.classList.add("hidden")),e.classList.remove("hidden")}const Lv={builtin:"Built-in sign-in",recognized:"Recognized app",cimd:"Identified by its website",unverified:"Unverified app (registered itself)"};function il(e){const t=Lv[e.trust]||Lv.unverified,n=e.host?` · ${u(e.host)}`:"";return`<span class="oauth-badge oauth-badge-${m(e.trust)}">${u(t)}${n}</span>`}function l1(e,t){return e.teams.map(n=>`<option value="${m(n.id)}"${n.id===t?" selected":""}>${u(n.name)}</option>`).join("")}function c1(e,t){const n=e&&t?e.agents.find(o=>o.id===t):null;if(!n)return"";const i=n.owned_by_viewer?"Your agent":`${u(n.owner_name||"Another member")}'s agent`,s=n.active_api_keys?` It also has ${n.active_api_keys} active API key${n.active_api_keys===1?"":"s"}:
             disconnecting this app won't revoke them, and revoking them won't disconnect the app.`:"";return`${i}.${s}`}function Av(e,t){const n=['<option value="">Create a new agent</option>'];for(const i of e?e.agents:[]){const s=i.id===t?" selected":"",o=i.owned_by_viewer||!i.owner_name?"":` (${i.owner_name}'s)`;n.push(`<option value="${m(i.id)}"${s}>${u(i.name+o)}</option>`)}return n.join("")}function Cv(e){return!e||e.projects.length===0?'<p class="oauth-muted">This team has no projects yet.</p>':e.projects.map(t=>`
        <label class="oauth-check">
            <input type="checkbox" name="oauth-project" value="${m(t.id)}">
            <span>${u(t.name)} <span class="oauth-muted">${u(t.key)}</span></span>
        </label>`).join("")}function d1(e){return e.policies.map(t=>{const n=t.available&&t.requested,i=t.available?t.requested?"":" (not requested by the app)":" (coming soon)";return`
        <label class="oauth-check${n?"":" oauth-disabled"}">
            <input type="radio" name="oauth-policy" value="${m(t.name)}"
                ${n?"":"disabled"} ${t.name==="write"&&n?"checked":""}>
            <span>${u(t.name)}${u(i)}</span>
        </label>`}).join("")}function u1(e,t){const n=u(t.client.name),i=t.offline_access?`<p class="oauth-note">You stay signed in on this device while you use the app at least once every
             ${t.refresh_idle_days} days, for at most ${t.refresh_absolute_days} days. You can sign
             the device out at any time from Connected apps.</p>`:"";e.innerHTML=`
        <div class="oauth-consent oauth-app-sign-in">
            <h1>Sign in to <span class="oauth-app">${n}</span> as you?</h1>
            <p>${il(t.client)}</p>
            <p class="oauth-warning">Continue only if you just tapped Sign in in the ${n} app yourself.
                This page can't confirm which app on your phone asked: another app could ask for the same
                sign-in.</p>
            <p>The app will act as <strong>you</strong>: it can read your inbox and do what you can do in
                every team you belong to, such as approving gates, commenting and changing status.
                It can't create API keys or change your account.</p>
            <form id="oauth-consent-form" class="oauth-app-sign-in-form">
                <p class="oauth-muted">It reaches a team only while you belong to it.</p>
                ${i}
                <p id="oauth-error" class="oauth-warning hidden" role="alert"></p>
                <div class="oauth-actions">
                    <button type="button" id="oauth-deny" class="btn btn-secondary">Cancel</button>
                    <button type="submit" id="oauth-approve" class="btn btn-primary">Sign in</button>
                </div>
            </form>
        </div>`}function p1(e,t){if(t.acts_as==="person"){u1(e,t);return}const n=t.suggested_team_id||t.teams[0]&&t.teams[0].id||"",i=t.teams.find(l=>l.id===n),s=u(t.client.name),o=t.offline_access?`<p class="oauth-note">The app asked to stay connected while you're away. It stays connected while it
             is used at least once every ${t.refresh_idle_days} days, for at most
             ${t.refresh_absolute_days} days. You can disconnect it at any time.</p>`:"",a=t.loopback_redirect?`<p class="oauth-warning">The approval goes to a program on <strong>this computer</strong>
             (${u(t.redirect_host)}). Approve only if you just started connecting an app here.</p>`:"",r=t.teams.length===0;e.innerHTML=`
        <div class="oauth-consent">
            <h1>Connect <span class="oauth-app">${s}</span> to Chaotic?</h1>
            <p>${il(t.client)}</p>
            <p class="oauth-redirect">Approving sends access to
                <strong class="oauth-redirect-host">${u(t.redirect_host)}</strong></p>
            ${a}
            <form id="oauth-consent-form">
                <fieldset>
                    <legend>Team</legend>
                    <select id="oauth-team" ${r?"disabled":""}>${l1(t,n)}</select>
                    ${r?'<p class="oauth-warning">You need to belong to a team first.</p>':""}
                </fieldset>
                <fieldset>
                    <legend>Acts as</legend>
                    <select id="oauth-agent">${Av(i,t.suggested_agent_id)}</select>
                    <input id="oauth-agent-name" type="text" maxlength="255"
                        value="${m(t.default_agent_name)}" aria-label="New agent name">
                    <p id="oauth-agent-info" class="oauth-note hidden"></p>
                    <p class="oauth-muted">The app works as this agent, not as you. A new agent is yours
                        and can be disconnected on its own.</p>
                </fieldset>
                <fieldset>
                    <legend>Projects</legend>
                    <p class="oauth-muted">Leave all unchecked to allow every project in the team.</p>
                    <div id="oauth-projects">${Cv(i)}</div>
                </fieldset>
                <fieldset>
                    <legend>Access</legend>
                    ${d1(t)}
                </fieldset>
                ${o}
                <p id="oauth-error" class="oauth-warning hidden" role="alert"></p>
                <div class="oauth-actions">
                    <button type="button" id="oauth-deny" class="btn btn-secondary">Deny</button>
                    <button type="submit" id="oauth-approve" class="btn btn-primary" ${r?"disabled":""}>
                        Approve</button>
                </div>
            </form>
        </div>`,xu(e,t)}function xu(e,t){var o;const n=e.querySelector("#oauth-agent"),i=e.querySelector("#oauth-agent-name");n&&i&&i.classList.toggle("hidden",n.value!=="");const s=e.querySelector("#oauth-agent-info");if(s&&n&&t){const a=(o=e.querySelector("#oauth-team"))==null?void 0:o.value,r=c1(t.teams.find(l=>l.id===a),n.value);s.innerHTML=r,s.classList.toggle("hidden",r==="")}}function m1(e){if(e.querySelector(".oauth-app-sign-in-form"))return{policy:"write"};const n=e.querySelector("#oauth-agent").value||null,i=[...e.querySelectorAll('input[name="oauth-project"]:checked')].map(a=>a.value),s=e.querySelector('input[name="oauth-policy"]:checked'),o={team_id:e.querySelector("#oauth-team").value,agent_id:n,project_ids:i.length?i:null,policy:s?s.value:"write"};if(!n){const a=e.querySelector("#oauth-agent-name").value.trim();a&&(o.agent_name=a)}return o}function f1(e,t){const n=e.querySelector("#oauth-error");n&&(n.textContent=t,n.classList.remove("hidden"))}function zo(e,t){e.innerHTML=`
        <div class="oauth-consent">
            <h1>This connection request can't be used</h1>
            <p>${u(t)}</p>
            <p>Start connecting the app again from the app itself.</p>
        </div>`}function h1(e,t){e.innerHTML=`
        <div class="oauth-consent">
            <h1>Sign in again to continue</h1>
            <p>To approve an app, sign in to Chaotic in this browser. A login made by the command-line tool
                can't approve apps.</p>
            <div class="oauth-actions">
                <button type="button" id="oauth-sign-in-again" class="btn btn-primary">Sign in again</button>
            </div>
        </div>`,e.querySelector("#oauth-sign-in-again").addEventListener("click",()=>{g.logout(),t()})}function g1(e,t,n,i){var r,l,c;const s=e.querySelector("#oauth-team");s==null||s.addEventListener("change",()=>{const d=n.teams.find(p=>p.id===s.value);e.querySelector("#oauth-agent").innerHTML=Av(d,null),e.querySelector("#oauth-projects").innerHTML=Cv(d),xu(e,n)}),(r=e.querySelector("#oauth-agent"))==null||r.addEventListener("change",()=>xu(e,n));let o=!1;const a=async d=>{if(!o){o=!0;try{const p=d?await g.approveOAuthRequest(t,m1(e)):await g.denyOAuthRequest(t);if(!o1(p.redirect)){zo(e,"The app's return address isn't one a browser should be sent to.");return}i(p.redirect)}catch(p){if(o=!1,p&&p.status===404){zo(e,"It has expired, was already answered, or belongs to someone else.");return}f1(e,p&&p.message||"Something went wrong")}}};(l=e.querySelector("#oauth-consent-form"))==null||l.addEventListener("submit",d=>{d.preventDefault(),a(!0)}),(c=e.querySelector("#oauth-deny"))==null||c.addEventListener("click",()=>a(!1))}async function v1(e,t=i=>window.location.assign(i),n=()=>window.location.reload()){const i=a1();r1(i),i.innerHTML='<div class="oauth-consent"><p>Loading…</p></div>';let s;try{s=await g.getOAuthRequest(e)}catch(o){o&&o.status===404?zo(i,"It has expired, was already answered, or belongs to someone else."):o&&o.status===403&&o.detail&&o.detail.error_code==="web_login_required"?h1(i,n):o&&o.status===403?zo(i,"Only a person signed in to Chaotic can approve an app."):zo(i,o&&o.message||"Something went wrong");return}p1(i,s),g1(i,e,s,t)}const Iu="/invite/",Vo="/invite",Su="chaotic.inviteToken",Bv="invite-auth-notice";let Tu=null;const b1="This invitation is no longer valid.",y1={owner:"an owner",admin:"an admin",member:"a member"};function w1(e){if(!e||!e.startsWith(Iu))return null;const t=e.slice(Iu.length).replace(/\/$/,"");return/^[A-Za-z0-9_-]{16,128}$/.test(t)?t:null}function Dv(){const{pathname:e}=window.location,t=w1(e);if(t){Tu=t;try{sessionStorage.setItem(Su,t)}catch{}return history.replaceState(null,"",Vo),t}if(!Mv(e))return null;let n=null;try{n=sessionStorage.getItem(Su)}catch{}const i=n||Tu;return i&&/^[A-Za-z0-9_-]{16,128}$/.test(i)?i:null}function Mv(e){return e===Vo||e===`${Vo}/`}function Rv(e){return Mv(e)||!!(e&&e.startsWith(Iu))}function Lu(){Tu=null;try{sessionStorage.removeItem(Su)}catch{}}function $1(e){const t=e||"",n=t.indexOf("@"),i=n===-1?"":t.slice(0,n),s=n===-1?"":t.slice(n+1);return!i||!s?"***":i.length===1?`***@${s}`:`${i[0]}***@${s}`}function k1(){let e=document.getElementById("invite-screen");return e||(e=document.createElement("div"),e.id="invite-screen",e.className="screen",(document.getElementById("app")||document.body).appendChild(e)),e}function Au(e){document.querySelectorAll(".screen").forEach(t=>t.classList.add("hidden")),e.classList.remove("hidden")}function jv(){const e=k1();return sl(),Au(e),e}function _1(){var e;(e=document.getElementById("invite-screen"))==null||e.classList.add("hidden"),sl()}function sl(){var e;(e=document.getElementById(Bv))==null||e.remove()}function Cu(e){const t=e.invited_by_name?`<strong>${u(e.invited_by_name)}</strong> invited you to join`:"You have been invited to join",n=y1[e.role]||`a ${u(e.role)}`;return`
        <p class="invite-lead">${t}</p>
        <h1 class="invite-team">${u(e.team_name)}</h1>
        <p>on Chaotic, as ${n}.</p>
        <p class="invite-muted">Sent to <strong>${u(e.email_hint)}</strong>${E1(e)}</p>`}function E1(e){const t=new Date(e.expires_at);if(Number.isNaN(t.getTime()))return"";const n=t.toLocaleDateString(void 0,{year:"numeric",month:"long",day:"numeric"});return` · expires ${u(n)}`}const x1="Ask whoever invited you to send a new invitation.",I1="Reload the page to try again.";function Bu(e,t=b1,n=x1){e.innerHTML=`
        <div class="invite-page">
            <h1>${u(t)}</h1>
            <p class="invite-muted">${u(n)}</p>
            <div class="invite-actions">
                <a class="btn btn-secondary" href="/">Go to Chaotic</a>
            </div>
        </div>`}function S1(e){e.innerHTML=`
        <div class="invite-page">
            <h1>Open your invitation link again</h1>
            <p>This page doesn't have an invitation to show. Open the link in your
                invitation email again, all of it if it was split across lines.</p>
            <p class="invite-muted">If this happens each time you reload, your browser may be blocking
                site storage for Chaotic; open the link and accept without reloading.</p>
            <div class="invite-actions">
                <a class="btn btn-secondary" href="/">Go to Chaotic</a>
            </div>
        </div>`}function Pv(){window.location.pathname!==Vo&&history.replaceState(null,"",Vo),S1(jv())}function T1(e,t){e.innerHTML=`
        <div class="invite-page">
            ${Cu(t)}
            <p>Sign in with that address to accept, or create an account with it.</p>
            <div class="invite-actions">
                <button type="button" id="invite-sign-up" class="btn btn-secondary">Create an account</button>
                <button type="button" id="invite-sign-in" class="btn btn-primary">Sign in to accept</button>
            </div>
        </div>`}function L1(e,t,n){const i=$1(n.email).toLowerCase()!==String(t.email_hint||"").toLowerCase(),s=`<p class="invite-muted">Signed in as <strong>${u(n.email)}</strong></p>`;if(i){e.innerHTML=`
            <div class="invite-page">
                ${Cu(t)}
                ${s}
                <p class="invite-warning" role="alert">This invitation is for a different email address.
                    Only <strong>${u(t.email_hint)}</strong> can accept it. Sign out, then sign in
                    or create an account with that address.</p>
                <div class="invite-actions">
                    <a class="btn btn-secondary" href="/">Not now</a>
                    <button type="button" id="invite-sign-out" class="btn btn-primary">Sign out</button>
                </div>
            </div>`;return}e.innerHTML=`
        <div class="invite-page">
            ${Cu(t)}
            ${s}
            <p id="invite-error" class="invite-warning hidden" role="alert"></p>
            <div id="invite-verify" class="invite-verify hidden">
                <p>Verify your email address to continue: we will email a six-digit code to
                    <strong>${u(n.email)}</strong>.</p>
                <form id="invite-code-form" class="invite-code-form hidden">
                    <div class="form-group">
                        <label for="invite-code">Code from the email</label>
                        <input type="text" id="invite-code" inputmode="numeric" autocomplete="one-time-code"
                            pattern="[0-9]{6}" maxlength="6" required>
                    </div>
                    <button type="submit" id="invite-confirm-code" class="btn btn-primary">Verify</button>
                </form>
                <p id="invite-verify-status" class="invite-muted hidden" role="status"></p>
                <div class="invite-actions">
                    <button type="button" id="invite-send-code" class="btn btn-secondary">Send code</button>
                </div>
                <form id="invite-admin-code-form" class="invite-code-form">
                    <div class="form-group">
                        <label for="invite-admin-code">Email never arrives? Enter the code a team admin gave you</label>
                        <input type="text" id="invite-admin-code" inputmode="numeric" autocomplete="off"
                            pattern="[0-9]{6}" maxlength="6" required>
                    </div>
                    <button type="submit" id="invite-accept-with-code" class="btn btn-secondary">Accept with this code</button>
                </form>
            </div>
            <div class="invite-actions" id="invite-accept-actions">
                <a class="btn btn-secondary" href="/">Not now</a>
                <button type="button" id="invite-accept" class="btn btn-primary">Accept invitation</button>
            </div>
        </div>`}function A1(e){const t=new Date(e);return Number.isNaN(t.getTime())?"":t.toLocaleTimeString(void 0,{hour:"2-digit",minute:"2-digit"})}function C1(e,{onVerified:t,signOut:n}){const i=e.querySelector("#invite-verify"),s=e.querySelector("#invite-send-code"),o=e.querySelector("#invite-code-form"),a=e.querySelector("#invite-code"),r=e.querySelector("#invite-confirm-code"),l=e.querySelector("#invite-verify-status"),c=p=>{l.textContent=p,l.classList.remove("hidden")},d=()=>{var p;o.classList.remove("hidden"),(p=a.focus)==null||p.call(a)};s.addEventListener("click",async()=>{if(!s.disabled){s.disabled=!0;try{const p=await g.requestEmailVerification(),f=A1(p.expires_at);c(`We sent a code to ${p.email}${f?`; it works until ${f}`:""}.`),s.textContent="Send a new code",d()}catch(p){const f=p&&p.detail&&p.detail.error_code;if(p&&p.status===401){n();return}if(f==="email_already_verified"){t();return}c(p&&p.message||"Something went wrong"),p&&p.status===429&&d()}finally{s.disabled=!1}}}),o.addEventListener("submit",async p=>{var h;if(p.preventDefault(),r.disabled)return;const f=a.value.trim();if(f){r.disabled=!0;try{await g.confirmEmailVerification(f)}catch(v){r.disabled=!1;const w=v&&v.detail&&v.detail.error_code;v&&v.status===401?n():w==="email_already_verified"?t():(c(v&&v.message||"Something went wrong"),(h=a.select)==null||h.call(a));return}r.disabled=!1,i.classList.add("hidden"),t()}})}function B1(e,t){sl();const n=document.querySelector("#auth-screen .auth-container");if(!n)return;const i=document.createElement("div");i.id=Bv,i.className="invite-auth-notice",i.innerHTML=`
        <p>Sign in or create an account to join <strong>${u(e.team_name)}</strong>.
            Use the address the invitation was sent to: <strong>${u(e.email_hint)}</strong>.</p>
        <p><a href="#" id="invite-back">Back to the invitation</a></p>`,n.insertBefore(i,n.firstChild),i.querySelector("#invite-back").addEventListener("click",s=>{s.preventDefault(),sl(),t()})}function ol(e,t){const n=e.querySelector("#invite-error");n&&(n.textContent=t,n.classList.remove("hidden"))}async function D1(e,{user:t=null,showAuth:n,enterTeam:i,signOut:s}={}){var d,p;const o=jv();o.innerHTML='<div class="invite-page"><p>Loading invitation…</p></div>';let a;try{a=await g.getInvitation(e)}catch(f){f&&f.status===404?(Lu(),Bu(o)):Bu(o,f&&f.message||"Something went wrong.",I1);return}if(!t){T1(o,a);const f=h=>{B1(a,()=>Au(o)),n(h)};o.querySelector("#invite-sign-in").addEventListener("click",()=>f("login")),o.querySelector("#invite-sign-up").addEventListener("click",()=>f("signup"));return}L1(o,a,t),(d=o.querySelector("#invite-sign-out"))==null||d.addEventListener("click",()=>s());const r=o.querySelector("#invite-accept");if(!r)return;let l=!1;const c=async f=>{var v,w;if(l)return;l=!0,r.disabled=!0;let h;try{h=f===void 0?await g.acceptInvitation(e):await g.acceptInvitation(e,f)}catch(y){l=!1,r.disabled=!1;const k=y&&y.detail&&y.detail.error_code;if(f!==void 0&&(k==="invalid_verification_code"||k==="invitation_code_expired"||y&&y.status===429)){ol(o,y&&y.message||"That code did not work."),(w=(v=o.querySelector("#invite-admin-code"))==null?void 0:v.select)==null||w.call(v);return}y&&y.status===401?s():y&&(y.status===404||y.status===400)?(Lu(),Bu(o)):y&&y.status===403&&y.detail&&y.detail.error_code==="email_unverified"?(ol(o,"Verify your email address to continue."),o.querySelector("#invite-accept-actions").classList.add("hidden"),o.querySelector("#invite-verify").classList.remove("hidden")):y&&y.status===403?ol(o,`This invitation is for a different email address. Only ${a.email_hint} can accept it.`):ol(o,y&&y.message||"Something went wrong");return}Lu(),qv(o,a);try{await i(h.team_id,a.team_name)}catch(y){console.error("Joined the team but could not open it:",y),Au(o),qv(o,a)}};r.addEventListener("click",()=>c()),(p=o.querySelector("#invite-admin-code-form"))==null||p.addEventListener("submit",f=>{f.preventDefault();const h=o.querySelector("#invite-admin-code").value.trim();h&&c(h)}),C1(o,{onVerified:()=>{o.querySelector("#invite-verify").classList.add("hidden"),o.querySelector("#invite-error").classList.add("hidden"),o.querySelector("#invite-accept-actions").classList.remove("hidden"),c()},signOut:s})}function qv(e,t){e.innerHTML=`
        <div class="invite-page">
            <h1>You joined <span class="invite-team">${u(t.team_name)}</span></h1>
            <div class="invite-actions">
                <a class="btn btn-primary" href="/">Go to ${u(t.team_name)}</a>
            </div>
        </div>`}function Du(e){return D1(e,{user:J(),showAuth:t=>{Yo(),t==="signup"?Uv():Fv()},enterTeam:async(t,n)=>{history.replaceState(null,"","/"),_1(),await hi({teamId:t}),_(`You joined ${n}`,"success")},signOut:()=>{g.logout(),jt(null),Ti(null),Du(e)}})}async function Nv(){const e=Dv();if(e){await Du(e);return}if(Rv(window.location.pathname)){Pv();return}Yo()}async function hi({teamId:e,teamsRequest:t=null,snapshot:n=null}={}){var r,l;const i=s1(window.location.pathname);if(i){await v1(i);return}const s=Dv();if(s){await Du(s);return}if(Rv(window.location.pathname)){Pv();return}H1(),ff(),al(),q1();const o=!e&&((l=(r=n==null?void 0:n.teams)==null?void 0:r.find)==null?void 0:l.call(r,c=>c.id===n.teamId));if(o){await M1(n,o,t);return}await Jr(t);const a=yu();if(a.length===0&&!QS()){xv();return}a.length===0&&Kn("my-issues");try{if(a.length>0){const c=e&&a.find(d=>d.id===e)||a[0];await el(c,!0)}}finally{bf()}}async function M1(e,t,n){dv(e.teams);try{await el(t,!0,{seed:e})}finally{bf()}Promise.resolve(n||Jr().then(yu)).then(async i=>{var o;if(!Array.isArray(i))return;dv(i);const s=i.find(a=>a.id===t.id);if(!s){await j1(),window.location.reload();return}if(((o=A())==null?void 0:o.id)===s.id&&s.name!==A().name){Ti(s);const a=document.getElementById("current-team-name");a&&(a.textContent=s.name)}},i=>console.error("Failed to refresh teams:",i))}const R1=2e3;let vs=null,Ov=!1,Hv=!1;function j1(){return Hv=!0,clearTimeout(vs),vs=null,pc()}function Mu(){if(clearTimeout(vs),vs=null,Hv)return Promise.resolve();const e=J(),t=A();return!(e!=null&&e.id)||!(t!=null&&t.id)||Em(rc())!==e.id||LS()!==t.id?Promise.resolve():r$(e.id,{user:e,teams:yu(),teamId:t.id,projects:re(),labels:$c(),members:kt(),agents:dt(),issues:Yk({maxQueries:3})})}function P1(){clearTimeout(vs),vs=setTimeout(Mu,R1)}function q1(){Ov||(Ov=!0,Uk(P1),document.addEventListener("visibilitychange",N1),window.addEventListener("pagehide",O1))}function N1(){document.visibilityState==="hidden"&&Mu()}function O1(){Mu()}let bs=null,Ko=null,At=null,Ct=null;function Wo(){bs||(bs=document.getElementById("auth-screen"),Ko=document.getElementById("main-screen"),At=document.getElementById("login-form"),Ct=document.getElementById("signup-form"))}function Yo(){Wo(),bs&&bs.classList.remove("hidden"),Ko&&Ko.classList.add("hidden")}function H1(){Wo(),bs&&bs.classList.add("hidden"),Ko&&Ko.classList.remove("hidden")}function Fv(){Wo(),At&&At.classList.remove("hidden"),Ct&&Ct.classList.add("hidden")}function Uv(){Wo(),At&&At.classList.add("hidden"),Ct&&Ct.classList.remove("hidden")}async function F1(e){e.preventDefault();const t=document.getElementById("login-email").value,n=document.getElementById("login-password").value;try{await g.login(t,n),jt(await g.getMe()),await hi(),_("Welcome back!","success")}catch(i){I("log in",i)}return!1}async function U1(e){e.preventDefault();const t=document.getElementById("signup-name").value,n=document.getElementById("signup-email").value,i=document.getElementById("signup-password").value;try{await g.signup(t,n,i),await g.login(n,i),jt(await g.getMe()),await hi(),_("Account created successfully!","success")}catch(s){I("sign up",s)}return!1}function Gv(){g.logout(),jt(null),Ti(null),Yo(),_("Signed out","success")}function zv(e){return typeof e=="string"&&(e.startsWith("https://")||/^data:image\/(?:png|jpeg|webp|gif);base64,/.test(e)||/^\/api\/avatars\/[0-9a-f]{64}$/.test(e))}function al(){var i;const e=J();if(!e)return;const t=document.getElementById("user-name");if(t){t.textContent=e.name;const s=(i=t.parentElement)==null?void 0:i.querySelector(".badge-agent");s&&s.remove(),e.is_agent&&t.insertAdjacentHTML("afterend",Tm(!0))}const n=document.getElementById("user-avatar");if(n){const s=e.avatar_url,o=s&&!zv(s)&&(/^[a-z][a-z0-9+.-]*:[\\/]{2}/i.test(s)||/^data:/i.test(s)||/^[\\/]/.test(s))?null:s;o?zv(o)?(n.className="avatar-small",n.innerHTML=`<img class="avatar-img" src="${m(o)}" alt="${m(e.name)}">`):(n.className="avatar-small avatar-emoji",n.textContent=o):(n.className="avatar-small",n.textContent=e.name.charAt(0).toUpperCase())}}function G1(){Wo();const e=At==null?void 0:At.querySelector("form");e&&e.addEventListener("submit",s=>F1(s));const t=Ct==null?void 0:Ct.querySelector("form");t&&t.addEventListener("submit",s=>U1(s));const n=At==null?void 0:At.querySelector(".auth-switch a");n&&n.addEventListener("click",s=>{s.preventDefault(),Uv()});const i=Ct==null?void 0:Ct.querySelector(".auth-switch a");i&&i.addEventListener("click",s=>{s.preventDefault(),Fv()})}let Ru=[];async function ju(){try{Ru=await g.getApiKeys(),z1()}catch(e){I("load API keys",e)}}function z1(){const e=document.getElementById("api-keys-list");if(e){if(Ru.length===0){e.innerHTML=Y({icon:W.dashboard,heading:"No API keys yet",description:"Create one to get started"});return}e.innerHTML=Ru.map(t=>`
        <div class="api-key-item ${t.is_active?"":"revoked"}">
            <div class="api-key-info">
                <div class="api-key-name">${u(t.name)}</div>
                <div class="api-key-meta">
                    <code class="api-key-prefix">${u(t.key_prefix)}...</code>
                    <span class="api-key-date">Created ${Ae(t.created_at)}</span>
                    ${t.last_used_at?`<span class="api-key-date">Last used ${Ae(t.last_used_at)}</span>`:""}
                    ${t.is_active?"":'<span class="api-key-revoked">Revoked</span>'}
                </div>
            </div>
            ${t.is_active?`
                <button class="btn btn-danger-outline" data-action="revoke-api-key" data-key-id="${m(t.id)}" data-key-name="${m(t.name)}">Revoke</button>
            `:""}
        </div>
    `).join("")}}function V1(){document.getElementById("modal-title").textContent="Create API Key",document.getElementById("modal-content").innerHTML=`
        <form data-action="create-api-key">
            <div class="form-group">
                <label for="api-key-name">Key Name</label>
                <input type="text" id="api-key-name" placeholder="e.g., CLI, CI/CD, Personal" required>
                <p class="form-help">A descriptive name to identify this key.</p>
            </div>
            <button type="submit" class="btn btn-primary">Create Key</button>
        </form>
    `,z()}async function K1(e){e.preventDefault();const t=document.getElementById("api-key-name").value.trim();try{const n=await g.createApiKey(t);F(),document.getElementById("modal-title").textContent="API Key Created",document.getElementById("modal-content").innerHTML=`
            <div class="api-key-created">
                <p class="warning-text">Copy your API key now. You won't be able to see it again!</p>
                <div class="api-key-display">
                    <code id="new-api-key">${n.key}</code>
                    <button type="button" class="btn btn-secondary" data-action="copy-api-key">Copy</button>
                </div>
                <div class="api-key-instructions">
                    <p>Use this key in the CLI:</p>
                    <code>chaotic auth set-key ${n.key}</code>
                </div>
                <button type="button" class="btn btn-secondary" data-action="dismiss-api-key-modal">Done</button>
            </div>
        `,z()}catch(n){I("create API key",n)}return!1}async function W1(){const e=document.getElementById("new-api-key").textContent;try{await navigator.clipboard.writeText(e),_("API key copied to clipboard","success")}catch{_("Failed to copy","error")}}async function Y1(e,t){if(confirm(`Revoke API key "${t}"? This cannot be undone.`))try{await g.revokeApiKey(e),_("API key revoked","success"),await ju()}catch(n){I("revoke API key",n)}}ae({"create-api-key":e=>{K1(e)},"copy-api-key":()=>{W1()},"dismiss-api-key-modal":()=>{F(),ju()},"revoke-api-key":(e,t)=>{Y1(t.keyId,t.keyName)}});async function Q1(e){const t=e.querySelector("#current-password").value,n=e.querySelector("#new-password").value,i=e.querySelector("#confirm-new-password").value;if(n!==i)return _("The new passwords do not match","error"),!1;const s=e.querySelector('button[type="submit"]');s&&(s.disabled=!0);try{return await g.changePassword(t,n),e.reset(),_("Password changed","success"),!0}catch(o){return I("change password",o),!1}finally{s&&(s.disabled=!1)}}ae({"change-password":(e,t,n)=>{Q1(n)}});let Pu=[];async function Vv(){try{Pu=await g.getConnections(),X1()}catch(e){I("load connected apps",e)}}function qu(e){const t=e.client||{};return t.name||t.client_id||"Unknown app"}function Z1(e){const t=e.team_name||"a team";if(e.project_ids===null||e.project_ids===void 0)return`all of ${t}`;const n=e.project_ids.length;return`${n} project${n===1?"":"s"} in ${t}`}function X1(){const e=document.getElementById("connected-apps-list");if(e){if(Pu.length===0){e.innerHTML=Y({icon:W.dashboard,heading:"No connected apps",description:"Apps you approve over OAuth, such as an MCP connector or Chaotic for Android, appear here."});return}e.innerHTML=Pu.map(t=>t.acts_as==="person"?J1(t):`
        <div class="api-key-item connected-app-item">
            <div class="api-key-info">
                <div class="api-key-name">${u(qu(t))} ${il(t.client||{trust:"unverified"})}</div>
                <div class="api-key-meta">
                    <span>as ${u(t.agent?t.agent.name:"an agent")}</span>
                    <span>${u(Z1(t))}</span>
                    <span>policy ${u(t.policy)}</span>
                    <span class="api-key-date">Connected ${Ae(t.created_at)}</span>
                    ${t.last_used_at?`<span class="api-key-date">Last used ${Ae(t.last_used_at)}</span>`:""}
                </div>
                ${t.client&&t.client.client_id!==t.client.name?`<div class="api-key-meta"><code>${u(t.client.client_id)}</code></div>`:""}
            </div>
            <button class="btn btn-danger-outline" data-action="revoke-connection" data-connection-id="${m(t.id)}" data-connection-name="${m(qu(t))}">Disconnect</button>
        </div>
    `).join("")}}function J1(e){const n=`${e.device_name||"A device"} · ${qu(e)}`;return`
        <div class="api-key-item connected-app-item connected-app-device">
            <div class="api-key-info">
                <div class="api-key-name">${u(n)} ${il(e.client||{trust:"unverified"})}</div>
                <div class="api-key-meta">
                    <span>as you</span>
                    <span>every team you belong to</span>
                    <span class="api-key-date">Signed in ${Ae(e.created_at)}</span>
                    ${e.last_used_at?`<span class="api-key-date">Last used ${Ae(e.last_used_at)}</span>`:""}
                </div>
            </div>
            <button class="btn btn-danger-outline" data-action="revoke-connection" data-connection-id="${m(e.id)}" data-connection-name="${m(n)}">Sign out</button>
        </div>
    `}async function Kv(e,t){if(confirm(`Disconnect "${t}"? It stops working on its next request and has to be approved again to reconnect.`))try{await g.revokeConnection(e),_("App disconnected","success"),await Vv()}catch(n){I("disconnect app",n)}}ae({"revoke-connection":(e,t)=>{Kv(t.connectionId,t.connectionName)}});let Nu=[];async function Wv(){try{Nu=await g.getPushDevices(),eT()}catch(e){I("load push devices",e)}}const Yv={expired:"Paused: its sign-in expired. Open the app to resume.",needs_reregistration:"Paused: the server key changed. Open the app to resume."};function Qv(e){return e.label||e.platform||"Unnamed device"}function eT(){const e=document.getElementById("push-devices-list");if(e){if(Nu.length===0){e.innerHTML=Y({icon:W.dashboard,heading:"No devices",description:"Phones you turn on notifications for in the Chaotic app appear here."});return}e.innerHTML=Nu.map(t=>`
        <div class="api-key-item push-device-item">
            <div class="api-key-info">
                <div class="api-key-name">${u(Qv(t))}</div>
                <div class="api-key-meta">
                    ${t.platform&&t.label?`<span>${u(t.platform)}</span>`:""}
                    <span>via ${u(t.endpoint_host)}</span>
                    <span class="api-key-date">Added ${Ae(t.created_at)}</span>
                    ${t.last_success_at?`<span class="api-key-date">Last notified ${Ae(t.last_success_at)}</span>`:""}
                    ${t.failure_count?`<span>${u(String(t.failure_count))} failed deliveries</span>`:""}
                    ${Yv[t.status]?`<span class="push-device-status">${u(Yv[t.status])}</span>`:""}
                </div>
            </div>
            <button class="btn btn-danger-outline" data-action="remove-push-device" data-installation-id="${m(t.installation_id)}" data-device-name="${m(Qv(t))}">Remove</button>
        </div>
    `).join("")}}async function tT(e,t){if(confirm(`Stop sending notifications to "${t}"? The app registers again the next time it starts while signed in.`))try{await g.deletePushDevice(e),_("Device removed","success"),await Wv()}catch(n){I("remove push device",n)}}ae({"remove-push-device":(e,t)=>{tT(t.installationId,t.deviceName)}});let rl=!1,Qt=0,_t=[],ll=[],Ou=null,Zv=()=>!0;const nT=/^([a-z0-9]{2,10})-(\d{1,9})$/i;function iT(e,t=()=>!0){Ou=e,Zv=t}function sT(e){ll=e,_t=[...e]}function qn(){return rl}function oT(){if(rl)return;rl=!0,Qt=0,_t=[...ll];const e=document.createElement("div");e.id="command-palette-overlay",e.className="command-palette-overlay",e.onclick=n=>{n.target===e&&cl()},e.innerHTML=`
        <div class="command-palette">
            <div class="command-input-wrapper">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="11" cy="11" r="8"></circle>
                    <path d="m21 21-4.35-4.35"></path>
                </svg>
                <input type="text" class="command-input" placeholder="Type a command or search..." autofocus>
            </div>
            <div class="command-results" id="command-results"></div>
        </div>
    `,document.body.appendChild(e);const t=e.querySelector(".command-input");t.addEventListener("input",n=>aT(n.target.value)),t.addEventListener("keydown",lT),e.addEventListener("mousemove",n=>{const i=n.target.closest('[data-action="execute-command"]'),s=i?Number(i.dataset.commandIndex):-1;i&&s!==Qt&&rT(s)}),Qo(),requestAnimationFrame(()=>t.focus())}function cl(){rl=!1;const e=document.getElementById("command-palette-overlay");e&&e.remove()}function aT(e){const t=e.toLowerCase().trim();if(!t)_t=[...ll];else{_t=ll.filter(s=>s.title.toLowerCase().includes(t)||s.subtitle.toLowerCase().includes(t)||s.category.toLowerCase().includes(t));const i=t.match(nT);if(i&&Ou&&Zv(i[1].toUpperCase())){const s=`${i[1].toUpperCase()}-${i[2].replace(/^0+(?=\d)/,"")}`;_t.unshift({id:"open-issue",title:`Open ${s}`,subtitle:"Go to this issue",icon:"🔗",category:"Issue",action:()=>Ou(s)})}}const n=[];for(const i of _t)n.includes(i.category)||n.push(i.category);_t=n.flatMap(i=>_t.filter(s=>s.category===i)),Qt=0,Qo()}function Qo(){const e=document.getElementById("command-results");if(!e)return;if(_t.length===0){e.innerHTML='<div class="command-empty">No commands found</div>';return}const t={};_t.forEach(o=>{t[o.category]||(t[o.category]=[]),t[o.category].push(o)});let n="",i=0;for(const[o,a]of Object.entries(t)){n+=`<div class="command-group">
            <div class="command-group-title">${u(o)}</div>`;for(const r of a)n+=`
                <div class="command-item ${i===Qt?"selected":""}"
                     data-index="${i}"
                     data-action="execute-command" data-command-index="${i}"
>
                    <div class="command-item-icon">${r.icon}</div>
                    <div class="command-item-content">
                        <div class="command-item-title">${u(r.title)}</div>
                        <div class="command-item-subtitle">${u(r.subtitle)}</div>
                    </div>
                    ${r.shortcut?`<div class="command-item-shortcut"><kbd>${r.shortcut}</kbd></div>`:""}
                </div>
            `,i++;n+="</div>"}e.innerHTML=n;const s=e.querySelector(".command-item.selected");s&&s.scrollIntoView&&s.scrollIntoView({block:"nearest"})}function rT(e){Qt=e,Qo()}function Xv(e){const t=_t[e];t&&(cl(),t.action())}function lT(e){switch(e.key){case"ArrowDown":e.preventDefault(),Qt=Math.min(Qt+1,_t.length-1),Qo();break;case"ArrowUp":e.preventDefault(),Qt=Math.max(Qt-1,0),Qo();break;case"Enter":e.preventDefault(),Xv(Qt);break;case"Escape":e.preventDefault(),cl();break}}ae({"execute-command":(e,t)=>{Xv(Number(t.commandIndex))}});const Hu=new Map;function cT(e,t){Hu.set(e,t)}function dT(e){var n;const t=Hu.has(e)&&document.getElementById(Hu.get(e));return t?(t.focus(),(n=t.select)==null||n.call(t),!0):!1}const uT=[{title:"Navigation",shortcuts:[{key:"m",description:"Home"},{key:"i",description:"Issues"},{key:"b",description:"Issues as a board"},{key:"p",description:"Switch project"},{key:"g p",description:"Projects"},{key:"g s",description:"Sprints"},{key:"g d",description:"Documents"},{key:"g e",description:"Epics"},{key:"g r",description:"Rituals (in Project settings)"},{key:"g a",description:"Approvals"},{key:"g w",description:"Inbox"},{key:"g t",description:"People"},{key:"g ,",description:"Settings"}]},{title:"Actions",shortcuts:[{key:"⌘K",description:"Command palette"},{key:"/",description:"Filter this screen, or search issues"},{key:"c",description:"Create new item"},{key:"?",description:"Show shortcuts"},{key:"Esc",description:"Close modal / dropdown"}]},{title:"Issue List",shortcuts:[{key:"j / k",description:"Navigate list"},{key:"Enter",description:"Open selected issue"},{key:"e",description:"Edit selected issue"},{key:"s",description:"Change status"},{key:"p",description:"Change priority"},{key:"a",description:"Change assignee"}]},{title:"Issue Detail",shortcuts:[{key:"c",description:"Focus comment box"},{key:"d",description:"Edit description"},{key:"j / k",description:"Next / previous issue"},{key:"← / →",description:"Previous / next issue"},{key:"s",description:"Status"},{key:"p",description:"Priority"},{key:"a",description:"Assignee"},{key:"l",description:"Labels"},{key:"e",description:"Estimate"},{key:"t",description:"Type"},{key:"⌘⇧.",description:"Quote selection into comment"}]},{title:"Documents",shortcuts:[{key:"j / k",description:"Navigate list"},{key:"Enter",description:"Open selected document"},{key:"e",description:"Edit selected document"}]},{title:"Document Detail",shortcuts:[{key:"← / →",description:"Previous / next document"},{key:"⌘⇧.",description:"Quote selection into comment"}]},{title:"Board",shortcuts:[{key:"j / k",description:"Navigate cards"},{key:"Enter",description:"Open selected card"}]},{title:"Inbox",shortcuts:[{key:"j / k",description:"Navigate entries"},{key:"Enter",description:"Open selected entry (marks it read)"}]},{title:"General",shortcuts:[{key:"⌘Enter",description:"Submit form / comment"}]}];function pT(e){return`<div class="shortcut-row">
        <span class="shortcut-description">${u(e.description)}</span>
        <span class="shortcut-keys">${e.key.split(" / ").map(t=>`<kbd class="kbd-hint">${u(t.trim())}</kbd>`).join('<span class="shortcut-separator">/</span>')}</span>
    </div>`}function mT(e){return`<div class="shortcut-group">
        <h4 class="shortcut-group-title">${u(e.title)}</h4>
        ${e.shortcuts.map(pT).join("")}
    </div>`}function Jv(){document.getElementById("modal-title").textContent="Keyboard Shortcuts",document.getElementById("modal-content").innerHTML=`
        <div class="shortcuts-help">
            ${uT.map(mT).join("")}
        </div>
    `,z()}const dl=100,Fu="status!=done,canceled",fT=["created","updated","priority","status","title","estimate"];function Ce(e){return e==null?"":u(String(e))}function eb(e,t,n){return`<a href="/issue/${encodeURIComponent(e)}" data-action="navigate-issue" data-issue-id="${m(t)}">${Ce(n)}</a>`}function tb(e,t){var n;return e[`${t}_name`]||((n=e[t])==null?void 0:n.name)||""}const Uu=[{id:"identifier",label:"ID",fixed:!0,render:e=>eb(e.identifier,e.id,e.identifier)},{id:"title",label:"Title",fixed:!0,render:e=>eb(e.identifier,e.id,e.title)},{id:"status",label:"Status",render:e=>Ce(Ne(e.status))},{id:"priority",label:"Priority",render:e=>Ce(Oe(e.priority))},{id:"type",label:"Type",render:e=>Ce(We(e.issue_type))},{id:"assignee",label:"Assignee",render:e=>Ce(tb(e,"assignee"))},{id:"creator",label:"Creator",render:e=>Ce(tb(e,"creator"))},{id:"project",label:"Project",render:e=>Ce(e.project_key)},{id:"sprint",label:"Sprint",render:e=>Ce(e.sprint_name)},{id:"labels",label:"Labels",render:e=>(e.labels||[]).map(t=>{const n=oe(t.color);return`<span class="issue-label" style="background: ${n}20; color: ${n}">${Ce(t.name)}</span>`}).join(" ")},{id:"estimate",label:"Estimate",render:e=>Ce(e.estimate)},{id:"parent",label:"Parent",render:e=>e.parent_identifier?`<a href="/issue/${encodeURIComponent(e.parent_identifier)}" data-action="navigate-issue" data-issue-id="${m(e.parent_id)}">${Ce(e.parent_identifier)}</a>`:""},{id:"created",label:"Created",render:e=>Ce(Ae(e.created_at))},{id:"updated",label:"Updated",render:e=>Ce(Ae(e.updated_at))},{id:"completed",label:"Completed",render:e=>Ce(Ae(e.completed_at))},{id:"due",label:"Due",render:e=>Ce(Ae(e.due_date))}],ul=Object.fromEntries(Uu.map(e=>[e.id,e])),hT=Uu.filter(e=>e.fixed).map(e=>e.id),Gu=["identifier","title","status","priority","assignee","updated"];function zu(e){const t=new Set,n=[];for(const s of e||[]){const o=String(s).trim();!ul[o]||t.has(o)||(t.add(o),n.push(o))}return n.length===0?[...Gu]:[...hT.filter(s=>!t.has(s)),...n]}function gT(e,t){return e.length===t.length&&e.every((n,i)=>n===t[i])}function vT(e){const t=new URLSearchParams(e||""),n=parseInt(t.get("page")||"1",10);return{projectId:t.get("project")||null,teamScope:t.get("scope")==="team",where:t.has("where")?t.get("where"):null,order:t.get("order")||null,cols:t.has("cols")?zu(t.get("cols").split(",")):[...Gu],group:t.get("group")||null,view:t.get("view")||null,page:Number.isSafeInteger(n)&&n>=1?n:1}}function bT(e){const t=new URLSearchParams;e.teamScope?t.set("scope","team"):e.projectId&&t.set("project",Ai(e.projectId)),e.where!==null&&e.where!==void 0&&t.set("where",e.where),e.order&&t.set("order",e.order),e.cols&&!gT(e.cols,Gu)&&t.set("cols",e.cols.join(",")),e.group&&t.set("group",e.group),e.view&&t.set("view",e.view),e.page&&e.page>1&&t.set("page",String(e.page));const n=t.toString();return n?`/query?${n}`:"/query"}function yT(e){return`'${String(e).replace(/'/g,"'\\''")}'`}function wT({where:e,order:t,teamScope:n,projectKey:i=null,limit:s=dl,skip:o=0}){const a=["chaotic","issue","list"];let r=e||"",l=null;n||i?(a.push("--all-projects"),n||(r=r?`project=${i} (${r})`:`project=${i}`)):l="Runs in your CLI's current project.",a.push("--where",yT(r));const c=(t||"").split(",").map(d=>d.trim()).filter(Boolean);if(c.length>0){const d=c[0],p=d.startsWith("-"),f=d.replace(/^[-+]/,"");let h=null;fT.includes(f)?(a.push("--sort",f,"--order",p?"desc":"asc"),c.length>1&&(h=`The CLI sorts by one field; only "${d}" was copied.`)):h=`The CLI cannot sort by "${f}"; the order was not copied.`,h&&(l=l?`${l} ${h}`:h)}return a.push("--limit",String(s)),o>0&&a.push("--skip",String(o)),{command:a.join(" "),warning:l}}function $T(e){if(!e)return"The query failed.";if(Array.isArray(e.detail)){const t=e.detail.map(n=>n&&typeof n.msg=="string"?n.msg:"").filter(Boolean);if(t.length)return t.join("; ")}return e.message||"The query failed."}function kT(e,t){const n=zu(t).map(o=>ul[o]),i=n.map(o=>`<th data-col="${m(o.id)}">${Ce(o.label)}</th>`).join(""),s=e.map(o=>`<tr class="query-row" data-issue-id="${m(o.id)}">${n.map(a=>`<td class="query-col-${m(a.id)}">${a.render(o)}</td>`).join("")}</tr>`).join("");return`<table class="query-table"><thead><tr>${i}</tr></thead><tbody>${s}</tbody></table>`}function _T(e,t,n){const i=e===1?"issue":"issues";if(e===0)return'<span class="query-total">0 issues</span>';const s=t>0,o=t+n<e;return`<span class="query-total">${n===0?`${e} ${i}`:`${t+1}–${t+n} of ${e} ${i}`}</span>
        <button type="button" class="btn btn-secondary btn-small" data-query-page="-1"${s?"":" disabled"}>Previous</button>
        <button type="button" class="btn btn-secondary btn-small" data-query-page="1"${o?"":" disabled"}>Next</button>`}let O=null,Vu=null,lt=null,Ku=0,ys=!1,nb=!1;function ye(e){return document.getElementById(e)}function ib(e){return{projectId:e.projectId,teamScope:e.teamScope,where:e.where,order:e.order,page:e.page}}function sb(e){const t=bT({...Vu,cols:O.cols,group:O.group,view:O.view}),n=window.location.pathname+window.location.search;e==="push"&&t!==n?history.pushState({view:"query"},"",t):history.replaceState({view:"query"},"",t)}function Wu(){O&&no(O.teamScope?null:O.projectId)}function ET(){O&&(!O.teamScope&&O.projectId!==Q()?It(O.projectId):Wu())}function xT(){const e=ye("query-columns-menu");e&&(e.innerHTML=Uu.map(t=>`
        <label class="query-column-option">
            <input type="checkbox" value="${m(t.id)}"${O.cols.includes(t.id)?" checked":""}${t.fixed?" disabled":""}>
            ${Ce(t.label)}
        </label>`).join(""))}function pl(e){const t=ye("query-error");t&&(e?(t.innerHTML=`<strong>Query error:</strong> ${Ce(e)}`,t.classList.remove("hidden")):(t.innerHTML="",t.classList.add("hidden")))}function ob(e){const t=ye("query-notice");t&&(t.textContent=e||"",t.classList.toggle("hidden",!e))}function Yu(e){var t;(t=ye("query-pager"))==null||t.querySelectorAll("button[data-query-page]").forEach(n=>{e?n.disabled=!0:n.dataset.enabled==="true"&&(n.disabled=!1)})}function Zo(){const e=ye("query-results"),t=ye("query-pager");if(!e)return;if(!lt){e.innerHTML="",t&&(t.innerHTML="");return}const{issues:n,total:i,skip:s}=lt;n.length===0?e.innerHTML=`<div class="empty-state">${i>0?"No issues on this page.":"No issues match this query."}</div>`:e.innerHTML=kT(n,O.cols),t&&(t.innerHTML=_T(i,s,n.length),t.querySelectorAll("button[data-query-page]").forEach(o=>{o.dataset.enabled=String(!o.disabled)}),ys&&Yu(!0))}async function ml(e="replace",{onSuccess:t=null,onFailure:n=null}={}){if(!O)return;const i=A(),s=O.teamScope?{teamId:i==null?void 0:i.id}:{projectId:O.projectId};if(!s.teamId&&!s.projectId){lt=null,Zo(),pl(O.teamScope?"Select a team first.":"Select a project.");return}const o=++Ku,a=O.where===null?Fu:O.where,r=ye("query-results");ys=!0,r&&r.classList.add("loading"),Yu(!0);const l=()=>o===Ku&&C()==="query";try{const c=await g.queryIssues({...s,where:a,order:O.order,skip:(O.page-1)*dl,limit:dl});if(!l())return;O.where=c.where,O.order=c.order||null,Vu=ib(O),lt={issues:c.issues||[],total:c.total,skip:c.skip};const d=ye("query-where");d&&d.value.trim()===a.trim()&&(d.value=c.where),pl(null),ys=!1,Zo(),sb(e),t&&t()}catch(c){if(!l())return;ys=!1,n?n():lt=null,Zo(),pl($T(c))}finally{o===Ku&&(ys=!1,r&&r.classList.remove("loading"),Yu(!1))}}function ab(){if(!O)return;const e=ye("query-where");return O.where=e?e.value.trim():"",O.page=1,ml("push")}function IT(e){if(!O)return;const t={teamScope:O.teamScope,projectId:O.projectId,page:O.page};return O.teamScope=!e,e&&(O.projectId=e),O.page=1,ob(null),ml("push",{onSuccess:()=>{e?It(e):Zm(),Wu()},onFailure:()=>{Object.assign(O,t),Wu()}})}function ST(e,t){if(!O||!ul[e]||ul[e].fixed)return;const n=O.cols.filter(i=>i!==e);O.cols=zu(t?[...n,e]:n),Zo(),sb("replace")}function TT(e){if(!O||!lt||ys)return;const t=O.page+e;if(t<1||e>0&&lt.skip+lt.issues.length>=lt.total)return;const n={page:O.page,result:lt};return O.page=t,ml("push",{onFailure:()=>{O.page=n.page,lt=n.result}})}async function LT(){if(!O)return null;const e=ye("query-where"),t=e?e.value.trim():O.where??Fu,n=O.teamScope?null:re().find(a=>a.id===O.projectId),{command:i,warning:s}=wT({where:t,order:O.order,teamScope:O.teamScope,projectKey:(n==null?void 0:n.key)||null,limit:dl,skip:lt?lt.skip:0}),o=ye("query-cli-preview");try{await navigator.clipboard.writeText(i),_(s?`Copied. ${s}`:"Copied CLI command",s?"warning":"success"),o&&o.classList.add("hidden")}catch{o&&(o.textContent=i,o.classList.remove("hidden")),_("Could not copy; the command is shown below the box","warning")}return i}function AT(){var e,t,n,i,s,o;nb||(nb=!0,(e=ye("query-where"))==null||e.addEventListener("keydown",a=>{a.key==="Enter"&&!a.shiftKey&&!a.isComposing&&(a.preventDefault(),ab())}),(t=ye("query-run-btn"))==null||t.addEventListener("click",()=>ab()),(n=ye("query-copy-cli-btn"))==null||n.addEventListener("click",()=>LT()),(i=ye("query-columns-btn"))==null||i.addEventListener("click",a=>{a.stopPropagation();const r=ye("query-columns-menu");if(!r)return;const l=r.classList.toggle("hidden")===!1;a.currentTarget.setAttribute("aria-expanded",String(l))}),(s=ye("query-columns-menu"))==null||s.addEventListener("change",a=>{a.target.matches('input[type="checkbox"]')&&ST(a.target.value,a.target.checked)}),(o=ye("query-pager"))==null||o.addEventListener("click",a=>{const r=a.target.closest("button[data-query-page]");!r||r.disabled||TT(Number(r.dataset.queryPage))}),document.addEventListener("click",a=>{var l;const r=ye("query-columns-menu");r&&!r.classList.contains("hidden")&&!a.target.closest("#query-columns-picker")&&(r.classList.add("hidden"),(l=ye("query-columns-btn"))==null||l.setAttribute("aria-expanded","false"))}))}function CT(){var s,o;AT();const e=vT(window.location.search);e.projectId=to(e.projectId);const t=re();let n=null;if(!e.teamScope){const a=r=>r&&t.some(l=>l.id===r);if(!a(e.projectId)){const r=e.projectId;e.projectId=a(Q())?Q():null,r&&(n=e.projectId?"The project in this link is not available to you; showing your current project.":"The project in this link is not available to you; showing all projects.")}e.projectId||(e.teamScope=!0)}O=e,Vu=ib(O),lt=null;const i=ye("query-where");return i&&(i.value=O.where===null?Fu:O.where),(s=ye("query-cli-preview"))==null||s.classList.add("hidden"),(o=ye("query-columns-menu"))==null||o.classList.add("hidden"),ET(),xT(),pl(null),ob(n),Zo(),ml("replace")}let ws=[];function BT(){return ws}gt(e=>{e==="currentProject"&&C()==="epics"&&Nn()});let Qu=0;const $s=new Set(["done","canceled"]),Zu={open:"Open",in_progress:"In progress",all_done:"All sub-issues done",needs_you:"Approvals",shipped:"Closed",all:"All"};let fn="open",Xo="",Jo=new Set;cT("epics","epics-filter");function rb(e,t){var i;return t?[e.title,e.identifier,(i=e.owner)==null?void 0:i.name,...(e.in_flight||[]).map(s=>s.title)].filter(Boolean).join(`
`).toLowerCase().includes(t):!0}async function Nn({fromMemory:e=!1}={}){var o;Zs(-1);const t=document.getElementById("epics-list");if(!t)return;const n=++Qu;t._epicProgress=null,hb(t);const i=Yc(),s=e?sr("epics",i):void 0;s?lb(s,t):t.innerHTML=Array(4).fill(0).map(()=>`
            <div class="skeleton-list-item">
                <div style="flex: 1">
                    <div class="skeleton skeleton-title"></div>
                    <div style="display: flex; gap: 8px; margin-top: 4px;">
                        <div class="skeleton skeleton-badge"></div>
                        <div class="skeleton skeleton-badge" style="width: 100px"></div>
                        <div class="skeleton skeleton-badge"></div>
                    </div>
                </div>
            </div>
        `).join("");try{if(!((o=A())!=null&&o.id)){ws=[],t.innerHTML=Y({icon:W.projects,heading:"Select a team",description:"Choose a team to view its epics"});return}const a=Q(),r=a?await g.getProjectEpicProgress(a):await g.getTeamEpicProgress(A().id);if(n!==Qu||(Pi("epics",i,r),s&&or(s,r)))return;lb(r,t)}catch(a){if(n!==Qu)return;ws=[],t.innerHTML=Y({icon:W.epics,heading:"Failed to load epics",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-epics"},variant:"error"}),I("load epics",a)}}function lb(e,t){var n;if(!((n=e==null?void 0:e.epics)!=null&&n.length)){ws=[],t.innerHTML=Y({icon:W.epics,heading:"No epics found",description:"Epics help you organize related issues into larger goals",cta:{label:"Create epic",action:"showCreateEpicModal"}});return}hl(e,t)}function ea(e,t){return`${e} ${t}${e===1?"":"s"}`}function DT(e,t){return t<=0?"-":e>=t?"100%":`${Math.floor(e/t*100)}%`}function Xu(e){const t=e?new Date(e).getTime():NaN;return Number.isNaN(t)?0:t}function MT(e){const t=Be(e);return t?/ago$|^just now$|future/.test(t)?t:`on ${t}`:""}function cb(e){if(!e||e.length===0)return'<span class="epic-sprint-strip" aria-hidden="true"></span>';const t=Math.max(1,...e.map(i=>i.points||0));return`<span class="epic-sprint-strip" aria-label="Points closed per sprint, oldest first">${e.map(i=>{const s=i.points?Math.max(15,Math.round(i.points/t*100)):0,o=`${i.name}${i.status==="active"?" (current)":""}: ${ea(i.closed||0,"issue")} closed, ${i.points||0} pts`;return`<span class="epic-sprint-tick${i.status==="active"?" epic-sprint-current":""}" title="${m(o)}"><span class="epic-sprint-fill" style="height: ${s}%"></span></span>`}).join("")}</span>`}const db=[["in_progress","in progress"],["in_review","in review"],["todo","todo"],["backlog","backlog"]];function ub(e){const n={...e.epic.children||{}};let i=Xu(e.epic.last_activity_at),s=(e.epic.awaiting_human||[]).length;for(const o of e.subs){const a=ub(o),r=o.epic.status;fl(a.children)>0&&n[r]>0&&(n[r]-=1,n.total=(n.total||0)-1);for(const l of["total","backlog","todo","in_progress","in_review","done","canceled"])n[l]=(n[l]||0)+(a.children[l]||0);i=Math.max(i,a.last),s+=a.asks}return e.rolled={children:n,last:i,asks:s},e.rolled}function fl(e){return(e.total||0)-(e.canceled||0)}function pb(e){return(e.backlog||0)+(e.todo||0)+(e.in_progress||0)+(e.in_review||0)}function mb(e){const t=e.rolled.children;return!$s.has(e.epic.status)&&fl(t)>0&&pb(t)===0&&e.subs.every(n=>$s.has(n.epic.status))}const Ju={open:e=>!$s.has(e.epic.status),in_progress:e=>!$s.has(e.epic.status)&&(e.rolled.children.in_progress||0)+(e.rolled.children.in_review||0)>0,all_done:mb,needs_you:e=>e.rolled.asks>0,shipped:e=>$s.has(e.epic.status),all:()=>!0};function fb(e,t=db.slice(0,2)){const n=t.filter(([i])=>e[i]>0).map(([i,s])=>`${e[i]} ${s}`);return n.length?n.join(" · "):""}function RT(e){return(e.in_flight||[]).map(t=>`${t.assignee?t.assignee.name:"Unassigned"}: ${t.title}`).join(`
`)}function jT(e){const t=fl(e);if(t<=0)return'<span class="meter-label">No sub-issues</span>';const n=e.done||0,i=`${DT(n,t)} done: ${n} of ${t}`+(e.canceled?`, ${e.canceled} canceled`:"")+(pb(e)?`
${fb(e,db)}`:"");return`
        <div class="meter" title="${m(i)}"><div class="meter-fill" style="width: ${Math.round(n/t*100)}%"></div></div>
        <span class="meter-label">${n} of ${t}</span>`}function PT(e,{grouped:t,depth:n,shownSubs:i}){const s=e.epic,{children:o,last:a,asks:r}=e.rolled,l=$s.has(s.status),c=s.status_pinned&&!l?' <span class="epic-status-pinned-mark" title="Status set by hand, so it no longer follows its sub-issues">✎<span class="sr-only"> (status set by hand)</span></span>':"",d=s.status==="canceled"?' <span class="epic-canceled-tag">Canceled</span>':"",p=t?`<span class="epic-project-key">${u(s.project_key)}</span> `:"",f=s.owner?Ht(s.owner.id)||s.owner:null,h=`<span class="epic-assignee" title="${m(f?St(f):"Unassigned")}">${f?ht(f,"avatar-small"):'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>'}</span>`,v=fl(o)<=0,w=[];if(l)w.push(s.completed_at?`Closed ${u(MT(s.completed_at))}`:"Closed");else if(!mb(e)){const E=fb(o),L=RT(s);E?w.push(L?`<span title="${m(L)}">${E}</span>`:E):v&&w.push("No sub-issues yet")}r&&w.push(`<span class="epic-needs-you">${ea(r,"approval")}</span>`);const y=Jo.has(s.id),k=i?`<button type="button" class="epic-subs-toggle" data-epic-toggle-subs="${m(s.id)}" aria-expanded="${y}" aria-label="${y?"Hide":"Show"} ${m(ea(i,"sub-epic"))}" title="${m(ea(i,"sub-epic"))}">${y?"▾":"▸"}</button> `:"",$=a?`${s.identifier} · updated ${Be(new Date(a).toISOString())}`:s.identifier;return`
        <div class="list-row-2line epic-row${l?" epic-row-closed":""}${v?" epic-row-empty":""}${n?" epic-row-sub":""}" data-identifier="${m(s.identifier)}" title="${m($)}" style="--epic-depth: ${n}">
            <span class="epic-spark">${cb(s.sprints)}</span>
            <span class="list-row-title">${k}${p}${u(s.title)}${c}${d}</span>
            <span class="list-row-sub">${w.join(" · ")}</span>
            <span class="list-row-right">${jT(o)}${h}</span>
        </div>`}function hl(e,t){const n=(e==null?void 0:e.epics)||[],i=(e==null?void 0:e.untracked)||[],s=new Set([...n.map($=>$.project_key),...i.map($=>$.project_key)]).size>1,o=new Map(n.map($=>[$.id,{epic:$,subs:[],parent:null}]));for(const $ of o.values()){const E=$.epic.parent_epic_id&&o.get($.epic.parent_epic_id);E&&E!==$&&($.parent=E,E.subs.push($))}for(const $ of o.values())$.parent&&!qT($)&&($.parent=null);for(const $ of o.values())$.subs=[];for(const $ of o.values())$.parent&&$.parent.subs.push($);[...o.values()].filter($=>!$.parent).forEach(ub);const a=Ju[fn]||Ju.open,r=$=>a($)&&rb($.epic,Xo),l=fn==="shipped"?($,E)=>Xu(E.epic.completed_at||E.epic.last_activity_at)-Xu($.epic.completed_at||$.epic.last_activity_at):($,E)=>E.rolled.last-$.rolled.last,c=$=>{for(let E=$.parent;E;E=E.parent)if(r(E))return E;return null},d=[...o.values()].filter(r),p=new Map,f=[];for(const $ of d){const E=c($);E?(p.has(E)||p.set(E,[]),p.get(E).push($)):f.push($)}const h=[],v=($,E)=>{const L=(p.get($)||[]).sort(l);h.push(PT($,{grouped:s,depth:E,shownSubs:L.length})),ws.push($.epic),L.length&&Jo.has($.epic.id)&&L.forEach(q=>v(q,E+1))};ws=[],f.sort(l).forEach($=>v($,0));const w=Object.entries(Zu).map(([$,E])=>{const L=[...o.values()].filter(q=>Ju[$](q)&&rb(q.epic,Xo)).length;return`<button type="button" class="segmented-btn${$===fn?" active":""}" data-epics-filter="${$}" aria-pressed="${$===fn}">${E} <span class="segmented-count">${L}</span></button>`}).join(""),y=i.filter($=>$.open),k=y.length&&fn!=="shipped"?`<p class="epic-untracked-note">${y.map($=>`${s?`${u($.project_key)}: `:""}${ea($.open,"open issue")}`).join(", ")} in no epic.</p>`:"";t.innerHTML=`
        <div class="epic-sections">
            <div class="segmented epic-filter" role="group" aria-label="Show">${w}</div>
            <section class="epic-section epic-section-list">
                ${h.length?`<div class="epic-section-rows">${h.join("")}</div>`:`<p class="epic-filter-empty">${Xo?`No epics in ${u(Zu[fn])} match “${u(Xo)}”.`:`No epics in ${u(Zu[fn])}.`}</p>`}
            </section>
            ${k}
        </div>
    `,t._epicProgress=e,hb(t),t._epicClickHandler||(t._epicClickHandler=$=>{const E=$.target.closest("[data-epics-filter]");if(E){if(E.dataset.epicsFilter===fn)return;fn=E.dataset.epicsFilter,Zs(-1),hl(t._epicProgress,t);return}const L=$.target.closest("[data-epic-toggle-subs]");if(L){const U=L.dataset.epicToggleSubs;Jo.has(U)?Jo.delete(U):Jo.add(U),Zs(-1),hl(t._epicProgress,t);return}const q=$.target.closest(".epic-row");q&&q.dataset.identifier&&hf(q.dataset.identifier)},t.addEventListener("click",t._epicClickHandler))}function hb(e){const t=document.getElementById("epics-filter");t&&!t._epicFilterHandler&&(t._epicFilterHandler=()=>{Xo=t.value.trim().toLowerCase(),e._epicProgress&&(Zs(-1),hl(e._epicProgress,e))},t.addEventListener("input",t._epicFilterHandler),t.addEventListener("keydown",n=>{n.key==="Enter"&&(n.preventDefault(),t.blur())}))}function qT(e){const t=new Set;for(let n=e;n;n=n.parent){if(t.has(n))return!1;t.add(n)}return!0}function NT(){const e=Q(),t=re().map(n=>`
        <option value="${m(n.id)}" ${n.id===e?"selected":""}>${u(n.name)}</option>
    `).join("");document.getElementById("modal-title").textContent="Create Epic",document.getElementById("modal-content").innerHTML=`
        <form id="create-epic-form">
            <div class="form-group">
                <label for="create-epic-project">Project</label>
                <select id="create-epic-project" required>
                    <option value="">Select project</option>
                    ${t}
                </select>
            </div>
            <div class="form-group">
                <label for="create-epic-title">Title</label>
                <input type="text" id="create-epic-title" placeholder="Epic title" required autofocus>
            </div>
            <div class="form-group">
                <label for="create-epic-description">Description</label>
                <textarea id="create-epic-description" placeholder="Add description..." rows="4"></textarea>
            </div>
            <button type="submit" class="btn btn-primary">Create Epic</button>
        </form>
    `,z(),document.getElementById("create-epic-form").addEventListener("submit",OT),document.getElementById("create-epic-title").focus()}async function OT(e){e.preventDefault();const t=document.getElementById("create-epic-project").value,n=document.getElementById("create-epic-title").value.trim(),i=document.getElementById("create-epic-description").value.trim();if(!t){_("Please select a project","error");return}if(!n){_("Please enter a title","error");return}try{const s=await g.createIssue(t,{title:n,description:i||null,issue_type:"epic"});F(),_(`Created epic ${s.identifier}`,"success"),Nn()}catch(s){I("create epic",s)}}async function gb(e){try{let t;if(e.includes("-")?t=await g.getIssueByIdentifier(e):t=await g.getIssue(e),t){if(t.issue_type!=="epic"){ge(t.id,!1);return}await ta(t.id,!1)}else H("epics",!1)}catch{H("epics",!1)}}async function ta(e,t=!0,{focus:n=null}={}){var i;try{t&&Ot();const s=await g.getIssue(e);if(s.issue_type!=="epic"){ge(e,t);return}const{overview:o,progress:a,inbox:r}=await vb(s);t&&history.pushState({epicId:e,view:C()},"",`/epic/${s.identifier}`),document.querySelectorAll(".view").forEach(d=>d.classList.add("hidden"));const l=document.getElementById("epic-detail-view");l.classList.remove("hidden");const c={epic:s,overview:o,progress:a,inbox:r||[]};l._epicState=c,gl(l),yb(l,c),WT(l),n&&((i=document.getElementById(n))==null||i.scrollIntoView({block:"start"}))}catch(s){I("load epic",s)}}async function vb(e){var o;const t=(o=A())==null?void 0:o.id,[n,i,s]=await Promise.all([g.getEpicOverview(e.id),g.getProjectEpicProgress(e.project_id).catch(()=>null),t?g.getInbox(t,{kinds:kb,includeArchived:!0,limit:200}).catch(()=>[]):Promise.resolve([])]);return{overview:n,progress:i,inbox:s}}function gi(){const e=document.getElementById("epic-detail-view"),t=e==null?void 0:e._epicState;if(!e||e.classList.contains("hidden")||!t)return null;const n=new Set([t.epic.id]);for(const s of t.overview.tickets||[])n.add(s.id);for(const s of t.overview.issues||[])n.add(s.id);const i=new Set((t.overview.documents||[]).map(s=>s.id));return{epicId:t.epic.id,ids:n,documentIds:i}}function bb(e){if(ci()||e.querySelector(".inbox-row-expanded, [data-epic-more-activity]:disabled"))return!0;const t=document.activeElement;return!!t&&e.contains(t)&&t.matches('input, textarea, select, [contenteditable="true"]')}async function HT(e){var r,l;const t=document.getElementById("epic-detail-view");if(((r=gi())==null?void 0:r.epicId)!==e)return"dropped";if(bb(t))return"retry";const n=t._epicState;let i,s;try{if(i=await g.getIssue(e),i.issue_type!=="epic")return"dropped";s=await vb(i)}catch(c){return console.error("Failed to refresh epic:",c),"failed"}if(((l=gi())==null?void 0:l.epicId)!==e||t._epicState!==n)return"dropped";if(bb(t))return"retry";const o=window.scrollY,a={epic:i,...s,inbox:s.inbox||[]};return t._epicState=a,gl(t),yb(t,a),window.scrollY!==o&&window.scrollTo(window.scrollX,o),"rendered"}function gl(e){const t=e._epicState,n=e.querySelector("#epic-detail-content"),i=n.dataset.epicId===t.epic.id,s=r=>r.id||(r.closest(".epic-page-goal")?"goal":null),o=()=>[...n.querySelectorAll("details.epic-page-section, .epic-page-goal details")],a=i?new Map(o().map(r=>[s(r),r.open])):null;if(n.innerHTML=KT(t),n.dataset.epicId=t.epic.id,a)for(const r of o()){const l=s(r);a.has(l)&&(r.open=a.get(l))}zT(t)}function yb(e,t){const n=()=>e._epicState===t&&!e.classList.contains("hidden")&&e.querySelector("#epic-subissues");sx({get:i=>n()?(t.overview.issues||[]).find(s=>s.id===i):void 0,set:i=>{t.overview.issues=(t.overview.issues||[]).map(s=>s.id===i.id?i:s),t.overview.tickets=t.overview.tickets.map(s=>s.id===i.id?{...s,status:i.status,estimate:i.estimate,updated_at:i.updated_at||s.updated_at,completed_at:i.completed_at??null}:s),gl(e)}})}const wb={open:"Open",in_progress:"In progress",in_review:"In review",todo:"Todo",backlog:"Backlog",done:"Done",all:"All"};let vi="open";const $b=e=>e==="all"?()=>!0:e==="open"?t=>!_b.has(t.status):t=>t.status===e;function FT(e){const t=Object.entries(wb).map(([s,o])=>{const a=e.filter($b(s)).length;return`<button type="button" class="segmented-btn${s===vi?" active":""}" data-epic-sub-filter="${s}" aria-pressed="${s===vi}">${o} <span class="segmented-count">${a}</span></button>`}).join(""),n=vi==="done",i=e.filter($b(vi)).sort((s,o)=>n?ks(o.completed_at)-ks(s.completed_at):ks(o.updated_at)-ks(s.updated_at));return`
        <div class="segmented epic-filter" role="group" aria-label="Show">${t}</div>
        ${i.length?`<div class="issues-list epic-page-issues">${i.map(di).join("")}</div>`:`<p class="epic-page-empty">No sub-issues in ${u(wb[vi])}.</p>`}`}const kb=["review_requested","gate_pending"],_b=new Set(["done","canceled"]);function ks(e){const t=e?new Date(e).getTime():NaN;return Number.isNaN(t)?0:t}function UT(e){return new Set([e.epic.id,...e.overview.tickets.map(t=>t.id)])}function ep(e){const t=UT(e);return e.inbox.filter(n=>n.issue_id&&t.has(n.issue_id)&&n.state!=="resolved")}const GT='<p class="epic-page-empty">No approvals waiting.</p>';function zT(e){if(!ep(e).length)return;const t=()=>GI("epic-needs-you-rows",ep(e),{empty:GT,reload:()=>{var i;const n=(i=A())==null?void 0:i.id;n&&g.getInbox(n,{kinds:kb,includeArchived:!0,limit:200}).then(s=>{e.inbox=s||[],document.getElementById("epic-needs-you-rows")&&t()}).catch(()=>{})}});t()}function tp(e,t,n,i,{open:s=!0,collapsible:o=!1}={}){const a=`${u(t)}${n==null?"":` <span class="section-count">${n}</span>`}`;return o?`
            <details class="issue-detail-section epic-page-section" id="${e}"${s?" open":""}>
                <summary><h3>${a}</h3></summary>
                ${i}
            </details>`:`
        <section class="issue-detail-section epic-page-section" id="${e}">
            <h3>${a}</h3>
            ${i}
        </section>`}function VT(e){return`<div class="epic-page-docs">${e.map(t=>`
        <div class="epic-page-doc" data-document-id="${m(t.id)}" role="link" tabindex="0">
            <span class="epic-page-doc-icon" aria-hidden="true">${u(t.icon||"📄")}</span>
            <span class="epic-page-doc-title">${u(t.title)}</span>
            <span class="epic-page-doc-links">${(t.linked_to||[]).map(n=>`<span class="epic-page-tag">${u(n)}</span>`).join("")}</span>
            ${t.updated_at?`<span class="epic-page-when">${u(Be(t.updated_at))}</span>`:""}
        </div>`).join("")}</div>`}function Eb(e,t){return e.map(n=>`
        <div class="activity-item">
            <div class="activity-icon" aria-hidden="true">${Rg(n.activity_type)}</div>
            <div class="activity-content">
                ${t.get(n.issue_id)?`<span class="epic-page-tag">${u(t.get(n.issue_id))}</span>`:""}
                <span class="activity-text">${Gr(n,{identifierOf:i=>t.get(i)})}</span>
                <span class="activity-actor">by ${u(Ur(n))}</span>
                <span class="activity-time">${Be(n.created_at)}</span>
            </div>
        </div>`).join("")}function KT(e){var Z;const{epic:t,overview:n,progress:i}=e,s=C()||"epics",o=re().find(S=>S.id===t.project_id),a=t.assignee_id?Ht(t.assignee_id):null,r=a?St(a):null,l=(i==null?void 0:i.epics)||[],d=new Map(l.map(S=>[S.id,S])).get(t.id),p=n.tickets.filter(S=>S.issue_type!=="epic"),f=p.filter(S=>S.status==="done"),h=p.filter(S=>S.status!=="canceled"),v=S=>S.reduce((G,x)=>G+(x.estimate??1),0),w=h.length?Math.round(f.length/h.length*100):0,y=Math.max(ks(t.updated_at),...n.tickets.map(S=>ks(S.updated_at))),k=BT(),$=k.findIndex(S=>S.id===t.id),E=$>0?k[$-1]:null,L=$>=0&&$<k.length-1?k[$+1]:null,q=$>=0,U=new Map([[t.id,t.identifier],...n.tickets.map(S=>[S.id,S.identifier])]),P=ep(e),ie=[`${pt(t.status)} ${u(Ne(t.status))}`,r?u(r):'<span class="text-muted">Unassigned</span>',y?`Updated ${u(Be(new Date(y).toISOString()))}`:""].filter(Boolean).join(' <span class="epic-page-dot">·</span> ');return`
        <div class="detail-layout epic-page">
            <div class="detail-main">
                <div class="issue-detail-nav">
                    <button class="back-link" data-action="navigate-to" data-view="${m(s)}">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        Back
                    </button>
                    ${q?`
                    <div class="issue-nav-arrows">
                        <button class="issue-nav-btn" ${E?`data-action="navigate-epic" data-epic-id="${m(E.id)}"`:"disabled"} title="Previous epic">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg>
                        </button>
                        <span class="issue-nav-counter">${$+1} / ${k.length}</span>
                        <button class="issue-nav-btn" ${L?`data-action="navigate-epic" data-epic-id="${m(L.id)}"`:"disabled"} title="Next epic">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                        </button>
                    </div>
                    `:""}
                    <span class="issue-detail-breadcrumb">${o?u(o.name):"Project"} › ${u(t.identifier)}</span>
                    <button class="btn btn-secondary btn-small epic-page-open-ticket" data-action="epic-open-as-ticket" data-epic-id="${m(t.id)}">Edit issue</button>
                </div>

                <h1 class="issue-detail-title">${u(t.title)}</h1>
                <div class="epic-page-facts">${ie}</div>
                ${t.status_pinned&&!_b.has(t.status)?`
                <div class="epic-page-pinned text-muted">Status set by hand, so it no longer follows its sub-issues.
                    <button class="btn btn-secondary btn-small" data-action="epic-follow-children" data-epic-id="${m(t.id)}">Follow sub-issues</button>
                </div>`:""}

                <div class="epic-page-progress">
                    <div class="epic-detail-progress">
                        <div class="epic-detail-progress-bar">
                            <div class="epic-detail-progress-fill${w===100?" epic-progress-complete":""}" style="width: ${w}%"></div>
                        </div>
                        <div class="epic-detail-progress-label">
                            <span>${f.length} of ${h.length} sub-issues done · ${v(f)} of ${v(h)} points</span>
                            <span>${h.length?`${w}%`:"No sub-issues yet"}</span>
                        </div>
                    </div>
                </div>

                ${P.length?`
                <section class="issue-detail-section epic-page-section" id="epic-approvals" aria-label="Approvals">
                    <div id="epic-needs-you-rows" class="inbox-list epic-page-inbox"></div>
                </section>`:""}

                ${n.documents.length?tp("epic-documents","Documents",n.documents.length,VT(n.documents)):""}

                ${n.tickets.length?tp("epic-subissues","Sub-issues",n.tickets.length,FT(n.issues||[])):""}

                ${n.tickets.length?"":Y({icon:W.issues,heading:"No sub-issues yet",description:"Break this epic down by creating sub-issues"})}

                ${tp("epic-activity","Activity",null,`
                    <div class="activity-list" id="epic-activity-rows">
                        ${n.activities.length?Eb(n.activities,U):'<p class="epic-page-empty">No activity yet.</p>'}
                    </div>
                    ${n.more_activity?`<button class="btn btn-secondary btn-small" data-epic-more-activity data-epic-id="${m(t.id)}" data-skip="${n.activities.length}">Show older activity</button>`:""}`)}
            </div>

            <aside class="detail-sidebar">
                <div class="sidebar-section epic-page-goal">
                    <details open>
                        <summary><h4>Description</h4></summary>
                        ${t.description?`<div class="description-content markdown-body">${ei(t.description)}</div>`:'<p class="text-muted">No description.</p>'}
                    </details>
                </div>
                <div class="sidebar-section">
                    <h4>Properties</h4>
                    <div class="property-row">
                        <span class="property-label">Priority</span>
                        <span class="property-value-static">${wt(t.priority)} ${Oe(t.priority)}</span>
                    </div>
                    <div class="property-row">
                        <span class="property-label">Estimate</span>
                        <span class="property-value-static">${_n(t.estimate,t.project_id)}</span>
                    </div>
                    ${t.labels&&t.labels.length>0?`
                    <div class="property-row">
                        <span class="property-label">Labels</span>
                        <span class="property-value-static property-labels-btn">
                            ${t.labels.map(S=>`
                                <span class="issue-label" style="background: ${oe(S.color)}20; color: ${oe(S.color)}">${u(S.name)}</span>
                            `).join("")}
                        </span>
                    </div>`:""}
                    ${o?`
                    <div class="property-row">
                        <span class="property-label">Project</span>
                        <span class="property-value-static">${u(o.name)}</span>
                    </div>`:""}
                    ${(Z=d==null?void 0:d.sprints)!=null&&Z.length?`
                    <div class="property-row">
                        <span class="property-label">Points per sprint</span>
                        <span class="property-value-static epic-page-sprints" title="Points closed toward this goal in each recent sprint, oldest first">${cb(d.sprints)}</span>
                    </div>`:""}
                    <div class="property-row">
                        <span class="property-label">Created</span>
                        <span class="property-value-static">${new Date(t.created_at).toLocaleDateString()}</span>
                    </div>
                </div>
            </aside>
        </div>
    `}function WT(e){e._epicPageHandler||(e._epicPageHandler=async t=>{var r;const n=e._epicState,i=t.target.closest("[data-epic-more-activity]");if(i&&n){i.disabled=!0;try{const l=await g.getEpicOverview(n.epic.id,{activitySkip:Number(i.dataset.skip)||0}),c=new Map([[n.epic.id,n.epic.identifier],...n.overview.tickets.map(d=>[d.id,d.identifier])]);(r=e.querySelector("#epic-activity-rows"))==null||r.insertAdjacentHTML("beforeend",Eb(l.activities,c)),l.more_activity?(i.dataset.skip=String((Number(i.dataset.skip)||0)+l.activities.length),i.disabled=!1):i.remove()}catch(l){i.disabled=!1,I("load activity",l)}return}const s=t.target.closest("[data-epic-sub-filter]");if(s){s.dataset.epicSubFilter!==vi&&(vi=s.dataset.epicSubFilter,gl(e));return}const o=t.target.closest('.issue-row[data-issue-type="epic"] .issue-title');if(o&&!(t.metaKey||t.ctrlKey||t.shiftKey||t.button===1)){t.preventDefault(),t.stopPropagation(),ta(o.dataset.issueId);return}if(t.target.closest("#epic-needs-you-rows"))return;const a=t.target.closest(".epic-page-doc");if(a){xe(a.dataset.documentId);return}},e.addEventListener("click",e._epicPageHandler),e.addEventListener("keydown",t=>{var i,s;if(t.key!=="Enter")return;const n=(s=(i=t.target).closest)==null?void 0:s.call(i,".epic-page-doc");n&&xe(n.dataset.documentId)}))}ae({"navigate-epic":(e,t)=>{ta(t.epicId)},"epic-open-as-ticket":(e,t)=>{ge(t.epicId)},"epic-follow-children":async(e,t)=>{try{await g.updateIssue(t.epicId,{status_follows_children:!0}),_("Status now follows its sub-issues"),await ta(t.epicId,!1)}catch(n){I("update epic",n)}}});function YT(e){let t=!1,n=null;return function(s){var a,r,l,c,d,p,f,h,v;if(s.metaKey||s.ctrlKey||s.altKey||s.isComposing)return;if(s.key==="Escape"&&((a=e.isInlineDropdownOpen)!=null&&a.call(e))){s.preventDefault(),e.closeInlineDropdowns();return}if(Yn(s.target)){s.key==="Escape"&&!s.defaultPrevented&&(e.isModalOpen()&&e.isModalDirty&&!e.isModalDirty()?(s.preventDefault(),e.closeModal()):s.target.blur());return}const o=e.isModalOpen();if(s.key==="Escape"){if(s.preventDefault(),o)if((r=e.isModalDirty)!=null&&r.call(e)){if(s.repeat)return;(l=e.confirmDiscardModal)!=null&&l.call(e)?e.closeModal():(c=e.focusModalField)==null||c.call(e)}else e.closeModal();else document.body.classList.contains("sidebar-open")&&e.closeSidebar?e.closeSidebar():e.leaveDetailView&&((d=e.isDetailViewActive)!=null&&d.call(e))&&e.isMenuOpen&&!e.isMenuOpen()?e.leaveDetailView():e.closeDropdowns();return}if(!o){if(s.key==="g"){t=!0,clearTimeout(n),n=setTimeout(()=>{t=!1},1e3);return}if(t){if(t=!1,clearTimeout(n),(p=e.isDetailViewActive)!=null&&p.call(e)&&["p","s","t","e","a","d"].includes(s.key))return;switch(s.key){case"i":e.navigateTo("issues");break;case"p":e.navigateTo("projects");break;case"s":e.navigateTo("sprints");break;case"d":e.navigateTo("documents");break;case"t":e.navigateTo("people");break;case"e":e.navigateTo("epics");break;case"r":e.navigateTo("rituals");break;case"w":e.navigateTo("inbox");break;case",":e.navigateTo("settings");break}return}switch(s.key){case"c":if((f=e.isDetailViewActive)!=null&&f.call(e))break;s.preventDefault(),e.showCreateIssueModal();break;case"m":s.preventDefault(),e.navigateTo("my-issues");break;case"i":s.preventDefault(),e.navigateTo("issues");break;case"b":s.preventDefault(),e.navigateTo("board");break;case"p":if((h=e.isDetailViewActive)!=null&&h.call(e))break;s.preventDefault(),(v=e.openProjectSwitcher)!=null&&v.call(e)||e.navigateTo("projects");break;case"?":s.preventDefault(),e.showKeyboardShortcutsHelp();break;case"/":s.preventDefault(),e.focusSearch();break}}}}function QT(e){return function(n){var i;if(n.metaKey||n.ctrlKey){if(n.key==="Enter"){if(e.isModalOpen()){const s=e.getModalForm();if(s)n.preventDefault(),s.dispatchEvent(new Event("submit",{cancelable:!0}));else{const o=e.getModalPrimaryBtn();o&&!o.disabled&&(n.preventDefault(),o.click())}}else{const s=(i=document.activeElement)==null?void 0:i.closest("form");s&&(n.preventDefault(),s.dispatchEvent(new Event("submit",{bubbles:!0,cancelable:!0})))}return}n.key==="k"&&(n.preventDefault(),e.isCommandPaletteOpen()?e.closeCommandPalette():e.isModalOpen()||e.openCommandPalette())}}}function hn(e,t,n=Na){const i=document.querySelectorAll(n);i.length!==0&&(e=Math.max(0,Math.min(i.length-1,e)),i.forEach(s=>s.classList.remove("keyboard-selected")),t(e),i[e].classList.add("keyboard-selected"),i[e].scrollIntoView({block:"nearest",behavior:"smooth"}))}function xb(){const e=document.querySelector(".main-content");e&&(e.hasAttribute("tabindex")||e.setAttribute("tabindex","-1"),e.focus({preventScroll:!0}))}function na(e){var n,i;return(i=(n=e.target).closest)!=null&&i.call(n,".sidebar-nav")?!e.metaKey&&!e.ctrlKey&&!e.altKey&&(e.key==="j"||e.key==="k")?(xb(),!1):!0:!1}function ZT(e){const t=Na;function n(s){return s<0?null:document.querySelectorAll(t)[s]||null}function i(s,o,a,r){const l=n(o);if(!l)return;const c=l.dataset.issueId;if(!c||c.startsWith("temp-"))return;s.preventDefault(),s.stopImmediatePropagation();const d=l.querySelector(`.${r}`);d&&e.showInlineDropdown&&e.showInlineDropdown(s,a,c,d)}return function(o){var l,c,d,p,f;if(e.getCurrentView()!=="issues"||(l=e.isDetailViewActive)!=null&&l.call(e)||Yn(o.target)||na(o)||(o.key==="Enter"||o.key===" ")&&((d=(c=o.target).closest)!=null&&d.call(c,".issue-group-header"))||e.isModalOpen()||e.isCommandPaletteOpen()||(p=e.isInlineDropdownOpen)!=null&&p.call(e))return;["j","k","ArrowDown","ArrowUp"].includes(o.key)&&((f=e.beforeNavigate)==null||f.call(e));const a=document.querySelectorAll(t);if(a.length===0)return;const r=e.getSelectedIndex();switch(o.key){case"j":case"ArrowDown":o.preventDefault(),hn(r+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":o.preventDefault(),hn(r-1,e.setSelectedIndex,t);break;case"Enter":if(r>=0&&a[r]){o.preventDefault();const h=a[r].dataset.issueId;h&&!h.startsWith("temp-")&&e.viewIssue(h)}break;case"e":if(r>=0&&a[r]){o.preventDefault();const h=a[r].dataset.issueId;h&&!h.startsWith("temp-")&&e.showEditIssueModal(h)}break;case"s":i(o,r,"status","status-btn");break;case"p":i(o,r,"priority","priority-btn");break;case"a":i(o,r,"assignee","assignee-btn");break;case"Escape":r>=0&&(o.preventDefault(),a.forEach(h=>h.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function XT(e){const t="#documents-list .list-item, #documents-list .grid-item";return function(i){var a;if(e.getCurrentView()!=="documents"||(a=e.isDetailViewActive)!=null&&a.call(e)||Yn(i.target)||na(i)||e.isModalOpen()||e.isCommandPaletteOpen())return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex();switch(i.key){case"j":case"ArrowDown":i.preventDefault(),hn(o+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":i.preventDefault(),hn(o-1,e.setSelectedIndex,t);break;case"Enter":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.documentId;r&&e.viewDocument(r)}break;case"e":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.documentId;r&&e.showEditDocumentModal&&e.showEditDocumentModal(r)}break;case"Escape":o>=0&&(i.preventDefault(),s.forEach(r=>r.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function On(){return["issue-detail-view","epic-detail-view","document-detail-view","sprint-detail-view","channel-view"].some(e=>{const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")})}function JT(e){const t="#inbox-list .inbox-row";return function(i){var r,l,c,d,p,f;if(e.getCurrentView()!=="inbox"||(r=e.isDetailViewActive)!=null&&r.call(e)||Yn(i.target)||na(i)||e.isModalOpen()||e.isCommandPaletteOpen()||i.isComposing||(l=e.isInlineDropdownOpen)!=null&&l.call(e))return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex(),a=h=>{var w,y,k,$;const v=!!((y=(w=document.activeElement)==null?void 0:w.closest)!=null&&y.call(w,"#inbox-list"));if((k=e.collapseInboxExpand)==null||k.call(e),hn(o+h,e.setSelectedIndex,t),v){const E=document.querySelector(`${t}.keyboard-selected`);($=(E==null?void 0:E.querySelector(".inbox-row-toggle"))||E)==null||$.focus({preventScroll:!0})}};switch(i.key){case"j":case"ArrowDown":i.preventDefault(),a(1);break;case"k":case"ArrowUp":i.preventDefault(),a(-1);break;case"Enter":if((d=(c=i.target).closest)!=null&&d.call(c,"#inbox-list")&&i.target.closest('a[href], button, summary, [contenteditable]:not([contenteditable="false"])'))break;o>=0&&s[o]&&(i.preventDefault(),e.toggleInboxExpand(s[o]));break;case"e":o>=0&&s[o]&&e.archiveInboxEntry&&(i.preventDefault(),e.archiveInboxEntry(s[o]));break;case"Escape":if((p=e.isEscapeLayerAbove)!=null&&p.call(e))break;if((f=e.collapseInboxExpand)!=null&&f.call(e)){i.preventDefault(),i.stopImmediatePropagation();break}o>=0&&(i.preventDefault(),i.stopImmediatePropagation(),s.forEach(h=>h.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function eL(e){const t="#kanban-board .kanban-card";return function(i){var a;if(e.getCurrentView()!=="board"||(a=e.isDetailViewActive)!=null&&a.call(e)||Yn(i.target)||na(i)||e.isModalOpen()||e.isCommandPaletteOpen())return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex();switch(i.key){case"j":case"ArrowDown":i.preventDefault(),hn(o+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":i.preventDefault(),hn(o-1,e.setSelectedIndex,t);break;case"Enter":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.id;r&&e.viewIssue(r)}break;case"Escape":o>=0&&(i.preventDefault(),s.forEach(r=>r.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function tL(){const e=".sidebar-nav .nav-item";return function(n){const i=document.activeElement;if(!i||!i.classList.contains("nav-item"))return;const s=Array.from(document.querySelectorAll(e)),o=s.indexOf(i);if(o===-1)return;let a;switch(n.key){case"ArrowDown":a=s[Math.min(s.length-1,o+1)];break;case"ArrowUp":a=s[Math.max(0,o-1)];break;case"Home":a=s[0];break;case"End":a=s[s.length-1];break;default:return}a&&(n.preventDefault(),a.focus())}}function np(e){const{view:t,selector:n,open:i}=e;return function(o){var l,c,d,p;if(e.getCurrentView()!==t||(l=e.isDetailViewActive)!=null&&l.call(e)||Yn(o.target)||na(o)||e.isModalOpen()||e.isCommandPaletteOpen()||(c=e.isInlineDropdownOpen)!=null&&c.call(e))return;const a=document.querySelectorAll(n);if(a.length===0)return;const r=e.getSelectedIndex();switch(o.key){case"j":case"ArrowDown":o.preventDefault(),hn(r+1,e.setSelectedIndex,n);break;case"k":case"ArrowUp":o.preventDefault(),hn(r-1,e.setSelectedIndex,n);break;case"Enter":if((p=(d=o.target).closest)!=null&&p.call(d,'button, a[href], [role="button"]'))break;r>=0&&a[r]&&(o.preventDefault(),i(a[r]));break;case"Escape":r>=0&&(o.preventDefault(),a.forEach(f=>f.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}const nL={document:{listLabel:"Document history",bodyField:"content",fetchList:e=>g.getDocumentRevisions(e),fetchOne:(e,t)=>g.getDocumentRevision(e,t)},issue:{listLabel:"Description history",bodyField:"description",fetchList:e=>g.getIssueDescriptionRevisions(e),fetchOne:(e,t)=>g.getIssueDescriptionRevision(e,t)}};let K=null,Hn=0;async function Ib(e,t){var o,a;const n=nL[e];if(!n){I("open revision history",new Error(`Unknown entity type: ${e}`));return}const i=++Hn;K=null;let s;try{s=await n.fetchList(t)}catch(r){I("load revision history",r);return}if(i===Hn){if(K={token:i,entityType:e,entityId:t,adapter:n,revisions:s,cache:new Map,mode:"view",viewVersion:((o=s[0])==null?void 0:o.version)??null,compareFromVersion:null,compareToVersion:null},K.viewVersion!=null)try{const r=await n.fetchOne(t,K.viewVersion);if(i!==Hn)return;K.cache.set(K.viewVersion,r)}catch(r){i===Hn&&I("load revision",r)}document.getElementById("modal-title").textContent=n.listLabel,(a=document.querySelector(".modal"))==null||a.classList.add("modal-wide"),vl(),z()}}function vl(){const e=document.getElementById("modal-content");if(!e||!K)return;if(K.revisions.length===0){e.innerHTML='<p class="text-muted">No revisions yet.</p>';return}const t=iL(),n=K.mode==="compare"?oL():sL();e.innerHTML=`
    <div class="revision-viewer">
      <aside class="revision-list">${t}</aside>
      <div class="revision-panel">${n}</div>
    </div>
  `}function iL(){const e=K.revisions.map(n=>{const i=K.mode==="view"?n.version===K.viewVersion:n.version===K.compareFromVersion||n.version===K.compareToVersion,s=K.mode==="compare"?n.version===K.compareFromVersion?' <span class="rev-tag">from</span>':n.version===K.compareToVersion?' <span class="rev-tag">to</span>':"":"";return`
      <button
        class="revision-list-item${i?" is-selected":""}"
        data-action="select-revision-version"
        data-version="${n.version}"
      >
        <div class="revision-version">v${n.version}${s}</div>
        <div class="revision-meta">
          <span class="revision-author">${u(n.author_name||"Unknown")} ${Ra(n.author)}</span>
          <span class="revision-time">${Be(n.created_at)}</span>
        </div>
      </button>
    `}).join("");return`
    <div class="revision-list-header">
      <button class="btn btn-secondary btn-tiny" data-action="toggle-revision-compare">
        ${K.mode==="compare"?"Exit compare":"Compare versions"}
      </button>
    </div>
    <div class="revision-list-items">${e}</div>
  `}function sL(){const e=K.viewVersion;if(e==null)return'<p class="text-muted">Pick a version.</p>';const t=K.cache.get(e);if(!t)return'<p class="text-muted">Loading…</p>';const n=t.title?`<h3 class="revision-snapshot-title">${u(t.title)}</h3>`:"",i=t[K.adapter.bodyField]||"",s=i?`<div class="markdown-body">${vt(i)}</div>`:'<p class="text-muted">(empty)</p>';return`
    <div class="revision-panel-header">
      <div>
        <strong>v${t.version}</strong>
        <span class="text-muted"> &middot; ${u(t.author_name||"Unknown")} &middot; ${Be(t.created_at)}</span>
      </div>
    </div>
    ${n}
    ${s}
  `}function oL(){const e=K.compareFromVersion,t=K.compareToVersion;if(e==null||t==null)return`
      <p class="text-muted">
        Pick two versions in the sidebar to compare.
        ${e!=null?`<br>From: v${e}`:""}
        ${t!=null?`<br>To: v${t}`:""}
      </p>
    `;const n=K.cache.get(e),i=K.cache.get(t);if(!n||!i)return'<p class="text-muted">Loading…</p>';const s=n[K.adapter.bodyField]||"",o=i[K.adapter.bodyField]||"",a=aL(s,o);let r="";return"title"in n&&n.title!==i.title&&(r=`
      <div class="revision-title-change">
        Title: <span class="diff-del">${u(n.title||"")}</span>
        &rarr; <span class="diff-add">${u(i.title||"")}</span>
      </div>
    `),`
    <div class="revision-panel-header">
      <div>
        Comparing <strong>v${e}</strong> &rarr; <strong>v${t}</strong>
      </div>
    </div>
    ${r}
    ${a}
  `}function aL(e,t){const n=e.split(`
`),i=t.split(`
`),s=rL(n,i);return s.every(a=>a.type==="equal")?'<p class="text-muted">No changes.</p>':`<div class="revision-diff">${s.map(a=>a.type==="equal"?a.lines.map(r=>`<div class="diff-line diff-context">${u(r)||"&nbsp;"}</div>`).join(""):a.type==="add"?a.lines.map(r=>`<div class="diff-line diff-add">+ ${u(r)||"&nbsp;"}</div>`).join(""):a.type==="del"?a.lines.map(r=>`<div class="diff-line diff-del">- ${u(r)||"&nbsp;"}</div>`).join(""):"").join("")}</div>`}function rL(e,t){const n=e.length,i=t.length,s=Array(n+1).fill(null).map(()=>new Int32Array(i+1));for(let l=n-1;l>=0;l--)for(let c=i-1;c>=0;c--)e[l]===t[c]?s[l][c]=s[l+1][c+1]+1:s[l][c]=Math.max(s[l+1][c],s[l][c+1]);const o=[];let a=0,r=0;for(;a<n&&r<i;)e[a]===t[r]?(ia(o,"equal",e[a]),a++,r++):s[a+1][r]>=s[a][r+1]?(ia(o,"del",e[a]),a++):(ia(o,"add",t[r]),r++);for(;a<n;)ia(o,"del",e[a++]);for(;r<i;)ia(o,"add",t[r++]);return o}function ia(e,t,n){const i=e[e.length-1];i&&i.type===t?i.lines.push(n):e.push({type:t,lines:[n]})}async function lL(e){if(!K)return;const t=K.token,n=K;if(!n.cache.has(e))try{const i=await n.adapter.fetchOne(n.entityId,e);if(K!==n||Hn!==t)return;n.cache.set(e,i)}catch(i){K===n&&Hn===t&&I("load revision",i);return}n.mode==="view"?n.viewVersion=e:n.compareFromVersion==null?n.compareFromVersion=e:n.compareToVersion==null&&e!==n.compareFromVersion?e<n.compareFromVersion?(n.compareToVersion=n.compareFromVersion,n.compareFromVersion=e):n.compareToVersion=e:e<n.compareFromVersion?(n.compareToVersion=n.compareFromVersion,n.compareFromVersion=e):e!==n.compareFromVersion&&(n.compareToVersion=e),vl()}function cL(){if(!K)return;const e=K.token,t=K;if(t.mode==="view"){t.mode="compare";const n=t.viewVersion,i=t.revisions.findIndex(a=>a.version===n);if(i>=0&&i+1<t.revisions.length){const a=t.revisions[i+1].version;t.compareFromVersion=a,t.compareToVersion=n}else t.compareFromVersion=n,t.compareToVersion=null;let s=null;const o=[t.compareFromVersion,t.compareToVersion].filter(a=>a!=null&&!t.cache.has(a));Promise.all(o.map(a=>t.adapter.fetchOne(t.entityId,a).then(r=>{K===t&&Hn===e&&t.cache.set(a,r)}).catch(r=>{s||(s=r)}))).then(()=>{K!==t||Hn!==e||(s&&I("load revisions to compare",s),vl())})}else t.mode="view",t.compareFromVersion=null,t.compareToVersion=null;vl()}ae({"show-document-revisions":(e,t)=>{Ib("document",t.documentId)},"show-issue-description-revisions":(e,t)=>{Ib("issue",t.issueId)},"select-revision-version":(e,t)=>{lL(Number(t.version))},"toggle-revision-compare":()=>{cL()},"close-revision-viewer":()=>{K=null,F()}});function bl(e){return dt().find(t=>t.id===(e==null?void 0:e.user_id))||null}function Sb(e){if(!e)return"Team-wide";const t=re().find(n=>n.id===e);return t?`Project ${t.key}`:"One project"}function Tb(e,t=J()){return!(e!=null&&e.is_agent)||!t||!bl(e)?!1:e.owner_id===t.id||ms()}function Lb(e){const t=bl(e);return t?!!t.can_register:(e==null?void 0:e.kind)==="service"}function dL(e,t){var n,i;return((n=dt().find(s=>s.id===e))==null?void 0:n.name)||((i=t.find(s=>s.user_id===e))==null?void 0:i.name)}function gn(e,t){return`<dt>${u(e)}</dt><dd>${t}</dd>`}function yl(e,t){return e?`<a href="/people/${m(e)}" data-action="view-person" data-user-id="${m(e)}">${u(t||"Unknown")}</a>`:u(t||"Unknown")}function uL(e,t=[]){if(!(e!=null&&e.is_agent))return"";const n=bl(e);if(!n)return`
        <section class="agent-profile-section">
            <div class="section-header"><h3>Access</h3></div>
            <dl class="agent-access">
                ${gn("Scope","A guest from another team, with a membership here")}
                ${gn("Owner",yl(e.owner_id,e.owner_name))}
            </dl>
        </section>`;const i=(n.kind||e.kind)==="session",s=Lb(e),o=[gn("Scope",u(Sb(n.agent_project_id??e.project_id))),gn("Owner",yl(e.owner_id||n.parent_user_id,e.owner_name||n.parent_user_name))];if(n.is_active===!1&&o.push(gn("Status","Deactivated: its keys no longer sign in")),i){const f=n.registered_by_id;o.push(gn("Registered by",f?yl(f,dL(f,t)):"A registrar")),o.push(gn("Last used",n.last_used_at?u(Ae(n.last_used_at)):"Never"))}else o.push(gn("Registrar",s?"Yes: registers one identity per session and cannot write as itself":"No"));if(s){const f=dt().filter(h=>h.registered_by_id===e.user_id&&h.is_active!==!1);o.push(gn("Sessions registered",f.length?f.map(h=>yl(h.id,h.name)).join(", "):"None active"))}const a=Tb(e),r=m(e.user_id),l=m(e.name||"Agent"),c=n.is_active!==!1,d=a?`
        <section class="agent-profile-section">
            <div class="section-header"><h3>Owner actions</h3></div>
            <div class="agent-profile-actions">
                ${c&&!i?`<button class="btn btn-secondary" data-action="toggle-agent-registrar" data-agent-id="${r}" data-agent-name="${l}" data-can-register="${s?"true":"false"}">${s?"Stop being a registrar":"Make registrar"}</button>`:""}
                <button class="btn btn-danger-outline" data-action="delete-agent" data-agent-id="${r}" data-agent-name="${l}">Delete agent</button>
            </div>
        </section>`:"",p=a?`
        <section class="agent-profile-section">
            <div class="section-header agent-profile-section-head">
                <h3>Credentials</h3>
                ${c?`<button class="btn btn-secondary btn-small" data-action="generate-agent-key" data-agent-id="${r}" data-agent-name="${l}">Generate key</button>`:""}
            </div>
            <div id="agent-credentials" class="agent-credentials" data-agent-id="${r}" aria-busy="true"><div class="skeleton skeleton-title"></div></div>
        </section>`:"";return`
        <section class="agent-profile-section">
            <div class="section-header"><h3>Access</h3></div>
            <dl class="agent-access">${o.join("")}</dl>
        </section>
        ${p}
        ${d}
    `}let Ab=0;async function wl(e){var r;if(((r=document.getElementById("agent-credentials"))==null?void 0:r.dataset.agentId)!==e)return;const t=++Ab;let n,i;try{[n,i]=await Promise.all([g.getAgentKeys(e),g.getConnections().catch(()=>[])])}catch(l){n=null,console.error("Failed to load agent credentials:",l)}if(t!==Ab)return;const s=document.getElementById("agent-credentials");if(!s||s.dataset.agentId!==e)return;if(s.removeAttribute("aria-busy"),n===null){s.innerHTML='<p class="person-bio-empty">Couldn’t load its keys.</p>';return}const o=(i||[]).filter(l=>{var c;return l.acts_as!=="person"&&((c=l.agent)==null?void 0:c.id)===e}),a=n.filter(l=>l.is_active);if(!a.length&&!o.length){s.innerHTML='<p class="person-bio-empty">No active keys or connected apps.</p>';return}s.innerHTML=[...a.map(l=>`
            <div class="list-row-2line">
                <div class="list-row-main">
                    <div class="list-row-title">API key <code>${u(l.key_prefix||"")}…</code>${l.name?` · ${u(l.name)}`:""}</div>
                    <div class="list-row-sub">Created ${u(Ae(l.created_at))}${l.owner_name?` by ${u(l.owner_name)}`:""} · ${l.last_used_at?`last used ${u(Ae(l.last_used_at))}`:"never used"}</div>
                </div>
                <div class="list-row-right">
                    <button class="btn btn-danger-outline btn-small" data-action="revoke-agent-key" data-key-id="${m(l.id)}" data-agent-id="${m(e)}">Revoke</button>
                </div>
            </div>`),...o.map(l=>{var d;const c=((d=l.client)==null?void 0:d.name)||"An app";return`
            <div class="list-row-2line">
                <div class="list-row-main">
                    <div class="list-row-title">Connected app: ${u(c)}</div>
                    <div class="list-row-sub">Acts as this agent · connected ${u(Ae(l.created_at))}${l.last_used_at?` · last used ${u(Ae(l.last_used_at))}`:""}</div>
                </div>
                <div class="list-row-right">
                    <button class="btn btn-danger-outline btn-small" data-action="revoke-agent-connection" data-connection-id="${m(l.id)}" data-connection-name="${m(c)}" data-agent-id="${m(e)}">Disconnect</button>
                </div>
            </div>`})].join("")}async function pL(e,t){if(confirm("Revoke this key? Anything signing in with it stops working at once."))try{await g.revokeApiKey(e),wl(t)}catch(n){I("revoke the key",n)}}const $l={bio:4e3,pronouns:40,tagline:120,name:255};let je=[],sa=null,Cb=new Map,ip=!1,kl=0,oa=null,_s=null,aa=null,_l=!1,sp=0,op={teamId:null,role:null};async function Bb(e,t){const n=await g.getTeamRoster(e,{includeIdle:t}),i=J(),s=Array.isArray(n)?n.find(o=>o.user_id===(i==null?void 0:i.id)):null;return op={teamId:e,role:(s==null?void 0:s.role)??null},n}function mL(e,t){!t||sa!==e||(je=je.map(n=>n.user_id===t.user_id?t:n))}function fL(){return Array(4).fill(0).map(()=>`
        <div class="list-row-2line person-row-skeleton">
            <div class="skeleton skeleton-title"></div>
        </div>
    `).join("")}async function hL(e){try{const t=await g.getTeamIssues(e,{status:["in_progress"],sort_by:"updated",order:"desc",limit:200}),n=new Map;for(const i of t||[])i.assignee_id&&(n.has(i.assignee_id)||n.set(i.assignee_id,[]),n.get(i.assignee_id).push(i));return n}catch(t){return console.error("Failed to load what the team is working on:",t),new Map}}async function El(){const e=A();if(!e)return;const t=++kl,n=ip,i=document.getElementById("people-list");i&&(i.innerHTML=fL(),i.setAttribute("aria-busy","true"));const s=document.getElementById("people-show-idle");s&&(s.checked=ip),fv().then(()=>{t===kl&&(ms()?nl():hv(),sa===e.id&&Es())});try{const[o,a]=await Promise.all([Bb(e.id,n),hL(e.id)]);if(t!==kl)return;je=o,sa=e.id,Cb=a,Es()}catch(o){if(t!==kl)return;i==null||i.removeAttribute("aria-busy"),i&&(i.innerHTML=Y({icon:W.team,heading:"Couldn't load the roster",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-people"},variant:"error"})),I("load the roster",o)}}function xl(e){if(!e.is_agent){const i=e.role||"member";return i.charAt(0).toUpperCase()+i.slice(1)}const n=[e.kind==="session"?"Session":e.kind==="service"?"Registrar":"Agent"];return e.owner_name&&n.push(`of ${e.owner_name}`),e.idle&&n.push("· idle"),n.join(" ")}function gL(e){const t=Cb.get(e.user_id)||[];if(t.length){const[n]=t,i=t.length>1?` and ${t.length-1} more`:"";return`<span class="status-dot status-dot-in_progress" aria-hidden="true"></span>Working on ${u(n.identifier)} ${u(n.title)}${i}`}return e.is_agent?`${e.owner_name?`Agent of ${u(e.owner_name)}`:"Agent"}${e.idle?" · idle":""}`:e.tagline?u(e.tagline):u(xl(e))}function vL(e){const t=m(e.user_id),n=e.mention_handle?` <span class="person-row-handle">@${u(e.mention_handle)}</span>`:"",i=[];return e.is_agent?(i.push(`<span class="badge badge-neutral">${u(Sb(e.project_id))}</span>`),Lb(e)?i.push('<span class="badge badge-accent">Registrar</span>'):e.kind==="session"&&i.push('<span class="badge badge-neutral">Session</span>')):e.role&&e.role!=="member"&&i.push(`<span class="badge badge-neutral">${u(xl(e))}</span>`),`
        <a class="list-row-2line person-row${e.idle?" person-row-idle":""}"
           href="/people/${t}" data-action="view-person" data-user-id="${t}">
            <span class="person-row-avatar" aria-hidden="true">${ht(e,`avatar person-avatar${e.is_agent?" person-avatar-agent":""}`)}</span>
            <span class="list-row-main">
                <span class="list-row-title">${u(e.name)}${n}</span>
                <span class="list-row-sub">${gL(e)}</span>
            </span>
            <span class="list-row-right">${i.join("")}</span>
        </a>
    `}function Db(e,t,n,i=""){return`
        <div class="section-header people-section-header">
            <h3>${e} <span class="section-count">${t.length}</span></h3>${i}
        </div>
        <div class="people-rows">${t.map(vL).join("")||`<p class="people-empty">${n}</p>`}</div>
    `}function Es(){const e=document.getElementById("people-list");if(!e)return;e.removeAttribute("aria-busy");const t=je.filter(o=>!o.is_agent),n=je.filter(o=>o.is_agent),i=J(),s=i?`<button class="btn btn-secondary btn-small" data-action="edit-profile" data-user-id="${m(i.id)}">Edit your profile</button>`:"";e.innerHTML=Db("Humans",t,"No one yet.",s)+Db("Agents",n,"No agents yet.")+bL()}function bL(){var s;if(!ms())return"";const e=new Set(je.map(o=>o.user_id)),t=new Set(dt().map(o=>o.id)),n=(s=J())==null?void 0:s.id,i=kt().filter(o=>!e.has(o.user_id)&&!t.has(o.user_id));return i.length?`
        <div class="section-header people-section-header">
            <h3>Not on the roster <span class="section-count">${i.length}</span></h3>
        </div>
        <div class="people-rows">${i.map(o=>`
            <div class="list-row-2line">
                <div class="list-row-main">
                    <div class="list-row-title">${u(o.user_name||"Unknown")}</div>
                    <div class="list-row-sub">${u(o.user_email||"")}${o.user_email?" · ":""}deactivated account, ${u(o.role||"member")}</div>
                </div>
                ${o.user_id!==n&&o.role!=="owner"?`<div class="list-row-right"><button class="btn btn-danger-outline btn-small" data-action="remove-member" data-user-id="${m(o.user_id)}">Remove from team</button></div>`:""}
            </div>`).join("")}
        </div>
    `:""}function yL(e){return{user_id:e.id,name:e.name,avatar_url:e.avatar_url,pronouns:e.pronouns,tagline:e.tagline,bio:e.bio,mention_handle:null,is_agent:!0,role:null,kind:e.kind,owner_id:e.parent_user_id,owner_name:e.parent_user_name,project_id:e.agent_project_id,idle:!!e.idle,joined_at:e.created_at}}function wL(e){var i,s,o;const t=(i=A())==null?void 0:i.id;if(!t||!e)return!1;let n=null;return e.id===((s=J())==null?void 0:s.id)&&op.teamId===t?n=op.role:sa===t&&(n=((o=je.find(a=>a.user_id===e.id))==null?void 0:o.role)??null),n==="admin"||n==="owner"}function Mb(e,t=J()){return!e||!t?!1:e.user_id===t.id?!0:!!e.is_agent&&(e.owner_id===t.id||wL(t))}async function Rb(e,t,{fresh:n=!1}={}){if(!n&&sa===e){const o=je.find(a=>a.user_id===t);if(o)return o}const s=(await Bb(e,!0)).find(o=>o.user_id===t)||null;return mL(e,s),s}let jb=0,ra=null;async function Il(e,t=!0){var r;t&&Ot(),Pc();const n=++jb,i=A();if(!i)return;const s=window.location.pathname,o=()=>{var l;return n!==jb||((l=A())==null?void 0:l.id)!==i.id||window.location.pathname!==s};let a;try{a=await Rb(i.id,e)}catch(l){if(o())return;I("load this profile",l),t||history.replaceState({view:"people"},"","/people"),H("people",t);return}if(!o()){if(!a){const l=dt().find(c=>c.id===e);l&&(a=yL(l))}if(!a){_("Not on this team’s roster","error"),t||history.replaceState({view:"people"},"","/people"),H("people",t);return}t&&history.pushState({personId:e,view:"people"},"",`/people/${encodeURIComponent(e)}`),Kn("people"),so("people"),ap(a),window.scrollTo(0,0),(r=document.querySelector("#person-detail-view .person-profile-name"))==null||r.focus({preventScroll:!0})}}function $L(){let e=document.getElementById("person-detail-view");return e||(e=document.createElement("div"),e.id="person-detail-view",e.className="view",document.querySelector(".main-content").appendChild(e)),e}function ap(e,{withIssues:t=!0}={}){var l;document.querySelectorAll(".view").forEach(c=>c.classList.add("hidden"));const n=$L();n.classList.remove("hidden"),n.dataset.userId=e.user_id,ra=e;const i=m(e.user_id),s=Mb(e),o=e.user_id===((l=J())==null?void 0:l.id),a=e.bio?`<div class="person-bio markdown-body">${ei(e.bio)}</div>`:`<p class="person-bio-empty">${o?"You haven’t written a bio yet.":"No bio yet."}</p>`,r=e.joined_at?`<span>Joined ${u(new Date(e.joined_at).toLocaleDateString())}</span>`:"";n.innerHTML=`
        <div class="view-header">
            <a href="/people" class="person-back" data-action="back-to-roster">← Roster</a>
            <div class="view-actions">
                ${s?`<button class="btn btn-primary" data-action="edit-profile" data-user-id="${i}">${o?"Edit your profile":"Edit profile"}</button>`:""}
            </div>
        </div>
        <div class="person-profile">
            ${ht(e,"avatar person-avatar-large")}
            <div class="person-profile-body">
                <h2 class="person-profile-name" tabindex="-1">${u(e.name)}${e.pronouns?`<span class="person-pronouns">${u(e.pronouns)}</span>`:""}</h2>
                ${e.mention_handle?`<div class="person-handle">@${u(e.mention_handle)}</div>`:""}
                ${e.tagline?`<div class="person-tagline">${u(e.tagline)}</div>`:""}
                <div class="person-role">${u(xl(e))}${r?" · ":""}${r}</div>
            </div>
        </div>
        ${a}
        <div class="person-sections">
            <section class="person-work">
                <div class="section-header"><h3>Working on</h3></div>
                <div id="person-issues" class="person-issues"><div class="skeleton skeleton-title"></div></div>
            </section>
            ${e.is_agent?uL(e,je):""}
            ${!e.is_agent||!bl(e)?kL(e):""}
        </div>
    `,t&&xL(e.user_id),Tb(e)&&wl(e.user_id)}function kL(e){var i;if(!ms())return"";const t=kt().find(s=>s.user_id===e.user_id);if(!t)return"";const n=e.user_id!==((i=J())==null?void 0:i.id)&&t.role!=="owner";return`
        <section class="agent-profile-section">
            <div class="section-header"><h3>Membership</h3></div>
            <dl class="agent-access">
                <dt>Role</dt><dd>${u(xl(e))}</dd>
                ${t.user_email?`<dt>Email</dt><dd>${u(t.user_email)}</dd>`:""}
            </dl>
            ${n?`<div class="agent-profile-actions"><button class="btn btn-danger-outline" data-action="remove-member" data-user-id="${m(e.user_id)}">Remove from team</button></div>`:""}
        </section>
    `}function Sl(){const e=document.getElementById("people-view");return!!e&&!e.classList.contains("hidden")}function _L(e){const{agentId:t,deleted:n,created:i,credentials:s}=e.detail||{};if(s){wl(t);return}if(n){je=je.filter(o=>o.user_id!==t),la(t)?H("people"):Sl()&&Es();return}if(i){Sl()&&El();return}la(t)&&ra?ap(ra):Sl()&&Es()}function EL(e){const{userId:t}=e.detail||{};je=je.filter(n=>n.user_id!==t),la(t)?H("people"):Sl()&&Es()}typeof window<"u"&&(window.addEventListener("chaotic:agent-changed",_L),window.addEventListener("chaotic:member-removed",EL));const Pb=["in_progress","in_review","todo"];let qb=0;async function xL(e){const t=A();if(!t)return;const n=++qb;let i;try{i=await g.getTeamIssues(t.id,{assignee_id:e,status:Pb,sort_by:"status",order:"asc",limit:20})}catch(a){i=null,console.error("Failed to load their issues:",a)}if(n!==qb)return;const s=document.getElementById("person-issues");if(!s)return;if(i===null){s.innerHTML='<p class="person-bio-empty">Couldn’t load their issues.</p>';return}if(!i.length){s.innerHTML='<p class="person-bio-empty">Nothing open assigned.</p>';return}const o=a=>Pb.indexOf(a.status);s.innerHTML=[...i].sort((a,r)=>o(a)-o(r)).map(a=>`
        <a class="person-issue" href="/issue/${encodeURIComponent(a.identifier)}" data-action="person-open-issue" data-identifier="${m(a.identifier)}">
            <span class="person-issue-id">${u(a.identifier)}</span>
            <span class="person-issue-title">${u(a.title)}</span>
            <span class="person-issue-status">${u(String(a.status).replace("_"," "))}</span>
        </a>
    `).join("")}const rp=["name","avatar_url","pronouns","tagline","bio"];function IL(e){const t=(n,i)=>{const s=String(i??"").replace(/\r\n?/g,`
`);return n==="bio"&&s.startsWith(`
`)?s.slice(1):s};return Object.fromEntries(rp.map(n=>[n,t(n,e==null?void 0:e[n])]))}let lp=0;async function SL(e){var l;const t=J(),n=A();if(!t||!n)return;const i=++lp,s=window.location.pathname;let o;try{o=await Rb(n.id,e,{fresh:!0})}catch(c){i===lp&&I("load this profile",c);return}if(i!==lp||window.location.pathname!==s||((l=A())==null?void 0:l.id)!==n.id||(!o&&e===t.id&&(o={...t,user_id:t.id}),!o||!Mb(o,t)))return;oa=e,aa=o,_s=IL(o),sp++;const a=e===t.id,r=c=>m(c||"");document.getElementById("modal-title").textContent=a?"Edit your profile":`Edit ${o.name}`,document.getElementById("modal-content").innerHTML=`
        <form data-action="save-profile">
            <div class="form-group">
                <label for="profile-name">Name</label>
                <input type="text" id="profile-name" value="${r(o.name)}" maxlength="${$l.name}" required>
            </div>
            <div class="form-group">
                <label for="profile-avatar">Avatar</label>
                <input type="text" id="profile-avatar" value="${r(o.avatar_url)}" placeholder="An emoji, or an https image URL">
            </div>
            <div class="form-group">
                <label for="profile-photo">Photo</label>
                <div class="profile-photo-row">
                    <input type="file" id="profile-photo" accept="image/png,image/jpeg,image/webp,image/gif" data-action="pick-profile-photo"${ca?" disabled":""}>
                    <button type="button" class="btn btn-secondary btn-small${mc.test(o.avatar_url||"")?"":" hidden"}" id="profile-photo-remove" data-action="remove-profile-photo"${ca?" disabled":""}>Remove photo</button>
                </div>
                <p class="form-help">Uploads at once, cropped square and resized to ${Hb}px.</p>
            </div>
            <div class="form-group">
                <label for="profile-pronouns">Pronouns</label>
                <input type="text" id="profile-pronouns" value="${r(o.pronouns)}" maxlength="${$l.pronouns}" placeholder="e.g. they/them">
            </div>
            <div class="form-group">
                <label for="profile-tagline">Tagline</label>
                <input type="text" id="profile-tagline" value="${r(o.tagline)}" maxlength="${$l.tagline}" placeholder="One line under your name">
            </div>
            <div class="form-group">
                <label for="profile-bio">Bio</label>
                <textarea id="profile-bio" rows="8" maxlength="${$l.bio}" placeholder="Markdown: who you are, what you work on, how to work with you">${u(o.bio||"")}</textarea>
                <p class="form-help">Leave a field blank to clear it.</p>
            </div>
            <button type="submit" class="btn btn-primary"${_l?" disabled":""}>Save</button>
        </form>
    `,z()}function TL(e,t=null){const n=o=>{var a;return((a=e.querySelector(`#${o}`))==null?void 0:a.value)??""},i={name:n("profile-name"),avatar_url:n("profile-avatar").trim(),pronouns:n("profile-pronouns"),tagline:n("profile-tagline"),bio:n("profile-bio")},s={};for(const o of rp){const a=t?String(t[o]??""):null;(o==="avatar_url"?i[o]===(a==null?void 0:a.trim()):i[o]===a)||(s[o]=o==="avatar_url"?i[o]||null:i[o])}return s}function Nb(e){var i;const t=window.scrollY,n=document.getElementById("person-issues");ap(e,{withIssues:!1}),n&&((i=document.getElementById("person-issues"))==null||i.replaceWith(n)),window.scrollTo(0,t)}function la(e){const t=document.getElementById("person-detail-view");return!!t&&!t.classList.contains("hidden")&&t.dataset.userId===e}function Ob(){oa=null,_s=null,aa=null,F()}async function LL(e){e.preventDefault();const t=oa;if(!t||_l)return;const n=e.target.closest("form")||e.target,i=TL(n,_s);if(!Object.keys(i).length){Ob();return}const s=J(),o=t===(s==null?void 0:s.id),a=aa,r=sp,l=n.querySelector('button[type="submit"]');_l=!0,l&&(l.disabled=!0);try{const c=o?await g.updateMe(i):await g.updateAgent(t,i),d=Object.fromEntries(rp.map(p=>[p,(c==null?void 0:c[p])??null]));je=je.map(p=>p.user_id===t?{...p,...d}:p),o&&(jt({...s,...d}),al()),r===sp&&Ob(),_("Profile saved","success"),la(t)?Nb({...a,...d}):Es()}catch(c){I("save the profile",c)}finally{_l=!1,l&&(l.disabled=!1);const c=document.querySelector('#modal-content form[data-action="save-profile"] button[type="submit"]');c&&(c.disabled=!1)}}const Hb=256;async function AL(e,t=Hb){var l;const n=await createImageBitmap(e),i=Math.min(n.width,n.height),s=document.createElement("canvas");s.width=t,s.height=t,s.getContext("2d").drawImage(n,(n.width-i)/2,(n.height-i)/2,i,i,0,0,t,t),(l=n.close)==null||l.call(n);const o=c=>new Promise(d=>s.toBlob(d,c,.9)),a=await o("image/webp");let r=a&&a.type==="image/webp"?a:null;if(!r){const c=s.getContext("2d");c.globalCompositeOperation="destination-over",c.fillStyle="#fff",c.fillRect(0,0,t,t),r=await o("image/jpeg")}if(!r)throw new Error("This browser could not convert the picture. Try a PNG or JPEG file.");return r}let ca=!1;function Fb(e){for(const t of["profile-photo","profile-photo-remove"]){const n=document.getElementById(t);n&&(n.disabled=e)}}function CL(e,t){var s;if(!e||!t||t.id&&t.id!==e)return;const n=t.avatar_url??null;je=je.map(o=>o.user_id===e?{...o,avatar_url:n}:o);const i=J();if(i&&i.id===e&&(jt({...i,avatar_url:n}),al()),oa===e&&_s){const o=document.getElementById("profile-avatar");o&&(o.value=n||""),_s={..._s,avatar_url:n||""},aa={...aa,avatar_url:n},(s=document.getElementById("profile-photo-remove"))==null||s.classList.toggle("hidden",!mc.test(n||""))}ra&&la(e)&&Nb({...ra,avatar_url:n})}function Ub(){const e=J(),t=oa||(e==null?void 0:e.id);return t?{userId:t,self:t===(e==null?void 0:e.id)}:null}async function Gb(e,t,n,i){if(!(ca||!e)){ca=!0,Fb(!0);try{CL(e.userId,await t()),_(n,"success")}catch(s){I(i,s)}finally{ca=!1,Fb(!1)}}}async function BL(e,t=AL){var s;const n=(s=e.files)==null?void 0:s[0];if(!n)return;const i=Ub();try{await Gb(i,async()=>{const o=await t(n);return i.self?g.uploadAvatar(o):g.uploadAgentAvatar(i.userId,o)},"Photo uploaded","upload the photo")}finally{e.value=""}}function DL(){const e=Ub();return Gb(e,()=>e.self?g.deleteAvatar():g.deleteAgentAvatar(e.userId),"Photo removed","remove the photo")}function cp(e){return e.metaKey||e.ctrlKey||e.shiftKey||e.button===1}ae({"view-person":(e,t)=>{e.type!=="click"||cp(e)||(e.preventDefault(),Il(t.userId))},"edit-profile":(e,t)=>{e.type==="click"&&(e.preventDefault(),SL(t.userId))},"view-my-profile":e=>{var n;if(e.type!=="click")return;e.preventDefault(),(n=document.getElementById("user-dropdown"))==null||n.classList.add("hidden");const t=J();t&&Il(t.id)},"pick-profile-photo":(e,t,n)=>{e.type==="change"&&BL(n)},"remove-profile-photo":e=>{e.type==="click"&&DL()},"save-profile":e=>{LL(e)},"retry-load-people":e=>{e.type==="click"&&El()},"person-open-issue":(e,t)=>{e.type!=="click"||cp(e)||(e.preventDefault(),Wa(t.identifier))},"revoke-agent-key":(e,t)=>{e.type==="click"&&pL(t.keyId,t.agentId)},"revoke-agent-connection":async(e,t)=>{e.type==="click"&&(await Kv(t.connectionId,t.connectionName),wl(t.agentId))},"back-to-roster":e=>{e.type!=="click"||cp(e)||(e.preventDefault(),H("people"))},"toggle-people-idle":(e,t,n)=>{e.type==="change"&&(ip=!!n.checked,El())}});const ML=[{key:"backlog",label:"Backlog"},{key:"todo",label:"Todo"},{key:"in_progress",label:"In Progress"},{key:"in_review",label:"In Review"},{key:"done",label:"Done"}];let Bt=[],Tl=null,Ll=null,dp=0;gt(e=>{e==="currentProject"&&C()==="board"&&da()});async function da({fromMemory:e=!1}={}){ja(-1);const t=++dp,n=Q();if(!n){const a=document.getElementById("kanban-board");a&&(a.innerHTML=re().length===0?Y({icon:W.projects,heading:"No projects yet",description:"Create a project first to add a board",cta:{label:"Create project",action:"showCreateProjectModal"}}):Y({icon:W.board,heading:"Select a project",description:"Board shows one project at a time. Pick one in the sidebar switcher, or press P."}));return}const i=document.getElementById("kanban-board"),s=Yc(),o=e?sr("board",s):void 0;o?(Bt=o,Tl=s,C()==="board"&&Pt(Bt),xs()):i&&(i.innerHTML=Array(4).fill(0).map(()=>`
            <div class="kanban-column" style="opacity: 0.5;">
                <div class="kanban-column-header">
                    <div class="skeleton skeleton-title" style="width: 80px;"></div>
                </div>
                <div class="skeleton" style="height: 60px; border-radius: 6px; margin-bottom: 8px;"></div>
                <div class="skeleton" style="height: 60px; border-radius: 6px;"></div>
            </div>
        `).join(""));try{const a=await g.getIssues({project_id:n});if(t!==dp)return;const r=o&&or(Bt,a);Bt=a,Tl=s,Pi("board",s,a),C()==="board"&&Pt(Bt),r||xs()}catch(a){if(t!==dp)return;i&&(i.innerHTML=Y({icon:W.issues,heading:"Failed to load board",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-board"},variant:"error"})),I("load board",a)}}const up=u$(()=>da(),200);function xs(){var n;const e=document.getElementById("kanban-board");if(!e)return;const t=(n=e.querySelector(".kanban-card.keyboard-selected"))==null?void 0:n.dataset.id;Tl&&Pi("board",Tl,Bt),e.innerHTML=ML.map(i=>{const s=Bt.filter(o=>o.status===i.key);return`
            <div class="kanban-column" data-action="board-column" data-status="${i.key}">
                <div class="kanban-column-header">
                    <div class="kanban-column-title">
                        <span class="status-dot status-dot-${i.key}"></span>
                        ${i.label}
                    </div>
                    <span class="kanban-column-count">${s.length}</span>
                </div>
                <div class="kanban-column-content">
                    ${s.length===0?`
                        <div class="kanban-column-empty">No issues</div>
                    `:s.map(RL).join("")}
                </div>
            </div>
        `}).join(""),jL(t)}function RL(e){const t=e.assignee_id?Ht(e.assignee_id):null,n=t?St(t):null,i=e.estimate!=null?_n(e.estimate,e.project_id):"",s=za(e.estimate,e.project_id),o=(e.labels||[]).slice(0,2);return`
        <div class="kanban-card" draggable="true" data-action="board-card" data-id="${m(e.id)}" data-identifier="${m(e.identifier)}">
            <div class="kanban-card-top">
                <span class="kanban-card-identifier">${u(e.identifier)}</span>
                ${n?`<span class="kanban-card-assignee" title="${m(n)}">${ht(t,"avatar-small")}</span>`:""}
            </div>
            <div class="kanban-card-title">${u(e.title)}</div>
            <div class="kanban-card-meta">
                <span class="kanban-card-priority" title="Priority: ${m(Oe(e.priority))}">${wt(e.priority)}</span>
                ${i?`<span class="estimate-badge${s?" out-of-scale":""}"${s?' title="Estimate outside current scale"':""}>${u(i)}</span>`:""}
                ${o.map(a=>`<span class="issue-label" title="${m(a.name)}" style="background: ${oe(a.color)}20; color: ${oe(a.color)}">${u(a.name)}</span>`).join("")}
            </div>
        </div>
    `}function jL(e){const t=Nm();if(t<0)return;const n=document.querySelectorAll("#kanban-board .kanban-card");if(n.length===0){ja(-1);return}let i=e?Array.prototype.findIndex.call(n,s=>s.dataset.id===e):-1;i<0&&(i=Math.min(t,n.length-1)),ja(i),n[i].classList.add("keyboard-selected")}function PL(e,t){e.dataTransfer.setData("text/plain",t.dataset.id),Ll=t.dataset.id,t.classList.add("dragging")}function qL(e,t){t.classList.remove("dragging"),Ll=null}function zb(e){const t=Bt.find(n=>n.id===Ll);return!!t&&t.status===e}function NL(e,t){e.preventDefault(),!zb(t.dataset.status)&&t.classList.add("drag-over")}function OL(e,t){t.classList.remove("drag-over")}function HL(e,t){e.preventDefault();const n=Bt.find(i=>i.id===t.dataset.id);n&&zb(n.status)||t.classList.add("drag-over")}function FL(e,t){t.classList.remove("drag-over")}async function UL(e,t){e.preventDefault(),t.classList.remove("drag-over");const n=e.dataTransfer.getData("text/plain"),i=t.dataset.status,s=Bt.find(a=>a.id===n);if(!s)return;const o=s.status;if(o!==i){s.status=i,xs();try{const a=await g.updateIssue(n,{status:i});_("Status updated","success"),_o(a)}catch(a){s.status=o,xs(),I("update status",a)}}}async function GL(e,t){e.preventDefault(),t.classList.remove("drag-over");const n=Ll||e.dataTransfer.getData("text/plain"),i=t.dataset.id;if(!n||!i||n===i)return;const s=t.closest(".kanban-column"),o=s==null?void 0:s.dataset.status;if(!o)return;const a=Bt.find(l=>l.id===n);if(!a)return;const r=a.status;if(r!==o){a.status=o,xs();try{const l=await g.updateIssue(n,{status:o});_("Status updated","success"),_o(l)}catch(l){a.status=r,xs(),I("update status",l)}}}ae({"board-card":(e,t,n)=>{e.type==="click"?e.metaKey||e.ctrlKey||e.shiftKey||e.button===1?window.open(`/issue/${encodeURIComponent(t.identifier)}`,"_blank"):(e.preventDefault(),ge(t.id)):e.type==="dragstart"?PL(e,n):e.type==="dragend"?qL(e,n):e.type==="dragover"?HL(e,n):e.type==="dragleave"?FL(e,n):e.type==="drop"&&GL(e,n)},"board-column":(e,t,n)=>{e.type==="dragover"?NL(e,n):e.type==="dragleave"?OL(e,n):e.type==="drop"&&UL(e,n)},"retry-load-board":()=>da()});const Is=1e3,zL=200,VL=300*1e3,KL=80,WL=new Set(["created","status_changed","assigned","unassigned","updated","closed","reopened"]),YL=new Set(["status","assignee_id","priority","sprint_id","estimate","parent_id",null,void 0,""]),QL=8;let D=null,Vb=!1,pp=0;function ZL(){pp++}function Kb(e,t){return`/${e}/${encodeURIComponent(t)}/chat`}function ua(e){let t=0;for(const n of String(e||""))t=t*31+n.charCodeAt(0)>>>0;return t%QL}function XL(){let e=document.getElementById("channel-view");return e||(e=document.createElement("div"),e.id="channel-view",e.className="view hidden",document.querySelector(".main-content").appendChild(e)),e}function pa(){const e=document.getElementById("channel-view");return!!(D&&e&&!e.classList.contains("hidden"))}async function Wb(e,t){const n=[];for(let i=0;;i+=Is){const s=e==="issue"?await g.getCommentsPage(t,{skip:i,limit:Is}):await g.getDocumentCommentsPage(t,{skip:i,limit:Is});if(n.push(...s||[]),!s||s.length<Is)return n}}async function mp(e,t){if(e!=="issue")return[];try{return(await g.getActivities(t,0,zL)||[]).filter(i=>i.activity_type!=="commented"&&WL.has(i.activity_type)&&YL.has(i.field_name)).reverse()}catch{return[]}}async function fp(e,t,{push:n=!0}={}){n&&Ot(),Pc();const i=++pp,s=()=>i!==pp;let o;try{if(e==="issue"){const l=await g.getIssueByIdentifier(t);o={id:l.id,key:l.identifier,title:l.title,projectId:l.project_id,status:l.status}}else{const l=await g.getDocument(t);o={id:l.id,key:null,title:l.title,projectId:l.project_id||null,status:null}}const[a,r]=await Promise.all([Wb(e,o.id),mp(e,o.id)]);o.comments=a,o.events=r}catch(a){return s()||(I(`open this ${e==="issue"?"ticket":"document"}'s chat`,a),n||(history.replaceState({view:"my-issues"},"","/my-issues"),H("my-issues",!1))),!1}return s()?!1:(D={kind:e,ref:t,...o,lastRead:JL(o.id)},n&&history.pushState({channel:{kind:e,ref:t}},"",Kb(e,t)),Vb||(Vb=!0,we("comment",dA),we("activity",uA),we("issue:updated",pA),we("connection:reconnected",()=>{pa()&&oy()}),we("issue:deleted",a=>Yb("issue",a==null?void 0:a.id)),we("document:deleted",a=>Yb("document",a==null?void 0:a.id))),aA(),window.scrollTo(0,0),mA(),!0)}function Yb(e,t){!pa()||D.kind!==e||D.id!==t||(_(`This ${e==="issue"?"ticket":"document"} was deleted`,"info"),D=null,H("my-issues"))}const Qb="chaotic.chat.lastRead.";function JL(e){try{return localStorage.getItem(Qb+e)}catch{return null}}function Al(){if(!D)return;const e=D.comments[D.comments.length-1];if(e)try{localStorage.setItem(Qb+D.id,e.id)}catch{}}function eA(){const e=new Map;for(const t of Hf(kt()||[],dt()||[]))e.set(t.id,t);return e}function Zb(e){var n,i;const t=new Map;for(const s of e){if(!s.author_id)continue;const o=t.get(s.author_id)||{id:s.author_id,name:s.author_name||"Deleted user",isAgent:!!((n=s.author)!=null&&n.is_agent),ownerName:((i=s.author)==null?void 0:i.owner_name)||null,lastAt:null,count:0};o.lastAt=s.created_at,o.count+=1,t.set(s.author_id,o)}for(const s of e)for(const o of s.recipients||[])t.has(o.id)||t.set(o.id,{id:o.id,name:o.name,isAgent:!1,lastAt:null,count:0});return[...t.values()].sort((s,o)=>(o.lastAt||"").localeCompare(s.lastAt||""))}function tA(e){var n;const t=String(e||"?").trim().split(/\s+/);return((((n=t[0])==null?void 0:n[0])||"?")+(t.length>1?t[t.length-1][0]:"")).toUpperCase()}function hp(e,t,{size:n=""}={}){return`<span class="chat-avatar${n?` chat-avatar-${n}`:""}" data-who="${ua(e)}" aria-hidden="true">${u(tA(t))}</span>`}function nA(e){return`<span class="chat-chip" data-who="${ua(e.id)}">${u(e.name)}</span>`}function ma(e,t){return e.toDateString()===t.toDateString()}function Xb(e){return e.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}function iA(e){const t=new Date,n=new Date(t);return n.setDate(t.getDate()-1),ma(e,t)?"Today":ma(e,n)?"Yesterday":e.toLocaleDateString([],{weekday:"long",month:"long",day:"numeric"})}const Jb=e=>e&&e.content!==void 0;function sA(e,t){if(!Jb(e)||e.author_id!==t.author_id||(t.recipients||[]).length)return!1;const n=new Date(t.created_at)-new Date(e.created_at);return n>=0&&n<VL&&ma(new Date(e.created_at),new Date(t.created_at))}function ey(e){return`<div class="chat-day" role="separator"><span>${u(iA(e))}</span></div>`}function gp(e,t,n,{withDivider:i=!0,fresh:s=!1}={}){var L;const o=new Date(e.created_at),a=!t||!ma(new Date(t.created_at),o),r=a&&i?ey(o):"",l=e.recipients||[],c=n&&l.some(q=>q.id===n.id),d=n&&e.author_id===n.id,p=!a&&sA(t,e),f=["chat-msg"];p&&f.push("chat-msg-cont"),c&&f.push("chat-msg-to-me"),d&&f.push("chat-msg-mine"),s&&f.push("chat-msg-arrived");const h=e.updated_at&&e.updated_at!==e.created_at&&new Date(e.updated_at)-o>1e3?' <span class="chat-edited">(edited)</span>':"",v=`<time class="chat-time" datetime="${m(e.created_at)}" title="${m(o.toLocaleString())}">${u(Xb(o))}</time>`,w=l.length?`<span class="chat-to"><span class="chat-to-arrow" aria-label="to">→</span>${l.map(nA).join("")}</span>`:"",y=(L=e.author)!=null&&L.is_agent?`<span class="chat-agent" title="${m(e.author.owner_name?`AI agent of ${e.author.owner_name}`:"AI agent")}">agent</span>`:"",k=p?`<div class="chat-gutter">${v}</div>`:`<div class="chat-gutter">${hp(e.author_id,e.author_name)}</div>`,$=p?"":`
                <div class="chat-msg-head">
                    <span class="chat-author" data-who="${ua(e.author_id)}">${u(e.author_name||"Deleted user")}</span>${y}
                    ${v}
                    ${w}
                </div>`,E=`
            <div class="chat-actions" role="toolbar" aria-label="Message actions">
                ${e.author_id&&!d?`<button type="button" data-action="channel-reply" data-user-id="${m(e.author_id)}" title="Reply to ${m(e.author_name||"")}">Reply</button>`:""}
                <button type="button" data-action="channel-copy-link" data-comment-id="${m(e.id)}" title="Copy a link to this message">Copy link</button>
            </div>`;return`${r}
        <div class="${f.join(" ")}" id="c-${m(e.id)}" data-comment-id="${m(e.id)}">
            ${k}
            <div class="chat-msg-main">${$}
                <div class="chat-body markdown-body comment-content">${ji(e.content).trim()}${h}</div>
            </div>${E}
        </div>`}function ty(e,t){const n=new Date(e.created_at);return`${!t||!ma(new Date(t.created_at),n)?ey(n):""}
        <div class="chat-event" data-event-id="${m(e.id)}">
            <span class="chat-event-dot" data-who="${ua(e.user_id)}" aria-hidden="true"></span>
            <span><span class="chat-event-who">${u(Ur(e))}</span> ${Gr(e)}</span>
            <time class="chat-time" datetime="${m(e.created_at)}" title="${m(n.toLocaleString())}">${u(Xb(n))}</time>
        </div>`}const fa=(e,t)=>e.created_at<t.created_at?-1:e.created_at>t.created_at?1:e.id<t.id?-1:e.id>t.id?1:0;function vp(){return[...D.comments,...D.events||[]].sort(fa)}function oA(){return'<div class="chat-new" role="separator" aria-label="New messages"><span>New</span></div>'}function ny(e){const t=vp();if(!D.comments.length)return`${t.map((o,a)=>ty(o,t[a-1])).join("")}
            <div class="chat-empty">
                <p class="chat-empty-title">Nothing said here yet.</p>
            </div>`;const n=D.lastRead?D.comments.findIndex(o=>o.id===D.lastRead):-1,i=n>=0?D.comments[n+1]:null,s=i&&!(e&&i.author_id===e.id);return t.map((o,a)=>(s&&o===i?oA():"")+(Jb(o)?gp(o,t[a-1],e):ty(o,t[a-1]))).join("")}function iy(){const e=Zb(D.comments),t=e.slice(0,5).map(o=>hp(o.id,o.name,{size:"sm"})).join(""),n=e.length>5?`<span class="chat-stack-more">+${e.length-5}</span>`:"",i=D.kind==="issue"?`data-action="channel-back" data-kind="issue" data-ref="${m(D.ref)}"`:`data-action="channel-back" data-kind="document" data-ref="${m(D.id)}"`,s=D.status?`<span class="chat-status">${p$(D.status)}<span>${u(Ne(D.status))}</span></span>`:"";return`
        <header class="channel-header">
            <button class="back-link" ${i} title="Back to the ${D.kind==="issue"?"ticket":"document"}" aria-label="Back">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
            </button>
            <div class="channel-heading">
                <h2 class="channel-title">${D.key?`<span class="channel-key">${u(D.key)}</span>`:""}${u(D.title)}</h2>
                <div class="channel-sub">${s}<span class="channel-count">${e.length===1?"1 participant":`${e.length} participants`}</span></div>
            </div>
            <div class="chat-stack" aria-hidden="true">${t}${n}</div>
            <span class="channel-live" title="New messages appear as they are posted">Live</span>
        </header>`}function sy(){const e=Zb(D.comments),t=e.map(n=>`
        <li>
            <button type="button" class="chat-person" data-action="channel-address" data-user-id="${m(n.id)}" title="Address ${m(n.name)}">
                ${hp(n.id,n.name,{size:"sm"})}
                <span class="chat-person-text">
                    <span class="chat-person-name" data-who="${ua(n.id)}">${u(n.name)}${n.isAgent?' <span class="chat-agent">agent</span>':""}</span>
                    <span class="chat-person-meta">${n.lastAt?`Spoke ${u(Be(n.lastAt))}`:"Addressed, has not spoken"}</span>
                </span>
            </button>
        </li>`).join("");return`
        <aside class="channel-rail" aria-label="Participants">
            <h3>In this conversation</h3>
            ${e.length?`<ul>${t}</ul>`:'<p class="chat-rail-empty">No one yet.</p>'}
        </aside>`}function aA(){const e=XL();document.querySelectorAll(".view").forEach(a=>a.classList.add("hidden")),e.classList.remove("hidden");const t=D.key?`Message ${D.key}`:"Message this document";e.innerHTML=`
        <div class="channel">
            ${iy()}
            <div class="channel-body">
                <div class="channel-main">
                    <div class="channel-log" id="channel-log" role="log" aria-live="polite">${ny(J())}</div>
                    <button type="button" class="channel-jump hidden" id="channel-jump" data-action="channel-jump">New messages below</button>
                    <form class="channel-composer" id="channel-composer-form">
                        <div class="channel-composer-box">
                            <textarea id="channel-composer" rows="1" aria-label="Message" placeholder="${m(t)}"></textarea>
                            <div id="channel-mention-suggestions" class="mention-suggestions hidden"></div>
                            <div class="channel-composer-bar">
                                <button type="button" class="channel-at" data-action="channel-at" title="Mention someone" aria-label="Mention someone">@</button>
                                <span class="channel-composer-spacer"></span>
                                <button type="submit" class="channel-send" id="channel-send" aria-label="Send">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z"/></svg>
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
                ${sy()}
            </div>
        </div>`;const n=e.querySelector("#channel-log"),i=location.hash.startsWith("#c-")?e.querySelector(location.hash):null,s=a=>a.offsetTop-n.offsetTop;if(i)n.scrollTop=s(i)-n.clientHeight/2,i.classList.add("chat-msg-linked");else{const a=e.querySelector(".chat-new");n.scrollTop=a?s(a)-16:n.scrollHeight}Bl(n)&&Al(),n.addEventListener("scroll",()=>{var a;Bl(n)&&((a=e.querySelector("#channel-jump"))==null||a.classList.add("hidden"),Al())}),ar("channel-composer","channel-mention-suggestions",{projectId:D.projectId});const o=e.querySelector("#channel-composer");o.addEventListener("keydown",a=>{a.key==="Enter"&&!a.shiftKey&&!a.isComposing&&!a.defaultPrevented&&(a.preventDefault(),ay())}),o.addEventListener("input",()=>yp(o)),e.querySelector("#channel-composer-form").addEventListener("submit",a=>{a.preventDefault(),ay()}),o.focus()}function Cl({stick:e}={}){const t=document.getElementById("channel-log");if(!t)return;const n=e??Bl(t),i=t.scrollTop;t.innerHTML=ny(J()),t.scrollTop=n?t.scrollHeight:Math.min(i,t.scrollHeight),bp()}function bp(){const e=document.getElementById("channel-view");if(!e||!D)return;const t=e.querySelector(".channel-header");t&&(t.outerHTML=iy());const n=e.querySelector(".channel-rail");n&&(n.outerHTML=sy())}function yp(e){e.style.height="auto",e.style.height=`${Math.min(e.scrollHeight,200)}px`}function Bl(e){return e.scrollHeight-e.scrollTop-e.clientHeight<KL}function wp(e){var c;if(!D)return 0;const t=new Set(D.comments.map(d=>d.id)),n=e.filter(d=>d&&!t.has(d.id)).sort(fa);if(!n.length)return 0;const i=document.getElementById("channel-log"),s=!i||Bl(i),o=J(),a=vp(),r=a[a.length-1],l=D.comments.length>0&&r&&fa(r,n[0])<0;if(D.comments=[...D.comments,...n].sort(fa),!i)return n.length;if(l){let d=r;for(const p of n)i.insertAdjacentHTML("beforeend",gp(p,d,o,{fresh:!0})),d=p;bp(),s&&(i.scrollTop=i.scrollHeight)}else Cl({stick:s});return s?Al():(c=document.getElementById("channel-jump"))==null||c.classList.remove("hidden"),n.length}function rA(e){const t=D.comments.findIndex(o=>o.id===e.id);if(t<0)return;D.comments[t]={...D.comments[t],...e};const n=document.getElementById(`c-${e.id}`);if(!n)return;const i=vp(),s=i.indexOf(D.comments[t]);n.outerHTML=gp(D.comments[t],i[s-1],J(),{withDivider:!1})}function lA(e){const t=D.comments.length;D.comments=D.comments.filter(n=>n.id!==e),D.comments.length!==t&&Cl()}function cA(e){return!D||!e?!1:D.kind==="issue"?e.issue_id===D.id&&!e.document_id:e.document_id===D.id}function dA(e,{type:t}={}){!pa()||!cA(e)||(t==="created"?wp([e]):t==="updated"?rA(e):t==="deleted"&&e.id&&lA(e.id))}async function uA(e){if(!pa()||D.kind!=="issue"||(e==null?void 0:e.issue_id)!==D.id)return;const t=D,n=await mp("issue",t.id);if(D!==t)return;const i=new Set(t.events.map(s=>s.id));n.some(s=>!i.has(s.id))&&(t.events=n,Cl())}function pA(e){!pa()||D.kind!=="issue"||(e==null?void 0:e.id)!==D.id||!e.status||e.status===D.status&&e.title===D.title||(D.status=e.status,e.title&&(D.title=e.title),bp())}async function mA(){const e=D,t=e.comments[e.comments.length-1];if(e.kind!=="issue"||!t)return oy();try{const n=[];let i=t.id;for(;;){const s=await g.getCommentsPage(e.id,{after:i,limit:Is});if(n.push(...s||[]),!s||s.length<Is)break;i=s[s.length-1].id}D===e&&wp(n)}catch{}}async function oy(){const e=D;let t,n;try{[t,n]=await Promise.all([Wb(e.kind,e.id),mp(e.kind,e.id)])}catch{return}D===e&&(e.comments=t.sort(fa),e.events=n,Cl())}let $p=!1;async function ay(){var s,o;const e=document.getElementById("channel-composer"),t=(e==null?void 0:e.value)??"",n=t.trim();if(!n||$p||!D)return;const i=D;$p=!0,(s=document.getElementById("channel-send"))==null||s.setAttribute("disabled","");try{const a=i.kind==="issue"?await g.createComment(i.id,n):await g.createDocumentComment(i.id,n);if(Si(a),e.value=e.value.startsWith(t)?e.value.slice(t.length).trimStart():e.value,yp(e),D===i){const r=document.getElementById("channel-log");r&&(r.scrollTop=r.scrollHeight),wp([a])}}catch(a){I("send the message",a)}finally{$p=!1,(o=document.getElementById("channel-send"))==null||o.removeAttribute("disabled"),e==null||e.focus()}}function ry(e){const t=document.getElementById("channel-composer");if(!t)return;const n=eA().get(e);if(!n){_("That person can no longer be mentioned here","info");return}const i=`@${n.handle}`;new RegExp(`(^|\\s)${i.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}(\\s|$)`).test(t.value)||(t.value=`${i} ${t.value.trimStart()}`),yp(t),t.focus(),t.setSelectionRange(t.value.length,t.value.length)}ae({"open-channel":(e,t)=>{e.preventDefault(),fp(t.kind,t.ref)},"channel-back":(e,t)=>{e.preventDefault(),t.kind==="issue"?(history.pushState({identifier:t.ref},"",`/issue/${encodeURIComponent(t.ref)}`),qo(t.ref)):xe(t.ref)},"channel-jump":()=>{var t;const e=document.getElementById("channel-log");e&&(e.scrollTop=e.scrollHeight),(t=document.getElementById("channel-jump"))==null||t.classList.add("hidden"),Al()},"channel-reply":(e,t)=>ry(t.userId),"channel-address":(e,t)=>ry(t.userId),"channel-at":()=>{const e=document.getElementById("channel-composer");if(!e)return;const t=e.selectionStart??e.value.length,n=e.value.slice(0,t),i=n&&!/\s$/.test(n)?" @":"@";e.value=n+i+e.value.slice(t),e.focus(),e.setSelectionRange(t+i.length,t+i.length),e.dispatchEvent(new Event("input",{bubbles:!0}))},"channel-copy-link":async(e,t)=>{if(!D)return;const n=`${location.origin}${Kb(D.kind,D.ref)}#c-${t.commentId}`;try{await navigator.clipboard.writeText(n),_("Link copied","success")}catch{_(n,"info")}}});const Fn=new Map,ly=6e4,kp=100;let He=null,Dl=null,Ml=null,ha=null,cy=!1;const dy={backlog:"var(--status-backlog)",todo:"var(--status-todo)",in_progress:"var(--status-in-progress)",in_review:"var(--status-in-review)",done:"var(--status-done)",canceled:"var(--status-canceled)"},uy={urgent:"var(--priority-urgent)",high:"var(--priority-high)",medium:"var(--priority-medium)",low:"var(--priority-low)",no_priority:"var(--priority-none)"},py={api:null};let _p={...py};function fA(e={}){_p={...py,...e},He||(He=document.createElement("div"),He.className="issue-tooltip",He.style.display="none",document.body.appendChild(He),He.addEventListener("mouseenter",()=>{clearTimeout(Dl)}),He.addEventListener("mouseleave",()=>{Ep()})),cy||(document.addEventListener("mouseover",hA),document.addEventListener("mouseout",gA),cy=!0)}function hA(e){const t=e.target.closest(".issue-link, .activity-issue-link");if(!t)return;const n=vA(t);if(n){if(n===ha&&He.style.display!=="none"){clearTimeout(Dl);return}clearTimeout(Ml),Ml=setTimeout(()=>{bA(t,n)},200)}}function gA(e){e.target.closest(".issue-link, .activity-issue-link")&&(clearTimeout(Ml),Dl=setTimeout(()=>{Ep()},150))}function vA(e){const n=(e.getAttribute("href")||"").match(/\/issue\/([A-Z]{2,10}-\d+)/);if(n)return n[1];const s=e.textContent.trim().match(/^([A-Z]{2,10}-\d+)$/);return s?s[1]:null}async function bA(e,t){ha=t;const n=e.getBoundingClientRect();He.style.left=`${n.left+window.scrollX}px`,He.style.top=`${n.bottom+window.scrollY+8}px`,He.innerHTML='<div class="issue-tooltip-loading">Loading...</div>',He.style.display="block";try{const i=await wA(t);if(ha!==t)return;$A(i)}catch{if(ha!==t)return;He.innerHTML='<div class="issue-tooltip-error">Could not load issue</div>'}}function Ep(){clearTimeout(Ml),clearTimeout(Dl),He&&(He.style.display="none"),ha=null}function yA(){const e=Date.now();for(const[t,n]of Fn.entries())e-n.timestamp>=ly&&Fn.delete(t)}async function wA(e){Fn.size>kp/2&&yA();const t=Fn.get(e);if(t&&Date.now()-t.timestamp<ly)return t.issue;if(!_p.api)throw new Error("API not initialized");const n=await _p.api.getIssueByIdentifier(e);if(Fn.size>=kp){const i=Array.from(Fn.entries());i.sort((o,a)=>o[1].timestamp-a[1].timestamp);const s=i.slice(0,kp/2);for(const[o]of s)Fn.delete(o)}return Fn.set(e,{issue:n,timestamp:Date.now()}),n}function $A(e){const t=dy[e.status]||dy.backlog,n=uy[e.priority]||uy.no_priority,i=(e.issue_type||"task").replace(/_/g," "),s=e.estimate!=null?`${e.estimate}pt`:"";He.innerHTML=`
        <div class="issue-tooltip-header">
            <span class="issue-tooltip-id">${u(e.identifier)}</span>
            <span class="issue-tooltip-type">${u(i)}</span>
            ${s?`<span class="issue-tooltip-estimate">${s}</span>`:""}
        </div>
        <div class="issue-tooltip-title">${u(e.title)}</div>
        <div class="issue-tooltip-meta">
            <span class="issue-tooltip-status" style="color: ${t}">${kA(e.status)}</span>
            <span class="issue-tooltip-priority" style="color: ${n}">${_A(e.priority)}</span>
        </div>
    `}function kA(e){return(e||"backlog").replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase())}function _A(e){return(e||"no_priority").replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase())}function my(){return!!document.querySelector(".description-inline-editor")}function xp(e){const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")}function Ip(){var e;return xp("issue-detail-view")?((e=pe())==null?void 0:e.id)??null:null}function bi(e){return!!e&&Ip()===e}function EA(){we("issue:created",AA),we("issue:updated",CA),we("issue:deleted",BA),we("comment",MA),we("relation",jA),we("attestation",PA),we("activity",NA),we("project",HA),we("sprint",FA),we("document",RA),we("inbox",qA),we("connection:reconnected",UA),we("connection:unauthorized",IA),we("connection:forbidden",SA),we("connection:superseded",xA)}function xA(){_("Live updates stopped: you signed in again in another tab. Reload this tab to continue.","warning")}function IA(){g.logout(),jt(null),Ti(null),Yo(),_("Your session has ended. Please sign in again.","warning")}function SA(){_("Live updates stopped: you no longer have access to this team.","error")}function fy(e,t){var n;return e&&e===((n=J())==null?void 0:n.id)?"You":t||"Someone"}function TA(e){var s;const t=fy(e.creator_id,e.creator_name),n=e.title?`${t} created ${e.identifier}: ${e.title}`:`${t} created ${e.identifier}`,i=[];return e.issue_type&&i.push(We(e.issue_type)),e.priority&&e.priority!=="no_priority"&&i.push(`${Oe(e.priority)} priority`),e.estimate!=null&&i.push(`${e.estimate} pt${e.estimate===1?"":"s"}`),e.assignee_id&&i.push(e.assignee_id===((s=J())==null?void 0:s.id)?"assigned to you":`assigned to ${e.assignee_name||"someone"}`),e.parent_identifier&&i.push(`under ${e.parent_identifier}`),i.length?[n,i.join(" · ")]:[n]}function LA(e,t){const n=t?`${e.identifier}: ${t}`:e.identifier;return e.deleted_by_id||e.deleted_by_name?[`${fy(e.deleted_by_id,e.deleted_by_name)} deleted ${n}`]:[`Issue ${n} was deleted`]}function hy(e,t,n){const i=_(t.join(`
`),n);if(i&&(t.length>1&&i.classList.add("toast-multiline"),e!=null&&e.id)){const s=i.querySelector(".toast-message");if(s){i.classList.add("toast-clickable"),s.title=`Open ${e.identifier}`,s.setAttribute("role","button"),s.tabIndex=0;const o=()=>{var a;(a=i.querySelector(".toast-close"))==null||a.click(),Promise.resolve(ge(e.id)).catch(r=>console.error("Failed to open issue:",r))};s.addEventListener("click",o),s.addEventListener("keydown",a=>{(a.key==="Enter"||a.key===" ")&&(a.preventDefault(),o())})}}}function AA(e){var s;Og(e),mo(C(),"board","sprints","epics");const t=te(),n=t.findIndex(o=>o.id===e.id),i=t.findIndex(o=>o._isOptimistic&&o.title===e.title);if(!(n>=0))if(i>=0){const o=[...t];o[i]=e,st(o),C()==="issues"&&yt()}else st([e,...t]),C()==="issues"&&yt(),hy(e,TA(e),"info");if(e.assignee_id===((s=J())==null?void 0:s.id)){const o=Qe(),a=o.findIndex(l=>l.id===e.id),r=o.findIndex(l=>l._isOptimistic&&l.title===e.title);if(a===-1&&r===-1)si([e,...o]),C()==="my-issues"&&oi();else if(r>=0){const l=[...o];l[r]=e,si(l),C()==="my-issues"&&oi()}}C()==="board"?up():C()==="sprints"?ga():C()==="epics"&&Nn(),bi(e.parent_id)&&yi(e.parent_id),Un(e.id,e.parent_id)}function CA(e){mo(C(),"board","sprints","epics"),Xa(e);const t=te();t.some(s=>s.id===e.id)&&st(t.map(s=>s.id===e.id?e:s));const n=Qe();n.some(s=>s.id===e.id)&&si(n.map(s=>s.id===e.id?e:s));const i=Ys();i.some(s=>s.id===e.id)&&Pt(i.map(s=>s.id===e.id?e:s)),C()==="issues"?yt():C()==="my-issues"?oi():C()==="board"?up():C()==="sprints"?ga():C()==="epics"&&Nn(),bi(e.id)&&(my()?nu(e):yi(e.id)),Un(e.id,e.parent_id)}function BA(e){var o,a,r;Og(e);const t=e.title??((o=te().find(l=>l.id===e.id))==null?void 0:o.title)??((a=Qe().find(l=>l.id===e.id))==null?void 0:a.title);mo(C(),"board","sprints","epics"),Vk(e.id),st(te().filter(l=>l.id!==e.id)),si(Qe().filter(l=>l.id!==e.id));const n=Ys();n.some(l=>l.id===e.id)&&Pt(n.filter(l=>l.id!==e.id)),C()==="issues"?yt():C()==="my-issues"?(oi(),Ui({showLoading:!1})):C()==="board"?up():C()==="sprints"?ga():C()==="epics"&&Nn();const i=((r=gi())==null?void 0:r.epicId)===e.id,s=bi(e.id)||i;hy(null,LA(e,t),s?"warning":"info"),i?H("epics"):s?H("my-issues"):Un(e.id,e.parent_id)}const Sp=250,gy=1e3,Ss=new Map;function yi(e){my()?nu():Tp(e,Sp)}function Tp(e,t){let n=Ss.get(e);if(n||(n={timer:null,inFlight:!1,again:!1},Ss.set(e,n)),n.inFlight){n.again=!0;return}n.timer||(n.timer=setTimeout(()=>DA(e),t))}async function DA(e){const t=Ss.get(e);if(!t)return;if(t.timer=null,!bi(e)){Ss.delete(e);return}t.inFlight=!0;let n;try{n=await ge(e,!1,{refresh:!0})}finally{t.inFlight=!1}Ss.get(e)===t&&(t.again?(t.again=!1,Tp(e,Sp)):n==="retry"?Tp(e,gy):Ss.delete(e))}function MA(e){C()==="my-issues"&&Ui({showLoading:!1}),bi(e.issue_id)&&yi(e.issue_id),e.document_id&&sd(e.document_id),Un(e.issue_id)}function RA(e,{type:t}={}){var n;mo(C(),"documents"),Jf(),t==="deleted"?eh(e.id,e.title):sd(e.id),e.id&&((n=gi())!=null&&n.documentIds.has(e.id))&&Ts(gi().epicId)}function jA(e){const t=Ip();t&&(e.source_issue_id===t||e.target_issue_id===t)&&yi(t),Un(e.source_issue_id,e.target_issue_id)}function PA(e){bi(e.issue_id)&&yi(e.issue_id),Un(e.issue_id)}function qA(e,t){var n;e.recipient_user_id===((n=J())==null?void 0:n.id)&&(Un(e.issue_id),rs(),VI(t==null?void 0:t.type,e),C()==="inbox"&&!YI(t==null?void 0:t.type,e)&&ui({background:!0}))}function NA(e){C()==="my-issues"&&Ui({showLoading:!1}),bi(e.issue_id)&&yi(e.issue_id),Un(e.issue_id)}const Pe={epicId:null,timer:null,inFlight:!1,again:!1};function Un(...e){const t=gi();t&&e.some(n=>n&&t.ids.has(n))&&Ts(t.epicId)}function Ts(e,t=Sp){if(Pe.epicId!==e&&(Pe.timer&&clearTimeout(Pe.timer),Object.assign(Pe,{epicId:e,timer:null,again:!1})),Pe.inFlight){Pe.again=!0;return}Pe.timer||(Pe.timer=setTimeout(()=>OA(e),t))}async function OA(e){Pe.timer=null,Pe.inFlight=!0;let t;try{t=await HT(e)}finally{Pe.inFlight=!1}if(Pe.epicId!==e){Pe.again&&(Pe.again=!1,Ts(Pe.epicId));return}Pe.again?(Pe.again=!1,Ts(e)):t==="retry"&&Ts(e,gy)}function HA(e,{type:t}){bt().then(()=>{C()==="projects"&&Qn()}).catch(n=>console.error("Failed to reload projects:",n)),t==="created"?_(`New project: ${e.name}`,"info"):t==="deleted"&&_(`Project ${e.name} deleted`,"info")}function ga(){const e=cE();e&&xp("sprint-detail-view")?Hi(e.id,!1).catch(t=>console.error("Failed to refresh sprint detail:",t)):xp("sprints-view")&&xn().catch(t=>console.error("Failed to reload sprints:",t))}function FA(e,{type:t}={}){if(mo(C(),"sprints"),ch(),C()==="sprints"?ga():C()==="my-issues"&&wo(),t==="created")_(`New sprint: ${e.name}`,"info");else if(t==="closed"){const n=/^sprint\b/i.test(e.name||"")?e.name:`Sprint ${e.name}`,i=e.budget!=null&&e.points_spent!=null?` at ${e.points_spent}/${e.budget} points`:"";_(e.limbo?`${n} is closing${i}: rituals pending`:`${n} closed${i}`,"info")}}function UA(){const e=C();Qc(),rs(),e==="issues"?zt().catch(s=>console.error("Failed to resync issues:",s)):e==="my-issues"?(Fi().catch(s=>console.error("Failed to resync my issues:",s)),wo().catch(s=>console.error("Failed to resync sprint status:",s)),Ui({showLoading:!1})):e==="board"?da():e==="sprints"?ga():e==="epics"?Nn().catch(s=>console.error("Failed to resync epics:",s)):e==="projects"?bt().then(()=>{C()==="projects"&&Qn()}).catch(s=>console.error("Failed to resync projects:",s)):e==="documents"?Jf():e==="inbox"&&ui({background:!0});const t=Ip();t&&yi(t);const n=gi();n&&Ts(n.epicId);const i=j_();i&&sd(i)}const GA='a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';function vy(e){return Array.from(e.querySelectorAll(GA)).filter(t=>!t.closest(".hidden, [hidden]"))}function by(){const e=document.body.classList.contains("sidebar-open"),t=document.getElementById("hamburger-btn");t&&t.setAttribute("aria-expanded",String(e));const n=document.querySelector(".sidebar");n&&(e?(n.setAttribute("role","dialog"),n.setAttribute("aria-modal","true")):(n.removeAttribute("role"),n.removeAttribute("aria-modal")));const i=document.querySelector(".main-content");i&&(e?i.setAttribute("inert",""):i.removeAttribute("inert"))}function zA(){const e=document.body.classList.contains("sidebar-open");if(document.body.classList.toggle("sidebar-open"),by(),e){const t=document.getElementById("hamburger-btn");t&&t.focus()}else{const t=document.querySelector(".sidebar");if(t){const[n]=vy(t);n&&n.focus()}}}function va(){const e=document.body.classList.contains("sidebar-open");if(document.body.classList.remove("sidebar-open"),by(),e){const t=document.getElementById("hamburger-btn");t&&t.focus()}}document.addEventListener("keydown",e=>{if(!document.body.classList.contains("sidebar-open")||e.key!=="Tab")return;const t=document.getElementById("modal-overlay");if(t&&!t.classList.contains("hidden"))return;const n=document.querySelector(".sidebar");if(!n)return;const i=vy(n);if(i.length===0)return;const s=i[0],o=i[i.length-1];if(!n.contains(document.activeElement)){e.preventDefault(),s.focus();return}e.shiftKey&&document.activeElement===s?(e.preventDefault(),o.focus()):!e.shiftKey&&document.activeElement===o&&(e.preventDefault(),s.focus())}),window.addEventListener("resize",()=>{window.innerWidth>768&&document.body.classList.contains("sidebar-open")&&va()});async function VA(e){if(e.key!=="Enter")return;const t=e.target,n=t.value.trim();if(!n)return;const i=Q();if(!i){_("Please select a project first","error");return}t.disabled=!0;const s=t.placeholder;t.placeholder="Creating...";const o="temp-"+Date.now(),a=re().find(c=>c.id===i),r={id:o,title:n,identifier:`${(a==null?void 0:a.key)||"NEW"}-?`,status:"backlog",priority:"no_priority",issue_type:"task",estimate:null,_isOptimistic:!0};st([r,...te()]),yt();const l=document.querySelector(`[data-id="${o}"]`);l&&l.classList.add("new");try{const c=await g.createIssue(i,{title:n,status:"backlog",priority:"no_priority"});t.value="";const d=te();d.some(p=>p.id===c.id)?st(d.filter(p=>p.id!==o)):d.some(p=>p.id===o)&&st(d.map(p=>p.id===o?c:p)),yt(),bt(),_("Issue created!","success")}catch(c){st(te().filter(d=>d.id!==o)),yt(),I("create issue",c)}finally{t.disabled=!1,t.placeholder=s,t.focus()}}yk({beforeScrollRestore:Dd,beforeNavigate:()=>{TI(),ZL(),ik(),Li(null),Hm(null),va(),Ep(),no()},detailRoute:e=>{if((e[0]==="issue"||e[0]==="document")&&e[1]&&e[2]==="chat")return fp(e[0],decodeURIComponent(e[1]),{push:!1})||!0;if(e[0]==="epic"&&e[1])return gb(e[1]),!0;if(e[0]==="issue"&&e[1])return qo(e[1])||!0;if(e[0]==="issues"&&e[1]){const t=e[1],n=window.location.search;return Promise.resolve(qo(t)).then(i=>{i&&history.replaceState({view:"issue",identifier:t},"",`/issue/${t}${n}`)}),!0}if(e[0]==="document"&&e[1])return iC(e[1]),!0;if(e[0]==="sprint"&&e[1])return pE(e[1]),!0;if(e[0]==="people"&&e[1])return Il(decodeURIComponent(e[1]),!1),!0;if(e[0]==="projects"&&e[1]&&e[2]==="settings"){const t=new URLSearchParams(window.location.search).get("tab")||void 0;return Va(decodeURIComponent(e[1]),{tab:t,replace:!0}),!0}return!1},detailPopstate:e=>e.channel?fp(e.channel.kind,e.channel.ref,{push:!1})||!0:e.epicId?(ta(e.epicId,!1),!0):e.issueId?ge(e.issueId,!1)||!0:e.identifier?qo(e.identifier)||!0:e.documentId?(xe(e.documentId,!1),!0):e.sprintId?(Hi(e.sprintId,!1),!0):e.personId?(Il(e.personId,!1),!0):e.settingsProjectId?(Va(e.settingsProjectId,{tab:e.tab,replace:!0}),!0):!1,restoreProject:({fromHistory:e=!1}={})=>{const t=cf();t!==Q()&&t&&re().some(n=>n.id===t)&&(e?W$(t):It(t))},issueNavigate:e=>qo(e,{scrollToTop:!0}),epicNavigate:e=>gb(e)}),bk({"my-issues":()=>{wo(),Fi(),Ui()},inbox:()=>{iS(),ui({focusFirst:!0})},issues:()=>{var r;Bx(),Px(),Ox();const e=new URLSearchParams(window.location.search),t=e.getAll("label"),n=e.getAll("exclude_label"),i=e.get("sprint"),s=t.length>0||n.length>0||!!i||!!((r=document.getElementById("sprint-filter"))!=null&&r.value)||ri().length>0||li().length>0;s||zt();const o=Ch().then(()=>{if(t.length>0){const l=document.getElementById("label-filter-dropdown");l&&(l.querySelectorAll('input[type="checkbox"]').forEach(d=>{d.checked=t.includes(d.value)}),kr())}if(n.length>0){const l=document.getElementById("exclude-label-filter-dropdown");l&&(l.querySelectorAll('input[type="checkbox"]').forEach(d=>{d.checked=n.includes(d.value)}),_r())}}),a=zh().then(()=>{if(i){const l=document.getElementById("sprint-filter");l&&(l.value=i)}});s?Promise.allSettled([o,a]).then(()=>zt()):(o.catch(l=>console.error("Failed to populate label filter:",l)),a.catch(l=>console.error("Failed to update sprint filter:",l)))},query:()=>{CT()},epics:()=>{Nn({fromMemory:!0})},board:()=>{da({fromMemory:!0})},projects:()=>{Qn(),bt().then(Qn)},sprints:()=>{xn({fromMemory:!0})},rituals:()=>{Df()},documents:()=>{ii(null,null,{fromMemory:!0})},people:El,settings:()=>{ju(),Vv(),Wv(),lo()}});function KA(){const e=document.getElementById("modal-overlay");e&&e.addEventListener("click",n=>{n.target.closest(".modal")||F()});const t=document.querySelector(".modal-close");t&&t.addEventListener("click",()=>F())}function WA(){const e=document.getElementById("project-settings-view");if(!e)return;e.querySelectorAll(".settings-tab[data-tab]").forEach(s=>{s.addEventListener("click",()=>rf(s.dataset.tab))});const t=e.querySelector("#project-settings-tab-general .btn-primary");t&&t.addEventListener("click",()=>sk());const n=e.querySelector("#project-settings-tab-rules .btn-primary");n&&n.addEventListener("click",()=>ok()),Object.entries({"project-settings-tab-sprint-rituals":"every_sprint","project-settings-tab-close-rituals":"ticket_close","project-settings-tab-claim-rituals":"ticket_claim"}).forEach(([s,o])=>{const a=e.querySelector(`#${s} .btn-primary`);a&&a.addEventListener("click",()=>rk(o))})}function YA(){const e=document.getElementById("doc-view-list");e&&e.addEventListener("click",()=>Qf("list"));const t=document.getElementById("doc-view-grid");t&&t.addEventListener("click",()=>Qf("grid"));const n=document.getElementById("doc-select-btn");n&&n.addEventListener("click",()=>Zf());const i=document.getElementById("doc-search");i&&i.addEventListener("input",()=>C_());const s=document.getElementById("doc-sort");s&&s.addEventListener("change",()=>cn())}function QA(){const e=document.getElementById("my-issues-status-filter");e&&e.addEventListener("change",()=>fh())}function ZA(){const e=document.getElementById("issue-search");e&&e.addEventListener("input",()=>Nx());const t=document.getElementById("filter-menu-btn");t&&t.addEventListener("click",()=>wx());const n=document.getElementById("display-menu-btn");n&&n.addEventListener("click",()=>$x()),document.querySelectorAll(".multi-select-btn").forEach(h=>{const v=h.parentElement;v!=null&&v.querySelector("#status-filter-dropdown")?h.addEventListener("click",()=>Ir("status-filter-dropdown")):v!=null&&v.querySelector("#priority-filter-dropdown")?h.addEventListener("click",()=>Ir("priority-filter-dropdown")):v!=null&&v.querySelector("#label-filter-dropdown")?h.addEventListener("click",()=>Ir("label-filter-dropdown")):v!=null&&v.querySelector("#exclude-label-filter-dropdown")&&h.addEventListener("click",()=>Ir("exclude-label-filter-dropdown"))});const i=document.getElementById("status-filter-dropdown");if(i){i.querySelectorAll('input[type="checkbox"]').forEach(v=>{v.addEventListener("change",()=>Sr())});const h=i.querySelector(".btn-small");h&&h.addEventListener("click",()=>Tr())}const s=document.getElementById("priority-filter-dropdown");if(s){s.querySelectorAll('input[type="checkbox"]').forEach(v=>{v.addEventListener("change",()=>Ld())});const h=s.querySelector(".btn-small");h&&h.addEventListener("click",()=>Ad())}const o=document.getElementById("label-filter-dropdown");if(o){const h=o.querySelector(".btn-small");h&&h.addEventListener("click",()=>Lr())}const a=document.getElementById("exclude-label-filter-dropdown");if(a){const h=a.querySelector(".btn-small");h&&h.addEventListener("click",()=>Ar())}const r=document.getElementById("issue-type-filter");r&&r.addEventListener("change",()=>ut());const l=document.getElementById("assignee-filter");l&&l.addEventListener("change",()=>ut());const c=document.getElementById("sprint-filter");c&&c.addEventListener("change",()=>ut());const d=document.getElementById("sort-by-select");d&&d.addEventListener("change",()=>zt());const p=document.getElementById("group-by-select");p&&p.addEventListener("change",()=>Zh());const f=document.querySelector(".quick-create-input");f&&f.addEventListener("keydown",h=>VA(h))}function yy(e){jc(e);for(const t of["mouseenter","focus","pointerdown","contextmenu"])e.addEventListener(t,()=>jc(e),{passive:!0})}function XA(){gt(a=>{a==="currentProject"&&kk()});const e=document.querySelector(".team-selector");e&&e.addEventListener("click",()=>mv());const t=document.querySelector(".sidebar-create-btn");t&&t.addEventListener("click",()=>ko()),document.querySelectorAll(".sidebar-nav .nav-item[data-view]").forEach(a=>{yy(a),a.addEventListener("click",r=>{r.metaKey||r.ctrlKey||r.shiftKey||r.altKey||r.button!==0||(r.preventDefault(),H(a.dataset.view),r.detail>0&&xb())})}),document.querySelectorAll(".issues-layout-toggle a[data-view]").forEach(a=>{yy(a),a.addEventListener("click",r=>{var c;if(r.metaKey||r.ctrlKey||r.shiftKey||r.altKey||r.button!==0)return;r.preventDefault();const l=a.dataset.view;C()!==l&&H(l),(c=document.querySelector(`#${l}-view .issues-layout-toggle a[data-view="${l}"]`))==null||c.focus()})});const n=document.querySelector(".user-menu");n&&n.addEventListener("click",()=>BS());const i=document.querySelector(".sidebar-backdrop");i&&i.addEventListener("click",()=>va());const s=document.getElementById("hamburger-btn");s&&s.addEventListener("click",()=>zA());const o=document.querySelector(".mobile-fab");o&&o.addEventListener("click",()=>ko())}function JA(e){va(),On()&&H(C()),C()==="query"?IT(e):e?It(e):Zm()}function wy(){return y$(document.getElementById(Ua),{returnFocus:!0})}ae({"navigate-to":(e,t)=>{H(t.view)},"switch-project":(e,t,n)=>{e.type==="change"&&JA(n.value)},showCreateIssueModal:()=>ko(),showCreateEpicModal:()=>NT(),"retry-load-epics":()=>Nn(),showCreateProjectModal:()=>tf(),showCreateDocumentModal:()=>nh(),showCreateTeamModal:()=>wv(),showEditTeamModal:()=>VS(),showInviteModal:()=>vv(),showCreateApiKeyModal:()=>V1(),showCreateAgentModal:()=>Mk(),resetOnboarding:()=>Sv(),logout:()=>Gv(),navigateToProjects:()=>H("projects")});async function eC(){if(!g.getToken()){await Nv();return}ff();const e=g.getMyTeams();e.catch(()=>{});const t=g.getMe(),n=await a$(Em(g.getToken()));if(n){t.then(i=>{jt(i),al()},async i=>{if((i==null?void 0:i.status)===401||(i==null?void 0:i.status)===403){g.logout(),await pc(),window.location.reload();return}console.error("Failed to confirm the session on boot:",i),_("Showing saved data — check your connection and reload","error")}),jt(n.user),await hi({teamsRequest:e,snapshot:n});return}try{const i=await t;jt(i),await hi({teamsRequest:e})}catch(i){if((i==null?void 0:i.status)===401||(i==null?void 0:i.status)===403){g.logout(),await Nv();return}console.error("Failed to load current user on boot:",i),Yo(),_("Failed to load your session — check your connection and retry","error")}}document.addEventListener("DOMContentLoaded",async()=>{var e;N$(),_0(),G1(),XA(),KA(),QA(),ZA(),WA(),YA(),tC(),w$(),(e=document.querySelector(`[data-picker-for="${Ua}"]`))==null||e.setAttribute("aria-keyshortcuts","P"),nC(),fA({api:g}),EA(),await eC()});function tC(){const e=document.getElementById("theme-toggle");if(!e)return;const t=Uw()==="light";document.body.classList.toggle("theme-light",t),e.checked=t,e.addEventListener("change",()=>{const n=e.checked;document.body.classList.toggle("theme-light",n),Gw(n?"light":"dark")})}function nC(){document.addEventListener("click",e=>{const t=e.target.closest("a.issue-link");if(!t||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;const i=(t.getAttribute("href")||"").match(/^(?:#)?\/issue\/([^/?#]+)$/);if(!i)return;let s;try{s=decodeURIComponent(i[1])}catch{return}e.preventDefault(),Wa(s)})}async function iC(e){try{await xe(e,!1)}catch{H("documents",!1)}}document.addEventListener("keydown",ZT({getCurrentView:C,getSelectedIndex:Pm,setSelectedIndex:Wn,viewIssue:ge,showEditIssueModal:Bg,showInlineDropdown:xd,isInlineDropdownOpen:ci,isModalOpen:Ye,isCommandPaletteOpen:qn,isDetailViewActive:On,beforeNavigate:Dd})),document.addEventListener("keydown",XT({getCurrentView:C,getSelectedIndex:L$,setSelectedIndex:qm,viewDocument:xe,showEditDocumentModal:ih,isModalOpen:Ye,isCommandPaletteOpen:qn,isDetailViewActive:On})),document.addEventListener("keydown",eL({getCurrentView:C,getSelectedIndex:Nm,setSelectedIndex:ja,viewIssue:ge,isModalOpen:Ye,isCommandPaletteOpen:qn,isDetailViewActive:On})),document.addEventListener("keydown",JT({getCurrentView:C,getSelectedIndex:A$,setSelectedIndex:Pa,toggleInboxExpand:xS,collapseInboxExpand:XI,archiveInboxEntry:ES,isInlineDropdownOpen:ci,isEscapeLayerAbove:()=>document.body.classList.contains("sidebar-open")||["team-dropdown","user-dropdown"].some(e=>{const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")}),isModalOpen:Ye,isCommandPaletteOpen:qn,isDetailViewActive:On})),document.addEventListener("keydown",tL()),document.addEventListener("keydown",np({view:"sprints",selector:"#sprints-list .sprint-card",open:e=>{e.dataset.sprintId&&Hi(e.dataset.sprintId)},getCurrentView:C,getSelectedIndex:C$,setSelectedIndex:Om,isModalOpen:Ye,isCommandPaletteOpen:qn,isDetailViewActive:On})),document.addEventListener("keydown",np({view:"epics",selector:"#epics-list .epic-row",open:e=>{e.dataset.identifier&&hf(e.dataset.identifier)},getCurrentView:C,getSelectedIndex:B$,setSelectedIndex:Zs,isModalOpen:Ye,isCommandPaletteOpen:qn,isDetailViewActive:On})),document.addEventListener("keydown",np({view:"my-issues",selector:"#my-issues-list .issue-row",open:e=>{var t;return(t=e.querySelector(".issue-title"))==null?void 0:t.click()},getCurrentView:C,getSelectedIndex:CE,setSelectedIndex:BE,isInlineDropdownOpen:ci,isModalOpen:Ye,isCommandPaletteOpen:qn,isDetailViewActive:On}));function $y(){var e;dT(C())||(H("issues",!0,{transition:!1}),(e=document.getElementById("issue-search"))==null||e.focus())}function sC(){const e=t=>{const n=document.getElementById(t);return!!n&&!n.classList.contains("hidden")};return e("team-dropdown")||e("user-dropdown")||e("filter-menu-dropdown")||e("display-menu-dropdown")||!!document.querySelector("#issue-detail-view details.related-add[open]")||S_()}document.addEventListener("keydown",YT({closeModal:F,closeSidebar:va,navigateTo:H,openProjectSwitcher:wy,showCreateIssueModal:ko,showKeyboardShortcutsHelp:Jv,isModalOpen:Ye,focusSearch:$y,isInlineDropdownOpen:ci,closeInlineDropdowns:S$,isModalDirty:x$,focusModalField:Mm,confirmDiscardModal:()=>window.confirm(_$()),closeDropdowns:()=>{document.getElementById("team-dropdown").classList.add("hidden"),document.getElementById("user-dropdown").classList.add("hidden"),Wi()},isDetailViewActive:()=>{var e;return!((e=document.getElementById("issue-detail-view"))!=null&&e.classList.contains("hidden"))},isMenuOpen:sC,leaveDetailView:()=>{var e;return(e=document.querySelector("#issue-detail-view .back-link"))==null?void 0:e.click()}})),iT(e=>Wa(e),e=>re().some(t=>typeof t.key=="string"&&t.key.toUpperCase()===e)),sT([{id:"nav-my-issues",title:"Home",subtitle:"View issues assigned to you",icon:"👤",shortcut:"M",action:()=>H("my-issues"),category:"Navigation"},{id:"nav-issues",title:"Issues",subtitle:"View all issues",icon:"📋",shortcut:"I",action:()=>H("issues"),category:"Navigation"},{id:"nav-board",title:"Board",subtitle:"Issues laid out by status",icon:"📊",shortcut:"B",action:()=>H("board"),category:"Navigation"},{id:"switch-project",title:"Switch project",subtitle:"Change the project every view shows",icon:"🔀",shortcut:"P",action:()=>wy(),category:"Navigation"},{id:"nav-projects",title:"Go to Projects",subtitle:"View all projects",icon:"📁",shortcut:"G P",action:()=>H("projects"),category:"Navigation"},{id:"nav-sprints",title:"Go to Sprints",subtitle:"View all sprints",icon:"🏃",shortcut:"G S",action:()=>H("sprints"),category:"Navigation"},{id:"nav-documents",title:"Go to Documents",subtitle:"View all documents",icon:"📄",shortcut:"G D",action:()=>H("documents"),category:"Navigation"},{id:"nav-epics",title:"Go to Epics",subtitle:"View all epics",icon:"🎯",shortcut:"G E",action:()=>H("epics"),category:"Navigation"},{id:"nav-rituals",title:"Go to Rituals",subtitle:"The rituals tabs in Project settings",icon:"🔮",shortcut:"G R",action:()=>H("rituals"),category:"Navigation"},{id:"nav-inbox",title:"Go to Inbox",subtitle:"Approvals, mentions and assignments awaiting you",icon:"📥",shortcut:"G W",action:()=>H("inbox"),category:"Navigation"},{id:"nav-team",title:"Go to People",subtitle:"Everyone on the team, people and agents",icon:"👥",shortcut:"G T",action:()=>H("people"),category:"Navigation"},{id:"nav-settings",title:"Go to Settings",subtitle:"Project and team settings",icon:"⚙️",shortcut:"G ,",action:()=>H("settings"),category:"Navigation"},{id:"create-issue",title:"Create Issue",subtitle:"Add a new issue",icon:"➕",shortcut:"C",action:()=>{H("issues"),setTimeout(ko,100)},category:"Create"},{id:"create-project",title:"Create Project",subtitle:"Start a new project",icon:"📁",action:()=>{H("projects"),setTimeout(tf,100)},category:"Create"},{id:"create-document",title:"Create Document",subtitle:"Write a new document",icon:"📝",action:()=>{H("documents"),setTimeout(nh,100)},category:"Create"},{id:"create-team",title:"Create Team",subtitle:"Start a new team",icon:"👥",action:()=>wv(),category:"Create"},{id:"search-issues",title:"Search Issues",subtitle:"Find issues by title or ID",icon:"🔍",shortcut:"/",action:$y,category:"Actions"},{id:"invite-member",title:"Invite Team Member",subtitle:"Send an invitation",icon:"✉️",action:()=>{H("people"),setTimeout(vv,100)},category:"Actions"},{id:"show-shortcuts",title:"Keyboard Shortcuts",subtitle:"View all shortcuts",icon:"⌨️",shortcut:"?",action:()=>Jv(),category:"Help"},{id:"show-me-around",title:"Show Me Around",subtitle:"Replay the onboarding tour",icon:"🎓",action:()=>Sv(),category:"Help"},{id:"logout",title:"Sign Out",subtitle:"Log out of your account",icon:"🚪",action:()=>Gv(),category:"Account"}]),document.addEventListener("keydown",QT({isModalOpen:Ye,getModalForm:()=>document.querySelector("#modal-content form"),getModalPrimaryBtn:()=>document.querySelector("#modal-content .btn-primary"),isCommandPaletteOpen:qn,openCommandPalette:oT,closeCommandPalette:cl})),window.marked=X,window.DOMPurify=Ba,console.log("Chaotic frontend loaded via Vite")})();
