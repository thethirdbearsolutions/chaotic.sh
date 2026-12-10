var lA=Object.defineProperty;var cA=(Jt,Oe,Un)=>Oe in Jt?lA(Jt,Oe,{enumerable:!0,configurable:!0,writable:!0,value:Un}):Jt[Oe]=Un;var de=(Jt,Oe,Un)=>cA(Jt,typeof Oe!="symbol"?Oe+"":Oe,Un);(function(){"use strict";var cp;function Jt(){return{async:!1,breaks:!1,extensions:null,gfm:!0,hooks:null,pedantic:!1,renderer:null,silent:!1,tokenizer:null,walkTokens:null}}var Oe=Jt();function Un(e){Oe=e}var Bs={exec:()=>null};function X(e,t=""){let n=typeof e=="string"?e:e.source;const i={replace:(s,o)=>{let a=typeof o=="string"?o:o.source;return a=a.replace(He.caret,"$1"),n=n.replace(s,a),i},getRegex:()=>new RegExp(n,t)};return i}var He={codeRemoveIndent:/^(?: {1,4}| {0,3}\t)/gm,outputLinkReplace:/\\([\[\]])/g,indentCodeCompensation:/^(\s+)(?:```)/,beginningSpace:/^\s+/,endingHash:/#$/,startingSpaceChar:/^ /,endingSpaceChar:/ $/,nonSpaceChar:/[^ ]/,newLineCharGlobal:/\n/g,tabCharGlobal:/\t/g,multipleSpaceGlobal:/\s+/g,blankLine:/^[ \t]*$/,doubleBlankLine:/\n[ \t]*\n[ \t]*$/,blockquoteStart:/^ {0,3}>/,blockquoteSetextReplace:/\n {0,3}((?:=+|-+) *)(?=\n|$)/g,blockquoteSetextReplace2:/^ {0,3}>[ \t]?/gm,listReplaceTabs:/^\t+/,listReplaceNesting:/^ {1,4}(?=( {4})*[^ ])/g,listIsTask:/^\[[ xX]\] /,listReplaceTask:/^\[[ xX]\] +/,anyLine:/\n.*\n/,hrefBrackets:/^<(.*)>$/,tableDelimiter:/[:|]/,tableAlignChars:/^\||\| *$/g,tableRowBlankLine:/\n[ \t]*$/,tableAlignRight:/^ *-+: *$/,tableAlignCenter:/^ *:-+: *$/,tableAlignLeft:/^ *:-+ *$/,startATag:/^<a /i,endATag:/^<\/a>/i,startPreScriptTag:/^<(pre|code|kbd|script)(\s|>)/i,endPreScriptTag:/^<\/(pre|code|kbd|script)(\s|>)/i,startAngleBracket:/^</,endAngleBracket:/>$/,pedanticHrefTitle:/^([^'"]*[^\s])\s+(['"])(.*)\2/,unicodeAlphaNumeric:/[\p{L}\p{N}]/u,escapeTest:/[&<>"']/,escapeReplace:/[&<>"']/g,escapeTestNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/,escapeReplaceNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,unescapeTest:/&(#(?:\d+)|(?:#x[0-9A-Fa-f]+)|(?:\w+));?/ig,caret:/(^|[^\[])\^/g,percentDecode:/%25/g,findPipe:/\|/g,splitPipe:/ \|/,slashPipe:/\\\|/g,carriageReturn:/\r\n|\r/g,spaceLine:/^ +$/gm,notSpaceStart:/^\S*/,endingNewline:/\n$/,listItemRegex:e=>new RegExp(`^( {0,3}${e})((?:[	 ][^\\n]*)?(?:\\n|$))`),nextBulletRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`),hrRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}((?:- *){3,}|(?:_ *){3,}|(?:\\* *){3,})(?:\\n+|$)`),fencesBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}(?:\`\`\`|~~~)`),headingBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}#`),htmlBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}<(?:[a-z].*>|!--)`,"i")},iy=/^(?:[ \t]*(?:\n|$))+/,sy=/^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/,oy=/^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}\1[~`]* *(?=\n|$)|$)/,Ds=/^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/,ay=/^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/,Al=/(?:[*+-]|\d{1,9}[.)])/,kp=/^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?!\s*?\n|bull |blockCode|fences|blockquote|heading|html|table))+?)\n {0,3}(=+|-+) *(?:\n+|$)/,_p=X(kp).replace(/bull/g,Al).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}/).replace(/html/g,/ {0,3}<[^\n>]+>\n/).replace(/\|table/g,"").getRegex(),ry=X(kp).replace(/bull/g,Al).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}/).replace(/html/g,/ {0,3}<[^\n>]+>\n/).replace(/table/g,/ {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).getRegex(),Cl=/^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table| +\n)[^\n]+)*)/,ly=/^[^\n]+/,Bl=/(?!\s*\])(?:\\.|[^\[\]\\])+/,cy=X(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<.*?>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label",Bl).replace("title",/(?:"(?:\\"?|[^"\\])*"|'[^'\n]*(?:\n[^'\n]+)*\n?'|\([^()]*\))/).getRegex(),dy=X(/^( {0,3}bull)([ \t][^\n]+?)?(?:\n|$)/).replace(/bull/g,Al).getRegex(),ga="address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul",Dl=/<!--(?:-?>|[\s\S]*?(?:-->|$))/,uy=X("^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n+|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>\\n*|$)|<![A-Z][\\s\\S]*?(?:>\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>\\n*|$)|</?(tag)(?: +|\\n|/?>)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!script|pre|style|textarea)([a-z][\\w-]*)(?:attribute)*? */?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</(?!script|pre|style|textarea)[a-z][\\w-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))","i").replace("comment",Dl).replace("tag",ga).replace("attribute",/ +[a-zA-Z:_][\w.:-]*(?: *= *"[^"\n]*"| *= *'[^'\n]*'| *= *[^\s"'=<>`]+)?/).getRegex(),Ep=X(Cl).replace("hr",Ds).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("|lheading","").replace("|table","").replace("blockquote"," {0,3}>").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",ga).getRegex(),py=X(/^( {0,3}> ?(paragraph|[^\n]*)(?:\n|$))+/).replace("paragraph",Ep).getRegex(),Ml={blockquote:py,code:sy,def:cy,fences:oy,heading:ay,hr:Ds,html:uy,lheading:_p,list:dy,newline:iy,paragraph:Ep,table:Bs,text:ly},xp=X("^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr",Ds).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("blockquote"," {0,3}>").replace("code","(?: {4}| {0,3}	)[^\\n]").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",ga).getRegex(),my={...Ml,lheading:ry,table:xp,paragraph:X(Cl).replace("hr",Ds).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("|lheading","").replace("table",xp).replace("blockquote"," {0,3}>").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",ga).getRegex()},fy={...Ml,html:X(`^ *(?:comment *(?:\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1> *(?:\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?> *(?:\\n{2,}|\\s*$))`).replace("comment",Dl).replace(/tag/g,"(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(),def:/^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/,heading:/^(#{1,6})(.*)(?:\n+|$)/,fences:Bs,lheading:/^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/,paragraph:X(Cl).replace("hr",Ds).replace("heading",` *#{1,6} *[^
]`).replace("lheading",_p).replace("|table","").replace("blockquote"," {0,3}>").replace("|fences","").replace("|list","").replace("|html","").replace("|tag","").getRegex()},gy=/^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/,hy=/^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/,Ip=/^( {2,}|\\)\n(?!\s*$)/,by=/^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/,ha=/[\p{P}\p{S}]/u,Rl=/[\s\p{P}\p{S}]/u,Sp=/[^\s\p{P}\p{S}]/u,vy=X(/^((?![*_])punctSpace)/,"u").replace(/punctSpace/g,Rl).getRegex(),Tp=/(?!~)[\p{P}\p{S}]/u,yy=/(?!~)[\s\p{P}\p{S}]/u,wy=/(?:[^\s\p{P}\p{S}]|~)/u,$y=/\[[^[\]]*?\]\((?:\\.|[^\\\(\)]|\((?:\\.|[^\\\(\)])*\))*\)|`[^`]*?`|<[^<>]*?>/g,Lp=/^(?:\*+(?:((?!\*)punct)|[^\s*]))|^_+(?:((?!_)punct)|([^\s_]))/,ky=X(Lp,"u").replace(/punct/g,ha).getRegex(),_y=X(Lp,"u").replace(/punct/g,Tp).getRegex(),Ap="^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)",Ey=X(Ap,"gu").replace(/notPunctSpace/g,Sp).replace(/punctSpace/g,Rl).replace(/punct/g,ha).getRegex(),xy=X(Ap,"gu").replace(/notPunctSpace/g,wy).replace(/punctSpace/g,yy).replace(/punct/g,Tp).getRegex(),Iy=X("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)","gu").replace(/notPunctSpace/g,Sp).replace(/punctSpace/g,Rl).replace(/punct/g,ha).getRegex(),Sy=X(/\\(punct)/,"gu").replace(/punct/g,ha).getRegex(),Ty=X(/^<(scheme:[^\s\x00-\x1f<>]*|email)>/).replace("scheme",/[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email",/[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex(),Ly=X(Dl).replace("(?:-->|$)","-->").getRegex(),Ay=X("^comment|^</[a-zA-Z][\\w:-]*\\s*>|^<[a-zA-Z][\\w-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment",Ly).replace("attribute",/\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex(),ba=/(?:\[(?:\\.|[^\[\]\\])*\]|\\.|`[^`]*`|[^\[\]\\`])*?/,Cy=X(/^!?\[(label)\]\(\s*(href)(?:(?:[ \t]*(?:\n[ \t]*)?)(title))?\s*\)/).replace("label",ba).replace("href",/<(?:\\.|[^\n<>\\])+>|[^ \t\n\x00-\x1f]*/).replace("title",/"(?:\\"?|[^"\\])*"|'(?:\\'?|[^'\\])*'|\((?:\\\)?|[^)\\])*\)/).getRegex(),Cp=X(/^!?\[(label)\]\[(ref)\]/).replace("label",ba).replace("ref",Bl).getRegex(),Bp=X(/^!?\[(ref)\](?:\[\])?/).replace("ref",Bl).getRegex(),By=X("reflink|nolink(?!\\()","g").replace("reflink",Cp).replace("nolink",Bp).getRegex(),jl={_backpedal:Bs,anyPunctuation:Sy,autolink:Ty,blockSkip:$y,br:Ip,code:hy,del:Bs,emStrongLDelim:ky,emStrongRDelimAst:Ey,emStrongRDelimUnd:Iy,escape:gy,link:Cy,nolink:Bp,punctuation:vy,reflink:Cp,reflinkSearch:By,tag:Ay,text:by,url:Bs},Dy={...jl,link:X(/^!?\[(label)\]\((.*?)\)/).replace("label",ba).getRegex(),reflink:X(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label",ba).getRegex()},Pl={...jl,emStrongRDelimAst:xy,emStrongLDelim:_y,url:X(/^((?:ftp|https?):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/,"i").replace("email",/[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![-_])/).getRegex(),_backpedal:/(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/,del:/^(~~?)(?=[^\s~])((?:\\.|[^\\])*?(?:\\.|[^\s~\\]))\1(?=[^~]|$)/,text:/^([`~]+|[^`~])(?:(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|https?:\/\/|ftp:\/\/|www\.|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)))/},My={...Pl,br:X(Ip).replace("{2,}","*").getRegex(),text:X(Pl.text).replace("\\b_","\\b_| {2,}\\n").replace(/\{2,\}/g,"*").getRegex()},va={normal:Ml,gfm:my,pedantic:fy},Ms={normal:jl,gfm:Pl,breaks:My,pedantic:Dy},Ry={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"},Dp=e=>Ry[e];function Bt(e,t){if(t){if(He.escapeTest.test(e))return e.replace(He.escapeReplace,Dp)}else if(He.escapeTestNoEncode.test(e))return e.replace(He.escapeReplaceNoEncode,Dp);return e}function Mp(e){try{e=encodeURI(e).replace(He.percentDecode,"%")}catch{return null}return e}function Rp(e,t){var o;const n=e.replace(He.findPipe,(a,r,l)=>{let c=!1,d=r;for(;--d>=0&&l[d]==="\\";)c=!c;return c?"|":" |"}),i=n.split(He.splitPipe);let s=0;if(i[0].trim()||i.shift(),i.length>0&&!((o=i.at(-1))!=null&&o.trim())&&i.pop(),t)if(i.length>t)i.splice(t);else for(;i.length<t;)i.push("");for(;s<i.length;s++)i[s]=i[s].trim().replace(He.slashPipe,"|");return i}function Rs(e,t,n){const i=e.length;if(i===0)return"";let s=0;for(;s<i&&e.charAt(i-s-1)===t;)s++;return e.slice(0,i-s)}function jy(e,t){if(e.indexOf(t[1])===-1)return-1;let n=0;for(let i=0;i<e.length;i++)if(e[i]==="\\")i++;else if(e[i]===t[0])n++;else if(e[i]===t[1]&&(n--,n<0))return i;return n>0?-2:-1}function jp(e,t,n,i,s){const o=t.href,a=t.title||null,r=e[1].replace(s.other.outputLinkReplace,"$1");i.state.inLink=!0;const l={type:e[0].charAt(0)==="!"?"image":"link",raw:n,href:o,title:a,text:r,tokens:i.inlineTokens(r)};return i.state.inLink=!1,l}function Py(e,t,n){const i=e.match(n.other.indentCodeCompensation);if(i===null)return t;const s=i[1];return t.split(`
`).map(o=>{const a=o.match(n.other.beginningSpace);if(a===null)return o;const[r]=a;return r.length>=s.length?o.slice(s.length):o}).join(`
`)}var ya=class{constructor(e){de(this,"options");de(this,"rules");de(this,"lexer");this.options=e||Oe}space(e){const t=this.rules.block.newline.exec(e);if(t&&t[0].length>0)return{type:"space",raw:t[0]}}code(e){const t=this.rules.block.code.exec(e);if(t){const n=t[0].replace(this.rules.other.codeRemoveIndent,"");return{type:"code",raw:t[0],codeBlockStyle:"indented",text:this.options.pedantic?n:Rs(n,`
`)}}}fences(e){const t=this.rules.block.fences.exec(e);if(t){const n=t[0],i=Py(n,t[3]||"",this.rules);return{type:"code",raw:n,lang:t[2]?t[2].trim().replace(this.rules.inline.anyPunctuation,"$1"):t[2],text:i}}}heading(e){const t=this.rules.block.heading.exec(e);if(t){let n=t[2].trim();if(this.rules.other.endingHash.test(n)){const i=Rs(n,"#");(this.options.pedantic||!i||this.rules.other.endingSpaceChar.test(i))&&(n=i.trim())}return{type:"heading",raw:t[0],depth:t[1].length,text:n,tokens:this.lexer.inline(n)}}}hr(e){const t=this.rules.block.hr.exec(e);if(t)return{type:"hr",raw:Rs(t[0],`
`)}}blockquote(e){const t=this.rules.block.blockquote.exec(e);if(t){let n=Rs(t[0],`
`).split(`
`),i="",s="";const o=[];for(;n.length>0;){let a=!1;const r=[];let l;for(l=0;l<n.length;l++)if(this.rules.other.blockquoteStart.test(n[l]))r.push(n[l]),a=!0;else if(!a)r.push(n[l]);else break;n=n.slice(l);const c=r.join(`
`),d=c.replace(this.rules.other.blockquoteSetextReplace,`
    $1`).replace(this.rules.other.blockquoteSetextReplace2,"");i=i?`${i}
${c}`:c,s=s?`${s}
${d}`:d;const p=this.lexer.state.top;if(this.lexer.state.top=!0,this.lexer.blockTokens(d,o,!0),this.lexer.state.top=p,n.length===0)break;const f=o.at(-1);if((f==null?void 0:f.type)==="code")break;if((f==null?void 0:f.type)==="blockquote"){const g=f,b=g.raw+`
`+n.join(`
`),w=this.blockquote(b);o[o.length-1]=w,i=i.substring(0,i.length-g.raw.length)+w.raw,s=s.substring(0,s.length-g.text.length)+w.text;break}else if((f==null?void 0:f.type)==="list"){const g=f,b=g.raw+`
`+n.join(`
`),w=this.list(b);o[o.length-1]=w,i=i.substring(0,i.length-f.raw.length)+w.raw,s=s.substring(0,s.length-g.raw.length)+w.raw,n=b.substring(o.at(-1).raw.length).split(`
`);continue}}return{type:"blockquote",raw:i,tokens:o,text:s}}}list(e){let t=this.rules.block.list.exec(e);if(t){let n=t[1].trim();const i=n.length>1,s={type:"list",raw:"",ordered:i,start:i?+n.slice(0,-1):"",loose:!1,items:[]};n=i?`\\d{1,9}\\${n.slice(-1)}`:`\\${n}`,this.options.pedantic&&(n=i?n:"[*+-]");const o=this.rules.other.listItemRegex(n);let a=!1;for(;e;){let l=!1,c="",d="";if(!(t=o.exec(e))||this.rules.block.hr.test(e))break;c=t[0],e=e.substring(c.length);let p=t[2].split(`
`,1)[0].replace(this.rules.other.listReplaceTabs,k=>" ".repeat(3*k.length)),f=e.split(`
`,1)[0],g=!p.trim(),b=0;if(this.options.pedantic?(b=2,d=p.trimStart()):g?b=t[1].length+1:(b=t[2].search(this.rules.other.nonSpaceChar),b=b>4?1:b,d=p.slice(b),b+=t[1].length),g&&this.rules.other.blankLine.test(f)&&(c+=f+`
`,e=e.substring(f.length+1),l=!0),!l){const k=this.rules.other.nextBulletRegex(b),$=this.rules.other.hrRegex(b),E=this.rules.other.fencesBeginRegex(b),L=this.rules.other.headingBeginRegex(b),q=this.rules.other.htmlBeginRegex(b);for(;e;){const F=e.split(`
`,1)[0];let j;if(f=F,this.options.pedantic?(f=f.replace(this.rules.other.listReplaceNesting,"  "),j=f):j=f.replace(this.rules.other.tabCharGlobal,"    "),E.test(f)||L.test(f)||q.test(f)||k.test(f)||$.test(f))break;if(j.search(this.rules.other.nonSpaceChar)>=b||!f.trim())d+=`
`+j.slice(b);else{if(g||p.replace(this.rules.other.tabCharGlobal,"    ").search(this.rules.other.nonSpaceChar)>=4||E.test(p)||L.test(p)||$.test(p))break;d+=`
`+f}!g&&!f.trim()&&(g=!0),c+=F+`
`,e=e.substring(F.length+1),p=j.slice(b)}}s.loose||(a?s.loose=!0:this.rules.other.doubleBlankLine.test(c)&&(a=!0));let w=null,y;this.options.gfm&&(w=this.rules.other.listIsTask.exec(d),w&&(y=w[0]!=="[ ] ",d=d.replace(this.rules.other.listReplaceTask,""))),s.items.push({type:"list_item",raw:c,task:!!w,checked:y,loose:!1,text:d,tokens:[]}),s.raw+=c}const r=s.items.at(-1);if(r)r.raw=r.raw.trimEnd(),r.text=r.text.trimEnd();else return;s.raw=s.raw.trimEnd();for(let l=0;l<s.items.length;l++)if(this.lexer.state.top=!1,s.items[l].tokens=this.lexer.blockTokens(s.items[l].text,[]),!s.loose){const c=s.items[l].tokens.filter(p=>p.type==="space"),d=c.length>0&&c.some(p=>this.rules.other.anyLine.test(p.raw));s.loose=d}if(s.loose)for(let l=0;l<s.items.length;l++)s.items[l].loose=!0;return s}}html(e){const t=this.rules.block.html.exec(e);if(t)return{type:"html",block:!0,raw:t[0],pre:t[1]==="pre"||t[1]==="script"||t[1]==="style",text:t[0]}}def(e){const t=this.rules.block.def.exec(e);if(t){const n=t[1].toLowerCase().replace(this.rules.other.multipleSpaceGlobal," "),i=t[2]?t[2].replace(this.rules.other.hrefBrackets,"$1").replace(this.rules.inline.anyPunctuation,"$1"):"",s=t[3]?t[3].substring(1,t[3].length-1).replace(this.rules.inline.anyPunctuation,"$1"):t[3];return{type:"def",tag:n,raw:t[0],href:i,title:s}}}table(e){var a;const t=this.rules.block.table.exec(e);if(!t||!this.rules.other.tableDelimiter.test(t[2]))return;const n=Rp(t[1]),i=t[2].replace(this.rules.other.tableAlignChars,"").split("|"),s=(a=t[3])!=null&&a.trim()?t[3].replace(this.rules.other.tableRowBlankLine,"").split(`
`):[],o={type:"table",raw:t[0],header:[],align:[],rows:[]};if(n.length===i.length){for(const r of i)this.rules.other.tableAlignRight.test(r)?o.align.push("right"):this.rules.other.tableAlignCenter.test(r)?o.align.push("center"):this.rules.other.tableAlignLeft.test(r)?o.align.push("left"):o.align.push(null);for(let r=0;r<n.length;r++)o.header.push({text:n[r],tokens:this.lexer.inline(n[r]),header:!0,align:o.align[r]});for(const r of s)o.rows.push(Rp(r,o.header.length).map((l,c)=>({text:l,tokens:this.lexer.inline(l),header:!1,align:o.align[c]})));return o}}lheading(e){const t=this.rules.block.lheading.exec(e);if(t)return{type:"heading",raw:t[0],depth:t[2].charAt(0)==="="?1:2,text:t[1],tokens:this.lexer.inline(t[1])}}paragraph(e){const t=this.rules.block.paragraph.exec(e);if(t){const n=t[1].charAt(t[1].length-1)===`
`?t[1].slice(0,-1):t[1];return{type:"paragraph",raw:t[0],text:n,tokens:this.lexer.inline(n)}}}text(e){const t=this.rules.block.text.exec(e);if(t)return{type:"text",raw:t[0],text:t[0],tokens:this.lexer.inline(t[0])}}escape(e){const t=this.rules.inline.escape.exec(e);if(t)return{type:"escape",raw:t[0],text:t[1]}}tag(e){const t=this.rules.inline.tag.exec(e);if(t)return!this.lexer.state.inLink&&this.rules.other.startATag.test(t[0])?this.lexer.state.inLink=!0:this.lexer.state.inLink&&this.rules.other.endATag.test(t[0])&&(this.lexer.state.inLink=!1),!this.lexer.state.inRawBlock&&this.rules.other.startPreScriptTag.test(t[0])?this.lexer.state.inRawBlock=!0:this.lexer.state.inRawBlock&&this.rules.other.endPreScriptTag.test(t[0])&&(this.lexer.state.inRawBlock=!1),{type:"html",raw:t[0],inLink:this.lexer.state.inLink,inRawBlock:this.lexer.state.inRawBlock,block:!1,text:t[0]}}link(e){const t=this.rules.inline.link.exec(e);if(t){const n=t[2].trim();if(!this.options.pedantic&&this.rules.other.startAngleBracket.test(n)){if(!this.rules.other.endAngleBracket.test(n))return;const o=Rs(n.slice(0,-1),"\\");if((n.length-o.length)%2===0)return}else{const o=jy(t[2],"()");if(o===-2)return;if(o>-1){const r=(t[0].indexOf("!")===0?5:4)+t[1].length+o;t[2]=t[2].substring(0,o),t[0]=t[0].substring(0,r).trim(),t[3]=""}}let i=t[2],s="";if(this.options.pedantic){const o=this.rules.other.pedanticHrefTitle.exec(i);o&&(i=o[1],s=o[3])}else s=t[3]?t[3].slice(1,-1):"";return i=i.trim(),this.rules.other.startAngleBracket.test(i)&&(this.options.pedantic&&!this.rules.other.endAngleBracket.test(n)?i=i.slice(1):i=i.slice(1,-1)),jp(t,{href:i&&i.replace(this.rules.inline.anyPunctuation,"$1"),title:s&&s.replace(this.rules.inline.anyPunctuation,"$1")},t[0],this.lexer,this.rules)}}reflink(e,t){let n;if((n=this.rules.inline.reflink.exec(e))||(n=this.rules.inline.nolink.exec(e))){const i=(n[2]||n[1]).replace(this.rules.other.multipleSpaceGlobal," "),s=t[i.toLowerCase()];if(!s){const o=n[0].charAt(0);return{type:"text",raw:o,text:o}}return jp(n,s,n[0],this.lexer,this.rules)}}emStrong(e,t,n=""){let i=this.rules.inline.emStrongLDelim.exec(e);if(!i||i[3]&&n.match(this.rules.other.unicodeAlphaNumeric))return;if(!(i[1]||i[2]||"")||!n||this.rules.inline.punctuation.exec(n)){const o=[...i[0]].length-1;let a,r,l=o,c=0;const d=i[0][0]==="*"?this.rules.inline.emStrongRDelimAst:this.rules.inline.emStrongRDelimUnd;for(d.lastIndex=0,t=t.slice(-1*e.length+o);(i=d.exec(t))!=null;){if(a=i[1]||i[2]||i[3]||i[4]||i[5]||i[6],!a)continue;if(r=[...a].length,i[3]||i[4]){l+=r;continue}else if((i[5]||i[6])&&o%3&&!((o+r)%3)){c+=r;continue}if(l-=r,l>0)continue;r=Math.min(r,r+l+c);const p=[...i[0]][0].length,f=e.slice(0,o+i.index+p+r);if(Math.min(o,r)%2){const b=f.slice(1,-1);return{type:"em",raw:f,text:b,tokens:this.lexer.inlineTokens(b)}}const g=f.slice(2,-2);return{type:"strong",raw:f,text:g,tokens:this.lexer.inlineTokens(g)}}}}codespan(e){const t=this.rules.inline.code.exec(e);if(t){let n=t[2].replace(this.rules.other.newLineCharGlobal," ");const i=this.rules.other.nonSpaceChar.test(n),s=this.rules.other.startingSpaceChar.test(n)&&this.rules.other.endingSpaceChar.test(n);return i&&s&&(n=n.substring(1,n.length-1)),{type:"codespan",raw:t[0],text:n}}}br(e){const t=this.rules.inline.br.exec(e);if(t)return{type:"br",raw:t[0]}}del(e){const t=this.rules.inline.del.exec(e);if(t)return{type:"del",raw:t[0],text:t[2],tokens:this.lexer.inlineTokens(t[2])}}autolink(e){const t=this.rules.inline.autolink.exec(e);if(t){let n,i;return t[2]==="@"?(n=t[1],i="mailto:"+n):(n=t[1],i=n),{type:"link",raw:t[0],text:n,href:i,tokens:[{type:"text",raw:n,text:n}]}}}url(e){var n;let t;if(t=this.rules.inline.url.exec(e)){let i,s;if(t[2]==="@")i=t[0],s="mailto:"+i;else{let o;do o=t[0],t[0]=((n=this.rules.inline._backpedal.exec(t[0]))==null?void 0:n[0])??"";while(o!==t[0]);i=t[0],t[1]==="www."?s="http://"+t[0]:s=t[0]}return{type:"link",raw:t[0],text:i,href:s,tokens:[{type:"text",raw:i,text:i}]}}}inlineText(e){const t=this.rules.inline.text.exec(e);if(t){const n=this.lexer.state.inRawBlock;return{type:"text",raw:t[0],text:t[0],escaped:n}}}},en=class wp{constructor(t){de(this,"tokens");de(this,"options");de(this,"state");de(this,"tokenizer");de(this,"inlineQueue");this.tokens=[],this.tokens.links=Object.create(null),this.options=t||Oe,this.options.tokenizer=this.options.tokenizer||new ya,this.tokenizer=this.options.tokenizer,this.tokenizer.options=this.options,this.tokenizer.lexer=this,this.inlineQueue=[],this.state={inLink:!1,inRawBlock:!1,top:!0};const n={other:He,block:va.normal,inline:Ms.normal};this.options.pedantic?(n.block=va.pedantic,n.inline=Ms.pedantic):this.options.gfm&&(n.block=va.gfm,this.options.breaks?n.inline=Ms.breaks:n.inline=Ms.gfm),this.tokenizer.rules=n}static get rules(){return{block:va,inline:Ms}}static lex(t,n){return new wp(n).lex(t)}static lexInline(t,n){return new wp(n).inlineTokens(t)}lex(t){t=t.replace(He.carriageReturn,`
`),this.blockTokens(t,this.tokens);for(let n=0;n<this.inlineQueue.length;n++){const i=this.inlineQueue[n];this.inlineTokens(i.src,i.tokens)}return this.inlineQueue=[],this.tokens}blockTokens(t,n=[],i=!1){var s,o,a;for(this.options.pedantic&&(t=t.replace(He.tabCharGlobal,"    ").replace(He.spaceLine,""));t;){let r;if((o=(s=this.options.extensions)==null?void 0:s.block)!=null&&o.some(c=>(r=c.call({lexer:this},t,n))?(t=t.substring(r.raw.length),n.push(r),!0):!1))continue;if(r=this.tokenizer.space(t)){t=t.substring(r.raw.length);const c=n.at(-1);r.raw.length===1&&c!==void 0?c.raw+=`
`:n.push(r);continue}if(r=this.tokenizer.code(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="paragraph"||(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.at(-1).src=c.text):n.push(r);continue}if(r=this.tokenizer.fences(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.heading(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.hr(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.blockquote(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.list(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.html(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.def(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="paragraph"||(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.raw,this.inlineQueue.at(-1).src=c.text):this.tokens.links[r.tag]||(this.tokens.links[r.tag]={href:r.href,title:r.title});continue}if(r=this.tokenizer.table(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.lheading(t)){t=t.substring(r.raw.length),n.push(r);continue}let l=t;if((a=this.options.extensions)!=null&&a.startBlock){let c=1/0;const d=t.slice(1);let p;this.options.extensions.startBlock.forEach(f=>{p=f.call({lexer:this},d),typeof p=="number"&&p>=0&&(c=Math.min(c,p))}),c<1/0&&c>=0&&(l=t.substring(0,c+1))}if(this.state.top&&(r=this.tokenizer.paragraph(l))){const c=n.at(-1);i&&(c==null?void 0:c.type)==="paragraph"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=c.text):n.push(r),i=l.length!==t.length,t=t.substring(r.raw.length);continue}if(r=this.tokenizer.text(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=c.text):n.push(r);continue}if(t){const c="Infinite loop on byte: "+t.charCodeAt(0);if(this.options.silent){console.error(c);break}else throw new Error(c)}}return this.state.top=!0,n}inline(t,n=[]){return this.inlineQueue.push({src:t,tokens:n}),n}inlineTokens(t,n=[]){var r,l,c;let i=t,s=null;if(this.tokens.links){const d=Object.keys(this.tokens.links);if(d.length>0)for(;(s=this.tokenizer.rules.inline.reflinkSearch.exec(i))!=null;)d.includes(s[0].slice(s[0].lastIndexOf("[")+1,-1))&&(i=i.slice(0,s.index)+"["+"a".repeat(s[0].length-2)+"]"+i.slice(this.tokenizer.rules.inline.reflinkSearch.lastIndex))}for(;(s=this.tokenizer.rules.inline.anyPunctuation.exec(i))!=null;)i=i.slice(0,s.index)+"++"+i.slice(this.tokenizer.rules.inline.anyPunctuation.lastIndex);for(;(s=this.tokenizer.rules.inline.blockSkip.exec(i))!=null;)i=i.slice(0,s.index)+"["+"a".repeat(s[0].length-2)+"]"+i.slice(this.tokenizer.rules.inline.blockSkip.lastIndex);let o=!1,a="";for(;t;){o||(a=""),o=!1;let d;if((l=(r=this.options.extensions)==null?void 0:r.inline)!=null&&l.some(f=>(d=f.call({lexer:this},t,n))?(t=t.substring(d.raw.length),n.push(d),!0):!1))continue;if(d=this.tokenizer.escape(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.tag(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.link(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.reflink(t,this.tokens.links)){t=t.substring(d.raw.length);const f=n.at(-1);d.type==="text"&&(f==null?void 0:f.type)==="text"?(f.raw+=d.raw,f.text+=d.text):n.push(d);continue}if(d=this.tokenizer.emStrong(t,i,a)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.codespan(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.br(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.del(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.autolink(t)){t=t.substring(d.raw.length),n.push(d);continue}if(!this.state.inLink&&(d=this.tokenizer.url(t))){t=t.substring(d.raw.length),n.push(d);continue}let p=t;if((c=this.options.extensions)!=null&&c.startInline){let f=1/0;const g=t.slice(1);let b;this.options.extensions.startInline.forEach(w=>{b=w.call({lexer:this},g),typeof b=="number"&&b>=0&&(f=Math.min(f,b))}),f<1/0&&f>=0&&(p=t.substring(0,f+1))}if(d=this.tokenizer.inlineText(p)){t=t.substring(d.raw.length),d.raw.slice(-1)!=="_"&&(a=d.raw.slice(-1)),o=!0;const f=n.at(-1);(f==null?void 0:f.type)==="text"?(f.raw+=d.raw,f.text+=d.text):n.push(d);continue}if(t){const f="Infinite loop on byte: "+t.charCodeAt(0);if(this.options.silent){console.error(f);break}else throw new Error(f)}}return n}},wa=class{constructor(e){de(this,"options");de(this,"parser");this.options=e||Oe}space(e){return""}code({text:e,lang:t,escaped:n}){var o;const i=(o=(t||"").match(He.notSpaceStart))==null?void 0:o[0],s=e.replace(He.endingNewline,"")+`
`;return i?'<pre><code class="language-'+Bt(i)+'">'+(n?s:Bt(s,!0))+`</code></pre>
`:"<pre><code>"+(n?s:Bt(s,!0))+`</code></pre>
`}blockquote({tokens:e}){return`<blockquote>
${this.parser.parse(e)}</blockquote>
`}html({text:e}){return e}heading({tokens:e,depth:t}){return`<h${t}>${this.parser.parseInline(e)}</h${t}>
`}hr(e){return`<hr>
`}list(e){const t=e.ordered,n=e.start;let i="";for(let a=0;a<e.items.length;a++){const r=e.items[a];i+=this.listitem(r)}const s=t?"ol":"ul",o=t&&n!==1?' start="'+n+'"':"";return"<"+s+o+`>
`+i+"</"+s+`>
`}listitem(e){var n;let t="";if(e.task){const i=this.checkbox({checked:!!e.checked});e.loose?((n=e.tokens[0])==null?void 0:n.type)==="paragraph"?(e.tokens[0].text=i+" "+e.tokens[0].text,e.tokens[0].tokens&&e.tokens[0].tokens.length>0&&e.tokens[0].tokens[0].type==="text"&&(e.tokens[0].tokens[0].text=i+" "+Bt(e.tokens[0].tokens[0].text),e.tokens[0].tokens[0].escaped=!0)):e.tokens.unshift({type:"text",raw:i+" ",text:i+" ",escaped:!0}):t+=i+" "}return t+=this.parser.parse(e.tokens,!!e.loose),`<li>${t}</li>
`}checkbox({checked:e}){return"<input "+(e?'checked="" ':"")+'disabled="" type="checkbox">'}paragraph({tokens:e}){return`<p>${this.parser.parseInline(e)}</p>
`}table(e){let t="",n="";for(let s=0;s<e.header.length;s++)n+=this.tablecell(e.header[s]);t+=this.tablerow({text:n});let i="";for(let s=0;s<e.rows.length;s++){const o=e.rows[s];n="";for(let a=0;a<o.length;a++)n+=this.tablecell(o[a]);i+=this.tablerow({text:n})}return i&&(i=`<tbody>${i}</tbody>`),`<table>
<thead>
`+t+`</thead>
`+i+`</table>
`}tablerow({text:e}){return`<tr>
${e}</tr>
`}tablecell(e){const t=this.parser.parseInline(e.tokens),n=e.header?"th":"td";return(e.align?`<${n} align="${e.align}">`:`<${n}>`)+t+`</${n}>
`}strong({tokens:e}){return`<strong>${this.parser.parseInline(e)}</strong>`}em({tokens:e}){return`<em>${this.parser.parseInline(e)}</em>`}codespan({text:e}){return`<code>${Bt(e,!0)}</code>`}br(e){return"<br>"}del({tokens:e}){return`<del>${this.parser.parseInline(e)}</del>`}link({href:e,title:t,tokens:n}){const i=this.parser.parseInline(n),s=Mp(e);if(s===null)return i;e=s;let o='<a href="'+e+'"';return t&&(o+=' title="'+Bt(t)+'"'),o+=">"+i+"</a>",o}image({href:e,title:t,text:n,tokens:i}){i&&(n=this.parser.parseInline(i,this.parser.textRenderer));const s=Mp(e);if(s===null)return Bt(n);e=s;let o=`<img src="${e}" alt="${n}"`;return t&&(o+=` title="${Bt(t)}"`),o+=">",o}text(e){return"tokens"in e&&e.tokens?this.parser.parseInline(e.tokens):"escaped"in e&&e.escaped?e.text:Bt(e.text)}},ql=class{strong({text:e}){return e}em({text:e}){return e}codespan({text:e}){return e}del({text:e}){return e}html({text:e}){return e}text({text:e}){return e}link({text:e}){return""+e}image({text:e}){return""+e}br(){return""}},tn=class $p{constructor(t){de(this,"options");de(this,"renderer");de(this,"textRenderer");this.options=t||Oe,this.options.renderer=this.options.renderer||new wa,this.renderer=this.options.renderer,this.renderer.options=this.options,this.renderer.parser=this,this.textRenderer=new ql}static parse(t,n){return new $p(n).parse(t)}static parseInline(t,n){return new $p(n).parseInline(t)}parse(t,n=!0){var s,o;let i="";for(let a=0;a<t.length;a++){const r=t[a];if((o=(s=this.options.extensions)==null?void 0:s.renderers)!=null&&o[r.type]){const c=r,d=this.options.extensions.renderers[c.type].call({parser:this},c);if(d!==!1||!["space","hr","heading","code","table","blockquote","list","html","paragraph","text"].includes(c.type)){i+=d||"";continue}}const l=r;switch(l.type){case"space":{i+=this.renderer.space(l);continue}case"hr":{i+=this.renderer.hr(l);continue}case"heading":{i+=this.renderer.heading(l);continue}case"code":{i+=this.renderer.code(l);continue}case"table":{i+=this.renderer.table(l);continue}case"blockquote":{i+=this.renderer.blockquote(l);continue}case"list":{i+=this.renderer.list(l);continue}case"html":{i+=this.renderer.html(l);continue}case"paragraph":{i+=this.renderer.paragraph(l);continue}case"text":{let c=l,d=this.renderer.text(c);for(;a+1<t.length&&t[a+1].type==="text";)c=t[++a],d+=`
`+this.renderer.text(c);n?i+=this.renderer.paragraph({type:"paragraph",raw:d,text:d,tokens:[{type:"text",raw:d,text:d,escaped:!0}]}):i+=d;continue}default:{const c='Token with "'+l.type+'" type was not found.';if(this.options.silent)return console.error(c),"";throw new Error(c)}}}return i}parseInline(t,n=this.renderer){var s,o;let i="";for(let a=0;a<t.length;a++){const r=t[a];if((o=(s=this.options.extensions)==null?void 0:s.renderers)!=null&&o[r.type]){const c=this.options.extensions.renderers[r.type].call({parser:this},r);if(c!==!1||!["escape","html","link","image","strong","em","codespan","br","del","text"].includes(r.type)){i+=c||"";continue}}const l=r;switch(l.type){case"escape":{i+=n.text(l);break}case"html":{i+=n.html(l);break}case"link":{i+=n.link(l);break}case"image":{i+=n.image(l);break}case"strong":{i+=n.strong(l);break}case"em":{i+=n.em(l);break}case"codespan":{i+=n.codespan(l);break}case"br":{i+=n.br(l);break}case"del":{i+=n.del(l);break}case"text":{i+=n.text(l);break}default:{const c='Token with "'+l.type+'" type was not found.';if(this.options.silent)return console.error(c),"";throw new Error(c)}}}return i}},$a=(cp=class{constructor(e){de(this,"options");de(this,"block");this.options=e||Oe}preprocess(e){return e}postprocess(e){return e}processAllTokens(e){return e}provideLexer(){return this.block?en.lex:en.lexInline}provideParser(){return this.block?tn.parse:tn.parseInline}},de(cp,"passThroughHooks",new Set(["preprocess","postprocess","processAllTokens"])),cp),qy=class{constructor(...e){de(this,"defaults",Jt());de(this,"options",this.setOptions);de(this,"parse",this.parseMarkdown(!0));de(this,"parseInline",this.parseMarkdown(!1));de(this,"Parser",tn);de(this,"Renderer",wa);de(this,"TextRenderer",ql);de(this,"Lexer",en);de(this,"Tokenizer",ya);de(this,"Hooks",$a);this.use(...e)}walkTokens(e,t){var i,s;let n=[];for(const o of e)switch(n=n.concat(t.call(this,o)),o.type){case"table":{const a=o;for(const r of a.header)n=n.concat(this.walkTokens(r.tokens,t));for(const r of a.rows)for(const l of r)n=n.concat(this.walkTokens(l.tokens,t));break}case"list":{const a=o;n=n.concat(this.walkTokens(a.items,t));break}default:{const a=o;(s=(i=this.defaults.extensions)==null?void 0:i.childTokens)!=null&&s[a.type]?this.defaults.extensions.childTokens[a.type].forEach(r=>{const l=a[r].flat(1/0);n=n.concat(this.walkTokens(l,t))}):a.tokens&&(n=n.concat(this.walkTokens(a.tokens,t)))}}return n}use(...e){const t=this.defaults.extensions||{renderers:{},childTokens:{}};return e.forEach(n=>{const i={...n};if(i.async=this.defaults.async||i.async||!1,n.extensions&&(n.extensions.forEach(s=>{if(!s.name)throw new Error("extension name required");if("renderer"in s){const o=t.renderers[s.name];o?t.renderers[s.name]=function(...a){let r=s.renderer.apply(this,a);return r===!1&&(r=o.apply(this,a)),r}:t.renderers[s.name]=s.renderer}if("tokenizer"in s){if(!s.level||s.level!=="block"&&s.level!=="inline")throw new Error("extension level must be 'block' or 'inline'");const o=t[s.level];o?o.unshift(s.tokenizer):t[s.level]=[s.tokenizer],s.start&&(s.level==="block"?t.startBlock?t.startBlock.push(s.start):t.startBlock=[s.start]:s.level==="inline"&&(t.startInline?t.startInline.push(s.start):t.startInline=[s.start]))}"childTokens"in s&&s.childTokens&&(t.childTokens[s.name]=s.childTokens)}),i.extensions=t),n.renderer){const s=this.defaults.renderer||new wa(this.defaults);for(const o in n.renderer){if(!(o in s))throw new Error(`renderer '${o}' does not exist`);if(["options","parser"].includes(o))continue;const a=o,r=n.renderer[a],l=s[a];s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d||""}}i.renderer=s}if(n.tokenizer){const s=this.defaults.tokenizer||new ya(this.defaults);for(const o in n.tokenizer){if(!(o in s))throw new Error(`tokenizer '${o}' does not exist`);if(["options","rules","lexer"].includes(o))continue;const a=o,r=n.tokenizer[a],l=s[a];s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d}}i.tokenizer=s}if(n.hooks){const s=this.defaults.hooks||new $a;for(const o in n.hooks){if(!(o in s))throw new Error(`hook '${o}' does not exist`);if(["options","block"].includes(o))continue;const a=o,r=n.hooks[a],l=s[a];$a.passThroughHooks.has(o)?s[a]=c=>{if(this.defaults.async)return Promise.resolve(r.call(s,c)).then(p=>l.call(s,p));const d=r.call(s,c);return l.call(s,d)}:s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d}}i.hooks=s}if(n.walkTokens){const s=this.defaults.walkTokens,o=n.walkTokens;i.walkTokens=function(a){let r=[];return r.push(o.call(this,a)),s&&(r=r.concat(s.call(this,a))),r}}this.defaults={...this.defaults,...i}}),this}setOptions(e){return this.defaults={...this.defaults,...e},this}lexer(e,t){return en.lex(e,t??this.defaults)}parser(e,t){return tn.parse(e,t??this.defaults)}parseMarkdown(e){return(n,i)=>{const s={...i},o={...this.defaults,...s},a=this.onError(!!o.silent,!!o.async);if(this.defaults.async===!0&&s.async===!1)return a(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));if(typeof n>"u"||n===null)return a(new Error("marked(): input parameter is undefined or null"));if(typeof n!="string")return a(new Error("marked(): input parameter is of type "+Object.prototype.toString.call(n)+", string expected"));o.hooks&&(o.hooks.options=o,o.hooks.block=e);const r=o.hooks?o.hooks.provideLexer():e?en.lex:en.lexInline,l=o.hooks?o.hooks.provideParser():e?tn.parse:tn.parseInline;if(o.async)return Promise.resolve(o.hooks?o.hooks.preprocess(n):n).then(c=>r(c,o)).then(c=>o.hooks?o.hooks.processAllTokens(c):c).then(c=>o.walkTokens?Promise.all(this.walkTokens(c,o.walkTokens)).then(()=>c):c).then(c=>l(c,o)).then(c=>o.hooks?o.hooks.postprocess(c):c).catch(a);try{o.hooks&&(n=o.hooks.preprocess(n));let c=r(n,o);o.hooks&&(c=o.hooks.processAllTokens(c)),o.walkTokens&&this.walkTokens(c,o.walkTokens);let d=l(c,o);return o.hooks&&(d=o.hooks.postprocess(d)),d}catch(c){return a(c)}}}onError(e,t){return n=>{if(n.message+=`
Please report this to https://github.com/markedjs/marked.`,e){const i="<p>An error occurred:</p><pre>"+Bt(n.message+"",!0)+"</pre>";return t?Promise.resolve(i):i}if(t)return Promise.reject(n);throw n}}},Gn=new qy;function Z(e,t){return Gn.parse(e,t)}Z.options=Z.setOptions=function(e){return Gn.setOptions(e),Z.defaults=Gn.defaults,Un(Z.defaults),Z},Z.getDefaults=Jt,Z.defaults=Oe,Z.use=function(...e){return Gn.use(...e),Z.defaults=Gn.defaults,Un(Z.defaults),Z},Z.walkTokens=function(e,t){return Gn.walkTokens(e,t)},Z.parseInline=Gn.parseInline,Z.Parser=tn,Z.parser=tn.parse,Z.Renderer=wa,Z.TextRenderer=ql,Z.Lexer=en,Z.lexer=en.lex,Z.Tokenizer=ya,Z.Hooks=$a,Z.parse=Z,Z.options,Z.setOptions,Z.use,Z.walkTokens,Z.parseInline,tn.parse,en.lex;/*! @license DOMPurify 3.3.1 | (c) Cure53 and other contributors | Released under the Apache license 2.0 and Mozilla Public License 2.0 | github.com/cure53/DOMPurify/blob/3.3.1/LICENSE */const{entries:Pp,setPrototypeOf:qp,isFrozen:Ny,getPrototypeOf:Oy,getOwnPropertyDescriptor:Hy}=Object;let{freeze:Fe,seal:ut,create:Nl}=Object,{apply:Ol,construct:Hl}=typeof Reflect<"u"&&Reflect;Fe||(Fe=function(t){return t}),ut||(ut=function(t){return t}),Ol||(Ol=function(t,n){for(var i=arguments.length,s=new Array(i>2?i-2:0),o=2;o<i;o++)s[o-2]=arguments[o];return t.apply(n,s)}),Hl||(Hl=function(t){for(var n=arguments.length,i=new Array(n>1?n-1:0),s=1;s<n;s++)i[s-1]=arguments[s];return new t(...i)});const ka=Ge(Array.prototype.forEach),Fy=Ge(Array.prototype.lastIndexOf),Np=Ge(Array.prototype.pop),js=Ge(Array.prototype.push),Uy=Ge(Array.prototype.splice),_a=Ge(String.prototype.toLowerCase),Fl=Ge(String.prototype.toString),Ul=Ge(String.prototype.match),Ps=Ge(String.prototype.replace),Gy=Ge(String.prototype.indexOf),zy=Ge(String.prototype.trim),_t=Ge(Object.prototype.hasOwnProperty),Ue=Ge(RegExp.prototype.test),qs=Vy(TypeError);function Ge(e){return function(t){t instanceof RegExp&&(t.lastIndex=0);for(var n=arguments.length,i=new Array(n>1?n-1:0),s=1;s<n;s++)i[s-1]=arguments[s];return Ol(e,t,i)}}function Vy(e){return function(){for(var t=arguments.length,n=new Array(t),i=0;i<t;i++)n[i]=arguments[i];return Hl(e,n)}}function z(e,t){let n=arguments.length>2&&arguments[2]!==void 0?arguments[2]:_a;qp&&qp(e,null);let i=t.length;for(;i--;){let s=t[i];if(typeof s=="string"){const o=n(s);o!==s&&(Ny(t)||(t[i]=o),s=o)}e[s]=!0}return e}function Ky(e){for(let t=0;t<e.length;t++)_t(e,t)||(e[t]=null);return e}function Dt(e){const t=Nl(null);for(const[n,i]of Pp(e))_t(e,n)&&(Array.isArray(i)?t[n]=Ky(i):i&&typeof i=="object"&&i.constructor===Object?t[n]=Dt(i):t[n]=i);return t}function Ns(e,t){for(;e!==null;){const i=Hy(e,t);if(i){if(i.get)return Ge(i.get);if(typeof i.value=="function")return Ge(i.value)}e=Oy(e)}function n(){return null}return n}const Op=Fe(["a","abbr","acronym","address","area","article","aside","audio","b","bdi","bdo","big","blink","blockquote","body","br","button","canvas","caption","center","cite","code","col","colgroup","content","data","datalist","dd","decorator","del","details","dfn","dialog","dir","div","dl","dt","element","em","fieldset","figcaption","figure","font","footer","form","h1","h2","h3","h4","h5","h6","head","header","hgroup","hr","html","i","img","input","ins","kbd","label","legend","li","main","map","mark","marquee","menu","menuitem","meter","nav","nobr","ol","optgroup","option","output","p","picture","pre","progress","q","rp","rt","ruby","s","samp","search","section","select","shadow","slot","small","source","spacer","span","strike","strong","style","sub","summary","sup","table","tbody","td","template","textarea","tfoot","th","thead","time","tr","track","tt","u","ul","var","video","wbr"]),Gl=Fe(["svg","a","altglyph","altglyphdef","altglyphitem","animatecolor","animatemotion","animatetransform","circle","clippath","defs","desc","ellipse","enterkeyhint","exportparts","filter","font","g","glyph","glyphref","hkern","image","inputmode","line","lineargradient","marker","mask","metadata","mpath","part","path","pattern","polygon","polyline","radialgradient","rect","stop","style","switch","symbol","text","textpath","title","tref","tspan","view","vkern"]),zl=Fe(["feBlend","feColorMatrix","feComponentTransfer","feComposite","feConvolveMatrix","feDiffuseLighting","feDisplacementMap","feDistantLight","feDropShadow","feFlood","feFuncA","feFuncB","feFuncG","feFuncR","feGaussianBlur","feImage","feMerge","feMergeNode","feMorphology","feOffset","fePointLight","feSpecularLighting","feSpotLight","feTile","feTurbulence"]),Wy=Fe(["animate","color-profile","cursor","discard","font-face","font-face-format","font-face-name","font-face-src","font-face-uri","foreignobject","hatch","hatchpath","mesh","meshgradient","meshpatch","meshrow","missing-glyph","script","set","solidcolor","unknown","use"]),Vl=Fe(["math","menclose","merror","mfenced","mfrac","mglyph","mi","mlabeledtr","mmultiscripts","mn","mo","mover","mpadded","mphantom","mroot","mrow","ms","mspace","msqrt","mstyle","msub","msup","msubsup","mtable","mtd","mtext","mtr","munder","munderover","mprescripts"]),Yy=Fe(["maction","maligngroup","malignmark","mlongdiv","mscarries","mscarry","msgroup","mstack","msline","msrow","semantics","annotation","annotation-xml","mprescripts","none"]),Hp=Fe(["#text"]),Fp=Fe(["accept","action","align","alt","autocapitalize","autocomplete","autopictureinpicture","autoplay","background","bgcolor","border","capture","cellpadding","cellspacing","checked","cite","class","clear","color","cols","colspan","controls","controlslist","coords","crossorigin","datetime","decoding","default","dir","disabled","disablepictureinpicture","disableremoteplayback","download","draggable","enctype","enterkeyhint","exportparts","face","for","headers","height","hidden","high","href","hreflang","id","inert","inputmode","integrity","ismap","kind","label","lang","list","loading","loop","low","max","maxlength","media","method","min","minlength","multiple","muted","name","nonce","noshade","novalidate","nowrap","open","optimum","part","pattern","placeholder","playsinline","popover","popovertarget","popovertargetaction","poster","preload","pubdate","radiogroup","readonly","rel","required","rev","reversed","role","rows","rowspan","spellcheck","scope","selected","shape","size","sizes","slot","span","srclang","start","src","srcset","step","style","summary","tabindex","title","translate","type","usemap","valign","value","width","wrap","xmlns","slot"]),Kl=Fe(["accent-height","accumulate","additive","alignment-baseline","amplitude","ascent","attributename","attributetype","azimuth","basefrequency","baseline-shift","begin","bias","by","class","clip","clippathunits","clip-path","clip-rule","color","color-interpolation","color-interpolation-filters","color-profile","color-rendering","cx","cy","d","dx","dy","diffuseconstant","direction","display","divisor","dur","edgemode","elevation","end","exponent","fill","fill-opacity","fill-rule","filter","filterunits","flood-color","flood-opacity","font-family","font-size","font-size-adjust","font-stretch","font-style","font-variant","font-weight","fx","fy","g1","g2","glyph-name","glyphref","gradientunits","gradienttransform","height","href","id","image-rendering","in","in2","intercept","k","k1","k2","k3","k4","kerning","keypoints","keysplines","keytimes","lang","lengthadjust","letter-spacing","kernelmatrix","kernelunitlength","lighting-color","local","marker-end","marker-mid","marker-start","markerheight","markerunits","markerwidth","maskcontentunits","maskunits","max","mask","mask-type","media","method","mode","min","name","numoctaves","offset","operator","opacity","order","orient","orientation","origin","overflow","paint-order","path","pathlength","patterncontentunits","patterntransform","patternunits","points","preservealpha","preserveaspectratio","primitiveunits","r","rx","ry","radius","refx","refy","repeatcount","repeatdur","restart","result","rotate","scale","seed","shape-rendering","slope","specularconstant","specularexponent","spreadmethod","startoffset","stddeviation","stitchtiles","stop-color","stop-opacity","stroke-dasharray","stroke-dashoffset","stroke-linecap","stroke-linejoin","stroke-miterlimit","stroke-opacity","stroke","stroke-width","style","surfacescale","systemlanguage","tabindex","tablevalues","targetx","targety","transform","transform-origin","text-anchor","text-decoration","text-rendering","textlength","type","u1","u2","unicode","values","viewbox","visibility","version","vert-adv-y","vert-origin-x","vert-origin-y","width","word-spacing","wrap","writing-mode","xchannelselector","ychannelselector","x","x1","x2","xmlns","y","y1","y2","z","zoomandpan"]),Up=Fe(["accent","accentunder","align","bevelled","close","columnsalign","columnlines","columnspan","denomalign","depth","dir","display","displaystyle","encoding","fence","frame","height","href","id","largeop","length","linethickness","lspace","lquote","mathbackground","mathcolor","mathsize","mathvariant","maxsize","minsize","movablelimits","notation","numalign","open","rowalign","rowlines","rowspacing","rowspan","rspace","rquote","scriptlevel","scriptminsize","scriptsizemultiplier","selection","separator","separators","stretchy","subscriptshift","supscriptshift","symmetric","voffset","width","xmlns"]),Ea=Fe(["xlink:href","xml:id","xlink:title","xml:space","xmlns:xlink"]),Qy=ut(/\{\{[\w\W]*|[\w\W]*\}\}/gm),Zy=ut(/<%[\w\W]*|[\w\W]*%>/gm),Xy=ut(/\$\{[\w\W]*/gm),Jy=ut(/^data-[\-\w.\u00B7-\uFFFF]+$/),ew=ut(/^aria-[\-\w]+$/),Gp=ut(/^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i),tw=ut(/^(?:\w+script|data):/i),nw=ut(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g),zp=ut(/^html$/i),iw=ut(/^[a-z][.\w]*(-[.\w]+)+$/i);var Vp=Object.freeze({__proto__:null,ARIA_ATTR:ew,ATTR_WHITESPACE:nw,CUSTOM_ELEMENT:iw,DATA_ATTR:Jy,DOCTYPE_NAME:zp,ERB_EXPR:Zy,IS_ALLOWED_URI:Gp,IS_SCRIPT_OR_DATA:tw,MUSTACHE_EXPR:Qy,TMPLIT_EXPR:Xy});const Os={element:1,text:3,progressingInstruction:7,comment:8,document:9},sw=function(){return typeof window>"u"?null:window},ow=function(t,n){if(typeof t!="object"||typeof t.createPolicy!="function")return null;let i=null;const s="data-tt-policy-suffix";n&&n.hasAttribute(s)&&(i=n.getAttribute(s));const o="dompurify"+(i?"#"+i:"");try{return t.createPolicy(o,{createHTML(a){return a},createScriptURL(a){return a}})}catch{return console.warn("TrustedTypes policy "+o+" could not be created."),null}},Kp=function(){return{afterSanitizeAttributes:[],afterSanitizeElements:[],afterSanitizeShadowDOM:[],beforeSanitizeAttributes:[],beforeSanitizeElements:[],beforeSanitizeShadowDOM:[],uponSanitizeAttribute:[],uponSanitizeElement:[],uponSanitizeShadowNode:[]}};function Wp(){let e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:sw();const t=P=>Wp(P);if(t.version="3.3.1",t.removed=[],!e||!e.document||e.document.nodeType!==Os.document||!e.Element)return t.isSupported=!1,t;let{document:n}=e;const i=n,s=i.currentScript,{DocumentFragment:o,HTMLTemplateElement:a,Node:r,Element:l,NodeFilter:c,NamedNodeMap:d=e.NamedNodeMap||e.MozNamedAttrMap,HTMLFormElement:p,DOMParser:f,trustedTypes:g}=e,b=l.prototype,w=Ns(b,"cloneNode"),y=Ns(b,"remove"),k=Ns(b,"nextSibling"),$=Ns(b,"childNodes"),E=Ns(b,"parentNode");if(typeof a=="function"){const P=n.createElement("template");P.content&&P.content.ownerDocument&&(n=P.content.ownerDocument)}let L,q="";const{implementation:F,createNodeIterator:j,createDocumentFragment:te,getElementsByTagName:Q}=n,{importNode:S}=i;let U=Kp();t.isSupported=typeof Pp=="function"&&typeof E=="function"&&F&&F.createHTMLDocument!==void 0;const{MUSTACHE_EXPR:x,ERB_EXPR:D,TMPLIT_EXPR:M,DATA_ATTR:pe,ARIA_ATTR:et,IS_SCRIPT_OR_DATA:tt,ATTR_WHITESPACE:kt,CUSTOM_ELEMENT:hn}=Vp;let{IS_ALLOWED_URI:Yt}=Vp,ce=null;const re=z({},[...Op,...Gl,...zl,...Vl,...Hp]);let Ee=null;const Qt=z({},[...Fp,...Kl,...Up,...Ea]);let ne=Object.seal(Nl(null,{tagNameCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},attributeNameCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},allowCustomizedBuiltInElements:{writable:!0,configurable:!1,enumerable:!0,value:!1}})),yi=null,B=null;const me=Object.seal(Nl(null,{tagCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},attributeCheck:{writable:!0,configurable:!1,enumerable:!0,value:null}}));let xs=!0,Is=!0,ua=!1,pa=!0,bn=!1,_l=!0,wi=!1,dp=!1,up=!1,Ss=!1,El=!1,xl=!1,Ov=!0,Hv=!1;const eA="user-content-";let pp=!0,ma=!1,Ts={},Zt=null;const mp=z({},["annotation-xml","audio","colgroup","desc","foreignobject","head","iframe","math","mi","mn","mo","ms","mtext","noembed","noframes","noscript","plaintext","script","style","svg","template","thead","title","video","xmp"]);let Fv=null;const Uv=z({},["audio","video","img","source","image","track"]);let fp=null;const Gv=z({},["alt","class","for","id","label","name","pattern","placeholder","role","summary","title","value","style","xmlns"]),Il="http://www.w3.org/1998/Math/MathML",Sl="http://www.w3.org/2000/svg",vn="http://www.w3.org/1999/xhtml";let Ls=vn,gp=!1,hp=null;const tA=z({},[Il,Sl,vn],Fl);let Tl=z({},["mi","mo","mn","ms","mtext"]),Ll=z({},["annotation-xml"]);const nA=z({},["title","style","font","a","script"]);let fa=null;const iA=["application/xhtml+xml","text/html"],sA="text/html";let Se=null,As=null;const oA=n.createElement("form"),zv=function(v){return v instanceof RegExp||v instanceof Function},bp=function(){let v=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};if(!(As&&As===v)){if((!v||typeof v!="object")&&(v={}),v=Dt(v),fa=iA.indexOf(v.PARSER_MEDIA_TYPE)===-1?sA:v.PARSER_MEDIA_TYPE,Se=fa==="application/xhtml+xml"?Fl:_a,ce=_t(v,"ALLOWED_TAGS")?z({},v.ALLOWED_TAGS,Se):re,Ee=_t(v,"ALLOWED_ATTR")?z({},v.ALLOWED_ATTR,Se):Qt,hp=_t(v,"ALLOWED_NAMESPACES")?z({},v.ALLOWED_NAMESPACES,Fl):tA,fp=_t(v,"ADD_URI_SAFE_ATTR")?z(Dt(Gv),v.ADD_URI_SAFE_ATTR,Se):Gv,Fv=_t(v,"ADD_DATA_URI_TAGS")?z(Dt(Uv),v.ADD_DATA_URI_TAGS,Se):Uv,Zt=_t(v,"FORBID_CONTENTS")?z({},v.FORBID_CONTENTS,Se):mp,yi=_t(v,"FORBID_TAGS")?z({},v.FORBID_TAGS,Se):Dt({}),B=_t(v,"FORBID_ATTR")?z({},v.FORBID_ATTR,Se):Dt({}),Ts=_t(v,"USE_PROFILES")?v.USE_PROFILES:!1,xs=v.ALLOW_ARIA_ATTR!==!1,Is=v.ALLOW_DATA_ATTR!==!1,ua=v.ALLOW_UNKNOWN_PROTOCOLS||!1,pa=v.ALLOW_SELF_CLOSE_IN_ATTR!==!1,bn=v.SAFE_FOR_TEMPLATES||!1,_l=v.SAFE_FOR_XML!==!1,wi=v.WHOLE_DOCUMENT||!1,Ss=v.RETURN_DOM||!1,El=v.RETURN_DOM_FRAGMENT||!1,xl=v.RETURN_TRUSTED_TYPE||!1,up=v.FORCE_BODY||!1,Ov=v.SANITIZE_DOM!==!1,Hv=v.SANITIZE_NAMED_PROPS||!1,pp=v.KEEP_CONTENT!==!1,ma=v.IN_PLACE||!1,Yt=v.ALLOWED_URI_REGEXP||Gp,Ls=v.NAMESPACE||vn,Tl=v.MATHML_TEXT_INTEGRATION_POINTS||Tl,Ll=v.HTML_INTEGRATION_POINTS||Ll,ne=v.CUSTOM_ELEMENT_HANDLING||{},v.CUSTOM_ELEMENT_HANDLING&&zv(v.CUSTOM_ELEMENT_HANDLING.tagNameCheck)&&(ne.tagNameCheck=v.CUSTOM_ELEMENT_HANDLING.tagNameCheck),v.CUSTOM_ELEMENT_HANDLING&&zv(v.CUSTOM_ELEMENT_HANDLING.attributeNameCheck)&&(ne.attributeNameCheck=v.CUSTOM_ELEMENT_HANDLING.attributeNameCheck),v.CUSTOM_ELEMENT_HANDLING&&typeof v.CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements=="boolean"&&(ne.allowCustomizedBuiltInElements=v.CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements),bn&&(Is=!1),El&&(Ss=!0),Ts&&(ce=z({},Hp),Ee=[],Ts.html===!0&&(z(ce,Op),z(Ee,Fp)),Ts.svg===!0&&(z(ce,Gl),z(Ee,Kl),z(Ee,Ea)),Ts.svgFilters===!0&&(z(ce,zl),z(Ee,Kl),z(Ee,Ea)),Ts.mathMl===!0&&(z(ce,Vl),z(Ee,Up),z(Ee,Ea))),v.ADD_TAGS&&(typeof v.ADD_TAGS=="function"?me.tagCheck=v.ADD_TAGS:(ce===re&&(ce=Dt(ce)),z(ce,v.ADD_TAGS,Se))),v.ADD_ATTR&&(typeof v.ADD_ATTR=="function"?me.attributeCheck=v.ADD_ATTR:(Ee===Qt&&(Ee=Dt(Ee)),z(Ee,v.ADD_ATTR,Se))),v.ADD_URI_SAFE_ATTR&&z(fp,v.ADD_URI_SAFE_ATTR,Se),v.FORBID_CONTENTS&&(Zt===mp&&(Zt=Dt(Zt)),z(Zt,v.FORBID_CONTENTS,Se)),v.ADD_FORBID_CONTENTS&&(Zt===mp&&(Zt=Dt(Zt)),z(Zt,v.ADD_FORBID_CONTENTS,Se)),pp&&(ce["#text"]=!0),wi&&z(ce,["html","head","body"]),ce.table&&(z(ce,["tbody"]),delete yi.tbody),v.TRUSTED_TYPES_POLICY){if(typeof v.TRUSTED_TYPES_POLICY.createHTML!="function")throw qs('TRUSTED_TYPES_POLICY configuration option must provide a "createHTML" hook.');if(typeof v.TRUSTED_TYPES_POLICY.createScriptURL!="function")throw qs('TRUSTED_TYPES_POLICY configuration option must provide a "createScriptURL" hook.');L=v.TRUSTED_TYPES_POLICY,q=L.createHTML("")}else L===void 0&&(L=ow(g,s)),L!==null&&typeof q=="string"&&(q=L.createHTML(""));Fe&&Fe(v),As=v}},Vv=z({},[...Gl,...zl,...Wy]),Kv=z({},[...Vl,...Yy]),aA=function(v){let T=E(v);(!T||!T.tagName)&&(T={namespaceURI:Ls,tagName:"template"});const R=_a(v.tagName),be=_a(T.tagName);return hp[v.namespaceURI]?v.namespaceURI===Sl?T.namespaceURI===vn?R==="svg":T.namespaceURI===Il?R==="svg"&&(be==="annotation-xml"||Tl[be]):!!Vv[R]:v.namespaceURI===Il?T.namespaceURI===vn?R==="math":T.namespaceURI===Sl?R==="math"&&Ll[be]:!!Kv[R]:v.namespaceURI===vn?T.namespaceURI===Sl&&!Ll[be]||T.namespaceURI===Il&&!Tl[be]?!1:!Kv[R]&&(nA[R]||!Vv[R]):!!(fa==="application/xhtml+xml"&&hp[v.namespaceURI]):!1},Xt=function(v){js(t.removed,{element:v});try{E(v).removeChild(v)}catch{y(v)}},$i=function(v,T){try{js(t.removed,{attribute:T.getAttributeNode(v),from:T})}catch{js(t.removed,{attribute:null,from:T})}if(T.removeAttribute(v),v==="is")if(Ss||El)try{Xt(T)}catch{}else try{T.setAttribute(v,"")}catch{}},Wv=function(v){let T=null,R=null;if(up)v="<remove></remove>"+v;else{const xe=Ul(v,/^[\r\n\t ]+/);R=xe&&xe[0]}fa==="application/xhtml+xml"&&Ls===vn&&(v='<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>'+v+"</body></html>");const be=L?L.createHTML(v):v;if(Ls===vn)try{T=new f().parseFromString(be,fa)}catch{}if(!T||!T.documentElement){T=F.createDocument(Ls,"template",null);try{T.documentElement.innerHTML=gp?q:be}catch{}}const Ne=T.body||T.documentElement;return v&&R&&Ne.insertBefore(n.createTextNode(R),Ne.childNodes[0]||null),Ls===vn?Q.call(T,wi?"html":"body")[0]:wi?T.documentElement:Ne},Yv=function(v){return j.call(v.ownerDocument||v,v,c.SHOW_ELEMENT|c.SHOW_COMMENT|c.SHOW_TEXT|c.SHOW_PROCESSING_INSTRUCTION|c.SHOW_CDATA_SECTION,null)},vp=function(v){return v instanceof p&&(typeof v.nodeName!="string"||typeof v.textContent!="string"||typeof v.removeChild!="function"||!(v.attributes instanceof d)||typeof v.removeAttribute!="function"||typeof v.setAttribute!="function"||typeof v.namespaceURI!="string"||typeof v.insertBefore!="function"||typeof v.hasChildNodes!="function")},Qv=function(v){return typeof r=="function"&&v instanceof r};function yn(P,v,T){ka(P,R=>{R.call(t,v,T,As)})}const Zv=function(v){let T=null;if(yn(U.beforeSanitizeElements,v,null),vp(v))return Xt(v),!0;const R=Se(v.nodeName);if(yn(U.uponSanitizeElement,v,{tagName:R,allowedTags:ce}),_l&&v.hasChildNodes()&&!Qv(v.firstElementChild)&&Ue(/<[/\w!]/g,v.innerHTML)&&Ue(/<[/\w!]/g,v.textContent)||v.nodeType===Os.progressingInstruction||_l&&v.nodeType===Os.comment&&Ue(/<[/\w]/g,v.data))return Xt(v),!0;if(!(me.tagCheck instanceof Function&&me.tagCheck(R))&&(!ce[R]||yi[R])){if(!yi[R]&&Jv(R)&&(ne.tagNameCheck instanceof RegExp&&Ue(ne.tagNameCheck,R)||ne.tagNameCheck instanceof Function&&ne.tagNameCheck(R)))return!1;if(pp&&!Zt[R]){const be=E(v)||v.parentNode,Ne=$(v)||v.childNodes;if(Ne&&be){const xe=Ne.length;for(let lt=xe-1;lt>=0;--lt){const wn=w(Ne[lt],!0);wn.__removalCount=(v.__removalCount||0)+1,be.insertBefore(wn,k(v))}}}return Xt(v),!0}return v instanceof l&&!aA(v)||(R==="noscript"||R==="noembed"||R==="noframes")&&Ue(/<\/no(script|embed|frames)/i,v.innerHTML)?(Xt(v),!0):(bn&&v.nodeType===Os.text&&(T=v.textContent,ka([x,D,M],be=>{T=Ps(T,be," ")}),v.textContent!==T&&(js(t.removed,{element:v.cloneNode()}),v.textContent=T)),yn(U.afterSanitizeElements,v,null),!1)},Xv=function(v,T,R){if(Ov&&(T==="id"||T==="name")&&(R in n||R in oA))return!1;if(!(Is&&!B[T]&&Ue(pe,T))){if(!(xs&&Ue(et,T))){if(!(me.attributeCheck instanceof Function&&me.attributeCheck(T,v))){if(!Ee[T]||B[T]){if(!(Jv(v)&&(ne.tagNameCheck instanceof RegExp&&Ue(ne.tagNameCheck,v)||ne.tagNameCheck instanceof Function&&ne.tagNameCheck(v))&&(ne.attributeNameCheck instanceof RegExp&&Ue(ne.attributeNameCheck,T)||ne.attributeNameCheck instanceof Function&&ne.attributeNameCheck(T,v))||T==="is"&&ne.allowCustomizedBuiltInElements&&(ne.tagNameCheck instanceof RegExp&&Ue(ne.tagNameCheck,R)||ne.tagNameCheck instanceof Function&&ne.tagNameCheck(R))))return!1}else if(!fp[T]){if(!Ue(Yt,Ps(R,kt,""))){if(!((T==="src"||T==="xlink:href"||T==="href")&&v!=="script"&&Gy(R,"data:")===0&&Fv[v])){if(!(ua&&!Ue(tt,Ps(R,kt,"")))){if(R)return!1}}}}}}}return!0},Jv=function(v){return v!=="annotation-xml"&&Ul(v,hn)},ey=function(v){yn(U.beforeSanitizeAttributes,v,null);const{attributes:T}=v;if(!T||vp(v))return;const R={attrName:"",attrValue:"",keepAttr:!0,allowedAttributes:Ee,forceKeepAttr:void 0};let be=T.length;for(;be--;){const Ne=T[be],{name:xe,namespaceURI:lt,value:wn}=Ne,Cs=Se(xe),yp=wn;let Re=xe==="value"?yp:zy(yp);if(R.attrName=Cs,R.attrValue=Re,R.keepAttr=!0,R.forceKeepAttr=void 0,yn(U.uponSanitizeAttribute,v,R),Re=R.attrValue,Hv&&(Cs==="id"||Cs==="name")&&($i(xe,v),Re=eA+Re),_l&&Ue(/((--!?|])>)|<\/(style|title|textarea)/i,Re)){$i(xe,v);continue}if(Cs==="attributename"&&Ul(Re,"href")){$i(xe,v);continue}if(R.forceKeepAttr)continue;if(!R.keepAttr){$i(xe,v);continue}if(!pa&&Ue(/\/>/i,Re)){$i(xe,v);continue}bn&&ka([x,D,M],ny=>{Re=Ps(Re,ny," ")});const ty=Se(v.nodeName);if(!Xv(ty,Cs,Re)){$i(xe,v);continue}if(L&&typeof g=="object"&&typeof g.getAttributeType=="function"&&!lt)switch(g.getAttributeType(ty,Cs)){case"TrustedHTML":{Re=L.createHTML(Re);break}case"TrustedScriptURL":{Re=L.createScriptURL(Re);break}}if(Re!==yp)try{lt?v.setAttributeNS(lt,xe,Re):v.setAttribute(xe,Re),vp(v)?Xt(v):Np(t.removed)}catch{$i(xe,v)}}yn(U.afterSanitizeAttributes,v,null)},rA=function P(v){let T=null;const R=Yv(v);for(yn(U.beforeSanitizeShadowDOM,v,null);T=R.nextNode();)yn(U.uponSanitizeShadowNode,T,null),Zv(T),ey(T),T.content instanceof o&&P(T.content);yn(U.afterSanitizeShadowDOM,v,null)};return t.sanitize=function(P){let v=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},T=null,R=null,be=null,Ne=null;if(gp=!P,gp&&(P="<!-->"),typeof P!="string"&&!Qv(P))if(typeof P.toString=="function"){if(P=P.toString(),typeof P!="string")throw qs("dirty is not a string, aborting")}else throw qs("toString is not a function");if(!t.isSupported)return P;if(dp||bp(v),t.removed=[],typeof P=="string"&&(ma=!1),ma){if(P.nodeName){const wn=Se(P.nodeName);if(!ce[wn]||yi[wn])throw qs("root node is forbidden and cannot be sanitized in-place")}}else if(P instanceof r)T=Wv("<!---->"),R=T.ownerDocument.importNode(P,!0),R.nodeType===Os.element&&R.nodeName==="BODY"||R.nodeName==="HTML"?T=R:T.appendChild(R);else{if(!Ss&&!bn&&!wi&&P.indexOf("<")===-1)return L&&xl?L.createHTML(P):P;if(T=Wv(P),!T)return Ss?null:xl?q:""}T&&up&&Xt(T.firstChild);const xe=Yv(ma?P:T);for(;be=xe.nextNode();)Zv(be),ey(be),be.content instanceof o&&rA(be.content);if(ma)return P;if(Ss){if(El)for(Ne=te.call(T.ownerDocument);T.firstChild;)Ne.appendChild(T.firstChild);else Ne=T;return(Ee.shadowroot||Ee.shadowrootmode)&&(Ne=S.call(i,Ne,!0)),Ne}let lt=wi?T.outerHTML:T.innerHTML;return wi&&ce["!doctype"]&&T.ownerDocument&&T.ownerDocument.doctype&&T.ownerDocument.doctype.name&&Ue(zp,T.ownerDocument.doctype.name)&&(lt="<!DOCTYPE "+T.ownerDocument.doctype.name+`>
`+lt),bn&&ka([x,D,M],wn=>{lt=Ps(lt,wn," ")}),L&&xl?L.createHTML(lt):lt},t.setConfig=function(){let P=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};bp(P),dp=!0},t.clearConfig=function(){As=null,dp=!1},t.isValidAttribute=function(P,v,T){As||bp({});const R=Se(P),be=Se(v);return Xv(R,be,T)},t.addHook=function(P,v){typeof v=="function"&&js(U[P],v)},t.removeHook=function(P,v){if(v!==void 0){const T=Fy(U[P],v);return T===-1?void 0:Uy(U[P],T,1)[0]}return Np(U[P])},t.removeHooks=function(P){U[P]=[]},t.removeAllHooks=function(){U=Kp()},t}var xa=Wp();const Wl="chaotic_";function nt(e){try{return localStorage.getItem(Wl+e)}catch{return null}}function pt(e,t){try{localStorage.setItem(Wl+e,t)}catch{}}function Mt(e){try{localStorage.removeItem(Wl+e)}catch{}}function Yl(){return nt("token")}function aw(e){e?pt("token",e):Mt("token")}function rw(){return nt("theme")}function lw(e){pt("theme",e)}function Yp(){return nt("last_project")}function Ql(e){pt("last_project",e)}function cw(){return nt("onboarding_complete")==="true"}function dw(){pt("onboarding_complete","true")}function uw(){Mt("onboarding_complete")}function pw(e){return e?nt(`issues_filters_${e}`):null}function mw(e,t){e&&(t?pt(`issues_filters_${e}`,t):Mt(`issues_filters_${e}`))}function Qp(e){return nt(`comment_draft_${e}`)}function Ia(e,t){t?pt(`comment_draft_${e}`,t):Mt(`comment_draft_${e}`)}function Zp(e){try{const t=JSON.parse(e);return t&&typeof t=="object"&&typeof t.draft=="string"?t:null}catch{return null}}function ki(e){const t=nt(`description_draft_${e}`);if(!t)return null;const n=Zp(t);return n?n.draft:t}function Xp(e){const t=nt(`description_draft_${e}`);if(!t)return null;const n=Zp(t);return n&&typeof n.basedOn=="string"?n.basedOn:null}function $n(e,t,n=""){t?pt(`description_draft_${e}`,JSON.stringify({draft:t,basedOn:n})):Mt(`description_draft_${e}`)}function Jp(e){try{const t=JSON.parse(e);return t&&typeof t=="object"&&t.draft&&typeof t.draft=="object"?t:null}catch{return null}}function em(e){var n;const t=nt(`document_draft_${e}`);return t?((n=Jp(t))==null?void 0:n.draft)??null:null}function fw(e){const t=nt(`document_draft_${e}`);if(!t)return null;const n=Jp(t);return n&&n.basedOn&&typeof n.basedOn=="object"?n.basedOn:null}function Sa(e,t,n=null){t&&(t.title||t.content||t.icon)?pt(`document_draft_${e}`,JSON.stringify({draft:t,basedOn:n})):Mt(`document_draft_${e}`)}function gw(){return{title:nt("create_issue_title"),description:nt("create_issue_description")}}function tm(e,t){e?pt("create_issue_title",e):Mt("create_issue_title"),t?pt("create_issue_description",t):Mt("create_issue_description")}function hw(){Mt("create_issue_title"),Mt("create_issue_description")}function bw(){return nt("doc_view_mode")}function vw(e){pt("doc_view_mode",e)}function yw(){return nt("composer_mode")==="markdown"?"markdown":"rich"}function nm(e){pt("composer_mode",e==="markdown"?"markdown":"rich")}const ww="chaotic-boot-cache",Zl="snapshot",Xl="last",im=1,$w=336*60*60*1e3,kw=250;let zn=null;function _w(){return zn||(zn=new Promise((e,t)=>{var i;let n;try{n=(i=globalThis.indexedDB)==null?void 0:i.open(ww,1)}catch(s){t(s);return}if(!n){t(new Error("IndexedDB unavailable"));return}n.onupgradeneeded=()=>n.result.createObjectStore(Zl),n.onsuccess=()=>{const s=n.result;s.onversionchange=()=>{s.close(),zn=null},e(s)},n.onerror=()=>t(n.error),n.onblocked=()=>t(new Error("IndexedDB blocked"))}),zn.catch(()=>{zn=null}),zn)}function Jl(e,t){return _w().then(n=>new Promise((i,s)=>{const o=n.transaction(Zl,e),a=t(o.objectStore(Zl));o.oncomplete=()=>i(a==null?void 0:a.result),o.onerror=()=>s(o.error),o.onabort=()=>s(o.error)}))}function sm(e){var t;try{const n=String(e).split(".")[1];if(!n)return null;const i=atob(n.replace(/-/g,"+").replace(/_/g,"/")),s=(t=JSON.parse(i))==null?void 0:t.sub;return typeof s=="string"&&s?s:null}catch{return null}}function Ew(e){if(!e)return Promise.resolve(null);const t=Jl("readonly",i=>i.get(Xl)).then(i=>!i||i.version!==im||i.userId!==e||!(Date.now()-i.savedAt<$w)?null:i).catch(()=>null),n=new Promise(i=>setTimeout(()=>i(null),kw));return Promise.race([t,n])}function xw(e,t){if(!e)return Promise.resolve();const n={...t,version:im,userId:e,savedAt:Date.now()};return Jl("readwrite",i=>i.put(n,Xl)).then(()=>{},()=>{})}function ec(){return Jl("readwrite",e=>e.delete(Xl)).then(()=>{},()=>{})}const Hs=/^[0-9a-f-]{36}$/,Iw=/^\/api\/attachments\/([0-9a-f-]{36})\/content$/;function om(e){if(typeof e!="string"||e==="")return null;const t=window.location.origin;let n;try{n=new URL(e,t)}catch{return null}if(n.origin!==t||n.search!==""||n.hash!==""||n.username||n.password)return null;const i=Iw.exec(n.pathname);return i?i[1]:null}function Sw(e){for(const t of e.querySelectorAll("img[src]")){const n=om(t.getAttribute("src"));n&&(t.removeAttribute("src"),t.removeAttribute("srcset"),t.setAttribute("data-attachment-id",n),t.classList.add("attachment-inline"),!t.closest("a[href]")&&(t.setAttribute("data-action","open-attachment"),t.setAttribute("tabindex","0"),t.setAttribute("role","button"),t.setAttribute("aria-label",`View ${t.getAttribute("alt")||"image"}`)))}for(const t of e.querySelectorAll("a[href]")){const n=om(t.getAttribute("href"));n&&(t.setAttribute("data-attachment-ref",n),t.setAttribute("data-action","open-attachment"),t.classList.add("attachment-link"))}}const am="/api";class Tw{constructor(){this.token=Yl()}setToken(t){this.token=t,aw(t)}getToken(){return this.token}async request(t,n,i=null,{headers:s=null}={}){const o={"Content-Type":"application/json","X-Chaotic-Interactive":"1"};this.token&&(o.Authorization=`Bearer ${this.token}`),s&&Object.assign(o,s);const a={method:t,headers:o},r=typeof Blob<"u"&&i instanceof Blob;r&&(o["Content-Type"]=i.type||"application/octet-stream"),i&&(t==="POST"||t==="PATCH"||t==="PUT")&&(a.body=r?i:JSON.stringify(i));let l;try{l=await fetch(`${am}${n}`,a)}catch(d){const p=new Error("Network error - check your connection");throw p.isNetworkError=!0,p.cause=d,p}if(l.status===204)return null;let c;try{c=await l.json()}catch{const d=l.headers.get("content-type")||"unknown";throw l.ok?new Error(`Invalid response from server (expected JSON, got ${d})`):new Error(`Request failed (${l.status})`)}if(!l.ok){let d;typeof c.detail=="string"?d=c.detail:c.detail&&typeof c.detail=="object"&&c.detail.message?d=c.detail.message:d="An error occurred";const p=new Error(d);throw p.status=l.status,p.detail=c.detail,p}return c}async signup(t,n,i){return this.request("POST","/auth/signup",{name:t,email:n,password:i})}async login(t,n){const i=await this.request("POST","/auth/login",{email:t,password:n,client:"web"});return this.setToken(i.access_token),i}async getMe(){return this.request("GET","/auth/me")}async requestEmailVerification(){return this.request("POST","/auth/email-verification")}async confirmEmailVerification(t){return this.request("POST","/auth/email-verification/confirm",{code:t})}async changePassword(t,n){return this.request("POST","/auth/password",{current_password:t,new_password:n})}async getOAuthRequest(t){return this.request("GET",`/oauth/requests/${encodeURIComponent(t)}`)}async approveOAuthRequest(t,n){return this.request("POST",`/oauth/requests/${encodeURIComponent(t)}/approve`,n)}async denyOAuthRequest(t){return this.request("POST",`/oauth/requests/${encodeURIComponent(t)}/deny`,{})}logout(){this.setToken(null),ec()}async getUser(t){return this.request("GET",`/users/${t}`)}async updateMe(t){return this.request("PATCH","/users/me",t)}async uploadAvatar(t){return this.request("PUT","/users/me/avatar",t)}async deleteAvatar(){return this.request("DELETE","/users/me/avatar")}async uploadAgentAvatar(t,n){return this.request("PUT",`/agents/${t}/avatar`,n)}async deleteAgentAvatar(t){return this.request("DELETE",`/agents/${t}/avatar`)}async createTeam(t){return this.request("POST","/teams",t)}async getMyTeams(){return this.request("GET","/teams")}async getTeam(t){return this.request("GET",`/teams/${t}`)}async updateTeam(t,n){return this.request("PATCH",`/teams/${t}`,n)}async deleteTeam(t){return this.request("DELETE",`/teams/${t}`)}async getTeamMembers(t){return this.request("GET",`/teams/${t}/members`)}async updateMemberRole(t,n,i){return this.request("PATCH",`/teams/${t}/members/${n}`,{role:i})}async removeMember(t,n){return this.request("DELETE",`/teams/${t}/members/${n}`)}async createInvitation(t,n,i="member"){return this.request("POST",`/teams/${t}/invitations`,{email:n,role:i})}async getTeamInvitations(t){return this.request("GET",`/teams/${t}/invitations`)}async getInvitation(t){return this.request("GET",`/teams/invitations/${encodeURIComponent(t)}`)}async acceptInvitation(t,n){const i=`/teams/invitations/${encodeURIComponent(t)}/accept`;return n===void 0?this.request("POST",i):this.request("POST",i,{code:n})}async deleteInvitation(t,n){return this.request("DELETE",`/teams/${t}/invitations/${n}`)}async issueInvitationVerificationCode(t,n){return this.request("POST",`/teams/${t}/invitations/${encodeURIComponent(n)}/verification-code`)}async createProject(t,n){return this.request("POST",`/teams/${t}/projects`,n)}async getProjects(t){return this.request("GET",`/teams/${t}/projects`)}async getProject(t){return this.request("GET",`/projects/${t}`)}async updateProject(t,n){return this.request("PATCH",`/projects/${t}`,n)}async deleteProject(t){return this.request("DELETE",`/projects/${t}`)}async createIssue(t,n){return this.request("POST",`/projects/${t}/issues`,n)}async getIssues(t={}){const n=new URLSearchParams;return Object.entries(t).forEach(([i,s])=>{s==null||s===""||(Array.isArray(s)?s.forEach(o=>n.append(i,o)):n.append(i,s))}),this.request("GET",`/issues?${n.toString()}`)}async queryIssues({projectId:t=null,teamId:n=null,where:i=null,filter:s=null,order:o=null,skip:a=0,limit:r=100}={}){let l;if(t)l=`/projects/${encodeURIComponent(t)}/issues/query`;else if(n)l=`/teams/${encodeURIComponent(n)}/issues/query`;else throw new Error("queryIssues needs a projectId or a teamId");const c=new URLSearchParams;return i!=null&&i!==""&&c.set("where",i),s&&c.set("filter",typeof s=="string"?s:JSON.stringify(s)),o&&c.set("order",o),c.set("skip",String(a)),c.set("limit",String(r)),this.request("GET",`${l}?${c.toString()}`)}async searchIssues(t,n,i=null,s=0,o=50){let a=`/issues/search?team_id=${t}&q=${encodeURIComponent(n)}&skip=${s}&limit=${o}`;return i&&(a+=`&project_id=${i}`),this.request("GET",a)}async getTeamIssues(t,n={}){const i=new URLSearchParams({team_id:t});return Object.entries(n).forEach(([s,o])=>{o==null||o===""||(Array.isArray(o)?o.forEach(a=>i.append(s,a)):i.append(s,o))}),this.request("GET",`/issues?${i.toString()}`)}async getIssue(t){return this.request("GET",`/issues/${t}`)}async getIssueByIdentifier(t){return this.request("GET",`/issues/identifier/${t}`)}async updateIssue(t,n){return this.request("PATCH",`/issues/${t}`,n)}async deleteIssue(t){return this.request("DELETE",`/issues/${t}`)}async getIssueDescriptionRevisions(t){return this.request("GET",`/issues/${t}/description-revisions`)}async getIssueDescriptionRevision(t,n){return this.request("GET",`/issues/${t}/description-revisions/${n}`)}async createComment(t,n){return this.request("POST",`/issues/${t}/comments`,{content:n})}async getComments(t){return this.request("GET",`/issues/${t}/comments`)}async updateComment(t,n,i){return this.request("PATCH",`/issues/${t}/comments/${n}`,{content:i})}async deleteComment(t,n){return this.request("DELETE",`/issues/${t}/comments/${n}`)}async getActivities(t,n=0,i=50){return this.request("GET",`/issues/${t}/activities?skip=${n}&limit=${i}`)}async getTeamActivities(t,n=0,i=20,{projectId:s}={}){let o=`/issues/activities?team_id=${t}&skip=${n}&limit=${i}`;return s&&(o+=`&project_id=${s}`),this.request("GET",o)}async getProjectEpicProgress(t){return this.request("GET",`/projects/${t}/epics`)}async getEpicOverview(t,{activitySkip:n=0,activityLimit:i=50}={}){const s=new URLSearchParams({activity_skip:n,activity_limit:i});return this.request("GET",`/issues/${t}/epic-overview?${s.toString()}`)}async getTeamEpicProgress(t){return this.request("GET",`/teams/${t}/epics`)}async getSubIssues(t){return this.request("GET",`/issues/${t}/sub-issues`)}async getRelations(t){return this.request("GET",`/issues/${t}/relations`)}async createRelation(t,n,i="blocks"){return this.request("POST",`/issues/${t}/relations`,{related_issue_id:n,relation_type:i})}async deleteRelation(t,n){return this.request("DELETE",`/issues/${t}/relations/${n}`)}async getAttachments(t){return this.request("GET",`/issues/${t}/attachments`)}async uploadAttachment(t,n,{idempotencyKey:i}={}){const s=encodeURIComponent(n.name||"file"),o=i?{"Idempotency-Key":i}:null;return this.request("POST",`/issues/${t}/attachments?filename=${s}`,n,{headers:o})}async deleteAttachment(t){return this.request("DELETE",`/attachments/${encodeURIComponent(t)}`)}async fetchAttachmentContent(t){if(!Hs.test(t))throw new Error("Not an attachment id");const n={};this.token&&(n.Authorization=`Bearer ${this.token}`);let i;try{i=await fetch(`${am}/attachments/${t}/content`,{headers:n,credentials:"same-origin",redirect:"error"})}catch(s){const o=new Error("Network error - check your connection");throw o.isNetworkError=!0,o.cause=s,o}if(!i.ok){let s=null;try{s=(await i.json()).detail}catch{}const o=typeof s=="string"?s:(s==null?void 0:s.message)||`Request failed (${i.status})`,a=new Error(o);throw a.status=i.status,a.detail=s,a}return i.blob()}async getSprints(t,n=null){let i=`/projects/${t}/sprints`;return n&&(i+=`?sprint_status=${n}`),this.request("GET",i)}async getSprint(t){return this.request("GET",`/sprints/${t}`)}async updateSprint(t,n){return this.request("PATCH",`/sprints/${t}`,n)}async closeSprint(t){return this.request("POST",`/sprints/${t}/close`)}async getCurrentSprint(t){return this.request("GET",`/sprints/current?project_id=${t}`)}async getSprintTransactions(t){return this.request("GET",`/sprints/${t}/transactions`)}async createRitual(t,n){return this.request("POST",`/projects/${t}/rituals`,n)}async getRituals(t){return this.request("GET",`/projects/${t}/rituals`)}async getRitual(t){return this.request("GET",`/rituals/${t}`)}async updateRitual(t,n){return this.request("PATCH",`/rituals/${t}`,n)}async deleteRitual(t){return this.request("DELETE",`/rituals/${t}`)}async getLimboStatus(t){return this.request("GET",`/rituals/limbo?project_id=${t}`)}attestationBody(t,n){const i={};return t&&(i.note=t),n&&n.document_id&&(i.document_id=n.document_id),n&&n.url&&(i.url=n.url),i}async attestRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/attest?project_id=${n}`,this.attestationBody(i,s))}async approveAttestation(t,n){return this.request("POST",`/rituals/${t}/approve?project_id=${n}`,{})}async completeGateRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/complete?project_id=${n}`,this.attestationBody(i,s))}async getRitualGroups(t){return this.request("GET",`/rituals/groups?project_id=${t}`)}async createRitualGroup(t,n){return this.request("POST",`/rituals/groups?project_id=${t}`,n)}async updateRitualGroup(t,n){return this.request("PATCH",`/rituals/groups/${t}`,n)}async deleteRitualGroup(t){return this.request("DELETE",`/rituals/groups/${t}`)}async getTicketRitualsStatus(t){return this.request("GET",`/rituals/issue/${t}/pending`)}async attestTicketRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/attest-issue/${n}`,this.attestationBody(i,s))}async completeTicketGateRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/complete-issue/${n}`,this.attestationBody(i,s))}async approveTicketRitual(t,n){return this.request("POST",`/rituals/${t}/approve-issue/${n}`,{})}async rejectTicketRitual(t,n,i){return this.request("POST",`/rituals/${t}/reject-issue/${n}`,{note:i})}async createDocument(t,n){return this.request("POST",`/teams/${t}/documents`,n)}async getDocuments(t,n=null,i=null,s=null,o=null){let a=`/teams/${t}/documents`;const r=[];return n&&r.push(`project_id=${n}`),s&&r.push(`sprint_id=${s}`),i&&r.push(`search=${encodeURIComponent(i)}`),o&&r.push(`limit=${encodeURIComponent(o)}`),r.length&&(a+=`?${r.join("&")}`),this.request("GET",a)}async getDocument(t){return this.request("GET",`/documents/${encodeURIComponent(t)}`)}async updateDocument(t,n){return this.request("PATCH",`/documents/${encodeURIComponent(t)}`,n)}async deleteDocument(t){return this.request("DELETE",`/documents/${encodeURIComponent(t)}`)}async getDocumentRevisions(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/revisions`)}async getDocumentRevision(t,n){return this.request("GET",`/documents/${encodeURIComponent(t)}/revisions/${n}`)}async getDocumentIssues(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/issues`)}async linkDocumentToIssue(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/issues/${n}`)}async unlinkDocumentFromIssue(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/issues/${n}`)}async getIssueDocuments(t){return this.request("GET",`/issues/${t}/documents`)}async getDocumentComments(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/comments`)}async createDocumentComment(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/comments`,{content:n})}async updateDocumentComment(t,n,i){return this.request("PATCH",`/documents/${encodeURIComponent(t)}/comments/${n}`,{content:i})}async deleteDocumentComment(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/comments/${n}`)}async getDocumentLabels(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/labels`)}async addLabelToDocument(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/labels/${n}`)}async removeLabelFromDocument(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/labels/${n}`)}async createLabel(t,n){return this.request("POST",`/teams/${t}/labels`,n)}async getLabels(t){return this.request("GET",`/teams/${t}/labels`)}async getLabel(t){return this.request("GET",`/labels/${t}`)}async updateLabel(t,n){return this.request("PATCH",`/labels/${t}`,n)}async deleteLabel(t){return this.request("DELETE",`/labels/${t}`)}async createApiKey(t){return this.request("POST","/api-keys",{name:t})}async getApiKeys(){return this.request("GET","/api-keys")}async revokeApiKey(t){return this.request("DELETE",`/api-keys/${t}`)}async getConnections(){return this.request("GET","/oauth/connections")}async revokeConnection(t){return this.request("DELETE",`/oauth/connections/${encodeURIComponent(t)}`)}async getPushDevices(){return this.request("GET","/push/devices")}async deletePushDevice(t){return this.request("DELETE",`/push/devices/${encodeURIComponent(t)}`)}async createTeamAgent(t,n,i=null,s=!1){const o={name:n,avatar_url:i};return s&&(o.can_register=!0),this.request("POST",`/teams/${t}/agents`,o)}async createProjectAgent(t,n,i=null,s=!1){const o={name:n,avatar_url:i};return s&&(o.can_register=!0),this.request("POST",`/projects/${t}/agents`,o)}async getTeamRoster(t,{includeIdle:n=!1}={}){const i=n?"?include_idle=true":"";return this.request("GET",`/teams/${t}/roster${i}`)}async getTeamAgents(t){return this.request("GET",`/teams/${t}/agents`)}async getAgent(t){return this.request("GET",`/agents/${t}`)}async updateAgent(t,n){return this.request("PATCH",`/agents/${t}`,n)}async deleteAgent(t){return this.request("DELETE",`/agents/${t}`)}async createAgentKey(t){return this.request("POST",`/agents/${t}/keys`)}async getAgentKeys(t){return this.request("GET",`/agents/${encodeURIComponent(t)}/keys`)}async getInbox(t,{unread:n=!1,kinds:i=null,includeArchived:s=!1,skip:o=0,limit:a=50}={}){const r=new URLSearchParams({team_id:t,skip:o,limit:a});n&&r.set("unread","true"),s&&r.set("include_archived","true");for(const l of i||[])r.append("kind",l);return this.request("GET",`/inbox?${r.toString()}`)}async getInboxUnreadCount(t){return this.request("GET",`/inbox/unread-count?team_id=${t}`)}async markInboxRead(t){return this.request("POST",`/inbox/${t}/read`,{})}async archiveInbox(t){return this.request("POST",`/inbox/${t}/archive`,{})}async markAllInboxRead(t){return this.request("POST",`/inbox/mark-all-read?team_id=${t}`,{})}}const h=new Tw;function ze(e){return e?e.replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase()):""}function je(e){return e?e==="no_priority"?"No Priority":e.replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase()):""}function Te(e){if(!e)return"";const t=new Date(e);return isNaN(t.getTime())?"":t.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}function ie(e){if(typeof e!="string"||!/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(e))return"#888888";if(e.length===4){const[,t,n,i]=e;return`#${t}${t}${n}${n}${i}${i}`}return e}function u(e){if(!e)return"";const t={"&":"&amp;","<":"&lt;",">":"&gt;"};return String(e).replace(/[&<>]/g,n=>t[n])}function m(e){return u(e).replace(/'/g,"&#39;").replace(/"/g,"&quot;")}function Lw(e,t=300){let n;const i=function(...s){clearTimeout(n),n=setTimeout(()=>e.apply(this,s),t)};return i.cancel=function(){clearTimeout(n)},i}function Pe(e){if(!e)return"";const t=new Date(e);if(isNaN(t.getTime()))return"";const i=new Date-t;if(i<0)return"in the future";const s=Math.floor(i/6e4),o=Math.floor(i/36e5),a=Math.floor(i/864e5);return s<1?"just now":s<60?`${s}m ago`:o<24?`${o}h ago`:a<7?`${a}d ago`:t.toLocaleDateString()}function Ve(e){return{task:"Task",bug:"Bug",feature:"Feature",chore:"Chore",docs:"Docs",tech_debt:"Tech Debt",refactor:"Refactor",epic:"Epic"}[e]||"Task"}const tc=/^\/api\/avatars\/[0-9a-f]{64}$/,Aw=/^data:image\/(?:png|jpeg|webp|gif);base64,/;function nc(e){return typeof e=="string"&&(e.startsWith("https://")||Aw.test(e)||tc.test(e))}function rm(e){return typeof e!="string"||!e?null:nc(e)?e:/^[a-z][a-z0-9+.-]*:[\\/]{2}/i.test(e)||/^data:/i.test(e)||/^[\\/]/.test(e)?null:e}function mt(e,t="avatar-small"){const n=(e==null?void 0:e.name)||(e==null?void 0:e.email)||"User",i=rm(e==null?void 0:e.avatar_url);return i?nc(i)?`<img class="${t} avatar-img" src="${m(i)}" alt="${m(n)}">`:`<div class="${t} avatar-emoji">${u(i)}</div>`:`<div class="${t}">${n.charAt(0).toUpperCase()}</div>`}function lm(e,t=null){if(!e)return"";const n=t?`AI agent of ${t}`:"AI agent";return`<span class="badge badge-agent" title="${m(n)}">agent</span>`}function Ta(e){if(e!=null&&e.is_agent&&(e==null?void 0:e.kind)==="session"){const t=e.registered_by_name,n=t?`session · via ${t}`:"session",i=e.owner_name?`AI session identity of ${e.owner_name}`:"AI session identity";return`<span class="badge badge-agent" title="${m(i)}">${u(n)}</span>`}return lm(e==null?void 0:e.is_agent,e==null?void 0:e.owner_name)}const Cw=7,ic=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value"),cm=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"selectedIndex"),Bw='<svg class="picker-chevron" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>',Dw='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';let dm=!1;function Mw(){dm||(dm=!0,Object.defineProperty(HTMLSelectElement.prototype,"value",{...ic,set(e){var t;ic.set.call(this,e),(t=this._picker)==null||t.sync()}}),Object.defineProperty(HTMLSelectElement.prototype,"selectedIndex",{...cm,set(e){var t;cm.set.call(this,e),(t=this._picker)==null||t.sync()}}))}let ye=null,Rw=0;function sc({restoreFocus:e=!0}={}){return ye?(ye.close(e),!0):!1}function jw(e,{returnFocus:t=!1}={}){var i;const n=(i=e==null?void 0:e._picker)==null?void 0:i.button;if(!n||n.disabled||!n.isConnected||typeof n.checkVisibility=="function"&&!n.checkVisibility({visibilityProperty:!0}))return!1;if((ye==null?void 0:ye.select)!==e){const s=document.activeElement;oc(e,n,t?s&&s!==document.body?s:null:void 0)}return!0}function Pw(e=document){e.querySelectorAll("select[data-picker]").forEach(um)}function um(e){var i;if(!e||e._picker)return((i=e==null?void 0:e._picker)==null?void 0:i.button)||null;const t=document.createElement("button");t.type="button",t.className="picker-btn",t.setAttribute("aria-haspopup","listbox"),t.setAttribute("aria-expanded","false"),e.id&&(t.dataset.pickerFor=e.id),t.innerHTML=`<span class="picker-label"></span>${Bw}`,e.classList.add("picker-native"),e.setAttribute("aria-hidden","true"),e.tabIndex=-1,e.insertAdjacentElement("afterend",t);const n=()=>{pm(e,t),(ye==null?void 0:ye.select)===e&&ye.refresh()};return e._picker={button:t,sync:n},Mw(),e.addEventListener("change",n),typeof MutationObserver<"u"&&new MutationObserver(n).observe(e,{childList:!0,subtree:!0,characterData:!0,attributes:!0,attributeFilter:["disabled","selected","hidden"]}),t.addEventListener("click",s=>{s.preventDefault(),(ye==null?void 0:ye.select)===e?sc():oc(e,t)}),t.addEventListener("keydown",s=>{s.metaKey||s.ctrlKey||s.altKey||(["ArrowDown","ArrowUp","Enter"," "].includes(s.key)?(s.preventDefault(),s.stopPropagation(),(ye==null?void 0:ye.select)!==e&&oc(e,t)):s.key.length===1&&e.dataset.pickerKeys!=="pass"&&s.stopPropagation())}),n(),t}function pm(e,t){const n=e.options[e.selectedIndex],i=n?n.textContent.trim():"",s=(n==null?void 0:n.dataset.hint)||"",o=t.querySelector(".picker-label");o.textContent=i,s&&o.insertAdjacentHTML("afterbegin",`<span class="picker-label-hint">${u(s)}</span>`),t.disabled=e.disabled,t.title=i;const a=e.getAttribute("aria-label");a&&t.setAttribute("aria-label",i?`${a}: ${i}`:a)}function mm(e){return[...e.options].filter(t=>!t.hidden).map(t=>({value:t.value,text:t.textContent.trim(),hint:t.dataset.hint||"",disabled:t.disabled}))}function qw(){const e=t=>{t.preventDefault(),t.stopPropagation()};document.addEventListener("click",e,{capture:!0,once:!0}),setTimeout(()=>document.removeEventListener("click",e,!0),1e3)}function oc(e,t,n){sc({restoreFocus:!1});const i=mm(e),s=`picker-list-${++Rw}`,o=i.length>=Cw,a=e.getAttribute("aria-label")||"Options",r=document.createElement("div");r.className="picker-popover",r.tabIndex=-1,r.innerHTML=`
        ${o?`<input type="text" class="picker-search" placeholder="Filter…" aria-label="Filter ${m(a)}"
            role="combobox" aria-expanded="true" aria-controls="${s}" aria-autocomplete="list" autocomplete="off" spellcheck="false">`:""}
        <ul class="picker-list" role="listbox" id="${s}" tabindex="-1" aria-label="${m(a)}"></ul>
    `,document.body.appendChild(r);const l=r.querySelector(".picker-list"),c=r.querySelector(".picker-search"),d=x=>Math.max(0,x.findIndex(D=>!D.disabled));let p=i.findIndex(x=>x.value===e.value&&!x.disabled);p===-1&&(p=d(i));let f=i;const g=()=>{var D;l.innerHTML=f.length?f.map((M,pe)=>`
                <li role="option" id="${s}-${pe}" class="picker-option${pe===p?" active":""}${M.disabled?" disabled":""}"
                    data-index="${pe}" data-value="${m(M.value)}"
                    aria-selected="${M.value===e.value?"true":"false"}"${M.disabled?' aria-disabled="true"':""}>
                    <span class="picker-option-text">${u(M.text)}</span>
                    ${M.hint?`<span class="picker-option-hint">${u(M.hint)}</span>`:""}
                    ${M.value===e.value?`<span class="picker-check">${Dw}</span>`:""}
                </li>`).join(""):'<li class="picker-empty" role="presentation">No matches</li>';const x=l.querySelector(".picker-option.active");x?(c||l).setAttribute("aria-activedescendant",x.id):(c||l).removeAttribute("aria-activedescendant"),(D=x==null?void 0:x.scrollIntoView)==null||D.call(x,{block:"nearest"})},b=()=>{var Yt,ce;const x=l.scrollTop,D=t.getBoundingClientRect(),M=((Yt=window.visualViewport)==null?void 0:Yt.width)||window.innerWidth,pe=((ce=window.visualViewport)==null?void 0:ce.height)||window.innerHeight;r.style.minWidth=`${Math.min(Math.max(D.width,220),M-16)}px`,r.style.maxHeight="",r.style.top="0px";const et=r.offsetWidth||Math.max(D.width,220),tt=r.offsetHeight;r.style.left=`${Math.max(8,Math.min(D.left,M-et-8))}px`;const kt=pe-D.bottom-12,hn=D.top-12;if(tt>kt&&hn>kt){const re=Math.max(120,hn);r.style.maxHeight=`${re}px`,r.style.top=`${Math.max(8,D.top-4-Math.min(tt,re))}px`}else r.style.maxHeight=`${Math.max(120,kt)}px`,r.style.top=`${D.bottom+4}px`;l.scrollTop=x},w=x=>{if(!x||x.disabled||e.disabled)return;if(![...e.options].some(M=>M.value===x.value&&!M.disabled)){S(!0);return}const D=x.value!==e.value;ic.set.call(e,x.value),pm(e,t),S(!0),D&&e.dispatchEvent(new Event("change",{bubbles:!0}))},y=x=>{let D=p+x;for(;D>=0&&D<f.length&&f[D].disabled;)D+=x;D<0||D>=f.length||(p=D,g())},k=(x,D)=>{let M=x;for(;M>=0&&M<f.length&&f[M].disabled;)M+=D;M>=0&&M<f.length&&(p=M,g())},$=x=>{if(!(x.metaKey||x.ctrlKey))switch(x.stopPropagation(),x.key){case"ArrowDown":x.preventDefault(),y(1);break;case"ArrowUp":x.preventDefault(),y(-1);break;case"Home":c||(x.preventDefault(),k(0,1));break;case"End":c||(x.preventDefault(),k(f.length-1,-1));break;case"PageDown":x.preventDefault(),k(Math.min(f.length-1,p+8),-1);break;case"PageUp":x.preventDefault(),k(Math.max(0,p-8),1);break;case"Enter":x.preventDefault(),w(f[p]);break;case"Escape":x.preventDefault(),S(!0);break;case"Tab":S(!0);break;case" ":c||(x.preventDefault(),w(f[p]));break;default:if(!c&&x.key.length===1&&!x.metaKey&&!x.ctrlKey&&!x.altKey){E=(Date.now()-L<700?E:"")+x.key.toLowerCase(),L=Date.now();const D=f.findIndex(M=>!M.disabled&&M.text.toLowerCase().startsWith(E));D!==-1&&(p=D,g())}}};let E="",L=0;const q=()=>{const x=c.value.trim().toLowerCase();f=x?i.filter(M=>M.text.toLowerCase().includes(x)||M.hint.toLowerCase().includes(x)):i;const D=f.findIndex(M=>M.value===e.value&&!M.disabled);p=!x&&D!==-1?D:d(f),g()},F=x=>{if(r.contains(x.target)||t.contains(x.target))return;const D=t.closest("#modal-overlay");D&&D.contains(x.target)&&!x.target.closest(".modal")&&qw(),S(!1)},j=x=>{(x==null?void 0:x.type)==="scroll"&&x.target instanceof Node&&r.contains(x.target)||b()},te=x=>{x.key!=="Escape"||r.contains(x.target)||(x.preventDefault(),x.stopPropagation(),S(!0))},Q=()=>S(!1);function S(x){var D,M;(ye==null?void 0:ye.popover)===r&&(ye=null,r.remove(),t.setAttribute("aria-expanded","false"),t.classList.remove("open"),t.removeAttribute("aria-controls"),document.removeEventListener("pointerdown",F,!0),document.removeEventListener("keydown",te,!0),window.removeEventListener("popstate",Q),window.removeEventListener("resize",j),window.removeEventListener("scroll",j,!0),x&&(n===void 0?t.focus({preventScroll:!0}):n!=null&&n.isConnected?n.focus({preventScroll:!0}):(M=(D=document.activeElement)==null?void 0:D.blur)==null||M.call(D)))}l.addEventListener("click",x=>{const D=x.target.closest(".picker-option");D&&w(f[Number(D.dataset.index)])}),l.addEventListener("mousemove",x=>{const D=x.target.closest(".picker-option");if(!D)return;const M=Number(D.dataset.index);M!==p&&(p=M,g())}),r.addEventListener("keydown",$),c&&c.addEventListener("input",q),document.addEventListener("pointerdown",F,!0),document.addEventListener("keydown",te,!0),window.addEventListener("popstate",Q),window.addEventListener("resize",j),window.addEventListener("scroll",j,!0),ye={select:e,button:t,popover:r,close:S,refresh:()=>{const x=mm(e);!(x.length===i.length&&x.every((M,pe)=>M.value===i[pe].value&&M.text===i[pe].text&&M.hint===i[pe].hint&&M.disabled===i[pe].disabled))||e.disabled?S(!1):g()}},t.setAttribute("aria-expanded","true"),t.setAttribute("aria-controls",s),t.classList.add("open"),g(),b(),(c||l).focus({preventScroll:!0})}let _i=null;const Nw='a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';let Ei=null,Fs=!1,xi=null;function ac(e){xi=e||null}function Ow(){return xi?`Close this dialog? ${xi[0].toUpperCase()}${xi.slice(1)} will be kept as a draft; anything else you changed will be lost.`:"Close this dialog? Your changes will be lost."}function rc(){Fs=!0}function Hw(){Fs=!1}function fm(){var e;(e=document.querySelector('#modal-content input:not([type="hidden"]), #modal-content textarea')||document.querySelector("#modal-content select"))==null||e.focus()}function Fw(){if(Fs)return!0;const e=document.getElementById("modal-content");if(!e)return!1;for(const t of e.querySelectorAll("input, textarea, select"))if(t.tagName==="SELECT"){const n=Array.from(t.options);if(t.multiple){if(n.some(i=>i.selected!==i.defaultSelected))return!0}else{const i=Math.max(0,n.findIndex(s=>s.defaultSelected));if(n.length&&t.selectedIndex!==i)return!0}}else{if(t.type==="hidden")continue;if(t.type==="checkbox"||t.type==="radio"){if(t.checked!==t.defaultChecked)return!0}else if(t.value!==t.defaultValue)return!0}return!1}function G(){xi=null,Ei=document.activeElement,Fs=!1,document.getElementById("modal-overlay").classList.remove("hidden"),setTimeout(()=>{try{const e=document.querySelector("#modal-content input, #modal-content textarea");e&&e.focus()}catch{}},50)}function H(){var e;xi=null,nn(),sc({restoreFocus:!1}),Fs=!1,document.getElementById("modal-overlay").classList.add("hidden"),(e=document.querySelector(".modal"))==null||e.classList.remove("modal-wide"),Ei&&document.contains(Ei)&&typeof Ei.focus=="function"&&Ei.focus(),Ei=null}document.addEventListener("keydown",e=>{if(e.key!=="Tab")return;const t=document.getElementById("modal-overlay");if(!t||t.classList.contains("hidden"))return;const n=t.querySelector(".modal")||t,i=n.querySelectorAll(Nw);if(i.length===0)return;const s=i[0],o=i[i.length-1];if(!n.contains(document.activeElement)){e.preventDefault(),s.focus();return}e.shiftKey&&document.activeElement===s?(e.preventDefault(),o.focus()):!e.shiftKey&&document.activeElement===o&&(e.preventDefault(),s.focus())});function Ke(){const e=document.getElementById("modal-overlay");return e?!e.classList.contains("hidden"):!1}function _(e,t="success"){const n=document.getElementById("toast-container"),i=document.createElement("div");i.className=`toast toast-${t}`,t==="error"&&i.setAttribute("role","alert");const s=document.createElement("span");s.className="toast-message",s.textContent=e,i.appendChild(s);const o=document.createElement("button");o.type="button",o.className="toast-close",o.setAttribute("aria-label","Dismiss"),o.textContent="×",i.appendChild(o),n.appendChild(i);const a=()=>{i.classList.add("toast-exit"),i.addEventListener("animationend",()=>i.remove(),{once:!0}),setTimeout(()=>{i.parentNode&&i.remove()},500)},l=Math.min(1e4,Math.max(t==="error"||t==="warning"?5e3:3e3,e.length*50));let c=l,d=Date.now(),p=setTimeout(a,l);return o.addEventListener("click",()=>{clearTimeout(p),a()}),i.addEventListener("mouseenter",()=>{clearTimeout(p),c-=Date.now()-d}),i.addEventListener("mouseleave",()=>{d=Date.now(),p=setTimeout(a,Math.max(c,500))}),i}function Us(e){const n=(Array.isArray(e==null?void 0:e.warnings)?e.warnings:[]).filter(s=>typeof s=="string"&&s);if(n.length===0)return 0;const i=_(n.join(`
`),"warning");return i==null||i.classList.add("toast-multiline"),n.length}function Uw(e){if(!e)return"An unknown error occurred";if(Array.isArray(e.detail)){const n=e.detail.map(i=>i&&typeof i.msg=="string"?i.msg.replace(/^Value error, /,""):"").filter(Boolean);if(n.length)return n.join("; ")}if(typeof e.message=="string"&&e.message)return e.message;const t=e.detail;if(t){if(typeof t=="string")return t;if(typeof t=="object"&&t.message)return t.message}return"An unknown error occurred"}function I(e,t){const n=Uw(t),i=t!=null&&t.isNetworkError?" (network)":(t==null?void 0:t.status)>=500?" (server)":"";_(`Failed to ${e}: ${n}${i}`,"error")}function nn(){document.querySelectorAll(".inline-dropdown").forEach(e=>e.remove()),_i&&(document.removeEventListener("keydown",_i),_i=null)}function Gw(){var n;const e=document.activeElement,t=!!((n=e==null?void 0:e.closest)!=null&&n.call(e,".inline-dropdown"));nn(),t&&Ke()&&fm()}function Gs(e){_i&&document.removeEventListener("keydown",_i),_i=e,e&&document.addEventListener("keydown",e)}function zs(e,t={}){const{multiSelect:n=!1}=t,i=s=>{n&&e.contains(s.target)||(nn(),document.removeEventListener("click",i,!0))};return setTimeout(()=>document.addEventListener("click",i,!0),0),()=>document.removeEventListener("click",i,!0)}let fe={...{currentUser:null,currentView:"my-issues",issues:[],detailNavContext:[],assignees:[],labels:[],activeFilterCategory:"status",selectedIssueIndex:-1,selectedDocIndex:-1,selectedBoardIndex:-1,selectedInboxIndex:-1,selectedSprintIndex:-1,selectedEpicIndex:-1,inboxEntries:[],inboxUnreadCount:0,searchDebounceTimer:null,websocket:null,currentTeam:null,currentProject:null,currentDetailIssue:null,currentDetailSprints:null}};const lc=new Set;function we(e,t){if(typeof e=="string"){const n=fe[e];fe[e]=t,gm(e,t,n)}else if(typeof e=="object"){const n=[];for(const[i,s]of Object.entries(e)){const o=fe[i];fe[i]=s,n.push({key:i,value:s,oldValue:o})}n.forEach(({key:i,value:s,oldValue:o})=>{gm(i,s,o)})}}function ft(e){return lc.add(e),()=>lc.delete(e)}function gm(e,t,n){t!==n&&lc.forEach(i=>{try{i(e,t,n)}catch(s){console.error("State subscriber error:",s)}})}const le=()=>fe.currentUser,Rt=e=>we("currentUser",e),C=()=>fe.currentView,Vn=e=>we("currentView",e),J=()=>fe.issues,it=e=>we("issues",e),Vs=()=>fe.detailNavContext,jt=e=>we("detailNavContext",e),cc=()=>fe.labels,Ks=e=>we("labels",e),hm=()=>fe.activeFilterCategory,zw=e=>we("activeFilterCategory",e),bm=()=>fe.selectedIssueIndex,Kn=e=>we("selectedIssueIndex",e),Vw=()=>fe.selectedDocIndex,vm=e=>we("selectedDocIndex",e),ym=()=>fe.selectedBoardIndex,La=e=>we("selectedBoardIndex",e),Kw=()=>fe.selectedInboxIndex,Aa=e=>we("selectedInboxIndex",e),Ww=()=>fe.selectedSprintIndex,wm=e=>we("selectedSprintIndex",e),Yw=()=>fe.selectedEpicIndex,Ws=e=>we("selectedEpicIndex",e),oe=()=>fe.inboxEntries,Pt=e=>we("inboxEntries",e),Ca=()=>fe.inboxUnreadCount,Ys=e=>we("inboxUnreadCount",e),Qw=()=>fe.searchDebounceTimer,Zw=e=>we("searchDebounceTimer",e),Xw=()=>fe.websocket,dc=e=>we("websocket",e),A=()=>fe.currentTeam,Ii=e=>we("currentTeam",e),Y=()=>fe.currentProject,Et=e=>we("currentProject",e||null),Jw=e=>{fe.currentProject=e||null},ue=()=>fe.currentDetailIssue,Si=e=>we("currentDetailIssue",e),e$=()=>fe.currentDetailSprints,$m=e=>we("currentDetailSprints",e),uc=["backlog","todo","in_progress","in_review","done","canceled"],Qs=["backlog","todo","in_progress","in_review"],km=["urgent","high","medium","low","no_priority"],pc=["no_priority","urgent","high","medium","low"],_m=["backlog","todo","in_progress","in_review","done"],Ba="#issues-list > .issue-row, #issues-list .issue-group:not(.collapsed) .issue-row";function Wn(e){if(!e)return!1;const t=e.tagName;return t==="INPUT"||t==="TEXTAREA"||t==="SELECT"||!!e.isContentEditable}const mc={};function ae(e){Object.assign(mc,e)}function t$(e){var o;const t=e.target.closest("[data-action]");if(!t||t.tagName==="FORM")return;const n=e.type;if((n==="keydown"||n==="input")&&t!==e.target&&Wn(e.target)||n==="keydown"&&e.key!=="Enter"&&e.key!==" ")return;const i=t.dataset.action,s=mc[i];if(!s){typeof process<"u"&&((o=process.env)==null?void 0:o.NODE_ENV)!=="production"&&console.warn(`[event-delegation] No handler registered for action "${i}"`);return}s(e,t.dataset,t)}let Em=!1;function n$(){if(!Em){Em=!0;for(const e of["click","change","input","keydown","dragstart","dragend","dragover","dragleave","drop"])document.addEventListener(e,t$);document.addEventListener("submit",e=>{const t=e.target;if(!t.dataset||!t.dataset.action)return;const n=mc[t.dataset.action];n&&(e.preventDefault(),n(e,t.dataset,t))})}}function i$(e){const t=document.createElement("template");return t.innerHTML=e,Sw(t.content),t.innerHTML}const s$=["for","form","formaction","list","headers","usemap","popovertarget","popovertargetaction","commandfor","command","anchor","itemref"];function xm(e,t){t.tagName==="input"&&((e.getAttribute("type")||"").toLowerCase()!=="checkbox"?e.remove():e.setAttribute("disabled",""))}function gt(e){if(!e)return"";try{Z.setOptions({breaks:!0,gfm:!0});const n=Z.parse(e).replace(/<(\/?)(?:title|style|textarea|xmp)\b[^>]*>/gi,s=>s.replace(/</g,"&lt;").replace(/>/g,"&gt;"));xa.addHook("uponSanitizeElement",xm);let i;try{i=xa.sanitize(n,{FORCE_BODY:!0,ALLOW_DATA_ATTR:!1,SANITIZE_NAMED_PROPS:!0,FORBID_TAGS:["form","button","select","option","optgroup","datalist","fieldset","output"],FORBID_ATTR:s$,ALLOW_ARIA_ATTR:!1})}finally{xa.removeHook("uponSanitizeElement",xm)}return i.includes("/api/attachments/")?i$(i):i}catch(t){return console.error("Markdown parsing error:",t),e.replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\n/g,"<br>")}}function o$(e){if(!e)return"";const t=new Date(e);if(isNaN(t.getTime()))return"";const i=new Date-t;if(i<0)return"just now";const s=Math.floor(i/1e3),o=Math.floor(s/60),a=Math.floor(o/60),r=Math.floor(a/24);return s<60?"just now":o<60?`${o}m ago`:a<24?`${a}h ago`:r===1?"yesterday":r<7?`${r}d ago`:t.toLocaleDateString()}function W({icon:e,heading:t,description:n,cta:i,variant:s}){const o=i?`
        <button class="btn btn-primary empty-state-cta" data-action="${m(i.action)}"${i.data?Object.entries(i.data).map(([r,l])=>` data-${m(r)}="${m(l)}"`).join(""):""}>${u(i.label)}</button>
    `:"";return`
        <div class="empty-state${s==="error"?" empty-state-error":""}">
            <div class="empty-state-icon">${e}</div>
            <h3>${u(t)}</h3>
            <p>${u(n)}</p>
            ${o}
        </div>
    `}const K={issues:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',board:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>',sprints:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>',documents:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>',projects:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',dashboard:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>',epics:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',activity:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',search:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',rituals:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2v4"/><path d="m6.4 6.4 2.8 2.8"/><path d="M2 12h4"/><path d="m6.4 17.6 2.8-2.8"/><path d="M12 18v4"/><path d="m14.8 14.8 2.8 2.8"/><path d="M18 12h4"/><path d="m14.8 9.2 2.8-2.8"/></svg>',team:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',inbox:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>'},Da={estimate:["gte","lte","eq","isnull"],priority:["eq","in","isnull"],issue_type:["eq","in","isnull"],status:["eq","in","isnull"],labels:["contains","isnull"]},Ma={eq:"equals",in:"in (comma-separated)",gte:">=",lte:"<=",contains:"contains",isnull:"is empty"};let Im=0;function Sm(e){Im=0;let t="";if(e&&typeof e=="object")for(const[n,i]of Object.entries(e)){const[s,o]=n.split("__");t+=Tm(s,o,i)}return`
        <div class="form-group">
            <label>Conditions (optional)</label>
            <div id="condition-rows">
                ${t}
            </div>
            <button type="button" class="btn btn-secondary btn-small" data-action="add-condition-row">+ Add Condition</button>
            <p class="form-help">Filter which tickets this ritual applies to.</p>
            <p id="condition-error" class="form-error" style="display: none; color: #e53e3e;"></p>
        </div>
    `}function Tm(e="",t="",n=""){const i=Im++,s=Object.keys(Da).map(c=>`<option value="${c}" ${c===e?"selected":""}>${c}</option>`).join(""),a=(e?Da[e]:Da.estimate).map(c=>`<option value="${c}" ${c===t?"selected":""}>${Ma[c]}</option>`).join(""),r=n===!0?"":Array.isArray(n)?n.join(","):n??"",l=t==="isnull";return`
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
    `}function a$(){const e=document.getElementById("condition-rows");e&&e.insertAdjacentHTML("beforeend",Tm()),Ra()}function r$(e){const t=document.getElementById(`condition-row-${e}`);t&&t.remove(),Ra()}function l$(e){const t=document.getElementById(`condition-row-${e}`);if(!t)return;const n=t.querySelector(".condition-field"),i=t.querySelector(".condition-operator"),s=n.value;if(!s)return;const o=Da[s]||[];i.innerHTML=o.map(a=>`<option value="${a}">${Ma[a]}</option>`).join(""),Lm(e),Ra()}function Lm(e){const t=document.getElementById(`condition-operator-${e}`),n=document.getElementById(`condition-value-${e}`);t&&n&&(n.style.display=t.value==="isnull"?"none":"")}function Zs(e){const t=document.getElementById("condition-error");t&&(t.textContent=e,t.style.display="block")}function Ra(){const e=document.getElementById("condition-error");e&&(e.style.display="none")}function Am(){var i,s,o;const e=document.querySelectorAll(".condition-row"),t={},n=new Set;for(const a of e){const r=(i=a.querySelector(".condition-field"))==null?void 0:i.value,l=(s=a.querySelector(".condition-operator"))==null?void 0:s.value,c=a.querySelector(".condition-value");let d=(o=c==null?void 0:c.value)==null?void 0:o.trim();if(!r&&!l)continue;if(!r)throw Zs("Please select a field for all condition rows, or remove empty rows."),new Error("Incomplete condition row: missing field");if(!l)throw Zs("Please select an operator for all condition rows."),new Error("Incomplete condition row: missing operator");const p=`${r}__${l}`;if(n.has(p))throw Zs(`Duplicate condition: ${r} ${Ma[l]}. Each field+operator combination can only be used once.`),new Error(`Duplicate condition key: ${p}`);if(n.add(p),l==="isnull")t[p]=!0;else if(l==="in"||l==="contains")t[p]=d?d.split(",").map(f=>f.trim()).filter(f=>f):[];else if(l==="gte"||l==="lte"||r==="estimate"){if(!d)throw Zs(`Please enter a numeric value for ${r} ${Ma[l]}.`),new Error(`Missing numeric value for ${p}`);const f=parseInt(d,10);if(isNaN(f))throw Zs(`Invalid number "${d}" for ${r}. Please enter a valid integer.`),new Error(`Invalid numeric value for ${p}: ${d}`);t[p]=f}else t[p]=d}return Ra(),Object.keys(t).length>0?t:null}ae({"add-condition-row":()=>{a$()},"remove-condition-row":(e,t)=>{r$(Number(t.rowId))},"update-operator-options":(e,t)=>{l$(Number(t.rowId))},"toggle-value-input":(e,t)=>{Lm(Number(t.rowId))}});let $e=[];const ja="project-switcher",fc="all";function Ti(e){var t;return e&&(((t=$e.find(n=>n.id===e))==null?void 0:t.key)||e)}function c$(e){return typeof e=="string"&&d$.test(e)}const d$=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;function Xs(e){var n;if(!e)return e||null;if($e.some(i=>i.id===e))return e;const t=e.toUpperCase();return((n=$e.find(i=>typeof i.key=="string"&&i.key.toUpperCase()===t))==null?void 0:n.id)||e}function Js(e=Y()){const t=document.getElementById(ja);t&&(t.value=e||"")}function u$(e){Jw(e),e&&Ql(e),Js(e)}ft((e,t)=>{e==="currentProject"&&(t&&Ql(t),Js(t),D$(t||""))});function Cm(){Ql(fc),Et(null)}const p$=Object.freeze({value:0,label:"0 points"}),gc='Charges nothing when the issue closes. "No estimate" counts as 1 point.',Pa={fibonacci:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:3,label:"3 points"},{value:5,label:"5 points"},{value:8,label:"8 points"},{value:13,label:"13 points"},{value:21,label:"21 points"}],linear:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:3,label:"3 points"},{value:4,label:"4 points"},{value:5,label:"5 points"},{value:6,label:"6 points"},{value:7,label:"7 points"},{value:8,label:"8 points"},{value:9,label:"9 points"},{value:10,label:"10 points"}],powers_of_2:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:4,label:"4 points"},{value:8,label:"8 points"},{value:16,label:"16 points"},{value:32,label:"32 points"},{value:64,label:"64 points"}],tshirt:[{value:null,label:"No estimate"},{value:1,label:"XS"},{value:2,label:"S"},{value:3,label:"M"},{value:5,label:"L"},{value:8,label:"XL"}]};function se(){return $e}function m$(e){$e=e}function Li(e){const t=$e.find(i=>i.id===e),n=(t==null?void 0:t.estimate_scale)||"fibonacci";return[...Pa[n]||Pa.fibonacci,p$]}function kn(e,t){if(e==null)return"No estimate";const i=Li(t).find(s=>s.value===e);return i?i.label:`${e} points`}function qa(e,t){return e==null||e===0?!1:!Li(t).some(i=>i.value===e)}function f$(e){const t=$e.find(a=>a.id===e),n=(t==null?void 0:t.estimate_scale)||"fibonacci",i=(Pa[n]||Pa.fibonacci).filter(a=>a.value!==null);if(n==="tshirt")return`This project uses t-shirt estimates (${i.map(r=>`${r.label}=${r.value}pt`).join(", ")}). Budget is in points.`;const s=i.map(a=>a.value).join(", ");return`${{fibonacci:"Fibonacci",linear:"Linear",powers_of_2:"Powers of 2"}[n]||n} scale: ${s}`}async function ht(){var t,n;const e=(t=A())==null?void 0:t.id;if(e)try{const i=await h.getProjects(e);if(((n=A())==null?void 0:n.id)!==e)return;$e=i,Dm(),Bm()}catch(i){I("load projects",i)}}function Bm(){B$();const e=Y();if(e&&$e.some(s=>s.id===e))return;const t=new URLSearchParams(window.location.search),n=Xs(t.get("project"));if(n&&$e.some(s=>s.id===n)){Et(n);return}const i=Yp();if(i===fc){e&&Et(null);return}if(i&&$e.some(s=>s.id===i)){Et(i);return}$e.length>0&&Et($e[0].id)}function Dm(){const e=document.getElementById(ja);e&&(e.innerHTML='<option value="">All projects</option>'+$e.map(t=>`<option value="${m(t.id)}" data-hint="${m(t.key||"")}">${u(t.name)}</option>`).join(""),Js())}function Mm(){const e=Yp();return e===fc?null:e}function Yn(){const e=document.getElementById("projects-list");if($e.length===0){e.innerHTML=W({icon:K.projects,heading:"No projects yet",description:"Create your first project to get started",cta:{label:"Create project",action:"showCreateProjectModal"}});return}e.innerHTML=$e.map(t=>`
        <div class="grid-item" data-action="view-project" data-project-id="${m(t.id)}">
            <div class="grid-item-header">
                <div class="grid-item-icon" style="background: ${ie(t.color)}20; color: ${ie(t.color)}">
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
    `).join("")}function g$(e){Et(e),O("issues")}function Rm(){document.getElementById("modal-title").textContent="Create Project",document.getElementById("modal-content").innerHTML=`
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
    `,G()}async function h$(e){e.preventDefault();const t=A();if(!t){_("Create a team first before creating a project.","error");return}const n={name:document.getElementById("project-name").value,key:document.getElementById("project-key").value.toUpperCase(),description:document.getElementById("project-description").value,color:document.getElementById("project-color").value,estimate_scale:document.getElementById("project-estimate-scale").value,human_rituals_required:document.getElementById("project-human-rituals-required").checked};try{await h.createProject(t.id,n),await ht(),Yn(),H(),_("Project created!","success")}catch(i){I("create project",i)}return!1}async function b$(e,t){e.preventDefault();const n={name:document.getElementById("project-name").value,description:document.getElementById("project-description").value,color:document.getElementById("project-color").value,estimate_scale:document.getElementById("project-estimate-scale").value,human_rituals_required:document.getElementById("project-human-rituals-required").checked};try{await h.updateProject(t,n),await ht(),Yn(),H(),_("Project updated!","success")}catch(i){I("update project",i)}return!1}async function v$(e){const t=$e.find(n=>n.id===e);if(t&&confirm(`Are you sure you want to delete "${t.name}"? This will delete all issues in this project.`))try{await h.deleteProject(e),await ht(),Yn(),H(),_("Project deleted","success")}catch(n){I("delete project",n)}}let Ae=null;function jm(e,t){const n=document.getElementById(e);n&&(n.checked=t)}async function y$(e){const t=document.getElementById("ps-default-epic");if(!t)return;t.disabled=!0,t.innerHTML='<option value="">None</option>';let n;try{n=await h.getIssues({project_id:e.id,issue_type:"epic",limit:500})||[]}catch{return}if(Ae!==e.id)return;const i=n.filter(o=>o.id===e.default_epic_id||o.status!=="done"&&o.status!=="canceled"),s=e.default_epic_id&&!i.some(o=>o.id===e.default_epic_id)?`<option value="${m(e.default_epic_id)}">Current default (not an open epic)</option>`:"";t.innerHTML='<option value="">None</option>'+s+i.map(o=>`<option value="${m(o.id)}">${u(o.identifier)} ${u(o.title)}</option>`).join(""),t.value=e.default_epic_id||"",t.disabled=!1}async function Na(e,{tab:t="general",replace:n=!1,onlyIfView:i}={}){if(n||on(),$e.length===0&&(await ht(),i&&C()!==i))return;e!==Ae&&(qt=[]),Ae=e,Vn("projects");const s=$e.find(r=>r.id===e);if(!s){_("Project not found","error"),O("projects");return}document.getElementById("project-settings-title").textContent=`${s.name} Settings`,document.getElementById("ps-name").value=s.name||"",document.getElementById("ps-key").value=s.key||"",document.getElementById("ps-description").value=s.description||"",document.getElementById("ps-color").value=s.color||"#6366f1",document.getElementById("ps-estimate-scale").value=s.estimate_scale||"fibonacci",document.getElementById("ps-default-sprint-budget").value=s.default_sprint_budget||"",document.getElementById("ps-unestimated-handling").value=s.unestimated_handling||"default_one_point",document.getElementById("ps-human-rituals-required").checked=s.human_rituals_required===!0,document.getElementById("ps-require-estimate-on-claim").checked=s.require_estimate_on_claim===!0,jm("ps-require-assignee-on-claim",s.require_assignee_on_claim===!0),jm("ps-require-epic-on-close",s.require_epic_on_close===!0),y$(s),document.querySelectorAll(".view").forEach(r=>r.classList.add("hidden")),document.getElementById("project-settings-view").classList.remove("hidden");const o=qm(e,t),a=Nm(e,o.tab);n?window.history.replaceState(o,"",a):window.history.pushState(o,"",a),Om(t)}const Pm=["general","rules","sprint-rituals","close-rituals","claim-rituals"];function qm(e,t){return{view:"project-settings",settingsProjectId:e,tab:Pm.includes(t)?t:"general"}}function Nm(e,t){const n=`/projects/${encodeURIComponent(e)}/settings`;return t==="general"?n:`${n}?tab=${t}`}function Om(e){Pm.includes(e)||(e="general");const t=Ae;t&&window.location.pathname===`/projects/${encodeURIComponent(t)}/settings`&&window.history.replaceState(qm(t,e),"",Nm(t,e)),document.querySelectorAll(".settings-tab").forEach(i=>{i.classList.toggle("active",i.dataset.tab===e)}),document.querySelectorAll(".settings-tab-content").forEach(i=>{i.classList.add("hidden")});const n=document.getElementById(`project-settings-tab-${e}`);n&&n.classList.remove("hidden"),e.endsWith("-rituals")&&(!qt||qt.length===0)&&Oa()}function w$(){Ae=null,qt=[]}async function $$(){if(!Ae)return;const e=document.getElementById("ps-name").value.trim();if(!e){_("Project name is required","error");return}const t={name:e,description:document.getElementById("ps-description").value,color:document.getElementById("ps-color").value};try{await h.updateProject(Ae,t),await ht(),_("Settings saved","success");const n=$e.find(i=>i.id===Ae);n&&(document.getElementById("project-settings-title").textContent=`${n.name} Settings`)}catch(n){I("save project settings",n)}}async function k$(){if(!Ae)return;const e=document.getElementById("ps-default-sprint-budget").value,t=e?parseInt(e):null,n={estimate_scale:document.getElementById("ps-estimate-scale").value,default_sprint_budget:t,unestimated_handling:document.getElementById("ps-unestimated-handling").value,human_rituals_required:document.getElementById("ps-human-rituals-required").checked,require_estimate_on_claim:document.getElementById("ps-require-estimate-on-claim").checked},i=document.getElementById("ps-require-assignee-on-claim");i&&(n.require_assignee_on_claim=i.checked);const s=document.getElementById("ps-require-epic-on-close");s&&(n.require_epic_on_close=s.checked);const o=document.getElementById("ps-default-epic");o&&!o.disabled&&(n.default_epic_id=o.value||null);try{await h.updateProject(Ae,n),await ht(),_("Settings saved","success")}catch(a){I("save settings",a)}}let qt=[];async function Oa(){const e=Ae;if(!e)return!1;try{const t=await h.getRituals(e);return e!==Ae?!1:(qt=t,_$(),!0)}catch(t){return I("load rituals",t),!1}}function _$(){if(!document.getElementById("ps-sprint-rituals-list"))return;const e=qt.filter(i=>!i.trigger||i.trigger==="every_sprint"),t=qt.filter(i=>i.trigger==="ticket_close"),n=qt.filter(i=>i.trigger==="ticket_claim");hc("ps-sprint-rituals-list",e,"sprint"),hc("ps-close-rituals-list",t,"close"),hc("ps-claim-rituals-list",n,"claim")}function hc(e,t,n){const i=document.getElementById(e);if(!i)return;if(t.length===0){const o={sprint:"sprint close",close:"ticket close",claim:"ticket claim"};i.innerHTML=`<p class="empty-state">No ${o[n]} rituals configured.</p>`;return}const s=o=>m(o||"auto");i.innerHTML=t.map(o=>{let a="";if(o.group_name){const r=o.weight!=null&&o.weight!==1?` w:${o.weight}`:o.percentage!=null?` ${o.percentage}%`:"";a=`<span class="badge badge-ritual-group">${u(o.group_name)}${r}</span>`}return`
    <div class="ritual-item mode-${s(o.approval_mode)}">
      <div class="ritual-item-info">
        <div class="ritual-item-name">${u(o.name)}</div>
        <div class="ritual-item-prompt-fade">
          <div class="ritual-item-prompt markdown-body">${gt(o.prompt)}</div>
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
  `}).join("")}async function E$(e){if(!Ae)return;let t=[];try{t=await h.getRitualGroups(Ae)}catch{}document.getElementById("modal-title").textContent="Create Ritual",document.getElementById("modal-content").innerHTML=`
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
        ${Sm(null)}
      </div>
      <button type="submit" class="btn btn-primary">Create Ritual</button>
    </form>
  `,G()}function x$(){var n;const e=(n=document.getElementById("ritual-trigger"))==null?void 0:n.value,t=document.getElementById("ritual-conditions-section");t&&(t.style.display=e==="every_sprint"?"none":"")}function I$(){const e=document.getElementById("ritual-group"),t=document.getElementById("ritual-group-create-inline"),n=document.getElementById("ritual-weight-group"),i=document.getElementById("ritual-percentage-group");if(e.value==="__create__")t.classList.remove("hidden"),n.classList.add("hidden"),i.classList.add("hidden");else if(t.classList.add("hidden"),e.value){const o=e.options[e.selectedIndex].dataset.mode;n.classList.toggle("hidden",o!=="random_one"),i.classList.toggle("hidden",o!=="percentage")}else n.classList.add("hidden"),i.classList.add("hidden")}async function Hm(){const e=document.getElementById("ritual-group");if(e.value==="__create__"){const t=document.getElementById("ritual-new-group-name").value.trim();if(!t)throw _("Group name is required","error"),new Error("Group name required");const n=document.getElementById("ritual-new-group-mode").value;return(await h.createRitualGroup(Ae,{name:t,selection_mode:n})).id}return e.value||null}async function S$(e){var s;e.preventDefault();let t;try{t=Am()}catch{return!1}let n;try{n=await Hm()}catch{return!1}const i={name:document.getElementById("ritual-name").value,prompt:document.getElementById("ritual-prompt").value,trigger:document.getElementById("ritual-trigger").value,approval_mode:document.getElementById("ritual-mode").value,note_required:document.getElementById("ritual-note-required").checked,artifact:((s=document.getElementById("ritual-artifact"))==null?void 0:s.value)||null,conditions:t};if(n){i.group_id=n;const o=document.getElementById("ritual-weight"),a=document.getElementById("ritual-percentage");!document.getElementById("ritual-weight-group").classList.contains("hidden")&&o.value&&(i.weight=parseFloat(o.value)),!document.getElementById("ritual-percentage-group").classList.contains("hidden")&&a.value&&(i.percentage=parseFloat(a.value))}try{await h.createRitual(Ae,i),await Oa(),H(),_("Ritual created!","success")}catch(o){I("create ritual",o)}return!1}async function T$(e){const t=qt.find(a=>a.id===e);if(!t)return;let n=[];try{n=await h.getRitualGroups(Ae)}catch{}const i=n.find(a=>a.id===t.group_id),s=i&&i.selection_mode==="random_one",o=i&&i.selection_mode==="percentage";document.getElementById("modal-title").textContent="Edit Ritual",document.getElementById("modal-content").innerHTML=`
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
        ${Sm(t.conditions)}
      </div>
      <button type="submit" class="btn btn-primary">Save Changes</button>
    </form>
  `,G()}function L$(e,t){const n=i=>i&&Object.keys(i).length?JSON.stringify(Object.keys(i).sort().map(s=>[s,i[s]])):"";return n(e)===n(t)}async function A$(e,t){var a,r;e.preventDefault();let n;try{n=Am()}catch{return!1}let i;try{i=await Hm()}catch{return!1}const s={name:document.getElementById("ritual-name").value,prompt:document.getElementById("ritual-prompt").value,trigger:document.getElementById("ritual-trigger").value,approval_mode:document.getElementById("ritual-mode").value,note_required:document.getElementById("ritual-note-required").checked,artifact:((a=document.getElementById("ritual-artifact"))==null?void 0:a.value)||null,conditions:n,group_id:i||""},o=((r=qt.find(l=>l.id===t))==null?void 0:r.conditions)??null;if(L$(o,n)&&delete s.conditions,i){const l=document.getElementById("ritual-weight"),c=document.getElementById("ritual-percentage");!document.getElementById("ritual-weight-group").classList.contains("hidden")&&l.value&&(s.weight=parseFloat(l.value)),!document.getElementById("ritual-percentage-group").classList.contains("hidden")&&c.value&&(s.percentage=parseFloat(c.value))}try{await h.updateRitual(t,s),await Oa(),H(),_("Ritual updated!","success")}catch(l){I("update ritual",l)}return!1}async function C$(e,t){if(confirm(`Delete ritual "${t}"? This cannot be undone.`))try{await h.deleteRitual(e),await Oa(),_("Ritual deleted","success")}catch(n){I("delete ritual",n)}}ae({"view-project":(e,t)=>{g$(t.projectId)},"view-project-settings":(e,t)=>{Na(t.projectId)},"create-project":e=>{h$(e)},"update-project":(e,t)=>{b$(e,t.projectId)},"confirm-delete-project":(e,t)=>{v$(t.projectId)},"edit-project-ritual":(e,t)=>{T$(t.ritualId)},"delete-project-ritual":(e,t)=>{C$(t.ritualId,t.ritualName)},"create-project-ritual":e=>{S$(e)},"update-project-ritual":(e,t)=>{A$(e,t.ritualId)},"toggle-ritual-conditions":()=>{x$()},"ritual-group-change":()=>{I$()}});function Fm(){const t=new URLSearchParams(window.location.search).get("project");return t?Xs(t):Mm()}function B$(){const e=new URLSearchParams(window.location.search),t=e.get("project");if(!t)return;const n=Ti(Xs(t));!n||n===t||(e.set("project",n),history.replaceState(history.state,"",`${window.location.pathname}?${e.toString()}${window.location.hash}`))}function D$(e){const t=new URLSearchParams(window.location.search);e?t.set("project",Ti(e)):t.delete("project");const n=t.toString(),i=n?`${window.location.pathname}?${n}`:window.location.pathname;history.replaceState(history.state,"",i)}const bc={},Ai=new Map;let vc=null,yc=null,wc=null,eo=null,$c=null,kc=null,_c=null,Um=!1,Qn=!1,sn=0;const M$=200;function R$(e){Object.assign(bc,e)}function j$({beforeNavigate:e,detailRoute:t,detailPopstate:n,restoreProject:i,issueNavigate:s,epicNavigate:o,beforeScrollRestore:a}={}){e&&(vc=e),t&&(yc=t),n&&(wc=n),i&&(eo=i),s&&($c=s),o&&(kc=o),a&&(_c=a)}function Gm(){return Object.keys(bc)}const zm=["issues","query","board","sprints","epics","documents","rituals","my-issues"],Vm={issue:"issues",issues:"issues",epic:"epics",sprint:"sprints",document:"documents",projects:"projects",people:"people"},P$={board:"issues",rituals:"projects"};function q$(e){const t=e==="my-issues"?"/":`/${e}`,n=zm.includes(e)?Y():null;return n?`${t}?project=${encodeURIComponent(Ti(n))}`:t}function N$(){document.querySelectorAll(".sidebar-nav .nav-item[data-view], .issues-layout-toggle a[data-view]").forEach(Ec)}function Ec(e){var i;const t=(i=e==null?void 0:e.dataset)==null?void 0:i.view;if(!t)return;const n=q$(t);e.getAttribute("href")!==n&&e.setAttribute("href",n)}function to(e){const t=P$[e]||e;document.querySelectorAll(".nav-item").forEach(n=>{n.classList.toggle("active",n.dataset.view===t)})}function Km(){vc&&vc()}function O(e,t=!0,{transition:n=!1}={}){if(t&&on(),Vn(e),t){let o;const a=Fm(),r=a?encodeURIComponent(Ti(a)):null;e==="my-issues"?o=a?`/?project=${r}`:"/":e==="issues"&&window.location.search?o=`/issues${window.location.search}`:zm.includes(e)&&a?o=`/${e}?project=${r}`:o=`/${e}`,history.pushState({view:e},"",o)}to(e),Km();const i=()=>{document.querySelectorAll(".view").forEach(a=>a.classList.add("hidden"));const o=document.getElementById(`${e}-view`);o&&o.classList.remove("hidden")};n&&document.startViewTransition?document.startViewTransition(i):i();const s=bc[e];s&&s(),t&&window.scrollTo(0,0)}const no={"gate-approvals":"inbox",approvals:"inbox",team:"people"},O$=new Set(["team","approvals","gate-approvals"]),H$={approvals:"kind=approvals","gate-approvals":"kind=approvals"};function Wm(){var i;Vn(null);const e=window.location.pathname.split("/").filter(Boolean),t=e.length===0?"my-issues":no[e[0]]||e[0],n=e.length<=1&&Gm().includes(t);document.querySelectorAll(".view").forEach(s=>s.classList.add("hidden")),n?((i=document.getElementById(`${t}-view`))==null||i.classList.remove("hidden"),to(t)):to(Vm[e[0]]||null)}function xc(){var s;const t=window.location.pathname.split("/").filter(Boolean);eo&&eo(),C()||Vn("my-issues");let n="my-issues",i;if(t.length===0||t[0]==="")O("my-issues",!1);else if(yc&&(i=yc(t))){const o=Vm[t[0]];return o&&to(o),i}else{if(n=t[0],no[n]){if(t.length===1&&O$.has(n)){const a=H$[n]||window.location.search.slice(1);history.replaceState({view:no[n]},"",`/${no[n]}${a?`?${a}`:""}`)}n=no[n]}Gm().includes(n)?O(n,!1):(n="my-issues",O("my-issues",!1))}(s=history.state)!=null&&s.view||history.replaceState({...history.state||{},view:n},"",window.location.href)}function on(){Qn=!1,sn++,Qm(window.scrollY)}function Ha(e){on(),history.pushState({view:"issue",identifier:e},"",`/issue/${e}`),$c&&$c(e)}function Ym(e){on(),history.pushState({view:"epic",identifier:e},"",`/epic/${e}`),kc&&kc(e)}function Ic(e=Sc(),t=sn){const n=e.map(i=>Ai.get(i)).find(i=>i!==void 0);n!==void 0?requestAnimationFrame(()=>{t===sn&&(_c&&_c(),window.scrollTo(0,n),Qn=!1)}):t===sn&&(Qn=!1)}let F$=0;function Sc(e=!1){var i;const t=window.location.href;let n=(i=history.state)==null?void 0:i.scrollKey;if(!n&&e){n=`s${Date.now().toString(36)}${++F$}`;try{history.replaceState({...history.state||{},scrollKey:n},"",t)}catch{n=null}}return n?[`entry:${n}`,t]:[t]}function Qm(e){for(const t of Sc(!0))Ai.delete(t),Ai.set(t,e);for(;Ai.size>M$;)Ai.delete(Ai.keys().next().value)}function Zm(e){const t=sn,n=Sc();if(e&&typeof e.then=="function"){const i=()=>{t===sn&&Ic(n,t)};e.then(i,()=>{t===sn&&(Qn=!1)}),setTimeout(()=>{t===sn&&(Qn=!1)},U$)}else Ic(n,t)}const U$=1e4;function Xm(){Um||(Um=!0,window.addEventListener("scroll",()=>{Qn||Qm(window.scrollY)},{passive:!0}),window.addEventListener("popstate",e=>{var n;Qn=!0,sn++,eo&&eo({fromHistory:!0});const t=e.state&&wc?wc(e.state):!1;if(t){Zm(t);return}(n=e.state)!=null&&n.view?(O(e.state.view,!1),Ic()):Zm(xc())}))}let Tc=[];function G$(e){const t=e.user_name||e.name||e.user_email||e.email||"Unknown";return{id:e.user_id||e.id,name:t,email:e.user_email||e.email||null,is_agent:!1,parent_user_id:null,parent_user_name:null}}function z$(e){return{id:e.id,name:e.name,email:null,is_agent:!0,parent_user_id:e.parent_user_id||null,parent_user_name:e.parent_user_name||null,avatar_url:e.avatar_url||null,kind:e.kind||null,registered_by_id:e.registered_by_id||null,idle:e.idle===!0}}function io(e,t){const n=e().map(G$),i=t().map(z$);Tc=[...n,...i]}function Nt(e){return e&&Tc.find(t=>t.id===e)||null}function xt(e){return e?e.is_agent?e.name||"Agent":e.name||e.email||"User":null}function Fa(e,t=!1){const n=u(e.name||e.email||"Unknown");if(!e.is_agent)return n;const i=e.parent_user_name?` (${u(e.parent_user_name)})`:" (agent)",s=t===!0?1:Number(t)||0;return`${s?`${"&nbsp;&nbsp;".repeat(s)}- `:""}${n}${i}`}function so({includeIdle:e=!1,keepId:t=null}={}){const n=Tc.filter(b=>e||!b.idle||b.id===t),i=n.filter(b=>!b.is_agent),s=new Set(i.map(b=>b.id)),o=n.filter(b=>b.is_agent),a=new Set(o.map(b=>b.id)),r=(b,w)=>b.name.localeCompare(w.name),l=b=>b.registered_by_id&&a.has(b.registered_by_id),c=new Map,d=new Map;o.forEach(b=>{const[w,y]=l(b)?[c,b.registered_by_id]:[d,b.parent_user_id];w.has(y)||w.set(y,[]),w.get(y).push(b)});const p=[],f=(b,w)=>{p.push({assignee:b,indent:w}),(c.get(b.id)||[]).sort(r).forEach(k=>p.push({assignee:k,indent:2}))};return i.forEach(b=>{p.push({assignee:b,indent:!1}),(d.get(b.id)||[]).sort(r).forEach(w=>f(w,!0))}),o.filter(b=>!l(b)&&!s.has(b.parent_user_id)).sort(r).forEach(b=>f(b,!1)),p}function Ci({keepId:e=null}={}){const t=document.getElementById("assignee-filter");if(!t)return;const n=e||t.value;let i=`
        <option value="">All Assignees</option>
        <option value="me">Assigned to me</option>
        <option value="unassigned">Unassigned</option>
    `;so({keepId:n}).forEach(({assignee:s,indent:o})=>{i+=`<option value="${m(s.id)}">${Fa(s,o)}</option>`}),t.innerHTML=i,n&&(t.value=n)}function V$(e){const t=document.getElementById("assignee-filter");if(!t||!e)return;!Array.from(t.options).some(i=>i.value===e)&&Nt(e)&&Ci({keepId:e}),t.value=e}let Bi=[];function bt(){return Bi}function K$(e){Bi=Array.isArray(e)?e:[]}function W$(e){const t=rm(e==null?void 0:e.avatar_url),n=m((e==null?void 0:e.name)||"Agent");return t?nc(t)?`
        <div class="agent-avatar agent-avatar-purple">
          <img class="avatar-img" src="${m(t)}" alt="${n}">
        </div>
      `:`<div class="agent-avatar agent-avatar-purple avatar-emoji">${u(t)}</div>`:`
    <div class="agent-avatar agent-avatar-purple">
      <span class="agent-emoji">🤖</span>
      <span class="agent-initial">${n.charAt(0).toUpperCase()}</span>
    </div>
  `}async function Y$(e){var t,n;if(e||(e=(t=A())==null?void 0:t.id),!!e)try{const i=await h.getTeamAgents(e);if(((n=A())==null?void 0:n.id)!==e)return;Bi=i,io(Tt,bt),Ci()}catch(i){console.error("Failed to load team agents:",i),I("load team agents",i)}}async function oo(e){var t;if(e||(e=(t=A())==null?void 0:t.id),!!e)try{Bi=await h.getTeamAgents(e),io(Tt,bt),Ci(),Q$()}catch(n){I("load agents",n)}}function Q$(){var o;const e=document.getElementById("agents-list");if(!e)return;const t=(o=le())==null?void 0:o.id,n=Bi.filter(a=>a.parent_user_id===t&&a.kind!=="session");if(n.length===0){e.innerHTML=W({icon:K.dashboard,heading:"No agents yet",description:"Create an agent to give CLI automation its own identity"});return}const i=se(),s=a=>{if(!a)return"Team-wide";const r=i.find(l=>l.id===a);return r?`Project ${r.key}`:"One project"};e.innerHTML=n.map(a=>{const r=m(a.id),l=Bi.filter(d=>d.registered_by_id===a.id).length,c=[s(a.agent_project_id),a.can_register?`Registrar · ${l} session${l===1?"":"s"}`:null,`Created ${Te(a.created_at)}`].filter(Boolean).join(" · ");return`
      <a class="list-row-2line agent-link-row" href="/people/${r}" data-action="view-person" data-user-id="${r}">
        <div class="agent-link-avatar" aria-hidden="true">${W$(a)}</div>
        <div class="list-row-main">
          <div class="list-row-title">${u(a.name)}${a.is_active===!1?' <span class="badge badge-neutral">Deactivated</span>':""}</div>
          <div class="list-row-sub">${u(c)}</div>
        </div>
        <span class="list-row-right list-row-sub">Open profile</span>
      </a>`}).join("")}function Z$(){const e=se();document.getElementById("modal-title").textContent="Create Agent",document.getElementById("modal-content").innerHTML=`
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
  `;const t=document.getElementById("agent-project-scoped");t&&t.addEventListener("change",function(){document.getElementById("agent-project-select").style.display=this.checked?"block":"none"}),G()}function Jm(e,t,n=!1){const i=u(t),s=n?`<p>Then give each Claude Code session its own identity:</p>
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
  `,G()}async function X$(e){var r,l,c,d;e.preventDefault();const t=(r=A())==null?void 0:r.id;if(!t)return _("No team selected","error"),!1;const n=document.getElementById("agent-name").value.trim(),i=((l=document.getElementById("agent-avatar"))==null?void 0:l.value.trim())||null,s=document.getElementById("agent-project-scoped").checked,o=(c=document.getElementById("agent-project"))==null?void 0:c.value,a=!!((d=document.getElementById("agent-registrar"))!=null&&d.checked);try{let p;s&&o?p=await h.createProjectAgent(o,n,i,a):p=await h.createTeamAgent(t,n,i,a),H(),Jm("Agent Created",p.api_key,!!p.can_register),await oo(),Ua(p.id,{created:!0})}catch(p){I("create agent",p)}return!1}async function J$(e,t){if(confirm(`Generate a new API key for "${t}"? Existing keys will keep working.`))try{const n=await h.createAgentKey(e);Jm("New Agent Key",n.key),Ua(e,{credentials:!0})}catch(n){I("generate agent key",n)}}async function ek(e,t,n){const i=n?`Make "${t}" a registrar? Its keys will only be able to register session identities and read; it will no longer be able to write as itself.`:`Stop "${t}" being a registrar? It will write as itself again; the session identities it registered keep working until their keys expire, and cannot be renewed.`;if(confirm(i))try{await h.updateAgent(e,{can_register:n}),_(n?"Agent is now a registrar":"Agent is no longer a registrar","success"),await oo(),Ua(e)}catch(s){I("change registrar",s)}}function Ua(e,{deleted:t=!1,created:n=!1,credentials:i=!1}={}){window.dispatchEvent(new CustomEvent("chaotic:agent-changed",{detail:{agentId:e,deleted:t,created:n,credentials:i}}))}function tk(){const e=document.getElementById("new-agent-key").textContent;navigator.clipboard.writeText(e).then(()=>{_("Agent API key copied to clipboard","success")}).catch(()=>{_("Failed to copy","error")})}async function nk(e,t){if(confirm(`Delete agent "${t}"? This will revoke all its API keys and cannot be undone.`))try{await h.deleteAgent(e),_("Agent deleted","success"),await oo(),Ua(e,{deleted:!0})}catch(n){I("delete agent",n)}}ae({"create-agent":e=>{X$(e)},"copy-agent-key":()=>{tk()},"dismiss-agent-modal":()=>{H(),oo()},"delete-agent":(e,t)=>{e!=null&&e.type&&e.type!=="click"||nk(t.agentId,t.agentName)},"generate-agent-key":(e,t)=>{e!=null&&e.type&&e.type!=="click"||J$(t.agentId,t.agentName)},"toggle-agent-registrar":(e,t)=>{e!=null&&e.type&&e.type!=="click"||ek(t.agentId,t.agentName,t.canRegister!=="true")}});const ef=24,st=new Map,ke=new Map,It=new Map;let an=null;function ik(e){return Array.isArray(e)?[...e].map(String).sort():e}function tf(e){const t=Object.entries(e||{}).filter(([,n])=>n!=null&&n!==""&&!(Array.isArray(n)&&n.length===0)).map(([n,i])=>[n,ik(i)]).sort(([n],[i])=>n<i?-1:n>i?1:0);return JSON.stringify(t)}function Ga(e,t){for(ke.delete(e),ke.set(e,t);ke.size>ef;){const n=ke.keys().next().value;ke.delete(n)}nf()}function nf(){if(st.size===0)return;const e=new Set;ke.forEach(t=>t.ids.forEach(n=>e.add(n))),st.forEach((t,n)=>{e.has(n)||st.delete(n)})}function sk(e){return(e||[]).filter(t=>t&&t.id&&!t._isOptimistic)}function sf(e){const t=ke.get(e);return t?(Ga(e,t),t.ids.map(n=>st.get(n)).filter(Boolean)):null}function ao(e){return st.get(e)}function ok(e){var t;return((t=ke.get(e))==null?void 0:t.meta)||{}}function of(e,t){if(!e||!t)return!1;const n=Date.parse(e),i=Date.parse(t);return Number.isNaN(n)||Number.isNaN(i)?e>t:n>i}function Lc(e){const t=st.get(e.id);if(!of(t==null?void 0:t.updated_at,e.updated_at)){if(e.description==null&&(t==null?void 0:t.description)!=null&&t.updated_at===e.updated_at){st.set(e.id,{...e,description:t.description});return}st.set(e.id,e)}}const Ac=new Set;function ak(e){return Ac.add(e),()=>Ac.delete(e)}function af(e,t,n){if(!Array.isArray(t))return;const i=sk(t);i.forEach(Lc);const s=ke.get(e);Ga(e,{ids:i.map(o=>o.id),meta:n??(s==null?void 0:s.meta)??{}}),Ac.forEach(o=>{try{o(e)}catch(a){console.error(a)}})}function rk(e,t){const n=ke.get(e);n&&(n.meta=t)}function za(e){e!=null&&e.id&&st.has(e.id)&&Lc(e)}function lk(e){ke.delete(e),It.forEach((t,n)=>{t===e&&It.delete(n)}),an===e&&(an=null),nf()}function ck(e){st.delete(e),ke.forEach(t=>{t.ids.includes(e)&&(t.ids=t.ids.filter(n=>n!==e))})}function Va(e){an=e}function dk(){return an}function rf(e,t){for(It.delete(e),It.set(e,t);It.size>ef;)It.delete(It.keys().next().value)}function uk(e){const t=It.get(e);return t&&ke.has(t)?t:null}function pk({maxQueries:e=3}={}){const t=[...ke.entries()].slice(-e),n=new Set(t.map(([s])=>s)),i=new Set;return t.forEach(([,s])=>s.ids.forEach(o=>i.add(o))),{queries:t.map(([s,o])=>[s,{ids:[...o.ids],meta:o.meta||{}}]),entities:[...i].map(s=>st.get(s)).filter(Boolean),views:[...It.entries()].filter(([,s])=>n.has(s))}}function mk(e){if(!e||!Array.isArray(e.queries))return;const t=new Map((e.entities||[]).filter(n=>n==null?void 0:n.id).map(n=>[n.id,n]));e.queries.forEach(([n,i])=>{ke.has(n)||!Array.isArray(i==null?void 0:i.ids)||(i.ids.forEach(s=>{t.has(s)&&Lc(t.get(s))}),Ga(n,{ids:i.ids.filter(s=>st.has(s)),meta:i.meta||{}}))}),(e.views||[]).forEach(([n,i])=>{!It.has(n)&&ke.has(i)&&rf(n,i)})}function lf(e){const t=(e.labels||[]).map(i=>`${i.id}:${i.name}:${i.color}`).join(","),n=[e.status,e.priority,e.estimate,e.assignee_id,e.issue_type,e.title].map(i=>i??"").join("|");return`${e.id}|${e.updated_at}|${e.sprint_id??""}|${t}|${e.description==null?0:1}|${n}`}function cf(e,t){if(!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length)return!1;for(let n=0;n<e.length;n++)if(lf(e[n])!==lf(t[n]))return!1;return!0}const df=["status","priority"],uf=["assignee_id","sprint_id","issue_type"],fk={assignee_id:"unassigned",sprint_id:"no_sprint"},gk=["scope","project_id","sort_by","order","limit"],Zn=e=>(e||[]).map(t=>String(t).toLowerCase());function hk(e,t){if(e.search||t.search||t.sort_by==="random"||gk.some(n=>(e[n]??null)!==(t[n]??null))||t.label!==void 0&&t.label_match!=="any")return!1;for(const n of df)if(e[n]!==void 0&&(t[n]===void 0||!t[n].every(i=>e[n].includes(i))))return!1;for(const n of uf)if(e[n]!==void 0&&e[n]!==t[n])return!1;if(e.label!==void 0){if(t.label===void 0||e.label_match!==t.label_match)return!1;const n=Zn(e.label);if(!Zn(t.label).every(i=>n.includes(i)))return!1}if(e.exclude_label!==void 0){const n=Zn(t.exclude_label);if(!Zn(e.exclude_label).every(i=>n.includes(i)))return!1}return!0}function pf(e){const t=e.label===void 0?null:Zn(e.label),n=e.exclude_label===void 0?null:Zn(e.exclude_label);return i=>{for(const s of df)if(e[s]!==void 0&&!e[s].includes(i[s]))return!1;for(const s of uf){if(e[s]===void 0)continue;const o=e[s]===fk[s]?null:e[s];if((i[s]??null)!==o)return!1}if(t||n){const s=Zn((i.labels||[]).map(o=>o.name));if(t&&!t.some(o=>s.includes(o))||n&&n.some(o=>s.includes(o)))return!1}return!0}}function bk(e){if(e!=null&&e.search)return null;const t=Object.fromEntries(JSON.parse(tf(e)));let n=null,i=null;if(ke.forEach((r,l)=>{if(n&&r.ids.length>=n.ids.length)return;let c;try{c=Object.fromEntries(JSON.parse(l))}catch{return}hk(c,t)&&(n=r,i=l)}),!n)return null;Ga(i,n);const s=pf(t),o=n.ids.map(r=>st.get(r)).filter(r=>r&&s(r)),a=t.limit;return{rows:o,complete:!(typeof a=="number"&&n.ids.length>=a)}}function vk(){st.clear(),ke.clear(),It.clear(),an=null}ft((e,t,n)=>{if(e==="currentTeam"){((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&vk();return}if(e!=="issues"||an===null||!ke.has(an)||C()!=="issues")return;const i=ke.get(an);af(an,J(),i.meta)});let rn=0,Di=!1,ro=null,Ka=null,lo=0;const Xn=new Map;function Wa(){const e=document.getElementById("ws-status-badge");e&&(e.classList.toggle("hidden",rn===0&&!Di),e.textContent=Di?"Stopped":"Offline",e.title=Di?"Live updates stopped — reload to try again":"Live updates disconnected — reconnecting")}function We(e,t){return Xn.has(e)||Xn.set(e,new Set),Xn.get(e).add(t),()=>{var n;return(n=Xn.get(e))==null?void 0:n.delete(t)}}function yk(e){const t=Math.min(1e3*Math.pow(2,e),3e4),n=t*.25*(Math.random()*2-1);return Math.max(500,Math.round(t+n))}const wk=1e3;function Ya(){Ka&&(clearTimeout(Ka),Ka=null)}const $k="chaotic",Cc=4001,kk=4003,_k="chaotic.bearer.";function Ek(e){return[$k,_k+e]}function mf(e,{isReconnect:t=!1}={}){ro&&(clearTimeout(ro),ro=null),Ya();const n=Xw();n&&(n.onopen=null,n.onmessage=null,n.onclose=null,n.onerror=null,n.close(),dc(null)),!t&&(rn>0||Di)&&(rn=0,Di=!1,Wa());const i=h.getToken();if(!i)return;const s=++lo,a=`${window.location.protocol==="https:"?"wss:":"ws:"}//${window.location.host}/ws?team_id=${encodeURIComponent(e)}`;try{const r=new WebSocket(a,Ek(i));dc(r);let l=!1;const c=()=>{if(l||s!==lo)return;l=!0,Ya();const d=rn>0;d&&_("Live updates reconnected","success"),rn=0,Wa(),d&&Bc({type:"reconnected",entity:"connection",data:{}})};r.onopen=()=>{s===lo&&(console.log("WebSocket connected"),Ya(),Ka=setTimeout(c,wk))},r.onmessage=d=>{if(s!==lo)return;c();let p;try{p=JSON.parse(d.data)}catch(f){console.error("WebSocket: malformed message",f);return}Bc(p)},r.onclose=d=>{if(s!==lo)return;console.log("WebSocket disconnected"),Ya();const p=d==null?void 0:d.code;if(p===Cc||p===kk){dc(null),rn=0;const g=p===Cc&&Yl()===i;Di=!g,Wa();let b="forbidden";p===Cc&&(b=g?"unauthorized":"superseded"),Bc({type:b,entity:"connection",data:{code:p,teamId:e}});return}rn++,rn===1&&_("Live updates disconnected. Reconnecting...","warning"),Wa();const f=yk(rn-1);ro=setTimeout(()=>{ro=null,A()&&A().id===e&&mf(e,{isReconnect:!0})},f)},r.onerror=d=>{console.error("WebSocket error:",d)}}catch(r){console.error("Failed to connect WebSocket:",r)}}function Bc(e){const{type:t,entity:n,data:i}=e;if(!t||!n){console.warn("WebSocket: ignoring message with missing type/entity",e);return}const s={type:t,entity:n},o=Xn.get(`${n}:${t}`);if(o)for(const l of o)try{l(i,s)}catch(c){console.error(`WebSocket handler error (${n}:${t}):`,c)}const a=Xn.get(n);if(a)for(const l of a)try{l(i,s)}catch(c){console.error(`WebSocket handler error (${n}):`,c)}const r=Xn.get("*");if(r)for(const l of r)try{l(i,s)}catch(c){console.error("WebSocket handler error (*):",c)}}ft(e=>{e==="currentProject"&&C()==="rituals"&&queueMicrotask(()=>ff())});async function ff(){const e=Y();if(e){Vn("projects"),await Na(e,{tab:"sprint-rituals",replace:!0,onlyIfView:"projects"});return}const t=document.getElementById("rituals-content");t&&(t.innerHTML=W({icon:K.projects,heading:"Select a project",description:"Rituals live in each project's settings. Pick a project in the sidebar switcher, or press P."}))}async function xk(e,t){try{await h.approveAttestation(e,t),_("Ritual approved!","success"),await bo(),sd()}catch(n){I("approve ritual",n)}}function Dc(e){return e==="document"?`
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
        `:""}function Mc(e){var t,n;if(e==="document"){const i=(((t=document.getElementById("ritual-artifact-document"))==null?void 0:t.value)||"").trim();if(!i){_("This ritual requires the document you wrote for it.","error");return}return{document_id:i}}if(e==="url"){const i=(((n=document.getElementById("ritual-artifact-url"))==null?void 0:n.value)||"").trim();if(!i){_("This ritual requires a link to the artifact.","error");return}return{url:i}}return null}async function gf(e,t,n,i="",s=null,o=!1,a=null){document.getElementById("modal-title").textContent=`Sign off: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="complete-gate-ritual-form">
            <div class="form-group">
                <label for="gate-note">Note${o?" (required)":""}</label>
                <textarea id="gate-note" placeholder="Describe what was done..." ${o?"required":""}></textarea>
            </div>
            ${Dc(i)}
            <button type="submit" class="btn btn-primary">Sign off</button>
        </form>
    `,document.getElementById("complete-gate-ritual-form").addEventListener("submit",r=>{Ik(r,e,t,i,s,n,o,a)}),G()}async function Ik(e,t,n,i="",s=null,o="",a=!1,r=null){var p,f;e.preventDefault();const l=document.getElementById("gate-note").value.trim();if(a&&!l)return _("This sign-off needs a note.","error"),document.getElementById("gate-note").focus(),!1;const c=Mc(i);if(c===void 0)return!1;const d=(f=(p=e.target)==null?void 0:p.querySelector)==null?void 0:f.call(p,'button[type="submit"]');if(d!=null&&d.disabled)return!1;d&&(d.disabled=!0);try{await h.completeGateRitual(t,n,l||null,c)}catch(g){return d&&(d.disabled=!1),I("complete gate ritual",g),r&&r(),!1}try{if(_(o?`Signed off on ${o}.`:"Signed off.","success"),await bo(),s)return H(),await s(),!1;const g=T_();g&&!g.in_limbo?(H(),_("Limbo cleared! Next sprint is now active.","success")):sd()}catch(g){console.error("Failed to refresh after a sign-off:",g)}return!1}function Sk(e,t,n,i,s="",o=!0){document.getElementById("modal-title").textContent=`Attest: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="attest-ticket-ritual-form">
            ${i?`<p class="ritual-prompt-hint">${u(i)}</p>`:""}
            <div class="form-group">
                <label for="attest-ritual-note">Note (${o?"required":"optional"})</label>
                <textarea id="attest-ritual-note" placeholder="Describe what was done..." ${o?"required":""}></textarea>
            </div>
            ${Dc(s)}
            <button type="submit" class="btn btn-primary">Attest</button>
        </form>
    `,document.getElementById("attest-ticket-ritual-form").addEventListener("submit",a=>{Tk(a,e,t,s,o)}),G()}async function Tk(e,t,n,i="",s=!0){e.preventDefault();const o=document.getElementById("attest-ritual-note").value.trim();if(s&&!o)return _("A note is required for this attestation.","error"),!1;const a=Mc(i);if(a===void 0)return!1;try{await h.attestTicketRitual(t,n,o||null,a),_("Ritual attested!","success"),H(),await Mo(n)}catch(r){I("attest ticket ritual",r)}return!1}async function Lk(e,t){try{await h.attestTicketRitual(e,t),_("Ritual attested!","success"),await Mo(t)}catch(n){I("attest ticket ritual",n)}}async function Ak(e,t){try{await h.approveTicketRitual(e,t),_("Ritual approved!","success"),await Mo(t)}catch(n){I("approve ticket ritual",n)}}function hf(e,t,n,i=null){document.getElementById("modal-title").textContent=`Reject: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="reject-ticket-ritual-form">
            <p class="ritual-prompt-hint">The gate stays pending and the ticket does not move. The attester is told why and can try again.</p>
            <div class="form-group">
                <label for="reject-ritual-note">Reason (required)</label>
                <textarea id="reject-ritual-note" placeholder="What has to change before this can pass?" required></textarea>
            </div>
            <button type="submit" class="btn btn-danger">Reject</button>
        </form>
    `,document.getElementById("reject-ticket-ritual-form").addEventListener("submit",s=>{Ck(s,e,t,n,i)}),G()}async function Ck(e,t,n,i,s=null){e.preventDefault();const o=document.getElementById("reject-ritual-note").value.trim();if(!o)return _("A rejection needs a reason.","error"),!1;try{await h.rejectTicketRitual(t,n,o),_(`"${i}" rejected. The attester has been told why.`,"success"),H(),s&&await s()}catch(a){I("reject ritual",a)}return!1}function bf(e,t,n,i="",s=null,o=!1,a=null){document.getElementById("modal-title").textContent=`Sign off: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="complete-ticket-ritual-form">
            <div class="form-group">
                <label for="ticket-ritual-note">Note${o?" (required)":""}</label>
                <textarea id="ticket-ritual-note" placeholder="Describe what was done..." ${o?"required":""}></textarea>
            </div>
            ${Dc(i)}
            <button type="submit" class="btn btn-primary">Sign off</button>
        </form>
    `,document.getElementById("complete-ticket-ritual-form").addEventListener("submit",r=>{Bk(r,e,t,i,s,o,a)}),G()}async function Bk(e,t,n,i="",s=null,o=!1,a=null){var d,p;e.preventDefault();const r=document.getElementById("ticket-ritual-note").value.trim();if(o&&!r)return _("This sign-off needs a note.","error"),document.getElementById("ticket-ritual-note").focus(),!1;const l=Mc(i);if(l===void 0)return!1;const c=(p=(d=e.target)==null?void 0:d.querySelector)==null?void 0:p.call(d,'button[type="submit"]');if(c!=null&&c.disabled)return!1;c&&(c.disabled=!0);try{await h.completeTicketGateRitual(t,n,r||null,l)}catch(f){return c&&(c.disabled=!1),I("complete ticket ritual",f),a&&a(),!1}_("Signed off.","success"),H();try{s?await s():await Mo(n)}catch(f){console.error("Failed to refresh after a sign-off:",f)}return!1}ae({"approve-ticket-ritual":(e,t)=>{Ak(t.ritualId,t.issueId)},"reject-ticket-ritual":(e,t)=>{hf(t.ritualId,t.issueId,t.ritualName,()=>Mo(t.issueId))},"complete-ticket-ritual":(e,t)=>{bf(t.ritualId,t.issueId,t.ritualName,t.ritualArtifact||"",null,t.ritualNoteRequired==="1")},"attest-ticket-ritual-modal":(e,t)=>{Sk(t.ritualId,t.issueId,t.ritualName,t.ritualPrompt,t.ritualArtifact||"",t.ritualNoteRequired!=="")},"attest-ticket-ritual":(e,t)=>{Lk(t.ritualId,t.issueId)}});const Rc=/\[\[([^[\]\n]{0,80})$/;function Dk(e){return String(e||"").replace(/\s+/g," ").trim().replace(/[\\[\]`*_~<>&!|]/g,"\\$&")}function vf(e){return`/document/${encodeURIComponent(e)}`}function Mk(e){return`[${Dk(e.title)||"Untitled"}](${vf(e.id)})`}function Rk(e,t=(n=>(n=globalThis.location)==null?void 0:n.origin)()){if(!e||typeof e!="string")return null;let i;try{i=new URL(e,t||"http://localhost")}catch{return null}if(t&&i.origin!==t||!/^(\/|https?:\/\/)/i.test(e)||e.startsWith("//"))return null;const s=i.pathname.match(/^\/document\/([^/]+)\/?$/);if(!s)return null;let o;try{o=decodeURIComponent(s[1])}catch{return null}return jk.test(o)?o:null}const jk=/^[A-Za-z0-9_-]{1,64}$/;function Pk(e){for(const t of e.querySelectorAll("a")){const n=Rk(t.getAttribute("href"));if(!n){t.classList.remove("doc-link"),t.classList.length||t.removeAttribute("class");continue}t.classList.add("doc-link"),t.dataset.action="open-linked-document",t.dataset.documentId=n}}const yf=6;async function wf(e){const t=A();if(!t)return[];const n=(e||"").trim();try{const i=await h.getDocuments(t.id,null,n||null,null,yf);return(Array.isArray(i)?i:[]).slice(0,yf).map(s=>({id:s.id,title:String(s.title||"").replace(/\s+/g," ").trim()||"Untitled",icon:s.icon||null}))}catch{return[]}}function $f(e){const t=gt(e),n=document.createElement("template");return n.innerHTML=t,Nk(n.content,Ok),Pk(n.content),n.innerHTML}function qk(e){return`/issue/${encodeURIComponent(e)}`}function Nk(e,t){const n=document.createTreeWalker(e,NodeFilter.SHOW_TEXT,{acceptNode:function(o){let a=o.parentElement;for(;a&&a!==e;){if(a.tagName==="CODE"||a.tagName==="PRE"||a.tagName==="A")return NodeFilter.FILTER_REJECT;a=a.parentElement}return NodeFilter.FILTER_ACCEPT}},!1),i=[];let s;for(;s=n.nextNode();)i.push(s);i.forEach(o=>{t(o)})}function Ok(e){const t=e.textContent;if(!t)return;const n=/\b([A-Z]{2,10}-\d+)\b/g,i=/(^|\s)@([a-zA-Z0-9._-]+)/g,s=n.test(t),o=i.test(t);if(!s&&!o)return;const a=document.createDocumentFragment();let r=0,l=!1;const c=/\b([A-Z]{2,10}-\d+)\b|(^|\s)@([a-zA-Z0-9._-]+)/g;let d;for(;(d=c.exec(t))!==null;)if(l=!0,d.index>r&&a.appendChild(document.createTextNode(t.slice(r,d.index))),d[1]){const p=d[1],f=document.createElement("a");f.href=qk(p),f.className="issue-link",f.textContent=p,a.appendChild(f),r=d.index+d[0].length}else if(d[3]){d[2]&&a.appendChild(document.createTextNode(d[2]));const p=document.createElement("span");p.className="mention",p.textContent="@"+d[3],a.appendChild(p),r=d.index+d[0].length}l&&(r<t.length&&a.appendChild(document.createTextNode(t.slice(r))),e.parentNode.replaceChild(a,e))}function co(e){return e?$f(e):""}function Jn(e){return e?$f(e):""}const Qa=new Map;function jc(){var e;return`${((e=A())==null?void 0:e.id)??""}|${Y()??""}`}function Mi(e,t,n){Qa.set(e,{key:t,value:n})}function Za(e,t){const n=Qa.get(e);return n&&n.key===t?n.value:void 0}function uo(e,...t){for(const n of t)n!==e&&Qa.delete(n)}function Pc(){Qa.clear()}function Xa(e,t){if(e===t)return!0;try{return JSON.stringify(e)===JSON.stringify(t)}catch{return!1}}ft((e,t,n)=>{e==="currentTeam"&&((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&Pc(),e==="currentUser"&&((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&Pc()});function Hk(e){if(e.mention_handle)return e.mention_handle;const t=e.user_name||e.name,n=e.user_email||e.email;return t?t.split(" ")[0].toLowerCase():n?n.split("@")[0].toLowerCase():"user"}function Fk(e=[],t=[],{projectId:n}={}){const i=new Set,s=[];for(const o of e){const a=o.user_id||o.id;i.has(a)||(i.add(a),s.push({id:a,name:o.user_name||o.name||o.user_email||o.email||"User",email:o.user_email||o.email||"",handle:Hk(o),isAgent:!1}))}for(const o of t)!o.mention_handle||o.is_active===!1||o.idle||i.has(o.id)||n!==void 0&&o.agent_project_id&&o.agent_project_id!==n||(i.add(o.id),s.push({id:o.id,name:o.name||"Agent",email:"",handle:o.mention_handle,isAgent:!0}));return s}function kf(e,t={},n=6){const i=(e||"").toLowerCase();return Fk(Tt(),bt(),t).filter(s=>!i||s.handle.includes(i)||s.name.toLowerCase().includes(i)||s.email.toLowerCase().includes(i)).slice(0,n)}function Uk(e,t){return!(e.slice(0,t)+"\0"+e.slice(t)).replace(/(`{3,})[\s\S]*?(?:\1|$)/g,"").replace(/(`{1,2})[\s\S]*?\1/g,"").includes("\0")}function qc(e="new-comment",t="mention-suggestions",n={}){const i=document.getElementById(e),s=document.getElementById(t);if(!i||!s||(i.mentionContext=n,i.dataset.mentionsBound==="true"))return;i.dataset.mentionsBound="true";let o=-1,a=null,r=0,l=null,c=null;const d=()=>{s.classList.add("hidden"),s.innerHTML="",o=-1,a=null,c=null,r++,clearTimeout(l)},p=k=>{var E,L;const $=s.querySelectorAll(".mention-suggestion");$.length!==0&&(o=(k%$.length+$.length)%$.length,$.forEach((q,F)=>q.classList.toggle("highlighted",F===o)),(L=(E=$[o]).scrollIntoView)==null||L.call(E,{block:"nearest"}))},f=k=>{const $=i.selectionStart||0,E=i.value.slice(0,$).replace(/@([a-zA-Z0-9._-]*)$/,`@${k} `),L=i.value.slice($);i.value=E+L,i.focus(),d()},g=k=>{const $=i.selectionStart||0,E=i.value.slice(0,$),L=E.match(Rc);if(!L){d();return}const q=E.slice(0,L.index)+Mk(k);i.value=q+i.value.slice($),i.focus(),i.setSelectionRange(q.length,q.length),d(),i.dispatchEvent(new Event("input",{bubbles:!0}))},b=(k,$)=>{if(!k.length){d();return}c=$,s.innerHTML=k.map(E=>`
            <button type="button" class="mention-suggestion doc-ref-suggestion">
                <span class="mention-name">${E.icon?`${u(E.icon)} `:""}${u(E.title)}</span>
                <span class="mention-handle">document</span>
            </button>
        `).join(""),s.classList.remove("hidden"),a=E=>g(k[E]),s.querySelectorAll(".mention-suggestion").forEach((E,L)=>{E.addEventListener("click",()=>g(k[L])),E.addEventListener("mouseenter",()=>p(L))}),p(0)},w=k=>{const $=++r;clearTimeout(l),l=setTimeout(async()=>{const E=await wf(k);if($!==r)return;const L=i.selectionStart||0,q=i.value.slice(0,L).match(Rc);!q||q[1]!==k||i.hidden||document.activeElement===i&&b(E,k)},150)},y=()=>{if(r++,clearTimeout(l),i.hidden){d();return}const k=i.selectionStart||0;if(Uk(i.value,k)){d();return}const $=i.value.slice(0,k),E=$.match(Rc);if(E){c!==E[1]&&d(),c===null&&w(E[1]);return}const L=$.match(/(^|\s)@([a-zA-Z0-9._-]*)$/);if(!L){d();return}const q=L[2].toLowerCase(),F=kf(q,i.mentionContext||{});if(!F.length){d();return}s.innerHTML=F.map(j=>`
            <button type="button" class="mention-suggestion" data-handle="${m(j.handle)}">
                <span class="mention-name">${u(j.name)}${j.isAgent?' <span class="mention-kind">agent</span>':""}</span>
                <span class="mention-handle">@${u(j.handle)}</span>
            </button>
        `).join(""),s.classList.remove("hidden"),a=j=>f(F[j].handle),s.querySelectorAll(".mention-suggestion").forEach((j,te)=>{j.addEventListener("click",()=>f(j.dataset.handle)),j.addEventListener("mouseenter",()=>p(te))}),p(0)};i.addEventListener("input",y),i.addEventListener("click",y),i.addEventListener("keydown",k=>{const $=!s.classList.contains("hidden");if(k.key==="Escape"&&$){k.preventDefault(),k.stopPropagation(),d();return}$&&(k.key==="ArrowDown"?(k.preventDefault(),p(o+1)):k.key==="ArrowUp"?(k.preventDefault(),p(o-1)):(k.key==="Enter"||k.key==="Tab")&&s.querySelectorAll(".mention-suggestion")[o]&&a&&(k.preventDefault(),a(o)))}),i.addEventListener("blur",()=>{setTimeout(d,150)})}let Ce=null,_f=!1,ei=!1,Ef="new-comment";function Gk(){return Ce||(Ce=document.createElement("div"),Ce.className="quote-tooltip",Ce.setAttribute("role","button"),Ce.setAttribute("tabindex","0"),Ce.setAttribute("aria-label","Quote selection in comment"),Ce.textContent="Quote",Ce.addEventListener("keydown",e=>{(e.key==="Enter"||e.key===" ")&&(e.preventDefault(),e.stopPropagation(),Ja())}),Ce.addEventListener("mousedown",e=>{e.preventDefault(),e.stopPropagation()}),Ce.addEventListener("click",e=>{e.preventDefault(),e.stopPropagation(),Ja()}),document.body.appendChild(Ce),Ce)}function xf(e,t){const n=Gk();n.style.display="flex",ei=!0,n.style.left=`${e}px`,n.style.top=`${t-8}px`,n.style.transform="translate(-50%, -100%)",requestAnimationFrame(()=>{if(!ei)return;const i=n.getBoundingClientRect();i.left<4&&(n.style.left=`${4+i.width/2}px`),i.right>window.innerWidth-4&&(n.style.left=`${window.innerWidth-4-i.width/2}px`),i.top<4&&(n.style.top=`${t+8}px`,n.style.transform="translate(-50%, 0)")})}function po(){Ce&&(Ce.style.display="none"),ei=!1}function zk(){return ei}function If(e){if(!e)return null;const t=e.nodeType===Node.TEXT_NODE?e.parentElement:e;return t&&(t.closest(".description-content")||t.closest(".comment-content")||t.closest(".document-content"))||null}function Nc(){const e=window.getSelection();if(!e||e.isCollapsed||!e.rangeCount)return null;const t=e.getRangeAt(0),n=If(t.startContainer),i=If(t.endContainer);return!n||!i||n!==i?null:e.toString().trim()||null}function Vk(e){return e.split(`
`).map(t=>`> ${t}`).join(`
`)}function Ja(e=Ef){const t=Nc();if(!t)return!1;const n=document.getElementById(e);if(!n)return!1;const i=Vk(t),s=n.value,o=s&&!s.endsWith(`

`)?s.endsWith(`
`)?`
`:`

`:"";return n.value=s+o+i+`

`,n.dispatchEvent(new Event("input",{bubbles:!0})),window.getSelection().removeAllRanges(),po(),n.focus(),n.setSelectionRange(n.value.length,n.value.length),n.scrollIntoView&&n.scrollIntoView({behavior:"smooth",block:"nearest"}),!0}function Kk(){var i;if(!Nc())return!1;const t=window.getSelection().getRangeAt(0),n=((i=t.getBoundingClientRect)==null?void 0:i.call(t))??{left:0,width:0,top:0};return xf(n.left+n.width/2,n.top),!0}function Wk(e){const t=e.clientX,n=e.clientY;setTimeout(()=>{if(!Nc()){po();return}xf(t,n)},10)}function Sf({containerId:e="issue-detail-content",textareaId:t="new-comment",signal:n}={}){const i=document.getElementById(e);i&&(Ef=t,i.addEventListener("mouseup",Wk,n?{signal:n}:void 0),_f||(_f=!0,document.addEventListener("mousedown",s=>{ei&&Ce&&!Ce.contains(s.target)&&po()}),document.addEventListener("selectionchange",()=>{ei&&setTimeout(()=>{const s=window.getSelection();(!s||s.isCollapsed)&&po()},50)}),document.addEventListener("keydown",s=>{s.key==="Escape"&&ei&&(s.stopImmediatePropagation(),po())}),document.addEventListener("keyup",s=>{s.key!=="Escape"&&Kk()})))}function Tf(e){return e?e.replace(/^#{1,6}\s+/gm,"").replace(/\*\*([^*]+)\*\*/g,"$1").replace(/\*([^*]+)\*/g,"$1").replace(/__([^_]+)__/g,"$1").replace(/_([^_]+)_/g,"$1").replace(/`([^`]+)`/g,"$1").replace(/\[([^\]]+)\]\([^)]+\)/g,"$1").replace(/^[-*+]\s+/gm,"").replace(/^\d+\.\s+/gm,"").replace(/^>\s+/gm,"").replace(/\n+/g," ").trim():""}let _n=[],mo=[],er=null,he=new Set,Ri="list",ti=!1,Oc=null,tr=null,Hc=null,Fc=null,fo=null,Uc=0,Lf=0;function nr(e){if(fo!==e)return!1;const t=document.getElementById("document-detail-view");return!!t&&!t.classList.contains("hidden")}const Gc=bw();(Gc==="list"||Gc==="grid")&&(Ri=Gc);function Af(e){if(e!=="list"&&e!=="grid")return;Ri=e,e==="grid"&&ti&&zc(),vw(e);const t=document.getElementById("doc-view-list"),n=document.getElementById("doc-view-grid");t&&n&&(t.classList.toggle("active",e==="list"),n.classList.toggle("active",e==="grid"));const i=document.getElementById("doc-select-btn");i&&i.classList.toggle("hidden",e==="grid"),ln()}function Cf(){if(Ri!=="list")return;ti=!0,he.clear();const e=document.getElementById("doc-select-btn");e&&(e.textContent="Cancel",e.dataset.action="exit-selection-mode"),ln(),Pi()}function zc(){ti=!1,he.clear();const e=document.getElementById("doc-select-btn");e&&(e.textContent="Select",e.dataset.action="enter-selection-mode"),ln(),Pi()}function Yk(){Oc&&clearTimeout(Oc),Oc=setTimeout(()=>{ln()},300)}function Bf(){const e=document.getElementById("doc-search");e&&(e.value=""),ln()}async function Qk(){Bf()}function Zk(){var i;const e=document.getElementById("doc-filter-chips");if(!e)return;const t=((i=document.getElementById("doc-search"))==null?void 0:i.value)||"",n=[];if(t&&n.push(`<span class="filter-chip">Search: "${u(t)}" <button class="chip-clear" data-action="clear-doc-search">×</button></span>`),n.length>0){let s=n.join(" ");n.length>1&&(s+=' <button class="btn btn-secondary btn-tiny" data-action="clear-all-doc-filters">Clear all</button>'),e.innerHTML=s,e.classList.remove("hidden")}else e.innerHTML="",e.classList.add("hidden")}function Xk(){return _n}function ln(){var n,i,s;const e=((i=(n=document.getElementById("doc-search"))==null?void 0:n.value)==null?void 0:i.toLowerCase())||"",t=((s=document.getElementById("doc-sort"))==null?void 0:s.value)||"updated_desc";Zk(),mo=_n.filter(o=>{var a,r;if(e){const l=(a=o.title)==null?void 0:a.toLowerCase().includes(e),c=(r=o.content)==null?void 0:r.toLowerCase().includes(e);if(!l&&!c)return!1}return!0}),mo.sort((o,a)=>{switch(t){case"title_asc":return(o.title||"").localeCompare(a.title||"");case"title_desc":return(a.title||"").localeCompare(o.title||"");case"updated_asc":return new Date(o.updated_at)-new Date(a.updated_at);case"updated_desc":default:return new Date(a.updated_at)-new Date(o.updated_at)}}),s_("",Ri)}let ji=0;async function Jk(){var i;const e=er||((i=A())==null?void 0:i.id);if(!e)return;const t=++ji,n=Y()||null;try{const s=await h.getDocuments(e,n);if(t!==ji)return;Mi("documents",`${e}|${n??""}`,s),_n=s,ln()}catch(s){if(t!==ji)return;const o=document.getElementById("documents-list");o&&(o.innerHTML=W({icon:K.documents,heading:"Failed to load documents",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-documents"},variant:"error"})),I("load documents",s)}}ft(e=>{e==="currentProject"&&C()==="documents"&&Jk()});async function ni(e,t=null,{fromMemory:n=!1}={}){var r;if(e||(e=(r=A())==null?void 0:r.id),!e)return;er=e,vm(-1);const i=++ji;t===null&&(t=Y()||null);const s=`${e}|${t??""}`,o=n?Za("documents",s):void 0,a=document.getElementById("documents-list");o?(_n=o,ln()):a&&(a.innerHTML=Array(4).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="width: 24px"><div class="skeleton" style="width: 24px; height: 24px; border-radius: 4px;"></div></div>
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div class="skeleton skeleton-meta" style="margin-top: 6px;"></div>
            </div>
        </div>
    `).join(""));try{const l=await h.getDocuments(e,t);if(i!==ji)return;Mi("documents",s,l);const c=o&&Xa(_n,l);_n=l;const d=document.getElementById("doc-view-list"),p=document.getElementById("doc-view-grid");d&&p&&(d.classList.toggle("active",Ri==="list"),p.classList.toggle("active",Ri==="grid")),c||ln()}catch(l){if(i!==ji)return;const c=document.getElementById("documents-list");c&&(c.innerHTML=W({icon:K.documents,heading:"Failed to load documents",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-documents"},variant:"error"})),I("load documents",l)}}function Df(){var t,n;if(C()!=="documents"||!((t=document.getElementById("document-detail-view"))!=null&&t.classList.contains("hidden")))return;const e=er||((n=A())==null?void 0:n.id);e&&ni(e).catch(i=>console.error("Failed to refresh documents list:",i))}function e_(){return fo&&nr(fo)?fo:null}function Vc(e){nr(e)&&Ie(e,!1,{refresh:!0})}function Mf(e,t){nr(e)&&(_(t?`Document "${t}" was deleted`:"This document was deleted, or you can no longer see it","warning"),O("documents"))}function t_(e){return!e||e.length===0?"":e.slice(0,2).map(t=>`<span class="issue-label" style="background: ${ie(t.color)}20; color: ${ie(t.color)}">${u(t.name)}</span>`).join(" ")+(e.length>2?` <span class="text-muted">+${e.length-2}</span>`:"")}function n_(e){const t=e.labels&&e.labels.length>0?`<div class="grid-item-labels">${t_(e.labels)}</div>`:"";return`
    <div class="grid-item" data-doc-id="${m(e.id)}" data-action="view-document" data-document-id="${m(e.id)}">
      <div class="grid-item-header">
        <div class="grid-item-icon" style="background: var(--bg-tertiary)">
          ${u(e.icon)||"📄"}
        </div>
        <div class="grid-item-title">${u(e.title)}</div>
      </div>
      ${t}
      <div class="grid-item-description">${e.content?u(Tf(e.content).substring(0,100))+"...":"No content"}</div>
      <div class="grid-item-footer">
        <span>${e.project_id?"":'<span class="badge badge-secondary" title="Team-wide document">Global</span> '}${e.sprint_id?'<span class="badge badge-info" title="Sprint document">Sprint</span> ':""}${e.author_name?`By ${u(e.author_name)} · `:""}Updated ${new Date(e.updated_at).toLocaleDateString()}</span>
      </div>
    </div>
  `}function i_(e){const t=e.labels&&e.labels.length>0?e.labels.slice(0,2).map(r=>`<span class="issue-label" style="background: ${ie(r.color)}20; color: ${ie(r.color)}">${u(r.name)}</span>`).join(" ")+(e.labels.length>2?` <span class="text-muted">+${e.labels.length-2}</span>`:""):"",n=[];e.project_id||n.push('<span class="badge badge-secondary badge-small">Global</span>'),e.sprint_id&&n.push('<span class="badge badge-info badge-small">Sprint</span>');const i=e.content?Tf(e.content).substring(0,80):"No content",s=ti?`<div class="document-list-checkbox" data-action="toggle-doc-selection" data-doc-id="${m(e.id)}">
         <input type="checkbox" id="doc-check-${e.id}" ${he.has(e.id)?"checked":""}>
       </div>`:"";return`
    <div class="list-item document-list-item${ti&&he.has(e.id)?" selected":""}" data-action="${ti?"toggle-doc-selection":"view-document"}" data-document-id="${m(e.id)}" data-doc-id="${m(e.id)}">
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
  `}function s_(e="",t="list"){var c;const n=document.getElementById("documents-list");if(!n)return;he.clear(),Pi();const i=mo;if(i.length===0){const d=(c=document.getElementById("doc-search"))==null?void 0:c.value,p=Y(),f=d||p;n.innerHTML=W({icon:f?K.search:K.documents,heading:f?"No documents match your filters":"No documents yet",description:f?"Try different search terms or filters":"Create your first document to get started",...!f&&{cta:{label:"Create document",action:"showCreateDocumentModal"}}});return}const s=t==="grid"?n_:i_,o=t==="grid"?"documents-grid":"documents-list-view";if(!e){n.innerHTML=`<div class="${o}">${i.map(s).join("")}</div>`;return}const a={},r=se();i.forEach(d=>{let p,f;if(e==="project")if(p=d.project_id||"__global__",p==="__global__")f="Global (Team-wide)";else{const g=r.find(b=>b.id===d.project_id);f=g?g.name:"Unknown Project"}else e==="sprint"&&(p=d.sprint_id||"__no_sprint__",f=d.sprint_id?"Sprint":"No Sprint");a[p]||(a[p]={label:f,docs:[]}),a[p].docs.push(d)});let l="";for(const[d,p]of Object.entries(a)){const f=t==="grid"?"doc-group-content grid":"doc-group-content";l+=`
      <div class="doc-group">
        <div class="doc-group-header">
          <span class="doc-group-title">${u(p.label)}</span>
          <span class="doc-group-count">${p.docs.length}</span>
        </div>
        <div class="${f}">
          ${p.docs.map(s).join("")}
        </div>
      </div>
    `}n.innerHTML=l}function o_(e){he.has(e)?he.delete(e):he.add(e);const t=document.getElementById(`doc-check-${e}`);t&&(t.checked=he.has(e));const n=document.querySelector(`.grid-item[data-doc-id="${e}"]`);n&&n.classList.toggle("selected",he.has(e)),Pi()}function a_(){mo.forEach(e=>he.add(e.id)),mo.forEach(e=>{const t=document.getElementById(`doc-check-${e.id}`);t&&(t.checked=!0);const n=document.querySelector(`.grid-item[data-doc-id="${e.id}"]`);n&&n.classList.add("selected")}),Pi()}function Rf(){he.forEach(e=>{const t=document.getElementById(`doc-check-${e}`);t&&(t.checked=!1);const n=document.querySelector(`.grid-item[data-doc-id="${e}"]`);n&&n.classList.remove("selected")}),he.clear(),Pi()}function Pi(){const e=document.getElementById("doc-bulk-actions");e&&(ti?(e.classList.remove("hidden"),he.size>0?e.innerHTML=`
        <span class="bulk-count">${he.size} selected</span>
        <button class="btn btn-secondary btn-small" data-action="show-bulk-move-modal">Move to Project</button>
        <button class="btn btn-danger btn-small" data-action="bulk-delete-documents">Delete</button>
        <button class="btn btn-secondary btn-small" data-action="select-all-docs">Select All</button>
        <button class="btn btn-secondary btn-small" data-action="clear-doc-selection">Clear</button>
        <button class="btn btn-secondary btn-small" data-action="exit-selection-mode">Done</button>
      `:e.innerHTML=`
        <span class="bulk-count">Select documents</span>
        <button class="btn btn-secondary btn-small" data-action="select-all-docs">Select All</button>
        <button class="btn btn-secondary btn-small" data-action="exit-selection-mode">Done</button>
      `):(e.classList.add("hidden"),e.innerHTML=""))}async function r_(){if(he.size===0){_("No documents selected","error");return}const t=se().map(n=>`<option value="${n.id}">${u(n.name)}</option>`).join("");document.getElementById("modal-title").textContent=`Move ${he.size} Document${he.size>1?"s":""}`,document.getElementById("modal-content").innerHTML=`
    <form data-action="handle-bulk-move">
      <div class="form-group">
        <label for="bulk-move-project">Move to Project</label>
        <select id="bulk-move-project" required>
          <option value="">Global (Team-wide)</option>
          ${t}
        </select>
      </div>
      <p class="text-muted">This will move ${he.size} selected document${he.size>1?"s":""} to the chosen project.</p>
      <button type="submit" class="btn btn-primary">Move Documents</button>
    </form>
  `,G()}async function l_(e){var a,r;e.preventDefault();const t=document.getElementById("bulk-move-project").value||null,n=Array.from(he);let i=0;const s=[];for(const l of n)try{await h.updateDocument(l,{project_id:t}),i++}catch(c){console.error(`Failed to move document ${l}:`,c),s.push(((a=_n.find(d=>d.id===l))==null?void 0:a.title)||l)}H(),Rf(),s.length===0?_(`Moved ${i} document${i>1?"s":""}!`,"success"):_(`Moved ${i}, failed to move: ${s.join(", ")}`,"warning");const o=(r=A())==null?void 0:r.id;return await ni(o),!1}async function c_(){var o,a;if(he.size===0){_("No documents selected","error");return}const e=he.size;if(!confirm(`Are you sure you want to delete ${e} document${e>1?"s":""}? This cannot be undone.`))return;const t=Array.from(he);let n=0;const i=[];for(const r of t)try{await h.deleteDocument(r),n++}catch(l){console.error(`Failed to delete document ${r}:`,l),i.push(((o=_n.find(c=>c.id===r))==null?void 0:o.title)||r)}zc(),i.length===0?_(`Deleted ${n} document${n>1?"s":""}!`,"success"):_(`Deleted ${n}, failed to delete: ${i.join(", ")}`,"warning");const s=(a=A())==null?void 0:a.id;await ni(s)}async function d_(e){const t=/Mac|iPhone|iPad/.test(navigator.userAgent)?"⌘":"Ctrl";try{const n=await h.getDocumentComments(e.id);return`
      <div class="comments-section" id="doc-comments-section">
        <h3>Comments</h3>
        <div class="comments-list">${n.length===0?'<div class="comments-empty">No comments yet</div>':n.map(s=>{var o,a;return`
          <div class="comment" data-comment-id="${m(s.id)}">
            <div class="comment-avatar">${((a=(o=s.author_name)==null?void 0:o.charAt(0))==null?void 0:a.toUpperCase())||"U"}</div>
            <div class="comment-body">
              <div class="comment-header">
                <span class="comment-author">${u(s.author_name||"Unknown")}</span>
                ${Ta(s.author)}
                <span class="comment-date">${Pe(s.created_at)}</span>
              </div>
              <div class="comment-content markdown-body">${co(s.content)}</div>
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
    `}}function u_(e,t,n=null){const i=document.getElementById("new-doc-comment");if(!i)return;const s=Qp(e);s&&(i.value=s),i.addEventListener("input",()=>{Ia(e,i.value)},{signal:t}),i.addEventListener("keydown",o=>{var a;o.key==="Enter"&&(o.metaKey||o.ctrlKey)&&(o.preventDefault(),(a=i.closest("form"))==null||a.requestSubmit())},{signal:t}),qc("new-doc-comment","doc-mention-suggestions",{projectId:n})}async function Ie(e,t=!0,{refresh:n=!1}={}){const i=n?Uc:++Uc,s=++Lf,o=()=>i!==Uc||n&&(s!==Lf||!nr(e));try{t&&on();const a=await h.getDocument(e);if(o())return;fo=a.id,t&&history.pushState({documentId:e},"",`/document/${e}`);const r=document.getElementById("document-detail-view");n||(document.querySelectorAll(".view").forEach(S=>S.classList.add("hidden")),r.classList.remove("hidden"));const l=await d_(a);let c=null,d=null,p=!1;if(a.project_id){const U=se().find(x=>x.id===a.project_id);if(c=U?U.name:null,a.sprint_id)try{const x=await h.getSprint(a.sprint_id);d=x?x.name:null}catch(x){console.error("Failed to load sprint name:",x),p=!0}}let f=a.content||"";const g=Z.lexer(f);a.title&&g.length>0&&g[0].type==="heading"&&g[0].depth===1&&g[0].text.trim()===a.title.trim()&&(f=f.slice(g[0].raw.length).trimStart());const b=Xk(),w=b.findIndex(S=>S.id===a.id),y=w>0?b[w-1]:null,k=w>=0&&w<b.length-1?b[w+1]:null,$=w>=0,E=C()||"documents",L=a.labels&&a.labels.length>0?a.labels.map(S=>`
          <span class="issue-label" style="background: ${ie(S.color)}20; color: ${ie(S.color)}">
            ${u(S.name)}
            <button class="btn-remove-label" data-action="remove-label-from-doc" data-document-id="${m(a.id)}" data-label-id="${m(S.id)}" title="Remove label">&times;</button>
          </span>
        `).join(""):'<span class="text-muted">No Labels</span>';let q='<span class="text-muted">None</span>';try{const S=await h.getDocumentIssues(a.id);S.length>0&&(q=S.map(U=>`
          <div class="linked-item">
            <span class="linked-item-id">${u(U.identifier)}</span>
            <span class="linked-item-title">${u(U.title)}</span>
            <button class="btn btn-danger btn-tiny" data-action="unlink-document-issue" data-document-id="${m(a.id)}" data-issue-id="${m(U.id)}" title="Unlink">&times;</button>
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
              <span class="issue-nav-counter">${w+1} / ${b.length}</span>
              <button class="issue-nav-btn" ${k?`data-action="view-document" data-document-id="${m(k.id)}"`:"disabled"} title="Next document">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
              </button>
            </div>
            `:""}
            <span class="issue-detail-breadcrumb">${c?u(c)+" ›":""} ${u(a.title)}</span>
          </div>

          <h1 class="issue-detail-title">${a.icon?u(a.icon)+" ":""}${u(a.title)}</h1>

          <div class="document-content markdown-body">${f?Jn(f):'<p class="text-muted">No content</p>'}</div>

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
              <span class="property-value-static">${u(a.author_name||"Unknown")} ${Ta(a.author)}</span>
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
    `,tr&&tr.abort(),tr=new AbortController;const{signal:F}=tr,j=r.querySelector(".sidebar-overflow-trigger"),te=r.querySelector(".overflow-menu-dropdown");if(j&&te){const S=()=>{te.classList.add("hidden"),j.setAttribute("aria-expanded","false")},U=()=>{const x=te.classList.toggle("hidden");j.setAttribute("aria-expanded",String(!x))};j.addEventListener("click",U,{signal:F}),document.addEventListener("click",x=>{!j.contains(x.target)&&!te.contains(x.target)&&S()},{signal:F}),te.addEventListener("keydown",x=>{x.key==="Escape"&&(S(),j.focus())},{signal:F})}u_(a.id,F,a.project_id||null),Sf({containerId:"document-detail-content",textareaId:"new-doc-comment",signal:F}),Hc=y?y.id:null,Fc=k?k.id:null;const Q=S=>{if((S.metaKey||S.ctrlKey)&&S.shiftKey&&(S.key===">"||S.key==="."||S.code==="Period")&&Ja("new-doc-comment")){S.preventDefault();return}S.metaKey||S.ctrlKey||S.altKey||document.getElementById("document-detail-view").classList.contains("hidden")||S.target.tagName==="INPUT"||S.target.tagName==="TEXTAREA"||S.target.tagName==="SELECT"||S.target.isContentEditable||document.querySelector(".modal-overlay:not(.hidden)")||(S.key==="ArrowLeft"&&Hc?(S.preventDefault(),Ie(Hc)):S.key==="ArrowRight"&&Fc&&(S.preventDefault(),Ie(Fc)))};document.addEventListener("keydown",Q,{signal:F})}catch(a){o()||(n?(a==null?void 0:a.status)===404?Mf(e):console.error("Failed to refresh document detail:",a):I("load document",a))}}async function ir(e,t,n=null,i=!1){const s=document.getElementById(e);if(s){if(!t){s.innerHTML='<option value="">Select project first</option>',s.disabled=!0;return}try{const o=await h.getSprints(t);let a=n;if(i&&!n){const l=o.find(c=>c.status==="active");l&&(a=l.id)}const r=o.map(l=>`<option value="${l.id}" ${l.id===a?"selected":""}>${u(l.name)}</option>`).join("");s.innerHTML=`<option value="">None</option>${r}`,s.disabled=!1}catch{s.innerHTML='<option value="">Error loading sprints</option>',s.disabled=!0}}}function Kc(e,t=""){return`
    <div class="form-group">
      <label for="${e}">Content</label>
      <div class="editor-tabs">
        <button type="button" class="editor-tab active" id="${e}-tab-write" data-action="set-doc-editor-mode" data-target="${e}" data-mode="write">Write</button>
        <button type="button" class="editor-tab" id="${e}-tab-preview" data-action="set-doc-editor-mode" data-target="${e}" data-mode="preview">Preview</button>
      </div>
      <textarea id="${e}" style="min-height: 200px">${u(t)}</textarea>
      <div id="${e}-preview" class="markdown-body editor-preview" style="display: none;"></div>
    </div>
  `}function p_(e,t){const n=document.getElementById(`${e}-tab-write`),i=document.getElementById(`${e}-tab-preview`),s=document.getElementById(e),o=document.getElementById(`${e}-preview`);if(!n||!i||!s||!o)return;const a=t==="preview";if(n.classList.toggle("active",!a),i.classList.toggle("active",a),s.style.display=a?"none":"block",o.style.display=a?"block":"none",a){const r=s.value.trim();o.innerHTML=r?Jn(r):'<span class="text-muted">Nothing to preview.</span>'}}function Wc(e,t={title:"doc-title",content:"doc-content",icon:"doc-icon"},n=null){ac("the title, content and icon");const i=document.getElementById(t.title),s=document.getElementById(t.content),o=document.getElementById(t.icon),a=em(e);if(a){const l=fw(e),c=n!==null&&l!==null&&l.title===n.title&&l.content===n.content&&l.icon===n.icon,d=document.getElementById(`${t.content}-draft-warning`);n===null?(a.title&&i&&(i.value=a.title),a.content&&s&&(s.value=a.content),a.icon&&o&&(o.value=a.icon)):c?(i&&(i.value=a.title||""),s&&(s.value=a.content||""),o&&(o.value=a.icon||""),d&&(d.textContent="Restored your unsaved draft.",d.classList.remove("hidden"))):d&&(d.textContent="You have an unsaved draft from an older version of this document — it was not loaded here, to avoid overwriting newer changes.",d.classList.remove("hidden"))}const r=()=>{const l={title:(i==null?void 0:i.value)||"",content:(s==null?void 0:s.value)||"",icon:(o==null?void 0:o.value)||""};if(n!==null&&l.title===n.title&&l.content===n.content&&l.icon===n.icon){Sa(e,null);return}Sa(e,l,n)};[i,s,o].forEach(l=>l==null?void 0:l.addEventListener("input",r))}async function jf(){go=null;const e=se(),t=Mm()||"",n=e.map(i=>`<option value="${i.id}" ${i.id===t?"selected":""}>${u(i.name)}</option>`).join("");document.getElementById("modal-title").textContent="Create Document",document.getElementById("modal-content").innerHTML=`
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
      ${Kc("doc-content")}
      <div class="form-group">
        <label for="doc-icon">Icon (emoji)</label>
        <input type="text" id="doc-icon" placeholder="📄" maxlength="2">
      </div>
      <button type="submit" class="btn btn-primary">Create Document</button>
    </form>
  `,G(),Wc("new"),t&&await ir("doc-sprint",t,null,!0)}let go=null;async function m_(e,t,n){go=n||null;const s=se().map(o=>`<option value="${m(o.id)}" ${o.id===t?"selected":""}>${u(o.name)}</option>`).join("");document.getElementById("modal-title").textContent="Create Sprint Document",document.getElementById("modal-content").innerHTML=`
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
      ${Kc("doc-content")}
      <div class="form-group">
        <label for="doc-icon">Icon (emoji)</label>
        <input type="text" id="doc-icon" placeholder="📄" maxlength="2">
      </div>
      <button type="submit" class="btn btn-primary">Create Document</button>
    </form>
  `,G(),Wc("new"),t&&await ir("doc-sprint",t,e)}async function f_(e){var o;e.preventDefault();const t=(o=A())==null?void 0:o.id;if(!t)return _("No team selected","error"),!1;const n=document.getElementById("doc-project").value||null,i=document.getElementById("doc-sprint").value||null,s={title:document.getElementById("doc-title").value,content:document.getElementById("doc-content").value,icon:document.getElementById("doc-icon").value||null,project_id:n,sprint_id:i};try{if(await h.createDocument(t,s),Sa("new",null),await ni(t),H(),_("Document created!","success"),go){const a=go;go=null,a()}}catch(a){I("create document",a)}return!1}let sr=null,Yc=null,Qc=null,Zc=!1;async function Pf(e){try{const t=await h.getDocument(e);sr=e,Yc={title:t.title||"",content:t.content||""},Qc=null;const i=se().map(s=>`<option value="${s.id}" ${s.id===t.project_id?"selected":""}>${u(s.name)}</option>`).join("");document.getElementById("modal-title").textContent="Edit Document",document.getElementById("modal-content").innerHTML=`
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
        ${Kc("edit-doc-content",t.content||"")}
        <div class="form-group">
          <label for="edit-doc-icon">Icon (emoji)</label>
          <input type="text" id="edit-doc-icon" value="${m(t.icon||"")}" maxlength="2">
        </div>
        <button type="submit" class="btn btn-primary">Update Document</button>
      </form>
    `,G(),Wc(e,{title:"edit-doc-title",content:"edit-doc-content",icon:"edit-doc-icon"},{title:t.title||"",content:t.content||"",icon:t.icon||""}),t.project_id&&await ir("edit-doc-sprint",t.project_id,t.sprint_id)}catch(t){I("load document",t)}}async function g_(e,t){var a,r;e.preventDefault();const n=document.getElementById("edit-doc-project").value||null,i=document.getElementById("edit-doc-sprint").value||null,s={title:document.getElementById("edit-doc-title").value,content:document.getElementById("edit-doc-content").value,icon:document.getElementById("edit-doc-icon").value||null,project_id:n,sprint_id:i};if(Zc)return!1;Zc=!0;const o=(r=(a=e==null?void 0:e.target)==null?void 0:a.querySelector)==null?void 0:r.call(a,'button[type="submit"]');o&&(o.disabled=!0);try{return await h_(t,s)}finally{Zc=!1,o&&(o.disabled=!1)}}async function h_(e,t){var o;const n=document.getElementById("edit-doc-content-draft-warning"),i=sr===e?Yc:null,s=Qc;if(n&&i){let a=null;try{a=await h.getDocument(e)}catch{}const r=a&&{title:a.title||"",content:a.content||""},l=(d,p)=>d.title!==p.title||d.content!==p.content,c={title:t.title||"",content:t.content||""};if(sr!==e)return!1;if(r&&l(r,i)&&l(r,c)&&(!s||l(r,s))){const d=s!==null;return Qc=r,n.textContent=d?'This document was changed AGAIN by someone else since the last warning, so nothing was saved. Review your title and text, then save again to overwrite their newer version. It will stay recoverable via "View history".':'This document was changed by someone else while you were editing, so nothing was saved. Review your title and text, then save again to overwrite their version. It will stay recoverable via "View history".',(o=n.scrollIntoView)==null||o.call(n,{block:"nearest"}),n.classList.remove("hidden"),!1}}try{await h.updateDocument(e,t),sr=null,Yc=null;const a=em(e);a&&a.title===t.title&&a.content===t.content&&(a.icon||"")===(t.icon||"")&&Sa(e,null),H(),await Ie(e),_("Document updated!","success")}catch(a){I("update document",a)}return!1}async function b_(e){var t;if(confirm("Are you sure you want to delete this document?"))try{await h.deleteDocument(e);const n=(t=A())==null?void 0:t.id;await ni(n),O("documents"),_("Document deleted!","success")}catch(n){I("delete document",n)}}function v_(e,t){ir(e,t)}async function y_(e){document.getElementById("modal-title").textContent="Link Issue",document.getElementById("modal-content").innerHTML=`
    <form>
      <div class="form-group">
        <label for="link-issue-search">Search Issues</label>
        <input type="text" id="link-issue-search" placeholder="Search by title or ID..." data-action="search-issues-to-link" data-document-id="${m(e)}">
      </div>
      <div id="link-issue-results" class="link-results">
        <p class="empty-state-small">Enter a search term to find issues</p>
      </div>
    </form>
  `,G()}async function w_(e,t){var i;const n=document.getElementById("link-issue-results");if(!e||e.length<2){n.innerHTML='<p class="empty-state-small">Enter a search term to find issues</p>';return}try{const s=(i=A())==null?void 0:i.id,o=await h.searchIssues(s,e);if(o.length===0){n.innerHTML='<p class="empty-state-small">No issues found</p>';return}n.innerHTML=o.map(a=>`
      <div class="link-result-item" data-action="link-to-issue" data-document-id="${m(t)}" data-issue-id="${m(a.id)}">
        <span class="link-result-id">${u(a.identifier)}</span>
        <span class="link-result-title">${u(a.title)}</span>
      </div>
    `).join("")}catch{n.innerHTML='<p class="empty-state-small error">Error searching issues</p>'}}async function $_(e,t){try{await h.linkDocumentToIssue(e,t),H(),_("Issue linked!","success"),await Ie(e,!1)}catch(n){I("link issue",n)}}async function k_(e,t){if(confirm("Unlink this issue from the document?"))try{await h.unlinkDocumentFromIssue(e,t),_("Issue unlinked!","success"),await Ie(e,!1)}catch(n){I("unlink issue",n)}}let Xc=!1;async function __(e,t){if(e.preventDefault(),Xc)return!1;const n=document.getElementById("new-doc-comment"),i=n.value.trim();if(!i)return _("Please enter a comment","error"),!1;Xc=!0;try{const s=await h.createDocumentComment(t,i);n.value="",_("Comment added!","success"),Us(s),await Ie(t,!1)}catch(s){I("add comment",s)}finally{Xc=!1}return!1}async function E_(e){var n;const t=(n=A())==null?void 0:n.id;if(!t){_("No team selected","error");return}try{const i=await h.getLabels(t);if(i.length===0){document.getElementById("modal-title").textContent="Add Label",document.getElementById("modal-content").innerHTML=`
        <p class="empty-state-small">No labels available. Create labels in Settings.</p>
      `,G();return}const s=i.map(o=>`
      <div class="label-select-item" data-action="add-label-to-doc" data-document-id="${m(e)}" data-label-id="${m(o.id)}" style="cursor: pointer; padding: 0.5rem; border-radius: 4px; margin-bottom: 0.5rem; display: flex; align-items: center; gap: 0.5rem;">
        <span class="badge" style="background-color: ${ie(o.color)}; color: white;">${u(o.name)}</span>
        ${o.description?`<span class="text-muted">${u(o.description)}</span>`:""}
      </div>
    `).join("");document.getElementById("modal-title").textContent="Add Label",document.getElementById("modal-content").innerHTML=`
      <div class="label-select-list">${s}</div>
    `,G()}catch(i){I("load labels",i)}}async function x_(e,t){try{await h.addLabelToDocument(e,t),H(),_("Label added!","success"),await Ie(e,!1)}catch(n){I("add label",n)}}async function I_(e,t){try{await h.removeLabelFromDocument(e,t),_("Label removed!","success"),await Ie(e,!1)}catch(n){I("remove label",n)}}ae({"view-document":(e,t)=>{e.preventDefault(),Ie(t.documentId)},"set-doc-editor-mode":(e,t)=>{p_(t.target,t.mode)},"retry-load-documents":()=>{ni(er)},"retry-document-comments":(e,t)=>{Ie(t.documentId,!1)},"toggle-doc-selection":(e,t)=>{o_(t.docId)},"clear-doc-search":()=>{Bf()},"clear-all-doc-filters":()=>{Qk()},"show-bulk-move-modal":()=>{r_()},"bulk-delete-documents":()=>{c_()},"select-all-docs":()=>{a_()},"clear-doc-selection":()=>{Rf()},"exit-selection-mode":()=>{zc()},"enter-selection-mode":()=>{Cf()},"handle-bulk-move":e=>{l_(e)},"unlink-document-issue":(e,t)=>{k_(t.documentId,t.issueId)},"show-link-issue-modal":(e,t)=>{y_(t.documentId)},"add-document-comment":(e,t)=>{__(e,t.documentId)},"remove-label-from-doc":(e,t)=>{I_(t.documentId,t.labelId)},"show-add-label-to-doc-modal":(e,t)=>{E_(t.documentId)},"show-edit-document-modal":(e,t)=>{Pf(t.documentId)},"delete-document":(e,t)=>{b_(t.documentId)},"create-document":e=>{f_(e)},"update-doc-sprint-dropdown":(e,t,n)=>{v_(t.sprintSelect,n.value)},"update-document":(e,t)=>{g_(e,t.documentId)},"search-issues-to-link":(e,t,n)=>{w_(n.value,t.documentId)},"link-to-issue":(e,t)=>{$_(t.documentId,t.issueId)},"add-label-to-doc":(e,t)=>{x_(t.documentId,t.labelId)}});let Ot=[],or={},ar=new Set,cn=null,Jc=null,rr=[],ho=[],ed=[];function lr(){return or}function S_(){return Jc}function T_(){return cn}ft(e=>{e==="currentProject"&&C()==="sprints"&&En()});let td=0;async function En({fromMemory:e=!1}={}){wm(-1);const t=Y();if(!t){const a=document.getElementById("sprints-list");a&&(a.innerHTML=`
                <div class="empty-state">
                    <h3>Select a project</h3>
                    <p>Sprints belong to one project. Pick one in the sidebar switcher, or press P.</p>
                </div>
            `);return}const n=++td;G_();const i=document.getElementById("sprints-list"),s=jc(),o=e?Za("sprints",s):void 0;o?(Ot=o,qf()):i&&(i.innerHTML=Array(3).fill(0).map(()=>`
            <div class="skeleton-list-item">
                <div style="flex: 1">
                    <div class="skeleton skeleton-title"></div>
                    <div class="skeleton skeleton-meta" style="margin-top: 6px;"></div>
                </div>
            </div>
        `).join(""));try{const[,a]=await Promise.all([h.getCurrentSprint(t),h.getSprints(t)]),r=a.some(c=>c.status==="active")?a:await h.getSprints(t);if(n!==td)return;const l=o&&Xa(Ot,r);Ot=r,Mi("sprints",s,r),l||qf(),await bo()}catch(a){return n!==td?void 0:(i&&(i.innerHTML=W({icon:K.sprints,heading:"Failed to load sprints",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-sprints"},variant:"error"})),I("load sprints",a),!1)}return!0}function qf(){const e=document.getElementById("sprints-list");if(!e)return;const t=Ot.find(o=>o.status==="active"),n=Ot.find(o=>o.status==="planned"),i=Ot.filter(o=>o.status==="completed");let s="";if(t){const o=t.budget?`${t.points_spent||0} / ${t.budget} points`:"No budget set",a=t.budget&&(t.points_spent||0)>t.budget;s+=`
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
        `,s+=L_(t)}if(n){const o=n.budget_explicit===!0?"set by hand":n.budget_explicit===!1?"follows project default":"",a=(n.budget?`${n.budget} point budget`:"No budget set")+(o?` <span class="text-muted">· ${o}</span>`:"");s+=`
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
        `),e.innerHTML=s||W({icon:K.sprints,heading:"No sprints yet",description:"Sprints are created automatically when you close the current one, or you can create one from the project settings."})}function Nf(e){if(!e.activated_at)return"";const t=new Date(e.activated_at),n=e.closed_at?new Date(e.closed_at):new Date,i=Math.max(1,Math.round((n-t)/864e5));return e.closed_at?`activated ${ad(e.activated_at)}, closed ${ad(e.closed_at)} (${i} day${i===1?"":"s"})`:`activated ${ad(e.activated_at)}, ${i} day${i===1?"":"s"} so far`}function L_(e){if(!(e.budget!==null&&e.budget!==void 0))return`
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
                    <span>${u(Nf(e))||"not yet activated"}</span>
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
    `}let nd=0;async function qi(e,t=!0){var n;try{t&&on();const i=++nd,s=C(),o=await h.getSprint(e);if(i!==nd)return;if(!o){_("Sprint not found","error"),O("sprints");return}Jc=o;const a=(n=A())==null?void 0:n.id,[r,l,c]=await Promise.all([h.getIssues({sprint_id:e,limit:500}),h.getSprintTransactions(e).catch(d=>(console.error("Failed to load sprint transactions:",d),[])),a?h.getDocuments(a,o.project_id,null,e).catch(d=>(console.error("Failed to load sprint documents:",d),[])):[]]);if(i!==nd)return;rr=r,ed=l,ho=c,C()===s&&jt(rr),t&&history.pushState({sprintId:e,view:"sprint"},"",`/sprint/${e}`),C_()}catch(i){console.error("Failed to load sprint:",i),_("Failed to load sprint","error"),O("sprints")}}async function A_(e){if(!e||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(e)){_("Invalid sprint ID","error"),O("sprints",!1);return}try{await qi(e,!1)}catch{O("sprints",!1)}}function C_(){const e=Jc,t=rr;document.querySelectorAll(".view").forEach(g=>g.classList.add("hidden"));let n=document.getElementById("sprint-detail-view");n||(n=document.createElement("div"),n.id="sprint-detail-view",n.className="view",document.querySelector(".main-content").appendChild(n)),n.classList.remove("hidden");const i=C()||"sprints",s=t.filter(g=>Qs.includes(g.status)),o=t.filter(g=>g.status==="done"),a=t.filter(g=>g.status==="canceled"),r=g=>g.reduce((b,w)=>b+(w.estimate||0),0),l=r(t.filter(g=>g.status!=="canceled")),c=r(o),d=a.length>0?`<div class="stat-note">${a.length} canceled not counted</div>`:"";let p="";e.status==="active"?p='<span class="badge badge-status-active">Active</span>':e.status==="planned"?p='<span class="badge badge-status-planned">Planned</span>':e.status==="completed"&&(p='<span class="badge badge-status-completed">Completed</span>');const f=e.budget?`${e.points_spent||0} / ${e.budget} points`:`${e.points_spent||0} points spent`;n.innerHTML=`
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
                    ${u(Nf(e))}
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
                ${s.length===0?W({icon:K.issues,heading:"No open issues",description:"All issues in this sprint are completed"}):`
                    <div class="sprint-issues-list">
                        ${s.map(g=>id(g)).join("")}
                    </div>
                `}
            </div>

            <details class="sprint-detail-section" ${o.length>0?"open":""}>
                <summary><h3>Completed Issues (${o.length})</h3></summary>
                ${o.length===0?W({icon:K.issues,heading:"No completed issues",description:"Issues will appear here once marked done"}):`
                    <div class="sprint-issues-list">
                        ${o.map(g=>id(g)).join("")}
                    </div>
                `}
            </details>

            ${a.length>0?`
                <details class="sprint-detail-section">
                    <summary><h3>Canceled Issues (${a.length})</h3></summary>
                    <div class="sprint-issues-list">
                        ${a.map(g=>id(g)).join("")}
                    </div>
                </details>
            `:""}

            <div class="sprint-detail-section sprint-budget-section" id="sprint-budget-ledger">
                <h3>Budget Ledger</h3>
                ${D_()}
            </div>

            <div class="sprint-detail-section">
                <div class="sprint-section-header">
                    <h3>Documents (${ho.length})</h3>
                    <button class="btn btn-secondary btn-small" data-action="create-sprint-document"
                        data-sprint-id="${m(e.id)}"
                        data-project-id="${m(e.project_id)}">
                        + New Document
                    </button>
                </div>
                ${ho.length>0?`
                    <div class="sprint-issues-list">
                        ${ho.map(g=>B_(g)).join("")}
                    </div>
                `:W({icon:K.documents,heading:"No documents yet",description:"Create a sprint document to get started"})}
            </div>
        </div>
    `}function id(e){const n=["urgent","high","medium","low"].includes(e.priority)?e.priority:"",i=[..._m,"canceled"].includes(e.status)?e.status:"backlog",s=n?`badge-priority-${n}`:"",o=`status-dot-${i}`;return`
        <div class="sprint-issue-row" data-action="navigate-sprint-issue" data-issue-id="${m(e.id)}" data-issue-url="/issue/${encodeURIComponent(e.identifier)}">
            <span class="status-dot ${o}"></span>
            <span class="sprint-issue-identifier">${u(e.identifier)}</span>
            <span class="sprint-issue-title">${u(e.title)}</span>
            <span class="sprint-issue-meta">
                ${n?`<span class="badge ${s}">${K_(n)}</span>`:""}
                ${e.estimate!=null?`<span class="badge badge-estimate">${e.estimate}pt</span>`:""}
            </span>
        </div>
    `}function B_(e){const t=u(e.icon)||"📄";return`
        <div class="sprint-issue-row" data-action="navigate-sprint-document" data-document-id="${m(e.id)}" data-document-url="/document/${m(encodeURIComponent(e.id))}">
            <span class="sprint-issue-identifier">${t}</span>
            <span class="sprint-issue-title">${u(e.title||"Untitled")}</span>
            <span class="sprint-issue-meta">
                <span class="text-muted">${Pe(e.created_at)}</span>
            </span>
        </div>
    `}function D_(){const e=ed;if(!e||e.length===0)return`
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
                            <span class="ledger-item-date">${M_(n.created_at)}</span>
                        </div>
                    </div>
                `).join("")}
            </div>
        </div>
    `}function M_(e){return e?new Date(e).toLocaleDateString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}):""}function R_(e,t,n,i){const s=i?f$(i):"";document.getElementById("modal-title").textContent=`Edit Sprint: ${t}`,document.getElementById("modal-content").innerHTML=`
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
    `,G()}async function j_(e,t,n){var p,f,g,b;e.preventDefault();const i=(f=(p=document.getElementById("sprint-name"))==null?void 0:p.value)==null?void 0:f.trim(),s=document.getElementById("sprint-budget").value,o=s?parseInt(s):null,a=((g=document.querySelector('input[name="budget-scope"]:checked'))==null?void 0:g.value)||"this",r=(b=document.querySelector('form[data-action="handle-update-budget"]'))==null?void 0:b.dataset.currentBudget,l=r?parseInt(r):null,c=o!==l,d=Ot.find(w=>w.id===t);try{const w={};i&&(w.name=i);const y=a==="default"&&(d==null?void 0:d.status)==="planned"&&(d==null?void 0:d.budget_explicit)===!1;if(c&&!y&&(w.budget=o),Object.keys(w).length&&await h.updateSprint(t,w),a==="planned"){const $=Ot.filter(E=>E.status==="planned"&&E.id!==t);for(const E of $)await h.updateSprint(E.id,{budget:o})}a==="default"&&n&&await h.updateProject(n,{default_sprint_budget:o}),await En(),H(),_(`Budget updated${a==="planned"?" (and planned sprints)":a==="default"?" (and set as project default)":""}!`,"success")}catch(w){I("update budget",w)}return!1}const Of="The project has no default sprint budget, so this sprint (and later sprints that follow the default) will have no budget and arrears will not apply. Set a default in the project settings.";async function P_(e,t=null){const n=Ot.find(c=>c.id===e),i=n?se().find(c=>c.id===n.project_id):null;if(i&&i.default_sprint_budget===null&&!confirm(`${Of}

Follow the project default anyway?`))return;const s=c=>c==null?"unlimited":`${c} points`;t&&(t.disabled=!0);let o;try{o=await h.updateSprint(e,{budget_follows_default:!0})}catch(c){I("reset budget to project default",c),t&&(t.disabled=!1);try{await En()}catch{}return}const a=(o==null?void 0:o.name)||(n==null?void 0:n.name)||"Sprint",r=n&&"budget"in n?` (was ${s(n.budget)})`:"";let l;try{l=await En()!==!1}catch{l=!1}_(`'${a}' follows the project default budget again: ${s(o==null?void 0:o.budget)}${r}.`+(l?"":" Refresh to see it."),"success"),((o==null?void 0:o.budget)===null||(o==null?void 0:o.budget)===void 0)&&_(Of,"warning")}async function q_(e){const t=Ot.find(l=>l.id===e);if(!t)return;document.getElementById("modal-title").textContent="Close Sprint",document.getElementById("modal-content").innerHTML=`
        <div style="text-align: center; padding: 12px 0;">
            <p style="color: var(--text-secondary); margin-bottom: 16px;">Loading sprint details...</p>
        </div>
    `,G();const n=Qs;let i=0,s=!1,o=!1;try{const[l,c]=await Promise.all([h.getIssues({sprint_id:e,limit:500}),h.getRituals(t.project_id)]);i=l.filter(d=>n.includes(d.status)).length,s=c.some(d=>d.is_active&&d.trigger==="every_sprint")}catch(l){console.error("Failed to load sprint details:",l),o=!0}const a=t.points_spent||0,r=t.budget!==null&&t.budget!==void 0?`<strong>${a}</strong> / <strong>${t.budget}</strong> points spent`:`<strong>${a}</strong> points spent (no budget)`;document.getElementById("modal-content").innerHTML=`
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
    `}async function N_(e){try{const t=await h.closeSprint(e);await En(),Uf(),t.limbo?H_(t):_("Sprint completed!","success")}catch(t){I("complete sprint",t)}}async function bo(){const e=Y();if(e)try{cn=await h.getLimboStatus(e),O_()}catch(t){console.error("Failed to load limbo status:",t)}}function O_(){const e=document.getElementById("limbo-banner");if(e&&e.remove(),!cn||!cn.in_limbo)return;const t=document.createElement("div");t.id="limbo-banner",t.className="limbo-banner",t.innerHTML=`
        <div class="limbo-banner-content">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
            <span><strong>Sprint in Limbo</strong> - ${cn.pending_rituals.length} ritual(s) pending</span>
            <button class="btn btn-small" data-action="show-limbo-details-modal">View Details</button>
        </div>
    `;const n=document.querySelector(".main-content");n&&n.insertBefore(t,n.firstChild)}function H_(e){const t=Y();document.getElementById("modal-title").textContent="Sprint In Limbo",document.getElementById("modal-content").innerHTML=`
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
    `,G(),F_(t)}async function F_(e){try{const t=await h.getLimboStatus(e),n=document.getElementById("limbo-rituals-list");if(!n)return;if(t.pending_rituals.length===0){n.innerHTML="<p>No pending rituals.</p>";return}n.innerHTML=t.pending_rituals.map(i=>`
            <div class="limbo-ritual-item">
                <div class="ritual-status">
                    ${i.attestation?i.attestation.approved_at?'<span class="ritual-done">✓</span>':'<span class="ritual-pending">⏳</span>':'<span class="ritual-todo">○</span>'}
                </div>
                <div class="ritual-info">
                    <div class="ritual-name">${u(i.name)} <span class="ritual-mode">(${u(i.approval_mode)})</span></div>
                    <div class="ritual-prompt markdown-body">${gt(i.prompt)}</div>
                    ${od(i.attestation)}
                </div>
            </div>
        `).join("")}catch(t){console.error("Failed to load limbo rituals:",t)}}function sd(){var t,n;if(!cn)return;const e=Y();document.getElementById("modal-title").textContent="Limbo Status",(t=document.querySelector(".modal"))==null||t.classList.add("modal-wide"),document.getElementById("modal-content").innerHTML=`
        <div class="limbo-details">
            <p>Complete all pending rituals to exit limbo and activate the next sprint.</p>
            <div class="limbo-rituals-detail">
                ${cn.pending_rituals.map(i=>`
                    <div class="limbo-ritual-detail-item">
                        <div class="ritual-header">
                            <span class="ritual-status-icon">
                                ${i.attestation?i.attestation.approved_at?"✓":"⏳":"○"}
                            </span>
                            <strong>${u(i.name)}</strong>
                            <span class="badge badge-ritual-${m(i.approval_mode)}">${u(i.approval_mode)}</span>
                        </div>
                        <div class="ritual-prompt markdown-body">${gt(i.prompt)}</div>
                        ${od(i.attestation)}
                        ${U_(i,e)}
                    </div>
                `).join("")}
            </div>
            ${((n=cn.completed_rituals)==null?void 0:n.length)>0?`
                <h4>Completed</h4>
                <div class="completed-rituals">
                    ${cn.completed_rituals.map(i=>`
                        <div class="completed-ritual">
                            <div class="completed-ritual-header">✓ ${u(i.name)}</div>
                            ${od(i.attestation)}
                        </div>
                    `).join("")}
                </div>
            `:""}
        </div>
    `,G()}function od(e){return!e||!e.note?"":`
        <div class="ritual-attestation-note">
            <div class="attestation-note-header">
                <span class="attestation-by">${u(e.attested_by_name||"Unknown")}</span>
                ${e.attested_at?`<span class="attestation-time">${u(Pe(e.attested_at))}</span>`:""}
            </div>
            <div class="attestation-note-content markdown-body">${gt(e.note)}</div>
        </div>
    `}function U_(e,t){return e.attestation&&e.attestation.approved_at?'<div class="ritual-actions"><span class="text-success">Completed</span></div>':e.attestation&&!e.attestation.approved_at?`
            <div class="ritual-actions">
                <span class="text-warning">Pending approval</span>
                <button class="btn btn-small btn-primary" data-action="approve-ritual" data-ritual-id="${m(e.id)}" data-project-id="${m(t)}">Approve</button>
            </div>
        `:e.approval_mode==="gate"?`
            <div class="ritual-actions">
                <button class="btn btn-small btn-primary" data-action="complete-gate-ritual" data-ritual-id="${m(e.id)}" data-project-id="${m(t)}" data-ritual-name="${m(e.name)}" data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Complete</button>
            </div>
        `:'<div class="ritual-actions"><span class="text-muted">Awaiting agent attestation</span></div>'}async function Hf(e){for(const t of e)if(!ar.has(t))try{(await h.getSprints(t)).forEach(i=>{or[i.id]=i}),ar.add(t)}catch(n){console.error("Failed to load sprints for project",t,n)}}function G_(){or={},ar=new Set,rr=[],ed=[],ho=[],cr={}}function z_(e,t){t.forEach(n=>{or[n.id]=n}),ar.add(e)}let cr={};function V_(e){return cr[e]}function Ff(e,t){cr[e]=t??null}function Uf(){cr={}}ae({"retry-load-sprints":()=>En(),"view-sprint":(e,t,n)=>{if(!(e.type==="keydown"&&(n==null?void 0:n.tagName)==="BUTTON")){if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.sprintUrl,"_blank");return}qi(t.sprintId)}},"stop-propagation":()=>{},"show-edit-budget-modal":(e,t)=>{const n=t.budget?parseFloat(t.budget):null;R_(t.sprintId,t.sprintName,n,t.projectId)},"follow-default-budget":(e,t,n)=>{P_(t.sprintId,n)},"show-limbo-details-modal":()=>{sd()},"show-close-sprint-confirmation":(e,t)=>{q_(t.sprintId)},"handle-update-budget":(e,t)=>{j_(e,t.sprintId,t.projectId)},"close-modal":()=>{H()},"confirm-close-sprint":(e,t,n)=>{n.disabled=!0,H(),N_(t.sprintId)},"dismiss-limbo-modal":()=>{H(),bo()},"approve-ritual":(e,t)=>{xk(t.ritualId,t.projectId)},"complete-gate-ritual":(e,t)=>{gf(t.ritualId,t.projectId,t.ritualName,t.ritualArtifact||"",null,t.ritualNoteRequired==="1")},"scroll-to-budget-ledger":()=>{var e;(e=document.getElementById("sprint-budget-ledger"))==null||e.scrollIntoView({behavior:"smooth",block:"start"})},"navigate-sprint-issue":(e,t)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.issueUrl,"_blank");return}ge(t.issueId)},"create-sprint-document":async(e,t)=>{await m_(t.sprintId,t.projectId,()=>{qi(t.sprintId,!1)})},"navigate-sprint-document":(e,t)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.documentUrl,"_blank");return}Ie(t.documentId)}});function ad(e){return e?new Date(e).toLocaleDateString("en-US",{month:"short",day:"numeric"}):""}function K_(e){return{urgent:"Urgent",high:"High",medium:"Medium",low:"Low"}[e]||e}let Ht=[],rd=[],dr=-1,ld=null;const Gf=5,W_=new Set(["done","canceled"]),zf=new Set;function Y_(){return dr}function Q_(e){dr=e;const t=e>=0?document.querySelectorAll("#my-issues-list .issue-row")[e]:null;ld=(t==null?void 0:t.dataset.issueId)??null}const Vf=[{status:"in_progress",label:"In progress"},{status:"in_review",label:"In review"},{status:"todo",label:"Todo"},{status:"backlog",label:"Backlog"},{status:"done",label:"Done"},{status:"canceled",label:"Canceled"}];function Kf(e){const t=new Set(Vf.map(s=>s.status)),n=Vf.map(s=>({...s,issues:e.filter(o=>o.status===s.status)})),i=e.filter(s=>!t.has(s.status));return i.length&&n.push({status:"other",label:"Other",issues:i}),n.filter(s=>s.issues.length)}ft(e=>{e==="currentProject"&&C()==="my-issues"&&(Ni(),vo(),Oi())});function Ye(){return Ht}function ii(e){Ht=e}let cd=0;async function Ni(){var o;const e=A(),t=le();if(!e||!t)return;const n=++cd,i=(o=document.getElementById("my-issues-status-filter"))==null?void 0:o.value,s=Y();X_();try{const a={assignee_id:t.id,status:i||void 0,limit:1e3};let r;if(s?r=await h.getIssues({...a,project_id:s}):r=await h.getTeamIssues(e.id,a),n!==cd)return;Ht=Kf(r).flatMap(l=>l.issues),C()==="my-issues"&&jt(Ht),si()}catch(a){if(n!==cd)return;const r=document.getElementById("my-issues-list");r&&(r.innerHTML=W({icon:K.dashboard,heading:"Failed to load issues",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-my-issues"},variant:"error"})),I("load issues",a)}}async function Oi({showLoading:e=!0}={}){const t=A();if(!t)return;const n=document.getElementById("dashboard-activity-list");e&&n&&(n.innerHTML=`
            <div class="activity-item">
                <div class="activity-icon">⏳</div>
                <div class="activity-content">
                    <span class="activity-text">Loading activity...</span>
                </div>
            </div>
        `);try{const i=Y();rd=await h.getTeamActivities(t.id,0,10,{projectId:i}),Z_()}catch{n&&(n.innerHTML=W({icon:K.activity,heading:"Failed to load activity",description:"Check your connection and try again",variant:"error"}))}}function Z_(){const e=document.getElementById("dashboard-activity-list");if(e){if(!rd.length){e.innerHTML=W({icon:K.activity,heading:"No recent activity",description:"Create or update issues to see activity here"});return}e.innerHTML=rd.map(t=>{let n="";if(t.issue_identifier)n=` on <a href="#" class="activity-issue-link" data-action="navigate-to-issue-by-identifier" data-identifier="${m(t.issue_identifier)}"><strong>${u(t.issue_identifier)}</strong></a>`;else if(t.document_id&&t.document_title){const s=t.document_icon||"📄";n=` <a href="#" class="activity-doc-link" data-action="view-document" data-document-id="${m(t.document_id)}"><strong>${s} ${u(t.document_title)}</strong></a>`}else t.document_title&&(n=` <strong>${t.document_icon||"📄"} ${u(t.document_title)}</strong>`);const i=zd(t);return`
        <div class="activity-item">
            <div class="activity-icon" aria-hidden="true">${gh(t.activity_type)}</div>
            <div class="activity-content">
                <span class="activity-text">${Wd(t)}${n}</span>
                <span class="activity-actor">by ${u(i)}</span>
                <time class="activity-time" datetime="${m(t.created_at||"")}">${Pe(t.created_at)}</time>
            </div>
        </div>
    `}).join("")}}function X_(){const e=document.getElementById("my-issues-list");e&&(e.innerHTML=Array(5).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge"></div>
                </div>
            </div>
        </div>
    `).join(""))}function Wf(){Ni()}function si(){var a,r;const e=document.getElementById("my-issues-list");if(!e)return;e.classList.add("issue-list-linear");const t=Kf(Ht);Ht=t.flatMap(l=>l.issues),C()==="my-issues"&&jt(Ht),dr=-1;const n=document.getElementById("my-issues-count");if(n&&(n.textContent=Ht.length?String(Ht.length):""),Ht.length===0){e.innerHTML=W({icon:K.dashboard,heading:"No issues assigned to you",description:"Issues assigned to you will appear here"});return}const i=document.activeElement,s=e.contains(i)?(a=i.closest(".issue-row"))==null?void 0:a.dataset.issueId:null,o=s?(r=i.dataset)==null?void 0:r.dropdownType:null;if(e.innerHTML=t.map(l=>{const c=W_.has(l.status)&&!zf.has(l.status)&&l.issues.length>Gf,d=c?l.issues.slice(0,Gf):l.issues;return`
        <div class="dash-group" role="group" aria-labelledby="dash-group-${l.status}">
            <h4 class="dash-group-header" id="dash-group-${l.status}">
                <span class="dash-group-dot status-${l.status}" aria-hidden="true"></span>
                ${u(l.label)} <span class="dash-group-count">${l.issues.length}</span>
            </h4>
            ${d.map(p=>ci(p)).join("")}
            ${c?`<button type="button" class="dash-group-more" data-action="dash-show-all" data-status="${l.status}">Show all ${l.issues.length}</button>`:""}
        </div>`}).join(""),s){const l=[...e.querySelectorAll(".issue-row")].find(d=>d.dataset.issueId===s),c=l&&(o?l.querySelector(`[data-dropdown-type="${o}"]`):l.querySelector(".issue-title"));c==null||c.focus({preventScroll:!0})}if(ld){const l=[...e.querySelectorAll(".issue-row")],c=l.findIndex(d=>d.dataset.issueId===ld);c!==-1&&(l[c].classList.add("keyboard-selected"),dr=c)}}let dd=0,ur=[],Yf=null;async function vo(){var a;const e=document.getElementById("dashboard-sprint-status");if(!e)return;const t=++dd,n=Y(),i=`${((a=A())==null?void 0:a.id)??""}:${n??""}`;i!==Yf&&(Yf=i,yo=!1),ur=[];const s=se(),o=n?s.filter(r=>r.id===n):s;if(!o.length){e.innerHTML="";return}try{const r=o.map(async c=>{try{const d=await h.getCurrentSprint(c.id);if(!d)return null;let p={},f=!1;if(!n)return{project:c,sprint:d,statusCounts:p};try{const g=await h.getIssues({sprint_id:d.id,project_id:c.id,limit:500});for(const b of g)p[b.status]=(p[b.status]||0)+1}catch(g){console.error(`Failed to load issue counts for sprint ${d.id}:`,g),f=!0}return{project:c,sprint:d,statusCounts:p,countsFailed:f}}catch(d){return console.error(`Failed to load current sprint for project ${c.id}:`,d),null}}),l=(await Promise.all(r)).filter(Boolean);if(t!==dd)return;ur=l,tg(l,{single:!!n})}catch(r){if(t!==dd)return;console.error("Failed to load sprint status:",r),e.innerHTML=W({icon:K.dashboard,heading:"Couldn't load sprint status",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-sprint-status"},variant:"error"})}}const Qf=5;let yo=!1;const Zf=["done","in_review","in_progress","todo","backlog"];function pr(e){const t=e.points_spent||0,n=e.budget!==null&&e.budget!==void 0,i=n?e.budget:null,s=n&&t>i,o=n?i>0?Math.min(100,Math.round(t/i*100)):t>0?100:0:null,a=e.limbo?"limbo":s?"arrears":n&&o>=80?"near":"";return{spent:t,budget:i,hasBudget:n,overBudget:s,pct:o,state:a}}function J_(e){const t=({sprint:n})=>{const i=pr(n);return n.limbo?[0,0]:i.overBudget?[1,-(i.spent-i.budget)]:i.hasBudget?[2,-i.pct]:[3,-i.spent]};return e.map((n,i)=>({d:n,r:t(n),i})).sort((n,i)=>n.r[0]-i.r[0]||n.r[1]-i.r[1]||n.i-i.i).map(n=>n.d)}function eE(e){if(!e.activated_at)return null;const t=Date.now()-new Date(e.activated_at);return Number.isFinite(t)?Math.max(0,Math.floor(t/864e5))+1:null}function tE(e){return e.hasBudget?e.overBudget?`<strong>${e.spent-e.budget}</strong> pts over budget <span class="sprint-focus-muted">· ${e.spent}/${e.budget}</span>`:`<strong>${e.budget-e.spent}</strong> pts left <span class="sprint-focus-muted">· ${e.spent}/${e.budget}</span>`:`<strong>${e.spent}</strong> pts spent <span class="sprint-focus-muted">· no budget</span>`}function nE(e,t){return e.limbo?'<span class="badge badge-warning" title="Closed, waiting on sprint rituals">Limbo</span>':t.overBudget?'<span class="badge badge-danger" title="Over budget: close the sprint to keep working">Arrears</span>':""}const iE={near:"is-near",arrears:"is-over",limbo:"is-limbo"};function Xf(e){return iE[e.state]||""}function Jf(e){return`<span class="meter ${Xf(e)}" aria-hidden="true"><span class="meter-fill" style="width: ${e.pct}%"></span></span>`}function sE(e,t){return e.limbo?"in limbo":t.overBudget?"in arrears":t.state==="near"?"nearly spent":""}function eg(e){return`data-action="view-sprint" data-sprint-id="${m(e.id)}" data-sprint-url="/sprint/${m(e.id)}"`}function oE({sprint:e,statusCounts:t,countsFailed:n}){const i=pr(e),s=t||{},o=Object.values(s).reduce((d,p)=>d+p,0),a=eE(e),r=n?"Issue counts unavailable":o?`${o} issue${o===1?"":"s"}`:"No issues planned",l=[a?`Day ${a}`:"",r].filter(Boolean).join(" · ");let c="";return e.limbo?c="Closed and waiting on sprint rituals before the next sprint starts.":i.overBudget&&(c="Over budget. Close the sprint to keep moving tickets."),`
        <button type="button" class="sprint-focus ${i.state}" ${eg(e)}>
            <span class="sprint-focus-top">
                <span class="sprint-focus-name">${u(e.name)}</span>
                ${nE(e,i)}
                <span class="sprint-focus-meta">${u(l)}</span>
            </span>
            <span class="sprint-focus-headline">${tE(i)}</span>
            ${i.hasBudget?Jf(i):""}
            ${o?`
                <span class="sprint-issue-breakdown">
                    <span class="sprint-stacked-bar" aria-hidden="true">
                        ${Zf.filter(d=>s[d]).map(d=>`<span class="sprint-stacked-segment status-${d}" style="width: ${s[d]/o*100}%"></span>`).join("")}
                    </span>
                    <span class="sprint-status-counts">
                        ${Zf.filter(d=>s[d]).map(d=>`<span class="sprint-count-label status-${d}">${s[d]} ${ze(d)}</span>`).join("")}
                    </span>
                </span>
            `:""}
            ${c?`<span class="sprint-focus-note ${i.state}">${c}</span>`:""}
        </button>
    `}function aE({project:e,sprint:t}){const n=pr(t),i=n.hasBudget?`${n.spent}/${n.budget}`:`${n.spent}`,s=sE(t,n),o=`${e.name}: ${t.name}, ${n.hasBudget?`${n.spent} of ${n.budget} pts`:`${n.spent} pts, no budget`}${s?`, ${s}`:""}`;return`
        <li>
            <button type="button" class="sprint-row ${n.state}" ${eg(t)} title="${m(o)}">
                <span class="state-dot ${Xf(n)}" aria-hidden="true"></span>
                <span class="sprint-row-project">${u(e.name)}</span>
                <span class="sprint-row-sprint">${u(t.name)}</span>
                ${n.hasBudget?Jf(n):'<span class="sprint-row-nometer" aria-hidden="true"></span>'}
                <span class="meter-label">${i}<span class="sprint-row-unit"> pts</span>${n.hasBudget?"":'<span class="sr-only">, no budget</span>'}</span>
                ${s?`<span class="sr-only">, ${s}</span>`:""}
            </button>
        </li>
    `}function tg(e,{single:t=e.length===1&&!!Y()}={}){const n=document.getElementById("dashboard-sprint-status");if(!n)return;if(!e.length){n.innerHTML="";return}if(t){n.innerHTML=`
            <div class="section-header">
                <h3>Current sprint</h3>
            </div>
            ${oE(e[0])}
        `;return}const i=J_(e),s=i.filter(({sprint:d})=>d.limbo).length,o=i.filter(({sprint:d})=>!d.limbo&&pr(d).overBudget).length,a=[o?`${o} in arrears`:"",s?`${s} in limbo`:""].filter(Boolean).join(" · "),r=i.length>Qf,l=yo?i:i.slice(0,Qf),c=i.length-l.length;n.innerHTML=`
        <div class="section-header">
            <h3>Active sprints</h3>
            <span class="section-count">${i.length}</span>
            ${a?`<span class="sprint-attention">${a}</span>`:""}
        </div>
        <ul class="sprint-rows" id="dashboard-sprint-rows">
            ${l.map(aE).join("")}
        </ul>
        ${r?`<button type="button" class="dash-group-more sprint-rows-more" data-action="dash-sprints-toggle" aria-expanded="${yo}" aria-controls="dashboard-sprint-rows">${c>0?`Show all ${i.length}`:"Show fewer"}</button>`:""}
    `}ae({"filter-my-issues":()=>Wf(),"navigate-to-issue-by-identifier":(e,t)=>{e.preventDefault(),Ha(t.identifier)},"retry-load-my-issues":()=>Ni(),"dash-show-all":(e,t)=>{zf.add(t.status),si()},"retry-load-sprint-status":()=>vo(),"dash-sprints-toggle":()=>{var e;ur.length&&(yo=!yo,tg(ur,{single:!1}),(e=document.querySelector('#dashboard-sprint-status [data-action="dash-sprints-toggle"]'))==null||e.focus())}});const ng=[{id:"none",label:"No template",title:"",description:""},{id:"bug",label:"Bug report",title:"Bug: ",description:`## Summary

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
`}];function wo(e=null){const t=e||Y()||"";bg([]);const n=se().map(a=>`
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
                        ${dt("backlog")}
                        <span id="create-issue-status-label">Backlog</span>
                    </button>
                    <button type="button" class="toolbar-btn" data-action="toggle-create-dropdown" data-dropdown-type="priority">
                        ${yt("no_priority")}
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
                                ${ng.map(a=>`<option value="${a.id}">${a.label}</option>`).join("")}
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
    `,um(document.getElementById("create-issue-project")),G(),br(),ac("the title and description");const i=document.getElementById("create-issue-title"),s=document.getElementById("create-issue-description"),o=gw();o.title&&(i.value=o.title),o.description&&(s.value=o.description),i.addEventListener("input",()=>{tm(i.value,s.value)}),s.addEventListener("input",()=>{tm(i.value,s.value)}),i.focus()}function rE(){const e=document.getElementById("create-issue-options-panel"),t=document.getElementById("more-options-toggle");if(e&&t){const n=e.classList.toggle("collapsed");t.classList.toggle("expanded"),e.toggleAttribute("inert",n),t.setAttribute("aria-expanded",String(!n))}}function lE(e){const t=ng.find(s=>s.id===e);if(!t)return;const n=document.getElementById("create-issue-title"),i=document.getElementById("create-issue-description");n&&t.title!==void 0&&(n.value=t.title),i&&t.description!==void 0&&(i.value=t.description)}function ig(e,t){const n=se().find(i=>i.id===t);bg([]),document.getElementById("modal-title").textContent="",document.getElementById("modal-content").innerHTML=`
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
                        ${dt("backlog")}
                        <span id="create-issue-status-label">Backlog</span>
                    </button>
                    <button type="button" class="toolbar-btn" data-action="toggle-create-dropdown" data-dropdown-type="priority">
                        ${yt("no_priority")}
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
    `,G(),br(),document.getElementById("create-issue-title").focus()}async function cE(e,t){const n=document.getElementById("create-issue-title").value.trim(),i=document.getElementById("create-issue-description").value.trim(),s=document.getElementById("create-issue-status").value,o=document.getElementById("create-issue-priority").value,a=document.getElementById("create-issue-type").value||"task",r=document.getElementById("create-issue-assignee").value||null,l=document.getElementById("create-issue-estimate").value,c=l?parseInt(l):null;if(!n){_("Please enter a title","error");return}try{const d=await h.createIssue(t,{title:n,description:i||null,status:s,priority:o,issue_type:a,assignee_id:r,estimate:c,label_ids:hg(),parent_id:e});H(),_(`Created sub-issue ${d.identifier}`,"success"),ge(e)}catch(d){I("create sub-issue",d)}}async function dE(e,t,n){var a,r;nn();const s=(n||t.currentTarget).getBoundingClientRect(),o=document.createElement("div");if(o.className="inline-dropdown dropdown-positioning",o.style.top=`${s.top-8}px`,o.style.left=`${s.left}px`,o.style.transform="translateY(-100%)",o.style.animation="none",e==="status"){const l=document.getElementById("create-issue-status").value;o.innerHTML=`
            <div class="dropdown-header">Status</div>
            ${_m.map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="status" data-value="${c}" data-label="${m(ze(c))}">
                    ${dt(c)}
                    <span>${ze(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="priority"){const l=document.getElementById("create-issue-priority").value;o.innerHTML=`
            <div class="dropdown-header">Priority</div>
            ${pc.map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="priority" data-value="${c}" data-label="${m(je(c))}">
                    ${yt(c)}
                    <span>${je(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="type"){const l=document.getElementById("create-issue-type").value;o.innerHTML=`
            <div class="dropdown-header">Type</div>
            ${["task","bug","feature","chore","docs","tech_debt","refactor","epic"].map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="type" data-value="${c}" data-label="${m(Ve(c))}">
                    <span class="issue-type-badge type-${c}">${Ve(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="labels")if(!A())o.innerHTML='<div class="dropdown-header">Select a team first</div>';else{let l=cc(),c=!1;if(l.length===0)try{l=await h.getLabels(A().id),Ks(l)}catch(d){console.error("Failed to load labels:",d),c=!0}fd(o,{failed:c}),document.body.appendChild(o),requestAnimationFrame(()=>{requestAnimationFrame(()=>{o.classList.remove("dropdown-positioning")})}),zs(o,{multiSelect:!0});return}else if(e==="assignee"){const l=document.getElementById("create-issue-assignee").value,c=so({keepId:l});o.innerHTML=`
            <div class="dropdown-header">Assignee</div>
            <button class="dropdown-option ${l?"":"selected"}" data-action="set-create-field" data-field="assignee" data-value="" data-label="Assignee">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>
                <span>Unassigned</span>
            </button>
            ${c.length===0?`
                <div class="dropdown-empty">No team members or agents found</div>
            `:c.map(({assignee:d,indent:p})=>{const f=xt(d)||"User";return`
                <button class="dropdown-option ${d.id===l?"selected":""}" data-action="set-create-field" data-field="assignee" data-value="${m(d.id)}" data-label="${m(f)}">
                    ${mt(d,"avatar-small")}
                    <span>${Fa(d,p)}</span>
                </button>
            `}).join("")}
        `}else if(e==="estimate"){const l=document.getElementById("create-issue-estimate").value,c=(a=document.getElementById("create-issue-project"))==null?void 0:a.value,d=Li(c);o.innerHTML=`
            <div class="dropdown-header">Estimate</div>
            ${d.map(p=>{const f=p.value===null?"":String(p.value);return`
                <button class="dropdown-option ${f===l?"selected":""}${p.value===0?" dropdown-option-zero-estimate":""}" data-action="set-create-field" data-field="estimate" data-value="${m(f)}" data-label="${m(p.value!==null?p.label:"Estimate")}"${p.value===0?` title="${m(gc)}"`:""}>
                    <span>${u(p.label)}</span>
                </button>
            `}).join("")}
        `}else if(e==="sprint"){const l=document.getElementById("create-issue-sprint").value,c=(r=document.getElementById("create-issue-project"))==null?void 0:r.value;if(!c)o.innerHTML='<div class="dropdown-header">Select a project first</div>';else try{const p=(await h.getSprints(c)).filter(f=>f.status!=="completed");o.innerHTML=`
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
                `}catch{o.innerHTML='<div class="dropdown-header">Failed to load sprints</div>'}}document.body.appendChild(o),requestAnimationFrame(()=>{requestAnimationFrame(()=>{o.classList.remove("dropdown-positioning")})}),zs(o)}function uE(){const e=document.getElementById("create-issue-sprint"),t=document.getElementById("create-issue-sprint-label");e&&(e.value=""),t&&(t.textContent="Sprint")}function pE(e,t,n){document.getElementById(`create-issue-${e}`).value=t,document.getElementById(`create-issue-${e}-label`).textContent=n,rc();const i=u(n),s=document.querySelector(`.create-issue-modal .toolbar-btn[data-action="toggle-create-dropdown"][data-dropdown-type="${e}"]`);if(e==="status")s&&(s.innerHTML=`${dt(t)}<span id="create-issue-status-label">${i}</span>`);else if(e==="priority")s&&(s.innerHTML=`${yt(t)}<span id="create-issue-priority-label">${i}</span>`);else if(e==="type"){const o=document.getElementById("create-issue-type-btn");o&&(o.innerHTML=`<span class="issue-type-badge type-${t}">${Ve(t)}</span><span id="create-issue-type-label">${i}</span>`)}nn(),s==null||s.focus()}async function sg({keepOpen:e=!1}={}){var w,y;const t=document.getElementById("create-issue-project").value,n=document.getElementById("create-issue-title").value.trim(),i=document.getElementById("create-issue-description").value.trim(),s=document.getElementById("create-issue-status").value,o=document.getElementById("create-issue-priority").value,a=document.getElementById("create-issue-type").value||"task",r=document.getElementById("create-issue-assignee").value||null,l=document.getElementById("create-issue-estimate").value,c=l?parseInt(l):null,d=((w=document.getElementById("create-issue-sprint"))==null?void 0:w.value)||null,p=(y=document.getElementById("create-issue-due-date"))==null?void 0:y.value,f=p?new Date(`${p}T00:00:00Z`).toISOString():null;if(!t){_("Please select a project","error");return}if(!n){_("Please enter a title","error");return}const g=document.getElementById("btn-create-issue"),b=document.getElementById("btn-create-and-new");g&&(g.disabled=!0),b&&(b.disabled=!0);try{const k=await h.createIssue(t,{title:n,description:i||null,status:s,priority:o,issue_type:a,assignee_id:r,estimate:c,sprint_id:d,label_ids:hg(),due_date:f});_(`Created ${k.identifier}`,"success"),hw(),C()==="issues"?Ut():C()==="my-issues"&&Ni(),e?(document.getElementById("create-issue-title").value="",document.getElementById("create-issue-description").value="",Hw(),document.getElementById("create-issue-title").focus()):(H(),ge(k.id))}catch(k){I("create issue",k)}finally{g&&(g.disabled=!1),b&&(b.disabled=!1)}}async function mE(){await sg({keepOpen:!1})}async function fE(){await sg({keepOpen:!0})}ae({"toggle-create-dropdown":(e,t,n)=>{dE(t.dropdownType,e,n)},"set-create-field":(e,t)=>{pE(t.field,t.value,t.label)},"create-issue-submit":()=>{mE()},"create-issue-and-new":()=>{fE()},"update-create-project":()=>{uE()},"apply-template":e=>{lE(e.target.value)},"toggle-create-options":()=>{rE()},"create-sub-issue-submit":(e,t)=>{cE(t.parentId,t.projectId)}});function $o(e){if(!e||typeof e!="object")return!1;let t=!1;e.open_children&&e.open_children.message&&(_(e.open_children.message,"warning"),t=!0);const n=e.parent_prompt;return n&&n.id&&(gE(n,e.project_id),t=!0),t}function gE(e,t){const n=document.getElementById("modal-title"),i=document.getElementById("modal-content");!n||!i||(n.textContent=`Close ${e.identifier}?`,i.innerHTML=`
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
    `,G())}async function hE(e,t){try{const n=await h.updateIssue(e,{status:"done"});H(),_(`${t} closed`,"success"),$o(n)}catch(n){I(`close ${t}`,n)}}ae({"parent-prompt-dismiss":()=>H(),"parent-prompt-close":(e,t)=>hE(t.parentId,t.identifier),"parent-prompt-add":(e,t)=>{H(),ig(t.parentId,t.projectId)}});function xn(){const e=document.getElementById("status-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function oi(){const e=document.getElementById("priority-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function ai(){const e=document.getElementById("label-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function ri(){const e=document.getElementById("exclude-label-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function mr(){const e=document.getElementById("group-by-select");return e?e.value:""}const og=[{key:"status",label:"Status"},{key:"priority",label:"Priority"},{key:"type",label:"Type"},{key:"assignee",label:"Assignee"},{key:"sprint",label:"Sprint"},{key:"labels",label:"Labels"},{key:"exclude_labels",label:"Exclude Labels"}],ud=["done","canceled"],bE=Qs,vE="all";function ag(e,t){return e.length===t.length&&t.every(n=>e.includes(n))}function Hi(e=xn()){return e.length===0?"all":ag(e,Qs)?"open":ag(e,ud)?"closed":null}function rg(e){var t,n,i;switch(e){case"status":{const s=Hi();return s==="all"?0:s?1:xn().length}case"priority":return oi().length;case"type":return(t=document.getElementById("issue-type-filter"))!=null&&t.value?1:0;case"assignee":return(n=document.getElementById("assignee-filter"))!=null&&n.value?1:0;case"sprint":return(i=document.getElementById("sprint-filter"))!=null&&i.value?1:0;case"labels":return ai().length;case"exclude_labels":return ri().length;default:return 0}}function pd(){let e=0;return og.forEach(t=>{e+=rg(t.key)}),e}function lg(){var b,w,y,k,$,E;const e=new URLSearchParams,t=xn(),n=oi(),i=ai(),s=ri(),o=(b=document.getElementById("assignee-filter"))==null?void 0:b.value,a=Y()||"",r=(w=document.getElementById("sprint-filter"))==null?void 0:w.value,l=(y=document.getElementById("issue-type-filter"))==null?void 0:y.value,c=(k=document.getElementById("group-by-select"))==null?void 0:k.value,d=($=document.getElementById("sort-by-select"))==null?void 0:$.value,p=Hi(t);p==="all"?e.append("status",vE):p!=="open"&&t.forEach(L=>e.append("status",L)),n.forEach(L=>e.append("priority",L)),i.forEach(L=>e.append("label",L)),s.forEach(L=>e.append("exclude_label",L)),o&&e.set("assignee",o),a&&e.set("project",Ti(a)),r&&e.set("sprint",r),l&&e.set("issue_type",l),c&&e.set("groupBy",c),d&&d!=="created-desc"&&e.set("sort",d);const f=e.toString(),g=f?`/issues?${f}`:"/issues";history.replaceState({view:"issues"},"",g),mw((E=A())==null?void 0:E.id,f)}function yE(e){var y;let t=new URLSearchParams(window.location.search);if(!["status","priority","label","exclude_label","assignee","sprint","issue_type","groupBy","sort","project"].some(k=>t.has(k))){const k=pw((y=A())==null?void 0:y.id);if(k){t=new URLSearchParams(k);const $=`/issues?${t.toString()}`;history.replaceState({view:"issues"},"",$)}}const s=t.getAll("status"),o=document.getElementById("status-filter-dropdown");if(o&&(s.length>0||!o.dataset.statusApplied)){const k=s.length>0?s:bE;o.querySelectorAll('input[type="checkbox"]').forEach(E=>{E.checked=k.includes(E.value)}),o.dataset.statusApplied="true",cg()}const a=t.getAll("priority");if(a.length>0){const k=document.getElementById("priority-filter-dropdown");k&&(k.querySelectorAll('input[type="checkbox"]').forEach(E=>{E.checked=a.includes(E.value)}),dg())}const r=t.get("assignee");r&&V$(r);const l=Xs(t.get("project")),c=se();l&&(c.length?c.some(k=>k.id===l):c$(l))&&(e(!0),Et(l),e(!1));const d=t.get("sprint");if(d){const k=document.getElementById("sprint-filter");k&&(k.value=d)}const p=t.get("issue_type");if(p){const k=document.getElementById("issue-type-filter");k&&(k.value=p)}const f=t.getAll("label");if(f.length>0){const k=document.getElementById("label-filter-dropdown");k&&(k.querySelectorAll('input[type="checkbox"]').forEach(E=>{E.checked=f.includes(E.value)}),fr())}const g=t.getAll("exclude_label");if(g.length>0){const k=document.getElementById("exclude-label-filter-dropdown");k&&(k.querySelectorAll('input[type="checkbox"]').forEach(E=>{E.checked=g.includes(E.value)}),gr())}const b=t.get("groupBy");if(b){const k=document.getElementById("group-by-select");k&&(k.value=b)}const w=t.get("sort");if(w){const k=document.getElementById("sort-by-select");k&&(k.value=w)}}function cg(){const e=xn(),t=document.getElementById("status-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(!n)return;const i=Hi(e);i==="all"?n.textContent="All Statuses":i==="open"||i==="closed"?n.textContent=i==="open"?"Open":"Closed":e.length===1?n.textContent=ze(e[0]):n.innerHTML=`${e.length} statuses<span class="multi-select-badge">${e.length}</span>`}function dg(){const e=oi(),t=document.getElementById("priority-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");n&&(e.length===0?n.textContent="All Priorities":e.length===1?n.textContent=je(e[0]):n.innerHTML=`${e.length} priorities<span class="multi-select-badge">${e.length}</span>`)}function fr(){var i,s;const e=ai(),t=document.getElementById("label-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(n)if(e.length===0)n.textContent="All Labels";else if(e.length===1){const o=t.querySelector(`input[value="${e[0]}"]`),a=((s=(i=o==null?void 0:o.closest("label"))==null?void 0:i.querySelector(".label-name"))==null?void 0:s.textContent)||"1 Label";n.textContent=a}else n.textContent=`${e.length} Labels`}function gr(){var i,s;const e=ri(),t=document.getElementById("exclude-label-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(n)if(e.length===0)n.textContent="Exclude Labels";else if(e.length===1){const o=t.querySelector(`input[value="${e[0]}"]`),a=((s=(i=o==null?void 0:o.closest("label"))==null?void 0:i.querySelector(".label-name"))==null?void 0:s.textContent)||"1 Label";n.textContent=`Excl: ${a}`}else n.textContent=`Excl: ${e.length} Labels`}async function ug(){if(!A())return;let e;try{e=await h.getLabels(A().id)}catch(t){console.error("Failed to load labels for filter:",t);return}pg("label-filter-dropdown",e,"update-label-filter","clear-label-filter"),pg("exclude-label-filter-dropdown",e,"update-exclude-label-filter","clear-exclude-label-filter")}function pg(e,t,n,i){const s=document.getElementById(e);if(!s)return;const o=s.querySelector(".multi-select-options");o.innerHTML="",t.length===0?o.innerHTML='<div class="multi-select-empty">No labels available</div>':t.forEach(r=>{const l=document.createElement("label");l.className="multi-select-option",l.innerHTML=`
                <input type="checkbox" value="${r.id}" data-action="${n}">
                <span class="label-badge" style="background: ${ie(r.color)}; color: white; padding: 2px 6px; border-radius: 4px; font-size: 12px;">
                    <span class="label-name">${u(r.name)}</span>
                </span>
            `,o.appendChild(l)});const a=document.createElement("div");a.className="multi-select-actions",a.innerHTML=`<button type="button" class="btn btn-small" data-action="${i}">Clear</button>`,o.appendChild(a)}const mg=uc,wE=["task","bug","feature","chore","docs","tech_debt","refactor","epic"];let Ft=[],fg=Promise.resolve();const $E={status:"status",priority:"priority",type:"issue_type",assignee:"assignee_id",sprint:"sprint_id"};let Fi=null;function kE(e){Fi=e}function dn(e){return Fi==null?void 0:Fi.get(e)}function hr(e){const t=document.querySelectorAll(`.issue-row[data-issue-id="${e}"]`);for(const n of t)if(!n.closest(".view.hidden"))return n;return t[0]||null}const _E={status:"status",priority:"priority",assignee_id:"assignee",estimate:"estimate",sprint_id:"sprint"};function gg(e,t){const n={ArrowDown:1,ArrowUp:-1,Home:"first",End:"last"}[e.key];if(n===void 0)return!1;const i=Array.from(t.querySelectorAll(".dropdown-option[data-action]"));if(i.length===0)return!1;e.preventDefault();const s=i.indexOf(document.activeElement);let o;return n==="first"?o=i[0]:n==="last"?o=i[i.length-1]:n===1?o=i[s<0?0:Math.min(i.length-1,s+1)]:o=i[s<0?i.length-1:Math.max(0,s-1)],o&&o.focus(),!0}function li(){return!!document.querySelector(".inline-dropdown")}function hg(){return Ft}function bg(e){Ft=e}async function md(e,t,n,i){var p,f,g,b;e.preventDefault(),nn();const o=(i||e.currentTarget).getBoundingClientRect(),a=document.createElement("div");if(a.className="inline-dropdown",t==="status")a.innerHTML=`
            <div class="dropdown-header">Change status...</div>
            ${mg.map((w,y)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="status" data-value="${w}">
                    ${dt(w)}
                    <span>${ze(w)}</span>
                    <span class="dropdown-shortcut">${y+1}</span>
                </button>
            `).join("")}
        `;else if(t==="priority")a.innerHTML=`
            <div class="dropdown-header">Change priority...</div>
            ${pc.map((w,y)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="priority" data-value="${w}">
                    ${yt(w)}
                    <span>${je(w)}</span>
                    <span class="dropdown-shortcut">${y}</span>
                </button>
            `).join("")}
        `;else if(t==="type")a.innerHTML=`
            <div class="dropdown-header">Change type...</div>
            ${wE.map(w=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="issue_type" data-value="${w}">
                    <span class="issue-type-badge type-${w}">${Ve(w)}</span>
                </button>
            `).join("")}
        `;else if(t==="assignee"){const w=ue(),y=J().find($=>$.id===n)||Ye().find($=>$.id===n)||((w==null?void 0:w.id)===n?w:null)||dn(n),k=so({keepId:(y==null?void 0:y.assignee_id)||null});a.innerHTML=`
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
                    ${mt($,"avatar-small")}
                    <span>${Fa($,E)}</span>
                    ${L<9?`<span class="dropdown-shortcut">${L+1}</span>`:""}
                </button>
            `).join("")}
        `}else if(t==="estimate"){const w=document.querySelector(`.issue-row[data-issue-id="${n}"]`),y=(w==null?void 0:w.dataset.projectId)||((p=ue())==null?void 0:p.project_id),k=Li(y);a.innerHTML=`
            <div class="dropdown-header">Set estimate...</div>
            ${k.map(($,E)=>`
                <button class="dropdown-option${$.value===0?" dropdown-option-zero-estimate":""}" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="estimate" data-value="${$.value}"${$.value===0?` title="${m(gc)}"`:""}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                    <span>${$.label}</span>
                    ${E<9&&$.value!==0?`<span class="dropdown-shortcut">${E}</span>`:""}
                </button>
            `).join("")}
        `}else if(t==="labels"){const w=J(),y=Ye(),k=ue(),$=w.find(x=>x.id===n)||y.find(x=>x.id===n)||dn(n)||k,E=new Set((($==null?void 0:$.labels)||[]).map(x=>x.id));a.innerHTML='<div class="dropdown-header">Loading labels...</div>',a.classList.add("dropdown-positioning"),document.body.appendChild(a);const L=a.getBoundingClientRect();let q=o.bottom+4,F=o.left;F+L.width>window.innerWidth-8&&(F=o.right-L.width),q+L.height>window.innerHeight-8&&(q=o.top-L.height-4),a.style.top=`${q}px`,a.style.left=`${Math.max(8,F)}px`,zs(a,{multiSelect:!0});let j=[];const te=A();if(te)try{j=await h.getLabels(te.id)}catch(x){console.error("Failed to load labels:",x)}if(!a.parentNode)return;yg(a,n,j,E);const Q=a.getBoundingClientRect();let S=o.bottom+4,U=o.left;U+Q.width>window.innerWidth-8&&(U=o.right-Q.width),S+Q.height>window.innerHeight-8&&(S=o.top-Q.height-4),a.style.top=`${S}px`,a.style.left=`${Math.max(8,U)}px`,a.classList.remove("dropdown-positioning");return}else if(t==="sprint"){const w=J(),y=Ye(),k=ue(),$=w.find(D=>D.id===n)||y.find(D=>D.id===n)||dn(n)||k,E=($==null?void 0:$.project_id)||((f=document.querySelector(`.issue-row[data-issue-id="${n}"]`))==null?void 0:f.dataset.projectId);a.innerHTML='<div class="dropdown-header">Loading sprints...</div>',a.classList.add("dropdown-positioning"),document.body.appendChild(a);const L=a.getBoundingClientRect();let q=o.bottom+4,F=o.left;F+L.width>window.innerWidth-8&&(F=o.right-L.width),q+L.height>window.innerHeight-8&&(q=o.top-L.height-4),a.style.top=`${q}px`,a.style.left=`${Math.max(8,F)}px`,zs(a);let j=[];if(E)try{j=await h.getSprints(E),z_(E,j)}catch(D){console.error("Failed to load sprints:",D)}if(!a.parentNode)return;const te=j.filter(D=>D.status!=="completed"||D.id===($==null?void 0:$.sprint_id));a.innerHTML=`
            <div class="dropdown-header">Assign to sprint...</div>
            <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="sprint_id" data-value="__null__">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                <span>No Sprint</span>
                <span class="dropdown-shortcut">0</span>
            </button>
            ${te.map((D,M)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="sprint_id" data-value="${m(D.id)}">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                    <span>${u(D.name)}${D.status==="active"?" (Active)":""}</span>
                    ${M<9?`<span class="dropdown-shortcut">${M+1}</span>`:""}
                </button>
            `).join("")}
        `;const Q=a.getBoundingClientRect();let S=o.bottom+4,U=o.left;U+Q.width>window.innerWidth-8&&(U=o.right-Q.width),S+Q.height>window.innerHeight-8&&(S=o.top-Q.height-4),a.style.top=`${S}px`,a.style.left=`${Math.max(8,U)}px`,a.classList.remove("dropdown-positioning");const x=D=>{const M=D.key;if(M==="Escape"||M==="Tab"){nn(),document.removeEventListener("keydown",x),Gs(null);return}if(gg(D,a))return;const pe=parseInt(M);if(isNaN(pe))return;const et=a.querySelectorAll(".dropdown-option");let tt=!1;pe===0?(Ui(n,"sprint_id",null),tt=!0):pe>=1&&pe<et.length&&(et[pe].click(),tt=!0),tt&&(document.removeEventListener("keydown",x),Gs(null))};Gs(x),document.addEventListener("keydown",x),(g=a.querySelector(".dropdown-option[data-action]"))==null||g.focus();return}a.classList.add("dropdown-positioning"),document.body.appendChild(a);const r=a.getBoundingClientRect();let l=o.bottom+4,c=o.left;c+r.width>window.innerWidth-8&&(c=o.right-r.width),l+r.height>window.innerHeight-8&&(l=o.top-r.height-4),a.style.top=`${l}px`,a.style.left=`${Math.max(8,c)}px`,a.classList.remove("dropdown-positioning");const d=w=>{var E;const y=w.key;if(y==="Escape"||y==="Tab"){nn(),document.removeEventListener("keydown",d);return}if(gg(w,a))return;const k=parseInt(y);if(isNaN(k))return;let $=!1;if(t==="status"&&k>=1&&k<=6)Ui(n,"status",mg[k-1]),$=!0;else if(t==="priority"&&k>=0&&k<=4)Ui(n,"priority",pc[k]),$=!0;else if(t==="estimate"){const L=document.querySelector(`.issue-row[data-issue-id="${n}"]`),q=Li((L==null?void 0:L.dataset.projectId)||((E=ue())==null?void 0:E.project_id));k>=0&&k<q.length&&q[k].value!==0&&(Ui(n,"estimate",q[k].value),$=!0)}$&&(document.removeEventListener("keydown",d),Gs(null))};Gs(d),document.addEventListener("keydown",d),(b=a.querySelector(".dropdown-option[data-action]"))==null||b.focus(),zs(a)}function EE(e,t,n,i){md(e,t,n,i)}function xE(e,t,n){fg=fg.then(()=>vg(e,t,n))}async function vg(e,t,n){const i=J(),s=Ye(),o=ue(),a=i.find(d=>d.id===e)||s.find(d=>d.id===e)||dn(e)||o;if(!a)return;const r=(a.labels||[]).map(d=>d.id),l=r.indexOf(t);let c;if(l>=0?c=r.filter(d=>d!==t):c=[...r,t],n){const d=l<0;n.classList.toggle("selected",d),n.querySelector(".label-check").textContent=d?"✓":""}try{const d=await h.updateIssue(e,{label_ids:c}),p=d.labels||[],f=$=>({...$,labels:p,updated_at:d.updated_at??$.updated_at}),g=J();g.some($=>$.id===e)&&it(g.map($=>$.id===e?f($):$));const b=Ye();b.some($=>$.id===e)&&ii(b.map($=>$.id===e?f($):$));const w=ue();(w==null?void 0:w.id)===e&&Si(f(w));const y=hr(e);if(y&&y.parentNode){const $=J().find(E=>E.id===e)||Ye().find(E=>E.id===e);$&&(y.outerHTML=ci($))}const k=document.querySelector(".property-labels-btn");k&&(k.innerHTML=p.length>0?p.map($=>`
                    <span class="issue-label" style="background: ${ie($.color)}20; color: ${ie($.color)}">${u($.name)}</span>
                `).join(""):'<span class="text-muted">No Labels</span>')}catch(d){if(I("update labels",d),n){const p=l>=0;n.classList.toggle("selected",p),n.querySelector(".label-check").textContent=p?"✓":""}}}function yg(e,t,n,i){e.dataset.dropdownType="labels",e.dataset.issueId=t,e.innerHTML=`
        <div class="dropdown-header">Toggle labels...</div>
        <div class="label-create-row">
            <input type="text" class="label-create-input" placeholder="New label..." data-action="label-create-key" data-issue-id="${m(t)}">
            <button class="btn btn-small" data-action="create-label-from-dropdown" data-issue-id="${m(t)}">Add</button>
        </div>
        ${n.length===0?'<div class="dropdown-option" style="opacity: 0.5; pointer-events: none"><span>No labels available</span></div>':""}
        ${n.map(s=>{const o=i.has(s.id);return`
                <button class="dropdown-option label-toggle ${o?"selected":""}" data-action="toggle-issue-label" data-issue-id="${m(t)}" data-label-id="${m(s.id)}">
                    <span class="label-check">${o?"✓":""}</span>
                    <span class="issue-label" style="background: ${ie(s.color)}20; color: ${ie(s.color)}">${u(s.name)}</span>
                </button>
            `}).join("")}
    `}async function wg(e){const t=document.querySelector(`.inline-dropdown[data-dropdown-type="labels"][data-issue-id="${e}"]`),n=t==null?void 0:t.querySelector(".label-create-input"),i=A();if(!n||!i)return;const s=n.value.trim();if(s){n.disabled=!0;try{const o=await h.createLabel(i.id,{name:s}),a=await h.getLabels(i.id);Ks(a),o!=null&&o.id&&await vg(e,o.id,null);const r=J(),l=Ye(),c=ue(),d=r.find(f=>f.id===e)||l.find(f=>f.id===e)||dn(e)||c,p=new Set(((d==null?void 0:d.labels)||[]).map(f=>f.id));t&&yg(t,e,a,p),n.value=""}catch(o){I("create label",o)}finally{n.disabled=!1,n.focus()}}}function br(){const e=document.getElementById("create-issue-labels-label");e&&(Ft.length===0?e.textContent="Labels":e.textContent=`Labels (${Ft.length})`)}function fd(e,{failed:t=!1}={}){const n=cc();e.dataset.dropdownType="create-labels",e.innerHTML=`
        <div class="dropdown-header">Labels</div>
        <div class="label-create-row">
            <input type="text" class="label-create-input" placeholder="New label..." data-action="create-issue-label-key">
            <button class="btn btn-small" data-action="create-label-for-create-issue">Add</button>
        </div>
        ${n.length===0?t?`<div class="dropdown-option dropdown-option-error" style="pointer-events: none"><span>Couldn't load labels</span></div>`:'<div class="dropdown-option" style="opacity: 0.5; pointer-events: none"><span>No labels available</span></div>':""}
        ${n.map(i=>{const s=Ft.includes(i.id);return`
                <button class="dropdown-option label-toggle ${s?"selected":""}" data-action="toggle-create-issue-label" data-label-id="${m(i.id)}">
                    <span class="label-check">${s?"✓":""}</span>
                    <span class="issue-label" style="background: ${ie(i.color)}20; color: ${ie(i.color)}">${u(i.name)}</span>
                </button>
            `}).join("")}
    `}function IE(e){const t=Ft.indexOf(e);t>=0?Ft.splice(t,1):Ft.push(e),rc(),br();const n=document.querySelector('.inline-dropdown[data-dropdown-type="create-labels"]');n&&fd(n)}async function $g(){const e=A();if(!e)return;const t=document.querySelector('.inline-dropdown[data-dropdown-type="create-labels"]'),n=t==null?void 0:t.querySelector(".label-create-input");if(!n)return;const i=n.value.trim();if(i){n.disabled=!0;try{const s=await h.createLabel(e.id,{name:i}),o=await h.getLabels(e.id);Ks(o),s!=null&&s.id&&!Ft.includes(s.id)&&(Ft.push(s.id),rc()),br(),t&&fd(t),n.value=""}catch(s){I("create label",s)}finally{n.disabled=!1,n.focus()}}}async function Ui(e,t,n){var r;nn();const i=AE(e,t,n),s=DE(e,t),o=(r=ao(e))==null?void 0:r[t],a=_g(e,t,()=>n);a&&gd(e,t,{focus:!0});try{const l={};l[t]=n;const c=await h.updateIssue(e,l);if(!c||!c.id)throw new Error("Invalid response from server");if($o(c),kg(e,t,i)){const d={...c,...BE(e,t)};ME(e,{issue:d,myIssue:d,detail:d}),za(d),gd(e,t,{focus:!a})}}catch(l){if(I("update issue",l),kg(e,t,i)){_g(e,t,(d,p)=>d[t]===n?s[p]:d[t]);const c=ao(e);c&&c[t]===n&&za({...c,[t]:o}),gd(e,t,{focus:!1})}return}finally{CE(e,t,i)}if(_("Issue updated","success"),t==="status")try{const l=Y();if(l){const d=(await h.getSprints(l)).find(p=>p.status==="active");hd(d||null)}}catch{}}const SE=new Set(["sprint_id","status","priority","assignee_id","estimate","issue_type"]),In=new Map;function TE(e){const t=e&&In.get(e.id);if(!(t!=null&&t.size))return e;const n={...e};return t.forEach((i,s)=>{n[s]=i.value}),n}let LE=0;function AE(e,t,n){const i=++LE;return In.has(e)||In.set(e,new Map),In.get(e).set(t,{seq:i,value:n}),i}function kg(e,t,n){var i,s;return((s=(i=In.get(e))==null?void 0:i.get(t))==null?void 0:s.seq)===n}function CE(e,t,n){var s;const i=In.get(e);((s=i==null?void 0:i.get(t))==null?void 0:s.seq)===n&&(i.delete(t),i.size===0&&In.delete(e))}function BE(e,t){var i;const n={};return(i=In.get(e))==null||i.forEach((s,o)=>{o!==t&&(n[o]=s.value)}),n}function DE(e,t){var i,s,o;const n=ue();return{issue:(i=J().find(a=>a.id===e))==null?void 0:i[t],myIssue:(s=Ye().find(a=>a.id===e))==null?void 0:s[t],detail:(n==null?void 0:n.id)===e?n[t]:void 0,extra:(o=dn(e))==null?void 0:o[t]}}function _g(e,t,n){const i=(c,d)=>({...c,[t]:n(c,d)});let s=!1;const o=J();o.some(c=>c.id===e)&&(s=!0,it(o.map(c=>c.id===e?i(c,"issue"):c)));const a=Ye();a.some(c=>c.id===e)&&(s=!0,ii(a.map(c=>c.id===e?i(c,"myIssue"):c)));const r=ue();(r==null?void 0:r.id)===e&&(s=!0,Si(i(r,"detail")));const l=dn(e);return l&&(s=!0,Fi.set(i(l,"extra"))),s}function ME(e,t){var s;const n=J();t.issue&&n.some(o=>o.id===e)&&it(n.map(o=>o.id===e?t.issue:o));const i=Ye();t.myIssue&&i.some(o=>o.id===e)&&ii(i.map(o=>o.id===e?t.myIssue:o)),t.detail&&((s=ue())==null?void 0:s.id)===e&&Si(t.detail),t.issue&&dn(e)&&Fi.set(t.issue)}function RE(e){return e==="estimate"||$E[mr()]===e}function jE(e,t,n,{focus:i}){var d;const s=hr(e);if(!s||!s.parentNode||!n)return;const o=s.contains(document.activeElement);if(s.closest("#issues-list")&&!s.closest(".view.hidden")&&RE(t)&&J().some(p=>p.id===e))vt();else if(t==="status"&&s.closest("#my-issues-list"))si();else{const p=s.classList.contains("keyboard-selected");s.outerHTML=ci(n),p&&((d=hr(e))==null||d.classList.add("keyboard-selected"))}if(!i&&!o)return;const r=hr(e),l=_E[t],c=l&&(r==null?void 0:r.querySelector(`[data-dropdown-type="${l}"]`));c&&c.focus({preventScroll:!0})}function gd(e,t,{focus:n}){const i=J().find(o=>o.id===e)||Ye().find(o=>o.id===e)||dn(e);i&&za(i),jE(e,t,i,{focus:n});const s=ue();(s==null?void 0:s.id)===e&&SE.has(t)&&PE(t,s)}function PE(e,t){const n=document.getElementById("issue-detail-view");if(!n||n.classList.contains("hidden"))return;let i=e;e==="assignee_id"&&(i="assignee"),e==="sprint_id"&&(i="sprint"),e==="issue_type"&&(i="type");const s=n.querySelector(`.property-row[data-field="${i}"]`);if(!s)return;const o=s.querySelector(".property-value");if(o){if(e==="status")o.innerHTML=`
            ${dt(t.status)}
            <span>${ze(t.status)}</span>
        `;else if(e==="priority")o.innerHTML=`
            ${yt(t.priority)}
            <span>${je(t.priority)}</span>
        `;else if(e==="issue_type")o.innerHTML=`
            <span class="issue-type-badge type-${t.issue_type||"task"}">${Ve(t.issue_type)}</span>
        `;else if(e==="assignee_id"){const a=t.assignee_id?Nt(t.assignee_id):null,r=a?xt(a):null;o.innerHTML=r?`${mt(a,"avatar-small")}<span>${u(r)}</span>`:'<span class="text-muted">Unassigned</span>'}else if(e==="sprint_id"){const a=e$(),r=t.sprint_id&&a?a.find(l=>l.id===t.sprint_id):null;o.innerHTML=`
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
            <span>${r?u(r.name):'<span class="text-muted">No Sprint</span>'}</span>
        `}else e==="estimate"&&(o.innerHTML=`
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            <span>${kn(t.estimate,t.project_id)}</span>
        `);o.classList.add("updated"),setTimeout(()=>o.classList.remove("updated"),500),o==null||o.focus()}}ae({"update-issue-field":(e,t)=>{e.type==="keydown"&&e.preventDefault();const n=t.value==="__null__"?null:t.value,i=t.field;i==="estimate"?Ui(t.issueId,i,n==="null"?null:Number(n)):Ui(t.issueId,i,n)},"toggle-issue-label":(e,t,n)=>{e.type==="keydown"&&e.preventDefault(),xE(t.issueId,t.labelId,n)},"create-label-from-dropdown":(e,t)=>{wg(t.issueId)},"toggle-create-issue-label":(e,t)=>{IE(t.labelId)},"create-label-for-create-issue":()=>{$g()},"label-create-key":(e,t)=>{e.key==="Enter"&&(e.preventDefault(),wg(t.issueId))},"create-issue-label-key":e=>{e.key==="Enter"&&(e.preventDefault(),$g())}});function vr(e){const n=document.getElementById(e).querySelector(".multi-select-options"),i=!n.classList.contains("hidden");document.querySelectorAll(".multi-select-options").forEach(s=>{s.classList.add("hidden")}),i||(n.classList.remove("hidden"),setTimeout(()=>{document.addEventListener("click",Eg)},0))}function Eg(e){e.target.closest(".multi-select-dropdown")||(document.querySelectorAll(".multi-select-options").forEach(t=>{t.classList.add("hidden")}),document.removeEventListener("click",Eg))}function qE(){const e=document.getElementById("filter-menu-dropdown"),t=document.getElementById("display-menu-dropdown");if(!e)return;t&&!t.classList.contains("hidden")&&t.classList.add("hidden"),!e.classList.contains("hidden")?(e.classList.add("hidden"),document.removeEventListener("click",Gi)):(e.classList.remove("hidden"),e.classList.remove("show-options"),Qe(),ot(hm()),setTimeout(()=>{document.addEventListener("click",Gi)},0))}function NE(){const e=document.getElementById("display-menu-dropdown"),t=document.getElementById("filter-menu-dropdown");if(!e)return;t&&!t.classList.contains("hidden")&&t.classList.add("hidden"),!e.classList.contains("hidden")?(e.classList.add("hidden"),document.removeEventListener("click",Gi)):(e.classList.remove("hidden"),WE(),setTimeout(()=>{document.addEventListener("click",Gi)},0))}function Gi(e){const t=document.getElementById("filter-menu-dropdown"),n=document.getElementById("display-menu-dropdown"),i=e.composedPath(),s=document.querySelector(".filter-menu-container"),o=document.querySelector(".display-menu-container"),a=s&&i.includes(s),r=o&&i.includes(o);!a&&!r&&(t&&t.classList.add("hidden"),n&&n.classList.add("hidden"),document.removeEventListener("click",Gi))}function zi(){const e=document.getElementById("filter-menu-dropdown"),t=document.getElementById("display-menu-dropdown");e&&e.classList.add("hidden"),t&&t.classList.add("hidden"),document.removeEventListener("click",Gi)}function Qe(){const e=document.getElementById("filter-menu-categories");if(!e)return;const t=Y();e.innerHTML=og.map(n=>{const i=rg(n.key),s=hm()===n.key,o=n.key==="sprint"&&!t;return`
            <div class="filter-menu-category ${s?"active":""} ${o?"disabled":""}"
                 data-action="show-filter-category" data-category="${m(n.key)}" tabindex="-1">
                <span>${n.label}</span>
                ${i>0?`<span class="filter-menu-category-count">${i}</span>`:""}
                <span class="filter-menu-category-arrow">→</span>
            </div>
        `}).join("")}function ot(e){zw(e),Qe();const t=document.getElementById("filter-menu-options");if(!t)return;switch(e){case"status":HE(t);break;case"priority":FE(t);break;case"type":UE(t);break;case"assignee":GE(t);break;case"sprint":zE(t);break;case"labels":VE(t);break;case"exclude_labels":KE(t);break}const n=t.querySelector(".filter-options-header");if(n){const i=document.createElement("button");i.type="button",i.className="filter-options-back",i.dataset.action="filter-menu-back",i.setAttribute("aria-label","Back to filter categories"),i.textContent="←",n.prepend(i)}}function OE(){const e=document.getElementById("filter-menu-dropdown");e&&e.classList.remove("show-options"),Qe()}function HE(e){const t=xn(),n=[{value:"backlog",label:"Backlog",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-backlog"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>'},{value:"todo",label:"Todo",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-todo"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>'},{value:"in_progress",label:"In Progress",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-in-progress"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 0 12" fill="currentColor"/></svg>'},{value:"in_review",label:"In Review",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-in-review"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 6 6 6 6 0 0 1-6 6" fill="currentColor"/></svg>'},{value:"done",label:"Done",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-done"><circle cx="8" cy="8" r="6" fill="currentColor"/><path d="M5 8l2 2 4-4" stroke="var(--bg-primary)" stroke-width="1.5" fill="none"/></svg>'},{value:"canceled",label:"Canceled",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-canceled"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" stroke-width="1.5"/></svg>'}],i=Hi(t);let s=`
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
        `}),e.innerHTML=s}function FE(e){const t=oi(),n=[{value:"urgent",label:"Urgent",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="priority-urgent"><rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor"/><text x="8" y="11.5" text-anchor="middle" fill="var(--bg-primary)" font-size="10" font-weight="bold">!</text></svg>'},{value:"high",label:"High",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-high"><rect x="1" y="3" width="3" height="12" rx="1"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"medium",label:"Medium",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-medium"><rect x="1" y="6" width="3" height="9" rx="1" opacity="0.3"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"low",label:"Low",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-low"><rect x="1" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="6" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"no_priority",label:"No Priority",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="priority-none"><line x1="3" y1="8" x2="13" y2="8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/><line x1="3" y1="11" x2="13" y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/></svg>'}];let i=`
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
        `}),e.innerHTML=i}function UE(e){const t=document.getElementById("issue-type-filter"),n=(t==null?void 0:t.value)||"",i=[{value:"",label:"All Types"},{value:"task",label:"Task"},{value:"bug",label:"Bug"},{value:"feature",label:"Feature"},{value:"chore",label:"Chore"},{value:"docs",label:"Docs"},{value:"tech_debt",label:"Tech Debt"},{value:"refactor",label:"Refactor"},{value:"epic",label:"Epic"}];let s=`
        <div class="filter-options-header">
            <span class="filter-options-title">Type</span>
            ${n?'<button class="filter-options-clear" data-action="set-type-filter" data-value="">Clear</button>':""}
        </div>
    `;i.forEach(o=>{s+=`
            <label class="filter-option" data-action="set-type-filter" data-value="${m(o.value)}">
                <input type="radio" name="type-filter-radio" value="${o.value}" ${n===o.value?"checked":""}>
                <span class="filter-option-label">${o.label}</span>
            </label>
        `}),e.innerHTML=s}function GE(e){const t=document.getElementById("assignee-filter"),n=(t==null?void 0:t.value)||"";let i=`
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
    `;so({keepId:n||null}).forEach(({assignee:s,indent:o})=>{i+=`
            <label class="filter-option" data-action="set-assignee-filter" data-value="${m(s.id)}">
                <input type="radio" name="assignee-filter-radio" value="${m(s.id)}" ${n===s.id?"checked":""}>
                <span class="filter-option-label">${Fa(s,o)}</span>
            </label>
        `}),e.innerHTML=i}function zE(e){if(!Y()){e.innerHTML=`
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
        `}),e.innerHTML=o}function VE(e){const t=ai(),n=document.getElementById("label-filter-dropdown"),i=(n==null?void 0:n.querySelectorAll('.multi-select-option input[type="checkbox"]'))||[];let s=`
        <div class="filter-options-header">
            <span class="filter-options-title">Labels</span>
            ${t.length>0?'<button class="filter-options-clear" data-action="clear-label-filter-new">Clear</button>':""}
        </div>
    `;i.length===0?s+='<div class="filter-options-empty">No labels available</div>':i.forEach(o=>{const a=o.closest("label"),r=a==null?void 0:a.querySelector(".label-name"),l=a==null?void 0:a.querySelector(".label-badge"),c=(r==null?void 0:r.textContent)||"Label",d=(l==null?void 0:l.style.background)||"#6366f1";s+=`
                <label class="filter-option">
                    <input type="checkbox" value="${m(o.value)}" ${t.includes(o.value)?"checked":""} data-action="toggle-label-option" data-filter-value="${m(o.value)}">
                    <span class="filter-option-icon" style="width: 12px; height: 12px; border-radius: 3px; background: ${ie(d)};"></span>
                    <span class="filter-option-label">${u(c)}</span>
                </label>
            `}),e.innerHTML=s}function KE(e){const t=ri(),n=document.getElementById("exclude-label-filter-dropdown"),i=(n==null?void 0:n.querySelectorAll('.multi-select-option input[type="checkbox"]'))||[];let s=`
        <div class="filter-options-header">
            <span class="filter-options-title">Exclude Labels</span>
            ${t.length>0?'<button class="filter-options-clear" data-action="clear-exclude-label-filter-new">Clear</button>':""}
        </div>
    `;i.length===0?s+='<div class="filter-options-empty">No labels available</div>':i.forEach(o=>{const a=o.closest("label"),r=a==null?void 0:a.querySelector(".label-name"),l=a==null?void 0:a.querySelector(".label-badge"),c=(r==null?void 0:r.textContent)||"Label",d=(l==null?void 0:l.style.background)||"#6366f1";s+=`
                <label class="filter-option">
                    <input type="checkbox" value="${m(o.value)}" ${t.includes(o.value)?"checked":""} data-action="toggle-exclude-label-option" data-filter-value="${m(o.value)}">
                    <span class="filter-option-icon" style="width: 12px; height: 12px; border-radius: 3px; background: ${ie(d)};"></span>
                    <span class="filter-option-label">${u(c)}</span>
                </label>
            `}),e.innerHTML=s}function WE(){const e=document.getElementById("display-menu-dropdown");if(!e)return;const t=document.getElementById("sort-by-select"),n=document.getElementById("group-by-select"),i=(t==null?void 0:t.value)||"created-desc",s=(n==null?void 0:n.value)||"",o=[{value:"created-desc",label:"Newest"},{value:"created-asc",label:"Oldest"},{value:"updated-desc",label:"Recently Updated"},{value:"updated-asc",label:"Least Recently Updated"},{value:"priority-asc",label:"Priority ↑"},{value:"priority-desc",label:"Priority ↓"},{value:"title-asc",label:"Title A-Z"},{value:"title-desc",label:"Title Z-A"},{value:"random",label:"Random"}],a=[{value:"",label:"No grouping"},{value:"status",label:"Status"},{value:"priority",label:"Priority"},{value:"type",label:"Type"},{value:"assignee",label:"Assignee"},{value:"sprint",label:"Sprint"}];let r=`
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
    `;e.innerHTML=r}function Ze(){const e=document.getElementById("filter-chips-row");if(!e)return;const t=[],n=xn();if(n.length>0){const d=Hi(n),p=d==="open"?"Open":d==="closed"?"Closed":n.map(f=>ze(f)).join(", ");t.push({category:"status",label:"Status",value:p,clearAction:"clear-status-filter-new"})}const i=oi();if(i.length>0){const d=i.map(p=>je(p)).join(", ");t.push({category:"priority",label:"Priority",value:d,clearAction:"clear-priority-filter-new"})}const s=document.getElementById("issue-type-filter");if(s!=null&&s.value){const d=s.options[s.selectedIndex];t.push({category:"type",label:"Type",value:d?d.text:s.value,clearAction:"clear-type-filter"})}const o=document.getElementById("assignee-filter");if(o!=null&&o.value){let d;o.value==="me"?d="Me":o.value==="unassigned"?d="Unassigned":d=xt(Nt(o.value))||"Unknown",t.push({category:"assignee",label:"Assignee",value:d,clearAction:"clear-assignee-filter"})}const a=document.getElementById("sprint-filter");if(a!=null&&a.value){const d=a.options[a.selectedIndex];t.push({category:"sprint",label:"Sprint",value:(d==null?void 0:d.text)||a.value,clearAction:"clear-sprint-filter"})}const r=ai();if(r.length>0){const d=document.getElementById("label-filter-dropdown"),p=r.map(f=>{var w;const g=d==null?void 0:d.querySelector(`input[value="${f}"]`),b=(w=g==null?void 0:g.closest("label"))==null?void 0:w.querySelector(".label-name");return(b==null?void 0:b.textContent)||"Label"}).join(", ");t.push({category:"labels",label:"Labels",value:p,clearAction:"clear-label-filter-new"})}const l=ri();if(l.length>0){const d=document.getElementById("exclude-label-filter-dropdown"),p=l.map(f=>{var w;const g=d==null?void 0:d.querySelector(`input[value="${f}"]`),b=(w=g==null?void 0:g.closest("label"))==null?void 0:w.querySelector(".label-name");return(b==null?void 0:b.textContent)||"Label"}).join(", ");t.push({category:"labels",label:"Excluded Labels",value:p,clearAction:"clear-exclude-label-filter-new"})}if(t.length===0){e.classList.add("hidden"),e.innerHTML="";return}e.classList.remove("hidden");let c=t.map(d=>`
        <span class="filter-chip" title="${m(d.label)}: ${m(d.value)}">
            <span class="filter-chip-label">${d.label}:</span>
            <span class="filter-chip-value">${u(d.value)}</span>
            <button class="filter-chip-remove" data-action="${d.clearAction}" title="Remove filter">×</button>
        </span>
    `).join("");t.length>1&&(c+='<button class="filter-chips-clear-all" data-action="clear-all-filters">Clear all</button>'),e.innerHTML=c}function Xe(){const e=document.getElementById("filter-count-badge");if(!e)return;const t=pd();t===0?e.classList.add("hidden"):(e.textContent=t,e.classList.remove("hidden"))}async function xg(){const e=document.getElementById("sprint-filter");if(!e)return;const t=Y(),n=e.value;if(!t){e.innerHTML='<option value="">All Sprints</option>',e.value="",hd(null);return}let i=`
        <option value="">All Sprints</option>
        <option value="no_sprint">No Sprint</option>
    `;try{const s=await h.getSprints(t),o=s.find(a=>a.status==="active");o&&(i+=`<option value="current">Current Sprint (${u(o.name)})</option>`),Ff(t,o==null?void 0:o.id),hd(o||null),s.forEach(a=>{const r=a.status==="active"?" (Active)":a.status==="completed"?" (Done)":"";i+=`<option value="${a.id}">${u(a.name)}${r}</option>`})}catch(s){console.error("Failed to load sprints:",s)}e.innerHTML=i,n&&Array.from(e.options).some(o=>o.value===n)&&(e.value=n)}function hd(e){const t=document.getElementById("sprint-budget-bar");if(!t)return;if(!e){t.classList.add("hidden");return}const n=e.points_spent||0,i=e.budget;if(i==null){t.classList.remove("hidden","arrears"),t.innerHTML=`
            <span class="budget-label">${u(e.name)}</span>
            <span class="budget-text">${n} points spent (no budget)</span>
        `;return}const s=i>0?Math.min(n/i*100,100):0,o=n>i,a=s>=80&&!o,r=o?"budget-over":a?"budget-warning":"";t.classList.remove("hidden"),t.classList.toggle("arrears",o),t.innerHTML=`
        <span class="budget-label">${u(e.name)}</span>
        <div class="budget-progress">
            <div class="budget-progress-fill ${r}" style="width: ${s}%"></div>
        </div>
        <span class="budget-text">${n} / ${i} points</span>
        ${o?'<span class="arrears-badge">In Arrears</span>':""}
    `}function YE(){const e=document.getElementById("issues-list");e.innerHTML=Array(5).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge"></div>
                </div>
            </div>
        </div>
    `).join("")}let Ig=!1;ft(e=>{if(e!=="currentProject"||C()!=="issues"||Ig)return;const t=document.getElementById("sprint-filter");t&&(t.value=""),Promise.all([xg(),ug()]).then(()=>{const n=document.getElementById("label-filter-dropdown");n==null||n.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=!1});const i=document.getElementById("exclude-label-filter-dropdown");i==null||i.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=!1}),fr(),gr(),ct(),Ze(),Xe()}).catch(n=>{console.error("Failed to update filters on project switch:",n),ct(),Ze(),Xe()})});function QE(){yE(e=>{Ig=e})}function yr(){cg(),ct(),Ze(),Xe()}function wr(){const e=document.getElementById("status-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),yr()}function bd(){dg(),ct(),Ze(),Xe()}function vd(){const e=document.getElementById("priority-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),bd()}function yd(){fr(),ct(),Ze(),Xe()}function $r(){const e=document.getElementById("label-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),yd()}function wd(){gr(),ct(),Ze(),Xe()}function kr(){const e=document.getElementById("exclude-label-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),wd()}function ZE(e){return e.replace(/\\/g,"\\\\").replace(/"/g,'\\"')}function Sg(e,t){if(e.length===0)return[];const n=document.getElementById(t);return e.map(i=>{var s,o,a;return(a=(o=(s=n==null?void 0:n.querySelector(`input[value="${ZE(i)}"]`))==null?void 0:s.closest("label"))==null?void 0:o.querySelector(".label-name"))==null?void 0:a.textContent}).filter(Boolean)}let ko=0;function _o(e){const t=document.getElementById("issues-hidden-closed-hint");if(t){if(!e){t.classList.add("hidden"),t.innerHTML="";return}t.innerHTML=`<span>${e} closed match${e===1?"":"es"} hidden by the Open filter</span> · <button type="button" class="btn-link" data-action="show-all-statuses">Show all statuses</button>`,t.classList.remove("hidden")}}function Tg(){var t,n,i,s,o,a;const e=new URLSearchParams(window.location.search);return JSON.stringify({team:((t=A())==null?void 0:t.id)||"",project:Y()||"",status:[...xn()].sort(),priority:[...oi()].sort(),assignee:((n=document.getElementById("assignee-filter"))==null?void 0:n.value)||"",type:((i=document.getElementById("issue-type-filter"))==null?void 0:i.value)||"",sort:((s=document.getElementById("sort-by-select"))==null?void 0:s.value)||"",sprint:e.get("sprint")||"",label:e.getAll("label").sort(),excludeLabel:e.getAll("exclude_label").sort(),search:((a=(o=document.getElementById("issue-search"))==null?void 0:o.value)==null?void 0:a.trim())||""})}let Sn=null;function XE(){document.querySelectorAll("#issues-list .keyboard-selected").forEach(e=>e.classList.remove("keyboard-selected"))}function Vi(e){var t;(t=document.getElementById("issues-list"))==null||t.classList.toggle("is-refreshing",!!e)}function Lg(e,t){Vi(!1),Va(e),it(t),C()==="issues"&&jt(t),vt(),Sn=e,_o(ok(e).hiddenClosed||0)}function JE(e,t,{loading:n}){Va(null),it(t),C()==="issues"&&jt(t),vt(),Vi(n),Sn=e,_o(0)}function Ag(){Va(null),Sn=null,Vi(!1),YE(),_o(0)}function ex(){const e=document.getElementById("issues-list");_o(0),e!=null&&e.querySelector(".issue-row")?Vi(!0):Ag()}function tx(){const e=uk(Tg()),t=e?sf(e):null;return t?(Kn(-1),Lg(e,t),!0):(Ag(),!1)}function nx(e,t,n,i=()=>!0){if(!Array.isArray(t))return t;const s=new Map(e.map(c=>[c.id,c])),o=new Set(t.map(c=>c.id)),a=new Set(t.filter(c=>!n.has(c.id)).map(c=>c.title)),r=e.filter(c=>!n.has(c.id)&&!o.has(c.id)&&!(c._isOptimistic&&a.has(c.title))&&(c._isOptimistic||i(c))),l=[];for(const c of t){const d=s.get(c.id);if(!d&&n.has(c.id))continue;const p=d&&of(d.updated_at,c.updated_at)?d:c;l.push(TE(p))}return r.length?[...r,...l]:l}async function Ut(){var y,k,$,E,L,q,F;Kn(-1),XE();const e=++ko;if(!A())return;const t=Y()||"",n=xn(),i=oi(),s=(y=document.getElementById("assignee-filter"))==null?void 0:y.value,o=($=(k=document.getElementById("issue-search"))==null?void 0:k.value)==null?void 0:$.trim();if(!t&&se().length===0){Sn=null,document.getElementById("issues-list").innerHTML=W({icon:K.projects,heading:"No projects yet",description:"Create a project first to add issues",cta:{label:"Create project",action:"showCreateProjectModal"}});return}const a=Tg(),r={limit:1e3},l=((E=document.getElementById("sort-by-select"))==null?void 0:E.value)||"created-desc",[c,d]=l.includes("-")?l.split("-"):[l,null];r.sort_by=c,d&&(r.order=d),n.length>0&&(r.status=n),i.length>0&&(r.priority=i),s&&(s==="me"?r.assignee_id=(L=le())==null?void 0:L.id:r.assignee_id=s);const p=(q=document.getElementById("sprint-filter"))==null?void 0:q.value;if(p)if(p==="current"){if(t){const j=V_(t);if(j!==void 0)j&&(r.sprint_id=j);else try{const Q=(await h.getSprints(t)).find(S=>S.status==="active");Ff(t,Q==null?void 0:Q.id),Q&&(r.sprint_id=Q.id)}catch(te){console.error("Failed to resolve current sprint:",te)}}}else r.sprint_id=p;const f=(F=document.getElementById("issue-type-filter"))==null?void 0:F.value;f&&(r.issue_type=f),o&&o.length>=1?r.search=o:r.fields="list";let g=!1,b=!1,w=null;try{const j=Sg(ai(),"label-filter-dropdown");j.length>0&&(r.label=j,r.label_match="any");const te=Sg(ri(),"exclude-label-filter-dropdown");te.length>0&&(r.exclude_label=te),t&&(r.project_id=t);const Q=t||`team:${A().id}`;w=tf({...r,scope:Q});const S=sf(w);if(S)g=!0,Sn===w&&dk()===w&&cf(J(),S)||Lg(w,S);else{const re=bk({...r,scope:Q});re&&(re.complete||re.rows.length>0)?(b=!0,JE(w,re.rows,{loading:!re.complete})):ex()}const U=re=>t?h.getIssues(re):se().length>0?h.getTeamIssues(A().id,re):Promise.resolve(void 0),x=r.search&&Hi(n)==="open"?U({...r,status:ud}).then(re=>Array.isArray(re)?re.length:0).catch(re=>(console.error("Failed to count closed search matches:",re),0)):Promise.resolve(0),D=new Set(J().map(re=>re.id)),M=await U(r);if(af(w,M),e!==ko)return;rf(a,w);const pe=(g||b)&&Sn===w,et=pe?nx(J(),M,D,pf(r)):M,tt=pe&&cf(J(),et);Va(w),it(et),C()==="issues"&&jt(Array.isArray(et)?et.filter(re=>!re._isOptimistic):et);const kt=[...new Set(et.map(re=>re.project_id).filter(Boolean))],hn=Object.keys(lr()).length;if(await Hf(kt),e!==ko)return;const Yt=Object.keys(lr()).length!==hn;(!tt||Yt)&&vt(),Sn=w,Vi(!1);const ce=await x;if(rk(w,{hiddenClosed:ce}),e!==ko)return;_o(ce)}catch(j){if(e!==ko)return;Vi(!1);const te=(j==null?void 0:j.status)===403||(j==null?void 0:j.status)===404;if(g&&!te){I("refresh issues",j);return}te&&w&&lk(w),Sn=null;const Q=document.getElementById("issues-list");Q&&(Q.innerHTML=W({icon:K.issues,heading:"Failed to load issues",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-issues"},variant:"error"})),I("load issues",j)}}function ix(){clearTimeout(Qw()),Zw(setTimeout(()=>{Ut()},300))}function ct(){lg(),Ut()}async function Cg(){if(lg(),mr()==="sprint"){const e=J(),t=[...new Set(e.map(n=>n.project_id))];await Hf(t)}vt()}function sx(){Ze(),Xe()}function ox(e){const t=e==="open"?Qs:e==="closed"?ud:[],n=document.getElementById("status-filter-dropdown");if(!n)return;n.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=t.includes(s.value)}),yr(),Qe(),ot("status")}function ax(e,t){const n=document.getElementById("status-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,yr()),Qe(),ot("status")}function rx(){wr(),Qe(),ot("status"),Ze(),Xe()}function lx(e,t){const n=document.getElementById("priority-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,bd()),Qe(),ot("priority")}function cx(){vd(),Qe(),ot("priority"),Ze(),Xe()}function Bg(e){const t=document.getElementById("issue-type-filter");t&&(t.value=e,ct()),Qe(),ot("type"),Ze(),Xe(),zi()}function dx(){Bg("")}function Dg(e){const t=document.getElementById("assignee-filter");t&&(t.value=e,ct()),Qe(),ot("assignee"),Ze(),Xe(),zi()}function ux(){Dg("")}function Mg(e){const t=document.getElementById("sprint-filter");t&&(t.value=e,ct()),Qe(),ot("sprint"),Ze(),Xe(),zi()}function px(){Mg("")}function mx(e,t){const n=document.getElementById("label-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,yd()),Qe(),ot("labels")}function fx(){$r(),Qe(),ot("labels"),Ze(),Xe()}function gx(e,t){const n=document.getElementById("exclude-label-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,wd()),Qe(),ot("exclude_labels")}function hx(){kr(),Qe(),ot("exclude_labels"),Ze(),Xe()}function bx(e){const t=document.getElementById("sort-by-select");t&&(t.value=e,Ut()),zi()}function vx(e){const t=document.getElementById("group-by-select");t&&(t.value=e,Cg()),zi()}function yx(){wr(),vd();const e=document.getElementById("issue-type-filter");e&&(e.value="");const t=document.getElementById("assignee-filter");t&&(t.value="");const n=document.getElementById("sprint-filter");n&&(n.value="");const i=document.getElementById("issue-search");i&&(i.value=""),$r(),kr(),ct(),Ze(),Xe()}ae({"update-label-filter":()=>yd(),"clear-label-filter":()=>$r(),"update-exclude-label-filter":()=>wd(),"clear-exclude-label-filter":()=>kr(),"show-filter-category":(e,t)=>{var n,i;ot(t.category),(n=document.getElementById("filter-menu-dropdown"))==null||n.classList.add("show-options"),(i=document.querySelector("#filter-menu-options .filter-options-back"))==null||i.focus()},"filter-menu-back":()=>{OE();const e=document.getElementById("filter-menu-categories"),t=(e==null?void 0:e.querySelector(".filter-menu-category.active"))||(e==null?void 0:e.querySelector(".filter-menu-category"));t==null||t.focus()},"clear-status-filter-new":()=>rx(),"set-status-preset":(e,t)=>ox(t.value),"show-all-statuses":()=>wr(),"toggle-status-option":(e,t)=>ax(t.filterValue,e),"clear-priority-filter-new":()=>cx(),"toggle-priority-option":(e,t)=>lx(t.filterValue,e),"set-type-filter":(e,t)=>Bg(t.value),"clear-type-filter":()=>dx(),"set-assignee-filter":(e,t)=>Dg(t.value),"clear-assignee-filter":()=>ux(),"set-sprint-filter":(e,t)=>Mg(t.value),"clear-sprint-filter":()=>px(),"clear-label-filter-new":()=>fx(),"toggle-label-option":(e,t)=>mx(t.filterValue,e),"clear-exclude-label-filter-new":()=>hx(),"toggle-exclude-label-option":(e,t)=>gx(t.filterValue,e),"set-sort":(e,t)=>bx(t.value),"set-group-by":(e,t)=>vx(t.value),"clear-all-filters":()=>yx(),"retry-load-issues":()=>Ut()});const Rg=["task","bug","feature","chore","docs","tech_debt","refactor","epic"];function Tn(e){return e.reduce((t,n)=>t+(n.estimate||0),0)}function Ki(e){const t=Tn(e);return`<div class="issue-list-summary">${e.length} issues · ${t}pt</div>`}const wx=60,$x=150;let Je=[],Eo=1/0,Ln=null,_r=null,xo=null;const Er=new Map;let Wi=null,xr=[],Io=null;const jg=e=>{var t;return`${((t=le())==null?void 0:t.id)??""}|${e}`},kx=24;function _x(){const e=typeof window.scrollY=="number"?window.scrollY:0,t=window.innerHeight||0;return Math.max(wx,Math.ceil((e+2*t)/kx))}function An(e,t){if(e!==null&&(Wi!=null&&Wi.has(String(e))))return xr.push({groupKey:e,ids:t.map(i=>i.id)}),"";const n=t.slice(0,Math.max(0,Eo));return Eo-=n.length,n.length<t.length&&Je.push({groupKey:e,ids:t.slice(n.length).map(i=>i.id)}),n.map(i=>ci(i)).join("")}function Pg(e,t){if(t===null)return e;const n=Array.prototype.find.call(e.querySelectorAll(".issue-group"),i=>i.dataset.group===String(t));return(n==null?void 0:n.querySelector(".issue-group-content"))||null}function qg(){clearTimeout(Ln),Ln=null,kd++,Je=[],_r=null,Io=null,xo=null}function $d(e=1/0){if(Je.length===0)return;const t=document.getElementById("issues-list");if(!t||!(xo!=null&&xo.isConnected)){qg();return}const n=new Map(J().map(s=>[s.id,s]));let i=e;for(;Je.length>0&&i>0;){const s=Je[0],o=s.ids.slice(0,i),a=Pg(t,s.groupKey),r=o.map(l=>n.get(l)).filter(Boolean).map(l=>ci(l)).join("");a==null||a.insertAdjacentHTML("beforeend",r),i-=o.length,o.length===s.ids.length?Je.shift():s.ids=s.ids.slice(o.length)}if(Io){const s=Io;Ir(t,s.issueId)&&(Io=null,Ug(t,s))}if(Je.length===0){clearTimeout(Ln),Ln=null;const s=_r;_r=null,s&&!t.querySelector(".issue-row.keyboard-selected")&&Ng(s)}}const Ex=e=>typeof requestAnimationFrame=="function"?requestAnimationFrame(()=>{Ln=setTimeout(e,0)}):Ln=setTimeout(e,16);let kd=0;function xx(){if(clearTimeout(Ln),Je.length===0)return;const e=++kd;Ex(function t(){e===kd&&($d($x),Je.length>0&&(Ln=setTimeout(t,0)))})}function vt(){var d,p;const e=document.getElementById("issues-list");if(!e)return;const t=e.querySelector(".issue-row.keyboard-selected"),n=t==null?void 0:t.dataset.issueId,i=Rx(e),s=f=>{var g;return((g=f==null?void 0:f.closest(".issue-group"))==null?void 0:g.dataset.group)??null},o=[[n,s(t)],[i==null?void 0:i.issueId,s(i==null?void 0:i.row)]];e.classList.add("issue-list-linear"),qg(),Eo=_x();const a=J();if(a.length===0){const f=(p=(d=document.getElementById("issue-search"))==null?void 0:d.value)==null?void 0:p.trim(),g=pd()>0,b=f&&f.length>=2;if(g||b){const w=pd(),y=[];b&&y.push(`search "${f}"`),g&&y.push(`${w} active filter${w>1?"s":""}`),e.innerHTML=W({icon:K.issues,heading:"No matching issues",description:`No issues match your ${y.join(" and ")}`,cta:{label:"Clear all",action:"clear-all-filters"}})}else e.innerHTML=W({icon:K.issues,heading:"No issues found",description:"Create your first issue to get started",cta:{label:"Create issue",action:"showCreateIssueModal"}});Kn(-1),Eo=1/0;return}const r=mr();Wi=Er.get(jg(r))||null,xr=[],r==="status"?Ix(e,a):r==="priority"?Sx(e,a):r==="type"?Tx(e,a):r==="assignee"?Lx(e,a):r==="sprint"?Ax(e,a):e.innerHTML=Ki(a)+An(null,a),Eo=1/0,xo=e.firstElementChild,Je.push(...xr),xr=[];const l=Wi;Wi=null,l!=null&&l.size&&(e.querySelectorAll(".issue-group").forEach(f=>{l.has(f.dataset.group)&&Hg(f,!0)}),o.forEach(([f,g])=>{f&&Mx(f,e,g)})),i&&(Ir(e,i.issueId)?Ug(e,i):Je.length>0&&(Io=i));const c=!!n&&Array.prototype.some.call(e.querySelectorAll(".issue-row"),f=>f.dataset.issueId===n);n&&Je.length>0&&!c?_r=n:Ng(n),xx()}function Ng(e){const t=bm();if(t<0)return;const n=document.querySelectorAll(Ba);if(n.length===0){Kn(-1);return}let i=e?Array.prototype.findIndex.call(n,s=>s.dataset.issueId===e):-1;i<0&&(i=Math.min(t,n.length-1)),Kn(i),n[i].classList.add("keyboard-selected")}function Ix(e,t){const n={};uc.forEach(s=>n[s]=[]),t.forEach(s=>{n[s.status]&&n[s.status].push(s)});let i=Ki(t);uc.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${dt(s)}</span>
                    <span class="group-title">${ze(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${Tn(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${An(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function Sx(e,t){const n={};km.forEach(s=>n[s]=[]),t.forEach(s=>{n[s.priority]&&n[s.priority].push(s)});let i=Ki(t);km.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${yt(s)}</span>
                    <span class="group-title">${je(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${Tn(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${An(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function Tx(e,t){const n={};Rg.forEach(s=>n[s]=[]),t.forEach(s=>{const o=s.issue_type||"task";n[o]&&n[o].push(s)});let i=Ki(t);Rg.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon"><span class="issue-type-badge type-${s}">${Ve(s)}</span></span>
                    <span class="group-title">${Ve(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${Tn(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${An(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function Lx(e,t){const n={},i="__unassigned__";n[i]=[];const s=so({includeIdle:!0});s.forEach(({assignee:a})=>{n[a.id]=[]}),t.forEach(a=>{a.assignee_id&&n[a.assignee_id]?n[a.assignee_id].push(a):n[i].push(a)});let o=Ki(t);n[i].length>0&&(o+=`
            <div class="issue-group" data-group="${i}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${i}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg></span>
                    <span class="group-title">Unassigned</span>
                    <span class="group-count">${n[i].length}</span>
                    <span class="group-points">${Tn(n[i])}pt</span>
                </div>
                <div class="issue-group-content">
                    ${An(i,n[i])}
                </div>
            </div>
        `),s.forEach(({assignee:a})=>{const r=n[a.id];if(!r||r.length===0)return;const l=xt(a)||"Unknown",c=a.is_agent?a.parent_user_name?` (${a.parent_user_name})`:" (agent)":"";o+=`
            <div class="issue-group" data-group="${m(a.id)}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${m(a.id)}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${mt(a,"avatar-small")}</span>
                    <span class="group-title">${u(l)}${u(c)}</span>
                    <span class="group-count">${r.length}</span>
                    <span class="group-points">${Tn(r)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${An(a.id,r)}
                </div>
            </div>
        `}),e.innerHTML=o}function Ax(e,t){const n="__no_sprint__",i={};i[n]=[];const s=[];t.forEach(l=>{l.sprint_id?(i[l.sprint_id]||(i[l.sprint_id]=[],s.push(l.sprint_id)),i[l.sprint_id].push(l)):i[n].push(l)});const o={active:0,planned:1,completed:2},a=lr();s.sort((l,c)=>{const d=a[l],p=a[c],f=d?o[d.status]??3:3,g=p?o[p.status]??3:3;return f-g});let r=Ki(t);s.forEach(l=>{const c=i[l];if(c.length===0)return;const d=a[l],p=d?d.name:l,f=d?d.status==="active"?" (Active)":d.status==="completed"?" (Done)":"":"",g=l.replace(/[^a-zA-Z0-9_-]/g,"_");r+=`
            <div class="issue-group" data-group="${g}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${g}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg></span>
                    <span class="group-title">${u(p)}${f}</span>
                    <span class="group-count">${c.length}</span>
                    <span class="group-points">${Tn(c)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${An(g,c)}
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
                    <span class="group-points">${Tn(i[n])}pt</span>
                </div>
                <div class="issue-group-content">
                    ${An(n,i[n])}
                </div>
            </div>
        `),e.innerHTML=r}function Og(e,t){return Array.prototype.find.call(e.querySelectorAll(".issue-group"),n=>n.dataset.group===String(t))||null}function Ir(e,t){return Array.prototype.find.call(e.querySelectorAll(".issue-row"),n=>n.dataset.issueId===t)||null}function Cx(e,t){const n=Pg(e,t);if(!n)return;const i=new Map(J().map(s=>[s.id,s]));Je=Je.filter(s=>{if(String(s.groupKey)!==String(t))return!0;const o=s.ids.map(a=>i.get(a)).filter(Boolean).map(a=>ci(a)).join("");return n.insertAdjacentHTML("beforeend",o),!1})}function Hg(e,t){var n;e.classList.toggle("collapsed",t),(n=e.querySelector(".issue-group-header"))==null||n.setAttribute("aria-expanded",String(!t))}function Bx(e,t){const n=Array.from(document.querySelectorAll(Ba)),i=e.querySelector(".issue-row.keyboard-selected");if(!i)return;let s=n.indexOf(i);s<0&&(i.classList.remove("keyboard-selected"),s=n.findIndex(o=>t.compareDocumentPosition(o)&Node.DOCUMENT_POSITION_FOLLOWING&&!t.contains(o)),s<0&&(s=n.length-1),s>=0&&n[s].classList.add("keyboard-selected")),Kn(s)}function Fg(e,t,n){Hg(t,n);const i=jg(mr());Er.has(i)||Er.set(i,new Set);const s=Er.get(i);n?s.add(t.dataset.group):(s.delete(t.dataset.group),Cx(e,t.dataset.group)),Bx(e,t)}function Dx(e){const t=document.getElementById("issues-list"),n=t&&Og(t,e);n&&Fg(t,n,!n.classList.contains("collapsed"))}function Mx(e,t=document.getElementById("issues-list"),n=void 0){var o;if(!e||!t)return;const i=Je.find(a=>a.ids.includes(e)),s=i?i.groupKey===null?null:Og(t,i.groupKey):(o=Ir(t,e))==null?void 0:o.closest(".issue-group");s!=null&&s.classList.contains("collapsed")&&(n!==void 0&&s.dataset.group===n||Fg(t,s,!1))}function Rx(e){var i;const t=document.activeElement;if(!t||t===e||!e.contains(t))return null;const n=t.closest(".issue-row");return n!=null&&n.dataset.issueId?{issueId:n.dataset.issueId,row:n,dropdownType:((i=t.dataset)==null?void 0:i.dropdownType)||null,isTitle:t.classList.contains("issue-title")}:null}function Ug(e,{issueId:t,dropdownType:n,isTitle:i}){if(e.contains(document.activeElement))return;const s=Ir(e,t);if(!s)return;const o=n?s.querySelector(`[data-dropdown-type="${n}"]`):i?s.querySelector(".issue-title"):s.querySelector("a[href], button");o==null||o.focus({preventScroll:!0})}function Gg(e,t){if(!e)return"";if(!t)return u(e);const n=e.toLowerCase().indexOf(t.toLowerCase());if(n===-1)return u(e);const i=e.slice(0,n),s=e.slice(n,n+t.length),o=e.slice(n+t.length);return`${u(i)}<mark class="search-match">${u(s)}</mark>${u(o)}`}function jx(e,t,n=40){if(!e||!t)return null;const i=e.toLowerCase().indexOf(t.toLowerCase());if(i===-1)return null;const s=Math.max(0,i-n),o=Math.min(e.length,i+t.length+n),a=e.slice(s,o),r=Gg(a,t);return`${s>0?"…":""}${r}${o<e.length?"…":""}`}const Px=new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric"});function ci(e){var f,g,b;const t=e.assignee_id?Nt(e.assignee_id):null,n=t?xt(t):null,i=new Date(e.created_at),s=Number.isNaN(i.getTime())?"":Px.format(i),o=e.estimate!=null?kn(e.estimate,e.project_id):"",a=qa(e.estimate,e.project_id),r=e.sprint_id?lr()[e.sprint_id]:null,l=r?r.name:null,c=(g=(f=document.getElementById("issue-search"))==null?void 0:f.value)==null?void 0:g.trim(),d=!!c&&((b=e.title)==null?void 0:b.toLowerCase().includes(c.toLowerCase())),p=c&&!d?jx(e.description,c):null;return`
        <div class="issue-row" data-issue-id="${m(e.id)}" data-status="${e.status}" data-priority="${e.priority}" data-issue-type="${e.issue_type||"task"}" data-project-id="${m(e.project_id)}">
            <div class="issue-row-left">
                <button class="issue-icon-btn priority-btn" data-action="show-inline-dropdown" data-dropdown-type="priority" data-issue-id="${m(e.id)}" title="Priority: ${je(e.priority)}">
                    ${yt(e.priority)}
                </button>
                <button class="issue-icon-btn status-btn" data-action="show-inline-dropdown" data-dropdown-type="status" data-issue-id="${m(e.id)}" title="Status: ${ze(e.status)}">
                    ${dt(e.status)}
                </button>
                <span class="issue-identifier">${e.identifier}</span>
                <span class="issue-type-badge type-${e.issue_type||"task"}">${Ve(e.issue_type)}</span>
                <a class="issue-title" href="/issue/${encodeURIComponent(e.identifier)}" data-action="navigate-issue" data-issue-id="${m(e.id)}">${Gg(e.title,c)}${p?` <span class="issue-search-snippet" title="Matched in description">— ${p}</span>`:""}</a>
            </div>
            <div class="issue-row-right">
                ${e.labels&&e.labels.length>0?`
                    <div class="issue-labels">
                        ${e.labels.slice(0,2).map(w=>`
                            <span class="issue-label" style="background: ${ie(w.color)}20; color: ${ie(w.color)}">${u(w.name)}</span>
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
                    ${n?mt(t,"avatar-small"):'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>'}
                </button>
            </div>
        </div>
    `}function yt(e){const t={urgent:'<svg width="16" height="16" viewBox="0 0 16 16" class="priority-urgent"><rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor"/><text x="8" y="11.5" text-anchor="middle" fill="var(--bg-primary)" font-size="10" font-weight="bold">!</text></svg>',high:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-high"><rect x="1" y="3" width="3" height="12" rx="1"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',medium:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-medium"><rect x="1" y="6" width="3" height="9" rx="1" opacity="0.3"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',low:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-low"><rect x="1" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="6" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',no_priority:'<svg width="16" height="16" viewBox="0 0 16 16" class="priority-none"><line x1="3" y1="8" x2="13" y2="8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/><line x1="3" y1="11" x2="13" y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/></svg>'};return t[e]||t.no_priority}function dt(e){const t={backlog:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-backlog"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>',todo:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-todo"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',in_progress:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-progress"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 0 12" fill="currentColor"/></svg>',in_review:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-review"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 6 6 6 6 0 0 1-6 6" fill="currentColor"/></svg>',done:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-done"><circle cx="8" cy="8" r="6" fill="currentColor"/><path d="M5 8l2 2 4-4" stroke="var(--bg-primary)" stroke-width="1.5" fill="none"/></svg>',canceled:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-canceled"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" stroke-width="1.5"/></svg>'};return t[e]||t.backlog}ae({"toggle-group":(e,t)=>{if((e==null?void 0:e.type)==="keydown"){if(e.repeat)return;e.preventDefault()}Dx(t.group)},"show-inline-dropdown":(e,t,n)=>{md(e,t.dropdownType,t.issueId,n)},"navigate-issue":(e,t)=>{e.metaKey||e.ctrlKey||e.shiftKey||e.button===1||(e.preventDefault(),ge(t.issueId))}});const So=new Set(["image/png","image/jpeg","image/gif","image/webp"]),_d={file:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',clip:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',remove:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>'},To=new Map,Cn=new Map;function Ed(e){for(const t of e||[])t&&Hs.test(t.id)&&To.set(t.id,t)}function Lo(e){return String(e||"").split(";")[0].trim().toLowerCase()}function zg(e){let t=Cn.get(e);return t||(t={promise:null,url:null,type:null},Cn.set(e,t),t.promise=h.fetchAttachmentContent(e).then(n=>(t.type=Lo(n.type),Cn.get(e)===t&&So.has(t.type)&&(t.url=URL.createObjectURL(n)),t)),t.promise.catch(()=>{Cn.get(e)===t&&Cn.delete(e)})),t.promise}function qx(e){const t=Cn.get(e);t!=null&&t.url&&URL.revokeObjectURL(t.url),Cn.delete(e)}function Vg(){for(const e of[...Cn.keys()])document.querySelector(`img[data-attachment-id="${e}"]`)||qx(e)}function Nx(e){return`/api/attachments/${e}/content`}function Kg(e,t){const n=document.createElement("a");return n.className="attachment-link",n.href=Nx(e),n.setAttribute("data-action","open-attachment"),n.setAttribute("data-attachment-ref",e),t&&n.setAttribute("data-filename",t),n.innerHTML=_d.clip,n.append(` ${t||"Download attachment"}`),n}function Ox(e,t){const n=document.createElement("span");n.className="attachment-unavailable";const i=(e==null?void 0:e.status)===410?"file no longer stored":(e==null?void 0:e.status)===404?"not found":"could not be loaded";return n.textContent=`${t||"Attachment"}: ${i}`,n}function Sr(e=document){var n;const t=e.querySelectorAll("img[data-attachment-id]:not([data-attachment-state])");for(const i of t){const s=i.getAttribute("data-attachment-id");if(!Hs.test(s)){i.setAttribute("data-attachment-state","invalid");continue}const o=i.getAttribute("alt")||((n=To.get(s))==null?void 0:n.filename)||"",a=To.get(s);if(a&&!So.has(Lo(a.content_type))){i.replaceWith(Kg(s,a.filename||o));continue}i.setAttribute("data-attachment-state","loading"),zg(s).then(r=>{r.url?(i.src=r.url,i.setAttribute("data-attachment-state","loaded")):i.isConnected&&i.replaceWith(Kg(s,o))},r=>{i.setAttribute("data-attachment-state","failed"),i.isConnected&&!i.closest(".attachment-thumb")&&i.replaceWith(Ox(r,o))}).finally(Id)}}let xd=!1;function Id(){xd||(xd=!0,queueMicrotask(()=>{xd=!1,!(typeof document>"u")&&(Sr(document),Vg())}))}let Sd=null;function Hx(){Sd||typeof MutationObserver>"u"||!document.body||(Sd=new MutationObserver(Id),Sd.observe(document.body,{childList:!0,subtree:!0}),document.addEventListener("auxclick",oI),Id())}async function Wg(e,t){try{const n=await h.fetchAttachmentContent(e),i=URL.createObjectURL(n),s=document.createElement("a");s.href=i,s.download=t||"attachment",s.rel="noopener",s.style.display="none",document.body.appendChild(s),s.click(),s.remove(),setTimeout(()=>URL.revokeObjectURL(i),1e4)}catch(n){I("download attachment",n)}}let Bn=null;function Fx(){Bn==null||Bn.disconnect(),Bn=null;const e=document.getElementById("modal-overlay");!e||typeof MutationObserver>"u"||(Bn=new MutationObserver(()=>{var t;e.classList.contains("hidden")&&(Bn.disconnect(),Bn=null,(t=document.querySelector("#modal-content .attachment-viewer"))==null||t.remove(),Vg())}),Bn.observe(e,{attributes:!0,attributeFilter:["class"]}))}function Ux(e,t){var n,i;document.getElementById("modal-title").textContent=t||"Attachment",document.getElementById("modal-content").innerHTML=`
        <figure class="attachment-viewer">
            <img data-attachment-id="${m(e)}" alt="${m(t||"")}">
            <figcaption class="attachment-viewer-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-action="download-attachment" data-attachment-id="${m(e)}" data-filename="${m(t||"")}">Download</button>
            </figcaption>
        </figure>`,(n=document.querySelector(".modal"))==null||n.classList.add("modal-wide"),G(),Fx(),(i=document.querySelector("#modal-content .attachment-viewer-actions button"))==null||i.focus(),Sr(document.getElementById("modal-content"))}async function Gx(e,{filename:t="",contentType:n=""}={}){if(!Hs.test(e||""))return;const i=To.get(e),s=t||(i==null?void 0:i.filename)||"";let o=Lo(n||(i==null?void 0:i.content_type));if(!o)try{o=(await zg(e)).type}catch(a){I("open attachment",a);return}So.has(o)?Ux(e,s):Wg(e,s)}let ee=null;function Td(e){const t=Number(e)||0;return t<1024?`${t} B`:t<1024*1024?`${(t/1024).toFixed(t<10*1024?1:0)} KB`:`${(t/(1024*1024)).toFixed(1)} MB`}function zx(e,{userId:t,isAdmin:n}){return n!==!1||!!t&&e.uploader_id===t}function Vx(e,t){const n=So.has(Lo(e.content_type)),i=e.filename||"attachment",s=[Td(e.size),e.uploader_name||"Unknown",Pe(e.created_at)].filter(Boolean).map(u).join(" · ");return`
        <li class="attachment-item">
            <button type="button" class="attachment-open" data-action="open-attachment" data-attachment-id="${m(e.id)}" data-filename="${m(i)}" data-content-type="${m(e.content_type||"")}" title="${n?"View":"Download"} ${m(i)}">
                <span class="attachment-thumb">${n?`<img data-attachment-id="${m(e.id)}" alt="">`:_d.file}</span>
                <span class="attachment-name">${u(i)}</span>
                <span class="attachment-meta">${s}</span>
            </button>
            ${zx(e,t)?`<button type="button" class="attachment-delete" data-action="delete-attachment" data-attachment-id="${m(e.id)}" data-filename="${m(i)}" title="Delete" aria-label="Delete ${m(i)}">${_d.remove}</button>`:""}
        </li>`}const Yg=10*1024*1024,Kx=/^(image\/|video\/|audio\/|font\/)|^application\/(zip|gzip|x-gzip|x-tar|x-7z-compressed|x-rar-compressed|vnd\.rar|x-bzip2|x-xz|java-archive|vnd\.android\.package-archive|x-msdownload|wasm)$/,Wx=2*1024*1024;function Yx(e){const t=(e==null?void 0:e.name)||"file",n=Lo(e==null?void 0:e.type);return!e||e.size===0&&!n?`${t} is empty or a folder`:e.size>Yg?`${t} is ${Td(e.size)}; the limit is ${Td(Yg)}`:n&&!So.has(n)&&Kx.test(n)?`${t} can't be attached: only PNG, JPEG, GIF, WebP, PDF or plain text`:null}const Qx="Drop files here, or use Add. PNG, JPEG, GIF, WebP, PDF or text, up to 10 MB.";function Qg(e,t){return e===null?'<p class="attachments-hint">Attachments could not be loaded.</p>':e.length?`<ul class="attachment-grid">${e.map(n=>Vx(n,t)).join("")}</ul>`:`<p class="attachments-hint">${Qx}</p>`}function Zx(e,t,{userId:n=null,isAdmin:i=!1}={}){ee={issueId:e,attachments:t?[...t]:null,userId:n,isAdmin:i},Ed(t||[]);const s=(t==null?void 0:t.length)||0;return`
        <section class="attachments${Array.isArray(t)&&!s?" is-empty":""}" id="issue-attachments" aria-label="Attachments" data-issue-id="${m(e)}">
            <div class="related-head">
                <h3 id="attachments-heading" tabindex="-1">Attachments <span class="section-count">${s||""}</span></h3>
                <label class="ticket-gate-text-btn attachments-add">
                    + Add
                    <input type="file" multiple class="sr-only" data-action="pick-attachments" data-issue-id="${m(e)}" aria-label="Attach files">
                </label>
            </div>
            <div class="attachments-status" role="status" aria-live="polite"></div>
            <div class="attachments-body">${Qg(ee.attachments,{userId:n,isAdmin:i})}</div>
        </section>`}function Ld(e){const t=document.getElementById("issue-attachments");return t&&ee&&ee.issueId===e&&t.dataset.issueId===e?t:null}function Ad(e,t){var i;const n=(i=Ld(e))==null?void 0:i.querySelector(".attachments-status");n&&(n.textContent=t)}function Zg(e){const t=Ld(e);if(!t)return;const{attachments:n,userId:i,isAdmin:s}=ee;t.querySelector(".section-count").textContent=n!=null&&n.length?String(n.length):"",t.classList.toggle("is-empty",Array.isArray(n)&&n.length===0);const o=t.querySelector(".attachments-body");o.innerHTML=Qg(n,{userId:i,isAdmin:s}),Sr(o)}function Xx(){if(typeof crypto<"u"&&typeof crypto.randomUUID=="function")return crypto.randomUUID();const e=crypto.getRandomValues(new Uint8Array(16));e[6]=e[6]&15|64,e[8]=e[8]&63|128;const t=[...e].map(n=>n.toString(16).padStart(2,"0")).join("");return`${t.slice(0,8)}-${t.slice(8,12)}-${t.slice(12,16)}-${t.slice(16,20)}-${t.slice(20)}`}const Jx=e=>new Promise(t=>setTimeout(t,e)),Xg={inFlightRetryMs:1e3,inFlightTries:3},Jg=e=>{var t;return((t=e==null?void 0:e.detail)==null?void 0:t.error_code)==="idempotency_in_flight"};async function eI(e,t){const n=Xx(),i=()=>h.uploadAttachment(e,t,{idempotencyKey:n});try{return await i()}catch(s){if(!(s!=null&&s.isNetworkError)||t.size>Wx)throw s}for(let s=1;;s++)try{return await i()}catch(o){if(!Jg(o)||s>=Xg.inFlightTries)throw o;await Jx(Xg.inFlightRetryMs)}}async function tI(e){try{const t=await h.getAttachments(e);return Ed(t),(ee==null?void 0:ee.issueId)===e&&(ee.attachments=[...t]),t}catch{return null}}let eh=Promise.resolve();function th(e,t){const n=[...t||[]],i=eh.then(()=>nI(e,n));return eh=i.catch(()=>0),i}async function nI(e,t){if(!t.length)return 0;let n=0,i=!1;for(const[s,o]of t.entries()){const a=Yx(o);if(a){_(a,"error");continue}Ad(e,t.length>1?`Uploading ${o.name} (${s+1} of ${t.length})…`:`Uploading ${o.name}…`);try{const r=await eI(e,o);n+=1,Ed([r]),(ee==null?void 0:ee.issueId)===e&&ee.attachments&&(ee.attachments=[...ee.attachments.filter(l=>l.id!==r.id),r])}catch(r){r!=null&&r.isNetworkError||Jg(r)?(i=!0,_(`${o.name} may not have been attached; the list shows what was`,"error")):I(`attach ${o.name}`,r)}}return(ee==null?void 0:ee.issueId)===e&&(i||n&&ee.attachments===null)&&await tI(e),Zg(e),Ad(e,n?n===1?"1 file attached":`${n} files attached`:""),n&&_(n===1?"File attached":`${n} files attached`,"success"),n}async function iI(e,t){if(!Hs.test(e||"")||!confirm(`Delete ${t||"this attachment"}? Comments that show it will show it as missing.`))return!1;try{await h.deleteAttachment(e)}catch(a){return I("delete attachment",a),!1}To.delete(e);const n=ee==null?void 0:ee.issueId,i=(ee==null?void 0:ee.attachments)||[],s=i.findIndex(a=>a.id===e);ee!=null&&ee.attachments&&(ee.attachments=i.filter(a=>a.id!==e)),Zg(n);const o=Ld(n);if(o){const a=ee.attachments||[],r=a[Math.min(Math.max(s,0),a.length-1)],l=r?o.querySelector(`.attachment-open[data-attachment-id="${r.id}"]`):(o.classList.contains("is-empty")?document.querySelector('.sidebar-actions input[data-action="pick-attachments"]'):null)||o.querySelector("#attachments-heading");l==null||l.focus(),Ad(n,`${t||"Attachment"} deleted`)}return _("Attachment deleted","success"),!0}function sI(e,t,n){if(!e)return;const i=r=>{var l;return Array.from(((l=r.dataTransfer)==null?void 0:l.types)||[]).includes("Files")},s=r=>{var l;return(l=document.getElementById("issue-attachments"))==null?void 0:l.classList.toggle("is-dragover",r)};e.addEventListener("dragover",r=>{i(r)&&(r.preventDefault(),r.dataTransfer&&(r.dataTransfer.dropEffect="copy"),s(!0))},{signal:n}),e.addEventListener("dragleave",r=>{r.relatedTarget&&e.contains(r.relatedTarget)||s(!1)},{signal:n}),e.addEventListener("drop",r=>{i(r)&&(r.preventDefault(),s(!1),th(t,r.dataTransfer.files))},{signal:n});const o=new AbortController;n==null||n.addEventListener("abort",()=>o.abort(),{once:!0});const a=()=>e.isConnected&&!e.closest(".hidden");for(const r of["dragover","drop"])document.addEventListener(r,l=>{var c,d;if(!a()){o.abort();return}!i(l)||l.defaultPrevented||e.contains(l.target)||(d=(c=l.target)==null?void 0:c.closest)!=null&&d.call(c,'input[type="file"]')||(l.preventDefault(),l.dataTransfer&&(l.dataTransfer.dropEffect="none"),r==="drop"&&s(!1))},{signal:o.signal})}const Cd=(e,t)=>e.type==="click"||e.type==="keydown"&&t.tagName!=="A"&&t.tagName!=="BUTTON";function nh(e){Gx(e.dataset.attachmentId||e.dataset.attachmentRef,{filename:e.dataset.filename||e.getAttribute("alt")||"",contentType:e.dataset.contentType||""})}function oI(e){var n,i;if(e.button!==1)return;const t=(i=(n=e.target)==null?void 0:n.closest)==null?void 0:i.call(n,'[data-action="open-attachment"]');t&&(e.preventDefault(),nh(t))}ae({"open-attachment":(e,t,n)=>{Cd(e,n)&&(e.preventDefault(),nh(n))},"download-attachment":(e,t,n)=>{Cd(e,n)&&Wg(t.attachmentId,t.filename)},"delete-attachment":(e,t,n)=>{Cd(e,n)&&iI(t.attachmentId,t.filename)},"pick-attachments":(e,t,n)=>{if(e.type!=="change")return;const i=[...n.files||[]];n.value="",th(t.issueId,i)}});const Yi={check:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>',ring:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="12" cy="12" r="8"/></svg>',link:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>'};function Dn(e){return!!(e&&e.attestation&&!e.attestation.approved_at)}function Ao(e){return!!(e&&e.approval_mode==="gate"&&!e.attestation)}function Bd(e){const t=e&&e.last_rejection;return t&&!t.superseded_at?t:null}function Tr(e){return Ao(e)&&!!Bd(e)}function Lr(e,{canAct:t=!1}={}){const n=e&&e.pending_rituals||[],i=e&&e.completed_rituals||[],s=[],o=[];for(const a of n)((Dn(a)||Ao(a)&&!Tr(a))&&t?s:o).push(a);return{needsYou:s,waiting:o,done:i,total:n.length+i.length}}function Dd(e,t,n){return e===1?t:n}function Co(e){return Dn(e)?"Review":Tr(e)?"Ask again for":Ao(e)?"Sign off on":Bd(e)?"Re-attest":"Attest"}function Md(e,t){return Dn(e)?"an admin":Ao(e)&&!Tr(e)?"a person":t||"the assignee"}function aI(e){return e&&e.trigger==="ticket_claim"?"needed to start":"needed to close"}function ih(e,t){return`<div class="ticket-gate-kicker">Waiting on ${u(e)}<span class="ticket-gate-when"> · ${aI(t)}</span></div>`}function sh(e){const t=e&&e.artifact_ref;if(!t||typeof t!="string")return"";if(/^https?:\/\//i.test(t))return`<a class="ticket-gate-artifact" href="${m(t)}" target="_blank" rel="noopener noreferrer">${Yi.link}${u(t.replace(/^https?:\/\//i,""))}</a>`;const n=`/document/${encodeURIComponent(t)}`;return`<a class="ticket-gate-artifact" href="${m(n)}" data-action="open-gate-document" data-document-id="${m(t)}">${Yi.link}Linked document</a>`}function oh(e){const t=e.attestation;return t?`
        <div class="ticket-gate-attestation">
            <div class="ticket-gate-by">${u(t.attested_by_name||"Someone")} attested ${u(Pe(t.attested_at))}</div>
            ${t.note?`<div class="ticket-gate-note markdown-body">${gt(t.note)}</div>`:""}
            ${sh(t)}
        </div>`:""}function ah(e){const t=u(e.rejected_by_name||"Someone"),n=e.rejected_at?` ${u(Pe(e.rejected_at))}`:"";return`${t} sent it back${n}: “${u(e.note||"")}”`}function Rd(e){const t=e&&e.last_rejection;return!t||!t.superseded_at||!Dn(e)?"":`<div class="ticket-gate-earlier">Sent back before: ${ah(t)}</div>`}const Qi=(e,t)=>`data-ritual-id="${m(e.id)}" data-issue-id="${m(t)}" data-ritual-name="${m(e.name)}"`;function rI(e,t){const n=`<button type="button" class="ticket-gate-text-btn" data-action="reject-ticket-ritual" ${Qi(e,t)}>Send back…</button>`;return Dn(e)?`
            <button type="button" class="btn btn-primary" data-action="approve-ticket-ritual" ${Qi(e,t)}>Approve</button>
            ${n}`:`
        <button type="button" class="btn btn-primary" data-action="complete-ticket-ritual" ${Qi(e,t)} data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Sign off</button>
        ${n}`}function lI(e,t,n){return Tr(e)?n?`<button type="button" class="ticket-gate-text-btn" data-action="complete-ticket-ritual" ${Qi(e,t)} data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Sign off anyway</button>`:"":Dn(e)||Ao(e)?"":e.note_required||e.artifact?`<button type="button" class="ticket-gate-text-btn" data-action="attest-ticket-ritual-modal" ${Qi(e,t)} data-ritual-prompt="${m(e.prompt||"")}" data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Attest it yourself…</button>`:`<button type="button" class="ticket-gate-text-btn" data-action="attest-ticket-ritual" ${Qi(e,t)}>Attest it yourself</button>`}function rh(e,t){if(e.length===0)return"";const[n,...i]=e,s=i.length?`, and ${i.length} more`:"";return`<div class="ticket-gate-then">${t}: ${u(Co(n).toLowerCase())} <b>${u(n.name)}</b>${s}.</div>`}function jd(e,t){const{needsYou:n,waiting:i,done:s,total:o}=e,a=(l,c,d,p)=>`<li class="${c}"><span class="ticket-gate-li-ic">${l}</span><span class="ticket-gate-li-name">${u(d)}</span><span class="ticket-gate-li-who">${u(p)}</span></li>`,r=[...s.map(l=>{var c;return a(Yi.check,"done",l.name,(c=l.attestation)!=null&&c.attested_by_name?`by ${l.attestation.attested_by_name}`:"done")}),...n.map(l=>a(Yi.ring,"you",l.name,"waiting on you")),...i.map(l=>a(Yi.ring,"",l.name,`waiting on ${Md(l,t)}`))];return`
        <details class="ticket-gate-list">
            <summary>${s.length} of ${o} ${Dd(o,"ritual","rituals")} done</summary>
            <ul>${r.join("")}</ul>
        </details>`}function cI(e,{canAct:t=!1}={}){const{needsYou:n,waiting:i}=Lr(e,{canAct:t});return n[0]||i[0]||null}function dI(e,{canAct:t=!1,assigneeName:n=null}={}){const{needsYou:i,waiting:s,total:o}=Lr(e,{canAct:t});if(o===0)return"";const a=i[0]||s[0];return a?`Waiting on ${i.length?"you":Md(a,n)}: ${Co(a).toLowerCase()} ${a.name}.`:`All ${o} ${Dd(o,"ritual","rituals")} done.`}function uI(e,t,{canAct:n=!1,assigneeName:i=null}={}){const s=Lr(e,{canAct:n}),{needsYou:o,waiting:a,total:r}=s;if(r===0)return"";if(o.length===0&&a.length===0)return`
            <section class="ticket-gate clear" aria-label="Rituals" tabindex="-1">
                <span class="ticket-gate-clear-ic">${Yi.check}</span>
                ${jd(s,i).replace(/<summary>[^<]*<\/summary>/,`<summary>All ${r} ${Dd(r,"ritual","rituals")} done</summary>`)}
            </section>`;if(o.length>0){const p=o[0];return`
            <section class="ticket-gate you" aria-label="Rituals" tabindex="-1" data-ritual-id="${m(p.id)}">
                ${ih("you",p)}
                <h2 class="ticket-gate-step">${u(Co(p))} <b>${u(p.name)}</b></h2>
                ${p.prompt?`<div class="ticket-gate-asks markdown-body">${gt(p.prompt)}</div>`:""}
                ${oh(p)}
                ${Rd(p)}
                <div class="ticket-gate-actions">${rI(p,t)}</div>
                ${rh([...o.slice(1),...a],"Then")}
                ${jd(s,i)}
            </section>`}const l=a[0],c=l.attestation?null:Bd(l),d=lI(l,t,n);return`
        <section class="ticket-gate waiting" aria-label="Rituals" tabindex="-1" data-ritual-id="${m(l.id)}">
            ${ih(Md(l,i),l)}
            <h2 class="ticket-gate-step">${u(Co(l))} <b>${u(l.name)}</b></h2>
            ${c?`<div class="ticket-gate-asks">${ah(c)}</div>`:l.prompt?`<div class="ticket-gate-asks markdown-body">${gt(l.prompt)}</div>`:""}
            ${oh(l)}
            ${Rd(l)}
            ${d?`<div class="ticket-gate-actions">${d}</div>`:""}
            ${rh(a.slice(1),"After that")}
            ${jd(s,i)}
        </section>`}function pI(e,{canAct:t=!1}={}){const{needsYou:n}=Lr(e,{canAct:t});if(n.length===0)return"";const i=n[0],s=n.length>1?`<span class="ticket-gate-sticky-more"> and ${n.length-1} more</span>`:"";return`
        <span class="ticket-gate-sticky-text">Waiting on you: ${u(Co(i).toLowerCase())} <b>${u(i.name)}</b>${s}</span>
        <button type="button" class="ticket-gate-text-btn accent" data-action="scroll-to-ticket-gate">Go to it ↑</button>`}const lh={doc:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',remove:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'},ch=(e,t,n)=>`<a href="/issue/${encodeURIComponent(t)}" class="related-link" data-action="navigate-issue" data-issue-id="${m(e)}" data-identifier="${m(t)}"><span class="related-id">${u(t)}</span><span class="related-title">${u(n)}</span></a>`;function mI(e){return e.relation_type==="blocked_by"||e.relation_type==="blocks"&&e.direction==="incoming"?"Blocked by":e.relation_type==="blocks"?"Blocks":e.relation_type==="duplicates"?e.direction==="incoming"?"Duplicated by":"Duplicates":"Related"}const dh={"Blocked by":0,"Sub-issue":1,Blocks:2,Duplicates:3,"Duplicated by":3,Related:4,Document:5},fI=e=>`<a href="/document/${encodeURIComponent(e.id)}" class="related-link" data-action="open-linked-document" data-document-id="${m(e.id)}"><span class="related-title">${u(e.title||"Untitled")}</span></a>`;function gI(e,t=[],n=[],{formatEstimate:i=null,documents:s=[]}={}){const o=r=>r.estimate==null?"":` · ${u(i?i(r.estimate,r.project_id||e.project_id):`${r.estimate} pts`)}`,a=[...(t||[]).map(r=>({kind:"Sub-issue",html:`
                <li class="related-row">
                    <span class="related-status">${dt(r.status)}</span>
                    ${ch(r.id,r.identifier,r.title)}
                    <span class="related-kind">Sub-issue${o(r)}</span>
                </li>`})),...(n||[]).map(r=>{const l=mI(r);return{kind:l,html:`
                <li class="related-row">
                    <span class="related-status">${dt(r.related_issue_status)}</span>
                    ${ch(r.related_issue_id,r.related_issue_identifier,r.related_issue_title)}
                    <span class="related-kind${l==="Blocked by"?" blocked":""}">${l}</span>
                    <button type="button" class="related-remove" data-action="remove-relation" data-issue-id="${m(e.id)}" data-relation-id="${m(r.id)}" title="Remove link" aria-label="Remove link to ${m(r.related_issue_identifier)}">${lh.remove}</button>
                </li>`}}),...(s||[]).map(r=>({kind:"Document",html:`
                <li class="related-row">
                    <span class="related-status">${lh.doc}</span>
                    ${fI(r)}
                    <span class="related-kind">Document</span>
                </li>`}))].sort((r,l)=>dh[r.kind]-dh[l.kind]);return`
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
        </section>`}const hI=e=>e&&e.is_agent?` title="${m(e.owner_name?`AI agent of ${e.owner_name}`:"AI agent")}"`:"";function bI(e){return`
        <li class="comment timeline-comment">
            <div class="comment-avatar">${u((e.author_name||"U").charAt(0).toUpperCase())}</div>
            <div class="comment-body">
                <div class="comment-header">
                    <span class="comment-author"${hI(e.author)}>${u(e.author_name||"User")}</span>
                    <span class="comment-date">${u(Pe(e.created_at))}</span>
                </div>
                <div class="comment-content markdown-body">${co(e.content).trim()}</div>
            </div>
        </li>`}const uh=(e,t,n=!1)=>`<details class="timeline-note"${n?" open":""}><summary>${e}</summary><div class="markdown-body comment-content">${co(t).trim()}</div></details>`;function vI(e,{formatText:t,formatActor:n,gateShowsIt:i,awaitingReview:s}){let o,a="",r="";return e.activity_type==="ritual_attested"?(o=`Attested <b>${u(e.field_name||"a ritual")}</b>`,i?a=' · <button type="button" class="ticket-gate-text-btn accent" data-action="scroll-to-ticket-gate">waiting for review ↑</button>':(s&&(a=" · waiting for review"),e.new_value&&(r=uh("Note",e.new_value)))):e.activity_type==="ritual_rejected"?(o=`Sent back <b>${u(e.field_name||"a ritual")}</b>`,e.new_value&&(r=uh("Reason",e.new_value,!0))):o=t(e),`
        <li class="timeline-event${e.activity_type==="ritual_rejected"?" sent-back":""}">
            <span class="timeline-dot" aria-hidden="true"></span>
            <div class="timeline-event-body">
                <span class="timeline-text">${o}</span>${a}
                <span class="timeline-meta">· ${u(n(e))} · ${u(Pe(e.created_at))}</span>
                ${r}
            </div>
        </li>`}function yI(e,t){const n=new Set((e||[]).filter(s=>s.activity_type==="ritual_attested").map(s=>s.field_name));return[...t&&t.pending_rituals||[],...t&&t.completed_rituals||[]].filter(s=>s.attestation&&!n.has(s.name)).map(s=>({activity_type:"ritual_attested",field_name:s.name,new_value:s.attestation.note||null,user_name:s.attestation.attested_by_name||null,user:s.attestation.attester||null,created_at:s.attestation.attested_at}))}function wI(e){const t=[];let n=[];const i=()=>{n.length>1?t.push(`<li class="timeline-run"><details><summary>${n.length} updates</summary><ol class="timeline timeline-run-list">${n.join("")}</ol></details></li>`):t.push(...n),n=[]};for(const s of e)s.fold?n.push(s.html):(i(),t.push(s.html));return i(),t.join("")}function $I({comments:e=[],activities:t=[],ritualStatus:n=null,gateRitualName:i=null,activitiesTruncated:s=!1,commentsLoadFailed:o=!1,issueId:a},r){const l=new Set((n&&n.pending_rituals||[]).filter(g=>g.attestation&&!g.attestation.approved_at).map(g=>g.name)),c=[...t||[],...yI(t,n)],d=new Map;for(const g of c){if(g.activity_type!=="ritual_attested"||!l.has(g.field_name))continue;const b=d.get(g.field_name);(!b||new Date(g.created_at)>new Date(b.created_at))&&d.set(g.field_name,g)}const p=[...(e||[]).map(g=>({at:g.created_at,html:bI(g),fold:!1})),...c.filter(g=>g.activity_type!=="commented").map(g=>{const b=d.get(g.field_name)===g;return{at:g.created_at,html:vI(g,{...r,awaitingReview:b,gateShowsIt:b&&g.field_name===i}),fold:!b&&g.activity_type!=="ritual_rejected"}})].sort((g,b)=>new Date(g.at)-new Date(b.at)),f=(e||[]).length;return`
        <section class="issue-detail-section ticket-timeline" id="comments-section" aria-label="Comments and activity">
            <h3>Activity${f?` <span class="section-count">· ${f} ${f===1?"comment":"comments"}</span>`:""}</h3>
            ${o?`
                <div class="comments-error">
                    Comments failed to load.
                    <button type="button" class="btn btn-secondary btn-sm" data-action="retry-issue-comments" data-issue-id="${m(a)}">Retry</button>
                </div>`:""}
            ${s?'<div class="timeline-truncated">Older activity is not shown.</div>':""}
            ${p.length?`<ol class="timeline comments-list">${wI(p)}</ol>`:o?"":'<div class="comments-empty">No comments yet</div>'}
        </section>`}async function ph(e){try{const t=await h.getIssue(e),n=await h.getSprints(t.project_id),s=Li(t.project_id).map(a=>`
            <option value="${a.value===null?"":a.value}" ${t.estimate===a.value?"selected":""}${a.value===0?` title="${m(gc)}"`:""}>${u(a.label)}</option>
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
        `,G();const o=document.getElementById("edit-issue-description");if(o){const a=ki(e);let r=!1;const l=t.description||"";if(a&&a===l)$n(e,null),Od(e);else if(a){const c=Xp(e),d=document.getElementById("edit-issue-description-draft-warning");c!==null&&c===l?(o.value=a,d&&(d.textContent="Restored your unsaved description draft.",d.classList.remove("hidden"))):(r=!0,o.readOnly=!0,o.classList.add("field-locked"),d&&(o.setAttribute("aria-describedby",d.id),d.textContent="You have an unsaved description draft that was not written against the current description. Review it in the description editor on the issue page; until then the description can't be edited here. Other fields can.",d.classList.remove("hidden")))}r||ac("the description"),o.addEventListener("input",()=>{if(r)return;const c=o.value;c!==(t.description||"")?$n(e,c,t.description||""):$n(e,null),Od(e)})}}catch(t){I("load issue",t)}}async function kI(e,t){try{const n=document.getElementById("edit-issue-title"),i=document.getElementById("edit-issue-description"),s=document.getElementById("edit-issue-status"),o=document.getElementById("edit-issue-priority"),a=document.getElementById("edit-issue-type"),r=document.getElementById("edit-issue-estimate"),l=document.getElementById("edit-issue-sprint");if(!n||!s||!o||!a)throw new Error("Required form fields not found");const c={title:n.value,description:i?i.value:"",priority:o.value,issue_type:a.value,estimate:r&&r.value?parseInt(r.value):null,sprint_id:l&&l.value?l.value:null};(!s.dataset.original||s.value!==s.dataset.original)&&(c.status=s.value);const d=await h.updateIssue(t,c);ki(t)===c.description&&$n(t,null),H(),await ge(t),_("Issue updated!","success"),$o(d)}catch(n){I("update issue",n)}}async function _I(e){if(confirm("Are you sure you want to delete this issue?"))try{await h.deleteIssue(e),await Ut(),await ht(),O("issues"),_("Issue deleted!","success")}catch(t){I("delete issue",t)}}ae({"update-issue":(e,t)=>{kI(e,t.issueId)}});const EI=1,xI={bold:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/></svg>',italic:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="19" y1="5" x2="10" y2="5"/><line x1="14" y1="19" x2="5" y2="19"/><line x1="15" y1="5" x2="9" y2="19"/></svg>',code:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',link:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',bulletList:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg>',blockquote:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="5" y1="5" x2="5" y2="19"/><line x1="10" y1="8" x2="19" y2="8"/><line x1="10" y1="12" x2="19" y2="12"/><line x1="10" y1="16" x2="16" y2="16"/></svg>'},II=[["bold","Bold"],["italic","Italic"],["code","Code"],["link","Link"],["bulletList","Bulleted list"],["blockquote","Quote"]],SI="This comment uses markdown the editor would change, so it stays as markdown.";let Zi=null;function TI(){const e=document.querySelector('meta[name="chaotic-version"]'),t=e?e.getAttribute("data-editor"):"";return`/static/js/editor.bundle.js${!!t&&/^[0-9a-f]{8}$/.test(t)?`?v=${t}`:""}`}function Ar(e){return e&&e.API_VERSION===EI?e:null}function LI(){const e=Ar(window.ChaoticEditor);return e?Promise.resolve(e):Zi||(Zi=new Promise((t,n)=>{const i=document.createElement("script");i.src=TI(),i.async=!0,i.onload=()=>{const s=Ar(window.ChaoticEditor);s?t(s):n(new Error("editor bundle is a different version"))},i.onerror=()=>{i.remove(),n(new Error("editor bundle failed to load"))},document.head.appendChild(i)}).then(t=>(Zi=null,t),t=>{throw Zi=null,t}),Zi)}const Xi=new Map;function AI(e,{signal:t,mentionContext:n={},placeholder:i="",restore:s=null}={}){const o=document.getElementById(e);if(!o||o.dataset.richComposer==="true")return null;o.dataset.richComposer="true";const a=o.closest("form"),r={textarea:o,form:a,editor:null,api:null,wrapper:null,toolbar:null,note:null,mode:"markdown",syncing:!1,composing:!1,pendingApi:null,destroyed:!1,mentionContext:n,placeholder:i||o.getAttribute("placeholder")||"",start:null};return Xi.set(e,r),CI(r,t),o.addEventListener("compositionstart",()=>{r.composing=!0},{signal:t}),o.addEventListener("compositionend",()=>{if(r.composing=!1,r.pendingApi){const l=r.pendingApi;r.pendingApi=null,Pd(r,l,{focus:document.activeElement===o})}},{signal:t}),r.start=({focus:l=!1,restoreTo:c=null}={})=>{if(r.editor||r.destroyed||yw()==="markdown")return;const d=Ar(window.ChaoticEditor);if(d){Pd(r,d,{focus:l,restore:c});return}LI().then(p=>{if(!(r.destroyed||r.editor||!p)){if(r.composing){r.pendingApi=p;return}Pd(r,p,{focus:l||document.activeElement===o})}}).catch(()=>{})},o.addEventListener("focus",()=>r.start(),{signal:t}),Nd(r,"markdown",{}),Ar(window.ChaoticEditor)&&r.start({restoreTo:s}),a==null||a.addEventListener("focusin",()=>a.classList.add("composer-active"),{signal:t}),a==null||a.addEventListener("focusout",l=>{!a.contains(l.relatedTarget)&&!o.value&&a.classList.remove("composer-active")},{signal:t}),s&&(a==null||a.classList.add("composer-active")),o.addEventListener("input",()=>{var l,c;if(!(r.syncing||r.mode!=="rich"||!r.editor)){if(!r.api.roundTripsCleanly(r.editor,o.value,co)){qd(r,{focus:!0,refused:!0});return}r.editor.commands.setContent(o.value,{contentType:"markdown",emitUpdate:!1}),r.editor.commands.focus("end"),(c=(l=r.wrapper).scrollIntoView)==null||c.call(l,{behavior:"smooth",block:"nearest"})}},{signal:t}),t==null||t.addEventListener("abort",()=>MI(e,r)),r}function CI(e,t){const{textarea:n,form:i}=e,s=document.createElement("div");s.className="toolbar rich-composer-toolbar",s.setAttribute("role","toolbar"),s.setAttribute("aria-label","Formatting"),s.innerHTML=`${II.map(([r,l])=>`<button type="button" class="icon-btn" data-tool="${r}" title="${l}" aria-label="${l}" aria-pressed="false" tabindex="-1">${xI[r]}</button>`).join("")}
        <span class="toolbar-spacer"></span>
        <button type="button" class="btn-link rich-mode-toggle" data-tool="mode" aria-pressed="false" tabindex="0">Markdown</button>`;const o=document.createElement("div");o.className="rich-composer-note",o.setAttribute("role","status"),o.hidden=!0,s.addEventListener("mousedown",r=>{r.target.closest("button")&&r.preventDefault()},{signal:t}),s.addEventListener("click",r=>{const l=r.target.closest("button[data-tool]");if(l){if(l.dataset.tool==="mode"){e.mode==="rich"?qd(e,{focus:!0,remember:!0}):mh(e,{focus:!0});return}if(!(!e.editor||e.mode!=="rich")){if(l.dataset.tool==="link"){const c=e.editor.getAttributes("link").href||"",d=window.prompt("Link URL (leave empty to remove the link)",c);if(d===null){e.editor.commands.focus();return}e.api.COMMANDS.link(e.editor,d)||_("That link can’t be added. Use an http, https or mailto address.","error")}else e.api.COMMANDS[l.dataset.tool](e.editor);Cr(e)}}},{signal:t}),s.addEventListener("keydown",r=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(r.key))return;const l=[...s.querySelectorAll("button")].filter(p=>!p.disabled&&!p.hidden),c=l.indexOf(document.activeElement);if(c<0||!l.length)return;r.preventDefault();const d=r.key==="Home"?0:r.key==="End"?l.length-1:(c+(r.key==="ArrowRight"?1:-1)+l.length)%l.length;l.forEach(p=>{p.tabIndex=-1}),l[d].tabIndex=0,l[d].focus()},{signal:t});const a=i==null?void 0:i.querySelector(".comment-box-foot");a?(a.prepend(s),i.append(o),i.classList.add("has-rich-composer")):i?(i.append(s,o),i.classList.add("has-rich-composer")):(n.insertAdjacentElement("afterend",s),s.insertAdjacentElement("afterend",o)),e.toolbar=s,e.note=o}function Pd(e,t,{focus:n=!1,restore:i=null}={}){BI(e,t)&&(mh(e,{focus:n||!!i,remember:!1}),i&&e.mode==="rich"&&DI(e,i))}function BI(e,t){const{textarea:n,form:i}=e,s=document.createElement("div");s.className="rich-composer",s.hidden=!0,n.insertAdjacentElement("beforebegin",s);try{e.editor=t.createEditor({element:s,markdown:"",placeholder:e.placeholder,getMentionItems:o=>kf(o,e.mentionContext),getDocumentItems:async o=>(await wf(o)).map(a=>({...a,href:vf(a.id)})),onUpdate:o=>{e.syncing=!0,n.value=o,n.dispatchEvent(new Event("input",{bubbles:!0})),e.syncing=!1,Cr(e)},onSubmit:()=>i==null?void 0:i.requestSubmit(),onEscape:()=>e.editor.commands.blur()})}catch{return s.remove(),e.editor=null,!1}return e.wrapper=s,e.api=t,e.editor.on("selectionUpdate",()=>Cr(e)),!0}function mh(e,{focus:t=!1,remember:n=!0}={}){if(n&&nm("rich"),!e.editor){e.start({focus:t});return}if(!e.api.roundTripsCleanly(e.editor,e.textarea.value,co)){qd(e,{focus:t,refused:!0});return}e.editor.commands.setContent(e.textarea.value||"",{contentType:"markdown",emitUpdate:!1}),Nd(e,"rich",{focus:t})}function qd(e,{focus:t=!1,remember:n=!1,refused:i=!1}={}){n&&nm("markdown"),Nd(e,"markdown",{focus:t,refused:i})}function Nd(e,t,{focus:n=!1,refused:i=!1}={}){const{textarea:s,editor:o,wrapper:a,toolbar:r,note:l}=e,c=t==="rich"&&!!o;e.mode=c?"rich":"markdown",s.hidden=c,a&&(a.hidden=!c),r.classList.toggle("markdown-mode",!c);const d=r.querySelector(".rich-mode-toggle");d.setAttribute("aria-pressed",String(!c)),d.title=c?"Write raw markdown":"Back to the formatted editor",l.hidden=!i,l.textContent=i?SI:"",n&&(c?o.commands.focus("end"):(s.focus(),s.setSelectionRange(s.value.length,s.value.length))),Cr(e)}function Cr(e){if(!e.toolbar)return;const t=!!e.editor&&e.mode==="rich",n=t?e.api.activeMarks(e.editor):{};e.toolbar.querySelectorAll(".icon-btn[data-tool]").forEach(o=>{const a=!!n[o.dataset.tool];o.setAttribute("aria-pressed",String(a)),o.classList.toggle("is-active",a),o.disabled=!t,o.hidden=!t});const i=[...e.toolbar.querySelectorAll("button")],s=i.filter(o=>!o.disabled&&!o.hidden);s.some(o=>o.tabIndex===0)||(i.forEach(o=>{o.tabIndex=-1}),(s[0]||i.at(-1)).tabIndex=0)}function DI(e,{from:t,to:n}){const i=e.editor.state.doc.content.size,s=o=>Math.max(1,Math.min(o,i));try{e.editor.chain().focus().setTextSelection({from:s(t),to:s(n)}).run()}catch{e.editor.commands.focus("end")}}function MI(e,t){t.destroyed=!0,t.editor&&t.editor.destroy(),t.editor=null,document.querySelectorAll(".rich-mention-suggestions").forEach(n=>n.remove()),Xi.get(e)===t&&Xi.delete(e)}function RI(e){var i,s,o;const t=Xi.get(e);if(t&&t.editor&&t.mode==="rich")return t.editor.commands.focus("end"),(s=(i=t.wrapper).scrollIntoView)==null||s.call(i,{behavior:"smooth",block:"nearest"}),!0;const n=document.getElementById(e);return n?(n.focus(),(o=n.scrollIntoView)==null||o.call(n,{behavior:"smooth",block:"nearest"}),!0):!1}function jI(e){const t=Xi.get(e);if(!t||!t.editor||t.mode!=="rich"||!t.editor.isFocused)return null;const{from:n,to:i}=t.editor.state.selection;return{from:n,to:i}}function PI(){for(const e of Xi.values())if(e.editor&&(e.editor.view.composing||e.editor.isFocused&&document.querySelector(".rich-mention-suggestions:not([hidden])")))return!0;return!1}function fh(e){return e?'<span class="draft-indicator" title="Unsaved draft">Draft</span><span class="sr-only">: edit description (unsaved draft)</span>':'Edit<span class="sr-only"> description</span>'}function Od(e){const t=!!ki(e);document.querySelectorAll(".description-edit-btn[data-issue-id]").forEach(n=>{n.dataset.issueId===e&&n.classList.contains("has-draft")!==t&&(n.classList.toggle("has-draft",t),n.innerHTML=fh(t))})}let Hd=!1,Fd=!1,Br=null,Bo=null,Do=null,Dr=null,Ud=!1,Mr=null;function Gd(e=null){Ud=!0,e&&(Mr=e)}function gh(e){return{created:"✨",updated:"✏️",status_changed:"🔄",priority_changed:"⚡",assigned:"👤",unassigned:"👤",commented:"💬",labeled:"🏷️",unlabeled:"🏷️",moved_to_sprint:"🏃",removed_from_sprint:"🏃",doc_created:"📄",doc_updated:"📝",doc_deleted:"🗑️",doc_commented:"💬",ritual_attested:"✅",ritual_rejected:"⛔",ritual_approved:"✅",intent_opened:"🚦",intent_cleared:"🔓",intent_canceled:"✖️",lease_expired:"⌛",email_delivery_failed:"⚠️",moved:"📦"}[e]||"•"}function zd(e){return e.user_name||e.user_email||"Unknown"}const Vd=e=>String(e||"").toLowerCase()==="claim"?"start":"close";function qI(e,t){var i,s;if(!e)return null;const n=(t==null?void 0:t(e))||((i=ao(e))==null?void 0:i.identifier)||((s=(J()||[]).find(o=>o.id===e))==null?void 0:s.identifier);return n?`<strong>${u(n)}</strong>`:null}function Kd(e,t){var o,a;const n=((o=ao(t.issue_id))==null?void 0:o.project_id)||((a=ue())==null?void 0:a.project_id),i=Number(e);if(Number.isNaN(i))return String(e);const s=kn(i,n);return s==="1 points"?"1 point":s}function NI(e){const t=new Date(String(e).replace(" ","T"));return Number.isNaN(t.getTime())?String(e):t.toLocaleDateString(void 0,{timeZone:"UTC"})}function OI(e,t,n){const{field_name:i,old_value:s,new_value:o}=e,a=r=>r!=null&&r!=="";switch(i){case"parent_id":{if(!a(o))return"Removed from its parent issue";const r=qI(o,n);return r?`Moved under ${r}`:"Moved under another issue"}case"title":{if(!a(o))return"Renamed";const r=o.length>100?`${o.substring(0,100)}...`:o;return`Renamed to <strong>${u(r)}</strong>`}case"description":return a(o)?a(s)?"Edited the description":"Added a description":"Removed the description";case"estimate":return a(o)?a(s)?`Changed the estimate from <strong>${u(Kd(s,e))}</strong> to <strong>${u(Kd(o,e))}</strong>`:`Estimated at <strong>${u(Kd(o,e))}</strong>`:"Removed the estimate";case"due_date":return a(o)?`Set the due date to <strong>${u(NI(o))}</strong>`:"Removed the due date";default:{const r=t[i]||String(i).replace(/_id$/,"").replace(/_/g," ").trim();return`Updated ${u(r)}`}}}function Wd(e,t={}){const n={status:"status",priority:"priority",assignee_id:"assignee",sprint_id:"sprint",title:"title",description:"description",estimate:"estimate"};switch(e.activity_type){case"created":return"Created issue";case"commented":{const i=e.new_value?u(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"",s=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return i?`<a href="#comments-section" class="activity-comment-link" title="${s}" data-action="scroll-to-comments">Added a comment</a>`:"Added a comment"}case"status_changed":return`Changed status from <strong>${u(ze(e.old_value))}</strong> to <strong>${u(ze(e.new_value))}</strong>`;case"priority_changed":return`Changed priority from <strong>${u(je(e.old_value))}</strong> to <strong>${u(je(e.new_value))}</strong>`;case"assigned":return"Assigned to someone";case"unassigned":return"Removed assignee";case"moved_to_sprint":return e.sprint_name?`Moved to sprint <strong>${u(e.sprint_name)}</strong>`:"Moved to sprint";case"moved":return e.old_value?`Moved from <strong>${u(e.old_value)}</strong> to <strong>${u(e.new_value||"")}</strong>`:"Moved to another project";case"removed_from_sprint":return e.sprint_name?`Removed from sprint <strong>${u(e.sprint_name)}</strong>`:"Removed from sprint";case"doc_created":return"Created document";case"doc_updated":return"Updated document";case"doc_deleted":return"Deleted document";case"doc_commented":return"Commented on document";case"ritual_attested":{const i=u(e.field_name||"ritual"),s=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return s?`<span class="activity-attestation-link" title="${s}">Attested to <strong>${i}</strong></span>`:`Attested to <strong>${i}</strong>`}case"ritual_rejected":{const i=u(e.field_name||"ritual"),s=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return s?`<span class="activity-attestation-link" title="${s}">Rejected <strong>${i}</strong></span>`:`Rejected <strong>${i}</strong>`}case"ritual_approved":return`Approved <strong>${u(e.new_value||"a ritual")}</strong>`;case"intent_opened":return`Tried to ${Vd(e.new_value)} it; waiting on rituals`;case"intent_cleared":return`No longer waiting on rituals to ${Vd(e.new_value)}`;case"intent_canceled":return`Canceled the pending ${Vd(e.new_value)}`;case"lease_expired":return"Claim expired; moved back to <strong>Todo</strong>";case"email_delivery_failed":return u(e.new_value||"An email could not be delivered");case"updated":return e.field_name==="issue_type"&&e.new_value?e.old_value?`Changed type from <strong>${u(Ve(e.old_value))}</strong> to <strong>${u(Ve(e.new_value))}</strong>`:`Changed type to <strong>${u(Ve(e.new_value))}</strong>`:e.field_name?OI(e,n,t.identifierOf):"Updated issue";default:{const i=String(e.activity_type||"").replace(/_/g," ").trim().toLowerCase();return i?u(i.charAt(0).toUpperCase()+i.slice(1)):"Activity"}}}async function Mo(e){const t=()=>{var i;const n=(i=ue())==null?void 0:i.id;return!n||n===e};try{const n=await h.getTicketRitualsStatus(e);if(!t())return;Br=n,Xd(e)}catch(n){if(console.error("Failed to load ticket rituals:",n),!t())return;Br=null,Xd(e)}}function hh(){const e=le();if(!e||e.is_agent)return!1;const t=Tt();if(!t||t.length===0)return!0;const n=t.find(i=>i.user_id===e.id);return!!n&&(n.role==="admin"||n.role==="owner")}function HI(e){const t=le(),n=se().find(a=>a.id===(e==null?void 0:e.project_id)),i=A(),s=Tt()||[];if(!n||!i||n.team_id!==i.id||s.length===0)return{userId:(t==null?void 0:t.id)||null,isAdmin:null};const o=s.find(a=>a.user_id===(t==null?void 0:t.id));return{userId:(t==null?void 0:t.id)||null,isAdmin:!!o&&(o.role==="admin"||o.role==="owner")}}let Ro=null,Yd=!0;function Qd(){var o;const e=document.getElementById("ticket-gate-sticky");if(!e)return;const n=e.innerHTML.trim()!==""&&!Yd;e.classList.toggle("hidden",!n);const i=document.getElementById("issue-detail-view"),s=n&&((o=e.firstElementChild)==null?void 0:o.offsetHeight)||0;i&&i.style.setProperty("--gate-bar-h",`${s}px`)}function bh(){Ro&&(Ro.disconnect(),Ro=null),Yd=!0,Qd()}const FI=()=>typeof CSS>"u"||typeof CSS.supports!="function"||CSS.supports("selector(:has(*))");function UI(){bh();const e=document.getElementById("ticket-gate");!e||typeof IntersectionObserver>"u"||!FI()||(Ro=new IntersectionObserver(t=>{Yd=t[t.length-1].isIntersecting,Qd()}),Ro.observe(e))}function GI(){var n,i;const e=document.getElementById("ticket-gate");if(!e||e.classList.contains("hidden"))return;(n=e.scrollIntoView)==null||n.call(e,{behavior:"smooth",block:"start"});const t=e.querySelector(".ticket-gate-actions .btn-primary");(i=t==null?void 0:t.focus)==null||i.call(t,{preventScroll:!0})}let Zd=null;function Xd(e){var g;const t=document.getElementById("ticket-gate"),n=document.getElementById("ticket-gate-sticky"),i=!!t&&t.dataset.issueId===e&&Zd===e,s=document.activeElement,o=!!t&&!!s&&(t.contains(s)||s===document.body),a=Br,r=hh(),l=ue(),c=l&&l.id===e?l:null,d=c!=null&&c.assignee_id?Nt(c.assignee_id):null,p=d?xt(d):(c==null?void 0:c.assignee_name)||null;if(((b,w)=>{b&&(b.innerHTML=w,b.classList.toggle("hidden",w.trim()===""))})(t,a?uI(a,e,{canAct:r,assigneeName:p}):""),t&&(t.dataset.issueId=e),Zd=e,n){const b=a?pI(a,{canAct:r}):"";n.innerHTML=b?`<div class="ticket-gate-sticky-bar">${b}</div>`:"",Qd()}if(i){const b=document.getElementById("ticket-gate-live");if(b&&(b.textContent=a?dI(a,{canAct:r,assigneeName:p}):""),o&&t&&!t.classList.contains("hidden")){const w=t.querySelector(".ticket-gate-actions .btn-primary")||t.querySelector(".ticket-gate");(g=w==null?void 0:w.focus)==null||g.call(w,{preventScroll:!0})}}}function Rr({focus:e=!1}={}){var n;const t=document.querySelector("#issue-detail-view details.related-add[open]");return t?(t.open=!1,e&&((n=t.querySelector("summary"))==null||n.focus()),!0):!1}function zI(e){document.addEventListener("keydown",t=>{t.key==="Escape"&&Rr({focus:!0})&&(t.stopPropagation(),t.preventDefault())},{capture:!0,signal:e}),document.addEventListener("click",t=>{var n,i;(i=(n=t.target).closest)!=null&&i.call(n,"details.related-add")||Rr()},{signal:e})}async function jr(e,{scrollToTop:t=!1}={}){t&&xh()&&(Mn(!0),window.scrollTo(0,0));try{let n;return e.includes("-")?n=await h.getIssueByIdentifier(e):n=await h.getIssue(e),n?(await ge(n.id,!1,{scrollToTop:t}),!0):(Mn(!1),O("my-issues",!1),!1)}catch{return Mn(!1),O("my-issues",!1),!1}}let Gt={issueId:null,identifier:null,prev:null,next:null},Pr=null,Ji=null;function Jd(e){return eu=!0,ge(e)}let eu=!1;function es(e){const t=Vs(),n=Ji===e?-1:t.findIndex(i=>i.id===e);if(n<0){const i=Gt.issueId===e;return{issueList:t,currentIndex:n,inList:!1,byNumber:!0,loading:!i,prevIssue:i?Gt.prev:null,nextIssue:i?Gt.next:null}}return{issueList:t,currentIndex:n,prevIssue:n>0?t[n-1]:null,nextIssue:n>=0&&n<t.length-1?t[n+1]:null,inList:n>=0,byNumber:!1}}const vh=50;async function yh(e,{force:t=!1}={}){var c,d;if(!(e!=null&&e.id)||!e.project_id||typeof e.identifier!="string")return;const n=`${e.id}|${e.identifier}`;if(Pr===n||!t&&Gt.issueId===e.id&&Gt.identifier===e.identifier||!es(e.id).byNumber)return;const i=e.identifier.lastIndexOf("-"),s=e.identifier.slice(0,i),o=Number.isInteger(e.number)?e.number:Number(e.identifier.slice(i+1));if(i<1||!Number.isInteger(o)||o<1)return;const a=(p,f)=>{const g=[];for(let b=p;b>=1&&g.length<vh;b+=f)g.push(`${s}-${b}`);return g},r=(p,f)=>p.length?h.queryIssues({projectId:e.project_id,where:`identifier=${p.join(",")}`,order:f,limit:1}):null,l=p=>{var g;const f=(g=p==null?void 0:p.issues)==null?void 0:g[0];return f?{id:f.id,identifier:f.identifier,title:f.title}:null};Pr=n;try{const[p,f]=await Promise.all([r(a(o-1,-1),"-identifier"),r(a(o+1,1),"identifier")]);if(((c=ue())==null?void 0:c.id)!==e.id)return;Gt={issueId:e.id,identifier:e.identifier,prev:l(p),next:l(f)},nu()}catch(p){console.error("Failed to load adjacent issues:",p),((d=ue())==null?void 0:d.id)===e.id&&(Gt={issueId:e.id,identifier:e.identifier,prev:null,next:null},nu())}finally{Pr===n&&(Pr=null)}}function wh(e){const t=ue(),n=document.getElementById("issue-detail-view");!t||!n||n.classList.contains("hidden")||Gt.issueId===t.id&&(e!=null&&e.project_id&&e.project_id!==t.project_id||yh(t,{force:!0}))}function tu({issueList:e,currentIndex:t,prevIssue:n,nextIssue:i,inList:s,byNumber:o,loading:a}){if(!s&&!o)return"";const r=(c,d)=>o?d?`${c} issue (${d.identifier})`:a?`${c} issue (loading)`:`${c} issue (none within ${vh} numbers)`:`${c} issue`,l=o?'<span class="issue-nav-counter" title="Not opened from a list: the arrows step through this project by issue number">by number</span>':`<span class="issue-nav-counter">${t+1} / ${e.length}</span>`;return`
                        <div class="issue-nav-arrows"${o&&a?' aria-busy="true"':""}>
                            <button class="issue-nav-btn" ${n?`data-action="${o?"navigate-issue-by-number":"navigate-issue"}" data-issue-id="${m(n.id)}" data-identifier="${m(n.identifier)}"`:"disabled"} title="${m(r("Previous",n))}" aria-label="${m(r("Previous",n))}">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg>
                            </button>
                            ${l}
                            <button class="issue-nav-btn" ${i?`data-action="${o?"navigate-issue-by-number":"navigate-issue"}" data-issue-id="${m(i.id)}" data-identifier="${m(i.identifier)}"`:"disabled"} title="${m(r("Next",i))}" aria-label="${m(r("Next",i))}">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                            </button>
                        </div>`}function nu(){var a;const e=document.getElementById("issue-detail-view");if(!e||e.classList.contains("hidden"))return;const t=ue();if(!t)return;const n=es(t.id);Bo=n.prevIssue?n.prevIssue.id:null,Do=n.nextIssue?n.nextIssue.id:null;const i=e.querySelector(".issue-detail-nav");if(!i)return;const s=i.querySelector(".issue-nav-arrows"),o=tu(n);s?o?s.outerHTML=o:s.remove():o&&((a=i.querySelector(".back-link"))==null||a.insertAdjacentHTML("afterend",o))}ft(e=>{e==="detailNavContext"&&nu()});let jo=0;const $h=500;function VI(){jo++,Mn(!1)}let kh=0,iu={seq:0,issueId:null},qr=!1;function _h(){if(document.querySelector(".description-inline-editor"))return"editor";if(li())return"transient";const e=document.getElementById("issue-detail-view");if(e!=null&&e.querySelector("details.related-add[open]")||e!=null&&e.querySelector(".timeline-run details[open]"))return"transient";const t=document.getElementById("mention-suggestions");return t&&!t.classList.contains("hidden")||qr||PI()?"transient":null}function Eh(e){return Gd(),e==="editor"?"deferred":"retry"}function KI(e){var n;const t=document.getElementById("issue-detail-view");return!!t&&!t.classList.contains("hidden")&&((n=ue())==null?void 0:n.id)===e}function WI(e){return J().find(t=>t.id===e)||ao(e)||Vs().find(t=>t.id===e)||null}function xh(){const e=document.getElementById("issue-detail-view");return!!e&&!e.classList.contains("hidden")}function Mn(e){const t=e?document.querySelector("#issue-detail-view:not(.hidden) #issue-detail-content"):document.getElementById("issue-detail-content");t&&(t.classList.toggle("detail-loading",e),e?t.setAttribute("aria-busy","true"):t.removeAttribute("aria-busy"))}function YI(e){const t=document.getElementById("issue-detail-view"),n=t==null?void 0:t.querySelector("#issue-detail-content");if(!n)return;bh(),Zd=null,Si(e);const i=es(e.id);Bo=i.prevIssue?i.prevIssue.id:null,Do=i.nextIssue?i.nextIssue.id:null;const s=se().find(r=>r.id===e.project_id),o=e.assignee_id?Nt(e.assignee_id):null,a=C()||"my-issues";document.querySelectorAll(".view").forEach(r=>r.classList.add("hidden")),t.classList.remove("hidden"),Mn(!1),n.innerHTML=`
            <div class="detail-layout detail-from-row" aria-busy="true">
                <div class="detail-main">
                    <div class="issue-detail-nav">
                        <button class="back-link" data-action="navigate-to" data-view="${m(a)}" title="Back" aria-label="Back">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        </button>
                        ${tu(i)}
                        <span class="issue-detail-breadcrumb">${s?u(s.name):"Project"} › ${u(e.identifier)}</span>
                    </div>
                    <h1 class="issue-detail-title">${u(e.title)}</h1>
                    <div class="issue-state" role="group" aria-label="Status, assignee and priority">
                        <div class="property-row"><span class="property-label sr-only">Status</span><span class="property-value">${dt(e.status)}<span>${ze(e.status)}</span></span></div>
                        <div class="property-row"><span class="property-label sr-only">Assignee</span><span class="property-value">${o?`${mt(o,"avatar-small")}<span>${u(xt(o))}</span>`:'<span class="text-muted">Unassigned</span>'}</span></div>
                        <div class="property-row"><span class="property-label sr-only">Priority</span><span class="property-value">${yt(e.priority)}<span>${je(e.priority)}</span></span></div>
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
                        <div class="property-row"><span class="property-label">Type</span><span class="property-value"><span class="issue-type-badge type-${m(e.issue_type||"task")}">${Ve(e.issue_type)}</span></span></div>
                        <div class="property-row"><span class="property-label">Sprint</span><span class="property-value"><span class="skeleton skeleton-line" style="width: 6em"></span></span></div>
                        <div class="property-row"><span class="property-label">Labels</span><span class="property-value property-labels-btn">${Array.isArray(e.labels)&&e.labels.length>0?e.labels.map(r=>`<span class="issue-label" style="background: ${ie(r.color)}20; color: ${ie(r.color)}">${u(r.name)}</span>`).join(""):'<span class="text-muted">No Labels</span>'}</span></div>
                        ${s?`<div class="property-row"><span class="property-label">Project</span><span class="property-value-static">${u(s.name)}</span></div>`:""}
                        <div class="property-row"><span class="property-label">Estimate</span><span class="property-value"><span>${kn(e.estimate,e.project_id)}</span></span></div>
                    </div>
                    </div>
                </aside>
            </div>`}async function ge(e,t=!0,{refresh:n=!1,scrollToTop:i=!1}={}){var d,p,f,g;const s=n?jo:++jo,o=xh()?(d=ue())==null?void 0:d.id:null,a=!n&&o!==e;let r=!1;const l=()=>{a&&(t||i)&&!r&&(r=!0,window.scrollTo(0,0))},c=++kh;if(n){const b=_h();if(b)return Eh(b)}try{t&&on();let b=!1;if(!n&&Gt.issueId!==null&&(Gt={issueId:null,identifier:null,prev:null,next:null}),!n){const B=!t&&((p=history.state)==null?void 0:p.byNumber)&&history.state.issueId===e;Ji=eu||B?e:null,eu=!1}if(!n){const B=WI(e);B?YI(B):a&&o&&Mn(!0),B&&(t&&(history.pushState({issueId:e,view:C(),...Ji===e?{byNumber:!0}:{}},"",`/issue/${B.identifier}`),b=!0),l())}let w=!1;const[y,k,$,E,L,q,F,j]=await Promise.all([h.getIssue(e),h.getComments(e).catch(B=>(console.error("Failed to load comments:",B),w=!0,[])),h.getActivities(e,0,$h),h.getSubIssues(e),h.getRelations(e),h.getTicketRitualsStatus(e).catch(()=>({pending_rituals:[],completed_rituals:[]})),h.getAttachments(e).catch(B=>(console.error("Failed to load attachments:",B),null)),h.getIssueDocuments(e).catch(B=>(console.error("Failed to load linked documents:",B),null))]),te=[...k].sort((B,me)=>new Date(B.created_at)-new Date(me.created_at)),Q=[y.parent_id?h.getIssue(y.parent_id):Promise.resolve(null),h.getSprints(y.project_id).catch(B=>(console.error("Failed to load sprints:",B),[]))],[S,U]=await Promise.all(Q);if(s!==jo)return"dropped";if(!n&&iu.issueId===e&&iu.seq>c){if(t&&!b){const B=((f=ue())==null?void 0:f.identifier)||y.identifier;history.pushState({issueId:e,view:C(),...Ji===e?{byNumber:!0}:{}},"",`/issue/${B}`)}return"dropped"}let x=null,D=null,M=null;if(n){if(c!==kh||!KI(e))return"dropped";const B=_h();if(B)return Eh(B);M=window.scrollY;const me=document.activeElement;D=jI("new-comment"),me!=null&&me.id&&document.getElementById("issue-detail-view").contains(me)&&(x={id:me.id,start:me.selectionStart,end:me.selectionEnd})}Br=q,t&&!b&&history.pushState({issueId:e,view:C(),...Ji===e?{byNumber:!0}:{}},"",`/issue/${y.identifier}`),Si(y),$m(U),Ud=!1,Mr=null,document.querySelectorAll(".view").forEach(B=>B.classList.add("hidden"));const pe=document.getElementById("issue-detail-view");pe.classList.remove("hidden");const et=C()||"my-issues",tt=se().find(B=>B.id===y.project_id),kt=y.assignee_id?Nt(y.assignee_id):null,hn=kt?xt(kt):null,Yt=y.sprint_id?U.find(B=>B.id===y.sprint_id):null,ce=es(y.id),{prevIssue:re,nextIssue:Ee}=ce;l(),Mn(!1),pe.querySelector("#issue-detail-content").innerHTML=`
            <div class="detail-layout">
                <div class="detail-main">
                    <div id="ticket-gate-sticky" class="ticket-gate-sticky hidden" role="region" aria-label="Rituals waiting on you"></div>
                    <div class="issue-detail-nav">
                        <button class="back-link" data-action="navigate-to" data-view="${m(et)}" title="Back" aria-label="Back">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        </button>
                        ${tu(ce)}
                        <span class="issue-detail-breadcrumb">${tt?u(tt.name):"Project"} › ${u(y.identifier)}</span>
                    </div>

                    <h1 class="issue-detail-title">${u(y.title)}</h1>
                    <div class="issue-state" role="group" aria-label="Status, assignee and priority">
                    <div class="property-row" data-field="status" data-action="show-detail-dropdown" data-dropdown-type="status" data-issue-id="${m(y.id)}">
                        <span class="property-label sr-only" id="issue-state-status-label">Status</span>
                        <button class="property-value" id="issue-state-status" aria-labelledby="issue-state-status-label issue-state-status">
                            ${dt(y.status)}
                            <span>${ze(y.status)}</span>
                        </button>
                    </div>
                    <div class="property-row" data-field="assignee" data-action="show-detail-dropdown" data-dropdown-type="assignee" data-issue-id="${m(y.id)}">
                        <span class="property-label sr-only" id="issue-state-assignee-label">Assignee</span>
                        <button class="property-value" id="issue-state-assignee" aria-labelledby="issue-state-assignee-label issue-state-assignee">
                            ${hn?`${mt(kt,"avatar-small")}<span>${u(hn)}</span>`:'<span class="text-muted">Unassigned</span>'}
                        </button>
                    </div>
                    <div class="property-row" data-field="priority" data-action="show-detail-dropdown" data-dropdown-type="priority" data-issue-id="${m(y.id)}">
                        <span class="property-label sr-only" id="issue-state-priority-label">Priority</span>
                        <button class="property-value" id="issue-state-priority" aria-labelledby="issue-state-priority-label issue-state-priority">
                            ${yt(y.priority)}
                            <span>${je(y.priority)}</span>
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
                            <button type="button" class="description-edit-btn${ki(y.id)?" has-draft":""}" data-action="edit-description" data-issue-id="${m(y.id)}">
                                ${fh(!!ki(y.id))}
                            </button>
                        </div>
                        <div class="description-content markdown-body ${y.description?"":"empty"}" data-action="edit-description" data-issue-id="${m(y.id)}">
                            ${y.description?Jn(y.description):'<span class="add-description-link">Add description...</span>'}
                        </div>
                    </div>

                    ${Zx(y.id,F,HI(y))}

                    ${gI(y,E,L,{formatEstimate:kn,documents:j})}

                    ${$I({comments:te,activities:$,ritualStatus:q,commentsLoadFailed:w,issueId:y.id,gateRitualName:((g=cI(q,{canAct:hh()}))==null?void 0:g.name)||null,activitiesTruncated:$.length>=$h},{formatText:B=>Wd(B,{identifierOf:me=>me===y.parent_id?y.parent_identifier:void 0}),formatActor:zd})}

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
                                <span class="issue-type-badge type-${y.issue_type||"task"}">${Ve(y.issue_type)}</span>
                            </button>
                        </div>

                        <div class="property-row" data-field="sprint" data-action="show-detail-dropdown" data-dropdown-type="sprint" data-issue-id="${m(y.id)}">
                            <span class="property-label">Sprint</span>
                            <button class="property-value">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                                <span>${Yt?u(Yt.name):'<span class="text-muted">No Sprint</span>'}</span>
                            </button>
                        </div>

                        <div class="property-row" data-field="labels" data-action="show-detail-dropdown" data-dropdown-type="labels" data-issue-id="${m(y.id)}">
                            <span class="property-label">Labels</span>
                            <button class="property-value property-labels-btn">
                                ${y.labels&&y.labels.length>0?y.labels.map(B=>`
                                        <span class="issue-label" style="background: ${ie(B.color)}20; color: ${ie(B.color)}">${u(B.name)}</span>
                                    `).join(""):'<span class="text-muted">No Labels</span>'}
                            </button>
                        </div>

                        ${tt?`
                        <div class="property-row">
                            <span class="property-label">Project</span>
                            <span class="property-value-static">${u(tt.name)}</span>
                        </div>
                        `:""}

                        <div class="property-row" data-field="estimate" data-action="show-detail-dropdown" data-dropdown-type="estimate" data-issue-id="${m(y.id)}">
                            <span class="property-label">Estimate</span>
                            <button class="property-value${qa(y.estimate,y.project_id)?" out-of-scale":""}" ${qa(y.estimate,y.project_id)?'title="Estimate outside current scale"':""}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                                <span>${kn(y.estimate,y.project_id)}</span>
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
                            <span class="property-value-static">${y.creator?mt(y.creator,"avatar-small"):""}<span>${u(y.creator_name||"Unknown")}</span> ${Ta(y.creator)}</span>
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
        `,Dr&&Dr.abort(),Dr=new AbortController;const{signal:Qt}=Dr;UI(),Xd(y.id),qc("new-comment","mention-suggestions",{projectId:y.project_id}),Sf({signal:Qt}),zI(Qt),sI(pe.querySelector(".detail-main"),y.id,Qt),Sr(pe);const ne=document.getElementById("new-comment");if(qr=!1,ne){ne.addEventListener("compositionstart",()=>{qr=!0},{signal:Qt}),ne.addEventListener("compositionend",()=>{qr=!1},{signal:Qt});const B=Qp(y.id);B&&(ne.value=B),ne.addEventListener("input",()=>{Ia(y.id,ne.value)}),ne.addEventListener("keydown",me=>{var xs;me.key==="Enter"&&(me.metaKey||me.ctrlKey)&&(me.preventDefault(),(xs=ne.closest("form"))==null||xs.requestSubmit())}),AI("new-comment",{signal:Qt,mentionContext:{projectId:y.project_id},placeholder:"Add a comment…",restore:D})}Bo=re?re.id:null,Do=Ee?Ee.id:null,yh(y);const yi=B=>{var ua,pa;if((B.metaKey||B.ctrlKey)&&B.shiftKey&&(B.key===">"||B.key==="."||B.code==="Period")&&Ja()){B.preventDefault();return}if(B.metaKey||B.ctrlKey||B.altKey||document.getElementById("issue-detail-view").classList.contains("hidden")||B.target.tagName==="INPUT"||B.target.tagName==="TEXTAREA"||B.target.tagName==="SELECT"||B.target.isContentEditable||document.querySelector(".modal-overlay:not(.hidden)")||document.querySelector(".description-inline-editor")||li())return;const me=es((ua=ue())==null?void 0:ua.id).byNumber?Jd:ge;B.key==="ArrowLeft"&&Bo?(B.preventDefault(),me(Bo)):B.key==="ArrowRight"&&Do?(B.preventDefault(),me(Do)):B.key==="c"?(B.preventDefault(),B.stopImmediatePropagation(),RI("new-comment")):B.key==="j"?(B.preventDefault(),B.stopImmediatePropagation(),Nr(1)):B.key==="k"?(B.preventDefault(),B.stopImmediatePropagation(),Nr(-1)):B.key==="d"&&(B.preventDefault(),(pa=document.querySelector('[data-action="edit-description"]'))==null||pa.click());const Is={s:"status",p:"priority",a:"assignee",l:"labels",e:"estimate",t:"type"}[B.key];if(Is){const bn=document.querySelector(`.property-row[data-field="${Is}"]`);bn&&(B.preventDefault(),bn.click())}};if(document.addEventListener("keydown",yi,{signal:Qt}),x){const B=document.getElementById(x.id);if(B&&(B.focus({preventScroll:!0}),typeof x.start=="number"&&typeof B.setSelectionRange=="function"))try{B.setSelectionRange(x.start,x.end)}catch{}}return M!==null&&window.scrollTo(0,M),n&&(iu={seq:c,issueId:e}),"rendered"}catch(b){if(n)console.error("Failed to refresh issue detail:",b);else{if(s!==jo)return"dropped";Mn(!1),I("load issue",b);const w=document.querySelector("#issue-detail-content .detail-from-row .issue-detail-description");if(w){const y=(b==null?void 0:b.status)===403||(b==null?void 0:b.status)===404;w.innerHTML=W(y?{icon:K.issues,heading:"Issue not found",description:"It may have been deleted, or you no longer have access to it",variant:"error"}:{icon:K.issues,heading:"Failed to load issue",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-issue-comments",data:{"issue-id":e}},variant:"error"})}}return"failed"}}async function QI(e,t){if(e.preventDefault(),Hd)return!1;const n=document.getElementById("new-comment").value;Ia(t,null),Hd=!0;try{const i=await h.createComment(t,n);_("Comment added!","success"),Us(i),await ge(t)}catch(i){Ia(t,n),I("add comment",i)}finally{Hd=!1}return!1}async function ZI(e){const t=ue()||await h.getIssue(e),n=document.querySelector(".issue-detail-description");if(!n||n.querySelector(".description-inline-editor"))return;const i=n.querySelector(".section-header");i&&(i.style.display="none");const s=n.querySelector(".description-content");if(!s)return;s.innerHTML=`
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
    `,s.classList.remove("empty");const o=document.getElementById("edit-description"),a=ki(e),r=document.getElementById("description-draft-warning");if(a){o.value=a;const c=Xp(e);r&&(c===null||c!==(t.description||""))&&(r.textContent="This description has changed since your draft — review before saving. If you overwrite it, the current version stays recoverable via Description history.",r.classList.remove("hidden"))}qc("edit-description","edit-description-mention-suggestions",{projectId:t.project_id}),o.addEventListener("input",()=>{const c=o.value;c!==(t.description||"")?$n(e,c,t.description||""):$n(e,null);const d=document.getElementById("edit-description-preview");d&&d.style.display!=="none"&&Ih()}),o.addEventListener("keydown",c=>{var d,p;c.key==="Enter"&&(c.metaKey||c.ctrlKey)&&(c.preventDefault(),(d=document.getElementById("save-description-edit"))==null||d.click()),c.key==="Escape"&&(c.preventDefault(),c.stopPropagation(),(p=document.getElementById("cancel-description-edit"))==null||p.click())}),o.focus(),document.getElementById("cancel-description-edit").addEventListener("click",()=>{var p,f;if(!((((p=document.getElementById("edit-description"))==null?void 0:p.value)??"")!==(t.description||"")&&!confirm("Discard your unsaved description changes?"))){if($n(e,null),Ud){ge(e,!1);return}i&&(i.style.display=""),Od(e),s.className=`description-content markdown-body ${t.description?"":"empty"}`,s.setAttribute("data-action","edit-description"),s.setAttribute("data-issue-id",t.id),s.innerHTML=t.description?Jn(t.description):'<span class="add-description-link">Add description...</span>',(f=n.querySelector('[data-action="edit-description"]'))==null||f.focus()}});let l=null;document.getElementById("save-description-edit").addEventListener("click",async()=>{var g,b,w;if(Fd)return;const c=(g=document.getElementById("edit-description"))==null?void 0:g.value;if(c===void 0)return;const d=Mr?Mr.description||"":null;if(d!==null&&d!==(t.description||"")&&d!==c&&d!==l){const y=l!==null;l=d;const k=document.getElementById("description-draft-warning");k&&(k.textContent=y?"This description was changed AGAIN by someone else since the last warning, so nothing was saved. Review your text, then Save again to overwrite their newer version. It will stay recoverable via Description history.":"This description was changed by someone else while you were editing, so nothing was saved. Review your text, then Save again to overwrite their version. It will stay recoverable via Description history.",(b=k.scrollIntoView)==null||b.call(k,{block:"nearest"}),k.classList.remove("hidden"));return}const p=document.getElementById("save-description-edit");Fd=!0,p&&(p.disabled=!0);const f=window.scrollY;try{await h.updateIssue(e,{description:c}),$n(e,null),_("Description updated","success"),await ge(e,!1),window.scrollTo(0,f),(w=document.querySelector('.issue-detail-description [data-action="edit-description"]'))==null||w.focus()}catch(y){I("update description",y)}finally{Fd=!1,p&&(p.disabled=!1)}})}function Ih(){const e=document.getElementById("edit-description"),t=document.getElementById("edit-description-preview");if(!e||!t)return;const n=e.value.trim();t.innerHTML=n?Jn(n):'<span class="text-muted">Nothing to preview.</span>'}function XI(e){const t=document.getElementById("edit-description-tab-write"),n=document.getElementById("edit-description-tab-preview"),i=document.getElementById("edit-description"),s=document.getElementById("edit-description-preview");if(!t||!n||!i||!s)return;const o=e==="preview";t.classList.toggle("active",!o),n.classList.toggle("active",o),i.style.display=o?"none":"block",s.style.display=o?"block":"none",o?Ih():i.focus()}function JI(e){document.getElementById("modal-title").textContent="Add Relation",document.getElementById("modal-content").innerHTML=`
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
    `,G(),document.getElementById("relation-issue-search").focus()}async function eS(e,t){var i;const n=document.getElementById("relation-search-results");if(!e||e.length<2){n.innerHTML='<p class="empty-state-small">Enter a search term to find issues</p>';return}try{const s=(i=A())==null?void 0:i.id,a=(await h.searchIssues(s,e)).filter(r=>r.id!==t);if(a.length===0){n.innerHTML='<p class="empty-state-small">No issues found</p>';return}n.innerHTML=a.map(r=>`
            <div class="link-result-item" data-action="select-issue-for-relation" data-issue-id="${m(r.id)}" data-identifier="${m(r.identifier)}" data-title="${m(r.title)}">
                <span class="link-result-id">${u(r.identifier)}</span>
                <span class="link-result-title">${u(r.title)}</span>
            </div>
        `).join("")}catch{n.innerHTML='<p class="empty-state-small error">Error searching issues</p>'}}function tS(e,t,n){document.getElementById("selected-related-issue-id").value=e,document.getElementById("selected-issue-info").textContent=`${t}: ${n}`,document.getElementById("selected-issue-display").style.display="flex",document.getElementById("relation-search-results").style.display="none",document.getElementById("relation-issue-search").value=t,document.getElementById("add-relation-btn").disabled=!1}function nS(){document.getElementById("selected-related-issue-id").value="",document.getElementById("selected-issue-display").style.display="none",document.getElementById("relation-search-results").style.display="block",document.getElementById("relation-issue-search").value="",document.getElementById("add-relation-btn").disabled=!0,document.getElementById("relation-issue-search").focus()}async function iS(e,t){e.preventDefault();const n=document.getElementById("relation-type").value,i=document.getElementById("selected-related-issue-id").value;if(!i)return _("Please select an issue","error"),!1;try{n==="blocked_by"?await h.createRelation(i,t,"blocks"):await h.createRelation(t,i,n),H(),_("Relation added","success"),ge(t)}catch(s){I("add relation",s)}return!1}async function sS(e,t){try{await h.deleteRelation(e,t),_("Relation removed","success"),ge(e)}catch(n){I("remove relation",n)}}function Nr(e){const t=ue();if(!t)return;const n=Vs()||[],i=Ji===t.id?-1:n.findIndex(o=>o.id===t.id);if(i===-1){const o=es(t.id),a=e>0?o.nextIssue:o.prevIssue;o.byNumber&&a&&Jd(a.id);return}const s=i+e;s<0||s>=n.length||ge(n[s].id)}function Sh(e,t){e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button===1||(e.preventDefault(),Ie(t))}ae({"navigate-issue-by-number":(e,t)=>{e.metaKey||e.ctrlKey||e.shiftKey||e.button===1||(e.preventDefault(),Jd(t.issueId))},"retry-issue-comments":(e,t)=>{ge(t.issueId,!1)},"show-detail-dropdown":(e,t,n)=>{EE(e,t.dropdownType,t.issueId,n)},"edit-description":(e,t)=>{if(e.target.closest("a"))return;const n=window.getSelection();n&&!n.isCollapsed&&n.toString().trim()||ZI(t.issueId)},"open-gate-document":(e,t)=>Sh(e,t.documentId),"open-linked-document":(e,t)=>Sh(e,t.documentId),"scroll-to-ticket-gate":()=>{GI()},"save-comment":(e,t)=>{QI(e,t.issueId)},"show-add-relation-modal":(e,t)=>{Rr(),JI(t.issueId)},"remove-relation":(e,t)=>{sS(t.issueId,t.relationId)},"show-create-sub-issue-modal":(e,t)=>{Rr(),ig(t.issueId,t.projectId)},"handle-add-relation":(e,t)=>{iS(e,t.issueId)},"search-issues-to-relate":(e,t,n)=>{eS(n.value,t.issueId)},"select-issue-for-relation":(e,t)=>{tS(t.issueId,t.identifier,t.title)},"clear-selected-relation":()=>{nS()},"set-description-editor-mode":(e,t)=>{XI(t.mode)},"scroll-to-comments":e=>{var t;e.preventDefault(),(t=document.getElementById("comments-section"))==null||t.scrollIntoView({behavior:"smooth"})},"navigate-prev-issue":()=>Nr(-1),"navigate-next-issue":()=>Nr(1),edit:(e,t)=>ph(t.issueId),delete:(e,t)=>_I(t.issueId)});function oS(e){return e==="gate"?"Sign off":"Approve"}function aS(e){return Object.entries(e||{}).filter(([,t])=>t!=null).map(([t,n])=>`data-${t.replace(/[A-Z]/g,i=>`-${i.toLowerCase()}`)}="${m(String(n))}"`).join(" ")}function Th(e,{approveAction:t,sendBackAction:n=null,data:i={},busy:s=!1,size:o="",sendBackClass:a="ticket-gate-text-btn"}={}){const r=aS(i),l=s?' aria-disabled="true" aria-busy="true"':"",d=[`<button type="button" class="${o==="sm"?"btn btn-primary btn-sm":"btn btn-primary"}" data-action="${m(t)}" ${r}${l}>${oS(e)}</button>`];return n&&d.push(`<button type="button" class="${m(a)}" data-action="${m(n)}" ${r}${l}>Send back…</button>`),d}const rS={gate_pending:"Gate pending",mention:"Mention",assignment:"Assignment",review_requested:"Review requested",agent_status:"Agent",gate_rejected:"Rejected",push_device_added:"New device",children_closed:"Nothing left open",sprint_ritual:"Sprint"};let ts=0,zt=!1,_e=null,Rn=null;const ns=new Set,Po=new Map,Lh=new Set(["review_requested","gate_pending","sprint_ritual"]),su={all:null,approvals:["review_requested","gate_pending","sprint_ritual"],mentions:["mention"],assigned:["assignment"]};let at="all";const St=new Map,un=new Set,is=new Map,Or=new Set,Vt=new Map,wt=new Map;function Ah(e){Vt.get(e)===null&&Vt.set(e,ts)}function ou(e){const t=wt.get(e);t&&t.confirmedAfter===null&&(t.confirmedAfter=ts)}const Hr="inbox-list";let Be={id:Hr};function lS(e,t,{empty:n="",reload:i=null}={}){Be={id:e,empty:n,reload:i},_e=null,Pt(Ch(t||[])),ls()}function Ch(e){return e.filter(t=>!Vt.has(t.id)).map(t=>{const n=wt.get(t.id);return n&&!t.read_at?{...t,read_at:n.readAt}:t}).filter(t=>!(zt&&wt.has(t.id)&&t.id!==_e))}function cS(e){for(const[t,n]of Vt)n!==null&&e>n&&Vt.delete(t);for(const[t,n]of wt)n.confirmedAfter!==null&&e>n.confirmedAfter&&wt.delete(t)}function dS(e,t){t!=null&&t.id&&(e==="archived"?(Vt.has(t.id)||Vt.set(t.id,null),Ah(t.id)):e==="read"&&ou(t.id))}async function ss(){const e=A();if(e){try{const t=await h.getInboxUnreadCount(e.id);Ys(t.unread_count||0)}catch(t){console.error("Failed to refresh inbox unread count:",t)}os()}}function os(){const e=document.getElementById("inbox-unread-badge");if(!e)return;const t=Ca();e.textContent=t>99?"99+":String(t),e.classList.toggle("hidden",t===0);const n=document.getElementById("inbox-header-count");n&&(n.textContent=t>0&&at==="all"?`${t} unread`:"")}async function di({focusFirst:e=!1,background:t=!1}={}){var o;const n=A();if(!n)return;if(Be.id!==Hr){const a=document.getElementById(Be.id);if(a&&!a.closest(".view.hidden")&&C()!=="inbox"){t&&((o=Be.reload)==null||o.call(Be));return}Be={id:Hr}}const i=document.getElementById("inbox-list");if(!i)return;const s=++ts;t||(Rn={focusFirst:e||!!(Rn!=null&&Rn.focusFirst)},_e=null,uS(i));try{const a=await h.getInbox(n.id,{unread:zt,kinds:su[at],limit:100,includeArchived:at==="approvals"});if(s!==ts)return;const r=new Set(Vt.keys());cS(s);const l=Oh(Ch(a||[])),c=Rn;Rn=null,c?(Pt(l),ls(),c.focusFirst&&!Ke()&&fS()):pS(l,r)}catch(a){if(s!==ts)return;Rn?(Rn=null,i.innerHTML=W({icon:K.inbox,heading:"Failed to load inbox",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-inbox"},variant:"error"}),I("load inbox",a)):console.error("Failed to refresh inbox:",a)}ss()}function uS(e){e.innerHTML=Array(3).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge" style="width: 100px"></div>
                </div>
            </div>
        </div>
    `).join("")}function Fr(e){return e&&[...document.querySelectorAll(`#${Be.id} .inbox-row`)].find(t=>t.dataset.entryId===e)||null}function Bh(e){return(e==null?void 0:e.querySelector(".inbox-row-toggle"))||e||null}function Dh(){var n,i;const e=document.activeElement,t=(n=e==null?void 0:e.closest)==null?void 0:n.call(e,`#${Be.id} .inbox-row`);return t?{entryId:t.dataset.entryId,inPanel:!!e.closest(".inbox-row-expanded-panel"),action:((i=e.dataset)==null?void 0:i.action)||null}:null}function Mh(e,t){if(!e)return;const n=Fr(e.entryId);let i=null;n&&e.action&&(i=[...n.querySelectorAll(`[data-action="${e.action}"]`)].find(s=>!!s.closest(".inbox-row-expanded-panel")===e.inPanel)||null),i||(i=Bh(n||t)),i==null||i.focus({preventScroll:!0})}function pS(e,t){const n=document.getElementById(Be.id);if(!n)return;const i=oe(),s=[...n.querySelectorAll(".inbox-row")],o=n.querySelector(".inbox-row.keyboard-selected"),a=(o==null?void 0:o.dataset.entryId)||null,r=o?s.indexOf(o):-1,l=Dh(),c=window.scrollY,d=n.scrollTop;let p=e,f=null;if(_e&&!e.some(w=>w.id===_e)){const w=i.find(y=>y.id===_e);if(w&&zt&&!t.has(_e)){p=[...e];const y=p.findIndex(k=>k.created_at<w.created_at);p.splice(y===-1?p.length:y,0,w),p=Oh(p),Lh.has(w.kind)&&(f=w)}else _e=null}Pt(p),ls(),f&&as(f);let g=-1;a&&(g=p.findIndex(w=>w.id===a),g===-1&&p.length&&(g=Math.min(r,p.length-1))),g>=0?qo(g,{focus:!1}):Aa(-1);const b=g>=0?n.querySelectorAll(".inbox-row")[g]:null;Mh(l,b),n.scrollTop!==d&&(n.scrollTop=d),window.scrollY!==c&&window.scrollTo(0,c)}function mS(e,t){if(!(t!=null&&t.id))return!1;const n=oe().find(i=>i.id===t.id);return e==="read"?!n||!!n.read_at:e==="archived"?!n:!1}function jn(e){const t=oe();for(const n of new Set(e)){const i=Fr(n),s=t.find(l=>l.id===n);if(!i||!s)continue;const o=i.contains(document.activeElement)?Dh():null,a=document.createElement("template");a.innerHTML=Ur(s).trim();const r=a.content.firstElementChild;i.classList.contains("keyboard-selected")&&r.classList.add("keyboard-selected"),i.replaceWith(r),Mh(o,r)}}function qo(e,{focus:t=!0}={}){const n=document.querySelectorAll(`#${Be.id} .inbox-row`);if(n.forEach(s=>s.classList.remove("keyboard-selected")),n.length===0){Aa(-1);return}const i=Math.max(0,Math.min(e,n.length-1));n[i].classList.add("keyboard-selected"),Aa(i),t&&Bh(n[i]).focus({preventScroll:!0})}function fS(){qo(0)}async function ui(e){const t=oe(),n=t.findIndex(a=>a.id===e);if(n===-1)return;const i=t[n],s=!i.read_at,o=!!i.archived_at;if(_e===e&&(_e=null),Po.delete(e),St.delete(e),Or.delete(e),is.delete(e),Vt.set(e,null),Pt(t.filter(a=>a.id!==e)),s&&Ys(Math.max(0,Ca()-1)),ls(),os(),qo(n,{focus:!Ke()}),!o)try{await h.archiveInbox(e),Ah(e)}catch(a){Vt.delete(e),console.error("Failed to archive inbox entry:",a)}}function Rh(e){var s,o;const t=oe(),n=t.findIndex(a=>a.id===e);if(n===-1)return;const i=_e;_e=i===e?null:e,_e===e&&(jh(e),as(t[n])),jn([i,e]),qo(n),_e===e&&((o=(s=Fr(e))==null?void 0:s.scrollIntoView)==null||o.call(s,{block:"nearest"}))}function jh(e){const t=oe(),n=t.find(s=>s.id===e);if(!n||n.read_at)return;const i=new Date().toISOString();n.read_at=i,wt.set(e,{readAt:i,confirmedAfter:null}),Pt([...t]),Ys(Math.max(0,Ca()-1)),os(),h.markInboxRead(e).then(()=>ou(e),s=>{var a;((a=wt.get(e))==null?void 0:a.readAt)===i&&wt.delete(e);const o=oe().find(r=>r.id===e);o&&o.read_at===i&&(o.read_at=null,Pt([...oe()]),jn([e])),ss(),I("mark inbox entry read",s)})}function gS(e){var i;const n=oe().findIndex(s=>s.id===e);if(n!==-1){if(jh(e),zt)_e===e&&(_e=null),Pt(oe().filter(s=>s.id!==e)),ls(),qo(n);else if(jn([e]),!document.activeElement||document.activeElement===document.body){const s=Fr(e);(i=s==null?void 0:s.querySelector(".inbox-row-toggle"))==null||i.focus({preventScroll:!0})}}}function hS(){if(_e===null)return!1;const e=_e;return _e=null,jn([e]),!0}function Ph(e,t){document.querySelectorAll(`#${Be.id} [data-action="reassign-inbox-entry"]`).forEach(n=>{n.dataset.entryId===e&&(t?(n.setAttribute("aria-disabled","true"),n.setAttribute("aria-busy","true")):(n.removeAttribute("aria-disabled"),n.removeAttribute("aria-busy")))})}function bS(e){if(ns.has(e))return;const t=oe().find(d=>d.id===e);if(!t||!t.issue_id||!t.source_user_id)return;const n=t.source_user_name||"sender",i=t.issue_identifier||"this ticket",s=Po.get(e)||"",o=s?`Already posted on ${u(i)}. Submitting reassigns it to ${u(n)} without posting it again, unless you change it.`:`Posted on ${u(i)} before it is reassigned, so ${u(n)} knows why.`;document.getElementById("modal-title").textContent=`Reassign ${i} back to ${n}`,document.getElementById("modal-content").innerHTML=`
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
    `;const a=document.getElementById("inbox-reassign-form"),r=document.getElementById("inbox-reassign-comment"),l=document.getElementById("inbox-reassign-error");r.addEventListener("input",()=>{r.value.trim()&&l.classList.add("hidden")}),r.addEventListener("keydown",d=>{d.key==="Enter"&&(d.metaKey||d.ctrlKey)&&(d.preventDefault(),a.requestSubmit?a.requestSubmit():a.dispatchEvent(new Event("submit",{cancelable:!0})))});let c=!1;a.addEventListener("submit",async d=>{var w;if(d.preventDefault(),c)return;if(!oe().some(y=>y.id===e)){_(`That inbox item is gone, so ${i} was not reassigned.`,"warning"),a.isConnected&&H();return}const p=r.value.trim();if(!p){l.classList.remove("hidden"),r.focus();return}const f=document.getElementById("inbox-reassign-submit");c=!0,f&&(f.disabled=!0);const g=await vS(e,p);c=!1;const b=a.isConnected&&Ke();if(g){if(b&&(H(),!document.activeElement||document.activeElement===document.body)){const y=document.querySelector(`#${Be.id} .inbox-row.keyboard-selected`);(w=y==null?void 0:y.querySelector(".inbox-row-toggle"))==null||w.focus({preventScroll:!0})}}else f&&f.isConnected&&(f.disabled=!1)}),G()}async function vS(e,t){if(ns.has(e))return!1;const n=oe().find(r=>r.id===e);if(!n||!n.issue_id||!n.source_user_id)return!1;const i=typeof t=="string"?t.trim():"";if(!i)return!1;const s=n.source_user_name||"sender",o=n.issue_identifier||"issue";ns.add(e),Ph(e,!0);const a=(r,l)=>(ns.delete(e),Ph(e,!1),I(r,l),!1);if(Po.get(e)!==i){let r;try{r=await h.createComment(n.issue_id,i)}catch(l){return a(`comment on ${o}`,l)}Po.set(e,i),Us(r)}try{await h.updateIssue(n.issue_id,{assignee_id:n.source_user_id})}catch(r){return a(`reassign ${o} back to ${s}`,r)}return ns.delete(e),Po.delete(e),ui(e),!0}function yS(){qh(!zt)}function qh(e){e!==zt&&(zt=e,document.querySelectorAll('[data-action="set-inbox-filter"]').forEach(t=>{const n=t.dataset.filter==="unread"===zt;t.classList.toggle("active",n),t.setAttribute("aria-pressed",n?"true":"false")}),di({focusFirst:!0}))}function wS(e){!(e in su)||e===at||(at=e,Nh(),di({focusFirst:!0}))}function $S(){const e=new URLSearchParams(window.location.search).get("kind");!e||!(e in su)||e===at||(at=e,Nh())}function Nh(){document.querySelectorAll('[data-action="mark-all-inbox-read"]').forEach(e=>{e.disabled=at!=="all",e.title=at==="all"?"":"Only on Everything: it marks every kind read"}),os(),document.querySelectorAll('[data-action="set-inbox-kind"]').forEach(e=>{const t=e.dataset.kind===at;e.classList.toggle("active",t),e.setAttribute("aria-pressed",t?"true":"false")})}async function as(e,{force:t=!1}={}){var o;if(!e||!au(e)||e.state==="resolved")return;const n=St.get(e.id),i={};St.set(e.id,(n==null?void 0:n.state)==="ready"&&!t?{...n,token:i}:{state:"loading",token:i}),t&&jn([e.id]);let s;try{if(e.kind==="sprint_ritual"){const a=await h.getLimboStatus(e.project_id);s={state:"ready",ritual:a!=null&&a.in_limbo&&(a.pending_rituals||[]).find(l=>l.id===e.ritual_id)||null,decided:null,sprintClosed:!(a!=null&&a.in_limbo)}}else{const a=await h.getTicketRitualsStatus(e.issue_id),r=((a==null?void 0:a.pending_rituals)||[]).find(c=>c.id===e.ritual_id)||null,l=r?null:((a==null?void 0:a.completed_rituals)||[]).find(c=>c.id===e.ritual_id)||null;s={state:"ready",ritual:r,decided:l}}}catch(a){console.error("Failed to load ritual for inbox entry:",a),s=(n==null?void 0:n.state)==="ready"&&!t?n:{state:"error"}}((o=St.get(e.id))==null?void 0:o.token)===i&&(St.set(e.id,s),jn([e.id]))}function Oh(e){if(at!=="approvals")return e;const t=e.filter(n=>n.kind==="sprint_ritual");return t.length?[...t,...e.filter(n=>n.kind!=="sprint_ritual")]:e}function kS(e){e&&Y()===e&&bo()}function au(e){return!Lh.has(e.kind)||!e.ritual_id?!1:e.kind==="sprint_ritual"?!!e.project_id:!!e.issue_id}function ru(e,t){return e.kind==="sprint_ritual"?(t==null?void 0:t.approval_mode)==="gate"?"gate":"review":e.kind==="review_requested"?"review":"gate"}function _S(e){return(e.actions||[]).some(t=>t.kind==="approve")}function ES(e){return(e.actions||[]).length>0}function xS(e){var c;const t=d=>({meta:"",body:`<div class="inbox-decision-status">${d}</div>`});if(e.state==="resolved")return t("Already decided. Nothing is waiting on you here.");const n=St.get(e.id);if(!n||n.state==="loading")return{meta:"",body:'<div class="inbox-decision-status" role="status">Loading the attestation…</div>'};if(n.state==="error")return t(`Couldn’t load the attestation.
            <button type="button" class="ticket-gate-text-btn accent" data-action="retry-inbox-decision"
                data-entry-id="${m(e.id)}">Try again</button>`);const i=n.ritual;if(!i){if(n.sprintClosed)return t("The sprint has closed. Nothing is waiting on you here.");if(e.kind==="sprint_ritual")return t("Already done. Nothing is waiting on you here.");if(n.decided){const d=(c=n.decided.attestation)==null?void 0:c.approved_by_name;return t(`Already decided${d?` by ${u(d)}`:""}. Nothing is waiting on you here.`)}return t("This ritual no longer applies to the ticket. Open it to see where it stands.")}const s=ru(e,i)==="review",o=i.last_rejection&&!i.last_rejection.superseded_at?i.last_rejection:null,a=i.prompt?`<details class="inbox-decision-asks" data-entry-id="${m(e.id)}"${Or.has(e.id)?" open":""}><summary>What ${u(i.name)} asks</summary>
               <div class="inbox-decision-asks-text markdown-body">${gt(i.prompt)}</div></details>`:"";let r="";e.kind==="sprint_ritual"&&s&&!i.attestation?r='<div class="inbox-decision-status">Waiting on an attestation.</div>':s&&!Dn(i)?r=o?`<div class="inbox-decision-status">Sent back by ${u(o.rejected_by_name||"someone")}: “${u(o.note||"")}”. Waiting on a new attestation.</div>`:'<div class="inbox-decision-status">Not attested any more. Waiting on a new attestation.</div>':!s&&o&&(r=`<div class="inbox-decision-status">Sent back by ${u(o.rejected_by_name||"someone")}: “${u(o.note||"")}”.</div>`);const l=i.attestation;return s?l?{meta:Hh(l.attested_by_name||"Someone","attested"),body:`<div class="inbox-expanded-body inbox-expanded-markdown">
                ${l.note?`<div class="markdown-body">${gt(l.note)}</div>`:'<div class="text-muted">No note.</div>'}
                ${sh(l)}
            </div>`,after:Rd(i)+a+r}:{meta:"",body:"",after:a+r}:{meta:"Waiting on a sign-off",body:i.prompt?`<div class="inbox-expanded-body inbox-expanded-markdown"><div class="markdown-body">${gt(i.prompt)}</div></div>`:"",after:r}}function Hh(e,t){return`${u(e)} ${u(t)}`}const IS={assignment:"assigned you this",mention:"mentioned you",review_requested:"attested",gate_rejected:"sent it back",agent_status:"changed your agent"};function rs(e){const t=St.get(e.id),n=(t==null?void 0:t.state)==="ready"?t.ritual:null;if(!n||!_S(e))return null;if(e.kind==="sprint_ritual")return n.approval_mode==="gate"?n.attestation?null:n:n.attestation&&!n.attestation.approved_at?n:null;if(e.kind==="review_requested")return Dn(n)?n:null;const i=n.last_rejection&&!n.last_rejection.superseded_at;return!n.attestation&&!i?n:null}function SS(e){if(!au(e))return[];const t=rs(e);if(e.kind==="sprint_ritual"){if(!t)return[];const a=ru(e,t);return Th(a,{approveAction:a==="review"?"approve-inbox-entry":"sign-off-inbox-entry",size:"sm",busy:un.has(e.id),data:{entryId:e.id,ritualId:t.id,projectId:e.project_id,ritualName:t.name,...a==="gate"?{ritualArtifact:t.artifact||""}:{}}})}const n=ES(e)?`<button type="button" class="inbox-action-btn" data-action="comment-inbox-entry"
        data-entry-id="${m(e.id)}">Comment…</button>`:"";if(!t)return n?[n]:[];const i=e.kind==="review_requested",[s,o]=Th(i?"review":"gate",{approveAction:i?"approve-inbox-entry":"sign-off-inbox-entry",sendBackAction:"send-back-inbox-entry",size:"sm",sendBackClass:"inbox-action-btn",busy:un.has(e.id),data:{entryId:e.id,ritualId:t.id,issueId:e.issue_id,ritualName:t.name,...i?{}:{ritualArtifact:t.artifact||""}}});return[s,o,n].filter(Boolean)}const TS=()=>["approve-inbox-entry","sign-off-inbox-entry","send-back-inbox-entry","comment-inbox-entry"].map(e=>`#${Be.id} [data-action="${e}"]`).join(", ");function Fh(e,t){document.querySelectorAll(TS()).forEach(n=>{n.dataset.entryId===e&&(t?(n.setAttribute("aria-disabled","true"),n.setAttribute("aria-busy","true")):(n.removeAttribute("aria-disabled"),n.removeAttribute("aria-busy")))})}async function lu(e,{comment:t=null}={}){if(un.has(e))return!1;const n=oe().find(l=>l.id===e),i=n?rs(n):null;if(!i)return n&&_("This is no longer waiting on a decision from you.","error"),!1;const s=ru(n,i)==="review",o=n.kind==="sprint_ritual";un.add(e),Fh(e,!0);const a=`${s?"approve":"sign off on"} ${i.name}`;try{t&&s&&is.get(e)!==t&&(Us(await h.createComment(n.issue_id,t)),is.set(e,t)),o?s?await h.approveAttestation(i.id,n.project_id):await h.completeGateRitual(i.id,n.project_id,t||null):s?await h.approveTicketRitual(i.id,n.issue_id):await h.completeTicketGateRitual(i.id,n.issue_id,t||null)}catch(l){return un.delete(e),Fh(e,!1),I(a,l),as(n,{force:!0}),!1}un.delete(e),St.delete(e),is.delete(e);const r=n.issue_identifier?` on ${n.issue_identifier}`:"";return o&&kS(n.project_id),_(`${s?"Approved":"Signed off on"} ${i.name}${r}.`,"success"),ui(e),!0}function LS(e){if(un.has(e.entryId))return;const t=oe().find(s=>s.id===e.entryId);if((t==null?void 0:t.kind)==="sprint_ritual"){const s=e.entryId,o=rs(t);gf(e.ritualId,e.projectId,e.ritualName,e.ritualArtifact||"",()=>{St.delete(s),ui(s)},!!(o!=null&&o.note_required),()=>as(t,{force:!0}));return}const n=t?rs(t):null,i=!!(n!=null&&n.note_required);if(e.ritualArtifact||i){const s=e.entryId;bf(e.ritualId,e.issueId,e.ritualName,e.ritualArtifact||"",()=>{St.delete(s),ui(s)},i,()=>{t&&as(t,{force:!0})});return}lu(e.entryId)}function AS(e){const t=e.entryId;un.has(t)||hf(e.ritualId,e.issueId,e.ritualName,()=>{St.delete(t),ui(t)})}function CS(e){const t=oe().find(c=>c.id===e);if(!t||!t.issue_id||un.has(e))return;const n=rs(t),i=!!n&&!(t.kind==="gate_pending"&&n.artifact),s=t.kind==="review_requested"?"Comment and approve":"Comment and sign off",o=t.issue_identifier||"the ticket";document.getElementById("modal-title").textContent=`Comment on ${o}`,document.getElementById("modal-content").innerHTML=`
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
    `;const a=document.getElementById("inbox-comment-form"),r=document.getElementById("inbox-comment-text"),l=document.getElementById("inbox-comment-error");r.addEventListener("input",()=>{r.value.trim()&&l.classList.add("hidden")}),r.addEventListener("keydown",c=>{if(c.key==="Enter"&&(c.metaKey||c.ctrlKey)){c.preventDefault();const d=a.querySelector('button.btn-primary[type="submit"]');a.requestSubmit?a.requestSubmit(d||void 0):d==null||d.click()}}),a.addEventListener("submit",async c=>{var b,w;if(c.preventDefault(),!r.value.trim()){l.classList.remove("hidden"),r.focus();return}const d=[...a.querySelectorAll('button[type="submit"]')];d.forEach(y=>{y.disabled=!0});const p=((b=c.submitter)==null?void 0:b.value)==="decide";if(await BS(e,r.value,{decide:p})){H();return}d.forEach(y=>{document.contains(y)&&(y.disabled=!1)});const g=oe().find(y=>y.id===e);(!g||!rs(g))&&((w=a.querySelector('button[value="decide"]'))==null||w.remove())}),G(),r.focus()}async function BS(e,t,{decide:n=!1}={}){const i=(t||"").trim(),s=oe().find(a=>a.id===e);if(!i||!s||!s.issue_id)return!1;if(n)return lu(e,{comment:i});if(is.get(e)===i)return is.delete(e),_(`Comment posted on ${s.issue_identifier||"the ticket"}.`,"success"),!0;let o;try{o=await h.createComment(s.issue_id,i)}catch(a){return I(`comment on ${s.issue_identifier||"the ticket"}`,a),!1}return Us(o),_(`Comment posted on ${s.issue_identifier||"the ticket"}.`,"success"),!0}const DS='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>',MS='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="12" height="3" rx="1"/><path d="M3 6v6.5a1 1 0 001 1h8a1 1 0 001-1V6M6.5 9h3"/></svg>';function RS(e){const t=[...(e||"").trim()][0];return t?t.toUpperCase():"•"}function Ur(e){const t=!e.read_at,n=e.id===_e,i=rS[e.kind]||e.kind,s=`badge badge-inbox-${e.kind}`,o=e.kind==="sprint_ritual"&&e.project_id?se().find(c=>c.id===e.project_id):null,a=e.issue_identifier||e.document_title||(o==null?void 0:o.name)||"",r=[`data-entry-id="${m(e.id)}"`,e.issue_id?`data-issue-id="${m(e.issue_id)}"`:"",e.document_id?`data-document-id="${m(e.document_id)}"`:""].filter(Boolean).join(" "),l=`inbox-panel-${e.id}`;return`
        <div class="inbox-row${t?" inbox-row-unread":""}${n?" inbox-row-expanded":""}"
             ${r}>
            <div class="inbox-row-main">
                <button type="button" class="inbox-row-toggle" data-action="toggle-inbox-expand"
                        data-entry-id="${m(e.id)}"
                        aria-expanded="${n?"true":"false"}"${n?` aria-controls="${m(l)}"`:""}>
                    ${t?'<span class="inbox-row-unread-dot" title="Unread"></span>':'<span class="inbox-row-dot-spacer" aria-hidden="true"></span>'}
                    <span class="inbox-row-avatar" aria-hidden="true">${u(RS(e.source_user_name))}</span>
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
                ${n?jS(e,a,l):""}
            </div>
            <div class="inbox-row-meta">
                <span class="inbox-row-hover-actions">
                    ${t?`<button type="button" class="inbox-row-action" data-action="mark-inbox-read"
                        data-entry-id="${m(e.id)}" title="Mark read" aria-label="Mark read">${DS}</button>`:""}
                    ${e.archived_at?"":`<button type="button" class="inbox-row-archive inbox-row-action" data-action="archive-inbox-entry"
                        data-entry-id="${m(e.id)}" title="Archive (e)" aria-label="Archive">${MS}</button>`}
                </span>
                <span class="inbox-row-time">${u(o$(e.created_at))}</span>
            </div>
        </div>
    `}function jS(e,t,n){const i=e.kind==="assignment"&&e.source_user_id&&e.issue_id,s=e.issue_id||e.document_id,o=e.source_user_name,a=t?`Open ${u(t)}`:"Open",r=au(e),l=[...r?SS(e):[],i?`<button type="button" class="inbox-action-btn" data-action="reassign-inbox-entry"
                    data-entry-id="${m(e.id)}"${ns.has(e.id)?' aria-disabled="true" aria-busy="true"':""}>Reassign back${o?` to ${u(o)}`:""}</button>`:"",s?`<button type="button" class="inbox-action-btn" data-action="open-inbox-full"
                    data-entry-id="${m(e.id)}"
                    ${e.issue_id?`data-issue-id="${m(e.issue_id)}"`:""}
                    ${e.document_id?`data-document-id="${m(e.document_id)}"`:""}>${a}</button>`:"",e.archived_at?"":`<button type="button" class="inbox-action-btn" data-action="archive-inbox-entry"
                data-entry-id="${m(e.id)}">Archive</button>`].filter(Boolean).join(""),c=r?xS(e):null,d=IS[e.kind],p=o&&e.source_user_id!==e.recipient_user_id,f=c?c.meta:p&&d?Hh(o,d):"",g=c?c.body:e.body?`<div class="inbox-expanded-body">${u(e.body)}</div>`:"";return`
        <div class="inbox-row-expanded-panel" id="${m(n)}" role="region"
             aria-label="${m(e.title)}">
            ${f?`<div class="inbox-expanded-source">${f}</div>`:""}
            ${g||""}
            ${(c==null?void 0:c.after)||""}
            <div class="inbox-action-bar">${l}</div>
        </div>
    `}const Uh={all:{noun:"items",heading:"Inbox zero",description:"Approvals, mentions, assignments, and more will show up here."},approvals:{noun:"approvals",heading:"Nothing to approve",description:"Reviews, gates and sprint rituals waiting on you show up here. Rituals are the checks a project runs when tickets are claimed or closed and when a sprint closes."},mentions:{noun:"mentions",heading:"No mentions",description:"Comments that @mention you will show up here."},assigned:{noun:"assignments",heading:"Nothing newly assigned",description:"Tickets someone assigns to you will show up here."}};function ls(){const e=document.getElementById(Be.id);if(!e)return;const t=oe();if(Be.id!==Hr){e.innerHTML=t.length?t.map(Ur).join(""):Be.empty||"";return}if(t.length===0){const n=Uh[at]||Uh.all;e.innerHTML=W({icon:K.inbox,heading:zt?`No unread ${n.noun}`:n.heading,description:zt?"Nothing unread right now.":n.description});return}e.innerHTML=qS(t)}function PS(e,t=new Date){const n=new Date(e);if(Number.isNaN(n.getTime()))return"Older";const i=o=>new Date(o.getFullYear(),o.getMonth(),o.getDate()).getTime(),s=Math.round((i(t)-i(n))/864e5);return s<=0?"Today":s===1?"Yesterday":s<7?"Last 7 days":"Older"}function qS(e){let t="";if(at==="approvals"){const i=[];for(;e.length&&e[0].kind==="sprint_ritual";)i.push(e[0]),e=e.slice(1);i.length&&(t=`
        <section class="inbox-group inbox-sprint-close" aria-labelledby="inbox-group-sprint">
            <h3 class="inbox-group-header" id="inbox-group-sprint">Sprint close <span class="section-count">${i.length}</span></h3>
            <p class="inbox-group-note text-muted">The sprint closes when these are done.</p>
            ${i.map(s=>Ur(s)).join("")}
        </section>`)}const n=[];for(const i of e){const s=PS(i.created_at),o=n[n.length-1];o&&o.label===s?o.entries.push(i):n.push({label:s,entries:[i]})}return t+n.map((i,s)=>`
        <section class="inbox-group" aria-labelledby="inbox-group-${s}">
            <h3 class="inbox-group-header" id="inbox-group-${s}">${u(i.label)}</h3>
            ${i.entries.map(o=>Ur(o)).join("")}
        </section>
    `).join("")}async function NS(e){var s;const t=oe().find(o=>o.id===e);if(!t||t.read_at)return;const n=new Date().toISOString();wt.set(e,{readAt:n,confirmedAfter:null});try{await h.markInboxRead(e)}catch(o){((s=wt.get(e))==null?void 0:s.readAt)===n&&wt.delete(e);const a=oe().find(r=>r.id===e);a&&a.read_at===n&&(a.read_at=null,Pt([...oe()]),jn([e])),console.error("Failed to mark inbox entry read:",o);return}ou(e);const i=oe().find(o=>o.id===e);i&&!i.read_at?(i.read_at=n,Pt([...oe()]),Ys(Math.max(0,Ca()-1)),os(),jn([e])):ss()}async function OS(){const e=A();if(!(!e||at!=="all"))try{await h.markAllInboxRead(e.id);const t=new Date().toISOString();for(const n of oe())n.read_at||wt.set(n.id,{readAt:t,confirmedAfter:ts});Pt(oe().map(n=>({...n,read_at:n.read_at||t}))),Ys(0),os(),ls(),C()==="inbox"&&di({background:!0})}catch(t){I("mark all inbox entries read",t)}}function HS(e){e.entryId&&NS(e.entryId),e.issueId?ge(e.issueId):e.documentId&&Ie(e.documentId)}function FS(e){var n,i;const t=(n=e==null?void 0:e.dataset)==null?void 0:n.entryId;t&&((i=oe().find(s=>s.id===t))!=null&&i.archived_at||ui(t))}function US(e){var t;(t=e==null?void 0:e.dataset)!=null&&t.entryId&&Rh(e.dataset.entryId)}const GS='a[href], button, input, textarea, select, label, summary, [contenteditable]:not([contenteditable="false"])';function zS(e,t){if(!e||e===t||!e.closest)return!1;const n=e.closest(GS);return n&&n!==t&&(t!=null&&t.contains(n))?!0:!!e.closest(".inbox-row-expanded-panel")}function VS(e){var n;const t=typeof window<"u"?(n=window.getSelection)==null?void 0:n.call(window):null;return!t||t.isCollapsed||t.toString()===""||!e?!1:e.contains(t.anchorNode)||e.contains(t.focusNode)}typeof document<"u"&&document.addEventListener("toggle",e=>{var n;const t=e.target;!((n=t==null?void 0:t.classList)!=null&&n.contains("inbox-decision-asks"))||!t.dataset.entryId||(t.open?Or.add(t.dataset.entryId):Or.delete(t.dataset.entryId))},!0),ae({"toggle-inbox-expand":(e,t,n)=>{var i;e.type==="keydown"&&e.defaultPrevented||e.type==="click"&&VS((i=n==null?void 0:n.closest)==null?void 0:i.call(n,".inbox-row"))||zS(e.target,n)||(e.preventDefault(),t.entryId&&Rh(t.entryId))},"open-inbox-full":(e,t)=>{e.preventDefault(),HS(t)},"reassign-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&bS(t.entryId)},"close-inbox-reassign":e=>{e.preventDefault(),H()},"archive-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&ui(t.entryId)},"toggle-inbox-unread-filter":()=>yS(),"set-inbox-filter":(e,t)=>qh(t.filter==="unread"),"mark-inbox-read":(e,t)=>{e.preventDefault(),t.entryId&&gS(t.entryId)},"mark-all-inbox-read":()=>OS(),"set-inbox-kind":(e,t)=>wS(t.kind),"approve-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&lu(t.entryId)},"sign-off-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&LS(t)},"send-back-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&AS(t)},"close-inbox-comment":e=>{e.preventDefault(),H()},"comment-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&CS(t.entryId)},"retry-inbox-decision":(e,t)=>{e.preventDefault();const n=oe().find(i=>i.id===t.entryId);n&&as(n,{force:!0})},"retry-load-inbox":()=>di({focusFirst:!0})});let No=[],cs=[],pi=[];function cu(){return No}function Gh(e){No=Array.isArray(e)?e:[],zh()}function Tt(){return cs}async function Gr(e=null){try{No=await(e||h.getMyTeams()),zh()}catch(t){I("load teams",t)}}function zh(){const e=document.getElementById("team-list");No.length===0?e.innerHTML='<div class="dropdown-item" style="color: var(--text-secondary)">No teams yet</div>':e.innerHTML=No.map(t=>`
            <button class="dropdown-item" data-action="select-team" data-team-json="${m(JSON.stringify(t))}">${u(t.name)}</button>
        `).join("")}async function zr(e,t=!1,{seed:n=null}={}){mi=null,Ii(e),Yh(),document.getElementById("current-team-name").textContent=e.name;const i=document.getElementById("mobile-team-name");i&&(i.textContent=e.name);const s=document.getElementById("team-description-text");if(s&&(s.textContent=e.description||""),document.getElementById("team-dropdown").classList.add("hidden"),mf(e.id),n&&WS(n)){let o=!1;try{YS(n),mi=e.id,t?xc():O(C()||"my-issues"),o=!0}catch(a){console.error("Failed to paint from the boot cache:",a),mi=null}if(o){Vh(e).catch(a=>console.error("Failed to refresh team data:",a));return}}await Vh(e),t?xc():O(C()||"my-issues")}let mi=null;function KS(){var e;return mi&&mi===((e=A())==null?void 0:e.id)?mi:null}async function Vh(e){var t;await Promise.all([ht(),m0(),ZS(),Y$(),ss()]),((t=A())==null?void 0:t.id)===e.id&&(mi=e.id)}function WS(e){const t=new URLSearchParams(window.location.search).get("project"),n=t==null?void 0:t.toUpperCase();return!t||Array.isArray(e.projects)&&e.projects.some(i=>i.id===t||typeof i.key=="string"&&i.key.toUpperCase()===n)}function YS(e){m$(Array.isArray(e.projects)?e.projects:[]),Dm(),Bm(),Ks(Array.isArray(e.labels)?e.labels:[]),cs=Array.isArray(e.members)?e.members:[],K$(e.agents),io(Tt,bt),Ci(),mk(e.issues)}function Kh(){document.getElementById("team-dropdown").classList.toggle("hidden")}function QS(){document.getElementById("user-dropdown").classList.toggle("hidden")}async function ZS(){var t,n;const e=(t=A())==null?void 0:t.id;if(e)try{const i=await h.getTeamMembers(e);if(((n=A())==null?void 0:n.id)!==e)return;cs=i,io(Tt,bt),Ci()}catch(i){console.error("Failed to load team members:",i),I("load team members",i)}}function XS(){return Array(3).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
            </div>
        </div>
    `).join("")}let du=0;async function Wh(){var n,i;const e=(n=A())==null?void 0:n.id;if(!e)return;const t=++du;try{const s=await h.getTeamMembers(e);if(t!==du||((i=A())==null?void 0:i.id)!==e)return;cs=s,io(Tt,bt),Ci()}catch(s){if(t!==du)return;cs=[],I("load team members",s)}JS()}function ds(){var n;const e=(n=le())==null?void 0:n.id,t=cs.find(i=>i.user_id===e);return(t==null?void 0:t.role)==="admin"||(t==null?void 0:t.role)==="owner"}function JS(){var t;const e=ds();for(const n of["invite-member-btn","edit-team-btn"])(t=document.getElementById(n))==null||t.classList.toggle("hidden",!e)}let Vr=0;async function Kr(){var i;if(!A())return;const e=++Vr,t=A().id,n=document.getElementById("team-invitations-list");n&&(n.innerHTML=XS());try{const s=await h.getTeamInvitations(t);if(e!==Vr||((i=A())==null?void 0:i.id)!==t)return;pi=s,uu()}catch(s){if(e!==Vr)return;if((s==null?void 0:s.status)===403){pi=[],uu();return}console.error("Failed to load team invitations:",s),Qh(!0),document.getElementById("team-invitations-list").innerHTML=`
      <div class="empty-state empty-state-error" style="padding: 1rem">
        <h3>Couldn't load invitations</h3>
        <button class="btn btn-secondary btn-small" data-action="retry-load-team-invitations">Retry</button>
      </div>
    `}}function Yh(){Vr++,pi=[],uu()}function Qh(e){var t;(t=document.getElementById("people-invitations"))==null||t.classList.toggle("hidden",!e)}function uu(){const e=document.getElementById("team-invitations-list");if(!e)return;const t=document.getElementById("people-invitations-count");if(t&&(t.textContent=String(pi.length)),Qh(pi.length>0),pi.length===0){e.innerHTML="";return}const n=ds();e.innerHTML=pi.map(i=>`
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
    `).join("")}function Zh(){document.getElementById("modal-title").textContent="Invite Team Member",document.getElementById("modal-content").innerHTML=`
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
    `,G()}async function e0(e){e.preventDefault();const t=document.getElementById("invite-email").value,n=document.getElementById("invite-role").value;try{const i=await h.createInvitation(A().id,t,n);if(await Kr(),i&&i.accept_url)return i0(t,n0(i.accept_url),i.email_queued===!0),!1;H(),_("Invitation created. An email was queued; delivery isn't confirmed.","info")}catch(i){t0(i)?_(`${i.message} Its Cancel button is under Pending Invitations.`,"error"):I("send invitation",i)}return!1}function t0(e){if((e==null?void 0:e.status)!==409)return!1;const t=e.detail;return t&&typeof t=="object"?t.error_code==="invitation_pending":typeof t=="string"&&t.includes("pending invitation")}function Xh(e){let t=String(e??"").trim();if(!t||/[/?#@\\\s%]/.test(t))return!1;t.includes(":")&&!t.startsWith("[")&&(t=`[${t}]`);let n;try{n=new URL(`http://${t}/`).hostname}catch{return!1}return n=n.replace(/\.$/,""),n==="localhost"||n.endsWith(".localhost")||/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(n)||n==="0.0.0.0"?!0:/^\[::(1|ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}|ffff:0:0)?\]$/.test(n)}function n0(e,t=window.location.origin){let n,i;try{n=new URL(e),i=new URL(t)}catch{return e}return!Xh(n.hostname)||Xh(i.hostname)?e:i.origin+n.pathname}function i0(e,t,n=!1){var o;const i=u(e),s=n?`An email was queued to ${i}; delivery isn't confirmed, so you can also pass on this link. You won't be able to see it again.`:`This server does not send email: send this link to ${i} yourself. You won't be able to see it again.`;document.getElementById("modal-title").textContent="Invitation Created",document.getElementById("modal-content").innerHTML=`
        <div class="api-key-created">
            <p class="warning-text">${s}</p>
            <div class="api-key-display">
                <code id="invite-link">${u(t)}</code>
                <button type="button" class="btn btn-secondary" data-action="copy-invite-link">Copy link</button>
            </div>
            <button type="button" class="btn btn-secondary" data-action="dismiss-invite-link">Done</button>
        </div>
    `,Ke()||G(),(o=document.querySelector('[data-action="copy-invite-link"]'))==null||o.focus(),Jh()}function Jh(e="invite-link"){const t=document.getElementById("modal-overlay");if(!t||typeof MutationObserver>"u")return;const n=new MutationObserver(()=>{if(!t.classList.contains("hidden"))return;n.disconnect(),document.getElementById(e)&&(document.getElementById("modal-content").innerHTML="")});n.observe(t,{attributes:!0,attributeFilter:["class"]})}async function s0(){const e=document.getElementById("invite-link");if(e)try{await navigator.clipboard.writeText(e.textContent),_("Invitation link copied","success")}catch{const t=document.createRange();t.selectNodeContents(e);const n=window.getSelection();n.removeAllRanges(),n.addRange(t),_("Could not copy: the link is selected, copy it by hand","error")}}async function o0(e){let t;try{t=await h.issueInvitationVerificationCode(A().id,e)}catch(n){I("get a verification code",n);return}r0(t)}function a0(e,t){const n=new Date(e).getTime(),i=new Date(t).getTime();if(Number.isNaN(n)||Number.isNaN(i))return"invitation time unknown";const s=Math.abs(n-i)/1e3;let o;return s<3600?o=`${Math.max(1,Math.round(s/60))} min`:s<2*86400?o=`${Math.round(s/3600)} h`:o=`${Math.round(s/86400)} days`,`${o} ${n>=i?"after":"before"} the invitation was created`}function r0(e){const t=(e==null?void 0:e.account)||{},n=t.created_at?new Date(t.created_at).toLocaleString():"",i=a0(t.created_at,e==null?void 0:e.invitation_created_at),s=e!=null&&e.expires_at?new Date(e.expires_at).toLocaleTimeString():"";document.getElementById("modal-title").textContent="Invitation Code",document.getElementById("modal-content").innerHTML=`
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
    `,Ke()||G(),Jh("invitation-code")}async function l0(e){if(confirm("Are you sure you want to remove this member?"))try{await h.removeMember(A().id,e),await Wh(),_("Member removed!","success"),window.dispatchEvent(new CustomEvent("chaotic:member-removed",{detail:{userId:e}}))}catch(t){I("remove member",t)}}async function c0(e){try{await h.deleteInvitation(A().id,e),await Kr(),_("Invitation canceled!","success")}catch(t){I("cancel invitation",t)}}function eb(){Kh(),document.getElementById("modal-title").textContent="Create Team",document.getElementById("modal-content").innerHTML=`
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
    `,G()}function d0(){A()&&(document.getElementById("modal-title").textContent="Edit Team",document.getElementById("modal-content").innerHTML=`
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
    `,G())}async function u0(e){e.preventDefault();const t={name:document.getElementById("team-name").value,key:document.getElementById("team-key").value.toUpperCase(),description:document.getElementById("team-description").value};try{const n=await h.createTeam(t);await Gr(),await zr(n),H(),_("Team created!","success")}catch(n){I("create team",n)}return!1}async function p0(e){if(e.preventDefault(),!A())return!1;const t={name:document.getElementById("team-name").value,description:document.getElementById("team-description").value};try{const n=await h.updateTeam(A().id,t);Ii(n),document.getElementById("current-team-name").textContent=n.name;const i=document.getElementById("team-description-text");i&&(i.textContent=n.description||""),await Gr(),H(),_("Team updated!","success")}catch(n){I("update team",n)}return!1}async function m0(){var t,n;const e=(t=A())==null?void 0:t.id;if(e)try{const i=await h.getLabels(e);if(((n=A())==null?void 0:n.id)!==e)return;Ks(i)}catch(i){console.error("Failed to load labels:",i),I("load labels",i)}}document.addEventListener("click",e=>{if(!e.target.closest(".team-selector")&&!e.target.closest("#team-dropdown")){const t=document.getElementById("team-dropdown");t&&t.classList.add("hidden")}if(!e.target.closest(".user-menu")&&!e.target.closest("#user-dropdown")){const t=document.getElementById("user-dropdown");t&&t.classList.add("hidden")}}),ae({"select-team":(e,t)=>{zr(JSON.parse(t.teamJson))},"remove-member":(e,t)=>{e!=null&&e.type&&e.type!=="click"||l0(t.userId)},"delete-invitation":(e,t)=>{e!=null&&e.type&&e.type!=="click"||c0(t.invitationId)},"issue-invitation-code":(e,t)=>{e!=null&&e.type&&e.type!=="click"||o0(t.invitationId)},"retry-load-team-invitations":()=>{Kr()},"invite-member":e=>{e0(e)},"copy-invite-link":()=>{s0()},"dismiss-invite-link":()=>{H()},"create-team":e=>{u0(e)},"update-team":e=>{p0(e)}});let Kt=null,pn=0,us=null,ps=null,Oo=null,pu=!1;function f0(){return cw()}function tb(){dw()}function nb(e){const t=e.trim().toUpperCase().split(/\s+/).filter(Boolean);return t.length===0?"":t.length===1?t[0].substring(0,4):t.slice(0,4).map(n=>n[0]).join("")}function g0(){Kt||(Kt=document.createElement("div"),Kt.id="onboarding-overlay",Kt.className="onboarding-overlay",document.getElementById("app").appendChild(Kt))}function Ho(){if(!Kt)return;const e=pu?sb():ib(),t=e[pn],n=e.map((i,s)=>`<span class="onboarding-dot${s===pn?" active":""}${s<pn?" completed":""}"></span>`).join("");Kt.innerHTML=`
        <div class="onboarding-container">
            <div class="onboarding-progress">${n}</div>
            <div class="onboarding-step">
                ${t.html}
            </div>
        </div>
    `,t.onMount&&t.onMount()}function ib(){return[{html:`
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
            `,onMount(){const e=document.getElementById("onboarding-team-name"),t=document.getElementById("onboarding-team-key");e.addEventListener("input",()=>{t.dataset.manual||(t.value=nb(e.value))}),t.addEventListener("input",()=>{t.dataset.manual="true"}),e.focus()}},{html:`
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
            `,onMount(){const e=document.getElementById("onboarding-project-name"),t=document.getElementById("onboarding-project-key");e.addEventListener("input",()=>{t.dataset.manual||(t.value=nb(e.value))}),t.addEventListener("input",()=>{t.dataset.manual="true"}),e.focus()}},{html:`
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
            `,onMount(){const e=document.getElementById("onboarding-done-team"),t=document.getElementById("onboarding-done-project"),n=document.getElementById("onboarding-done-issue");e&&us&&(e.textContent=`${us.name} (${us.key})`),t&&ps&&(t.textContent=`${ps.name} (${ps.key})`),n&&Oo&&(n.textContent=`${Oo.identifier} - ${Oo.title}`)}}]}function sb(){const e='<div class="onboarding-skip"><a href="#" data-action="onboarding-finish">Close tour</a></div>';return[{html:`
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
            `}]}function mu(e,t){const n=document.getElementById(e);n&&(n.textContent=t,n.classList.remove("hidden"))}function fu(e){const t=document.getElementById(e);t&&(t.textContent="",t.classList.add("hidden"))}function ms(e,t){const n=document.getElementById(e);n&&(n.disabled=t,t?(n.dataset.originalText=n.textContent,n.textContent="Creating..."):n.dataset.originalText&&(n.textContent=n.dataset.originalText))}function h0(){const e=pu?sb():ib();pn<e.length-1&&(pn++,Ho())}function b0(){tb(),ab(),fi()}function v0(){tb(),ab(),fi()}async function y0(e){e.preventDefault(),fu("onboarding-team-error"),ms("onboarding-team-submit",!0);const t=document.getElementById("onboarding-team-name").value.trim(),n=document.getElementById("onboarding-team-key").value.toUpperCase().trim();try{us=await h.createTeam({name:t,key:n}),pn++,Ho()}catch(i){mu("onboarding-team-error",i.message||"Failed to create team"),ms("onboarding-team-submit",!1)}}async function w0(e){e.preventDefault(),fu("onboarding-project-error"),ms("onboarding-project-submit",!0);const t=document.getElementById("onboarding-project-name").value.trim(),n=document.getElementById("onboarding-project-key").value.toUpperCase().trim();try{ps=await h.createProject(us.id,{name:t,key:n}),pn++,Ho()}catch(i){mu("onboarding-project-error",i.message||"Failed to create project"),ms("onboarding-project-submit",!1)}}async function $0(e){e.preventDefault(),fu("onboarding-issue-error"),ms("onboarding-issue-submit",!0);const t=document.getElementById("onboarding-issue-title").value.trim();try{Oo=await h.createIssue(ps.id,{title:t}),pn++,Ho()}catch(n){mu("onboarding-issue-error",n.message||"Failed to create issue"),ms("onboarding-issue-submit",!1)}}function ob(e=!1){pu=e,pn=0,us=null,ps=null,Oo=null,g0(),Ho()}function ab(){Kt&&(Kt.remove(),Kt=null)}function rb(){uw(),ob(!0)}ae({"onboarding-next":e=>{e.preventDefault(),h0()},"onboarding-skip":e=>{e.preventDefault(),b0()},"onboarding-finish":e=>{e.preventDefault(),v0()},"onboarding-create-team":e=>{y0(e)},"onboarding-create-project":e=>{w0(e)},"onboarding-create-issue":e=>{$0(e)}});const lb="/oauth/consent/";function k0(e){if(!e||!e.startsWith(lb))return null;const t=e.slice(lb.length);return/^[A-Za-z0-9_-]{16,64}$/.test(t)?t:null}function _0(e){let t;try{t=new URL(e).protocol}catch{return!1}return e.startsWith(t)?t==="https:"||t==="http:"?!0:/^[a-z][a-z0-9+-]*(\.[a-z0-9+-]+)+:$/.test(t):!1}function E0(){let e=document.getElementById("oauth-consent-screen");return e||(e=document.createElement("div"),e.id="oauth-consent-screen",e.className="screen",(document.getElementById("app")||document.body).appendChild(e)),e}function x0(e){document.querySelectorAll(".screen").forEach(t=>t.classList.add("hidden")),e.classList.remove("hidden")}const cb={builtin:"Built-in sign-in",recognized:"Recognized app",cimd:"Identified by its website",unverified:"Unverified app (registered itself)"};function Wr(e){const t=cb[e.trust]||cb.unverified,n=e.host?` · ${u(e.host)}`:"";return`<span class="oauth-badge oauth-badge-${m(e.trust)}">${u(t)}${n}</span>`}function I0(e,t){return e.teams.map(n=>`<option value="${m(n.id)}"${n.id===t?" selected":""}>${u(n.name)}</option>`).join("")}function S0(e,t){const n=e&&t?e.agents.find(o=>o.id===t):null;if(!n)return"";const i=n.owned_by_viewer?"Your agent":`${u(n.owner_name||"Another member")}'s agent`,s=n.active_api_keys?` It also has ${n.active_api_keys} active API key${n.active_api_keys===1?"":"s"}:
             disconnecting this app won't revoke them, and revoking them won't disconnect the app.`:"";return`${i}.${s}`}function db(e,t){const n=['<option value="">Create a new agent</option>'];for(const i of e?e.agents:[]){const s=i.id===t?" selected":"",o=i.owned_by_viewer||!i.owner_name?"":` (${i.owner_name}'s)`;n.push(`<option value="${m(i.id)}"${s}>${u(i.name+o)}</option>`)}return n.join("")}function ub(e){return!e||e.projects.length===0?'<p class="oauth-muted">This team has no projects yet.</p>':e.projects.map(t=>`
        <label class="oauth-check">
            <input type="checkbox" name="oauth-project" value="${m(t.id)}">
            <span>${u(t.name)} <span class="oauth-muted">${u(t.key)}</span></span>
        </label>`).join("")}function T0(e){return e.policies.map(t=>{const n=t.available&&t.requested,i=t.available?t.requested?"":" (not requested by the app)":" (coming soon)";return`
        <label class="oauth-check${n?"":" oauth-disabled"}">
            <input type="radio" name="oauth-policy" value="${m(t.name)}"
                ${n?"":"disabled"} ${t.name==="write"&&n?"checked":""}>
            <span>${u(t.name)}${u(i)}</span>
        </label>`}).join("")}function L0(e,t){const n=u(t.client.name),i=t.offline_access?`<p class="oauth-note">You stay signed in on this device while you use the app at least once every
             ${t.refresh_idle_days} days, for at most ${t.refresh_absolute_days} days. You can sign
             the device out at any time from Connected apps.</p>`:"";e.innerHTML=`
        <div class="oauth-consent oauth-app-sign-in">
            <h1>Sign in to <span class="oauth-app">${n}</span> as you?</h1>
            <p>${Wr(t.client)}</p>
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
        </div>`}function A0(e,t){if(t.acts_as==="person"){L0(e,t);return}const n=t.suggested_team_id||t.teams[0]&&t.teams[0].id||"",i=t.teams.find(l=>l.id===n),s=u(t.client.name),o=t.offline_access?`<p class="oauth-note">The app asked to stay connected while you're away. It stays connected while it
             is used at least once every ${t.refresh_idle_days} days, for at most
             ${t.refresh_absolute_days} days. You can disconnect it at any time.</p>`:"",a=t.loopback_redirect?`<p class="oauth-warning">The approval goes to a program on <strong>this computer</strong>
             (${u(t.redirect_host)}). Approve only if you just started connecting an app here.</p>`:"",r=t.teams.length===0;e.innerHTML=`
        <div class="oauth-consent">
            <h1>Connect <span class="oauth-app">${s}</span> to Chaotic?</h1>
            <p>${Wr(t.client)}</p>
            <p class="oauth-redirect">Approving sends access to
                <strong class="oauth-redirect-host">${u(t.redirect_host)}</strong></p>
            ${a}
            <form id="oauth-consent-form">
                <fieldset>
                    <legend>Team</legend>
                    <select id="oauth-team" ${r?"disabled":""}>${I0(t,n)}</select>
                    ${r?'<p class="oauth-warning">You need to belong to a team first.</p>':""}
                </fieldset>
                <fieldset>
                    <legend>Acts as</legend>
                    <select id="oauth-agent">${db(i,t.suggested_agent_id)}</select>
                    <input id="oauth-agent-name" type="text" maxlength="255"
                        value="${m(t.default_agent_name)}" aria-label="New agent name">
                    <p id="oauth-agent-info" class="oauth-note hidden"></p>
                    <p class="oauth-muted">The app works as this agent, not as you. A new agent is yours
                        and can be disconnected on its own.</p>
                </fieldset>
                <fieldset>
                    <legend>Projects</legend>
                    <p class="oauth-muted">Leave all unchecked to allow every project in the team.</p>
                    <div id="oauth-projects">${ub(i)}</div>
                </fieldset>
                <fieldset>
                    <legend>Access</legend>
                    ${T0(t)}
                </fieldset>
                ${o}
                <p id="oauth-error" class="oauth-warning hidden" role="alert"></p>
                <div class="oauth-actions">
                    <button type="button" id="oauth-deny" class="btn btn-secondary">Deny</button>
                    <button type="submit" id="oauth-approve" class="btn btn-primary" ${r?"disabled":""}>
                        Approve</button>
                </div>
            </form>
        </div>`,gu(e,t)}function gu(e,t){var o;const n=e.querySelector("#oauth-agent"),i=e.querySelector("#oauth-agent-name");n&&i&&i.classList.toggle("hidden",n.value!=="");const s=e.querySelector("#oauth-agent-info");if(s&&n&&t){const a=(o=e.querySelector("#oauth-team"))==null?void 0:o.value,r=S0(t.teams.find(l=>l.id===a),n.value);s.innerHTML=r,s.classList.toggle("hidden",r==="")}}function C0(e){if(e.querySelector(".oauth-app-sign-in-form"))return{policy:"write"};const n=e.querySelector("#oauth-agent").value||null,i=[...e.querySelectorAll('input[name="oauth-project"]:checked')].map(a=>a.value),s=e.querySelector('input[name="oauth-policy"]:checked'),o={team_id:e.querySelector("#oauth-team").value,agent_id:n,project_ids:i.length?i:null,policy:s?s.value:"write"};if(!n){const a=e.querySelector("#oauth-agent-name").value.trim();a&&(o.agent_name=a)}return o}function B0(e,t){const n=e.querySelector("#oauth-error");n&&(n.textContent=t,n.classList.remove("hidden"))}function Fo(e,t){e.innerHTML=`
        <div class="oauth-consent">
            <h1>This connection request can't be used</h1>
            <p>${u(t)}</p>
            <p>Start connecting the app again from the app itself.</p>
        </div>`}function D0(e,t){e.innerHTML=`
        <div class="oauth-consent">
            <h1>Sign in again to continue</h1>
            <p>To approve an app, sign in to Chaotic in this browser. A login made by the command-line tool
                can't approve apps.</p>
            <div class="oauth-actions">
                <button type="button" id="oauth-sign-in-again" class="btn btn-primary">Sign in again</button>
            </div>
        </div>`,e.querySelector("#oauth-sign-in-again").addEventListener("click",()=>{h.logout(),t()})}function M0(e,t,n,i){var r,l,c;const s=e.querySelector("#oauth-team");s==null||s.addEventListener("change",()=>{const d=n.teams.find(p=>p.id===s.value);e.querySelector("#oauth-agent").innerHTML=db(d,null),e.querySelector("#oauth-projects").innerHTML=ub(d),gu(e,n)}),(r=e.querySelector("#oauth-agent"))==null||r.addEventListener("change",()=>gu(e,n));let o=!1;const a=async d=>{if(!o){o=!0;try{const p=d?await h.approveOAuthRequest(t,C0(e)):await h.denyOAuthRequest(t);if(!_0(p.redirect)){Fo(e,"The app's return address isn't one a browser should be sent to.");return}i(p.redirect)}catch(p){if(o=!1,p&&p.status===404){Fo(e,"It has expired, was already answered, or belongs to someone else.");return}B0(e,p&&p.message||"Something went wrong")}}};(l=e.querySelector("#oauth-consent-form"))==null||l.addEventListener("submit",d=>{d.preventDefault(),a(!0)}),(c=e.querySelector("#oauth-deny"))==null||c.addEventListener("click",()=>a(!1))}async function R0(e,t=i=>window.location.assign(i),n=()=>window.location.reload()){const i=E0();x0(i),i.innerHTML='<div class="oauth-consent"><p>Loading…</p></div>';let s;try{s=await h.getOAuthRequest(e)}catch(o){o&&o.status===404?Fo(i,"It has expired, was already answered, or belongs to someone else."):o&&o.status===403&&o.detail&&o.detail.error_code==="web_login_required"?D0(i,n):o&&o.status===403?Fo(i,"Only a person signed in to Chaotic can approve an app."):Fo(i,o&&o.message||"Something went wrong");return}A0(i,s),M0(i,e,s,t)}const hu="/invite/",Uo="/invite",bu="chaotic.inviteToken",pb="invite-auth-notice";let vu=null;const j0="This invitation is no longer valid.",P0={owner:"an owner",admin:"an admin",member:"a member"};function q0(e){if(!e||!e.startsWith(hu))return null;const t=e.slice(hu.length).replace(/\/$/,"");return/^[A-Za-z0-9_-]{16,128}$/.test(t)?t:null}function mb(){const{pathname:e}=window.location,t=q0(e);if(t){vu=t;try{sessionStorage.setItem(bu,t)}catch{}return history.replaceState(null,"",Uo),t}if(!fb(e))return null;let n=null;try{n=sessionStorage.getItem(bu)}catch{}const i=n||vu;return i&&/^[A-Za-z0-9_-]{16,128}$/.test(i)?i:null}function fb(e){return e===Uo||e===`${Uo}/`}function gb(e){return fb(e)||!!(e&&e.startsWith(hu))}function yu(){vu=null;try{sessionStorage.removeItem(bu)}catch{}}function N0(e){const t=e||"",n=t.indexOf("@"),i=n===-1?"":t.slice(0,n),s=n===-1?"":t.slice(n+1);return!i||!s?"***":i.length===1?`***@${s}`:`${i[0]}***@${s}`}function O0(){let e=document.getElementById("invite-screen");return e||(e=document.createElement("div"),e.id="invite-screen",e.className="screen",(document.getElementById("app")||document.body).appendChild(e)),e}function wu(e){document.querySelectorAll(".screen").forEach(t=>t.classList.add("hidden")),e.classList.remove("hidden")}function hb(){const e=O0();return Yr(),wu(e),e}function H0(){var e;(e=document.getElementById("invite-screen"))==null||e.classList.add("hidden"),Yr()}function Yr(){var e;(e=document.getElementById(pb))==null||e.remove()}function $u(e){const t=e.invited_by_name?`<strong>${u(e.invited_by_name)}</strong> invited you to join`:"You have been invited to join",n=P0[e.role]||`a ${u(e.role)}`;return`
        <p class="invite-lead">${t}</p>
        <h1 class="invite-team">${u(e.team_name)}</h1>
        <p>on Chaotic, as ${n}.</p>
        <p class="invite-muted">Sent to <strong>${u(e.email_hint)}</strong>${F0(e)}</p>`}function F0(e){const t=new Date(e.expires_at);if(Number.isNaN(t.getTime()))return"";const n=t.toLocaleDateString(void 0,{year:"numeric",month:"long",day:"numeric"});return` · expires ${u(n)}`}const U0="Ask whoever invited you to send a new invitation.",G0="Reload the page to try again.";function ku(e,t=j0,n=U0){e.innerHTML=`
        <div class="invite-page">
            <h1>${u(t)}</h1>
            <p class="invite-muted">${u(n)}</p>
            <div class="invite-actions">
                <a class="btn btn-secondary" href="/">Go to Chaotic</a>
            </div>
        </div>`}function z0(e){e.innerHTML=`
        <div class="invite-page">
            <h1>Open your invitation link again</h1>
            <p>This page doesn't have an invitation to show. Open the link in your
                invitation email again, all of it if it was split across lines.</p>
            <p class="invite-muted">If this happens each time you reload, your browser may be blocking
                site storage for Chaotic; open the link and accept without reloading.</p>
            <div class="invite-actions">
                <a class="btn btn-secondary" href="/">Go to Chaotic</a>
            </div>
        </div>`}function bb(){window.location.pathname!==Uo&&history.replaceState(null,"",Uo),z0(hb())}function V0(e,t){e.innerHTML=`
        <div class="invite-page">
            ${$u(t)}
            <p>Sign in with that address to accept, or create an account with it.</p>
            <div class="invite-actions">
                <button type="button" id="invite-sign-up" class="btn btn-secondary">Create an account</button>
                <button type="button" id="invite-sign-in" class="btn btn-primary">Sign in to accept</button>
            </div>
        </div>`}function K0(e,t,n){const i=N0(n.email).toLowerCase()!==String(t.email_hint||"").toLowerCase(),s=`<p class="invite-muted">Signed in as <strong>${u(n.email)}</strong></p>`;if(i){e.innerHTML=`
            <div class="invite-page">
                ${$u(t)}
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
            ${$u(t)}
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
        </div>`}function W0(e){const t=new Date(e);return Number.isNaN(t.getTime())?"":t.toLocaleTimeString(void 0,{hour:"2-digit",minute:"2-digit"})}function Y0(e,{onVerified:t,signOut:n}){const i=e.querySelector("#invite-verify"),s=e.querySelector("#invite-send-code"),o=e.querySelector("#invite-code-form"),a=e.querySelector("#invite-code"),r=e.querySelector("#invite-confirm-code"),l=e.querySelector("#invite-verify-status"),c=p=>{l.textContent=p,l.classList.remove("hidden")},d=()=>{var p;o.classList.remove("hidden"),(p=a.focus)==null||p.call(a)};s.addEventListener("click",async()=>{if(!s.disabled){s.disabled=!0;try{const p=await h.requestEmailVerification(),f=W0(p.expires_at);c(`We sent a code to ${p.email}${f?`; it works until ${f}`:""}.`),s.textContent="Send a new code",d()}catch(p){const f=p&&p.detail&&p.detail.error_code;if(p&&p.status===401){n();return}if(f==="email_already_verified"){t();return}c(p&&p.message||"Something went wrong"),p&&p.status===429&&d()}finally{s.disabled=!1}}}),o.addEventListener("submit",async p=>{var g;if(p.preventDefault(),r.disabled)return;const f=a.value.trim();if(f){r.disabled=!0;try{await h.confirmEmailVerification(f)}catch(b){r.disabled=!1;const w=b&&b.detail&&b.detail.error_code;b&&b.status===401?n():w==="email_already_verified"?t():(c(b&&b.message||"Something went wrong"),(g=a.select)==null||g.call(a));return}r.disabled=!1,i.classList.add("hidden"),t()}})}function Q0(e,t){Yr();const n=document.querySelector("#auth-screen .auth-container");if(!n)return;const i=document.createElement("div");i.id=pb,i.className="invite-auth-notice",i.innerHTML=`
        <p>Sign in or create an account to join <strong>${u(e.team_name)}</strong>.
            Use the address the invitation was sent to: <strong>${u(e.email_hint)}</strong>.</p>
        <p><a href="#" id="invite-back">Back to the invitation</a></p>`,n.insertBefore(i,n.firstChild),i.querySelector("#invite-back").addEventListener("click",s=>{s.preventDefault(),Yr(),t()})}function Qr(e,t){const n=e.querySelector("#invite-error");n&&(n.textContent=t,n.classList.remove("hidden"))}async function Z0(e,{user:t=null,showAuth:n,enterTeam:i,signOut:s}={}){var d,p;const o=hb();o.innerHTML='<div class="invite-page"><p>Loading invitation…</p></div>';let a;try{a=await h.getInvitation(e)}catch(f){f&&f.status===404?(yu(),ku(o)):ku(o,f&&f.message||"Something went wrong.",G0);return}if(!t){V0(o,a);const f=g=>{Q0(a,()=>wu(o)),n(g)};o.querySelector("#invite-sign-in").addEventListener("click",()=>f("login")),o.querySelector("#invite-sign-up").addEventListener("click",()=>f("signup"));return}K0(o,a,t),(d=o.querySelector("#invite-sign-out"))==null||d.addEventListener("click",()=>s());const r=o.querySelector("#invite-accept");if(!r)return;let l=!1;const c=async f=>{var b,w;if(l)return;l=!0,r.disabled=!0;let g;try{g=f===void 0?await h.acceptInvitation(e):await h.acceptInvitation(e,f)}catch(y){l=!1,r.disabled=!1;const k=y&&y.detail&&y.detail.error_code;if(f!==void 0&&(k==="invalid_verification_code"||k==="invitation_code_expired"||y&&y.status===429)){Qr(o,y&&y.message||"That code did not work."),(w=(b=o.querySelector("#invite-admin-code"))==null?void 0:b.select)==null||w.call(b);return}y&&y.status===401?s():y&&(y.status===404||y.status===400)?(yu(),ku(o)):y&&y.status===403&&y.detail&&y.detail.error_code==="email_unverified"?(Qr(o,"Verify your email address to continue."),o.querySelector("#invite-accept-actions").classList.add("hidden"),o.querySelector("#invite-verify").classList.remove("hidden")):y&&y.status===403?Qr(o,`This invitation is for a different email address. Only ${a.email_hint} can accept it.`):Qr(o,y&&y.message||"Something went wrong");return}yu(),vb(o,a);try{await i(g.team_id,a.team_name)}catch(y){console.error("Joined the team but could not open it:",y),wu(o),vb(o,a)}};r.addEventListener("click",()=>c()),(p=o.querySelector("#invite-admin-code-form"))==null||p.addEventListener("submit",f=>{f.preventDefault();const g=o.querySelector("#invite-admin-code").value.trim();g&&c(g)}),Y0(o,{onVerified:()=>{o.querySelector("#invite-verify").classList.add("hidden"),o.querySelector("#invite-error").classList.add("hidden"),o.querySelector("#invite-accept-actions").classList.remove("hidden"),c()},signOut:s})}function vb(e,t){e.innerHTML=`
        <div class="invite-page">
            <h1>You joined <span class="invite-team">${u(t.team_name)}</span></h1>
            <div class="invite-actions">
                <a class="btn btn-primary" href="/">Go to ${u(t.team_name)}</a>
            </div>
        </div>`}function _u(e){return Z0(e,{user:le(),showAuth:t=>{Vo(),t==="signup"?_b():kb()},enterTeam:async(t,n)=>{history.replaceState(null,"","/"),H0(),await fi({teamId:t}),_(`You joined ${n}`,"success")},signOut:()=>{h.logout(),Rt(null),Ii(null),_u(e)}})}async function yb(){const e=mb();if(e){await _u(e);return}if(gb(window.location.pathname)){bb();return}Vo()}async function fi({teamId:e,teamsRequest:t=null,snapshot:n=null}={}){var r,l;const i=k0(window.location.pathname);if(i){await R0(i);return}const s=mb();if(s){await _u(s);return}if(gb(window.location.pathname)){bb();return}o1(),Wm(),Zr(),n1();const o=!e&&((l=(r=n==null?void 0:n.teams)==null?void 0:r.find)==null?void 0:l.call(r,c=>c.id===n.teamId));if(o){await X0(n,o,t);return}await Gr(t);const a=cu();if(a.length===0&&!f0()){ob();return}a.length===0&&Vn("my-issues");try{if(a.length>0){const c=e&&a.find(d=>d.id===e)||a[0];await zr(c,!0)}}finally{Xm()}}async function X0(e,t,n){Gh(e.teams);try{await zr(t,!0,{seed:e})}finally{Xm()}Promise.resolve(n||Gr().then(cu)).then(async i=>{var o;if(!Array.isArray(i))return;Gh(i);const s=i.find(a=>a.id===t.id);if(!s){await e1(),window.location.reload();return}if(((o=A())==null?void 0:o.id)===s.id&&s.name!==A().name){Ii(s);const a=document.getElementById("current-team-name");a&&(a.textContent=s.name)}},i=>console.error("Failed to refresh teams:",i))}const J0=2e3;let fs=null,wb=!1,$b=!1;function e1(){return $b=!0,clearTimeout(fs),fs=null,ec()}function Eu(){if(clearTimeout(fs),fs=null,$b)return Promise.resolve();const e=le(),t=A();return!(e!=null&&e.id)||!(t!=null&&t.id)||sm(Yl())!==e.id||KS()!==t.id?Promise.resolve():xw(e.id,{user:e,teams:cu(),teamId:t.id,projects:se(),labels:cc(),members:Tt(),agents:bt(),issues:pk({maxQueries:3})})}function t1(){clearTimeout(fs),fs=setTimeout(Eu,J0)}function n1(){wb||(wb=!0,ak(t1),document.addEventListener("visibilitychange",i1),window.addEventListener("pagehide",s1))}function i1(){document.visibilityState==="hidden"&&Eu()}function s1(){Eu()}let gs=null,Go=null,Lt=null,At=null;function zo(){gs||(gs=document.getElementById("auth-screen"),Go=document.getElementById("main-screen"),Lt=document.getElementById("login-form"),At=document.getElementById("signup-form"))}function Vo(){zo(),gs&&gs.classList.remove("hidden"),Go&&Go.classList.add("hidden")}function o1(){zo(),gs&&gs.classList.add("hidden"),Go&&Go.classList.remove("hidden")}function kb(){zo(),Lt&&Lt.classList.remove("hidden"),At&&At.classList.add("hidden")}function _b(){zo(),Lt&&Lt.classList.add("hidden"),At&&At.classList.remove("hidden")}async function a1(e){e.preventDefault();const t=document.getElementById("login-email").value,n=document.getElementById("login-password").value;try{await h.login(t,n),Rt(await h.getMe()),await fi(),_("Welcome back!","success")}catch(i){I("log in",i)}return!1}async function r1(e){e.preventDefault();const t=document.getElementById("signup-name").value,n=document.getElementById("signup-email").value,i=document.getElementById("signup-password").value;try{await h.signup(t,n,i),await h.login(n,i),Rt(await h.getMe()),await fi(),_("Account created successfully!","success")}catch(s){I("sign up",s)}return!1}function Eb(){h.logout(),Rt(null),Ii(null),Vo(),_("Signed out","success")}function xb(e){return typeof e=="string"&&(e.startsWith("https://")||/^data:image\/(?:png|jpeg|webp|gif);base64,/.test(e)||/^\/api\/avatars\/[0-9a-f]{64}$/.test(e))}function Zr(){var i;const e=le();if(!e)return;const t=document.getElementById("user-name");if(t){t.textContent=e.name;const s=(i=t.parentElement)==null?void 0:i.querySelector(".badge-agent");s&&s.remove(),e.is_agent&&t.insertAdjacentHTML("afterend",lm(!0))}const n=document.getElementById("user-avatar");if(n){const s=e.avatar_url,o=s&&!xb(s)&&(/^[a-z][a-z0-9+.-]*:[\\/]{2}/i.test(s)||/^data:/i.test(s)||/^[\\/]/.test(s))?null:s;o?xb(o)?(n.className="avatar-small",n.innerHTML=`<img class="avatar-img" src="${m(o)}" alt="${m(e.name)}">`):(n.className="avatar-small avatar-emoji",n.textContent=o):(n.className="avatar-small",n.textContent=e.name.charAt(0).toUpperCase())}}function l1(){zo();const e=Lt==null?void 0:Lt.querySelector("form");e&&e.addEventListener("submit",s=>a1(s));const t=At==null?void 0:At.querySelector("form");t&&t.addEventListener("submit",s=>r1(s));const n=Lt==null?void 0:Lt.querySelector(".auth-switch a");n&&n.addEventListener("click",s=>{s.preventDefault(),_b()});const i=At==null?void 0:At.querySelector(".auth-switch a");i&&i.addEventListener("click",s=>{s.preventDefault(),kb()})}let xu=[];async function Iu(){try{xu=await h.getApiKeys(),c1()}catch(e){I("load API keys",e)}}function c1(){const e=document.getElementById("api-keys-list");if(e){if(xu.length===0){e.innerHTML=W({icon:K.dashboard,heading:"No API keys yet",description:"Create one to get started"});return}e.innerHTML=xu.map(t=>`
        <div class="api-key-item ${t.is_active?"":"revoked"}">
            <div class="api-key-info">
                <div class="api-key-name">${u(t.name)}</div>
                <div class="api-key-meta">
                    <code class="api-key-prefix">${u(t.key_prefix)}...</code>
                    <span class="api-key-date">Created ${Te(t.created_at)}</span>
                    ${t.last_used_at?`<span class="api-key-date">Last used ${Te(t.last_used_at)}</span>`:""}
                    ${t.is_active?"":'<span class="api-key-revoked">Revoked</span>'}
                </div>
            </div>
            ${t.is_active?`
                <button class="btn btn-danger-outline" data-action="revoke-api-key" data-key-id="${m(t.id)}" data-key-name="${m(t.name)}">Revoke</button>
            `:""}
        </div>
    `).join("")}}function d1(){document.getElementById("modal-title").textContent="Create API Key",document.getElementById("modal-content").innerHTML=`
        <form data-action="create-api-key">
            <div class="form-group">
                <label for="api-key-name">Key Name</label>
                <input type="text" id="api-key-name" placeholder="e.g., CLI, CI/CD, Personal" required>
                <p class="form-help">A descriptive name to identify this key.</p>
            </div>
            <button type="submit" class="btn btn-primary">Create Key</button>
        </form>
    `,G()}async function u1(e){e.preventDefault();const t=document.getElementById("api-key-name").value.trim();try{const n=await h.createApiKey(t);H(),document.getElementById("modal-title").textContent="API Key Created",document.getElementById("modal-content").innerHTML=`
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
        `,G()}catch(n){I("create API key",n)}return!1}async function p1(){const e=document.getElementById("new-api-key").textContent;try{await navigator.clipboard.writeText(e),_("API key copied to clipboard","success")}catch{_("Failed to copy","error")}}async function m1(e,t){if(confirm(`Revoke API key "${t}"? This cannot be undone.`))try{await h.revokeApiKey(e),_("API key revoked","success"),await Iu()}catch(n){I("revoke API key",n)}}ae({"create-api-key":e=>{u1(e)},"copy-api-key":()=>{p1()},"dismiss-api-key-modal":()=>{H(),Iu()},"revoke-api-key":(e,t)=>{m1(t.keyId,t.keyName)}});async function f1(e){const t=e.querySelector("#current-password").value,n=e.querySelector("#new-password").value,i=e.querySelector("#confirm-new-password").value;if(n!==i)return _("The new passwords do not match","error"),!1;const s=e.querySelector('button[type="submit"]');s&&(s.disabled=!0);try{return await h.changePassword(t,n),e.reset(),_("Password changed","success"),!0}catch(o){return I("change password",o),!1}finally{s&&(s.disabled=!1)}}ae({"change-password":(e,t,n)=>{f1(n)}});let Su=[];async function Ib(){try{Su=await h.getConnections(),h1()}catch(e){I("load connected apps",e)}}function Tu(e){const t=e.client||{};return t.name||t.client_id||"Unknown app"}function g1(e){const t=e.team_name||"a team";if(e.project_ids===null||e.project_ids===void 0)return`all of ${t}`;const n=e.project_ids.length;return`${n} project${n===1?"":"s"} in ${t}`}function h1(){const e=document.getElementById("connected-apps-list");if(e){if(Su.length===0){e.innerHTML=W({icon:K.dashboard,heading:"No connected apps",description:"Apps you approve over OAuth, such as an MCP connector or Chaotic for Android, appear here."});return}e.innerHTML=Su.map(t=>t.acts_as==="person"?b1(t):`
        <div class="api-key-item connected-app-item">
            <div class="api-key-info">
                <div class="api-key-name">${u(Tu(t))} ${Wr(t.client||{trust:"unverified"})}</div>
                <div class="api-key-meta">
                    <span>as ${u(t.agent?t.agent.name:"an agent")}</span>
                    <span>${u(g1(t))}</span>
                    <span>policy ${u(t.policy)}</span>
                    <span class="api-key-date">Connected ${Te(t.created_at)}</span>
                    ${t.last_used_at?`<span class="api-key-date">Last used ${Te(t.last_used_at)}</span>`:""}
                </div>
                ${t.client&&t.client.client_id!==t.client.name?`<div class="api-key-meta"><code>${u(t.client.client_id)}</code></div>`:""}
            </div>
            <button class="btn btn-danger-outline" data-action="revoke-connection" data-connection-id="${m(t.id)}" data-connection-name="${m(Tu(t))}">Disconnect</button>
        </div>
    `).join("")}}function b1(e){const n=`${e.device_name||"A device"} · ${Tu(e)}`;return`
        <div class="api-key-item connected-app-item connected-app-device">
            <div class="api-key-info">
                <div class="api-key-name">${u(n)} ${Wr(e.client||{trust:"unverified"})}</div>
                <div class="api-key-meta">
                    <span>as you</span>
                    <span>every team you belong to</span>
                    <span class="api-key-date">Signed in ${Te(e.created_at)}</span>
                    ${e.last_used_at?`<span class="api-key-date">Last used ${Te(e.last_used_at)}</span>`:""}
                </div>
            </div>
            <button class="btn btn-danger-outline" data-action="revoke-connection" data-connection-id="${m(e.id)}" data-connection-name="${m(n)}">Sign out</button>
        </div>
    `}async function Sb(e,t){if(confirm(`Disconnect "${t}"? It stops working on its next request and has to be approved again to reconnect.`))try{await h.revokeConnection(e),_("App disconnected","success"),await Ib()}catch(n){I("disconnect app",n)}}ae({"revoke-connection":(e,t)=>{Sb(t.connectionId,t.connectionName)}});let Lu=[];async function Tb(){try{Lu=await h.getPushDevices(),v1()}catch(e){I("load push devices",e)}}const Lb={expired:"Paused: its sign-in expired. Open the app to resume.",needs_reregistration:"Paused: the server key changed. Open the app to resume."};function Ab(e){return e.label||e.platform||"Unnamed device"}function v1(){const e=document.getElementById("push-devices-list");if(e){if(Lu.length===0){e.innerHTML=W({icon:K.dashboard,heading:"No devices",description:"Phones you turn on notifications for in the Chaotic app appear here."});return}e.innerHTML=Lu.map(t=>`
        <div class="api-key-item push-device-item">
            <div class="api-key-info">
                <div class="api-key-name">${u(Ab(t))}</div>
                <div class="api-key-meta">
                    ${t.platform&&t.label?`<span>${u(t.platform)}</span>`:""}
                    <span>via ${u(t.endpoint_host)}</span>
                    <span class="api-key-date">Added ${Te(t.created_at)}</span>
                    ${t.last_success_at?`<span class="api-key-date">Last notified ${Te(t.last_success_at)}</span>`:""}
                    ${t.failure_count?`<span>${u(String(t.failure_count))} failed deliveries</span>`:""}
                    ${Lb[t.status]?`<span class="push-device-status">${u(Lb[t.status])}</span>`:""}
                </div>
            </div>
            <button class="btn btn-danger-outline" data-action="remove-push-device" data-installation-id="${m(t.installation_id)}" data-device-name="${m(Ab(t))}">Remove</button>
        </div>
    `).join("")}}async function y1(e,t){if(confirm(`Stop sending notifications to "${t}"? The app registers again the next time it starts while signed in.`))try{await h.deletePushDevice(e),_("Device removed","success"),await Tb()}catch(n){I("remove push device",n)}}ae({"remove-push-device":(e,t)=>{y1(t.installationId,t.deviceName)}});let Xr=!1,Wt=0,$t=[],Jr=[],Au=null,Cb=()=>!0;const w1=/^([a-z0-9]{2,10})-(\d{1,9})$/i;function $1(e,t=()=>!0){Au=e,Cb=t}function k1(e){Jr=e,$t=[...e]}function Pn(){return Xr}function _1(){if(Xr)return;Xr=!0,Wt=0,$t=[...Jr];const e=document.createElement("div");e.id="command-palette-overlay",e.className="command-palette-overlay",e.onclick=n=>{n.target===e&&el()},e.innerHTML=`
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
    `,document.body.appendChild(e);const t=e.querySelector(".command-input");t.addEventListener("input",n=>E1(n.target.value)),t.addEventListener("keydown",I1),e.addEventListener("mousemove",n=>{const i=n.target.closest('[data-action="execute-command"]'),s=i?Number(i.dataset.commandIndex):-1;i&&s!==Wt&&x1(s)}),Ko(),requestAnimationFrame(()=>t.focus())}function el(){Xr=!1;const e=document.getElementById("command-palette-overlay");e&&e.remove()}function E1(e){const t=e.toLowerCase().trim();if(!t)$t=[...Jr];else{$t=Jr.filter(s=>s.title.toLowerCase().includes(t)||s.subtitle.toLowerCase().includes(t)||s.category.toLowerCase().includes(t));const i=t.match(w1);if(i&&Au&&Cb(i[1].toUpperCase())){const s=`${i[1].toUpperCase()}-${i[2].replace(/^0+(?=\d)/,"")}`;$t.unshift({id:"open-issue",title:`Open ${s}`,subtitle:"Go to this issue",icon:"🔗",category:"Issue",action:()=>Au(s)})}}const n=[];for(const i of $t)n.includes(i.category)||n.push(i.category);$t=n.flatMap(i=>$t.filter(s=>s.category===i)),Wt=0,Ko()}function Ko(){const e=document.getElementById("command-results");if(!e)return;if($t.length===0){e.innerHTML='<div class="command-empty">No commands found</div>';return}const t={};$t.forEach(o=>{t[o.category]||(t[o.category]=[]),t[o.category].push(o)});let n="",i=0;for(const[o,a]of Object.entries(t)){n+=`<div class="command-group">
            <div class="command-group-title">${u(o)}</div>`;for(const r of a)n+=`
                <div class="command-item ${i===Wt?"selected":""}"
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
            `,i++;n+="</div>"}e.innerHTML=n;const s=e.querySelector(".command-item.selected");s&&s.scrollIntoView&&s.scrollIntoView({block:"nearest"})}function x1(e){Wt=e,Ko()}function Bb(e){const t=$t[e];t&&(el(),t.action())}function I1(e){switch(e.key){case"ArrowDown":e.preventDefault(),Wt=Math.min(Wt+1,$t.length-1),Ko();break;case"ArrowUp":e.preventDefault(),Wt=Math.max(Wt-1,0),Ko();break;case"Enter":e.preventDefault(),Bb(Wt);break;case"Escape":e.preventDefault(),el();break}}ae({"execute-command":(e,t)=>{Bb(Number(t.commandIndex))}});const Cu=new Map;function S1(e,t){Cu.set(e,t)}function T1(e){var n;const t=Cu.has(e)&&document.getElementById(Cu.get(e));return t?(t.focus(),(n=t.select)==null||n.call(t),!0):!1}const L1=[{title:"Navigation",shortcuts:[{key:"m",description:"Home"},{key:"i",description:"Issues"},{key:"b",description:"Issues as a board"},{key:"p",description:"Switch project"},{key:"g p",description:"Projects"},{key:"g s",description:"Sprints"},{key:"g d",description:"Documents"},{key:"g e",description:"Epics"},{key:"g r",description:"Rituals (in Project settings)"},{key:"g a",description:"Approvals"},{key:"g w",description:"Inbox"},{key:"g t",description:"People"},{key:"g ,",description:"Settings"}]},{title:"Actions",shortcuts:[{key:"⌘K",description:"Command palette"},{key:"/",description:"Filter this screen, or search issues"},{key:"c",description:"Create new item"},{key:"?",description:"Show shortcuts"},{key:"Esc",description:"Close modal / dropdown"}]},{title:"Issue List",shortcuts:[{key:"j / k",description:"Navigate list"},{key:"Enter",description:"Open selected issue"},{key:"e",description:"Edit selected issue"},{key:"s",description:"Change status"},{key:"p",description:"Change priority"},{key:"a",description:"Change assignee"}]},{title:"Issue Detail",shortcuts:[{key:"c",description:"Focus comment box"},{key:"d",description:"Edit description"},{key:"j / k",description:"Next / previous issue"},{key:"← / →",description:"Previous / next issue"},{key:"s",description:"Status"},{key:"p",description:"Priority"},{key:"a",description:"Assignee"},{key:"l",description:"Labels"},{key:"e",description:"Estimate"},{key:"t",description:"Type"},{key:"⌘⇧.",description:"Quote selection into comment"}]},{title:"Documents",shortcuts:[{key:"j / k",description:"Navigate list"},{key:"Enter",description:"Open selected document"},{key:"e",description:"Edit selected document"}]},{title:"Document Detail",shortcuts:[{key:"← / →",description:"Previous / next document"},{key:"⌘⇧.",description:"Quote selection into comment"}]},{title:"Board",shortcuts:[{key:"j / k",description:"Navigate cards"},{key:"Enter",description:"Open selected card"}]},{title:"Inbox",shortcuts:[{key:"j / k",description:"Navigate entries"},{key:"Enter",description:"Open selected entry (marks it read)"}]},{title:"General",shortcuts:[{key:"⌘Enter",description:"Submit form / comment"}]}];function A1(e){return`<div class="shortcut-row">
        <span class="shortcut-description">${u(e.description)}</span>
        <span class="shortcut-keys">${e.key.split(" / ").map(t=>`<kbd class="kbd-hint">${u(t.trim())}</kbd>`).join('<span class="shortcut-separator">/</span>')}</span>
    </div>`}function C1(e){return`<div class="shortcut-group">
        <h4 class="shortcut-group-title">${u(e.title)}</h4>
        ${e.shortcuts.map(A1).join("")}
    </div>`}function Db(){document.getElementById("modal-title").textContent="Keyboard Shortcuts",document.getElementById("modal-content").innerHTML=`
        <div class="shortcuts-help">
            ${L1.map(C1).join("")}
        </div>
    `,G()}const tl=100,Bu="status!=done,canceled",B1=["created","updated","priority","status","title","estimate"];function Le(e){return e==null?"":u(String(e))}function Mb(e,t,n){return`<a href="/issue/${encodeURIComponent(e)}" data-action="navigate-issue" data-issue-id="${m(t)}">${Le(n)}</a>`}function Rb(e,t){var n;return e[`${t}_name`]||((n=e[t])==null?void 0:n.name)||""}const Du=[{id:"identifier",label:"ID",fixed:!0,render:e=>Mb(e.identifier,e.id,e.identifier)},{id:"title",label:"Title",fixed:!0,render:e=>Mb(e.identifier,e.id,e.title)},{id:"status",label:"Status",render:e=>Le(ze(e.status))},{id:"priority",label:"Priority",render:e=>Le(je(e.priority))},{id:"type",label:"Type",render:e=>Le(Ve(e.issue_type))},{id:"assignee",label:"Assignee",render:e=>Le(Rb(e,"assignee"))},{id:"creator",label:"Creator",render:e=>Le(Rb(e,"creator"))},{id:"project",label:"Project",render:e=>Le(e.project_key)},{id:"sprint",label:"Sprint",render:e=>Le(e.sprint_name)},{id:"labels",label:"Labels",render:e=>(e.labels||[]).map(t=>{const n=ie(t.color);return`<span class="issue-label" style="background: ${n}20; color: ${n}">${Le(t.name)}</span>`}).join(" ")},{id:"estimate",label:"Estimate",render:e=>Le(e.estimate)},{id:"parent",label:"Parent",render:e=>e.parent_identifier?`<a href="/issue/${encodeURIComponent(e.parent_identifier)}" data-action="navigate-issue" data-issue-id="${m(e.parent_id)}">${Le(e.parent_identifier)}</a>`:""},{id:"created",label:"Created",render:e=>Le(Te(e.created_at))},{id:"updated",label:"Updated",render:e=>Le(Te(e.updated_at))},{id:"completed",label:"Completed",render:e=>Le(Te(e.completed_at))},{id:"due",label:"Due",render:e=>Le(Te(e.due_date))}],nl=Object.fromEntries(Du.map(e=>[e.id,e])),D1=Du.filter(e=>e.fixed).map(e=>e.id),Mu=["identifier","title","status","priority","assignee","updated"];function Ru(e){const t=new Set,n=[];for(const s of e||[]){const o=String(s).trim();!nl[o]||t.has(o)||(t.add(o),n.push(o))}return n.length===0?[...Mu]:[...D1.filter(s=>!t.has(s)),...n]}function M1(e,t){return e.length===t.length&&e.every((n,i)=>n===t[i])}function R1(e){const t=new URLSearchParams(e||""),n=parseInt(t.get("page")||"1",10);return{projectId:t.get("project")||null,teamScope:t.get("scope")==="team",where:t.has("where")?t.get("where"):null,order:t.get("order")||null,cols:t.has("cols")?Ru(t.get("cols").split(",")):[...Mu],group:t.get("group")||null,view:t.get("view")||null,page:Number.isSafeInteger(n)&&n>=1?n:1}}function j1(e){const t=new URLSearchParams;e.teamScope?t.set("scope","team"):e.projectId&&t.set("project",Ti(e.projectId)),e.where!==null&&e.where!==void 0&&t.set("where",e.where),e.order&&t.set("order",e.order),e.cols&&!M1(e.cols,Mu)&&t.set("cols",e.cols.join(",")),e.group&&t.set("group",e.group),e.view&&t.set("view",e.view),e.page&&e.page>1&&t.set("page",String(e.page));const n=t.toString();return n?`/query?${n}`:"/query"}function P1(e){return`'${String(e).replace(/'/g,"'\\''")}'`}function q1({where:e,order:t,teamScope:n,projectKey:i=null,limit:s=tl,skip:o=0}){const a=["chaotic","issue","list"];let r=e||"",l=null;n||i?(a.push("--all-projects"),n||(r=r?`project=${i} (${r})`:`project=${i}`)):l="Runs in your CLI's current project.",a.push("--where",P1(r));const c=(t||"").split(",").map(d=>d.trim()).filter(Boolean);if(c.length>0){const d=c[0],p=d.startsWith("-"),f=d.replace(/^[-+]/,"");let g=null;B1.includes(f)?(a.push("--sort",f,"--order",p?"desc":"asc"),c.length>1&&(g=`The CLI sorts by one field; only "${d}" was copied.`)):g=`The CLI cannot sort by "${f}"; the order was not copied.`,g&&(l=l?`${l} ${g}`:g)}return a.push("--limit",String(s)),o>0&&a.push("--skip",String(o)),{command:a.join(" "),warning:l}}function N1(e){if(!e)return"The query failed.";if(Array.isArray(e.detail)){const t=e.detail.map(n=>n&&typeof n.msg=="string"?n.msg:"").filter(Boolean);if(t.length)return t.join("; ")}return e.message||"The query failed."}function O1(e,t){const n=Ru(t).map(o=>nl[o]),i=n.map(o=>`<th data-col="${m(o.id)}">${Le(o.label)}</th>`).join(""),s=e.map(o=>`<tr class="query-row" data-issue-id="${m(o.id)}">${n.map(a=>`<td class="query-col-${m(a.id)}">${a.render(o)}</td>`).join("")}</tr>`).join("");return`<table class="query-table"><thead><tr>${i}</tr></thead><tbody>${s}</tbody></table>`}function H1(e,t,n){const i=e===1?"issue":"issues";if(e===0)return'<span class="query-total">0 issues</span>';const s=t>0,o=t+n<e;return`<span class="query-total">${n===0?`${e} ${i}`:`${t+1}–${t+n} of ${e} ${i}`}</span>
        <button type="button" class="btn btn-secondary btn-small" data-query-page="-1"${s?"":" disabled"}>Previous</button>
        <button type="button" class="btn btn-secondary btn-small" data-query-page="1"${o?"":" disabled"}>Next</button>`}let N=null,ju=null,rt=null,Pu=0,hs=!1,jb=!1;function ve(e){return document.getElementById(e)}function Pb(e){return{projectId:e.projectId,teamScope:e.teamScope,where:e.where,order:e.order,page:e.page}}function qb(e){const t=j1({...ju,cols:N.cols,group:N.group,view:N.view}),n=window.location.pathname+window.location.search;e==="push"&&t!==n?history.pushState({view:"query"},"",t):history.replaceState({view:"query"},"",t)}function qu(){N&&Js(N.teamScope?null:N.projectId)}function F1(){N&&(!N.teamScope&&N.projectId!==Y()?Et(N.projectId):qu())}function U1(){const e=ve("query-columns-menu");e&&(e.innerHTML=Du.map(t=>`
        <label class="query-column-option">
            <input type="checkbox" value="${m(t.id)}"${N.cols.includes(t.id)?" checked":""}${t.fixed?" disabled":""}>
            ${Le(t.label)}
        </label>`).join(""))}function il(e){const t=ve("query-error");t&&(e?(t.innerHTML=`<strong>Query error:</strong> ${Le(e)}`,t.classList.remove("hidden")):(t.innerHTML="",t.classList.add("hidden")))}function Nb(e){const t=ve("query-notice");t&&(t.textContent=e||"",t.classList.toggle("hidden",!e))}function Nu(e){var t;(t=ve("query-pager"))==null||t.querySelectorAll("button[data-query-page]").forEach(n=>{e?n.disabled=!0:n.dataset.enabled==="true"&&(n.disabled=!1)})}function Wo(){const e=ve("query-results"),t=ve("query-pager");if(!e)return;if(!rt){e.innerHTML="",t&&(t.innerHTML="");return}const{issues:n,total:i,skip:s}=rt;n.length===0?e.innerHTML=`<div class="empty-state">${i>0?"No issues on this page.":"No issues match this query."}</div>`:e.innerHTML=O1(n,N.cols),t&&(t.innerHTML=H1(i,s,n.length),t.querySelectorAll("button[data-query-page]").forEach(o=>{o.dataset.enabled=String(!o.disabled)}),hs&&Nu(!0))}async function sl(e="replace",{onSuccess:t=null,onFailure:n=null}={}){if(!N)return;const i=A(),s=N.teamScope?{teamId:i==null?void 0:i.id}:{projectId:N.projectId};if(!s.teamId&&!s.projectId){rt=null,Wo(),il(N.teamScope?"Select a team first.":"Select a project.");return}const o=++Pu,a=N.where===null?Bu:N.where,r=ve("query-results");hs=!0,r&&r.classList.add("loading"),Nu(!0);const l=()=>o===Pu&&C()==="query";try{const c=await h.queryIssues({...s,where:a,order:N.order,skip:(N.page-1)*tl,limit:tl});if(!l())return;N.where=c.where,N.order=c.order||null,ju=Pb(N),rt={issues:c.issues||[],total:c.total,skip:c.skip};const d=ve("query-where");d&&d.value.trim()===a.trim()&&(d.value=c.where),il(null),hs=!1,Wo(),qb(e),t&&t()}catch(c){if(!l())return;hs=!1,n?n():rt=null,Wo(),il(N1(c))}finally{o===Pu&&(hs=!1,r&&r.classList.remove("loading"),Nu(!1))}}function Ob(){if(!N)return;const e=ve("query-where");return N.where=e?e.value.trim():"",N.page=1,sl("push")}function G1(e){if(!N)return;const t={teamScope:N.teamScope,projectId:N.projectId,page:N.page};return N.teamScope=!e,e&&(N.projectId=e),N.page=1,Nb(null),sl("push",{onSuccess:()=>{e?Et(e):Cm(),qu()},onFailure:()=>{Object.assign(N,t),qu()}})}function z1(e,t){if(!N||!nl[e]||nl[e].fixed)return;const n=N.cols.filter(i=>i!==e);N.cols=Ru(t?[...n,e]:n),Wo(),qb("replace")}function V1(e){if(!N||!rt||hs)return;const t=N.page+e;if(t<1||e>0&&rt.skip+rt.issues.length>=rt.total)return;const n={page:N.page,result:rt};return N.page=t,sl("push",{onFailure:()=>{N.page=n.page,rt=n.result}})}async function K1(){if(!N)return null;const e=ve("query-where"),t=e?e.value.trim():N.where??Bu,n=N.teamScope?null:se().find(a=>a.id===N.projectId),{command:i,warning:s}=q1({where:t,order:N.order,teamScope:N.teamScope,projectKey:(n==null?void 0:n.key)||null,limit:tl,skip:rt?rt.skip:0}),o=ve("query-cli-preview");try{await navigator.clipboard.writeText(i),_(s?`Copied. ${s}`:"Copied CLI command",s?"warning":"success"),o&&o.classList.add("hidden")}catch{o&&(o.textContent=i,o.classList.remove("hidden")),_("Could not copy; the command is shown below the box","warning")}return i}function W1(){var e,t,n,i,s,o;jb||(jb=!0,(e=ve("query-where"))==null||e.addEventListener("keydown",a=>{a.key==="Enter"&&!a.shiftKey&&!a.isComposing&&(a.preventDefault(),Ob())}),(t=ve("query-run-btn"))==null||t.addEventListener("click",()=>Ob()),(n=ve("query-copy-cli-btn"))==null||n.addEventListener("click",()=>K1()),(i=ve("query-columns-btn"))==null||i.addEventListener("click",a=>{a.stopPropagation();const r=ve("query-columns-menu");if(!r)return;const l=r.classList.toggle("hidden")===!1;a.currentTarget.setAttribute("aria-expanded",String(l))}),(s=ve("query-columns-menu"))==null||s.addEventListener("change",a=>{a.target.matches('input[type="checkbox"]')&&z1(a.target.value,a.target.checked)}),(o=ve("query-pager"))==null||o.addEventListener("click",a=>{const r=a.target.closest("button[data-query-page]");!r||r.disabled||V1(Number(r.dataset.queryPage))}),document.addEventListener("click",a=>{var l;const r=ve("query-columns-menu");r&&!r.classList.contains("hidden")&&!a.target.closest("#query-columns-picker")&&(r.classList.add("hidden"),(l=ve("query-columns-btn"))==null||l.setAttribute("aria-expanded","false"))}))}function Y1(){var s,o;W1();const e=R1(window.location.search);e.projectId=Xs(e.projectId);const t=se();let n=null;if(!e.teamScope){const a=r=>r&&t.some(l=>l.id===r);if(!a(e.projectId)){const r=e.projectId;e.projectId=a(Y())?Y():null,r&&(n=e.projectId?"The project in this link is not available to you; showing your current project.":"The project in this link is not available to you; showing all projects.")}e.projectId||(e.teamScope=!0)}N=e,ju=Pb(N),rt=null;const i=ve("query-where");return i&&(i.value=N.where===null?Bu:N.where),(s=ve("query-cli-preview"))==null||s.classList.add("hidden"),(o=ve("query-columns-menu"))==null||o.classList.add("hidden"),F1(),U1(),il(null),Nb(n),Wo(),sl("replace")}let bs=[];function Q1(){return bs}ft(e=>{e==="currentProject"&&C()==="epics"&&qn()});let Ou=0;const vs=new Set(["done","canceled"]),Hu={open:"Open",in_progress:"In progress",all_done:"All sub-issues done",needs_you:"Approvals",shipped:"Closed",all:"All"};let mn="open",Yo="",Qo=new Set;S1("epics","epics-filter");function Hb(e,t){var i;return t?[e.title,e.identifier,(i=e.owner)==null?void 0:i.name,...(e.in_flight||[]).map(s=>s.title)].filter(Boolean).join(`
`).toLowerCase().includes(t):!0}async function qn({fromMemory:e=!1}={}){var o;Ws(-1);const t=document.getElementById("epics-list");if(!t)return;const n=++Ou;t._epicProgress=null,Yb(t);const i=jc(),s=e?Za("epics",i):void 0;s?Fb(s,t):t.innerHTML=Array(4).fill(0).map(()=>`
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
        `).join("");try{if(!((o=A())!=null&&o.id)){bs=[],t.innerHTML=W({icon:K.projects,heading:"Select a team",description:"Choose a team to view its epics"});return}const a=Y(),r=a?await h.getProjectEpicProgress(a):await h.getTeamEpicProgress(A().id);if(n!==Ou||(Mi("epics",i,r),s&&Xa(s,r)))return;Fb(r,t)}catch(a){if(n!==Ou)return;bs=[],t.innerHTML=W({icon:K.epics,heading:"Failed to load epics",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-epics"},variant:"error"}),I("load epics",a)}}function Fb(e,t){var n;if(!((n=e==null?void 0:e.epics)!=null&&n.length)){bs=[],t.innerHTML=W({icon:K.epics,heading:"No epics found",description:"Epics help you organize related issues into larger goals",cta:{label:"Create epic",action:"showCreateEpicModal"}});return}al(e,t)}function Zo(e,t){return`${e} ${t}${e===1?"":"s"}`}function Z1(e,t){return t<=0?"-":e>=t?"100%":`${Math.floor(e/t*100)}%`}function Fu(e){const t=e?new Date(e).getTime():NaN;return Number.isNaN(t)?0:t}function X1(e){const t=Pe(e);return t?/ago$|^just now$|future/.test(t)?t:`on ${t}`:""}function Ub(e){if(!e||e.length===0)return'<span class="epic-sprint-strip" aria-hidden="true"></span>';const t=Math.max(1,...e.map(i=>i.points||0));return`<span class="epic-sprint-strip" aria-label="Points closed per sprint, oldest first">${e.map(i=>{const s=i.points?Math.max(15,Math.round(i.points/t*100)):0,o=`${i.name}${i.status==="active"?" (current)":""}: ${Zo(i.closed||0,"issue")} closed, ${i.points||0} pts`;return`<span class="epic-sprint-tick${i.status==="active"?" epic-sprint-current":""}" title="${m(o)}"><span class="epic-sprint-fill" style="height: ${s}%"></span></span>`}).join("")}</span>`}const Gb=[["in_progress","in progress"],["in_review","in review"],["todo","todo"],["backlog","backlog"]];function zb(e){const n={...e.epic.children||{}};let i=Fu(e.epic.last_activity_at),s=(e.epic.awaiting_human||[]).length;for(const o of e.subs){const a=zb(o),r=o.epic.status;ol(a.children)>0&&n[r]>0&&(n[r]-=1,n.total=(n.total||0)-1);for(const l of["total","backlog","todo","in_progress","in_review","done","canceled"])n[l]=(n[l]||0)+(a.children[l]||0);i=Math.max(i,a.last),s+=a.asks}return e.rolled={children:n,last:i,asks:s},e.rolled}function ol(e){return(e.total||0)-(e.canceled||0)}function Vb(e){return(e.backlog||0)+(e.todo||0)+(e.in_progress||0)+(e.in_review||0)}function Kb(e){const t=e.rolled.children;return!vs.has(e.epic.status)&&ol(t)>0&&Vb(t)===0&&e.subs.every(n=>vs.has(n.epic.status))}const Uu={open:e=>!vs.has(e.epic.status),in_progress:e=>!vs.has(e.epic.status)&&(e.rolled.children.in_progress||0)+(e.rolled.children.in_review||0)>0,all_done:Kb,needs_you:e=>e.rolled.asks>0,shipped:e=>vs.has(e.epic.status),all:()=>!0};function Wb(e,t=Gb.slice(0,2)){const n=t.filter(([i])=>e[i]>0).map(([i,s])=>`${e[i]} ${s}`);return n.length?n.join(" · "):""}function J1(e){return(e.in_flight||[]).map(t=>`${t.assignee?t.assignee.name:"Unassigned"}: ${t.title}`).join(`
`)}function eT(e){const t=ol(e);if(t<=0)return'<span class="meter-label">No sub-issues</span>';const n=e.done||0,i=`${Z1(n,t)} done: ${n} of ${t}`+(e.canceled?`, ${e.canceled} canceled`:"")+(Vb(e)?`
${Wb(e,Gb)}`:"");return`
        <div class="meter" title="${m(i)}"><div class="meter-fill" style="width: ${Math.round(n/t*100)}%"></div></div>
        <span class="meter-label">${n} of ${t}</span>`}function tT(e,{grouped:t,depth:n,shownSubs:i}){const s=e.epic,{children:o,last:a,asks:r}=e.rolled,l=vs.has(s.status),c=s.status_pinned&&!l?' <span class="epic-status-pinned-mark" title="Status set by hand, so it no longer follows its sub-issues">✎<span class="sr-only"> (status set by hand)</span></span>':"",d=s.status==="canceled"?' <span class="epic-canceled-tag">Canceled</span>':"",p=t?`<span class="epic-project-key">${u(s.project_key)}</span> `:"",f=s.owner?Nt(s.owner.id)||s.owner:null,g=`<span class="epic-assignee" title="${m(f?xt(f):"Unassigned")}">${f?mt(f,"avatar-small"):'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>'}</span>`,b=ol(o)<=0,w=[];if(l)w.push(s.completed_at?`Closed ${u(X1(s.completed_at))}`:"Closed");else if(!Kb(e)){const E=Wb(o),L=J1(s);E?w.push(L?`<span title="${m(L)}">${E}</span>`:E):b&&w.push("No sub-issues yet")}r&&w.push(`<span class="epic-needs-you">${Zo(r,"approval")}</span>`);const y=Qo.has(s.id),k=i?`<button type="button" class="epic-subs-toggle" data-epic-toggle-subs="${m(s.id)}" aria-expanded="${y}" aria-label="${y?"Hide":"Show"} ${m(Zo(i,"sub-epic"))}" title="${m(Zo(i,"sub-epic"))}">${y?"▾":"▸"}</button> `:"",$=a?`${s.identifier} · updated ${Pe(new Date(a).toISOString())}`:s.identifier;return`
        <div class="list-row-2line epic-row${l?" epic-row-closed":""}${b?" epic-row-empty":""}${n?" epic-row-sub":""}" data-identifier="${m(s.identifier)}" title="${m($)}" style="--epic-depth: ${n}">
            <span class="epic-spark">${Ub(s.sprints)}</span>
            <span class="list-row-title">${k}${p}${u(s.title)}${c}${d}</span>
            <span class="list-row-sub">${w.join(" · ")}</span>
            <span class="list-row-right">${eT(o)}${g}</span>
        </div>`}function al(e,t){const n=(e==null?void 0:e.epics)||[],i=(e==null?void 0:e.untracked)||[],s=new Set([...n.map($=>$.project_key),...i.map($=>$.project_key)]).size>1,o=new Map(n.map($=>[$.id,{epic:$,subs:[],parent:null}]));for(const $ of o.values()){const E=$.epic.parent_epic_id&&o.get($.epic.parent_epic_id);E&&E!==$&&($.parent=E,E.subs.push($))}for(const $ of o.values())$.parent&&!nT($)&&($.parent=null);for(const $ of o.values())$.subs=[];for(const $ of o.values())$.parent&&$.parent.subs.push($);[...o.values()].filter($=>!$.parent).forEach(zb);const a=Uu[mn]||Uu.open,r=$=>a($)&&Hb($.epic,Yo),l=mn==="shipped"?($,E)=>Fu(E.epic.completed_at||E.epic.last_activity_at)-Fu($.epic.completed_at||$.epic.last_activity_at):($,E)=>E.rolled.last-$.rolled.last,c=$=>{for(let E=$.parent;E;E=E.parent)if(r(E))return E;return null},d=[...o.values()].filter(r),p=new Map,f=[];for(const $ of d){const E=c($);E?(p.has(E)||p.set(E,[]),p.get(E).push($)):f.push($)}const g=[],b=($,E)=>{const L=(p.get($)||[]).sort(l);g.push(tT($,{grouped:s,depth:E,shownSubs:L.length})),bs.push($.epic),L.length&&Qo.has($.epic.id)&&L.forEach(q=>b(q,E+1))};bs=[],f.sort(l).forEach($=>b($,0));const w=Object.entries(Hu).map(([$,E])=>{const L=[...o.values()].filter(q=>Uu[$](q)&&Hb(q.epic,Yo)).length;return`<button type="button" class="segmented-btn${$===mn?" active":""}" data-epics-filter="${$}" aria-pressed="${$===mn}">${E} <span class="segmented-count">${L}</span></button>`}).join(""),y=i.filter($=>$.open),k=y.length&&mn!=="shipped"?`<p class="epic-untracked-note">${y.map($=>`${s?`${u($.project_key)}: `:""}${Zo($.open,"open issue")}`).join(", ")} in no epic.</p>`:"";t.innerHTML=`
        <div class="epic-sections">
            <div class="segmented epic-filter" role="group" aria-label="Show">${w}</div>
            <section class="epic-section epic-section-list">
                ${g.length?`<div class="epic-section-rows">${g.join("")}</div>`:`<p class="epic-filter-empty">${Yo?`No epics in ${u(Hu[mn])} match “${u(Yo)}”.`:`No epics in ${u(Hu[mn])}.`}</p>`}
            </section>
            ${k}
        </div>
    `,t._epicProgress=e,Yb(t),t._epicClickHandler||(t._epicClickHandler=$=>{const E=$.target.closest("[data-epics-filter]");if(E){if(E.dataset.epicsFilter===mn)return;mn=E.dataset.epicsFilter,Ws(-1),al(t._epicProgress,t);return}const L=$.target.closest("[data-epic-toggle-subs]");if(L){const F=L.dataset.epicToggleSubs;Qo.has(F)?Qo.delete(F):Qo.add(F),Ws(-1),al(t._epicProgress,t);return}const q=$.target.closest(".epic-row");q&&q.dataset.identifier&&Ym(q.dataset.identifier)},t.addEventListener("click",t._epicClickHandler))}function Yb(e){const t=document.getElementById("epics-filter");t&&!t._epicFilterHandler&&(t._epicFilterHandler=()=>{Yo=t.value.trim().toLowerCase(),e._epicProgress&&(Ws(-1),al(e._epicProgress,e))},t.addEventListener("input",t._epicFilterHandler),t.addEventListener("keydown",n=>{n.key==="Enter"&&(n.preventDefault(),t.blur())}))}function nT(e){const t=new Set;for(let n=e;n;n=n.parent){if(t.has(n))return!1;t.add(n)}return!0}function iT(){const e=Y(),t=se().map(n=>`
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
    `,G(),document.getElementById("create-epic-form").addEventListener("submit",sT),document.getElementById("create-epic-title").focus()}async function sT(e){e.preventDefault();const t=document.getElementById("create-epic-project").value,n=document.getElementById("create-epic-title").value.trim(),i=document.getElementById("create-epic-description").value.trim();if(!t){_("Please select a project","error");return}if(!n){_("Please enter a title","error");return}try{const s=await h.createIssue(t,{title:n,description:i||null,issue_type:"epic"});H(),_(`Created epic ${s.identifier}`,"success"),qn()}catch(s){I("create epic",s)}}async function Qb(e){try{let t;if(e.includes("-")?t=await h.getIssueByIdentifier(e):t=await h.getIssue(e),t){if(t.issue_type!=="epic"){ge(t.id,!1);return}await Xo(t.id,!1)}else O("epics",!1)}catch{O("epics",!1)}}async function Xo(e,t=!0,{focus:n=null}={}){var i;try{t&&on();const s=await h.getIssue(e);if(s.issue_type!=="epic"){ge(e,t);return}const{overview:o,progress:a,inbox:r}=await Zb(s);t&&history.pushState({epicId:e,view:C()},"",`/epic/${s.identifier}`),document.querySelectorAll(".view").forEach(d=>d.classList.add("hidden"));const l=document.getElementById("epic-detail-view");l.classList.remove("hidden");const c={epic:s,overview:o,progress:a,inbox:r||[]};l._epicState=c,rl(l),Jb(l,c),pT(l),n&&((i=document.getElementById(n))==null||i.scrollIntoView({block:"start"}))}catch(s){I("load epic",s)}}async function Zb(e){var o;const t=(o=A())==null?void 0:o.id,[n,i,s]=await Promise.all([h.getEpicOverview(e.id),h.getProjectEpicProgress(e.project_id).catch(()=>null),t?h.getInbox(t,{kinds:nv,includeArchived:!0,limit:200}).catch(()=>[]):Promise.resolve([])]);return{overview:n,progress:i,inbox:s}}function gi(){const e=document.getElementById("epic-detail-view"),t=e==null?void 0:e._epicState;if(!e||e.classList.contains("hidden")||!t)return null;const n=new Set([t.epic.id]);for(const s of t.overview.tickets||[])n.add(s.id);for(const s of t.overview.issues||[])n.add(s.id);const i=new Set((t.overview.documents||[]).map(s=>s.id));return{epicId:t.epic.id,ids:n,documentIds:i}}function Xb(e){if(li()||e.querySelector(".inbox-row-expanded, [data-epic-more-activity]:disabled"))return!0;const t=document.activeElement;return!!t&&e.contains(t)&&t.matches('input, textarea, select, [contenteditable="true"]')}async function oT(e){var r,l;const t=document.getElementById("epic-detail-view");if(((r=gi())==null?void 0:r.epicId)!==e)return"dropped";if(Xb(t))return"retry";const n=t._epicState;let i,s;try{if(i=await h.getIssue(e),i.issue_type!=="epic")return"dropped";s=await Zb(i)}catch(c){return console.error("Failed to refresh epic:",c),"failed"}if(((l=gi())==null?void 0:l.epicId)!==e||t._epicState!==n)return"dropped";if(Xb(t))return"retry";const o=window.scrollY,a={epic:i,...s,inbox:s.inbox||[]};return t._epicState=a,rl(t),Jb(t,a),window.scrollY!==o&&window.scrollTo(window.scrollX,o),"rendered"}function rl(e){const t=e._epicState,n=e.querySelector("#epic-detail-content"),i=n.dataset.epicId===t.epic.id,s=r=>r.id||(r.closest(".epic-page-goal")?"goal":null),o=()=>[...n.querySelectorAll("details.epic-page-section, .epic-page-goal details")],a=i?new Map(o().map(r=>[s(r),r.open])):null;if(n.innerHTML=uT(t),n.dataset.epicId=t.epic.id,a)for(const r of o()){const l=s(r);a.has(l)&&(r.open=a.get(l))}cT(t)}function Jb(e,t){const n=()=>e._epicState===t&&!e.classList.contains("hidden")&&e.querySelector("#epic-subissues");kE({get:i=>n()?(t.overview.issues||[]).find(s=>s.id===i):void 0,set:i=>{t.overview.issues=(t.overview.issues||[]).map(s=>s.id===i.id?i:s),t.overview.tickets=t.overview.tickets.map(s=>s.id===i.id?{...s,status:i.status,estimate:i.estimate,updated_at:i.updated_at||s.updated_at,completed_at:i.completed_at??null}:s),rl(e)}})}const ev={open:"Open",in_progress:"In progress",in_review:"In review",todo:"Todo",backlog:"Backlog",done:"Done",all:"All"};let hi="open";const tv=e=>e==="all"?()=>!0:e==="open"?t=>!iv.has(t.status):t=>t.status===e;function aT(e){const t=Object.entries(ev).map(([s,o])=>{const a=e.filter(tv(s)).length;return`<button type="button" class="segmented-btn${s===hi?" active":""}" data-epic-sub-filter="${s}" aria-pressed="${s===hi}">${o} <span class="segmented-count">${a}</span></button>`}).join(""),n=hi==="done",i=e.filter(tv(hi)).sort((s,o)=>n?ys(o.completed_at)-ys(s.completed_at):ys(o.updated_at)-ys(s.updated_at));return`
        <div class="segmented epic-filter" role="group" aria-label="Show">${t}</div>
        ${i.length?`<div class="issues-list epic-page-issues">${i.map(ci).join("")}</div>`:`<p class="epic-page-empty">No sub-issues in ${u(ev[hi])}.</p>`}`}const nv=["review_requested","gate_pending"],iv=new Set(["done","canceled"]);function ys(e){const t=e?new Date(e).getTime():NaN;return Number.isNaN(t)?0:t}function rT(e){return new Set([e.epic.id,...e.overview.tickets.map(t=>t.id)])}function Gu(e){const t=rT(e);return e.inbox.filter(n=>n.issue_id&&t.has(n.issue_id)&&n.state!=="resolved")}const lT='<p class="epic-page-empty">No approvals waiting.</p>';function cT(e){if(!Gu(e).length)return;const t=()=>lS("epic-needs-you-rows",Gu(e),{empty:lT,reload:()=>{var i;const n=(i=A())==null?void 0:i.id;n&&h.getInbox(n,{kinds:nv,includeArchived:!0,limit:200}).then(s=>{e.inbox=s||[],document.getElementById("epic-needs-you-rows")&&t()}).catch(()=>{})}});t()}function zu(e,t,n,i,{open:s=!0,collapsible:o=!1}={}){const a=`${u(t)}${n==null?"":` <span class="section-count">${n}</span>`}`;return o?`
            <details class="issue-detail-section epic-page-section" id="${e}"${s?" open":""}>
                <summary><h3>${a}</h3></summary>
                ${i}
            </details>`:`
        <section class="issue-detail-section epic-page-section" id="${e}">
            <h3>${a}</h3>
            ${i}
        </section>`}function dT(e){return`<div class="epic-page-docs">${e.map(t=>`
        <div class="epic-page-doc" data-document-id="${m(t.id)}" role="link" tabindex="0">
            <span class="epic-page-doc-icon" aria-hidden="true">${u(t.icon||"📄")}</span>
            <span class="epic-page-doc-title">${u(t.title)}</span>
            <span class="epic-page-doc-links">${(t.linked_to||[]).map(n=>`<span class="epic-page-tag">${u(n)}</span>`).join("")}</span>
            ${t.updated_at?`<span class="epic-page-when">${u(Pe(t.updated_at))}</span>`:""}
        </div>`).join("")}</div>`}function sv(e,t){return e.map(n=>`
        <div class="activity-item">
            <div class="activity-icon" aria-hidden="true">${gh(n.activity_type)}</div>
            <div class="activity-content">
                ${t.get(n.issue_id)?`<span class="epic-page-tag">${u(t.get(n.issue_id))}</span>`:""}
                <span class="activity-text">${Wd(n,{identifierOf:i=>t.get(i)})}</span>
                <span class="activity-actor">by ${u(zd(n))}</span>
                <span class="activity-time">${Pe(n.created_at)}</span>
            </div>
        </div>`).join("")}function uT(e){var Q;const{epic:t,overview:n,progress:i}=e,s=C()||"epics",o=se().find(S=>S.id===t.project_id),a=t.assignee_id?Nt(t.assignee_id):null,r=a?xt(a):null,l=(i==null?void 0:i.epics)||[],d=new Map(l.map(S=>[S.id,S])).get(t.id),p=n.tickets.filter(S=>S.issue_type!=="epic"),f=p.filter(S=>S.status==="done"),g=p.filter(S=>S.status!=="canceled"),b=S=>S.reduce((U,x)=>U+(x.estimate??1),0),w=g.length?Math.round(f.length/g.length*100):0,y=Math.max(ys(t.updated_at),...n.tickets.map(S=>ys(S.updated_at))),k=Q1(),$=k.findIndex(S=>S.id===t.id),E=$>0?k[$-1]:null,L=$>=0&&$<k.length-1?k[$+1]:null,q=$>=0,F=new Map([[t.id,t.identifier],...n.tickets.map(S=>[S.id,S.identifier])]),j=Gu(e),te=[`${dt(t.status)} ${u(ze(t.status))}`,r?u(r):'<span class="text-muted">Unassigned</span>',y?`Updated ${u(Pe(new Date(y).toISOString()))}`:""].filter(Boolean).join(' <span class="epic-page-dot">·</span> ');return`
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
                <div class="epic-page-facts">${te}</div>
                ${t.status_pinned&&!iv.has(t.status)?`
                <div class="epic-page-pinned text-muted">Status set by hand, so it no longer follows its sub-issues.
                    <button class="btn btn-secondary btn-small" data-action="epic-follow-children" data-epic-id="${m(t.id)}">Follow sub-issues</button>
                </div>`:""}

                <div class="epic-page-progress">
                    <div class="epic-detail-progress">
                        <div class="epic-detail-progress-bar">
                            <div class="epic-detail-progress-fill${w===100?" epic-progress-complete":""}" style="width: ${w}%"></div>
                        </div>
                        <div class="epic-detail-progress-label">
                            <span>${f.length} of ${g.length} sub-issues done · ${b(f)} of ${b(g)} points</span>
                            <span>${g.length?`${w}%`:"No sub-issues yet"}</span>
                        </div>
                    </div>
                </div>

                ${j.length?`
                <section class="issue-detail-section epic-page-section" id="epic-approvals" aria-label="Approvals">
                    <div id="epic-needs-you-rows" class="inbox-list epic-page-inbox"></div>
                </section>`:""}

                ${n.documents.length?zu("epic-documents","Documents",n.documents.length,dT(n.documents)):""}

                ${n.tickets.length?zu("epic-subissues","Sub-issues",n.tickets.length,aT(n.issues||[])):""}

                ${n.tickets.length?"":W({icon:K.issues,heading:"No sub-issues yet",description:"Break this epic down by creating sub-issues"})}

                ${zu("epic-activity","Activity",null,`
                    <div class="activity-list" id="epic-activity-rows">
                        ${n.activities.length?sv(n.activities,F):'<p class="epic-page-empty">No activity yet.</p>'}
                    </div>
                    ${n.more_activity?`<button class="btn btn-secondary btn-small" data-epic-more-activity data-epic-id="${m(t.id)}" data-skip="${n.activities.length}">Show older activity</button>`:""}`)}
            </div>

            <aside class="detail-sidebar">
                <div class="sidebar-section epic-page-goal">
                    <details open>
                        <summary><h4>Description</h4></summary>
                        ${t.description?`<div class="description-content markdown-body">${Jn(t.description)}</div>`:'<p class="text-muted">No description.</p>'}
                    </details>
                </div>
                <div class="sidebar-section">
                    <h4>Properties</h4>
                    <div class="property-row">
                        <span class="property-label">Priority</span>
                        <span class="property-value-static">${yt(t.priority)} ${je(t.priority)}</span>
                    </div>
                    <div class="property-row">
                        <span class="property-label">Estimate</span>
                        <span class="property-value-static">${kn(t.estimate,t.project_id)}</span>
                    </div>
                    ${t.labels&&t.labels.length>0?`
                    <div class="property-row">
                        <span class="property-label">Labels</span>
                        <span class="property-value-static property-labels-btn">
                            ${t.labels.map(S=>`
                                <span class="issue-label" style="background: ${ie(S.color)}20; color: ${ie(S.color)}">${u(S.name)}</span>
                            `).join("")}
                        </span>
                    </div>`:""}
                    ${o?`
                    <div class="property-row">
                        <span class="property-label">Project</span>
                        <span class="property-value-static">${u(o.name)}</span>
                    </div>`:""}
                    ${(Q=d==null?void 0:d.sprints)!=null&&Q.length?`
                    <div class="property-row">
                        <span class="property-label">Points per sprint</span>
                        <span class="property-value-static epic-page-sprints" title="Points closed toward this goal in each recent sprint, oldest first">${Ub(d.sprints)}</span>
                    </div>`:""}
                    <div class="property-row">
                        <span class="property-label">Created</span>
                        <span class="property-value-static">${new Date(t.created_at).toLocaleDateString()}</span>
                    </div>
                </div>
            </aside>
        </div>
    `}function pT(e){e._epicPageHandler||(e._epicPageHandler=async t=>{var r;const n=e._epicState,i=t.target.closest("[data-epic-more-activity]");if(i&&n){i.disabled=!0;try{const l=await h.getEpicOverview(n.epic.id,{activitySkip:Number(i.dataset.skip)||0}),c=new Map([[n.epic.id,n.epic.identifier],...n.overview.tickets.map(d=>[d.id,d.identifier])]);(r=e.querySelector("#epic-activity-rows"))==null||r.insertAdjacentHTML("beforeend",sv(l.activities,c)),l.more_activity?(i.dataset.skip=String((Number(i.dataset.skip)||0)+l.activities.length),i.disabled=!1):i.remove()}catch(l){i.disabled=!1,I("load activity",l)}return}const s=t.target.closest("[data-epic-sub-filter]");if(s){s.dataset.epicSubFilter!==hi&&(hi=s.dataset.epicSubFilter,rl(e));return}const o=t.target.closest('.issue-row[data-issue-type="epic"] .issue-title');if(o&&!(t.metaKey||t.ctrlKey||t.shiftKey||t.button===1)){t.preventDefault(),t.stopPropagation(),Xo(o.dataset.issueId);return}if(t.target.closest("#epic-needs-you-rows"))return;const a=t.target.closest(".epic-page-doc");if(a){Ie(a.dataset.documentId);return}},e.addEventListener("click",e._epicPageHandler),e.addEventListener("keydown",t=>{var i,s;if(t.key!=="Enter")return;const n=(s=(i=t.target).closest)==null?void 0:s.call(i,".epic-page-doc");n&&Ie(n.dataset.documentId)}))}ae({"navigate-epic":(e,t)=>{Xo(t.epicId)},"epic-open-as-ticket":(e,t)=>{ge(t.epicId)},"epic-follow-children":async(e,t)=>{try{await h.updateIssue(t.epicId,{status_follows_children:!0}),_("Status now follows its sub-issues"),await Xo(t.epicId,!1)}catch(n){I("update epic",n)}}});function mT(e){let t=!1,n=null;return function(s){var a,r,l,c,d,p,f,g,b;if(s.metaKey||s.ctrlKey||s.altKey||s.isComposing)return;if(s.key==="Escape"&&((a=e.isInlineDropdownOpen)!=null&&a.call(e))){s.preventDefault(),e.closeInlineDropdowns();return}if(Wn(s.target)){s.key==="Escape"&&!s.defaultPrevented&&(e.isModalOpen()&&e.isModalDirty&&!e.isModalDirty()?(s.preventDefault(),e.closeModal()):s.target.blur());return}const o=e.isModalOpen();if(s.key==="Escape"){if(s.preventDefault(),o)if((r=e.isModalDirty)!=null&&r.call(e)){if(s.repeat)return;(l=e.confirmDiscardModal)!=null&&l.call(e)?e.closeModal():(c=e.focusModalField)==null||c.call(e)}else e.closeModal();else document.body.classList.contains("sidebar-open")&&e.closeSidebar?e.closeSidebar():e.leaveDetailView&&((d=e.isDetailViewActive)!=null&&d.call(e))&&e.isMenuOpen&&!e.isMenuOpen()?e.leaveDetailView():e.closeDropdowns();return}if(!o){if(s.key==="g"){t=!0,clearTimeout(n),n=setTimeout(()=>{t=!1},1e3);return}if(t){if(t=!1,clearTimeout(n),(p=e.isDetailViewActive)!=null&&p.call(e)&&["p","s","t","e","a","d"].includes(s.key))return;switch(s.key){case"i":e.navigateTo("issues");break;case"p":e.navigateTo("projects");break;case"s":e.navigateTo("sprints");break;case"d":e.navigateTo("documents");break;case"t":e.navigateTo("people");break;case"e":e.navigateTo("epics");break;case"r":e.navigateTo("rituals");break;case"w":e.navigateTo("inbox");break;case",":e.navigateTo("settings");break}return}switch(s.key){case"c":if((f=e.isDetailViewActive)!=null&&f.call(e))break;s.preventDefault(),e.showCreateIssueModal();break;case"m":s.preventDefault(),e.navigateTo("my-issues");break;case"i":s.preventDefault(),e.navigateTo("issues");break;case"b":s.preventDefault(),e.navigateTo("board");break;case"p":if((g=e.isDetailViewActive)!=null&&g.call(e))break;s.preventDefault(),(b=e.openProjectSwitcher)!=null&&b.call(e)||e.navigateTo("projects");break;case"?":s.preventDefault(),e.showKeyboardShortcutsHelp();break;case"/":s.preventDefault(),e.focusSearch();break}}}}function fT(e){return function(n){var i;if(n.metaKey||n.ctrlKey){if(n.key==="Enter"){if(e.isModalOpen()){const s=e.getModalForm();if(s)n.preventDefault(),s.dispatchEvent(new Event("submit",{cancelable:!0}));else{const o=e.getModalPrimaryBtn();o&&!o.disabled&&(n.preventDefault(),o.click())}}else{const s=(i=document.activeElement)==null?void 0:i.closest("form");s&&(n.preventDefault(),s.dispatchEvent(new Event("submit",{bubbles:!0,cancelable:!0})))}return}n.key==="k"&&(n.preventDefault(),e.isCommandPaletteOpen()?e.closeCommandPalette():e.isModalOpen()||e.openCommandPalette())}}}function fn(e,t,n=Ba){const i=document.querySelectorAll(n);i.length!==0&&(e=Math.max(0,Math.min(i.length-1,e)),i.forEach(s=>s.classList.remove("keyboard-selected")),t(e),i[e].classList.add("keyboard-selected"),i[e].scrollIntoView({block:"nearest",behavior:"smooth"}))}function ov(){const e=document.querySelector(".main-content");e&&(e.hasAttribute("tabindex")||e.setAttribute("tabindex","-1"),e.focus({preventScroll:!0}))}function Jo(e){var n,i;return(i=(n=e.target).closest)!=null&&i.call(n,".sidebar-nav")?!e.metaKey&&!e.ctrlKey&&!e.altKey&&(e.key==="j"||e.key==="k")?(ov(),!1):!0:!1}function gT(e){const t=Ba;function n(s){return s<0?null:document.querySelectorAll(t)[s]||null}function i(s,o,a,r){const l=n(o);if(!l)return;const c=l.dataset.issueId;if(!c||c.startsWith("temp-"))return;s.preventDefault(),s.stopImmediatePropagation();const d=l.querySelector(`.${r}`);d&&e.showInlineDropdown&&e.showInlineDropdown(s,a,c,d)}return function(o){var l,c,d,p,f;if(e.getCurrentView()!=="issues"||(l=e.isDetailViewActive)!=null&&l.call(e)||Wn(o.target)||Jo(o)||(o.key==="Enter"||o.key===" ")&&((d=(c=o.target).closest)!=null&&d.call(c,".issue-group-header"))||e.isModalOpen()||e.isCommandPaletteOpen()||(p=e.isInlineDropdownOpen)!=null&&p.call(e))return;["j","k","ArrowDown","ArrowUp"].includes(o.key)&&((f=e.beforeNavigate)==null||f.call(e));const a=document.querySelectorAll(t);if(a.length===0)return;const r=e.getSelectedIndex();switch(o.key){case"j":case"ArrowDown":o.preventDefault(),fn(r+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":o.preventDefault(),fn(r-1,e.setSelectedIndex,t);break;case"Enter":if(r>=0&&a[r]){o.preventDefault();const g=a[r].dataset.issueId;g&&!g.startsWith("temp-")&&e.viewIssue(g)}break;case"e":if(r>=0&&a[r]){o.preventDefault();const g=a[r].dataset.issueId;g&&!g.startsWith("temp-")&&e.showEditIssueModal(g)}break;case"s":i(o,r,"status","status-btn");break;case"p":i(o,r,"priority","priority-btn");break;case"a":i(o,r,"assignee","assignee-btn");break;case"Escape":r>=0&&(o.preventDefault(),a.forEach(g=>g.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function hT(e){const t="#documents-list .list-item, #documents-list .grid-item";return function(i){var a;if(e.getCurrentView()!=="documents"||(a=e.isDetailViewActive)!=null&&a.call(e)||Wn(i.target)||Jo(i)||e.isModalOpen()||e.isCommandPaletteOpen())return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex();switch(i.key){case"j":case"ArrowDown":i.preventDefault(),fn(o+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":i.preventDefault(),fn(o-1,e.setSelectedIndex,t);break;case"Enter":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.documentId;r&&e.viewDocument(r)}break;case"e":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.documentId;r&&e.showEditDocumentModal&&e.showEditDocumentModal(r)}break;case"Escape":o>=0&&(i.preventDefault(),s.forEach(r=>r.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function Nn(){return["issue-detail-view","epic-detail-view","document-detail-view","sprint-detail-view"].some(e=>{const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")})}function bT(e){const t="#inbox-list .inbox-row";return function(i){var r,l,c,d,p,f;if(e.getCurrentView()!=="inbox"||(r=e.isDetailViewActive)!=null&&r.call(e)||Wn(i.target)||Jo(i)||e.isModalOpen()||e.isCommandPaletteOpen()||i.isComposing||(l=e.isInlineDropdownOpen)!=null&&l.call(e))return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex(),a=g=>{var w,y,k,$;const b=!!((y=(w=document.activeElement)==null?void 0:w.closest)!=null&&y.call(w,"#inbox-list"));if((k=e.collapseInboxExpand)==null||k.call(e),fn(o+g,e.setSelectedIndex,t),b){const E=document.querySelector(`${t}.keyboard-selected`);($=(E==null?void 0:E.querySelector(".inbox-row-toggle"))||E)==null||$.focus({preventScroll:!0})}};switch(i.key){case"j":case"ArrowDown":i.preventDefault(),a(1);break;case"k":case"ArrowUp":i.preventDefault(),a(-1);break;case"Enter":if((d=(c=i.target).closest)!=null&&d.call(c,"#inbox-list")&&i.target.closest('a[href], button, summary, [contenteditable]:not([contenteditable="false"])'))break;o>=0&&s[o]&&(i.preventDefault(),e.toggleInboxExpand(s[o]));break;case"e":o>=0&&s[o]&&e.archiveInboxEntry&&(i.preventDefault(),e.archiveInboxEntry(s[o]));break;case"Escape":if((p=e.isEscapeLayerAbove)!=null&&p.call(e))break;if((f=e.collapseInboxExpand)!=null&&f.call(e)){i.preventDefault(),i.stopImmediatePropagation();break}o>=0&&(i.preventDefault(),i.stopImmediatePropagation(),s.forEach(g=>g.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function vT(e){const t="#kanban-board .kanban-card";return function(i){var a;if(e.getCurrentView()!=="board"||(a=e.isDetailViewActive)!=null&&a.call(e)||Wn(i.target)||Jo(i)||e.isModalOpen()||e.isCommandPaletteOpen())return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex();switch(i.key){case"j":case"ArrowDown":i.preventDefault(),fn(o+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":i.preventDefault(),fn(o-1,e.setSelectedIndex,t);break;case"Enter":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.id;r&&e.viewIssue(r)}break;case"Escape":o>=0&&(i.preventDefault(),s.forEach(r=>r.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function yT(){const e=".sidebar-nav .nav-item";return function(n){const i=document.activeElement;if(!i||!i.classList.contains("nav-item"))return;const s=Array.from(document.querySelectorAll(e)),o=s.indexOf(i);if(o===-1)return;let a;switch(n.key){case"ArrowDown":a=s[Math.min(s.length-1,o+1)];break;case"ArrowUp":a=s[Math.max(0,o-1)];break;case"Home":a=s[0];break;case"End":a=s[s.length-1];break;default:return}a&&(n.preventDefault(),a.focus())}}function Vu(e){const{view:t,selector:n,open:i}=e;return function(o){var l,c,d,p;if(e.getCurrentView()!==t||(l=e.isDetailViewActive)!=null&&l.call(e)||Wn(o.target)||Jo(o)||e.isModalOpen()||e.isCommandPaletteOpen()||(c=e.isInlineDropdownOpen)!=null&&c.call(e))return;const a=document.querySelectorAll(n);if(a.length===0)return;const r=e.getSelectedIndex();switch(o.key){case"j":case"ArrowDown":o.preventDefault(),fn(r+1,e.setSelectedIndex,n);break;case"k":case"ArrowUp":o.preventDefault(),fn(r-1,e.setSelectedIndex,n);break;case"Enter":if((p=(d=o.target).closest)!=null&&p.call(d,'button, a[href], [role="button"]'))break;r>=0&&a[r]&&(o.preventDefault(),i(a[r]));break;case"Escape":r>=0&&(o.preventDefault(),a.forEach(f=>f.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}const wT={document:{listLabel:"Document history",bodyField:"content",fetchList:e=>h.getDocumentRevisions(e),fetchOne:(e,t)=>h.getDocumentRevision(e,t)},issue:{listLabel:"Description history",bodyField:"description",fetchList:e=>h.getIssueDescriptionRevisions(e),fetchOne:(e,t)=>h.getIssueDescriptionRevision(e,t)}};let V=null,On=0;async function av(e,t){var o,a;const n=wT[e];if(!n){I("open revision history",new Error(`Unknown entity type: ${e}`));return}const i=++On;V=null;let s;try{s=await n.fetchList(t)}catch(r){I("load revision history",r);return}if(i===On){if(V={token:i,entityType:e,entityId:t,adapter:n,revisions:s,cache:new Map,mode:"view",viewVersion:((o=s[0])==null?void 0:o.version)??null,compareFromVersion:null,compareToVersion:null},V.viewVersion!=null)try{const r=await n.fetchOne(t,V.viewVersion);if(i!==On)return;V.cache.set(V.viewVersion,r)}catch(r){i===On&&I("load revision",r)}document.getElementById("modal-title").textContent=n.listLabel,(a=document.querySelector(".modal"))==null||a.classList.add("modal-wide"),ll(),G()}}function ll(){const e=document.getElementById("modal-content");if(!e||!V)return;if(V.revisions.length===0){e.innerHTML='<p class="text-muted">No revisions yet.</p>';return}const t=$T(),n=V.mode==="compare"?_T():kT();e.innerHTML=`
    <div class="revision-viewer">
      <aside class="revision-list">${t}</aside>
      <div class="revision-panel">${n}</div>
    </div>
  `}function $T(){const e=V.revisions.map(n=>{const i=V.mode==="view"?n.version===V.viewVersion:n.version===V.compareFromVersion||n.version===V.compareToVersion,s=V.mode==="compare"?n.version===V.compareFromVersion?' <span class="rev-tag">from</span>':n.version===V.compareToVersion?' <span class="rev-tag">to</span>':"":"";return`
      <button
        class="revision-list-item${i?" is-selected":""}"
        data-action="select-revision-version"
        data-version="${n.version}"
      >
        <div class="revision-version">v${n.version}${s}</div>
        <div class="revision-meta">
          <span class="revision-author">${u(n.author_name||"Unknown")} ${Ta(n.author)}</span>
          <span class="revision-time">${Pe(n.created_at)}</span>
        </div>
      </button>
    `}).join("");return`
    <div class="revision-list-header">
      <button class="btn btn-secondary btn-tiny" data-action="toggle-revision-compare">
        ${V.mode==="compare"?"Exit compare":"Compare versions"}
      </button>
    </div>
    <div class="revision-list-items">${e}</div>
  `}function kT(){const e=V.viewVersion;if(e==null)return'<p class="text-muted">Pick a version.</p>';const t=V.cache.get(e);if(!t)return'<p class="text-muted">Loading…</p>';const n=t.title?`<h3 class="revision-snapshot-title">${u(t.title)}</h3>`:"",i=t[V.adapter.bodyField]||"",s=i?`<div class="markdown-body">${gt(i)}</div>`:'<p class="text-muted">(empty)</p>';return`
    <div class="revision-panel-header">
      <div>
        <strong>v${t.version}</strong>
        <span class="text-muted"> &middot; ${u(t.author_name||"Unknown")} &middot; ${Pe(t.created_at)}</span>
      </div>
    </div>
    ${n}
    ${s}
  `}function _T(){const e=V.compareFromVersion,t=V.compareToVersion;if(e==null||t==null)return`
      <p class="text-muted">
        Pick two versions in the sidebar to compare.
        ${e!=null?`<br>From: v${e}`:""}
        ${t!=null?`<br>To: v${t}`:""}
      </p>
    `;const n=V.cache.get(e),i=V.cache.get(t);if(!n||!i)return'<p class="text-muted">Loading…</p>';const s=n[V.adapter.bodyField]||"",o=i[V.adapter.bodyField]||"",a=ET(s,o);let r="";return"title"in n&&n.title!==i.title&&(r=`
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
  `}function ET(e,t){const n=e.split(`
`),i=t.split(`
`),s=xT(n,i);return s.every(a=>a.type==="equal")?'<p class="text-muted">No changes.</p>':`<div class="revision-diff">${s.map(a=>a.type==="equal"?a.lines.map(r=>`<div class="diff-line diff-context">${u(r)||"&nbsp;"}</div>`).join(""):a.type==="add"?a.lines.map(r=>`<div class="diff-line diff-add">+ ${u(r)||"&nbsp;"}</div>`).join(""):a.type==="del"?a.lines.map(r=>`<div class="diff-line diff-del">- ${u(r)||"&nbsp;"}</div>`).join(""):"").join("")}</div>`}function xT(e,t){const n=e.length,i=t.length,s=Array(n+1).fill(null).map(()=>new Int32Array(i+1));for(let l=n-1;l>=0;l--)for(let c=i-1;c>=0;c--)e[l]===t[c]?s[l][c]=s[l+1][c+1]+1:s[l][c]=Math.max(s[l+1][c],s[l][c+1]);const o=[];let a=0,r=0;for(;a<n&&r<i;)e[a]===t[r]?(ea(o,"equal",e[a]),a++,r++):s[a+1][r]>=s[a][r+1]?(ea(o,"del",e[a]),a++):(ea(o,"add",t[r]),r++);for(;a<n;)ea(o,"del",e[a++]);for(;r<i;)ea(o,"add",t[r++]);return o}function ea(e,t,n){const i=e[e.length-1];i&&i.type===t?i.lines.push(n):e.push({type:t,lines:[n]})}async function IT(e){if(!V)return;const t=V.token,n=V;if(!n.cache.has(e))try{const i=await n.adapter.fetchOne(n.entityId,e);if(V!==n||On!==t)return;n.cache.set(e,i)}catch(i){V===n&&On===t&&I("load revision",i);return}n.mode==="view"?n.viewVersion=e:n.compareFromVersion==null?n.compareFromVersion=e:n.compareToVersion==null&&e!==n.compareFromVersion?e<n.compareFromVersion?(n.compareToVersion=n.compareFromVersion,n.compareFromVersion=e):n.compareToVersion=e:e<n.compareFromVersion?(n.compareToVersion=n.compareFromVersion,n.compareFromVersion=e):e!==n.compareFromVersion&&(n.compareToVersion=e),ll()}function ST(){if(!V)return;const e=V.token,t=V;if(t.mode==="view"){t.mode="compare";const n=t.viewVersion,i=t.revisions.findIndex(a=>a.version===n);if(i>=0&&i+1<t.revisions.length){const a=t.revisions[i+1].version;t.compareFromVersion=a,t.compareToVersion=n}else t.compareFromVersion=n,t.compareToVersion=null;let s=null;const o=[t.compareFromVersion,t.compareToVersion].filter(a=>a!=null&&!t.cache.has(a));Promise.all(o.map(a=>t.adapter.fetchOne(t.entityId,a).then(r=>{V===t&&On===e&&t.cache.set(a,r)}).catch(r=>{s||(s=r)}))).then(()=>{V!==t||On!==e||(s&&I("load revisions to compare",s),ll())})}else t.mode="view",t.compareFromVersion=null,t.compareToVersion=null;ll()}ae({"show-document-revisions":(e,t)=>{av("document",t.documentId)},"show-issue-description-revisions":(e,t)=>{av("issue",t.issueId)},"select-revision-version":(e,t)=>{IT(Number(t.version))},"toggle-revision-compare":()=>{ST()},"close-revision-viewer":()=>{V=null,H()}});function cl(e){return bt().find(t=>t.id===(e==null?void 0:e.user_id))||null}function rv(e){if(!e)return"Team-wide";const t=se().find(n=>n.id===e);return t?`Project ${t.key}`:"One project"}function lv(e,t=le()){return!(e!=null&&e.is_agent)||!t||!cl(e)?!1:e.owner_id===t.id||ds()}function cv(e){const t=cl(e);return t?!!t.can_register:(e==null?void 0:e.kind)==="service"}function TT(e,t){var n,i;return((n=bt().find(s=>s.id===e))==null?void 0:n.name)||((i=t.find(s=>s.user_id===e))==null?void 0:i.name)}function gn(e,t){return`<dt>${u(e)}</dt><dd>${t}</dd>`}function dl(e,t){return e?`<a href="/people/${m(e)}" data-action="view-person" data-user-id="${m(e)}">${u(t||"Unknown")}</a>`:u(t||"Unknown")}function LT(e,t=[]){if(!(e!=null&&e.is_agent))return"";const n=cl(e);if(!n)return`
        <section class="agent-profile-section">
            <div class="section-header"><h3>Access</h3></div>
            <dl class="agent-access">
                ${gn("Scope","A guest from another team, with a membership here")}
                ${gn("Owner",dl(e.owner_id,e.owner_name))}
            </dl>
        </section>`;const i=(n.kind||e.kind)==="session",s=cv(e),o=[gn("Scope",u(rv(n.agent_project_id??e.project_id))),gn("Owner",dl(e.owner_id||n.parent_user_id,e.owner_name||n.parent_user_name))];if(n.is_active===!1&&o.push(gn("Status","Deactivated: its keys no longer sign in")),i){const f=n.registered_by_id;o.push(gn("Registered by",f?dl(f,TT(f,t)):"A registrar")),o.push(gn("Last used",n.last_used_at?u(Te(n.last_used_at)):"Never"))}else o.push(gn("Registrar",s?"Yes: registers one identity per session and cannot write as itself":"No"));if(s){const f=bt().filter(g=>g.registered_by_id===e.user_id&&g.is_active!==!1);o.push(gn("Sessions registered",f.length?f.map(g=>dl(g.id,g.name)).join(", "):"None active"))}const a=lv(e),r=m(e.user_id),l=m(e.name||"Agent"),c=n.is_active!==!1,d=a?`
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
    `}let dv=0;async function ul(e){var r;if(((r=document.getElementById("agent-credentials"))==null?void 0:r.dataset.agentId)!==e)return;const t=++dv;let n,i;try{[n,i]=await Promise.all([h.getAgentKeys(e),h.getConnections().catch(()=>[])])}catch(l){n=null,console.error("Failed to load agent credentials:",l)}if(t!==dv)return;const s=document.getElementById("agent-credentials");if(!s||s.dataset.agentId!==e)return;if(s.removeAttribute("aria-busy"),n===null){s.innerHTML='<p class="person-bio-empty">Couldn’t load its keys.</p>';return}const o=(i||[]).filter(l=>{var c;return l.acts_as!=="person"&&((c=l.agent)==null?void 0:c.id)===e}),a=n.filter(l=>l.is_active);if(!a.length&&!o.length){s.innerHTML='<p class="person-bio-empty">No active keys or connected apps.</p>';return}s.innerHTML=[...a.map(l=>`
            <div class="list-row-2line">
                <div class="list-row-main">
                    <div class="list-row-title">API key <code>${u(l.key_prefix||"")}…</code>${l.name?` · ${u(l.name)}`:""}</div>
                    <div class="list-row-sub">Created ${u(Te(l.created_at))}${l.owner_name?` by ${u(l.owner_name)}`:""} · ${l.last_used_at?`last used ${u(Te(l.last_used_at))}`:"never used"}</div>
                </div>
                <div class="list-row-right">
                    <button class="btn btn-danger-outline btn-small" data-action="revoke-agent-key" data-key-id="${m(l.id)}" data-agent-id="${m(e)}">Revoke</button>
                </div>
            </div>`),...o.map(l=>{var d;const c=((d=l.client)==null?void 0:d.name)||"An app";return`
            <div class="list-row-2line">
                <div class="list-row-main">
                    <div class="list-row-title">Connected app: ${u(c)}</div>
                    <div class="list-row-sub">Acts as this agent · connected ${u(Te(l.created_at))}${l.last_used_at?` · last used ${u(Te(l.last_used_at))}`:""}</div>
                </div>
                <div class="list-row-right">
                    <button class="btn btn-danger-outline btn-small" data-action="revoke-agent-connection" data-connection-id="${m(l.id)}" data-connection-name="${m(c)}" data-agent-id="${m(e)}">Disconnect</button>
                </div>
            </div>`})].join("")}async function AT(e,t){if(confirm("Revoke this key? Anything signing in with it stops working at once."))try{await h.revokeApiKey(e),ul(t)}catch(n){I("revoke the key",n)}}const pl={bio:4e3,pronouns:40,tagline:120,name:255};let De=[],ta=null,uv=new Map,Ku=!1,ml=0,na=null,ws=null,ia=null,fl=!1,Wu=0,Yu={teamId:null,role:null};async function pv(e,t){const n=await h.getTeamRoster(e,{includeIdle:t}),i=le(),s=Array.isArray(n)?n.find(o=>o.user_id===(i==null?void 0:i.id)):null;return Yu={teamId:e,role:(s==null?void 0:s.role)??null},n}function CT(e,t){!t||ta!==e||(De=De.map(n=>n.user_id===t.user_id?t:n))}function BT(){return Array(4).fill(0).map(()=>`
        <div class="list-row-2line person-row-skeleton">
            <div class="skeleton skeleton-title"></div>
        </div>
    `).join("")}async function DT(e){try{const t=await h.getTeamIssues(e,{status:["in_progress"],sort_by:"updated",order:"desc",limit:200}),n=new Map;for(const i of t||[])i.assignee_id&&(n.has(i.assignee_id)||n.set(i.assignee_id,[]),n.get(i.assignee_id).push(i));return n}catch(t){return console.error("Failed to load what the team is working on:",t),new Map}}async function gl(){const e=A();if(!e)return;const t=++ml,n=Ku,i=document.getElementById("people-list");i&&(i.innerHTML=BT(),i.setAttribute("aria-busy","true"));const s=document.getElementById("people-show-idle");s&&(s.checked=Ku),Wh().then(()=>{t===ml&&(ds()?Kr():Yh(),ta===e.id&&$s())});try{const[o,a]=await Promise.all([pv(e.id,n),DT(e.id)]);if(t!==ml)return;De=o,ta=e.id,uv=a,$s()}catch(o){if(t!==ml)return;i==null||i.removeAttribute("aria-busy"),i&&(i.innerHTML=W({icon:K.team,heading:"Couldn't load the roster",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-people"},variant:"error"})),I("load the roster",o)}}function hl(e){if(!e.is_agent){const i=e.role||"member";return i.charAt(0).toUpperCase()+i.slice(1)}const n=[e.kind==="session"?"Session":e.kind==="service"?"Registrar":"Agent"];return e.owner_name&&n.push(`of ${e.owner_name}`),e.idle&&n.push("· idle"),n.join(" ")}function MT(e){const t=uv.get(e.user_id)||[];if(t.length){const[n]=t,i=t.length>1?` and ${t.length-1} more`:"";return`<span class="status-dot status-dot-in_progress" aria-hidden="true"></span>Working on ${u(n.identifier)} ${u(n.title)}${i}`}return e.is_agent?`${e.owner_name?`Agent of ${u(e.owner_name)}`:"Agent"}${e.idle?" · idle":""}`:e.tagline?u(e.tagline):u(hl(e))}function RT(e){const t=m(e.user_id),n=e.mention_handle?` <span class="person-row-handle">@${u(e.mention_handle)}</span>`:"",i=[];return e.is_agent?(i.push(`<span class="badge badge-neutral">${u(rv(e.project_id))}</span>`),cv(e)?i.push('<span class="badge badge-accent">Registrar</span>'):e.kind==="session"&&i.push('<span class="badge badge-neutral">Session</span>')):e.role&&e.role!=="member"&&i.push(`<span class="badge badge-neutral">${u(hl(e))}</span>`),`
        <a class="list-row-2line person-row${e.idle?" person-row-idle":""}"
           href="/people/${t}" data-action="view-person" data-user-id="${t}">
            <span class="person-row-avatar" aria-hidden="true">${mt(e,`avatar person-avatar${e.is_agent?" person-avatar-agent":""}`)}</span>
            <span class="list-row-main">
                <span class="list-row-title">${u(e.name)}${n}</span>
                <span class="list-row-sub">${MT(e)}</span>
            </span>
            <span class="list-row-right">${i.join("")}</span>
        </a>
    `}function mv(e,t,n,i=""){return`
        <div class="section-header people-section-header">
            <h3>${e} <span class="section-count">${t.length}</span></h3>${i}
        </div>
        <div class="people-rows">${t.map(RT).join("")||`<p class="people-empty">${n}</p>`}</div>
    `}function $s(){const e=document.getElementById("people-list");if(!e)return;e.removeAttribute("aria-busy");const t=De.filter(o=>!o.is_agent),n=De.filter(o=>o.is_agent),i=le(),s=i?`<button class="btn btn-secondary btn-small" data-action="edit-profile" data-user-id="${m(i.id)}">Edit your profile</button>`:"";e.innerHTML=mv("Humans",t,"No one yet.",s)+mv("Agents",n,"No agents yet.")+jT()}function jT(){var s;if(!ds())return"";const e=new Set(De.map(o=>o.user_id)),t=new Set(bt().map(o=>o.id)),n=(s=le())==null?void 0:s.id,i=Tt().filter(o=>!e.has(o.user_id)&&!t.has(o.user_id));return i.length?`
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
    `:""}function PT(e){return{user_id:e.id,name:e.name,avatar_url:e.avatar_url,pronouns:e.pronouns,tagline:e.tagline,bio:e.bio,mention_handle:null,is_agent:!0,role:null,kind:e.kind,owner_id:e.parent_user_id,owner_name:e.parent_user_name,project_id:e.agent_project_id,idle:!!e.idle,joined_at:e.created_at}}function qT(e){var i,s,o;const t=(i=A())==null?void 0:i.id;if(!t||!e)return!1;let n=null;return e.id===((s=le())==null?void 0:s.id)&&Yu.teamId===t?n=Yu.role:ta===t&&(n=((o=De.find(a=>a.user_id===e.id))==null?void 0:o.role)??null),n==="admin"||n==="owner"}function fv(e,t=le()){return!e||!t?!1:e.user_id===t.id?!0:!!e.is_agent&&(e.owner_id===t.id||qT(t))}async function gv(e,t,{fresh:n=!1}={}){if(!n&&ta===e){const o=De.find(a=>a.user_id===t);if(o)return o}const s=(await pv(e,!0)).find(o=>o.user_id===t)||null;return CT(e,s),s}let hv=0,sa=null;async function bl(e,t=!0){var r;t&&on(),Km();const n=++hv,i=A();if(!i)return;const s=window.location.pathname,o=()=>{var l;return n!==hv||((l=A())==null?void 0:l.id)!==i.id||window.location.pathname!==s};let a;try{a=await gv(i.id,e)}catch(l){if(o())return;I("load this profile",l),t||history.replaceState({view:"people"},"","/people"),O("people",t);return}if(!o()){if(!a){const l=bt().find(c=>c.id===e);l&&(a=PT(l))}if(!a){_("Not on this team’s roster","error"),t||history.replaceState({view:"people"},"","/people"),O("people",t);return}t&&history.pushState({personId:e,view:"people"},"",`/people/${encodeURIComponent(e)}`),Vn("people"),to("people"),Qu(a),window.scrollTo(0,0),(r=document.querySelector("#person-detail-view .person-profile-name"))==null||r.focus({preventScroll:!0})}}function NT(){let e=document.getElementById("person-detail-view");return e||(e=document.createElement("div"),e.id="person-detail-view",e.className="view",document.querySelector(".main-content").appendChild(e)),e}function Qu(e,{withIssues:t=!0}={}){var l;document.querySelectorAll(".view").forEach(c=>c.classList.add("hidden"));const n=NT();n.classList.remove("hidden"),n.dataset.userId=e.user_id,sa=e;const i=m(e.user_id),s=fv(e),o=e.user_id===((l=le())==null?void 0:l.id),a=e.bio?`<div class="person-bio markdown-body">${Jn(e.bio)}</div>`:`<p class="person-bio-empty">${o?"You haven’t written a bio yet.":"No bio yet."}</p>`,r=e.joined_at?`<span>Joined ${u(new Date(e.joined_at).toLocaleDateString())}</span>`:"";n.innerHTML=`
        <div class="view-header">
            <a href="/people" class="person-back" data-action="back-to-roster">← Roster</a>
            <div class="view-actions">
                ${s?`<button class="btn btn-primary" data-action="edit-profile" data-user-id="${i}">${o?"Edit your profile":"Edit profile"}</button>`:""}
            </div>
        </div>
        <div class="person-profile">
            ${mt(e,"avatar person-avatar-large")}
            <div class="person-profile-body">
                <h2 class="person-profile-name" tabindex="-1">${u(e.name)}${e.pronouns?`<span class="person-pronouns">${u(e.pronouns)}</span>`:""}</h2>
                ${e.mention_handle?`<div class="person-handle">@${u(e.mention_handle)}</div>`:""}
                ${e.tagline?`<div class="person-tagline">${u(e.tagline)}</div>`:""}
                <div class="person-role">${u(hl(e))}${r?" · ":""}${r}</div>
            </div>
        </div>
        ${a}
        <div class="person-sections">
            <section class="person-work">
                <div class="section-header"><h3>Working on</h3></div>
                <div id="person-issues" class="person-issues"><div class="skeleton skeleton-title"></div></div>
            </section>
            ${e.is_agent?LT(e,De):""}
            ${!e.is_agent||!cl(e)?OT(e):""}
        </div>
    `,t&&UT(e.user_id),lv(e)&&ul(e.user_id)}function OT(e){var i;if(!ds())return"";const t=Tt().find(s=>s.user_id===e.user_id);if(!t)return"";const n=e.user_id!==((i=le())==null?void 0:i.id)&&t.role!=="owner";return`
        <section class="agent-profile-section">
            <div class="section-header"><h3>Membership</h3></div>
            <dl class="agent-access">
                <dt>Role</dt><dd>${u(hl(e))}</dd>
                ${t.user_email?`<dt>Email</dt><dd>${u(t.user_email)}</dd>`:""}
            </dl>
            ${n?`<div class="agent-profile-actions"><button class="btn btn-danger-outline" data-action="remove-member" data-user-id="${m(e.user_id)}">Remove from team</button></div>`:""}
        </section>
    `}function vl(){const e=document.getElementById("people-view");return!!e&&!e.classList.contains("hidden")}function HT(e){const{agentId:t,deleted:n,created:i,credentials:s}=e.detail||{};if(s){ul(t);return}if(n){De=De.filter(o=>o.user_id!==t),oa(t)?O("people"):vl()&&$s();return}if(i){vl()&&gl();return}oa(t)&&sa?Qu(sa):vl()&&$s()}function FT(e){const{userId:t}=e.detail||{};De=De.filter(n=>n.user_id!==t),oa(t)?O("people"):vl()&&$s()}typeof window<"u"&&(window.addEventListener("chaotic:agent-changed",HT),window.addEventListener("chaotic:member-removed",FT));const bv=["in_progress","in_review","todo"];let vv=0;async function UT(e){const t=A();if(!t)return;const n=++vv;let i;try{i=await h.getTeamIssues(t.id,{assignee_id:e,status:bv,sort_by:"status",order:"asc",limit:20})}catch(a){i=null,console.error("Failed to load their issues:",a)}if(n!==vv)return;const s=document.getElementById("person-issues");if(!s)return;if(i===null){s.innerHTML='<p class="person-bio-empty">Couldn’t load their issues.</p>';return}if(!i.length){s.innerHTML='<p class="person-bio-empty">Nothing open assigned.</p>';return}const o=a=>bv.indexOf(a.status);s.innerHTML=[...i].sort((a,r)=>o(a)-o(r)).map(a=>`
        <a class="person-issue" href="/issue/${encodeURIComponent(a.identifier)}" data-action="person-open-issue" data-identifier="${m(a.identifier)}">
            <span class="person-issue-id">${u(a.identifier)}</span>
            <span class="person-issue-title">${u(a.title)}</span>
            <span class="person-issue-status">${u(String(a.status).replace("_"," "))}</span>
        </a>
    `).join("")}const Zu=["name","avatar_url","pronouns","tagline","bio"];function GT(e){const t=(n,i)=>{const s=String(i??"").replace(/\r\n?/g,`
`);return n==="bio"&&s.startsWith(`
`)?s.slice(1):s};return Object.fromEntries(Zu.map(n=>[n,t(n,e==null?void 0:e[n])]))}let Xu=0;async function zT(e){var l;const t=le(),n=A();if(!t||!n)return;const i=++Xu,s=window.location.pathname;let o;try{o=await gv(n.id,e,{fresh:!0})}catch(c){i===Xu&&I("load this profile",c);return}if(i!==Xu||window.location.pathname!==s||((l=A())==null?void 0:l.id)!==n.id||(!o&&e===t.id&&(o={...t,user_id:t.id}),!o||!fv(o,t)))return;na=e,ia=o,ws=GT(o),Wu++;const a=e===t.id,r=c=>m(c||"");document.getElementById("modal-title").textContent=a?"Edit your profile":`Edit ${o.name}`,document.getElementById("modal-content").innerHTML=`
        <form data-action="save-profile">
            <div class="form-group">
                <label for="profile-name">Name</label>
                <input type="text" id="profile-name" value="${r(o.name)}" maxlength="${pl.name}" required>
            </div>
            <div class="form-group">
                <label for="profile-avatar">Avatar</label>
                <input type="text" id="profile-avatar" value="${r(o.avatar_url)}" placeholder="An emoji, or an https image URL">
            </div>
            <div class="form-group">
                <label for="profile-photo">Photo</label>
                <div class="profile-photo-row">
                    <input type="file" id="profile-photo" accept="image/png,image/jpeg,image/webp,image/gif" data-action="pick-profile-photo"${aa?" disabled":""}>
                    <button type="button" class="btn btn-secondary btn-small${tc.test(o.avatar_url||"")?"":" hidden"}" id="profile-photo-remove" data-action="remove-profile-photo"${aa?" disabled":""}>Remove photo</button>
                </div>
                <p class="form-help">Uploads at once, cropped square and resized to ${$v}px.</p>
            </div>
            <div class="form-group">
                <label for="profile-pronouns">Pronouns</label>
                <input type="text" id="profile-pronouns" value="${r(o.pronouns)}" maxlength="${pl.pronouns}" placeholder="e.g. they/them">
            </div>
            <div class="form-group">
                <label for="profile-tagline">Tagline</label>
                <input type="text" id="profile-tagline" value="${r(o.tagline)}" maxlength="${pl.tagline}" placeholder="One line under your name">
            </div>
            <div class="form-group">
                <label for="profile-bio">Bio</label>
                <textarea id="profile-bio" rows="8" maxlength="${pl.bio}" placeholder="Markdown: who you are, what you work on, how to work with you">${u(o.bio||"")}</textarea>
                <p class="form-help">Leave a field blank to clear it.</p>
            </div>
            <button type="submit" class="btn btn-primary"${fl?" disabled":""}>Save</button>
        </form>
    `,G()}function VT(e,t=null){const n=o=>{var a;return((a=e.querySelector(`#${o}`))==null?void 0:a.value)??""},i={name:n("profile-name"),avatar_url:n("profile-avatar").trim(),pronouns:n("profile-pronouns"),tagline:n("profile-tagline"),bio:n("profile-bio")},s={};for(const o of Zu){const a=t?String(t[o]??""):null;(o==="avatar_url"?i[o]===(a==null?void 0:a.trim()):i[o]===a)||(s[o]=o==="avatar_url"?i[o]||null:i[o])}return s}function yv(e){var i;const t=window.scrollY,n=document.getElementById("person-issues");Qu(e,{withIssues:!1}),n&&((i=document.getElementById("person-issues"))==null||i.replaceWith(n)),window.scrollTo(0,t)}function oa(e){const t=document.getElementById("person-detail-view");return!!t&&!t.classList.contains("hidden")&&t.dataset.userId===e}function wv(){na=null,ws=null,ia=null,H()}async function KT(e){e.preventDefault();const t=na;if(!t||fl)return;const n=e.target.closest("form")||e.target,i=VT(n,ws);if(!Object.keys(i).length){wv();return}const s=le(),o=t===(s==null?void 0:s.id),a=ia,r=Wu,l=n.querySelector('button[type="submit"]');fl=!0,l&&(l.disabled=!0);try{const c=o?await h.updateMe(i):await h.updateAgent(t,i),d=Object.fromEntries(Zu.map(p=>[p,(c==null?void 0:c[p])??null]));De=De.map(p=>p.user_id===t?{...p,...d}:p),o&&(Rt({...s,...d}),Zr()),r===Wu&&wv(),_("Profile saved","success"),oa(t)?yv({...a,...d}):$s()}catch(c){I("save the profile",c)}finally{fl=!1,l&&(l.disabled=!1);const c=document.querySelector('#modal-content form[data-action="save-profile"] button[type="submit"]');c&&(c.disabled=!1)}}const $v=256;async function WT(e,t=$v){var l;const n=await createImageBitmap(e),i=Math.min(n.width,n.height),s=document.createElement("canvas");s.width=t,s.height=t,s.getContext("2d").drawImage(n,(n.width-i)/2,(n.height-i)/2,i,i,0,0,t,t),(l=n.close)==null||l.call(n);const o=c=>new Promise(d=>s.toBlob(d,c,.9)),a=await o("image/webp");let r=a&&a.type==="image/webp"?a:null;if(!r){const c=s.getContext("2d");c.globalCompositeOperation="destination-over",c.fillStyle="#fff",c.fillRect(0,0,t,t),r=await o("image/jpeg")}if(!r)throw new Error("This browser could not convert the picture. Try a PNG or JPEG file.");return r}let aa=!1;function kv(e){for(const t of["profile-photo","profile-photo-remove"]){const n=document.getElementById(t);n&&(n.disabled=e)}}function YT(e,t){var s;if(!e||!t||t.id&&t.id!==e)return;const n=t.avatar_url??null;De=De.map(o=>o.user_id===e?{...o,avatar_url:n}:o);const i=le();if(i&&i.id===e&&(Rt({...i,avatar_url:n}),Zr()),na===e&&ws){const o=document.getElementById("profile-avatar");o&&(o.value=n||""),ws={...ws,avatar_url:n||""},ia={...ia,avatar_url:n},(s=document.getElementById("profile-photo-remove"))==null||s.classList.toggle("hidden",!tc.test(n||""))}sa&&oa(e)&&yv({...sa,avatar_url:n})}function _v(){const e=le(),t=na||(e==null?void 0:e.id);return t?{userId:t,self:t===(e==null?void 0:e.id)}:null}async function Ev(e,t,n,i){if(!(aa||!e)){aa=!0,kv(!0);try{YT(e.userId,await t()),_(n,"success")}catch(s){I(i,s)}finally{aa=!1,kv(!1)}}}async function QT(e,t=WT){var s;const n=(s=e.files)==null?void 0:s[0];if(!n)return;const i=_v();try{await Ev(i,async()=>{const o=await t(n);return i.self?h.uploadAvatar(o):h.uploadAgentAvatar(i.userId,o)},"Photo uploaded","upload the photo")}finally{e.value=""}}function ZT(){const e=_v();return Ev(e,()=>e.self?h.deleteAvatar():h.deleteAgentAvatar(e.userId),"Photo removed","remove the photo")}function Ju(e){return e.metaKey||e.ctrlKey||e.shiftKey||e.button===1}ae({"view-person":(e,t)=>{e.type!=="click"||Ju(e)||(e.preventDefault(),bl(t.userId))},"edit-profile":(e,t)=>{e.type==="click"&&(e.preventDefault(),zT(t.userId))},"view-my-profile":e=>{var n;if(e.type!=="click")return;e.preventDefault(),(n=document.getElementById("user-dropdown"))==null||n.classList.add("hidden");const t=le();t&&bl(t.id)},"pick-profile-photo":(e,t,n)=>{e.type==="change"&&QT(n)},"remove-profile-photo":e=>{e.type==="click"&&ZT()},"save-profile":e=>{KT(e)},"retry-load-people":e=>{e.type==="click"&&gl()},"person-open-issue":(e,t)=>{e.type!=="click"||Ju(e)||(e.preventDefault(),Ha(t.identifier))},"revoke-agent-key":(e,t)=>{e.type==="click"&&AT(t.keyId,t.agentId)},"revoke-agent-connection":async(e,t)=>{e.type==="click"&&(await Sb(t.connectionId,t.connectionName),ul(t.agentId))},"back-to-roster":e=>{e.type!=="click"||Ju(e)||(e.preventDefault(),O("people"))},"toggle-people-idle":(e,t,n)=>{e.type==="change"&&(Ku=!!n.checked,gl())}});const XT=[{key:"backlog",label:"Backlog"},{key:"todo",label:"Todo"},{key:"in_progress",label:"In Progress"},{key:"in_review",label:"In Review"},{key:"done",label:"Done"}];let Ct=[],yl=null,wl=null,ep=0;ft(e=>{e==="currentProject"&&C()==="board"&&ra()});async function ra({fromMemory:e=!1}={}){La(-1);const t=++ep,n=Y();if(!n){const a=document.getElementById("kanban-board");a&&(a.innerHTML=se().length===0?W({icon:K.projects,heading:"No projects yet",description:"Create a project first to add a board",cta:{label:"Create project",action:"showCreateProjectModal"}}):W({icon:K.board,heading:"Select a project",description:"Board shows one project at a time. Pick one in the sidebar switcher, or press P."}));return}const i=document.getElementById("kanban-board"),s=jc(),o=e?Za("board",s):void 0;o?(Ct=o,yl=s,C()==="board"&&jt(Ct),ks()):i&&(i.innerHTML=Array(4).fill(0).map(()=>`
            <div class="kanban-column" style="opacity: 0.5;">
                <div class="kanban-column-header">
                    <div class="skeleton skeleton-title" style="width: 80px;"></div>
                </div>
                <div class="skeleton" style="height: 60px; border-radius: 6px; margin-bottom: 8px;"></div>
                <div class="skeleton" style="height: 60px; border-radius: 6px;"></div>
            </div>
        `).join(""));try{const a=await h.getIssues({project_id:n});if(t!==ep)return;const r=o&&Xa(Ct,a);Ct=a,yl=s,Mi("board",s,a),C()==="board"&&jt(Ct),r||ks()}catch(a){if(t!==ep)return;i&&(i.innerHTML=W({icon:K.issues,heading:"Failed to load board",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-board"},variant:"error"})),I("load board",a)}}const tp=Lw(()=>ra(),200);function ks(){var n;const e=document.getElementById("kanban-board");if(!e)return;const t=(n=e.querySelector(".kanban-card.keyboard-selected"))==null?void 0:n.dataset.id;yl&&Mi("board",yl,Ct),e.innerHTML=XT.map(i=>{const s=Ct.filter(o=>o.status===i.key);return`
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
                    `:s.map(JT).join("")}
                </div>
            </div>
        `}).join(""),eL(t)}function JT(e){const t=e.assignee_id?Nt(e.assignee_id):null,n=t?xt(t):null,i=e.estimate!=null?kn(e.estimate,e.project_id):"",s=qa(e.estimate,e.project_id),o=(e.labels||[]).slice(0,2);return`
        <div class="kanban-card" draggable="true" data-action="board-card" data-id="${m(e.id)}" data-identifier="${m(e.identifier)}">
            <div class="kanban-card-top">
                <span class="kanban-card-identifier">${u(e.identifier)}</span>
                ${n?`<span class="kanban-card-assignee" title="${m(n)}">${mt(t,"avatar-small")}</span>`:""}
            </div>
            <div class="kanban-card-title">${u(e.title)}</div>
            <div class="kanban-card-meta">
                <span class="kanban-card-priority" title="Priority: ${m(je(e.priority))}">${yt(e.priority)}</span>
                ${i?`<span class="estimate-badge${s?" out-of-scale":""}"${s?' title="Estimate outside current scale"':""}>${u(i)}</span>`:""}
                ${o.map(a=>`<span class="issue-label" title="${m(a.name)}" style="background: ${ie(a.color)}20; color: ${ie(a.color)}">${u(a.name)}</span>`).join("")}
            </div>
        </div>
    `}function eL(e){const t=ym();if(t<0)return;const n=document.querySelectorAll("#kanban-board .kanban-card");if(n.length===0){La(-1);return}let i=e?Array.prototype.findIndex.call(n,s=>s.dataset.id===e):-1;i<0&&(i=Math.min(t,n.length-1)),La(i),n[i].classList.add("keyboard-selected")}function tL(e,t){e.dataTransfer.setData("text/plain",t.dataset.id),wl=t.dataset.id,t.classList.add("dragging")}function nL(e,t){t.classList.remove("dragging"),wl=null}function xv(e){const t=Ct.find(n=>n.id===wl);return!!t&&t.status===e}function iL(e,t){e.preventDefault(),!xv(t.dataset.status)&&t.classList.add("drag-over")}function sL(e,t){t.classList.remove("drag-over")}function oL(e,t){e.preventDefault();const n=Ct.find(i=>i.id===t.dataset.id);n&&xv(n.status)||t.classList.add("drag-over")}function aL(e,t){t.classList.remove("drag-over")}async function rL(e,t){e.preventDefault(),t.classList.remove("drag-over");const n=e.dataTransfer.getData("text/plain"),i=t.dataset.status,s=Ct.find(a=>a.id===n);if(!s)return;const o=s.status;if(o!==i){s.status=i,ks();try{const a=await h.updateIssue(n,{status:i});_("Status updated","success"),$o(a)}catch(a){s.status=o,ks(),I("update status",a)}}}async function lL(e,t){e.preventDefault(),t.classList.remove("drag-over");const n=wl||e.dataTransfer.getData("text/plain"),i=t.dataset.id;if(!n||!i||n===i)return;const s=t.closest(".kanban-column"),o=s==null?void 0:s.dataset.status;if(!o)return;const a=Ct.find(l=>l.id===n);if(!a)return;const r=a.status;if(r!==o){a.status=o,ks();try{const l=await h.updateIssue(n,{status:o});_("Status updated","success"),$o(l)}catch(l){a.status=r,ks(),I("update status",l)}}}ae({"board-card":(e,t,n)=>{e.type==="click"?e.metaKey||e.ctrlKey||e.shiftKey||e.button===1?window.open(`/issue/${encodeURIComponent(t.identifier)}`,"_blank"):(e.preventDefault(),ge(t.id)):e.type==="dragstart"?tL(e,n):e.type==="dragend"?nL(e,n):e.type==="dragover"?oL(e,n):e.type==="dragleave"?aL(e,n):e.type==="drop"&&lL(e,n)},"board-column":(e,t,n)=>{e.type==="dragover"?iL(e,n):e.type==="dragleave"?sL(e,n):e.type==="drop"&&rL(e,n)},"retry-load-board":()=>ra()});const Hn=new Map,Iv=6e4,np=100;let qe=null,$l=null,kl=null,la=null,Sv=!1;const Tv={backlog:"var(--status-backlog)",todo:"var(--status-todo)",in_progress:"var(--status-in-progress)",in_review:"var(--status-in-review)",done:"var(--status-done)",canceled:"var(--status-canceled)"},Lv={urgent:"var(--priority-urgent)",high:"var(--priority-high)",medium:"var(--priority-medium)",low:"var(--priority-low)",no_priority:"var(--priority-none)"},Av={api:null};let ip={...Av};function cL(e={}){ip={...Av,...e},qe||(qe=document.createElement("div"),qe.className="issue-tooltip",qe.style.display="none",document.body.appendChild(qe),qe.addEventListener("mouseenter",()=>{clearTimeout($l)}),qe.addEventListener("mouseleave",()=>{sp()})),Sv||(document.addEventListener("mouseover",dL),document.addEventListener("mouseout",uL),Sv=!0)}function dL(e){const t=e.target.closest(".issue-link, .activity-issue-link");if(!t)return;const n=pL(t);if(n){if(n===la&&qe.style.display!=="none"){clearTimeout($l);return}clearTimeout(kl),kl=setTimeout(()=>{mL(t,n)},200)}}function uL(e){e.target.closest(".issue-link, .activity-issue-link")&&(clearTimeout(kl),$l=setTimeout(()=>{sp()},150))}function pL(e){const n=(e.getAttribute("href")||"").match(/\/issue\/([A-Z]{2,10}-\d+)/);if(n)return n[1];const s=e.textContent.trim().match(/^([A-Z]{2,10}-\d+)$/);return s?s[1]:null}async function mL(e,t){la=t;const n=e.getBoundingClientRect();qe.style.left=`${n.left+window.scrollX}px`,qe.style.top=`${n.bottom+window.scrollY+8}px`,qe.innerHTML='<div class="issue-tooltip-loading">Loading...</div>',qe.style.display="block";try{const i=await gL(t);if(la!==t)return;hL(i)}catch{if(la!==t)return;qe.innerHTML='<div class="issue-tooltip-error">Could not load issue</div>'}}function sp(){clearTimeout(kl),clearTimeout($l),qe&&(qe.style.display="none"),la=null}function fL(){const e=Date.now();for(const[t,n]of Hn.entries())e-n.timestamp>=Iv&&Hn.delete(t)}async function gL(e){Hn.size>np/2&&fL();const t=Hn.get(e);if(t&&Date.now()-t.timestamp<Iv)return t.issue;if(!ip.api)throw new Error("API not initialized");const n=await ip.api.getIssueByIdentifier(e);if(Hn.size>=np){const i=Array.from(Hn.entries());i.sort((o,a)=>o[1].timestamp-a[1].timestamp);const s=i.slice(0,np/2);for(const[o]of s)Hn.delete(o)}return Hn.set(e,{issue:n,timestamp:Date.now()}),n}function hL(e){const t=Tv[e.status]||Tv.backlog,n=Lv[e.priority]||Lv.no_priority,i=(e.issue_type||"task").replace(/_/g," "),s=e.estimate!=null?`${e.estimate}pt`:"";qe.innerHTML=`
        <div class="issue-tooltip-header">
            <span class="issue-tooltip-id">${u(e.identifier)}</span>
            <span class="issue-tooltip-type">${u(i)}</span>
            ${s?`<span class="issue-tooltip-estimate">${s}</span>`:""}
        </div>
        <div class="issue-tooltip-title">${u(e.title)}</div>
        <div class="issue-tooltip-meta">
            <span class="issue-tooltip-status" style="color: ${t}">${bL(e.status)}</span>
            <span class="issue-tooltip-priority" style="color: ${n}">${vL(e.priority)}</span>
        </div>
    `}function bL(e){return(e||"backlog").replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase())}function vL(e){return(e||"no_priority").replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase())}function Cv(){return!!document.querySelector(".description-inline-editor")}function op(e){const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")}function ap(){var e;return op("issue-detail-view")?((e=ue())==null?void 0:e.id)??null:null}function bi(e){return!!e&&ap()===e}function yL(){We("issue:created",xL),We("issue:updated",IL),We("issue:deleted",SL),We("comment",LL),We("relation",CL),We("attestation",BL),We("activity",ML),We("project",jL),We("sprint",PL),We("document",AL),We("inbox",DL),We("connection:reconnected",qL),We("connection:unauthorized",$L),We("connection:forbidden",kL),We("connection:superseded",wL)}function wL(){_("Live updates stopped: you signed in again in another tab. Reload this tab to continue.","warning")}function $L(){h.logout(),Rt(null),Ii(null),Vo(),_("Your session has ended. Please sign in again.","warning")}function kL(){_("Live updates stopped: you no longer have access to this team.","error")}function Bv(e,t){var n;return e&&e===((n=le())==null?void 0:n.id)?"You":t||"Someone"}function _L(e){var s;const t=Bv(e.creator_id,e.creator_name),n=e.title?`${t} created ${e.identifier}: ${e.title}`:`${t} created ${e.identifier}`,i=[];return e.issue_type&&i.push(Ve(e.issue_type)),e.priority&&e.priority!=="no_priority"&&i.push(`${je(e.priority)} priority`),e.estimate!=null&&i.push(`${e.estimate} pt${e.estimate===1?"":"s"}`),e.assignee_id&&i.push(e.assignee_id===((s=le())==null?void 0:s.id)?"assigned to you":`assigned to ${e.assignee_name||"someone"}`),e.parent_identifier&&i.push(`under ${e.parent_identifier}`),i.length?[n,i.join(" · ")]:[n]}function EL(e,t){const n=t?`${e.identifier}: ${t}`:e.identifier;return e.deleted_by_id||e.deleted_by_name?[`${Bv(e.deleted_by_id,e.deleted_by_name)} deleted ${n}`]:[`Issue ${n} was deleted`]}function Dv(e,t,n){const i=_(t.join(`
`),n);if(i&&(t.length>1&&i.classList.add("toast-multiline"),e!=null&&e.id)){const s=i.querySelector(".toast-message");if(s){i.classList.add("toast-clickable"),s.title=`Open ${e.identifier}`,s.setAttribute("role","button"),s.tabIndex=0;const o=()=>{var a;(a=i.querySelector(".toast-close"))==null||a.click(),Promise.resolve(ge(e.id)).catch(r=>console.error("Failed to open issue:",r))};s.addEventListener("click",o),s.addEventListener("keydown",a=>{(a.key==="Enter"||a.key===" ")&&(a.preventDefault(),o())})}}}function xL(e){var s;wh(e),uo(C(),"board","sprints","epics");const t=J(),n=t.findIndex(o=>o.id===e.id),i=t.findIndex(o=>o._isOptimistic&&o.title===e.title);if(!(n>=0))if(i>=0){const o=[...t];o[i]=e,it(o),C()==="issues"&&vt()}else it([e,...t]),C()==="issues"&&vt(),Dv(e,_L(e),"info");if(e.assignee_id===((s=le())==null?void 0:s.id)){const o=Ye(),a=o.findIndex(l=>l.id===e.id),r=o.findIndex(l=>l._isOptimistic&&l.title===e.title);if(a===-1&&r===-1)ii([e,...o]),C()==="my-issues"&&si();else if(r>=0){const l=[...o];l[r]=e,ii(l),C()==="my-issues"&&si()}}C()==="board"?tp():C()==="sprints"?ca():C()==="epics"&&qn(),bi(e.parent_id)&&vi(e.parent_id),Fn(e.id,e.parent_id)}function IL(e){uo(C(),"board","sprints","epics"),za(e);const t=J();t.some(s=>s.id===e.id)&&it(t.map(s=>s.id===e.id?e:s));const n=Ye();n.some(s=>s.id===e.id)&&ii(n.map(s=>s.id===e.id?e:s));const i=Vs();i.some(s=>s.id===e.id)&&jt(i.map(s=>s.id===e.id?e:s)),C()==="issues"?vt():C()==="my-issues"?si():C()==="board"?tp():C()==="sprints"?ca():C()==="epics"&&qn(),bi(e.id)&&(Cv()?Gd(e):vi(e.id)),Fn(e.id,e.parent_id)}function SL(e){var o,a,r;wh(e);const t=e.title??((o=J().find(l=>l.id===e.id))==null?void 0:o.title)??((a=Ye().find(l=>l.id===e.id))==null?void 0:a.title);uo(C(),"board","sprints","epics"),ck(e.id),it(J().filter(l=>l.id!==e.id)),ii(Ye().filter(l=>l.id!==e.id));const n=Vs();n.some(l=>l.id===e.id)&&jt(n.filter(l=>l.id!==e.id)),C()==="issues"?vt():C()==="my-issues"?(si(),Oi({showLoading:!1})):C()==="board"?tp():C()==="sprints"?ca():C()==="epics"&&qn();const i=((r=gi())==null?void 0:r.epicId)===e.id,s=bi(e.id)||i;Dv(null,EL(e,t),s?"warning":"info"),i?O("epics"):s?O("my-issues"):Fn(e.id,e.parent_id)}const rp=250,Mv=1e3,_s=new Map;function vi(e){Cv()?Gd():lp(e,rp)}function lp(e,t){let n=_s.get(e);if(n||(n={timer:null,inFlight:!1,again:!1},_s.set(e,n)),n.inFlight){n.again=!0;return}n.timer||(n.timer=setTimeout(()=>TL(e),t))}async function TL(e){const t=_s.get(e);if(!t)return;if(t.timer=null,!bi(e)){_s.delete(e);return}t.inFlight=!0;let n;try{n=await ge(e,!1,{refresh:!0})}finally{t.inFlight=!1}_s.get(e)===t&&(t.again?(t.again=!1,lp(e,rp)):n==="retry"?lp(e,Mv):_s.delete(e))}function LL(e){C()==="my-issues"&&Oi({showLoading:!1}),bi(e.issue_id)&&vi(e.issue_id),e.document_id&&Vc(e.document_id),Fn(e.issue_id)}function AL(e,{type:t}={}){var n;uo(C(),"documents"),Df(),t==="deleted"?Mf(e.id,e.title):Vc(e.id),e.id&&((n=gi())!=null&&n.documentIds.has(e.id))&&Es(gi().epicId)}function CL(e){const t=ap();t&&(e.source_issue_id===t||e.target_issue_id===t)&&vi(t),Fn(e.source_issue_id,e.target_issue_id)}function BL(e){bi(e.issue_id)&&vi(e.issue_id),Fn(e.issue_id)}function DL(e,t){var n;e.recipient_user_id===((n=le())==null?void 0:n.id)&&(Fn(e.issue_id),ss(),dS(t==null?void 0:t.type,e),C()==="inbox"&&!mS(t==null?void 0:t.type,e)&&di({background:!0}))}function ML(e){C()==="my-issues"&&Oi({showLoading:!1}),bi(e.issue_id)&&vi(e.issue_id),Fn(e.issue_id)}const Me={epicId:null,timer:null,inFlight:!1,again:!1};function Fn(...e){const t=gi();t&&e.some(n=>n&&t.ids.has(n))&&Es(t.epicId)}function Es(e,t=rp){if(Me.epicId!==e&&(Me.timer&&clearTimeout(Me.timer),Object.assign(Me,{epicId:e,timer:null,again:!1})),Me.inFlight){Me.again=!0;return}Me.timer||(Me.timer=setTimeout(()=>RL(e),t))}async function RL(e){Me.timer=null,Me.inFlight=!0;let t;try{t=await oT(e)}finally{Me.inFlight=!1}if(Me.epicId!==e){Me.again&&(Me.again=!1,Es(Me.epicId));return}Me.again?(Me.again=!1,Es(e)):t==="retry"&&Es(e,Mv)}function jL(e,{type:t}){ht().then(()=>{C()==="projects"&&Yn()}).catch(n=>console.error("Failed to reload projects:",n)),t==="created"?_(`New project: ${e.name}`,"info"):t==="deleted"&&_(`Project ${e.name} deleted`,"info")}function ca(){const e=S_();e&&op("sprint-detail-view")?qi(e.id,!1).catch(t=>console.error("Failed to refresh sprint detail:",t)):op("sprints-view")&&En().catch(t=>console.error("Failed to reload sprints:",t))}function PL(e,{type:t}={}){if(uo(C(),"sprints"),Uf(),C()==="sprints"?ca():C()==="my-issues"&&vo(),t==="created")_(`New sprint: ${e.name}`,"info");else if(t==="closed"){const n=/^sprint\b/i.test(e.name||"")?e.name:`Sprint ${e.name}`,i=e.budget!=null&&e.points_spent!=null?` at ${e.points_spent}/${e.budget} points`:"";_(e.limbo?`${n} is closing${i}: rituals pending`:`${n} closed${i}`,"info")}}function qL(){const e=C();Pc(),ss(),e==="issues"?Ut().catch(s=>console.error("Failed to resync issues:",s)):e==="my-issues"?(Ni().catch(s=>console.error("Failed to resync my issues:",s)),vo().catch(s=>console.error("Failed to resync sprint status:",s)),Oi({showLoading:!1})):e==="board"?ra():e==="sprints"?ca():e==="epics"?qn().catch(s=>console.error("Failed to resync epics:",s)):e==="projects"?ht().then(()=>{C()==="projects"&&Yn()}).catch(s=>console.error("Failed to resync projects:",s)):e==="documents"?Df():e==="inbox"&&di({background:!0});const t=ap();t&&vi(t);const n=gi();n&&Es(n.epicId);const i=e_();i&&Vc(i)}const NL='a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';function Rv(e){return Array.from(e.querySelectorAll(NL)).filter(t=>!t.closest(".hidden, [hidden]"))}function jv(){const e=document.body.classList.contains("sidebar-open"),t=document.getElementById("hamburger-btn");t&&t.setAttribute("aria-expanded",String(e));const n=document.querySelector(".sidebar");n&&(e?(n.setAttribute("role","dialog"),n.setAttribute("aria-modal","true")):(n.removeAttribute("role"),n.removeAttribute("aria-modal")));const i=document.querySelector(".main-content");i&&(e?i.setAttribute("inert",""):i.removeAttribute("inert"))}function OL(){const e=document.body.classList.contains("sidebar-open");if(document.body.classList.toggle("sidebar-open"),jv(),e){const t=document.getElementById("hamburger-btn");t&&t.focus()}else{const t=document.querySelector(".sidebar");if(t){const[n]=Rv(t);n&&n.focus()}}}function da(){const e=document.body.classList.contains("sidebar-open");if(document.body.classList.remove("sidebar-open"),jv(),e){const t=document.getElementById("hamburger-btn");t&&t.focus()}}document.addEventListener("keydown",e=>{if(!document.body.classList.contains("sidebar-open")||e.key!=="Tab")return;const t=document.getElementById("modal-overlay");if(t&&!t.classList.contains("hidden"))return;const n=document.querySelector(".sidebar");if(!n)return;const i=Rv(n);if(i.length===0)return;const s=i[0],o=i[i.length-1];if(!n.contains(document.activeElement)){e.preventDefault(),s.focus();return}e.shiftKey&&document.activeElement===s?(e.preventDefault(),o.focus()):!e.shiftKey&&document.activeElement===o&&(e.preventDefault(),s.focus())}),window.addEventListener("resize",()=>{window.innerWidth>768&&document.body.classList.contains("sidebar-open")&&da()});async function HL(e){if(e.key!=="Enter")return;const t=e.target,n=t.value.trim();if(!n)return;const i=Y();if(!i){_("Please select a project first","error");return}t.disabled=!0;const s=t.placeholder;t.placeholder="Creating...";const o="temp-"+Date.now(),a=se().find(c=>c.id===i),r={id:o,title:n,identifier:`${(a==null?void 0:a.key)||"NEW"}-?`,status:"backlog",priority:"no_priority",issue_type:"task",estimate:null,_isOptimistic:!0};it([r,...J()]),vt();const l=document.querySelector(`[data-id="${o}"]`);l&&l.classList.add("new");try{const c=await h.createIssue(i,{title:n,status:"backlog",priority:"no_priority"});t.value="";const d=J();d.some(p=>p.id===c.id)?it(d.filter(p=>p.id!==o)):d.some(p=>p.id===o)&&it(d.map(p=>p.id===o?c:p)),vt(),ht(),_("Issue created!","success")}catch(c){it(J().filter(d=>d.id!==o)),vt(),I("create issue",c)}finally{t.disabled=!1,t.placeholder=s,t.focus()}}j$({beforeScrollRestore:$d,beforeNavigate:()=>{VI(),w$(),Si(null),$m(null),da(),sp(),Js()},detailRoute:e=>{if(e[0]==="epic"&&e[1])return Qb(e[1]),!0;if(e[0]==="issue"&&e[1])return jr(e[1])||!0;if(e[0]==="issues"&&e[1]){const t=e[1],n=window.location.search;return Promise.resolve(jr(t)).then(i=>{i&&history.replaceState({view:"issue",identifier:t},"",`/issue/${t}${n}`)}),!0}if(e[0]==="document"&&e[1])return XL(e[1]),!0;if(e[0]==="sprint"&&e[1])return A_(e[1]),!0;if(e[0]==="people"&&e[1])return bl(decodeURIComponent(e[1]),!1),!0;if(e[0]==="projects"&&e[1]&&e[2]==="settings"){const t=new URLSearchParams(window.location.search).get("tab")||void 0;return Na(decodeURIComponent(e[1]),{tab:t,replace:!0}),!0}return!1},detailPopstate:e=>e.epicId?(Xo(e.epicId,!1),!0):e.issueId?ge(e.issueId,!1)||!0:e.identifier?jr(e.identifier)||!0:e.documentId?(Ie(e.documentId,!1),!0):e.sprintId?(qi(e.sprintId,!1),!0):e.personId?(bl(e.personId,!1),!0):e.settingsProjectId?(Na(e.settingsProjectId,{tab:e.tab,replace:!0}),!0):!1,restoreProject:({fromHistory:e=!1}={})=>{const t=Fm();t!==Y()&&t&&se().some(n=>n.id===t)&&(e?u$(t):Et(t))},issueNavigate:e=>jr(e,{scrollToTop:!0}),epicNavigate:e=>Qb(e)}),R$({"my-issues":()=>{vo(),Ni(),Oi()},inbox:()=>{$S(),di({focusFirst:!0})},issues:()=>{var r;QE(),tx(),sx();const e=new URLSearchParams(window.location.search),t=e.getAll("label"),n=e.getAll("exclude_label"),i=e.get("sprint"),s=t.length>0||n.length>0||!!i||!!((r=document.getElementById("sprint-filter"))!=null&&r.value)||ai().length>0||ri().length>0;s||Ut();const o=ug().then(()=>{if(t.length>0){const l=document.getElementById("label-filter-dropdown");l&&(l.querySelectorAll('input[type="checkbox"]').forEach(d=>{d.checked=t.includes(d.value)}),fr())}if(n.length>0){const l=document.getElementById("exclude-label-filter-dropdown");l&&(l.querySelectorAll('input[type="checkbox"]').forEach(d=>{d.checked=n.includes(d.value)}),gr())}}),a=xg().then(()=>{if(i){const l=document.getElementById("sprint-filter");l&&(l.value=i)}});s?Promise.allSettled([o,a]).then(()=>Ut()):(o.catch(l=>console.error("Failed to populate label filter:",l)),a.catch(l=>console.error("Failed to update sprint filter:",l)))},query:()=>{Y1()},epics:()=>{qn({fromMemory:!0})},board:()=>{ra({fromMemory:!0})},projects:()=>{Yn(),ht().then(Yn)},sprints:()=>{En({fromMemory:!0})},rituals:()=>{ff()},documents:()=>{ni(null,null,{fromMemory:!0})},people:gl,settings:()=>{Iu(),Ib(),Tb(),oo()}});function FL(){const e=document.getElementById("modal-overlay");e&&e.addEventListener("click",n=>{n.target.closest(".modal")||H()});const t=document.querySelector(".modal-close");t&&t.addEventListener("click",()=>H())}function UL(){const e=document.getElementById("project-settings-view");if(!e)return;e.querySelectorAll(".settings-tab[data-tab]").forEach(s=>{s.addEventListener("click",()=>Om(s.dataset.tab))});const t=e.querySelector("#project-settings-tab-general .btn-primary");t&&t.addEventListener("click",()=>$$());const n=e.querySelector("#project-settings-tab-rules .btn-primary");n&&n.addEventListener("click",()=>k$()),Object.entries({"project-settings-tab-sprint-rituals":"every_sprint","project-settings-tab-close-rituals":"ticket_close","project-settings-tab-claim-rituals":"ticket_claim"}).forEach(([s,o])=>{const a=e.querySelector(`#${s} .btn-primary`);a&&a.addEventListener("click",()=>E$(o))})}function GL(){const e=document.getElementById("doc-view-list");e&&e.addEventListener("click",()=>Af("list"));const t=document.getElementById("doc-view-grid");t&&t.addEventListener("click",()=>Af("grid"));const n=document.getElementById("doc-select-btn");n&&n.addEventListener("click",()=>Cf());const i=document.getElementById("doc-search");i&&i.addEventListener("input",()=>Yk());const s=document.getElementById("doc-sort");s&&s.addEventListener("change",()=>ln())}function zL(){const e=document.getElementById("my-issues-status-filter");e&&e.addEventListener("change",()=>Wf())}function VL(){const e=document.getElementById("issue-search");e&&e.addEventListener("input",()=>ix());const t=document.getElementById("filter-menu-btn");t&&t.addEventListener("click",()=>qE());const n=document.getElementById("display-menu-btn");n&&n.addEventListener("click",()=>NE()),document.querySelectorAll(".multi-select-btn").forEach(g=>{const b=g.parentElement;b!=null&&b.querySelector("#status-filter-dropdown")?g.addEventListener("click",()=>vr("status-filter-dropdown")):b!=null&&b.querySelector("#priority-filter-dropdown")?g.addEventListener("click",()=>vr("priority-filter-dropdown")):b!=null&&b.querySelector("#label-filter-dropdown")?g.addEventListener("click",()=>vr("label-filter-dropdown")):b!=null&&b.querySelector("#exclude-label-filter-dropdown")&&g.addEventListener("click",()=>vr("exclude-label-filter-dropdown"))});const i=document.getElementById("status-filter-dropdown");if(i){i.querySelectorAll('input[type="checkbox"]').forEach(b=>{b.addEventListener("change",()=>yr())});const g=i.querySelector(".btn-small");g&&g.addEventListener("click",()=>wr())}const s=document.getElementById("priority-filter-dropdown");if(s){s.querySelectorAll('input[type="checkbox"]').forEach(b=>{b.addEventListener("change",()=>bd())});const g=s.querySelector(".btn-small");g&&g.addEventListener("click",()=>vd())}const o=document.getElementById("label-filter-dropdown");if(o){const g=o.querySelector(".btn-small");g&&g.addEventListener("click",()=>$r())}const a=document.getElementById("exclude-label-filter-dropdown");if(a){const g=a.querySelector(".btn-small");g&&g.addEventListener("click",()=>kr())}const r=document.getElementById("issue-type-filter");r&&r.addEventListener("change",()=>ct());const l=document.getElementById("assignee-filter");l&&l.addEventListener("change",()=>ct());const c=document.getElementById("sprint-filter");c&&c.addEventListener("change",()=>ct());const d=document.getElementById("sort-by-select");d&&d.addEventListener("change",()=>Ut());const p=document.getElementById("group-by-select");p&&p.addEventListener("change",()=>Cg());const f=document.querySelector(".quick-create-input");f&&f.addEventListener("keydown",g=>HL(g))}function Pv(e){Ec(e);for(const t of["mouseenter","focus","pointerdown","contextmenu"])e.addEventListener(t,()=>Ec(e),{passive:!0})}function KL(){ft(a=>{a==="currentProject"&&N$()});const e=document.querySelector(".team-selector");e&&e.addEventListener("click",()=>Kh());const t=document.querySelector(".sidebar-create-btn");t&&t.addEventListener("click",()=>wo()),document.querySelectorAll(".sidebar-nav .nav-item[data-view]").forEach(a=>{Pv(a),a.addEventListener("click",r=>{r.metaKey||r.ctrlKey||r.shiftKey||r.altKey||r.button!==0||(r.preventDefault(),O(a.dataset.view),r.detail>0&&ov())})}),document.querySelectorAll(".issues-layout-toggle a[data-view]").forEach(a=>{Pv(a),a.addEventListener("click",r=>{var c;if(r.metaKey||r.ctrlKey||r.shiftKey||r.altKey||r.button!==0)return;r.preventDefault();const l=a.dataset.view;C()!==l&&O(l),(c=document.querySelector(`#${l}-view .issues-layout-toggle a[data-view="${l}"]`))==null||c.focus()})});const n=document.querySelector(".user-menu");n&&n.addEventListener("click",()=>QS());const i=document.querySelector(".sidebar-backdrop");i&&i.addEventListener("click",()=>da());const s=document.getElementById("hamburger-btn");s&&s.addEventListener("click",()=>OL());const o=document.querySelector(".mobile-fab");o&&o.addEventListener("click",()=>wo())}function WL(e){da(),Nn()&&O(C()),C()==="query"?G1(e):e?Et(e):Cm()}function qv(){return jw(document.getElementById(ja),{returnFocus:!0})}ae({"navigate-to":(e,t)=>{O(t.view)},"switch-project":(e,t,n)=>{e.type==="change"&&WL(n.value)},showCreateIssueModal:()=>wo(),showCreateEpicModal:()=>iT(),"retry-load-epics":()=>qn(),showCreateProjectModal:()=>Rm(),showCreateDocumentModal:()=>jf(),showCreateTeamModal:()=>eb(),showEditTeamModal:()=>d0(),showInviteModal:()=>Zh(),showCreateApiKeyModal:()=>d1(),showCreateAgentModal:()=>Z$(),resetOnboarding:()=>rb(),logout:()=>Eb(),navigateToProjects:()=>O("projects")});async function YL(){if(!h.getToken()){await yb();return}Wm();const e=h.getMyTeams();e.catch(()=>{});const t=h.getMe(),n=await Ew(sm(h.getToken()));if(n){t.then(i=>{Rt(i),Zr()},async i=>{if((i==null?void 0:i.status)===401||(i==null?void 0:i.status)===403){h.logout(),await ec(),window.location.reload();return}console.error("Failed to confirm the session on boot:",i),_("Showing saved data — check your connection and reload","error")}),Rt(n.user),await fi({teamsRequest:e,snapshot:n});return}try{const i=await t;Rt(i),await fi({teamsRequest:e})}catch(i){if((i==null?void 0:i.status)===401||(i==null?void 0:i.status)===403){h.logout(),await yb();return}console.error("Failed to load current user on boot:",i),Vo(),_("Failed to load your session — check your connection and retry","error")}}document.addEventListener("DOMContentLoaded",async()=>{var e;n$(),Hx(),l1(),KL(),FL(),zL(),VL(),UL(),GL(),QL(),Pw(),(e=document.querySelector(`[data-picker-for="${ja}"]`))==null||e.setAttribute("aria-keyshortcuts","P"),ZL(),cL({api:h}),yL(),await YL()});function QL(){const e=document.getElementById("theme-toggle");if(!e)return;const t=rw()==="light";document.body.classList.toggle("theme-light",t),e.checked=t,e.addEventListener("change",()=>{const n=e.checked;document.body.classList.toggle("theme-light",n),lw(n?"light":"dark")})}function ZL(){document.addEventListener("click",e=>{const t=e.target.closest("a.issue-link");if(!t||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;const i=(t.getAttribute("href")||"").match(/^(?:#)?\/issue\/([^/?#]+)$/);if(!i)return;let s;try{s=decodeURIComponent(i[1])}catch{return}e.preventDefault(),Ha(s)})}async function XL(e){try{await Ie(e,!1)}catch{O("documents",!1)}}document.addEventListener("keydown",gT({getCurrentView:C,getSelectedIndex:bm,setSelectedIndex:Kn,viewIssue:ge,showEditIssueModal:ph,showInlineDropdown:md,isInlineDropdownOpen:li,isModalOpen:Ke,isCommandPaletteOpen:Pn,isDetailViewActive:Nn,beforeNavigate:$d})),document.addEventListener("keydown",hT({getCurrentView:C,getSelectedIndex:Vw,setSelectedIndex:vm,viewDocument:Ie,showEditDocumentModal:Pf,isModalOpen:Ke,isCommandPaletteOpen:Pn,isDetailViewActive:Nn})),document.addEventListener("keydown",vT({getCurrentView:C,getSelectedIndex:ym,setSelectedIndex:La,viewIssue:ge,isModalOpen:Ke,isCommandPaletteOpen:Pn,isDetailViewActive:Nn})),document.addEventListener("keydown",bT({getCurrentView:C,getSelectedIndex:Kw,setSelectedIndex:Aa,toggleInboxExpand:US,collapseInboxExpand:hS,archiveInboxEntry:FS,isInlineDropdownOpen:li,isEscapeLayerAbove:()=>document.body.classList.contains("sidebar-open")||["team-dropdown","user-dropdown"].some(e=>{const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")}),isModalOpen:Ke,isCommandPaletteOpen:Pn,isDetailViewActive:Nn})),document.addEventListener("keydown",yT()),document.addEventListener("keydown",Vu({view:"sprints",selector:"#sprints-list .sprint-card",open:e=>{e.dataset.sprintId&&qi(e.dataset.sprintId)},getCurrentView:C,getSelectedIndex:Ww,setSelectedIndex:wm,isModalOpen:Ke,isCommandPaletteOpen:Pn,isDetailViewActive:Nn})),document.addEventListener("keydown",Vu({view:"epics",selector:"#epics-list .epic-row",open:e=>{e.dataset.identifier&&Ym(e.dataset.identifier)},getCurrentView:C,getSelectedIndex:Yw,setSelectedIndex:Ws,isModalOpen:Ke,isCommandPaletteOpen:Pn,isDetailViewActive:Nn})),document.addEventListener("keydown",Vu({view:"my-issues",selector:"#my-issues-list .issue-row",open:e=>{var t;return(t=e.querySelector(".issue-title"))==null?void 0:t.click()},getCurrentView:C,getSelectedIndex:Y_,setSelectedIndex:Q_,isInlineDropdownOpen:li,isModalOpen:Ke,isCommandPaletteOpen:Pn,isDetailViewActive:Nn}));function Nv(){var e;T1(C())||(O("issues",!0,{transition:!1}),(e=document.getElementById("issue-search"))==null||e.focus())}function JL(){const e=t=>{const n=document.getElementById(t);return!!n&&!n.classList.contains("hidden")};return e("team-dropdown")||e("user-dropdown")||e("filter-menu-dropdown")||e("display-menu-dropdown")||!!document.querySelector("#issue-detail-view details.related-add[open]")||zk()}document.addEventListener("keydown",mT({closeModal:H,closeSidebar:da,navigateTo:O,openProjectSwitcher:qv,showCreateIssueModal:wo,showKeyboardShortcutsHelp:Db,isModalOpen:Ke,focusSearch:Nv,isInlineDropdownOpen:li,closeInlineDropdowns:Gw,isModalDirty:Fw,focusModalField:fm,confirmDiscardModal:()=>window.confirm(Ow()),closeDropdowns:()=>{document.getElementById("team-dropdown").classList.add("hidden"),document.getElementById("user-dropdown").classList.add("hidden"),zi()},isDetailViewActive:()=>{var e;return!((e=document.getElementById("issue-detail-view"))!=null&&e.classList.contains("hidden"))},isMenuOpen:JL,leaveDetailView:()=>{var e;return(e=document.querySelector("#issue-detail-view .back-link"))==null?void 0:e.click()}})),$1(e=>Ha(e),e=>se().some(t=>typeof t.key=="string"&&t.key.toUpperCase()===e)),k1([{id:"nav-my-issues",title:"Home",subtitle:"View issues assigned to you",icon:"👤",shortcut:"M",action:()=>O("my-issues"),category:"Navigation"},{id:"nav-issues",title:"Issues",subtitle:"View all issues",icon:"📋",shortcut:"I",action:()=>O("issues"),category:"Navigation"},{id:"nav-board",title:"Board",subtitle:"Issues laid out by status",icon:"📊",shortcut:"B",action:()=>O("board"),category:"Navigation"},{id:"switch-project",title:"Switch project",subtitle:"Change the project every view shows",icon:"🔀",shortcut:"P",action:()=>qv(),category:"Navigation"},{id:"nav-projects",title:"Go to Projects",subtitle:"View all projects",icon:"📁",shortcut:"G P",action:()=>O("projects"),category:"Navigation"},{id:"nav-sprints",title:"Go to Sprints",subtitle:"View all sprints",icon:"🏃",shortcut:"G S",action:()=>O("sprints"),category:"Navigation"},{id:"nav-documents",title:"Go to Documents",subtitle:"View all documents",icon:"📄",shortcut:"G D",action:()=>O("documents"),category:"Navigation"},{id:"nav-epics",title:"Go to Epics",subtitle:"View all epics",icon:"🎯",shortcut:"G E",action:()=>O("epics"),category:"Navigation"},{id:"nav-rituals",title:"Go to Rituals",subtitle:"The rituals tabs in Project settings",icon:"🔮",shortcut:"G R",action:()=>O("rituals"),category:"Navigation"},{id:"nav-inbox",title:"Go to Inbox",subtitle:"Approvals, mentions and assignments awaiting you",icon:"📥",shortcut:"G W",action:()=>O("inbox"),category:"Navigation"},{id:"nav-team",title:"Go to People",subtitle:"Everyone on the team, people and agents",icon:"👥",shortcut:"G T",action:()=>O("people"),category:"Navigation"},{id:"nav-settings",title:"Go to Settings",subtitle:"Project and team settings",icon:"⚙️",shortcut:"G ,",action:()=>O("settings"),category:"Navigation"},{id:"create-issue",title:"Create Issue",subtitle:"Add a new issue",icon:"➕",shortcut:"C",action:()=>{O("issues"),setTimeout(wo,100)},category:"Create"},{id:"create-project",title:"Create Project",subtitle:"Start a new project",icon:"📁",action:()=>{O("projects"),setTimeout(Rm,100)},category:"Create"},{id:"create-document",title:"Create Document",subtitle:"Write a new document",icon:"📝",action:()=>{O("documents"),setTimeout(jf,100)},category:"Create"},{id:"create-team",title:"Create Team",subtitle:"Start a new team",icon:"👥",action:()=>eb(),category:"Create"},{id:"search-issues",title:"Search Issues",subtitle:"Find issues by title or ID",icon:"🔍",shortcut:"/",action:Nv,category:"Actions"},{id:"invite-member",title:"Invite Team Member",subtitle:"Send an invitation",icon:"✉️",action:()=>{O("people"),setTimeout(Zh,100)},category:"Actions"},{id:"show-shortcuts",title:"Keyboard Shortcuts",subtitle:"View all shortcuts",icon:"⌨️",shortcut:"?",action:()=>Db(),category:"Help"},{id:"show-me-around",title:"Show Me Around",subtitle:"Replay the onboarding tour",icon:"🎓",action:()=>rb(),category:"Help"},{id:"logout",title:"Sign Out",subtitle:"Log out of your account",icon:"🚪",action:()=>Eb(),category:"Account"}]),document.addEventListener("keydown",fT({isModalOpen:Ke,getModalForm:()=>document.querySelector("#modal-content form"),getModalPrimaryBtn:()=>document.querySelector("#modal-content .btn-primary"),isCommandPaletteOpen:Pn,openCommandPalette:_1,closeCommandPalette:el})),window.marked=Z,window.DOMPurify=xa,console.log("Chaotic frontend loaded via Vite")})();
