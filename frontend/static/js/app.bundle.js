var RA=Object.defineProperty;var jA=(en,Fe,Gn)=>Fe in en?RA(en,Fe,{enumerable:!0,configurable:!0,writable:!0,value:Gn}):en[Fe]=Gn;var ue=(en,Fe,Gn)=>jA(en,typeof Fe!="symbol"?Fe+"":Fe,Gn);(function(){"use strict";var hp;function en(){return{async:!1,breaks:!1,extensions:null,gfm:!0,hooks:null,pedantic:!1,renderer:null,silent:!1,tokenizer:null,walkTokens:null}}var Fe=en();function Gn(e){Fe=e}var js={exec:()=>null};function ee(e,t=""){let n=typeof e=="string"?e:e.source;const i={replace:(s,o)=>{let a=typeof o=="string"?o:o.source;return a=a.replace(Ue.caret,"$1"),n=n.replace(s,a),i},getRegex:()=>new RegExp(n,t)};return i}var Ue={codeRemoveIndent:/^(?: {1,4}| {0,3}\t)/gm,outputLinkReplace:/\\([\[\]])/g,indentCodeCompensation:/^(\s+)(?:```)/,beginningSpace:/^\s+/,endingHash:/#$/,startingSpaceChar:/^ /,endingSpaceChar:/ $/,nonSpaceChar:/[^ ]/,newLineCharGlobal:/\n/g,tabCharGlobal:/\t/g,multipleSpaceGlobal:/\s+/g,blankLine:/^[ \t]*$/,doubleBlankLine:/\n[ \t]*\n[ \t]*$/,blockquoteStart:/^ {0,3}>/,blockquoteSetextReplace:/\n {0,3}((?:=+|-+) *)(?=\n|$)/g,blockquoteSetextReplace2:/^ {0,3}>[ \t]?/gm,listReplaceTabs:/^\t+/,listReplaceNesting:/^ {1,4}(?=( {4})*[^ ])/g,listIsTask:/^\[[ xX]\] /,listReplaceTask:/^\[[ xX]\] +/,anyLine:/\n.*\n/,hrefBrackets:/^<(.*)>$/,tableDelimiter:/[:|]/,tableAlignChars:/^\||\| *$/g,tableRowBlankLine:/\n[ \t]*$/,tableAlignRight:/^ *-+: *$/,tableAlignCenter:/^ *:-+: *$/,tableAlignLeft:/^ *:-+ *$/,startATag:/^<a /i,endATag:/^<\/a>/i,startPreScriptTag:/^<(pre|code|kbd|script)(\s|>)/i,endPreScriptTag:/^<\/(pre|code|kbd|script)(\s|>)/i,startAngleBracket:/^</,endAngleBracket:/>$/,pedanticHrefTitle:/^([^'"]*[^\s])\s+(['"])(.*)\2/,unicodeAlphaNumeric:/[\p{L}\p{N}]/u,escapeTest:/[&<>"']/,escapeReplace:/[&<>"']/g,escapeTestNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/,escapeReplaceNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,unescapeTest:/&(#(?:\d+)|(?:#x[0-9A-Fa-f]+)|(?:\w+));?/ig,caret:/(^|[^\[])\^/g,percentDecode:/%25/g,findPipe:/\|/g,splitPipe:/ \|/,slashPipe:/\\\|/g,carriageReturn:/\r\n|\r/g,spaceLine:/^ +$/gm,notSpaceStart:/^\S*/,endingNewline:/\n$/,listItemRegex:e=>new RegExp(`^( {0,3}${e})((?:[	 ][^\\n]*)?(?:\\n|$))`),nextBulletRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`),hrRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}((?:- *){3,}|(?:_ *){3,}|(?:\\* *){3,})(?:\\n+|$)`),fencesBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}(?:\`\`\`|~~~)`),headingBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}#`),htmlBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}<(?:[a-z].*>|!--)`,"i")},vy=/^(?:[ \t]*(?:\n|$))+/,by=/^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/,yy=/^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}\1[~`]* *(?=\n|$)|$)/,Ps=/^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/,wy=/^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/,Rl=/(?:[*+-]|\d{1,9}[.)])/,Lp=/^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?!\s*?\n|bull |blockCode|fences|blockquote|heading|html|table))+?)\n {0,3}(=+|-+) *(?:\n+|$)/,Ap=ee(Lp).replace(/bull/g,Rl).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}/).replace(/html/g,/ {0,3}<[^\n>]+>\n/).replace(/\|table/g,"").getRegex(),$y=ee(Lp).replace(/bull/g,Rl).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}/).replace(/html/g,/ {0,3}<[^\n>]+>\n/).replace(/table/g,/ {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).getRegex(),jl=/^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table| +\n)[^\n]+)*)/,ky=/^[^\n]+/,Pl=/(?!\s*\])(?:\\.|[^\[\]\\])+/,_y=ee(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<.*?>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label",Pl).replace("title",/(?:"(?:\\"?|[^"\\])*"|'[^'\n]*(?:\n[^'\n]+)*\n?'|\([^()]*\))/).getRegex(),Ey=ee(/^( {0,3}bull)([ \t][^\n]+?)?(?:\n|$)/).replace(/bull/g,Rl).getRegex(),ya="address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul",ql=/<!--(?:-?>|[\s\S]*?(?:-->|$))/,xy=ee("^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n+|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>\\n*|$)|<![A-Z][\\s\\S]*?(?:>\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>\\n*|$)|</?(tag)(?: +|\\n|/?>)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!script|pre|style|textarea)([a-z][\\w-]*)(?:attribute)*? */?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</(?!script|pre|style|textarea)[a-z][\\w-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))","i").replace("comment",ql).replace("tag",ya).replace("attribute",/ +[a-zA-Z:_][\w.:-]*(?: *= *"[^"\n]*"| *= *'[^'\n]*'| *= *[^\s"'=<>`]+)?/).getRegex(),Cp=ee(jl).replace("hr",Ps).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("|lheading","").replace("|table","").replace("blockquote"," {0,3}>").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",ya).getRegex(),Iy=ee(/^( {0,3}> ?(paragraph|[^\n]*)(?:\n|$))+/).replace("paragraph",Cp).getRegex(),Nl={blockquote:Iy,code:by,def:_y,fences:yy,heading:wy,hr:Ps,html:xy,lheading:Ap,list:Ey,newline:vy,paragraph:Cp,table:js,text:ky},Bp=ee("^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr",Ps).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("blockquote"," {0,3}>").replace("code","(?: {4}| {0,3}	)[^\\n]").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",ya).getRegex(),Sy={...Nl,lheading:$y,table:Bp,paragraph:ee(jl).replace("hr",Ps).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("|lheading","").replace("table",Bp).replace("blockquote"," {0,3}>").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",ya).getRegex()},Ty={...Nl,html:ee(`^ *(?:comment *(?:\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1> *(?:\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?> *(?:\\n{2,}|\\s*$))`).replace("comment",ql).replace(/tag/g,"(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(),def:/^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/,heading:/^(#{1,6})(.*)(?:\n+|$)/,fences:js,lheading:/^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/,paragraph:ee(jl).replace("hr",Ps).replace("heading",` *#{1,6} *[^
]`).replace("lheading",Ap).replace("|table","").replace("blockquote"," {0,3}>").replace("|fences","").replace("|list","").replace("|html","").replace("|tag","").getRegex()},Ly=/^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/,Ay=/^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/,Dp=/^( {2,}|\\)\n(?!\s*$)/,Cy=/^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/,wa=/[\p{P}\p{S}]/u,Ol=/[\s\p{P}\p{S}]/u,Mp=/[^\s\p{P}\p{S}]/u,By=ee(/^((?![*_])punctSpace)/,"u").replace(/punctSpace/g,Ol).getRegex(),Rp=/(?!~)[\p{P}\p{S}]/u,Dy=/(?!~)[\s\p{P}\p{S}]/u,My=/(?:[^\s\p{P}\p{S}]|~)/u,Ry=/\[[^[\]]*?\]\((?:\\.|[^\\\(\)]|\((?:\\.|[^\\\(\)])*\))*\)|`[^`]*?`|<[^<>]*?>/g,jp=/^(?:\*+(?:((?!\*)punct)|[^\s*]))|^_+(?:((?!_)punct)|([^\s_]))/,jy=ee(jp,"u").replace(/punct/g,wa).getRegex(),Py=ee(jp,"u").replace(/punct/g,Rp).getRegex(),Pp="^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)",qy=ee(Pp,"gu").replace(/notPunctSpace/g,Mp).replace(/punctSpace/g,Ol).replace(/punct/g,wa).getRegex(),Ny=ee(Pp,"gu").replace(/notPunctSpace/g,My).replace(/punctSpace/g,Dy).replace(/punct/g,Rp).getRegex(),Oy=ee("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)","gu").replace(/notPunctSpace/g,Mp).replace(/punctSpace/g,Ol).replace(/punct/g,wa).getRegex(),Hy=ee(/\\(punct)/,"gu").replace(/punct/g,wa).getRegex(),Fy=ee(/^<(scheme:[^\s\x00-\x1f<>]*|email)>/).replace("scheme",/[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email",/[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex(),Uy=ee(ql).replace("(?:-->|$)","-->").getRegex(),Gy=ee("^comment|^</[a-zA-Z][\\w:-]*\\s*>|^<[a-zA-Z][\\w-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment",Uy).replace("attribute",/\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex(),$a=/(?:\[(?:\\.|[^\[\]\\])*\]|\\.|`[^`]*`|[^\[\]\\`])*?/,zy=ee(/^!?\[(label)\]\(\s*(href)(?:(?:[ \t]*(?:\n[ \t]*)?)(title))?\s*\)/).replace("label",$a).replace("href",/<(?:\\.|[^\n<>\\])+>|[^ \t\n\x00-\x1f]*/).replace("title",/"(?:\\"?|[^"\\])*"|'(?:\\'?|[^'\\])*'|\((?:\\\)?|[^)\\])*\)/).getRegex(),qp=ee(/^!?\[(label)\]\[(ref)\]/).replace("label",$a).replace("ref",Pl).getRegex(),Np=ee(/^!?\[(ref)\](?:\[\])?/).replace("ref",Pl).getRegex(),Vy=ee("reflink|nolink(?!\\()","g").replace("reflink",qp).replace("nolink",Np).getRegex(),Hl={_backpedal:js,anyPunctuation:Hy,autolink:Fy,blockSkip:Ry,br:Dp,code:Ay,del:js,emStrongLDelim:jy,emStrongRDelimAst:qy,emStrongRDelimUnd:Oy,escape:Ly,link:zy,nolink:Np,punctuation:By,reflink:qp,reflinkSearch:Vy,tag:Gy,text:Cy,url:js},Ky={...Hl,link:ee(/^!?\[(label)\]\((.*?)\)/).replace("label",$a).getRegex(),reflink:ee(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label",$a).getRegex()},Fl={...Hl,emStrongRDelimAst:Ny,emStrongLDelim:Py,url:ee(/^((?:ftp|https?):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/,"i").replace("email",/[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![-_])/).getRegex(),_backpedal:/(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/,del:/^(~~?)(?=[^\s~])((?:\\.|[^\\])*?(?:\\.|[^\s~\\]))\1(?=[^~]|$)/,text:/^([`~]+|[^`~])(?:(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|https?:\/\/|ftp:\/\/|www\.|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)))/},Wy={...Fl,br:ee(Dp).replace("{2,}","*").getRegex(),text:ee(Fl.text).replace("\\b_","\\b_| {2,}\\n").replace(/\{2,\}/g,"*").getRegex()},ka={normal:Nl,gfm:Sy,pedantic:Ty},qs={normal:Hl,gfm:Fl,breaks:Wy,pedantic:Ky},Yy={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"},Op=e=>Yy[e];function Dt(e,t){if(t){if(Ue.escapeTest.test(e))return e.replace(Ue.escapeReplace,Op)}else if(Ue.escapeTestNoEncode.test(e))return e.replace(Ue.escapeReplaceNoEncode,Op);return e}function Hp(e){try{e=encodeURI(e).replace(Ue.percentDecode,"%")}catch{return null}return e}function Fp(e,t){var o;const n=e.replace(Ue.findPipe,(a,r,l)=>{let c=!1,d=r;for(;--d>=0&&l[d]==="\\";)c=!c;return c?"|":" |"}),i=n.split(Ue.splitPipe);let s=0;if(i[0].trim()||i.shift(),i.length>0&&!((o=i.at(-1))!=null&&o.trim())&&i.pop(),t)if(i.length>t)i.splice(t);else for(;i.length<t;)i.push("");for(;s<i.length;s++)i[s]=i[s].trim().replace(Ue.slashPipe,"|");return i}function Ns(e,t,n){const i=e.length;if(i===0)return"";let s=0;for(;s<i&&e.charAt(i-s-1)===t;)s++;return e.slice(0,i-s)}function Qy(e,t){if(e.indexOf(t[1])===-1)return-1;let n=0;for(let i=0;i<e.length;i++)if(e[i]==="\\")i++;else if(e[i]===t[0])n++;else if(e[i]===t[1]&&(n--,n<0))return i;return n>0?-2:-1}function Up(e,t,n,i,s){const o=t.href,a=t.title||null,r=e[1].replace(s.other.outputLinkReplace,"$1");i.state.inLink=!0;const l={type:e[0].charAt(0)==="!"?"image":"link",raw:n,href:o,title:a,text:r,tokens:i.inlineTokens(r)};return i.state.inLink=!1,l}function Zy(e,t,n){const i=e.match(n.other.indentCodeCompensation);if(i===null)return t;const s=i[1];return t.split(`
`).map(o=>{const a=o.match(n.other.beginningSpace);if(a===null)return o;const[r]=a;return r.length>=s.length?o.slice(s.length):o}).join(`
`)}var _a=class{constructor(e){ue(this,"options");ue(this,"rules");ue(this,"lexer");this.options=e||Fe}space(e){const t=this.rules.block.newline.exec(e);if(t&&t[0].length>0)return{type:"space",raw:t[0]}}code(e){const t=this.rules.block.code.exec(e);if(t){const n=t[0].replace(this.rules.other.codeRemoveIndent,"");return{type:"code",raw:t[0],codeBlockStyle:"indented",text:this.options.pedantic?n:Ns(n,`
`)}}}fences(e){const t=this.rules.block.fences.exec(e);if(t){const n=t[0],i=Zy(n,t[3]||"",this.rules);return{type:"code",raw:n,lang:t[2]?t[2].trim().replace(this.rules.inline.anyPunctuation,"$1"):t[2],text:i}}}heading(e){const t=this.rules.block.heading.exec(e);if(t){let n=t[2].trim();if(this.rules.other.endingHash.test(n)){const i=Ns(n,"#");(this.options.pedantic||!i||this.rules.other.endingSpaceChar.test(i))&&(n=i.trim())}return{type:"heading",raw:t[0],depth:t[1].length,text:n,tokens:this.lexer.inline(n)}}}hr(e){const t=this.rules.block.hr.exec(e);if(t)return{type:"hr",raw:Ns(t[0],`
`)}}blockquote(e){const t=this.rules.block.blockquote.exec(e);if(t){let n=Ns(t[0],`
`).split(`
`),i="",s="";const o=[];for(;n.length>0;){let a=!1;const r=[];let l;for(l=0;l<n.length;l++)if(this.rules.other.blockquoteStart.test(n[l]))r.push(n[l]),a=!0;else if(!a)r.push(n[l]);else break;n=n.slice(l);const c=r.join(`
`),d=c.replace(this.rules.other.blockquoteSetextReplace,`
    $1`).replace(this.rules.other.blockquoteSetextReplace2,"");i=i?`${i}
${c}`:c,s=s?`${s}
${d}`:d;const p=this.lexer.state.top;if(this.lexer.state.top=!0,this.lexer.blockTokens(d,o,!0),this.lexer.state.top=p,n.length===0)break;const f=o.at(-1);if((f==null?void 0:f.type)==="code")break;if((f==null?void 0:f.type)==="blockquote"){const g=f,v=g.raw+`
`+n.join(`
`),w=this.blockquote(v);o[o.length-1]=w,i=i.substring(0,i.length-g.raw.length)+w.raw,s=s.substring(0,s.length-g.text.length)+w.text;break}else if((f==null?void 0:f.type)==="list"){const g=f,v=g.raw+`
`+n.join(`
`),w=this.list(v);o[o.length-1]=w,i=i.substring(0,i.length-f.raw.length)+w.raw,s=s.substring(0,s.length-g.raw.length)+w.raw,n=v.substring(o.at(-1).raw.length).split(`
`);continue}}return{type:"blockquote",raw:i,tokens:o,text:s}}}list(e){let t=this.rules.block.list.exec(e);if(t){let n=t[1].trim();const i=n.length>1,s={type:"list",raw:"",ordered:i,start:i?+n.slice(0,-1):"",loose:!1,items:[]};n=i?`\\d{1,9}\\${n.slice(-1)}`:`\\${n}`,this.options.pedantic&&(n=i?n:"[*+-]");const o=this.rules.other.listItemRegex(n);let a=!1;for(;e;){let l=!1,c="",d="";if(!(t=o.exec(e))||this.rules.block.hr.test(e))break;c=t[0],e=e.substring(c.length);let p=t[2].split(`
`,1)[0].replace(this.rules.other.listReplaceTabs,k=>" ".repeat(3*k.length)),f=e.split(`
`,1)[0],g=!p.trim(),v=0;if(this.options.pedantic?(v=2,d=p.trimStart()):g?v=t[1].length+1:(v=t[2].search(this.rules.other.nonSpaceChar),v=v>4?1:v,d=p.slice(v),v+=t[1].length),g&&this.rules.other.blankLine.test(f)&&(c+=f+`
`,e=e.substring(f.length+1),l=!0),!l){const k=this.rules.other.nextBulletRegex(v),$=this.rules.other.hrRegex(v),E=this.rules.other.fencesBeginRegex(v),L=this.rules.other.headingBeginRegex(v),q=this.rules.other.htmlBeginRegex(v);for(;e;){const F=e.split(`
`,1)[0];let j;if(f=F,this.options.pedantic?(f=f.replace(this.rules.other.listReplaceNesting,"  "),j=f):j=f.replace(this.rules.other.tabCharGlobal,"    "),E.test(f)||L.test(f)||q.test(f)||k.test(f)||$.test(f))break;if(j.search(this.rules.other.nonSpaceChar)>=v||!f.trim())d+=`
`+j.slice(v);else{if(g||p.replace(this.rules.other.tabCharGlobal,"    ").search(this.rules.other.nonSpaceChar)>=4||E.test(p)||L.test(p)||$.test(p))break;d+=`
`+f}!g&&!f.trim()&&(g=!0),c+=F+`
`,e=e.substring(F.length+1),p=j.slice(v)}}s.loose||(a?s.loose=!0:this.rules.other.doubleBlankLine.test(c)&&(a=!0));let w=null,y;this.options.gfm&&(w=this.rules.other.listIsTask.exec(d),w&&(y=w[0]!=="[ ] ",d=d.replace(this.rules.other.listReplaceTask,""))),s.items.push({type:"list_item",raw:c,task:!!w,checked:y,loose:!1,text:d,tokens:[]}),s.raw+=c}const r=s.items.at(-1);if(r)r.raw=r.raw.trimEnd(),r.text=r.text.trimEnd();else return;s.raw=s.raw.trimEnd();for(let l=0;l<s.items.length;l++)if(this.lexer.state.top=!1,s.items[l].tokens=this.lexer.blockTokens(s.items[l].text,[]),!s.loose){const c=s.items[l].tokens.filter(p=>p.type==="space"),d=c.length>0&&c.some(p=>this.rules.other.anyLine.test(p.raw));s.loose=d}if(s.loose)for(let l=0;l<s.items.length;l++)s.items[l].loose=!0;return s}}html(e){const t=this.rules.block.html.exec(e);if(t)return{type:"html",block:!0,raw:t[0],pre:t[1]==="pre"||t[1]==="script"||t[1]==="style",text:t[0]}}def(e){const t=this.rules.block.def.exec(e);if(t){const n=t[1].toLowerCase().replace(this.rules.other.multipleSpaceGlobal," "),i=t[2]?t[2].replace(this.rules.other.hrefBrackets,"$1").replace(this.rules.inline.anyPunctuation,"$1"):"",s=t[3]?t[3].substring(1,t[3].length-1).replace(this.rules.inline.anyPunctuation,"$1"):t[3];return{type:"def",tag:n,raw:t[0],href:i,title:s}}}table(e){var a;const t=this.rules.block.table.exec(e);if(!t||!this.rules.other.tableDelimiter.test(t[2]))return;const n=Fp(t[1]),i=t[2].replace(this.rules.other.tableAlignChars,"").split("|"),s=(a=t[3])!=null&&a.trim()?t[3].replace(this.rules.other.tableRowBlankLine,"").split(`
`):[],o={type:"table",raw:t[0],header:[],align:[],rows:[]};if(n.length===i.length){for(const r of i)this.rules.other.tableAlignRight.test(r)?o.align.push("right"):this.rules.other.tableAlignCenter.test(r)?o.align.push("center"):this.rules.other.tableAlignLeft.test(r)?o.align.push("left"):o.align.push(null);for(let r=0;r<n.length;r++)o.header.push({text:n[r],tokens:this.lexer.inline(n[r]),header:!0,align:o.align[r]});for(const r of s)o.rows.push(Fp(r,o.header.length).map((l,c)=>({text:l,tokens:this.lexer.inline(l),header:!1,align:o.align[c]})));return o}}lheading(e){const t=this.rules.block.lheading.exec(e);if(t)return{type:"heading",raw:t[0],depth:t[2].charAt(0)==="="?1:2,text:t[1],tokens:this.lexer.inline(t[1])}}paragraph(e){const t=this.rules.block.paragraph.exec(e);if(t){const n=t[1].charAt(t[1].length-1)===`
`?t[1].slice(0,-1):t[1];return{type:"paragraph",raw:t[0],text:n,tokens:this.lexer.inline(n)}}}text(e){const t=this.rules.block.text.exec(e);if(t)return{type:"text",raw:t[0],text:t[0],tokens:this.lexer.inline(t[0])}}escape(e){const t=this.rules.inline.escape.exec(e);if(t)return{type:"escape",raw:t[0],text:t[1]}}tag(e){const t=this.rules.inline.tag.exec(e);if(t)return!this.lexer.state.inLink&&this.rules.other.startATag.test(t[0])?this.lexer.state.inLink=!0:this.lexer.state.inLink&&this.rules.other.endATag.test(t[0])&&(this.lexer.state.inLink=!1),!this.lexer.state.inRawBlock&&this.rules.other.startPreScriptTag.test(t[0])?this.lexer.state.inRawBlock=!0:this.lexer.state.inRawBlock&&this.rules.other.endPreScriptTag.test(t[0])&&(this.lexer.state.inRawBlock=!1),{type:"html",raw:t[0],inLink:this.lexer.state.inLink,inRawBlock:this.lexer.state.inRawBlock,block:!1,text:t[0]}}link(e){const t=this.rules.inline.link.exec(e);if(t){const n=t[2].trim();if(!this.options.pedantic&&this.rules.other.startAngleBracket.test(n)){if(!this.rules.other.endAngleBracket.test(n))return;const o=Ns(n.slice(0,-1),"\\");if((n.length-o.length)%2===0)return}else{const o=Qy(t[2],"()");if(o===-2)return;if(o>-1){const r=(t[0].indexOf("!")===0?5:4)+t[1].length+o;t[2]=t[2].substring(0,o),t[0]=t[0].substring(0,r).trim(),t[3]=""}}let i=t[2],s="";if(this.options.pedantic){const o=this.rules.other.pedanticHrefTitle.exec(i);o&&(i=o[1],s=o[3])}else s=t[3]?t[3].slice(1,-1):"";return i=i.trim(),this.rules.other.startAngleBracket.test(i)&&(this.options.pedantic&&!this.rules.other.endAngleBracket.test(n)?i=i.slice(1):i=i.slice(1,-1)),Up(t,{href:i&&i.replace(this.rules.inline.anyPunctuation,"$1"),title:s&&s.replace(this.rules.inline.anyPunctuation,"$1")},t[0],this.lexer,this.rules)}}reflink(e,t){let n;if((n=this.rules.inline.reflink.exec(e))||(n=this.rules.inline.nolink.exec(e))){const i=(n[2]||n[1]).replace(this.rules.other.multipleSpaceGlobal," "),s=t[i.toLowerCase()];if(!s){const o=n[0].charAt(0);return{type:"text",raw:o,text:o}}return Up(n,s,n[0],this.lexer,this.rules)}}emStrong(e,t,n=""){let i=this.rules.inline.emStrongLDelim.exec(e);if(!i||i[3]&&n.match(this.rules.other.unicodeAlphaNumeric))return;if(!(i[1]||i[2]||"")||!n||this.rules.inline.punctuation.exec(n)){const o=[...i[0]].length-1;let a,r,l=o,c=0;const d=i[0][0]==="*"?this.rules.inline.emStrongRDelimAst:this.rules.inline.emStrongRDelimUnd;for(d.lastIndex=0,t=t.slice(-1*e.length+o);(i=d.exec(t))!=null;){if(a=i[1]||i[2]||i[3]||i[4]||i[5]||i[6],!a)continue;if(r=[...a].length,i[3]||i[4]){l+=r;continue}else if((i[5]||i[6])&&o%3&&!((o+r)%3)){c+=r;continue}if(l-=r,l>0)continue;r=Math.min(r,r+l+c);const p=[...i[0]][0].length,f=e.slice(0,o+i.index+p+r);if(Math.min(o,r)%2){const v=f.slice(1,-1);return{type:"em",raw:f,text:v,tokens:this.lexer.inlineTokens(v)}}const g=f.slice(2,-2);return{type:"strong",raw:f,text:g,tokens:this.lexer.inlineTokens(g)}}}}codespan(e){const t=this.rules.inline.code.exec(e);if(t){let n=t[2].replace(this.rules.other.newLineCharGlobal," ");const i=this.rules.other.nonSpaceChar.test(n),s=this.rules.other.startingSpaceChar.test(n)&&this.rules.other.endingSpaceChar.test(n);return i&&s&&(n=n.substring(1,n.length-1)),{type:"codespan",raw:t[0],text:n}}}br(e){const t=this.rules.inline.br.exec(e);if(t)return{type:"br",raw:t[0]}}del(e){const t=this.rules.inline.del.exec(e);if(t)return{type:"del",raw:t[0],text:t[2],tokens:this.lexer.inlineTokens(t[2])}}autolink(e){const t=this.rules.inline.autolink.exec(e);if(t){let n,i;return t[2]==="@"?(n=t[1],i="mailto:"+n):(n=t[1],i=n),{type:"link",raw:t[0],text:n,href:i,tokens:[{type:"text",raw:n,text:n}]}}}url(e){var n;let t;if(t=this.rules.inline.url.exec(e)){let i,s;if(t[2]==="@")i=t[0],s="mailto:"+i;else{let o;do o=t[0],t[0]=((n=this.rules.inline._backpedal.exec(t[0]))==null?void 0:n[0])??"";while(o!==t[0]);i=t[0],t[1]==="www."?s="http://"+t[0]:s=t[0]}return{type:"link",raw:t[0],text:i,href:s,tokens:[{type:"text",raw:i,text:i}]}}}inlineText(e){const t=this.rules.inline.text.exec(e);if(t){const n=this.lexer.state.inRawBlock;return{type:"text",raw:t[0],text:t[0],escaped:n}}}},tn=class Sp{constructor(t){ue(this,"tokens");ue(this,"options");ue(this,"state");ue(this,"tokenizer");ue(this,"inlineQueue");this.tokens=[],this.tokens.links=Object.create(null),this.options=t||Fe,this.options.tokenizer=this.options.tokenizer||new _a,this.tokenizer=this.options.tokenizer,this.tokenizer.options=this.options,this.tokenizer.lexer=this,this.inlineQueue=[],this.state={inLink:!1,inRawBlock:!1,top:!0};const n={other:Ue,block:ka.normal,inline:qs.normal};this.options.pedantic?(n.block=ka.pedantic,n.inline=qs.pedantic):this.options.gfm&&(n.block=ka.gfm,this.options.breaks?n.inline=qs.breaks:n.inline=qs.gfm),this.tokenizer.rules=n}static get rules(){return{block:ka,inline:qs}}static lex(t,n){return new Sp(n).lex(t)}static lexInline(t,n){return new Sp(n).inlineTokens(t)}lex(t){t=t.replace(Ue.carriageReturn,`
`),this.blockTokens(t,this.tokens);for(let n=0;n<this.inlineQueue.length;n++){const i=this.inlineQueue[n];this.inlineTokens(i.src,i.tokens)}return this.inlineQueue=[],this.tokens}blockTokens(t,n=[],i=!1){var s,o,a;for(this.options.pedantic&&(t=t.replace(Ue.tabCharGlobal,"    ").replace(Ue.spaceLine,""));t;){let r;if((o=(s=this.options.extensions)==null?void 0:s.block)!=null&&o.some(c=>(r=c.call({lexer:this},t,n))?(t=t.substring(r.raw.length),n.push(r),!0):!1))continue;if(r=this.tokenizer.space(t)){t=t.substring(r.raw.length);const c=n.at(-1);r.raw.length===1&&c!==void 0?c.raw+=`
`:n.push(r);continue}if(r=this.tokenizer.code(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="paragraph"||(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.at(-1).src=c.text):n.push(r);continue}if(r=this.tokenizer.fences(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.heading(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.hr(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.blockquote(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.list(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.html(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.def(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="paragraph"||(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.raw,this.inlineQueue.at(-1).src=c.text):this.tokens.links[r.tag]||(this.tokens.links[r.tag]={href:r.href,title:r.title});continue}if(r=this.tokenizer.table(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.lheading(t)){t=t.substring(r.raw.length),n.push(r);continue}let l=t;if((a=this.options.extensions)!=null&&a.startBlock){let c=1/0;const d=t.slice(1);let p;this.options.extensions.startBlock.forEach(f=>{p=f.call({lexer:this},d),typeof p=="number"&&p>=0&&(c=Math.min(c,p))}),c<1/0&&c>=0&&(l=t.substring(0,c+1))}if(this.state.top&&(r=this.tokenizer.paragraph(l))){const c=n.at(-1);i&&(c==null?void 0:c.type)==="paragraph"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=c.text):n.push(r),i=l.length!==t.length,t=t.substring(r.raw.length);continue}if(r=this.tokenizer.text(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=c.text):n.push(r);continue}if(t){const c="Infinite loop on byte: "+t.charCodeAt(0);if(this.options.silent){console.error(c);break}else throw new Error(c)}}return this.state.top=!0,n}inline(t,n=[]){return this.inlineQueue.push({src:t,tokens:n}),n}inlineTokens(t,n=[]){var r,l,c;let i=t,s=null;if(this.tokens.links){const d=Object.keys(this.tokens.links);if(d.length>0)for(;(s=this.tokenizer.rules.inline.reflinkSearch.exec(i))!=null;)d.includes(s[0].slice(s[0].lastIndexOf("[")+1,-1))&&(i=i.slice(0,s.index)+"["+"a".repeat(s[0].length-2)+"]"+i.slice(this.tokenizer.rules.inline.reflinkSearch.lastIndex))}for(;(s=this.tokenizer.rules.inline.anyPunctuation.exec(i))!=null;)i=i.slice(0,s.index)+"++"+i.slice(this.tokenizer.rules.inline.anyPunctuation.lastIndex);for(;(s=this.tokenizer.rules.inline.blockSkip.exec(i))!=null;)i=i.slice(0,s.index)+"["+"a".repeat(s[0].length-2)+"]"+i.slice(this.tokenizer.rules.inline.blockSkip.lastIndex);let o=!1,a="";for(;t;){o||(a=""),o=!1;let d;if((l=(r=this.options.extensions)==null?void 0:r.inline)!=null&&l.some(f=>(d=f.call({lexer:this},t,n))?(t=t.substring(d.raw.length),n.push(d),!0):!1))continue;if(d=this.tokenizer.escape(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.tag(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.link(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.reflink(t,this.tokens.links)){t=t.substring(d.raw.length);const f=n.at(-1);d.type==="text"&&(f==null?void 0:f.type)==="text"?(f.raw+=d.raw,f.text+=d.text):n.push(d);continue}if(d=this.tokenizer.emStrong(t,i,a)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.codespan(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.br(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.del(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.autolink(t)){t=t.substring(d.raw.length),n.push(d);continue}if(!this.state.inLink&&(d=this.tokenizer.url(t))){t=t.substring(d.raw.length),n.push(d);continue}let p=t;if((c=this.options.extensions)!=null&&c.startInline){let f=1/0;const g=t.slice(1);let v;this.options.extensions.startInline.forEach(w=>{v=w.call({lexer:this},g),typeof v=="number"&&v>=0&&(f=Math.min(f,v))}),f<1/0&&f>=0&&(p=t.substring(0,f+1))}if(d=this.tokenizer.inlineText(p)){t=t.substring(d.raw.length),d.raw.slice(-1)!=="_"&&(a=d.raw.slice(-1)),o=!0;const f=n.at(-1);(f==null?void 0:f.type)==="text"?(f.raw+=d.raw,f.text+=d.text):n.push(d);continue}if(t){const f="Infinite loop on byte: "+t.charCodeAt(0);if(this.options.silent){console.error(f);break}else throw new Error(f)}}return n}},Ea=class{constructor(e){ue(this,"options");ue(this,"parser");this.options=e||Fe}space(e){return""}code({text:e,lang:t,escaped:n}){var o;const i=(o=(t||"").match(Ue.notSpaceStart))==null?void 0:o[0],s=e.replace(Ue.endingNewline,"")+`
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
`}strong({tokens:e}){return`<strong>${this.parser.parseInline(e)}</strong>`}em({tokens:e}){return`<em>${this.parser.parseInline(e)}</em>`}codespan({text:e}){return`<code>${Dt(e,!0)}</code>`}br(e){return"<br>"}del({tokens:e}){return`<del>${this.parser.parseInline(e)}</del>`}link({href:e,title:t,tokens:n}){const i=this.parser.parseInline(n),s=Hp(e);if(s===null)return i;e=s;let o='<a href="'+e+'"';return t&&(o+=' title="'+Dt(t)+'"'),o+=">"+i+"</a>",o}image({href:e,title:t,text:n,tokens:i}){i&&(n=this.parser.parseInline(i,this.parser.textRenderer));const s=Hp(e);if(s===null)return Dt(n);e=s;let o=`<img src="${e}" alt="${n}"`;return t&&(o+=` title="${Dt(t)}"`),o+=">",o}text(e){return"tokens"in e&&e.tokens?this.parser.parseInline(e.tokens):"escaped"in e&&e.escaped?e.text:Dt(e.text)}},Ul=class{strong({text:e}){return e}em({text:e}){return e}codespan({text:e}){return e}del({text:e}){return e}html({text:e}){return e}text({text:e}){return e}link({text:e}){return""+e}image({text:e}){return""+e}br(){return""}},nn=class Tp{constructor(t){ue(this,"options");ue(this,"renderer");ue(this,"textRenderer");this.options=t||Fe,this.options.renderer=this.options.renderer||new Ea,this.renderer=this.options.renderer,this.renderer.options=this.options,this.renderer.parser=this,this.textRenderer=new Ul}static parse(t,n){return new Tp(n).parse(t)}static parseInline(t,n){return new Tp(n).parseInline(t)}parse(t,n=!0){var s,o;let i="";for(let a=0;a<t.length;a++){const r=t[a];if((o=(s=this.options.extensions)==null?void 0:s.renderers)!=null&&o[r.type]){const c=r,d=this.options.extensions.renderers[c.type].call({parser:this},c);if(d!==!1||!["space","hr","heading","code","table","blockquote","list","html","paragraph","text"].includes(c.type)){i+=d||"";continue}}const l=r;switch(l.type){case"space":{i+=this.renderer.space(l);continue}case"hr":{i+=this.renderer.hr(l);continue}case"heading":{i+=this.renderer.heading(l);continue}case"code":{i+=this.renderer.code(l);continue}case"table":{i+=this.renderer.table(l);continue}case"blockquote":{i+=this.renderer.blockquote(l);continue}case"list":{i+=this.renderer.list(l);continue}case"html":{i+=this.renderer.html(l);continue}case"paragraph":{i+=this.renderer.paragraph(l);continue}case"text":{let c=l,d=this.renderer.text(c);for(;a+1<t.length&&t[a+1].type==="text";)c=t[++a],d+=`
`+this.renderer.text(c);n?i+=this.renderer.paragraph({type:"paragraph",raw:d,text:d,tokens:[{type:"text",raw:d,text:d,escaped:!0}]}):i+=d;continue}default:{const c='Token with "'+l.type+'" type was not found.';if(this.options.silent)return console.error(c),"";throw new Error(c)}}}return i}parseInline(t,n=this.renderer){var s,o;let i="";for(let a=0;a<t.length;a++){const r=t[a];if((o=(s=this.options.extensions)==null?void 0:s.renderers)!=null&&o[r.type]){const c=this.options.extensions.renderers[r.type].call({parser:this},r);if(c!==!1||!["escape","html","link","image","strong","em","codespan","br","del","text"].includes(r.type)){i+=c||"";continue}}const l=r;switch(l.type){case"escape":{i+=n.text(l);break}case"html":{i+=n.html(l);break}case"link":{i+=n.link(l);break}case"image":{i+=n.image(l);break}case"strong":{i+=n.strong(l);break}case"em":{i+=n.em(l);break}case"codespan":{i+=n.codespan(l);break}case"br":{i+=n.br(l);break}case"del":{i+=n.del(l);break}case"text":{i+=n.text(l);break}default:{const c='Token with "'+l.type+'" type was not found.';if(this.options.silent)return console.error(c),"";throw new Error(c)}}}return i}},xa=(hp=class{constructor(e){ue(this,"options");ue(this,"block");this.options=e||Fe}preprocess(e){return e}postprocess(e){return e}processAllTokens(e){return e}provideLexer(){return this.block?tn.lex:tn.lexInline}provideParser(){return this.block?nn.parse:nn.parseInline}},ue(hp,"passThroughHooks",new Set(["preprocess","postprocess","processAllTokens"])),hp),Xy=class{constructor(...e){ue(this,"defaults",en());ue(this,"options",this.setOptions);ue(this,"parse",this.parseMarkdown(!0));ue(this,"parseInline",this.parseMarkdown(!1));ue(this,"Parser",nn);ue(this,"Renderer",Ea);ue(this,"TextRenderer",Ul);ue(this,"Lexer",tn);ue(this,"Tokenizer",_a);ue(this,"Hooks",xa);this.use(...e)}walkTokens(e,t){var i,s;let n=[];for(const o of e)switch(n=n.concat(t.call(this,o)),o.type){case"table":{const a=o;for(const r of a.header)n=n.concat(this.walkTokens(r.tokens,t));for(const r of a.rows)for(const l of r)n=n.concat(this.walkTokens(l.tokens,t));break}case"list":{const a=o;n=n.concat(this.walkTokens(a.items,t));break}default:{const a=o;(s=(i=this.defaults.extensions)==null?void 0:i.childTokens)!=null&&s[a.type]?this.defaults.extensions.childTokens[a.type].forEach(r=>{const l=a[r].flat(1/0);n=n.concat(this.walkTokens(l,t))}):a.tokens&&(n=n.concat(this.walkTokens(a.tokens,t)))}}return n}use(...e){const t=this.defaults.extensions||{renderers:{},childTokens:{}};return e.forEach(n=>{const i={...n};if(i.async=this.defaults.async||i.async||!1,n.extensions&&(n.extensions.forEach(s=>{if(!s.name)throw new Error("extension name required");if("renderer"in s){const o=t.renderers[s.name];o?t.renderers[s.name]=function(...a){let r=s.renderer.apply(this,a);return r===!1&&(r=o.apply(this,a)),r}:t.renderers[s.name]=s.renderer}if("tokenizer"in s){if(!s.level||s.level!=="block"&&s.level!=="inline")throw new Error("extension level must be 'block' or 'inline'");const o=t[s.level];o?o.unshift(s.tokenizer):t[s.level]=[s.tokenizer],s.start&&(s.level==="block"?t.startBlock?t.startBlock.push(s.start):t.startBlock=[s.start]:s.level==="inline"&&(t.startInline?t.startInline.push(s.start):t.startInline=[s.start]))}"childTokens"in s&&s.childTokens&&(t.childTokens[s.name]=s.childTokens)}),i.extensions=t),n.renderer){const s=this.defaults.renderer||new Ea(this.defaults);for(const o in n.renderer){if(!(o in s))throw new Error(`renderer '${o}' does not exist`);if(["options","parser"].includes(o))continue;const a=o,r=n.renderer[a],l=s[a];s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d||""}}i.renderer=s}if(n.tokenizer){const s=this.defaults.tokenizer||new _a(this.defaults);for(const o in n.tokenizer){if(!(o in s))throw new Error(`tokenizer '${o}' does not exist`);if(["options","rules","lexer"].includes(o))continue;const a=o,r=n.tokenizer[a],l=s[a];s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d}}i.tokenizer=s}if(n.hooks){const s=this.defaults.hooks||new xa;for(const o in n.hooks){if(!(o in s))throw new Error(`hook '${o}' does not exist`);if(["options","block"].includes(o))continue;const a=o,r=n.hooks[a],l=s[a];xa.passThroughHooks.has(o)?s[a]=c=>{if(this.defaults.async)return Promise.resolve(r.call(s,c)).then(p=>l.call(s,p));const d=r.call(s,c);return l.call(s,d)}:s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d}}i.hooks=s}if(n.walkTokens){const s=this.defaults.walkTokens,o=n.walkTokens;i.walkTokens=function(a){let r=[];return r.push(o.call(this,a)),s&&(r=r.concat(s.call(this,a))),r}}this.defaults={...this.defaults,...i}}),this}setOptions(e){return this.defaults={...this.defaults,...e},this}lexer(e,t){return tn.lex(e,t??this.defaults)}parser(e,t){return nn.parse(e,t??this.defaults)}parseMarkdown(e){return(n,i)=>{const s={...i},o={...this.defaults,...s},a=this.onError(!!o.silent,!!o.async);if(this.defaults.async===!0&&s.async===!1)return a(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));if(typeof n>"u"||n===null)return a(new Error("marked(): input parameter is undefined or null"));if(typeof n!="string")return a(new Error("marked(): input parameter is of type "+Object.prototype.toString.call(n)+", string expected"));o.hooks&&(o.hooks.options=o,o.hooks.block=e);const r=o.hooks?o.hooks.provideLexer():e?tn.lex:tn.lexInline,l=o.hooks?o.hooks.provideParser():e?nn.parse:nn.parseInline;if(o.async)return Promise.resolve(o.hooks?o.hooks.preprocess(n):n).then(c=>r(c,o)).then(c=>o.hooks?o.hooks.processAllTokens(c):c).then(c=>o.walkTokens?Promise.all(this.walkTokens(c,o.walkTokens)).then(()=>c):c).then(c=>l(c,o)).then(c=>o.hooks?o.hooks.postprocess(c):c).catch(a);try{o.hooks&&(n=o.hooks.preprocess(n));let c=r(n,o);o.hooks&&(c=o.hooks.processAllTokens(c)),o.walkTokens&&this.walkTokens(c,o.walkTokens);let d=l(c,o);return o.hooks&&(d=o.hooks.postprocess(d)),d}catch(c){return a(c)}}}onError(e,t){return n=>{if(n.message+=`
Please report this to https://github.com/markedjs/marked.`,e){const i="<p>An error occurred:</p><pre>"+Dt(n.message+"",!0)+"</pre>";return t?Promise.resolve(i):i}if(t)return Promise.reject(n);throw n}}},zn=new Xy;function X(e,t){return zn.parse(e,t)}X.options=X.setOptions=function(e){return zn.setOptions(e),X.defaults=zn.defaults,Gn(X.defaults),X},X.getDefaults=en,X.defaults=Fe,X.use=function(...e){return zn.use(...e),X.defaults=zn.defaults,Gn(X.defaults),X},X.walkTokens=function(e,t){return zn.walkTokens(e,t)},X.parseInline=zn.parseInline,X.Parser=nn,X.parser=nn.parse,X.Renderer=Ea,X.TextRenderer=Ul,X.Lexer=tn,X.lexer=tn.lex,X.Tokenizer=_a,X.Hooks=xa,X.parse=X,X.options,X.setOptions,X.use,X.walkTokens,X.parseInline,nn.parse,tn.lex;/*! @license DOMPurify 3.3.1 | (c) Cure53 and other contributors | Released under the Apache license 2.0 and Mozilla Public License 2.0 | github.com/cure53/DOMPurify/blob/3.3.1/LICENSE */const{entries:Gp,setPrototypeOf:zp,isFrozen:Jy,getPrototypeOf:ew,getOwnPropertyDescriptor:tw}=Object;let{freeze:Ge,seal:pt,create:Gl}=Object,{apply:zl,construct:Vl}=typeof Reflect<"u"&&Reflect;Ge||(Ge=function(t){return t}),pt||(pt=function(t){return t}),zl||(zl=function(t,n){for(var i=arguments.length,s=new Array(i>2?i-2:0),o=2;o<i;o++)s[o-2]=arguments[o];return t.apply(n,s)}),Vl||(Vl=function(t){for(var n=arguments.length,i=new Array(n>1?n-1:0),s=1;s<n;s++)i[s-1]=arguments[s];return new t(...i)});const Ia=Ve(Array.prototype.forEach),nw=Ve(Array.prototype.lastIndexOf),Vp=Ve(Array.prototype.pop),Os=Ve(Array.prototype.push),iw=Ve(Array.prototype.splice),Sa=Ve(String.prototype.toLowerCase),Kl=Ve(String.prototype.toString),Wl=Ve(String.prototype.match),Hs=Ve(String.prototype.replace),sw=Ve(String.prototype.indexOf),ow=Ve(String.prototype.trim),Et=Ve(Object.prototype.hasOwnProperty),ze=Ve(RegExp.prototype.test),Fs=aw(TypeError);function Ve(e){return function(t){t instanceof RegExp&&(t.lastIndex=0);for(var n=arguments.length,i=new Array(n>1?n-1:0),s=1;s<n;s++)i[s-1]=arguments[s];return zl(e,t,i)}}function aw(e){return function(){for(var t=arguments.length,n=new Array(t),i=0;i<t;i++)n[i]=arguments[i];return Vl(e,n)}}function z(e,t){let n=arguments.length>2&&arguments[2]!==void 0?arguments[2]:Sa;zp&&zp(e,null);let i=t.length;for(;i--;){let s=t[i];if(typeof s=="string"){const o=n(s);o!==s&&(Jy(t)||(t[i]=o),s=o)}e[s]=!0}return e}function rw(e){for(let t=0;t<e.length;t++)Et(e,t)||(e[t]=null);return e}function Mt(e){const t=Gl(null);for(const[n,i]of Gp(e))Et(e,n)&&(Array.isArray(i)?t[n]=rw(i):i&&typeof i=="object"&&i.constructor===Object?t[n]=Mt(i):t[n]=i);return t}function Us(e,t){for(;e!==null;){const i=tw(e,t);if(i){if(i.get)return Ve(i.get);if(typeof i.value=="function")return Ve(i.value)}e=ew(e)}function n(){return null}return n}const Kp=Ge(["a","abbr","acronym","address","area","article","aside","audio","b","bdi","bdo","big","blink","blockquote","body","br","button","canvas","caption","center","cite","code","col","colgroup","content","data","datalist","dd","decorator","del","details","dfn","dialog","dir","div","dl","dt","element","em","fieldset","figcaption","figure","font","footer","form","h1","h2","h3","h4","h5","h6","head","header","hgroup","hr","html","i","img","input","ins","kbd","label","legend","li","main","map","mark","marquee","menu","menuitem","meter","nav","nobr","ol","optgroup","option","output","p","picture","pre","progress","q","rp","rt","ruby","s","samp","search","section","select","shadow","slot","small","source","spacer","span","strike","strong","style","sub","summary","sup","table","tbody","td","template","textarea","tfoot","th","thead","time","tr","track","tt","u","ul","var","video","wbr"]),Yl=Ge(["svg","a","altglyph","altglyphdef","altglyphitem","animatecolor","animatemotion","animatetransform","circle","clippath","defs","desc","ellipse","enterkeyhint","exportparts","filter","font","g","glyph","glyphref","hkern","image","inputmode","line","lineargradient","marker","mask","metadata","mpath","part","path","pattern","polygon","polyline","radialgradient","rect","stop","style","switch","symbol","text","textpath","title","tref","tspan","view","vkern"]),Ql=Ge(["feBlend","feColorMatrix","feComponentTransfer","feComposite","feConvolveMatrix","feDiffuseLighting","feDisplacementMap","feDistantLight","feDropShadow","feFlood","feFuncA","feFuncB","feFuncG","feFuncR","feGaussianBlur","feImage","feMerge","feMergeNode","feMorphology","feOffset","fePointLight","feSpecularLighting","feSpotLight","feTile","feTurbulence"]),lw=Ge(["animate","color-profile","cursor","discard","font-face","font-face-format","font-face-name","font-face-src","font-face-uri","foreignobject","hatch","hatchpath","mesh","meshgradient","meshpatch","meshrow","missing-glyph","script","set","solidcolor","unknown","use"]),Zl=Ge(["math","menclose","merror","mfenced","mfrac","mglyph","mi","mlabeledtr","mmultiscripts","mn","mo","mover","mpadded","mphantom","mroot","mrow","ms","mspace","msqrt","mstyle","msub","msup","msubsup","mtable","mtd","mtext","mtr","munder","munderover","mprescripts"]),cw=Ge(["maction","maligngroup","malignmark","mlongdiv","mscarries","mscarry","msgroup","mstack","msline","msrow","semantics","annotation","annotation-xml","mprescripts","none"]),Wp=Ge(["#text"]),Yp=Ge(["accept","action","align","alt","autocapitalize","autocomplete","autopictureinpicture","autoplay","background","bgcolor","border","capture","cellpadding","cellspacing","checked","cite","class","clear","color","cols","colspan","controls","controlslist","coords","crossorigin","datetime","decoding","default","dir","disabled","disablepictureinpicture","disableremoteplayback","download","draggable","enctype","enterkeyhint","exportparts","face","for","headers","height","hidden","high","href","hreflang","id","inert","inputmode","integrity","ismap","kind","label","lang","list","loading","loop","low","max","maxlength","media","method","min","minlength","multiple","muted","name","nonce","noshade","novalidate","nowrap","open","optimum","part","pattern","placeholder","playsinline","popover","popovertarget","popovertargetaction","poster","preload","pubdate","radiogroup","readonly","rel","required","rev","reversed","role","rows","rowspan","spellcheck","scope","selected","shape","size","sizes","slot","span","srclang","start","src","srcset","step","style","summary","tabindex","title","translate","type","usemap","valign","value","width","wrap","xmlns","slot"]),Xl=Ge(["accent-height","accumulate","additive","alignment-baseline","amplitude","ascent","attributename","attributetype","azimuth","basefrequency","baseline-shift","begin","bias","by","class","clip","clippathunits","clip-path","clip-rule","color","color-interpolation","color-interpolation-filters","color-profile","color-rendering","cx","cy","d","dx","dy","diffuseconstant","direction","display","divisor","dur","edgemode","elevation","end","exponent","fill","fill-opacity","fill-rule","filter","filterunits","flood-color","flood-opacity","font-family","font-size","font-size-adjust","font-stretch","font-style","font-variant","font-weight","fx","fy","g1","g2","glyph-name","glyphref","gradientunits","gradienttransform","height","href","id","image-rendering","in","in2","intercept","k","k1","k2","k3","k4","kerning","keypoints","keysplines","keytimes","lang","lengthadjust","letter-spacing","kernelmatrix","kernelunitlength","lighting-color","local","marker-end","marker-mid","marker-start","markerheight","markerunits","markerwidth","maskcontentunits","maskunits","max","mask","mask-type","media","method","mode","min","name","numoctaves","offset","operator","opacity","order","orient","orientation","origin","overflow","paint-order","path","pathlength","patterncontentunits","patterntransform","patternunits","points","preservealpha","preserveaspectratio","primitiveunits","r","rx","ry","radius","refx","refy","repeatcount","repeatdur","restart","result","rotate","scale","seed","shape-rendering","slope","specularconstant","specularexponent","spreadmethod","startoffset","stddeviation","stitchtiles","stop-color","stop-opacity","stroke-dasharray","stroke-dashoffset","stroke-linecap","stroke-linejoin","stroke-miterlimit","stroke-opacity","stroke","stroke-width","style","surfacescale","systemlanguage","tabindex","tablevalues","targetx","targety","transform","transform-origin","text-anchor","text-decoration","text-rendering","textlength","type","u1","u2","unicode","values","viewbox","visibility","version","vert-adv-y","vert-origin-x","vert-origin-y","width","word-spacing","wrap","writing-mode","xchannelselector","ychannelselector","x","x1","x2","xmlns","y","y1","y2","z","zoomandpan"]),Qp=Ge(["accent","accentunder","align","bevelled","close","columnsalign","columnlines","columnspan","denomalign","depth","dir","display","displaystyle","encoding","fence","frame","height","href","id","largeop","length","linethickness","lspace","lquote","mathbackground","mathcolor","mathsize","mathvariant","maxsize","minsize","movablelimits","notation","numalign","open","rowalign","rowlines","rowspacing","rowspan","rspace","rquote","scriptlevel","scriptminsize","scriptsizemultiplier","selection","separator","separators","stretchy","subscriptshift","supscriptshift","symmetric","voffset","width","xmlns"]),Ta=Ge(["xlink:href","xml:id","xlink:title","xml:space","xmlns:xlink"]),dw=pt(/\{\{[\w\W]*|[\w\W]*\}\}/gm),uw=pt(/<%[\w\W]*|[\w\W]*%>/gm),pw=pt(/\$\{[\w\W]*/gm),mw=pt(/^data-[\-\w.\u00B7-\uFFFF]+$/),fw=pt(/^aria-[\-\w]+$/),Zp=pt(/^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i),gw=pt(/^(?:\w+script|data):/i),hw=pt(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g),Xp=pt(/^html$/i),vw=pt(/^[a-z][.\w]*(-[.\w]+)+$/i);var Jp=Object.freeze({__proto__:null,ARIA_ATTR:fw,ATTR_WHITESPACE:hw,CUSTOM_ELEMENT:vw,DATA_ATTR:mw,DOCTYPE_NAME:Xp,ERB_EXPR:uw,IS_ALLOWED_URI:Zp,IS_SCRIPT_OR_DATA:gw,MUSTACHE_EXPR:dw,TMPLIT_EXPR:pw});const Gs={element:1,text:3,progressingInstruction:7,comment:8,document:9},bw=function(){return typeof window>"u"?null:window},yw=function(t,n){if(typeof t!="object"||typeof t.createPolicy!="function")return null;let i=null;const s="data-tt-policy-suffix";n&&n.hasAttribute(s)&&(i=n.getAttribute(s));const o="dompurify"+(i?"#"+i:"");try{return t.createPolicy(o,{createHTML(a){return a},createScriptURL(a){return a}})}catch{return console.warn("TrustedTypes policy "+o+" could not be created."),null}},em=function(){return{afterSanitizeAttributes:[],afterSanitizeElements:[],afterSanitizeShadowDOM:[],beforeSanitizeAttributes:[],beforeSanitizeElements:[],beforeSanitizeShadowDOM:[],uponSanitizeAttribute:[],uponSanitizeElement:[],uponSanitizeShadowNode:[]}};function tm(){let e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:bw();const t=P=>tm(P);if(t.version="3.3.1",t.removed=[],!e||!e.document||e.document.nodeType!==Gs.document||!e.Element)return t.isSupported=!1,t;let{document:n}=e;const i=n,s=i.currentScript,{DocumentFragment:o,HTMLTemplateElement:a,Node:r,Element:l,NodeFilter:c,NamedNodeMap:d=e.NamedNodeMap||e.MozNamedAttrMap,HTMLFormElement:p,DOMParser:f,trustedTypes:g}=e,v=l.prototype,w=Us(v,"cloneNode"),y=Us(v,"remove"),k=Us(v,"nextSibling"),$=Us(v,"childNodes"),E=Us(v,"parentNode");if(typeof a=="function"){const P=n.createElement("template");P.content&&P.content.ownerDocument&&(n=P.content.ownerDocument)}let L,q="";const{implementation:F,createNodeIterator:j,createDocumentFragment:ie,getElementsByTagName:Z}=n,{importNode:S}=i;let U=em();t.isSupported=typeof Gp=="function"&&typeof E=="function"&&F&&F.createHTMLDocument!==void 0;const{MUSTACHE_EXPR:x,ERB_EXPR:D,TMPLIT_EXPR:M,DATA_ATTR:me,ARIA_ATTR:tt,IS_SCRIPT_OR_DATA:nt,ATTR_WHITESPACE:_t,CUSTOM_ELEMENT:vn}=Jp;let{IS_ALLOWED_URI:Qt}=Jp,de=null;const ce=z({},[...Kp,...Yl,...Ql,...Zl,...Wp]);let Ie=null;const Zt=z({},[...Yp,...Xl,...Qp,...Ta]);let se=Object.seal(Gl(null,{tagNameCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},attributeNameCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},allowCustomizedBuiltInElements:{writable:!0,configurable:!1,enumerable:!0,value:!1}})),wi=null,B=null;const fe=Object.seal(Gl(null,{tagCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},attributeCheck:{writable:!0,configurable:!1,enumerable:!0,value:null}}));let Ls=!0,As=!0,ga=!1,ha=!0,bn=!1,Tl=!0,$i=!1,vp=!1,bp=!1,Cs=!1,Ll=!1,Al=!1,ey=!0,ty=!1;const SA="user-content-";let yp=!0,va=!1,Bs={},Xt=null;const wp=z({},["annotation-xml","audio","colgroup","desc","foreignobject","head","iframe","math","mi","mn","mo","ms","mtext","noembed","noframes","noscript","plaintext","script","style","svg","template","thead","title","video","xmp"]);let ny=null;const iy=z({},["audio","video","img","source","image","track"]);let $p=null;const sy=z({},["alt","class","for","id","label","name","pattern","placeholder","role","summary","title","value","style","xmlns"]),Cl="http://www.w3.org/1998/Math/MathML",Bl="http://www.w3.org/2000/svg",yn="http://www.w3.org/1999/xhtml";let Ds=yn,kp=!1,_p=null;const TA=z({},[Cl,Bl,yn],Kl);let Dl=z({},["mi","mo","mn","ms","mtext"]),Ml=z({},["annotation-xml"]);const LA=z({},["title","style","font","a","script"]);let ba=null;const AA=["application/xhtml+xml","text/html"],CA="text/html";let Te=null,Ms=null;const BA=n.createElement("form"),oy=function(b){return b instanceof RegExp||b instanceof Function},Ep=function(){let b=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};if(!(Ms&&Ms===b)){if((!b||typeof b!="object")&&(b={}),b=Mt(b),ba=AA.indexOf(b.PARSER_MEDIA_TYPE)===-1?CA:b.PARSER_MEDIA_TYPE,Te=ba==="application/xhtml+xml"?Kl:Sa,de=Et(b,"ALLOWED_TAGS")?z({},b.ALLOWED_TAGS,Te):ce,Ie=Et(b,"ALLOWED_ATTR")?z({},b.ALLOWED_ATTR,Te):Zt,_p=Et(b,"ALLOWED_NAMESPACES")?z({},b.ALLOWED_NAMESPACES,Kl):TA,$p=Et(b,"ADD_URI_SAFE_ATTR")?z(Mt(sy),b.ADD_URI_SAFE_ATTR,Te):sy,ny=Et(b,"ADD_DATA_URI_TAGS")?z(Mt(iy),b.ADD_DATA_URI_TAGS,Te):iy,Xt=Et(b,"FORBID_CONTENTS")?z({},b.FORBID_CONTENTS,Te):wp,wi=Et(b,"FORBID_TAGS")?z({},b.FORBID_TAGS,Te):Mt({}),B=Et(b,"FORBID_ATTR")?z({},b.FORBID_ATTR,Te):Mt({}),Bs=Et(b,"USE_PROFILES")?b.USE_PROFILES:!1,Ls=b.ALLOW_ARIA_ATTR!==!1,As=b.ALLOW_DATA_ATTR!==!1,ga=b.ALLOW_UNKNOWN_PROTOCOLS||!1,ha=b.ALLOW_SELF_CLOSE_IN_ATTR!==!1,bn=b.SAFE_FOR_TEMPLATES||!1,Tl=b.SAFE_FOR_XML!==!1,$i=b.WHOLE_DOCUMENT||!1,Cs=b.RETURN_DOM||!1,Ll=b.RETURN_DOM_FRAGMENT||!1,Al=b.RETURN_TRUSTED_TYPE||!1,bp=b.FORCE_BODY||!1,ey=b.SANITIZE_DOM!==!1,ty=b.SANITIZE_NAMED_PROPS||!1,yp=b.KEEP_CONTENT!==!1,va=b.IN_PLACE||!1,Qt=b.ALLOWED_URI_REGEXP||Zp,Ds=b.NAMESPACE||yn,Dl=b.MATHML_TEXT_INTEGRATION_POINTS||Dl,Ml=b.HTML_INTEGRATION_POINTS||Ml,se=b.CUSTOM_ELEMENT_HANDLING||{},b.CUSTOM_ELEMENT_HANDLING&&oy(b.CUSTOM_ELEMENT_HANDLING.tagNameCheck)&&(se.tagNameCheck=b.CUSTOM_ELEMENT_HANDLING.tagNameCheck),b.CUSTOM_ELEMENT_HANDLING&&oy(b.CUSTOM_ELEMENT_HANDLING.attributeNameCheck)&&(se.attributeNameCheck=b.CUSTOM_ELEMENT_HANDLING.attributeNameCheck),b.CUSTOM_ELEMENT_HANDLING&&typeof b.CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements=="boolean"&&(se.allowCustomizedBuiltInElements=b.CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements),bn&&(As=!1),Ll&&(Cs=!0),Bs&&(de=z({},Wp),Ie=[],Bs.html===!0&&(z(de,Kp),z(Ie,Yp)),Bs.svg===!0&&(z(de,Yl),z(Ie,Xl),z(Ie,Ta)),Bs.svgFilters===!0&&(z(de,Ql),z(Ie,Xl),z(Ie,Ta)),Bs.mathMl===!0&&(z(de,Zl),z(Ie,Qp),z(Ie,Ta))),b.ADD_TAGS&&(typeof b.ADD_TAGS=="function"?fe.tagCheck=b.ADD_TAGS:(de===ce&&(de=Mt(de)),z(de,b.ADD_TAGS,Te))),b.ADD_ATTR&&(typeof b.ADD_ATTR=="function"?fe.attributeCheck=b.ADD_ATTR:(Ie===Zt&&(Ie=Mt(Ie)),z(Ie,b.ADD_ATTR,Te))),b.ADD_URI_SAFE_ATTR&&z($p,b.ADD_URI_SAFE_ATTR,Te),b.FORBID_CONTENTS&&(Xt===wp&&(Xt=Mt(Xt)),z(Xt,b.FORBID_CONTENTS,Te)),b.ADD_FORBID_CONTENTS&&(Xt===wp&&(Xt=Mt(Xt)),z(Xt,b.ADD_FORBID_CONTENTS,Te)),yp&&(de["#text"]=!0),$i&&z(de,["html","head","body"]),de.table&&(z(de,["tbody"]),delete wi.tbody),b.TRUSTED_TYPES_POLICY){if(typeof b.TRUSTED_TYPES_POLICY.createHTML!="function")throw Fs('TRUSTED_TYPES_POLICY configuration option must provide a "createHTML" hook.');if(typeof b.TRUSTED_TYPES_POLICY.createScriptURL!="function")throw Fs('TRUSTED_TYPES_POLICY configuration option must provide a "createScriptURL" hook.');L=b.TRUSTED_TYPES_POLICY,q=L.createHTML("")}else L===void 0&&(L=yw(g,s)),L!==null&&typeof q=="string"&&(q=L.createHTML(""));Ge&&Ge(b),Ms=b}},ay=z({},[...Yl,...Ql,...lw]),ry=z({},[...Zl,...cw]),DA=function(b){let T=E(b);(!T||!T.tagName)&&(T={namespaceURI:Ds,tagName:"template"});const R=Sa(b.tagName),be=Sa(T.tagName);return _p[b.namespaceURI]?b.namespaceURI===Bl?T.namespaceURI===yn?R==="svg":T.namespaceURI===Cl?R==="svg"&&(be==="annotation-xml"||Dl[be]):!!ay[R]:b.namespaceURI===Cl?T.namespaceURI===yn?R==="math":T.namespaceURI===Bl?R==="math"&&Ml[be]:!!ry[R]:b.namespaceURI===yn?T.namespaceURI===Bl&&!Ml[be]||T.namespaceURI===Cl&&!Dl[be]?!1:!ry[R]&&(LA[R]||!ay[R]):!!(ba==="application/xhtml+xml"&&_p[b.namespaceURI]):!1},Jt=function(b){Os(t.removed,{element:b});try{E(b).removeChild(b)}catch{y(b)}},ki=function(b,T){try{Os(t.removed,{attribute:T.getAttributeNode(b),from:T})}catch{Os(t.removed,{attribute:null,from:T})}if(T.removeAttribute(b),b==="is")if(Cs||Ll)try{Jt(T)}catch{}else try{T.setAttribute(b,"")}catch{}},ly=function(b){let T=null,R=null;if(bp)b="<remove></remove>"+b;else{const Se=Wl(b,/^[\r\n\t ]+/);R=Se&&Se[0]}ba==="application/xhtml+xml"&&Ds===yn&&(b='<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>'+b+"</body></html>");const be=L?L.createHTML(b):b;if(Ds===yn)try{T=new f().parseFromString(be,ba)}catch{}if(!T||!T.documentElement){T=F.createDocument(Ds,"template",null);try{T.documentElement.innerHTML=kp?q:be}catch{}}const He=T.body||T.documentElement;return b&&R&&He.insertBefore(n.createTextNode(R),He.childNodes[0]||null),Ds===yn?Z.call(T,$i?"html":"body")[0]:$i?T.documentElement:He},cy=function(b){return j.call(b.ownerDocument||b,b,c.SHOW_ELEMENT|c.SHOW_COMMENT|c.SHOW_TEXT|c.SHOW_PROCESSING_INSTRUCTION|c.SHOW_CDATA_SECTION,null)},xp=function(b){return b instanceof p&&(typeof b.nodeName!="string"||typeof b.textContent!="string"||typeof b.removeChild!="function"||!(b.attributes instanceof d)||typeof b.removeAttribute!="function"||typeof b.setAttribute!="function"||typeof b.namespaceURI!="string"||typeof b.insertBefore!="function"||typeof b.hasChildNodes!="function")},dy=function(b){return typeof r=="function"&&b instanceof r};function wn(P,b,T){Ia(P,R=>{R.call(t,b,T,Ms)})}const uy=function(b){let T=null;if(wn(U.beforeSanitizeElements,b,null),xp(b))return Jt(b),!0;const R=Te(b.nodeName);if(wn(U.uponSanitizeElement,b,{tagName:R,allowedTags:de}),Tl&&b.hasChildNodes()&&!dy(b.firstElementChild)&&ze(/<[/\w!]/g,b.innerHTML)&&ze(/<[/\w!]/g,b.textContent)||b.nodeType===Gs.progressingInstruction||Tl&&b.nodeType===Gs.comment&&ze(/<[/\w]/g,b.data))return Jt(b),!0;if(!(fe.tagCheck instanceof Function&&fe.tagCheck(R))&&(!de[R]||wi[R])){if(!wi[R]&&my(R)&&(se.tagNameCheck instanceof RegExp&&ze(se.tagNameCheck,R)||se.tagNameCheck instanceof Function&&se.tagNameCheck(R)))return!1;if(yp&&!Xt[R]){const be=E(b)||b.parentNode,He=$(b)||b.childNodes;if(He&&be){const Se=He.length;for(let ct=Se-1;ct>=0;--ct){const $n=w(He[ct],!0);$n.__removalCount=(b.__removalCount||0)+1,be.insertBefore($n,k(b))}}}return Jt(b),!0}return b instanceof l&&!DA(b)||(R==="noscript"||R==="noembed"||R==="noframes")&&ze(/<\/no(script|embed|frames)/i,b.innerHTML)?(Jt(b),!0):(bn&&b.nodeType===Gs.text&&(T=b.textContent,Ia([x,D,M],be=>{T=Hs(T,be," ")}),b.textContent!==T&&(Os(t.removed,{element:b.cloneNode()}),b.textContent=T)),wn(U.afterSanitizeElements,b,null),!1)},py=function(b,T,R){if(ey&&(T==="id"||T==="name")&&(R in n||R in BA))return!1;if(!(As&&!B[T]&&ze(me,T))){if(!(Ls&&ze(tt,T))){if(!(fe.attributeCheck instanceof Function&&fe.attributeCheck(T,b))){if(!Ie[T]||B[T]){if(!(my(b)&&(se.tagNameCheck instanceof RegExp&&ze(se.tagNameCheck,b)||se.tagNameCheck instanceof Function&&se.tagNameCheck(b))&&(se.attributeNameCheck instanceof RegExp&&ze(se.attributeNameCheck,T)||se.attributeNameCheck instanceof Function&&se.attributeNameCheck(T,b))||T==="is"&&se.allowCustomizedBuiltInElements&&(se.tagNameCheck instanceof RegExp&&ze(se.tagNameCheck,R)||se.tagNameCheck instanceof Function&&se.tagNameCheck(R))))return!1}else if(!$p[T]){if(!ze(Qt,Hs(R,_t,""))){if(!((T==="src"||T==="xlink:href"||T==="href")&&b!=="script"&&sw(R,"data:")===0&&ny[b])){if(!(ga&&!ze(nt,Hs(R,_t,"")))){if(R)return!1}}}}}}}return!0},my=function(b){return b!=="annotation-xml"&&Wl(b,vn)},fy=function(b){wn(U.beforeSanitizeAttributes,b,null);const{attributes:T}=b;if(!T||xp(b))return;const R={attrName:"",attrValue:"",keepAttr:!0,allowedAttributes:Ie,forceKeepAttr:void 0};let be=T.length;for(;be--;){const He=T[be],{name:Se,namespaceURI:ct,value:$n}=He,Rs=Te(Se),Ip=$n;let Pe=Se==="value"?Ip:ow(Ip);if(R.attrName=Rs,R.attrValue=Pe,R.keepAttr=!0,R.forceKeepAttr=void 0,wn(U.uponSanitizeAttribute,b,R),Pe=R.attrValue,ty&&(Rs==="id"||Rs==="name")&&(ki(Se,b),Pe=SA+Pe),Tl&&ze(/((--!?|])>)|<\/(style|title|textarea)/i,Pe)){ki(Se,b);continue}if(Rs==="attributename"&&Wl(Pe,"href")){ki(Se,b);continue}if(R.forceKeepAttr)continue;if(!R.keepAttr){ki(Se,b);continue}if(!ha&&ze(/\/>/i,Pe)){ki(Se,b);continue}bn&&Ia([x,D,M],hy=>{Pe=Hs(Pe,hy," ")});const gy=Te(b.nodeName);if(!py(gy,Rs,Pe)){ki(Se,b);continue}if(L&&typeof g=="object"&&typeof g.getAttributeType=="function"&&!ct)switch(g.getAttributeType(gy,Rs)){case"TrustedHTML":{Pe=L.createHTML(Pe);break}case"TrustedScriptURL":{Pe=L.createScriptURL(Pe);break}}if(Pe!==Ip)try{ct?b.setAttributeNS(ct,Se,Pe):b.setAttribute(Se,Pe),xp(b)?Jt(b):Vp(t.removed)}catch{ki(Se,b)}}wn(U.afterSanitizeAttributes,b,null)},MA=function P(b){let T=null;const R=cy(b);for(wn(U.beforeSanitizeShadowDOM,b,null);T=R.nextNode();)wn(U.uponSanitizeShadowNode,T,null),uy(T),fy(T),T.content instanceof o&&P(T.content);wn(U.afterSanitizeShadowDOM,b,null)};return t.sanitize=function(P){let b=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},T=null,R=null,be=null,He=null;if(kp=!P,kp&&(P="<!-->"),typeof P!="string"&&!dy(P))if(typeof P.toString=="function"){if(P=P.toString(),typeof P!="string")throw Fs("dirty is not a string, aborting")}else throw Fs("toString is not a function");if(!t.isSupported)return P;if(vp||Ep(b),t.removed=[],typeof P=="string"&&(va=!1),va){if(P.nodeName){const $n=Te(P.nodeName);if(!de[$n]||wi[$n])throw Fs("root node is forbidden and cannot be sanitized in-place")}}else if(P instanceof r)T=ly("<!---->"),R=T.ownerDocument.importNode(P,!0),R.nodeType===Gs.element&&R.nodeName==="BODY"||R.nodeName==="HTML"?T=R:T.appendChild(R);else{if(!Cs&&!bn&&!$i&&P.indexOf("<")===-1)return L&&Al?L.createHTML(P):P;if(T=ly(P),!T)return Cs?null:Al?q:""}T&&bp&&Jt(T.firstChild);const Se=cy(va?P:T);for(;be=Se.nextNode();)uy(be),fy(be),be.content instanceof o&&MA(be.content);if(va)return P;if(Cs){if(Ll)for(He=ie.call(T.ownerDocument);T.firstChild;)He.appendChild(T.firstChild);else He=T;return(Ie.shadowroot||Ie.shadowrootmode)&&(He=S.call(i,He,!0)),He}let ct=$i?T.outerHTML:T.innerHTML;return $i&&de["!doctype"]&&T.ownerDocument&&T.ownerDocument.doctype&&T.ownerDocument.doctype.name&&ze(Xp,T.ownerDocument.doctype.name)&&(ct="<!DOCTYPE "+T.ownerDocument.doctype.name+`>
`+ct),bn&&Ia([x,D,M],$n=>{ct=Hs(ct,$n," ")}),L&&Al?L.createHTML(ct):ct},t.setConfig=function(){let P=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};Ep(P),vp=!0},t.clearConfig=function(){Ms=null,vp=!1},t.isValidAttribute=function(P,b,T){Ms||Ep({});const R=Te(P),be=Te(b);return py(R,be,T)},t.addHook=function(P,b){typeof b=="function"&&Os(U[P],b)},t.removeHook=function(P,b){if(b!==void 0){const T=nw(U[P],b);return T===-1?void 0:iw(U[P],T,1)[0]}return Vp(U[P])},t.removeHooks=function(P){U[P]=[]},t.removeAllHooks=function(){U=em()},t}var La=tm();const Jl="chaotic_";function it(e){try{return localStorage.getItem(Jl+e)}catch{return null}}function mt(e,t){try{localStorage.setItem(Jl+e,t)}catch{}}function Rt(e){try{localStorage.removeItem(Jl+e)}catch{}}function ec(){return it("token")}function ww(e){e?mt("token",e):Rt("token")}function $w(){return it("theme")}function kw(e){mt("theme",e)}function nm(){return it("last_project")}function tc(e){mt("last_project",e)}function _w(){return it("onboarding_complete")==="true"}function Ew(){mt("onboarding_complete","true")}function xw(){Rt("onboarding_complete")}function Iw(e){return e?it(`issues_filters_${e}`):null}function Sw(e,t){e&&(t?mt(`issues_filters_${e}`,t):Rt(`issues_filters_${e}`))}function im(e){return it(`comment_draft_${e}`)}function Aa(e,t){t?mt(`comment_draft_${e}`,t):Rt(`comment_draft_${e}`)}function sm(e){try{const t=JSON.parse(e);return t&&typeof t=="object"&&typeof t.draft=="string"?t:null}catch{return null}}function _i(e){const t=it(`description_draft_${e}`);if(!t)return null;const n=sm(t);return n?n.draft:t}function om(e){const t=it(`description_draft_${e}`);if(!t)return null;const n=sm(t);return n&&typeof n.basedOn=="string"?n.basedOn:null}function kn(e,t,n=""){t?mt(`description_draft_${e}`,JSON.stringify({draft:t,basedOn:n})):Rt(`description_draft_${e}`)}function am(e){try{const t=JSON.parse(e);return t&&typeof t=="object"&&t.draft&&typeof t.draft=="object"?t:null}catch{return null}}function rm(e){var n;const t=it(`document_draft_${e}`);return t?((n=am(t))==null?void 0:n.draft)??null:null}function Tw(e){const t=it(`document_draft_${e}`);if(!t)return null;const n=am(t);return n&&n.basedOn&&typeof n.basedOn=="object"?n.basedOn:null}function Ca(e,t,n=null){t&&(t.title||t.content||t.icon)?mt(`document_draft_${e}`,JSON.stringify({draft:t,basedOn:n})):Rt(`document_draft_${e}`)}function Lw(){return{title:it("create_issue_title"),description:it("create_issue_description")}}function lm(e,t){e?mt("create_issue_title",e):Rt("create_issue_title"),t?mt("create_issue_description",t):Rt("create_issue_description")}function Aw(){Rt("create_issue_title"),Rt("create_issue_description")}function Cw(){return it("doc_view_mode")}function Bw(e){mt("doc_view_mode",e)}function Dw(){return it("composer_mode")==="markdown"?"markdown":"rich"}function cm(e){mt("composer_mode",e==="markdown"?"markdown":"rich")}const Mw="chaotic-boot-cache",nc="snapshot",ic="last",dm=1,Rw=336*60*60*1e3,jw=250;let Vn=null;function Pw(){return Vn||(Vn=new Promise((e,t)=>{var i;let n;try{n=(i=globalThis.indexedDB)==null?void 0:i.open(Mw,1)}catch(s){t(s);return}if(!n){t(new Error("IndexedDB unavailable"));return}n.onupgradeneeded=()=>n.result.createObjectStore(nc),n.onsuccess=()=>{const s=n.result;s.onversionchange=()=>{s.close(),Vn=null},e(s)},n.onerror=()=>t(n.error),n.onblocked=()=>t(new Error("IndexedDB blocked"))}),Vn.catch(()=>{Vn=null}),Vn)}function sc(e,t){return Pw().then(n=>new Promise((i,s)=>{const o=n.transaction(nc,e),a=t(o.objectStore(nc));o.oncomplete=()=>i(a==null?void 0:a.result),o.onerror=()=>s(o.error),o.onabort=()=>s(o.error)}))}function um(e){var t;try{const n=String(e).split(".")[1];if(!n)return null;const i=atob(n.replace(/-/g,"+").replace(/_/g,"/")),s=(t=JSON.parse(i))==null?void 0:t.sub;return typeof s=="string"&&s?s:null}catch{return null}}function qw(e){if(!e)return Promise.resolve(null);const t=sc("readonly",i=>i.get(ic)).then(i=>!i||i.version!==dm||i.userId!==e||!(Date.now()-i.savedAt<Rw)?null:i).catch(()=>null),n=new Promise(i=>setTimeout(()=>i(null),jw));return Promise.race([t,n])}function Nw(e,t){if(!e)return Promise.resolve();const n={...t,version:dm,userId:e,savedAt:Date.now()};return sc("readwrite",i=>i.put(n,ic)).then(()=>{},()=>{})}function oc(){return sc("readwrite",e=>e.delete(ic)).then(()=>{},()=>{})}const zs=/^[0-9a-f-]{36}$/,Ow=/^\/api\/attachments\/([0-9a-f-]{36})\/content$/;function pm(e){if(typeof e!="string"||e==="")return null;const t=window.location.origin;let n;try{n=new URL(e,t)}catch{return null}if(n.origin!==t||n.search!==""||n.hash!==""||n.username||n.password)return null;const i=Ow.exec(n.pathname);return i?i[1]:null}function Hw(e){for(const t of e.querySelectorAll("img[src]")){const n=pm(t.getAttribute("src"));n&&(t.removeAttribute("src"),t.removeAttribute("srcset"),t.setAttribute("data-attachment-id",n),t.classList.add("attachment-inline"),!t.closest("a[href]")&&(t.setAttribute("data-action","open-attachment"),t.setAttribute("tabindex","0"),t.setAttribute("role","button"),t.setAttribute("aria-label",`View ${t.getAttribute("alt")||"image"}`)))}for(const t of e.querySelectorAll("a[href]")){const n=pm(t.getAttribute("href"));n&&(t.setAttribute("data-attachment-ref",n),t.setAttribute("data-action","open-attachment"),t.classList.add("attachment-link"))}}const mm="/api";class Fw{constructor(){this.token=ec()}setToken(t){this.token=t,ww(t)}getToken(){return this.token}async request(t,n,i=null,{headers:s=null}={}){const o={"Content-Type":"application/json","X-Chaotic-Interactive":"1"};this.token&&(o.Authorization=`Bearer ${this.token}`),s&&Object.assign(o,s);const a={method:t,headers:o},r=typeof Blob<"u"&&i instanceof Blob;r&&(o["Content-Type"]=i.type||"application/octet-stream"),i&&(t==="POST"||t==="PATCH"||t==="PUT")&&(a.body=r?i:JSON.stringify(i));let l;try{l=await fetch(`${mm}${n}`,a)}catch(d){const p=new Error("Network error - check your connection");throw p.isNetworkError=!0,p.cause=d,p}if(l.status===204)return null;let c;try{c=await l.json()}catch{const d=l.headers.get("content-type")||"unknown";throw l.ok?new Error(`Invalid response from server (expected JSON, got ${d})`):new Error(`Request failed (${l.status})`)}if(!l.ok){let d;typeof c.detail=="string"?d=c.detail:c.detail&&typeof c.detail=="object"&&c.detail.message?d=c.detail.message:d="An error occurred";const p=new Error(d);throw p.status=l.status,p.detail=c.detail,p}return c}async signup(t,n,i){return this.request("POST","/auth/signup",{name:t,email:n,password:i})}async login(t,n){const i=await this.request("POST","/auth/login",{email:t,password:n,client:"web"});return this.setToken(i.access_token),i}async getMe(){return this.request("GET","/auth/me")}async requestEmailVerification(){return this.request("POST","/auth/email-verification")}async confirmEmailVerification(t){return this.request("POST","/auth/email-verification/confirm",{code:t})}async changePassword(t,n){return this.request("POST","/auth/password",{current_password:t,new_password:n})}async getOAuthRequest(t){return this.request("GET",`/oauth/requests/${encodeURIComponent(t)}`)}async approveOAuthRequest(t,n){return this.request("POST",`/oauth/requests/${encodeURIComponent(t)}/approve`,n)}async denyOAuthRequest(t){return this.request("POST",`/oauth/requests/${encodeURIComponent(t)}/deny`,{})}logout(){this.setToken(null),oc()}async getUser(t){return this.request("GET",`/users/${t}`)}async updateMe(t){return this.request("PATCH","/users/me",t)}async uploadAvatar(t){return this.request("PUT","/users/me/avatar",t)}async deleteAvatar(){return this.request("DELETE","/users/me/avatar")}async uploadAgentAvatar(t,n){return this.request("PUT",`/agents/${t}/avatar`,n)}async deleteAgentAvatar(t){return this.request("DELETE",`/agents/${t}/avatar`)}async createTeam(t){return this.request("POST","/teams",t)}async getMyTeams(){return this.request("GET","/teams")}async getTeam(t){return this.request("GET",`/teams/${t}`)}async updateTeam(t,n){return this.request("PATCH",`/teams/${t}`,n)}async deleteTeam(t){return this.request("DELETE",`/teams/${t}`)}async getTeamMembers(t){return this.request("GET",`/teams/${t}/members`)}async updateMemberRole(t,n,i){return this.request("PATCH",`/teams/${t}/members/${n}`,{role:i})}async removeMember(t,n){return this.request("DELETE",`/teams/${t}/members/${n}`)}async createInvitation(t,n,i="member"){return this.request("POST",`/teams/${t}/invitations`,{email:n,role:i})}async getTeamInvitations(t){return this.request("GET",`/teams/${t}/invitations`)}async getInvitation(t){return this.request("GET",`/teams/invitations/${encodeURIComponent(t)}`)}async acceptInvitation(t,n){const i=`/teams/invitations/${encodeURIComponent(t)}/accept`;return n===void 0?this.request("POST",i):this.request("POST",i,{code:n})}async deleteInvitation(t,n){return this.request("DELETE",`/teams/${t}/invitations/${n}`)}async issueInvitationVerificationCode(t,n){return this.request("POST",`/teams/${t}/invitations/${encodeURIComponent(n)}/verification-code`)}async createProject(t,n){return this.request("POST",`/teams/${t}/projects`,n)}async getProjects(t){return this.request("GET",`/teams/${t}/projects`)}async getProject(t){return this.request("GET",`/projects/${t}`)}async updateProject(t,n){return this.request("PATCH",`/projects/${t}`,n)}async deleteProject(t){return this.request("DELETE",`/projects/${t}`)}async createIssue(t,n){return this.request("POST",`/projects/${t}/issues`,n)}async getIssues(t={}){const n=new URLSearchParams;return Object.entries(t).forEach(([i,s])=>{s==null||s===""||(Array.isArray(s)?s.forEach(o=>n.append(i,o)):n.append(i,s))}),this.request("GET",`/issues?${n.toString()}`)}async queryIssues({projectId:t=null,teamId:n=null,where:i=null,filter:s=null,order:o=null,skip:a=0,limit:r=100}={}){let l;if(t)l=`/projects/${encodeURIComponent(t)}/issues/query`;else if(n)l=`/teams/${encodeURIComponent(n)}/issues/query`;else throw new Error("queryIssues needs a projectId or a teamId");const c=new URLSearchParams;return i!=null&&i!==""&&c.set("where",i),s&&c.set("filter",typeof s=="string"?s:JSON.stringify(s)),o&&c.set("order",o),c.set("skip",String(a)),c.set("limit",String(r)),this.request("GET",`${l}?${c.toString()}`)}async searchIssues(t,n,i=null,s=0,o=50){let a=`/issues/search?team_id=${t}&q=${encodeURIComponent(n)}&skip=${s}&limit=${o}`;return i&&(a+=`&project_id=${i}`),this.request("GET",a)}async getTeamIssues(t,n={}){const i=new URLSearchParams({team_id:t});return Object.entries(n).forEach(([s,o])=>{o==null||o===""||(Array.isArray(o)?o.forEach(a=>i.append(s,a)):i.append(s,o))}),this.request("GET",`/issues?${i.toString()}`)}async getIssue(t){return this.request("GET",`/issues/${t}`)}async getIssueByIdentifier(t){return this.request("GET",`/issues/identifier/${t}`)}async updateIssue(t,n){return this.request("PATCH",`/issues/${t}`,n)}async deleteIssue(t){return this.request("DELETE",`/issues/${t}`)}async getIssueDescriptionRevisions(t){return this.request("GET",`/issues/${t}/description-revisions`)}async getIssueDescriptionRevision(t,n){return this.request("GET",`/issues/${t}/description-revisions/${n}`)}async createComment(t,n){return this.request("POST",`/issues/${t}/comments`,{content:n})}async getComments(t){return this.request("GET",`/issues/${t}/comments`)}async getCommentsPage(t,{skip:n,limit:i,after:s}={}){const o=new URLSearchParams;return n!==void 0&&o.set("skip",n),i!==void 0&&o.set("limit",i),s&&o.set("after",s),this.request("GET",`/issues/${t}/comments?${o}`)}async updateComment(t,n,i){return this.request("PATCH",`/issues/${t}/comments/${n}`,{content:i})}async deleteComment(t,n){return this.request("DELETE",`/issues/${t}/comments/${n}`)}async getActivities(t,n=0,i=50){return this.request("GET",`/issues/${t}/activities?skip=${n}&limit=${i}`)}async getTeamActivities(t,n=0,i=20,{projectId:s}={}){let o=`/issues/activities?team_id=${t}&skip=${n}&limit=${i}`;return s&&(o+=`&project_id=${s}`),this.request("GET",o)}async getProjectEpicProgress(t){return this.request("GET",`/projects/${t}/epics`)}async getEpicOverview(t,{activitySkip:n=0,activityLimit:i=50}={}){const s=new URLSearchParams({activity_skip:n,activity_limit:i});return this.request("GET",`/issues/${t}/epic-overview?${s.toString()}`)}async getTeamEpicProgress(t){return this.request("GET",`/teams/${t}/epics`)}async getSubIssues(t){return this.request("GET",`/issues/${t}/sub-issues`)}async getRelations(t){return this.request("GET",`/issues/${t}/relations`)}async createRelation(t,n,i="blocks"){return this.request("POST",`/issues/${t}/relations`,{related_issue_id:n,relation_type:i})}async deleteRelation(t,n){return this.request("DELETE",`/issues/${t}/relations/${n}`)}async getAttachments(t){return this.request("GET",`/issues/${t}/attachments`)}async uploadAttachment(t,n,{idempotencyKey:i}={}){const s=encodeURIComponent(n.name||"file"),o=i?{"Idempotency-Key":i}:null;return this.request("POST",`/issues/${t}/attachments?filename=${s}`,n,{headers:o})}async deleteAttachment(t){return this.request("DELETE",`/attachments/${encodeURIComponent(t)}`)}async fetchAttachmentContent(t){if(!zs.test(t))throw new Error("Not an attachment id");const n={};this.token&&(n.Authorization=`Bearer ${this.token}`);let i;try{i=await fetch(`${mm}/attachments/${t}/content`,{headers:n,credentials:"same-origin",redirect:"error"})}catch(s){const o=new Error("Network error - check your connection");throw o.isNetworkError=!0,o.cause=s,o}if(!i.ok){let s=null;try{s=(await i.json()).detail}catch{}const o=typeof s=="string"?s:(s==null?void 0:s.message)||`Request failed (${i.status})`,a=new Error(o);throw a.status=i.status,a.detail=s,a}return i.blob()}async getSprints(t,n=null){let i=`/projects/${t}/sprints`;return n&&(i+=`?sprint_status=${n}`),this.request("GET",i)}async getSprint(t){return this.request("GET",`/sprints/${t}`)}async updateSprint(t,n){return this.request("PATCH",`/sprints/${t}`,n)}async closeSprint(t){return this.request("POST",`/sprints/${t}/close`)}async getCurrentSprint(t){return this.request("GET",`/sprints/current?project_id=${t}`)}async getSprintTransactions(t){return this.request("GET",`/sprints/${t}/transactions`)}async createRitual(t,n){return this.request("POST",`/projects/${t}/rituals`,n)}async getRituals(t){return this.request("GET",`/projects/${t}/rituals`)}async getRitual(t){return this.request("GET",`/rituals/${t}`)}async updateRitual(t,n){return this.request("PATCH",`/rituals/${t}`,n)}async deleteRitual(t){return this.request("DELETE",`/rituals/${t}`)}async getLimboStatus(t){return this.request("GET",`/rituals/limbo?project_id=${t}`)}attestationBody(t,n){const i={};return t&&(i.note=t),n&&n.document_id&&(i.document_id=n.document_id),n&&n.url&&(i.url=n.url),i}async attestRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/attest?project_id=${n}`,this.attestationBody(i,s))}async approveAttestation(t,n){return this.request("POST",`/rituals/${t}/approve?project_id=${n}`,{})}async completeGateRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/complete?project_id=${n}`,this.attestationBody(i,s))}async getRitualGroups(t){return this.request("GET",`/rituals/groups?project_id=${t}`)}async createRitualGroup(t,n){return this.request("POST",`/rituals/groups?project_id=${t}`,n)}async updateRitualGroup(t,n){return this.request("PATCH",`/rituals/groups/${t}`,n)}async deleteRitualGroup(t){return this.request("DELETE",`/rituals/groups/${t}`)}async getTicketRitualsStatus(t){return this.request("GET",`/rituals/issue/${t}/pending`)}async attestTicketRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/attest-issue/${n}`,this.attestationBody(i,s))}async completeTicketGateRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/complete-issue/${n}`,this.attestationBody(i,s))}async approveTicketRitual(t,n){return this.request("POST",`/rituals/${t}/approve-issue/${n}`,{})}async rejectTicketRitual(t,n,i){return this.request("POST",`/rituals/${t}/reject-issue/${n}`,{note:i})}async createDocument(t,n){return this.request("POST",`/teams/${t}/documents`,n)}async getDocuments(t,n=null,i=null,s=null,o=null){let a=`/teams/${t}/documents`;const r=[];return n&&r.push(`project_id=${n}`),s&&r.push(`sprint_id=${s}`),i&&r.push(`search=${encodeURIComponent(i)}`),o&&r.push(`limit=${encodeURIComponent(o)}`),r.length&&(a+=`?${r.join("&")}`),this.request("GET",a)}async getDocument(t){return this.request("GET",`/documents/${encodeURIComponent(t)}`)}async updateDocument(t,n){return this.request("PATCH",`/documents/${encodeURIComponent(t)}`,n)}async deleteDocument(t){return this.request("DELETE",`/documents/${encodeURIComponent(t)}`)}async getDocumentRevisions(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/revisions`)}async getDocumentRevision(t,n){return this.request("GET",`/documents/${encodeURIComponent(t)}/revisions/${n}`)}async getDocumentIssues(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/issues`)}async linkDocumentToIssue(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/issues/${n}`)}async unlinkDocumentFromIssue(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/issues/${n}`)}async getIssueDocuments(t){return this.request("GET",`/issues/${t}/documents`)}async getDocumentComments(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/comments`)}async getDocumentCommentsPage(t,{skip:n=0,limit:i=100}={}){return this.request("GET",`/documents/${encodeURIComponent(t)}/comments?skip=${n}&limit=${i}`)}async createDocumentComment(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/comments`,{content:n})}async updateDocumentComment(t,n,i){return this.request("PATCH",`/documents/${encodeURIComponent(t)}/comments/${n}`,{content:i})}async deleteDocumentComment(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/comments/${n}`)}async getDocumentLabels(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/labels`)}async addLabelToDocument(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/labels/${n}`)}async removeLabelFromDocument(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/labels/${n}`)}async createLabel(t,n){return this.request("POST",`/teams/${t}/labels`,n)}async getLabels(t){return this.request("GET",`/teams/${t}/labels`)}async getLabel(t){return this.request("GET",`/labels/${t}`)}async updateLabel(t,n){return this.request("PATCH",`/labels/${t}`,n)}async deleteLabel(t){return this.request("DELETE",`/labels/${t}`)}async createApiKey(t){return this.request("POST","/api-keys",{name:t})}async getApiKeys(){return this.request("GET","/api-keys")}async revokeApiKey(t){return this.request("DELETE",`/api-keys/${t}`)}async getConnections(){return this.request("GET","/oauth/connections")}async revokeConnection(t){return this.request("DELETE",`/oauth/connections/${encodeURIComponent(t)}`)}async getPushDevices(){return this.request("GET","/push/devices")}async deletePushDevice(t){return this.request("DELETE",`/push/devices/${encodeURIComponent(t)}`)}async createTeamAgent(t,n,i=null,s=!1){const o={name:n,avatar_url:i};return s&&(o.can_register=!0),this.request("POST",`/teams/${t}/agents`,o)}async createProjectAgent(t,n,i=null,s=!1){const o={name:n,avatar_url:i};return s&&(o.can_register=!0),this.request("POST",`/projects/${t}/agents`,o)}async getTeamRoster(t,{includeIdle:n=!1}={}){const i=n?"?include_idle=true":"";return this.request("GET",`/teams/${t}/roster${i}`)}async getTeamAgents(t){return this.request("GET",`/teams/${t}/agents`)}async getAgent(t){return this.request("GET",`/agents/${t}`)}async updateAgent(t,n){return this.request("PATCH",`/agents/${t}`,n)}async deleteAgent(t){return this.request("DELETE",`/agents/${t}`)}async createAgentKey(t){return this.request("POST",`/agents/${t}/keys`)}async getAgentKeys(t){return this.request("GET",`/agents/${encodeURIComponent(t)}/keys`)}async getInbox(t,{unread:n=!1,kinds:i=null,includeArchived:s=!1,skip:o=0,limit:a=50}={}){const r=new URLSearchParams({team_id:t,skip:o,limit:a});n&&r.set("unread","true"),s&&r.set("include_archived","true");for(const l of i||[])r.append("kind",l);return this.request("GET",`/inbox?${r.toString()}`)}async getInboxUnreadCount(t){return this.request("GET",`/inbox/unread-count?team_id=${t}`)}async markInboxRead(t){return this.request("POST",`/inbox/${t}/read`,{})}async archiveInbox(t){return this.request("POST",`/inbox/${t}/archive`,{})}async markAllInboxRead(t){return this.request("POST",`/inbox/mark-all-read?team_id=${t}`,{})}}const h=new Fw;function Ke(e){return e?e.replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase()):""}function qe(e){return e?e==="no_priority"?"No Priority":e.replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase()):""}function Le(e){if(!e)return"";const t=new Date(e);return isNaN(t.getTime())?"":t.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}function oe(e){if(typeof e!="string"||!/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(e))return"#888888";if(e.length===4){const[,t,n,i]=e;return`#${t}${t}${n}${n}${i}${i}`}return e}function u(e){if(!e)return"";const t={"&":"&amp;","<":"&lt;",">":"&gt;"};return String(e).replace(/[&<>]/g,n=>t[n])}function m(e){return u(e).replace(/'/g,"&#39;").replace(/"/g,"&quot;")}function Uw(e,t=300){let n;const i=function(...s){clearTimeout(n),n=setTimeout(()=>e.apply(this,s),t)};return i.cancel=function(){clearTimeout(n)},i}function Ne(e){if(!e)return"";const t=new Date(e);if(isNaN(t.getTime()))return"";const i=new Date-t;if(i<0)return"in the future";const s=Math.floor(i/6e4),o=Math.floor(i/36e5),a=Math.floor(i/864e5);return s<1?"just now":s<60?`${s}m ago`:o<24?`${o}h ago`:a<7?`${a}d ago`:t.toLocaleDateString()}function We(e){return{task:"Task",bug:"Bug",feature:"Feature",chore:"Chore",docs:"Docs",tech_debt:"Tech Debt",refactor:"Refactor",epic:"Epic"}[e]||"Task"}const ac=/^\/api\/avatars\/[0-9a-f]{64}$/,Gw=/^data:image\/(?:png|jpeg|webp|gif);base64,/;function rc(e){return typeof e=="string"&&(e.startsWith("https://")||Gw.test(e)||ac.test(e))}function fm(e){return typeof e!="string"||!e?null:rc(e)?e:/^[a-z][a-z0-9+.-]*:[\\/]{2}/i.test(e)||/^data:/i.test(e)||/^[\\/]/.test(e)?null:e}function ft(e,t="avatar-small"){const n=(e==null?void 0:e.name)||(e==null?void 0:e.email)||"User",i=fm(e==null?void 0:e.avatar_url);return i?rc(i)?`<img class="${t} avatar-img" src="${m(i)}" alt="${m(n)}">`:`<div class="${t} avatar-emoji">${u(i)}</div>`:`<div class="${t}">${n.charAt(0).toUpperCase()}</div>`}function gm(e,t=null){if(!e)return"";const n=t?`AI agent of ${t}`:"AI agent";return`<span class="badge badge-agent" title="${m(n)}">agent</span>`}function Vs(e){if(e!=null&&e.is_agent&&(e==null?void 0:e.kind)==="session"){const t=e.registered_by_name,n=t?`session · via ${t}`:"session",i=e.owner_name?`AI session identity of ${e.owner_name}`:"AI session identity";return`<span class="badge badge-agent" title="${m(i)}">${u(n)}</span>`}return gm(e==null?void 0:e.is_agent,e==null?void 0:e.owner_name)}const zw=7,lc=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value"),hm=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"selectedIndex"),Vw='<svg class="picker-chevron" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>',Kw='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';let vm=!1;function Ww(){vm||(vm=!0,Object.defineProperty(HTMLSelectElement.prototype,"value",{...lc,set(e){var t;lc.set.call(this,e),(t=this._picker)==null||t.sync()}}),Object.defineProperty(HTMLSelectElement.prototype,"selectedIndex",{...hm,set(e){var t;hm.set.call(this,e),(t=this._picker)==null||t.sync()}}))}let we=null,Yw=0;function cc({restoreFocus:e=!0}={}){return we?(we.close(e),!0):!1}function Qw(e,{returnFocus:t=!1}={}){var i;const n=(i=e==null?void 0:e._picker)==null?void 0:i.button;if(!n||n.disabled||!n.isConnected||typeof n.checkVisibility=="function"&&!n.checkVisibility({visibilityProperty:!0}))return!1;if((we==null?void 0:we.select)!==e){const s=document.activeElement;dc(e,n,t?s&&s!==document.body?s:null:void 0)}return!0}function Zw(e=document){e.querySelectorAll("select[data-picker]").forEach(bm)}function bm(e){var i;if(!e||e._picker)return((i=e==null?void 0:e._picker)==null?void 0:i.button)||null;const t=document.createElement("button");t.type="button",t.className="picker-btn",t.setAttribute("aria-haspopup","listbox"),t.setAttribute("aria-expanded","false"),e.id&&(t.dataset.pickerFor=e.id),t.innerHTML=`<span class="picker-label"></span>${Vw}`,e.classList.add("picker-native"),e.setAttribute("aria-hidden","true"),e.tabIndex=-1,e.insertAdjacentElement("afterend",t);const n=()=>{ym(e,t),(we==null?void 0:we.select)===e&&we.refresh()};return e._picker={button:t,sync:n},Ww(),e.addEventListener("change",n),typeof MutationObserver<"u"&&new MutationObserver(n).observe(e,{childList:!0,subtree:!0,characterData:!0,attributes:!0,attributeFilter:["disabled","selected","hidden"]}),t.addEventListener("click",s=>{s.preventDefault(),(we==null?void 0:we.select)===e?cc():dc(e,t)}),t.addEventListener("keydown",s=>{s.metaKey||s.ctrlKey||s.altKey||(["ArrowDown","ArrowUp","Enter"," "].includes(s.key)?(s.preventDefault(),s.stopPropagation(),(we==null?void 0:we.select)!==e&&dc(e,t)):s.key.length===1&&e.dataset.pickerKeys!=="pass"&&s.stopPropagation())}),n(),t}function ym(e,t){const n=e.options[e.selectedIndex],i=n?n.textContent.trim():"",s=(n==null?void 0:n.dataset.hint)||"",o=t.querySelector(".picker-label");o.textContent=i,s&&o.insertAdjacentHTML("afterbegin",`<span class="picker-label-hint">${u(s)}</span>`),t.disabled=e.disabled,t.title=i;const a=e.getAttribute("aria-label");a&&t.setAttribute("aria-label",i?`${a}: ${i}`:a)}function wm(e){return[...e.options].filter(t=>!t.hidden).map(t=>({value:t.value,text:t.textContent.trim(),hint:t.dataset.hint||"",disabled:t.disabled}))}function Xw(){const e=t=>{t.preventDefault(),t.stopPropagation()};document.addEventListener("click",e,{capture:!0,once:!0}),setTimeout(()=>document.removeEventListener("click",e,!0),1e3)}function dc(e,t,n){cc({restoreFocus:!1});const i=wm(e),s=`picker-list-${++Yw}`,o=i.length>=zw,a=e.getAttribute("aria-label")||"Options",r=document.createElement("div");r.className="picker-popover",r.tabIndex=-1,r.innerHTML=`
        ${o?`<input type="text" class="picker-search" placeholder="Filter…" aria-label="Filter ${m(a)}"
            role="combobox" aria-expanded="true" aria-controls="${s}" aria-autocomplete="list" autocomplete="off" spellcheck="false">`:""}
        <ul class="picker-list" role="listbox" id="${s}" tabindex="-1" aria-label="${m(a)}"></ul>
    `,document.body.appendChild(r);const l=r.querySelector(".picker-list"),c=r.querySelector(".picker-search"),d=x=>Math.max(0,x.findIndex(D=>!D.disabled));let p=i.findIndex(x=>x.value===e.value&&!x.disabled);p===-1&&(p=d(i));let f=i;const g=()=>{var D;l.innerHTML=f.length?f.map((M,me)=>`
                <li role="option" id="${s}-${me}" class="picker-option${me===p?" active":""}${M.disabled?" disabled":""}"
                    data-index="${me}" data-value="${m(M.value)}"
                    aria-selected="${M.value===e.value?"true":"false"}"${M.disabled?' aria-disabled="true"':""}>
                    <span class="picker-option-text">${u(M.text)}</span>
                    ${M.hint?`<span class="picker-option-hint">${u(M.hint)}</span>`:""}
                    ${M.value===e.value?`<span class="picker-check">${Kw}</span>`:""}
                </li>`).join(""):'<li class="picker-empty" role="presentation">No matches</li>';const x=l.querySelector(".picker-option.active");x?(c||l).setAttribute("aria-activedescendant",x.id):(c||l).removeAttribute("aria-activedescendant"),(D=x==null?void 0:x.scrollIntoView)==null||D.call(x,{block:"nearest"})},v=()=>{var Qt,de;const x=l.scrollTop,D=t.getBoundingClientRect(),M=((Qt=window.visualViewport)==null?void 0:Qt.width)||window.innerWidth,me=((de=window.visualViewport)==null?void 0:de.height)||window.innerHeight;r.style.minWidth=`${Math.min(Math.max(D.width,220),M-16)}px`,r.style.maxHeight="",r.style.top="0px";const tt=r.offsetWidth||Math.max(D.width,220),nt=r.offsetHeight;r.style.left=`${Math.max(8,Math.min(D.left,M-tt-8))}px`;const _t=me-D.bottom-12,vn=D.top-12;if(nt>_t&&vn>_t){const ce=Math.max(120,vn);r.style.maxHeight=`${ce}px`,r.style.top=`${Math.max(8,D.top-4-Math.min(nt,ce))}px`}else r.style.maxHeight=`${Math.max(120,_t)}px`,r.style.top=`${D.bottom+4}px`;l.scrollTop=x},w=x=>{if(!x||x.disabled||e.disabled)return;if(![...e.options].some(M=>M.value===x.value&&!M.disabled)){S(!0);return}const D=x.value!==e.value;lc.set.call(e,x.value),ym(e,t),S(!0),D&&e.dispatchEvent(new Event("change",{bubbles:!0}))},y=x=>{let D=p+x;for(;D>=0&&D<f.length&&f[D].disabled;)D+=x;D<0||D>=f.length||(p=D,g())},k=(x,D)=>{let M=x;for(;M>=0&&M<f.length&&f[M].disabled;)M+=D;M>=0&&M<f.length&&(p=M,g())},$=x=>{if(!(x.metaKey||x.ctrlKey))switch(x.stopPropagation(),x.key){case"ArrowDown":x.preventDefault(),y(1);break;case"ArrowUp":x.preventDefault(),y(-1);break;case"Home":c||(x.preventDefault(),k(0,1));break;case"End":c||(x.preventDefault(),k(f.length-1,-1));break;case"PageDown":x.preventDefault(),k(Math.min(f.length-1,p+8),-1);break;case"PageUp":x.preventDefault(),k(Math.max(0,p-8),1);break;case"Enter":x.preventDefault(),w(f[p]);break;case"Escape":x.preventDefault(),S(!0);break;case"Tab":S(!0);break;case" ":c||(x.preventDefault(),w(f[p]));break;default:if(!c&&x.key.length===1&&!x.metaKey&&!x.ctrlKey&&!x.altKey){E=(Date.now()-L<700?E:"")+x.key.toLowerCase(),L=Date.now();const D=f.findIndex(M=>!M.disabled&&M.text.toLowerCase().startsWith(E));D!==-1&&(p=D,g())}}};let E="",L=0;const q=()=>{const x=c.value.trim().toLowerCase();f=x?i.filter(M=>M.text.toLowerCase().includes(x)||M.hint.toLowerCase().includes(x)):i;const D=f.findIndex(M=>M.value===e.value&&!M.disabled);p=!x&&D!==-1?D:d(f),g()},F=x=>{if(r.contains(x.target)||t.contains(x.target))return;const D=t.closest("#modal-overlay");D&&D.contains(x.target)&&!x.target.closest(".modal")&&Xw(),S(!1)},j=x=>{(x==null?void 0:x.type)==="scroll"&&x.target instanceof Node&&r.contains(x.target)||v()},ie=x=>{x.key!=="Escape"||r.contains(x.target)||(x.preventDefault(),x.stopPropagation(),S(!0))},Z=()=>S(!1);function S(x){var D,M;(we==null?void 0:we.popover)===r&&(we=null,r.remove(),t.setAttribute("aria-expanded","false"),t.classList.remove("open"),t.removeAttribute("aria-controls"),document.removeEventListener("pointerdown",F,!0),document.removeEventListener("keydown",ie,!0),window.removeEventListener("popstate",Z),window.removeEventListener("resize",j),window.removeEventListener("scroll",j,!0),x&&(n===void 0?t.focus({preventScroll:!0}):n!=null&&n.isConnected?n.focus({preventScroll:!0}):(M=(D=document.activeElement)==null?void 0:D.blur)==null||M.call(D)))}l.addEventListener("click",x=>{const D=x.target.closest(".picker-option");D&&w(f[Number(D.dataset.index)])}),l.addEventListener("mousemove",x=>{const D=x.target.closest(".picker-option");if(!D)return;const M=Number(D.dataset.index);M!==p&&(p=M,g())}),r.addEventListener("keydown",$),c&&c.addEventListener("input",q),document.addEventListener("pointerdown",F,!0),document.addEventListener("keydown",ie,!0),window.addEventListener("popstate",Z),window.addEventListener("resize",j),window.addEventListener("scroll",j,!0),we={select:e,button:t,popover:r,close:S,refresh:()=>{const x=wm(e);!(x.length===i.length&&x.every((M,me)=>M.value===i[me].value&&M.text===i[me].text&&M.hint===i[me].hint&&M.disabled===i[me].disabled))||e.disabled?S(!1):g()}},t.setAttribute("aria-expanded","true"),t.setAttribute("aria-controls",s),t.classList.add("open"),g(),v(),(c||l).focus({preventScroll:!0})}let Ei=null;const Jw='a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';let xi=null,Ks=!1,Ii=null;function uc(e){Ii=e||null}function e$(){return Ii?`Close this dialog? ${Ii[0].toUpperCase()}${Ii.slice(1)} will be kept as a draft; anything else you changed will be lost.`:"Close this dialog? Your changes will be lost."}function pc(){Ks=!0}function t$(){Ks=!1}function $m(){var e;(e=document.querySelector('#modal-content input:not([type="hidden"]), #modal-content textarea')||document.querySelector("#modal-content select"))==null||e.focus()}function n$(){if(Ks)return!0;const e=document.getElementById("modal-content");if(!e)return!1;for(const t of e.querySelectorAll("input, textarea, select"))if(t.tagName==="SELECT"){const n=Array.from(t.options);if(t.multiple){if(n.some(i=>i.selected!==i.defaultSelected))return!0}else{const i=Math.max(0,n.findIndex(s=>s.defaultSelected));if(n.length&&t.selectedIndex!==i)return!0}}else{if(t.type==="hidden")continue;if(t.type==="checkbox"||t.type==="radio"){if(t.checked!==t.defaultChecked)return!0}else if(t.value!==t.defaultValue)return!0}return!1}function G(){Ii=null,xi=document.activeElement,Ks=!1,document.getElementById("modal-overlay").classList.remove("hidden"),setTimeout(()=>{try{const e=document.querySelector("#modal-content input, #modal-content textarea");e&&e.focus()}catch{}},50)}function H(){var e;Ii=null,sn(),cc({restoreFocus:!1}),Ks=!1,document.getElementById("modal-overlay").classList.add("hidden"),(e=document.querySelector(".modal"))==null||e.classList.remove("modal-wide"),xi&&document.contains(xi)&&typeof xi.focus=="function"&&xi.focus(),xi=null}document.addEventListener("keydown",e=>{if(e.key!=="Tab")return;const t=document.getElementById("modal-overlay");if(!t||t.classList.contains("hidden"))return;const n=t.querySelector(".modal")||t,i=n.querySelectorAll(Jw);if(i.length===0)return;const s=i[0],o=i[i.length-1];if(!n.contains(document.activeElement)){e.preventDefault(),s.focus();return}e.shiftKey&&document.activeElement===s?(e.preventDefault(),o.focus()):!e.shiftKey&&document.activeElement===o&&(e.preventDefault(),s.focus())});function Ye(){const e=document.getElementById("modal-overlay");return e?!e.classList.contains("hidden"):!1}function _(e,t="success"){const n=document.getElementById("toast-container"),i=document.createElement("div");i.className=`toast toast-${t}`,t==="error"&&i.setAttribute("role","alert");const s=document.createElement("span");s.className="toast-message",s.textContent=e,i.appendChild(s);const o=document.createElement("button");o.type="button",o.className="toast-close",o.setAttribute("aria-label","Dismiss"),o.textContent="×",i.appendChild(o),n.appendChild(i);const a=()=>{i.classList.add("toast-exit"),i.addEventListener("animationend",()=>i.remove(),{once:!0}),setTimeout(()=>{i.parentNode&&i.remove()},500)},l=Math.min(1e4,Math.max(t==="error"||t==="warning"?5e3:3e3,e.length*50));let c=l,d=Date.now(),p=setTimeout(a,l);return o.addEventListener("click",()=>{clearTimeout(p),a()}),i.addEventListener("mouseenter",()=>{clearTimeout(p),c-=Date.now()-d}),i.addEventListener("mouseleave",()=>{d=Date.now(),p=setTimeout(a,Math.max(c,500))}),i}function Si(e){const n=(Array.isArray(e==null?void 0:e.warnings)?e.warnings:[]).filter(s=>typeof s=="string"&&s);if(n.length===0)return 0;const i=_(n.join(`
`),"warning");return i==null||i.classList.add("toast-multiline"),n.length}function i$(e){if(!e)return"An unknown error occurred";if(Array.isArray(e.detail)){const n=e.detail.map(i=>i&&typeof i.msg=="string"?i.msg.replace(/^Value error, /,""):"").filter(Boolean);if(n.length)return n.join("; ")}if(typeof e.message=="string"&&e.message)return e.message;const t=e.detail;if(t){if(typeof t=="string")return t;if(typeof t=="object"&&t.message)return t.message}return"An unknown error occurred"}function I(e,t){const n=i$(t),i=t!=null&&t.isNetworkError?" (network)":(t==null?void 0:t.status)>=500?" (server)":"";_(`Failed to ${e}: ${n}${i}`,"error")}function sn(){document.querySelectorAll(".inline-dropdown").forEach(e=>e.remove()),Ei&&(document.removeEventListener("keydown",Ei),Ei=null)}function s$(){var n;const e=document.activeElement,t=!!((n=e==null?void 0:e.closest)!=null&&n.call(e,".inline-dropdown"));sn(),t&&Ye()&&$m()}function Ws(e){Ei&&document.removeEventListener("keydown",Ei),Ei=e,e&&document.addEventListener("keydown",e)}function Ys(e,t={}){const{multiSelect:n=!1}=t,i=s=>{n&&e.contains(s.target)||(sn(),document.removeEventListener("click",i,!0))};return setTimeout(()=>document.addEventListener("click",i,!0),0),()=>document.removeEventListener("click",i,!0)}let ge={...{currentUser:null,currentView:"my-issues",issues:[],detailNavContext:[],assignees:[],labels:[],activeFilterCategory:"status",selectedIssueIndex:-1,selectedDocIndex:-1,selectedBoardIndex:-1,selectedInboxIndex:-1,selectedSprintIndex:-1,selectedEpicIndex:-1,inboxEntries:[],inboxUnreadCount:0,searchDebounceTimer:null,websocket:null,currentTeam:null,currentProject:null,currentDetailIssue:null,currentDetailSprints:null}};const mc=new Set;function $e(e,t){if(typeof e=="string"){const n=ge[e];ge[e]=t,km(e,t,n)}else if(typeof e=="object"){const n=[];for(const[i,s]of Object.entries(e)){const o=ge[i];ge[i]=s,n.push({key:i,value:s,oldValue:o})}n.forEach(({key:i,value:s,oldValue:o})=>{km(i,s,o)})}}function gt(e){return mc.add(e),()=>mc.delete(e)}function km(e,t,n){t!==n&&mc.forEach(i=>{try{i(e,t,n)}catch(s){console.error("State subscriber error:",s)}})}const J=()=>ge.currentUser,jt=e=>$e("currentUser",e),C=()=>ge.currentView,Kn=e=>$e("currentView",e),te=()=>ge.issues,st=e=>$e("issues",e),Qs=()=>ge.detailNavContext,Pt=e=>$e("detailNavContext",e),fc=()=>ge.labels,Zs=e=>$e("labels",e),_m=()=>ge.activeFilterCategory,o$=e=>$e("activeFilterCategory",e),Em=()=>ge.selectedIssueIndex,Wn=e=>$e("selectedIssueIndex",e),a$=()=>ge.selectedDocIndex,xm=e=>$e("selectedDocIndex",e),Im=()=>ge.selectedBoardIndex,Ba=e=>$e("selectedBoardIndex",e),r$=()=>ge.selectedInboxIndex,Da=e=>$e("selectedInboxIndex",e),l$=()=>ge.selectedSprintIndex,Sm=e=>$e("selectedSprintIndex",e),c$=()=>ge.selectedEpicIndex,Xs=e=>$e("selectedEpicIndex",e),le=()=>ge.inboxEntries,qt=e=>$e("inboxEntries",e),Ma=()=>ge.inboxUnreadCount,Js=e=>$e("inboxUnreadCount",e),d$=()=>ge.searchDebounceTimer,u$=e=>$e("searchDebounceTimer",e),p$=()=>ge.websocket,gc=e=>$e("websocket",e),A=()=>ge.currentTeam,Ti=e=>$e("currentTeam",e),Q=()=>ge.currentProject,xt=e=>$e("currentProject",e||null),m$=e=>{ge.currentProject=e||null},pe=()=>ge.currentDetailIssue,Li=e=>$e("currentDetailIssue",e),f$=()=>ge.currentDetailSprints,Tm=e=>$e("currentDetailSprints",e),hc=["backlog","todo","in_progress","in_review","done","canceled"],eo=["backlog","todo","in_progress","in_review"],Lm=["urgent","high","medium","low","no_priority"],vc=["no_priority","urgent","high","medium","low"],Am=["backlog","todo","in_progress","in_review","done"],Ra="#issues-list > .issue-row, #issues-list .issue-group:not(.collapsed) .issue-row";function Yn(e){if(!e)return!1;const t=e.tagName;return t==="INPUT"||t==="TEXTAREA"||t==="SELECT"||!!e.isContentEditable}const bc={};function ae(e){Object.assign(bc,e)}function g$(e){var o;const t=e.target.closest("[data-action]");if(!t||t.tagName==="FORM")return;const n=e.type;if((n==="keydown"||n==="input")&&t!==e.target&&Yn(e.target)||n==="keydown"&&e.key!=="Enter"&&e.key!==" ")return;const i=t.dataset.action,s=bc[i];if(!s){typeof process<"u"&&((o=process.env)==null?void 0:o.NODE_ENV)!=="production"&&console.warn(`[event-delegation] No handler registered for action "${i}"`);return}s(e,t.dataset,t)}let Cm=!1;function h$(){if(!Cm){Cm=!0;for(const e of["click","change","input","keydown","dragstart","dragend","dragover","dragleave","drop"])document.addEventListener(e,g$);document.addEventListener("submit",e=>{const t=e.target;if(!t.dataset||!t.dataset.action)return;const n=bc[t.dataset.action];n&&(e.preventDefault(),n(e,t.dataset,t))})}}function v$(e){const t=document.createElement("template");return t.innerHTML=e,Hw(t.content),t.innerHTML}const b$=["for","form","formaction","list","headers","usemap","popovertarget","popovertargetaction","commandfor","command","anchor","itemref"];function Bm(e,t){t.tagName==="input"&&((e.getAttribute("type")||"").toLowerCase()!=="checkbox"?e.remove():e.setAttribute("disabled",""))}function ht(e){if(!e)return"";try{X.setOptions({breaks:!0,gfm:!0});const n=X.parse(e).replace(/<(\/?)(?:title|style|textarea|xmp)\b[^>]*>/gi,s=>s.replace(/</g,"&lt;").replace(/>/g,"&gt;"));La.addHook("uponSanitizeElement",Bm);let i;try{i=La.sanitize(n,{FORCE_BODY:!0,ALLOW_DATA_ATTR:!1,SANITIZE_NAMED_PROPS:!0,FORBID_TAGS:["form","button","select","option","optgroup","datalist","fieldset","output"],FORBID_ATTR:b$,ALLOW_ARIA_ATTR:!1})}finally{La.removeHook("uponSanitizeElement",Bm)}return i.includes("/api/attachments/")?v$(i):i}catch(t){return console.error("Markdown parsing error:",t),e.replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\n/g,"<br>")}}function y$(e){if(!e)return"";const t=new Date(e);if(isNaN(t.getTime()))return"";const i=new Date-t;if(i<0)return"just now";const s=Math.floor(i/1e3),o=Math.floor(s/60),a=Math.floor(o/60),r=Math.floor(a/24);return s<60?"just now":o<60?`${o}m ago`:a<24?`${a}h ago`:r===1?"yesterday":r<7?`${r}d ago`:t.toLocaleDateString()}function W({icon:e,heading:t,description:n,cta:i,variant:s}){const o=i?`
        <button class="btn btn-primary empty-state-cta" data-action="${m(i.action)}"${i.data?Object.entries(i.data).map(([r,l])=>` data-${m(r)}="${m(l)}"`).join(""):""}>${u(i.label)}</button>
    `:"";return`
        <div class="empty-state${s==="error"?" empty-state-error":""}">
            <div class="empty-state-icon">${e}</div>
            <h3>${u(t)}</h3>
            <p>${u(n)}</p>
            ${o}
        </div>
    `}const K={issues:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',board:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>',sprints:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>',documents:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>',projects:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',dashboard:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>',epics:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',activity:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',search:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',rituals:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2v4"/><path d="m6.4 6.4 2.8 2.8"/><path d="M2 12h4"/><path d="m6.4 17.6 2.8-2.8"/><path d="M12 18v4"/><path d="m14.8 14.8 2.8 2.8"/><path d="M18 12h4"/><path d="m14.8 9.2 2.8-2.8"/></svg>',team:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',inbox:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>'},ja={estimate:["gte","lte","eq","isnull"],priority:["eq","in","isnull"],issue_type:["eq","in","isnull"],status:["eq","in","isnull"],labels:["contains","isnull"]},Pa={eq:"equals",in:"in (comma-separated)",gte:">=",lte:"<=",contains:"contains",isnull:"is empty"};let Dm=0;function Mm(e){Dm=0;let t="";if(e&&typeof e=="object")for(const[n,i]of Object.entries(e)){const[s,o]=n.split("__");t+=Rm(s,o,i)}return`
        <div class="form-group">
            <label>Conditions (optional)</label>
            <div id="condition-rows">
                ${t}
            </div>
            <button type="button" class="btn btn-secondary btn-small" data-action="add-condition-row">+ Add Condition</button>
            <p class="form-help">Filter which tickets this ritual applies to.</p>
            <p id="condition-error" class="form-error" style="display: none; color: #e53e3e;"></p>
        </div>
    `}function Rm(e="",t="",n=""){const i=Dm++,s=Object.keys(ja).map(c=>`<option value="${c}" ${c===e?"selected":""}>${c}</option>`).join(""),a=(e?ja[e]:ja.estimate).map(c=>`<option value="${c}" ${c===t?"selected":""}>${Pa[c]}</option>`).join(""),r=n===!0?"":Array.isArray(n)?n.join(","):n??"",l=t==="isnull";return`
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
    `}function w$(){const e=document.getElementById("condition-rows");e&&e.insertAdjacentHTML("beforeend",Rm()),qa()}function $$(e){const t=document.getElementById(`condition-row-${e}`);t&&t.remove(),qa()}function k$(e){const t=document.getElementById(`condition-row-${e}`);if(!t)return;const n=t.querySelector(".condition-field"),i=t.querySelector(".condition-operator"),s=n.value;if(!s)return;const o=ja[s]||[];i.innerHTML=o.map(a=>`<option value="${a}">${Pa[a]}</option>`).join(""),jm(e),qa()}function jm(e){const t=document.getElementById(`condition-operator-${e}`),n=document.getElementById(`condition-value-${e}`);t&&n&&(n.style.display=t.value==="isnull"?"none":"")}function to(e){const t=document.getElementById("condition-error");t&&(t.textContent=e,t.style.display="block")}function qa(){const e=document.getElementById("condition-error");e&&(e.style.display="none")}function Pm(){var i,s,o;const e=document.querySelectorAll(".condition-row"),t={},n=new Set;for(const a of e){const r=(i=a.querySelector(".condition-field"))==null?void 0:i.value,l=(s=a.querySelector(".condition-operator"))==null?void 0:s.value,c=a.querySelector(".condition-value");let d=(o=c==null?void 0:c.value)==null?void 0:o.trim();if(!r&&!l)continue;if(!r)throw to("Please select a field for all condition rows, or remove empty rows."),new Error("Incomplete condition row: missing field");if(!l)throw to("Please select an operator for all condition rows."),new Error("Incomplete condition row: missing operator");const p=`${r}__${l}`;if(n.has(p))throw to(`Duplicate condition: ${r} ${Pa[l]}. Each field+operator combination can only be used once.`),new Error(`Duplicate condition key: ${p}`);if(n.add(p),l==="isnull")t[p]=!0;else if(l==="in"||l==="contains")t[p]=d?d.split(",").map(f=>f.trim()).filter(f=>f):[];else if(l==="gte"||l==="lte"||r==="estimate"){if(!d)throw to(`Please enter a numeric value for ${r} ${Pa[l]}.`),new Error(`Missing numeric value for ${p}`);const f=parseInt(d,10);if(isNaN(f))throw to(`Invalid number "${d}" for ${r}. Please enter a valid integer.`),new Error(`Invalid numeric value for ${p}: ${d}`);t[p]=f}else t[p]=d}return qa(),Object.keys(t).length>0?t:null}ae({"add-condition-row":()=>{w$()},"remove-condition-row":(e,t)=>{$$(Number(t.rowId))},"update-operator-options":(e,t)=>{k$(Number(t.rowId))},"toggle-value-input":(e,t)=>{jm(Number(t.rowId))}});let ke=[];const Na="project-switcher",yc="all";function Ai(e){var t;return e&&(((t=ke.find(n=>n.id===e))==null?void 0:t.key)||e)}function _$(e){return typeof e=="string"&&E$.test(e)}const E$=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;function no(e){var n;if(!e)return e||null;if(ke.some(i=>i.id===e))return e;const t=e.toUpperCase();return((n=ke.find(i=>typeof i.key=="string"&&i.key.toUpperCase()===t))==null?void 0:n.id)||e}function io(e=Q()){const t=document.getElementById(Na);t&&(t.value=e||"")}function x$(e){m$(e),e&&tc(e),io(e)}gt((e,t)=>{e==="currentProject"&&(t&&tc(t),io(t),K$(t||""))});function qm(){tc(yc),xt(null)}const I$=Object.freeze({value:0,label:"0 points"}),wc='Charges nothing when the issue closes. "No estimate" counts as 1 point.',Oa={fibonacci:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:3,label:"3 points"},{value:5,label:"5 points"},{value:8,label:"8 points"},{value:13,label:"13 points"},{value:21,label:"21 points"}],linear:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:3,label:"3 points"},{value:4,label:"4 points"},{value:5,label:"5 points"},{value:6,label:"6 points"},{value:7,label:"7 points"},{value:8,label:"8 points"},{value:9,label:"9 points"},{value:10,label:"10 points"}],powers_of_2:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:4,label:"4 points"},{value:8,label:"8 points"},{value:16,label:"16 points"},{value:32,label:"32 points"},{value:64,label:"64 points"}],tshirt:[{value:null,label:"No estimate"},{value:1,label:"XS"},{value:2,label:"S"},{value:3,label:"M"},{value:5,label:"L"},{value:8,label:"XL"}]};function re(){return ke}function S$(e){ke=e}function Ci(e){const t=ke.find(i=>i.id===e),n=(t==null?void 0:t.estimate_scale)||"fibonacci";return[...Oa[n]||Oa.fibonacci,I$]}function _n(e,t){if(e==null)return"No estimate";const i=Ci(t).find(s=>s.value===e);return i?i.label:`${e} points`}function Ha(e,t){return e==null||e===0?!1:!Ci(t).some(i=>i.value===e)}function T$(e){const t=ke.find(a=>a.id===e),n=(t==null?void 0:t.estimate_scale)||"fibonacci",i=(Oa[n]||Oa.fibonacci).filter(a=>a.value!==null);if(n==="tshirt")return`This project uses t-shirt estimates (${i.map(r=>`${r.label}=${r.value}pt`).join(", ")}). Budget is in points.`;const s=i.map(a=>a.value).join(", ");return`${{fibonacci:"Fibonacci",linear:"Linear",powers_of_2:"Powers of 2"}[n]||n} scale: ${s}`}async function vt(){var t,n;const e=(t=A())==null?void 0:t.id;if(e)try{const i=await h.getProjects(e);if(((n=A())==null?void 0:n.id)!==e)return;ke=i,Om(),Nm()}catch(i){I("load projects",i)}}function Nm(){V$();const e=Q();if(e&&ke.some(s=>s.id===e))return;const t=new URLSearchParams(window.location.search),n=no(t.get("project"));if(n&&ke.some(s=>s.id===n)){xt(n);return}const i=nm();if(i===yc){e&&xt(null);return}if(i&&ke.some(s=>s.id===i)){xt(i);return}ke.length>0&&xt(ke[0].id)}function Om(){const e=document.getElementById(Na);e&&(e.innerHTML='<option value="">All projects</option>'+ke.map(t=>`<option value="${m(t.id)}" data-hint="${m(t.key||"")}">${u(t.name)}</option>`).join(""),io())}function Hm(){const e=nm();return e===yc?null:e}function Qn(){const e=document.getElementById("projects-list");if(ke.length===0){e.innerHTML=W({icon:K.projects,heading:"No projects yet",description:"Create your first project to get started",cta:{label:"Create project",action:"showCreateProjectModal"}});return}e.innerHTML=ke.map(t=>`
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
    `).join("")}function L$(e){xt(e),O("issues")}function Fm(){document.getElementById("modal-title").textContent="Create Project",document.getElementById("modal-content").innerHTML=`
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
    `,G()}async function A$(e){e.preventDefault();const t=A();if(!t){_("Create a team first before creating a project.","error");return}const n={name:document.getElementById("project-name").value,key:document.getElementById("project-key").value.toUpperCase(),description:document.getElementById("project-description").value,color:document.getElementById("project-color").value,estimate_scale:document.getElementById("project-estimate-scale").value,human_rituals_required:document.getElementById("project-human-rituals-required").checked};try{await h.createProject(t.id,n),await vt(),Qn(),H(),_("Project created!","success")}catch(i){I("create project",i)}return!1}async function C$(e,t){e.preventDefault();const n={name:document.getElementById("project-name").value,description:document.getElementById("project-description").value,color:document.getElementById("project-color").value,estimate_scale:document.getElementById("project-estimate-scale").value,human_rituals_required:document.getElementById("project-human-rituals-required").checked};try{await h.updateProject(t,n),await vt(),Qn(),H(),_("Project updated!","success")}catch(i){I("update project",i)}return!1}async function B$(e){const t=ke.find(n=>n.id===e);if(t&&confirm(`Are you sure you want to delete "${t.name}"? This will delete all issues in this project.`))try{await h.deleteProject(e),await vt(),Qn(),H(),_("Project deleted","success")}catch(n){I("delete project",n)}}let Ce=null;function Um(e,t){const n=document.getElementById(e);n&&(n.checked=t)}async function D$(e){const t=document.getElementById("ps-default-epic");if(!t)return;t.disabled=!0,t.innerHTML='<option value="">None</option>';let n;try{n=await h.getIssues({project_id:e.id,issue_type:"epic",limit:500})||[]}catch{return}if(Ce!==e.id)return;const i=n.filter(o=>o.id===e.default_epic_id||o.status!=="done"&&o.status!=="canceled"),s=e.default_epic_id&&!i.some(o=>o.id===e.default_epic_id)?`<option value="${m(e.default_epic_id)}">Current default (not an open epic)</option>`:"";t.innerHTML='<option value="">None</option>'+s+i.map(o=>`<option value="${m(o.id)}">${u(o.identifier)} ${u(o.title)}</option>`).join(""),t.value=e.default_epic_id||"",t.disabled=!1}async function Fa(e,{tab:t="general",replace:n=!1,onlyIfView:i}={}){if(n||an(),ke.length===0&&(await vt(),i&&C()!==i))return;e!==Ce&&(Nt=[]),Ce=e,Kn("projects");const s=ke.find(r=>r.id===e);if(!s){_("Project not found","error"),O("projects");return}document.getElementById("project-settings-title").textContent=`${s.name} Settings`,document.getElementById("ps-name").value=s.name||"",document.getElementById("ps-key").value=s.key||"",document.getElementById("ps-description").value=s.description||"",document.getElementById("ps-color").value=s.color||"#6366f1",document.getElementById("ps-estimate-scale").value=s.estimate_scale||"fibonacci",document.getElementById("ps-default-sprint-budget").value=s.default_sprint_budget||"",document.getElementById("ps-unestimated-handling").value=s.unestimated_handling||"default_one_point",document.getElementById("ps-human-rituals-required").checked=s.human_rituals_required===!0,document.getElementById("ps-require-estimate-on-claim").checked=s.require_estimate_on_claim===!0,Um("ps-require-assignee-on-claim",s.require_assignee_on_claim===!0),Um("ps-require-epic-on-close",s.require_epic_on_close===!0),D$(s),document.querySelectorAll(".view").forEach(r=>r.classList.add("hidden")),document.getElementById("project-settings-view").classList.remove("hidden");const o=zm(e,t),a=Vm(e,o.tab);n?window.history.replaceState(o,"",a):window.history.pushState(o,"",a),Km(t)}const Gm=["general","rules","sprint-rituals","close-rituals","claim-rituals"];function zm(e,t){return{view:"project-settings",settingsProjectId:e,tab:Gm.includes(t)?t:"general"}}function Vm(e,t){const n=`/projects/${encodeURIComponent(e)}/settings`;return t==="general"?n:`${n}?tab=${t}`}function Km(e){Gm.includes(e)||(e="general");const t=Ce;t&&window.location.pathname===`/projects/${encodeURIComponent(t)}/settings`&&window.history.replaceState(zm(t,e),"",Vm(t,e)),document.querySelectorAll(".settings-tab").forEach(i=>{i.classList.toggle("active",i.dataset.tab===e)}),document.querySelectorAll(".settings-tab-content").forEach(i=>{i.classList.add("hidden")});const n=document.getElementById(`project-settings-tab-${e}`);n&&n.classList.remove("hidden"),e.endsWith("-rituals")&&(!Nt||Nt.length===0)&&Ua()}function M$(){Ce=null,Nt=[]}async function R$(){if(!Ce)return;const e=document.getElementById("ps-name").value.trim();if(!e){_("Project name is required","error");return}const t={name:e,description:document.getElementById("ps-description").value,color:document.getElementById("ps-color").value};try{await h.updateProject(Ce,t),await vt(),_("Settings saved","success");const n=ke.find(i=>i.id===Ce);n&&(document.getElementById("project-settings-title").textContent=`${n.name} Settings`)}catch(n){I("save project settings",n)}}async function j$(){if(!Ce)return;const e=document.getElementById("ps-default-sprint-budget").value,t=e?parseInt(e):null,n={estimate_scale:document.getElementById("ps-estimate-scale").value,default_sprint_budget:t,unestimated_handling:document.getElementById("ps-unestimated-handling").value,human_rituals_required:document.getElementById("ps-human-rituals-required").checked,require_estimate_on_claim:document.getElementById("ps-require-estimate-on-claim").checked},i=document.getElementById("ps-require-assignee-on-claim");i&&(n.require_assignee_on_claim=i.checked);const s=document.getElementById("ps-require-epic-on-close");s&&(n.require_epic_on_close=s.checked);const o=document.getElementById("ps-default-epic");o&&!o.disabled&&(n.default_epic_id=o.value||null);try{await h.updateProject(Ce,n),await vt(),_("Settings saved","success")}catch(a){I("save settings",a)}}let Nt=[];async function Ua(){const e=Ce;if(!e)return!1;try{const t=await h.getRituals(e);return e!==Ce?!1:(Nt=t,P$(),!0)}catch(t){return I("load rituals",t),!1}}function P$(){if(!document.getElementById("ps-sprint-rituals-list"))return;const e=Nt.filter(i=>!i.trigger||i.trigger==="every_sprint"),t=Nt.filter(i=>i.trigger==="ticket_close"),n=Nt.filter(i=>i.trigger==="ticket_claim");$c("ps-sprint-rituals-list",e,"sprint"),$c("ps-close-rituals-list",t,"close"),$c("ps-claim-rituals-list",n,"claim")}function $c(e,t,n){const i=document.getElementById(e);if(!i)return;if(t.length===0){const o={sprint:"sprint close",close:"ticket close",claim:"ticket claim"};i.innerHTML=`<p class="empty-state">No ${o[n]} rituals configured.</p>`;return}const s=o=>m(o||"auto");i.innerHTML=t.map(o=>{let a="";if(o.group_name){const r=o.weight!=null&&o.weight!==1?` w:${o.weight}`:o.percentage!=null?` ${o.percentage}%`:"";a=`<span class="badge badge-ritual-group">${u(o.group_name)}${r}</span>`}return`
    <div class="ritual-item mode-${s(o.approval_mode)}">
      <div class="ritual-item-info">
        <div class="ritual-item-name">${u(o.name)}</div>
        <div class="ritual-item-prompt-fade">
          <div class="ritual-item-prompt markdown-body">${ht(o.prompt)}</div>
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
  `}).join("")}async function q$(e){if(!Ce)return;let t=[];try{t=await h.getRitualGroups(Ce)}catch{}document.getElementById("modal-title").textContent="Create Ritual",document.getElementById("modal-content").innerHTML=`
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
        ${Mm(null)}
      </div>
      <button type="submit" class="btn btn-primary">Create Ritual</button>
    </form>
  `,G()}function N$(){var n;const e=(n=document.getElementById("ritual-trigger"))==null?void 0:n.value,t=document.getElementById("ritual-conditions-section");t&&(t.style.display=e==="every_sprint"?"none":"")}function O$(){const e=document.getElementById("ritual-group"),t=document.getElementById("ritual-group-create-inline"),n=document.getElementById("ritual-weight-group"),i=document.getElementById("ritual-percentage-group");if(e.value==="__create__")t.classList.remove("hidden"),n.classList.add("hidden"),i.classList.add("hidden");else if(t.classList.add("hidden"),e.value){const o=e.options[e.selectedIndex].dataset.mode;n.classList.toggle("hidden",o!=="random_one"),i.classList.toggle("hidden",o!=="percentage")}else n.classList.add("hidden"),i.classList.add("hidden")}async function Wm(){const e=document.getElementById("ritual-group");if(e.value==="__create__"){const t=document.getElementById("ritual-new-group-name").value.trim();if(!t)throw _("Group name is required","error"),new Error("Group name required");const n=document.getElementById("ritual-new-group-mode").value;return(await h.createRitualGroup(Ce,{name:t,selection_mode:n})).id}return e.value||null}async function H$(e){var s;e.preventDefault();let t;try{t=Pm()}catch{return!1}let n;try{n=await Wm()}catch{return!1}const i={name:document.getElementById("ritual-name").value,prompt:document.getElementById("ritual-prompt").value,trigger:document.getElementById("ritual-trigger").value,approval_mode:document.getElementById("ritual-mode").value,note_required:document.getElementById("ritual-note-required").checked,artifact:((s=document.getElementById("ritual-artifact"))==null?void 0:s.value)||null,conditions:t};if(n){i.group_id=n;const o=document.getElementById("ritual-weight"),a=document.getElementById("ritual-percentage");!document.getElementById("ritual-weight-group").classList.contains("hidden")&&o.value&&(i.weight=parseFloat(o.value)),!document.getElementById("ritual-percentage-group").classList.contains("hidden")&&a.value&&(i.percentage=parseFloat(a.value))}try{await h.createRitual(Ce,i),await Ua(),H(),_("Ritual created!","success")}catch(o){I("create ritual",o)}return!1}async function F$(e){const t=Nt.find(a=>a.id===e);if(!t)return;let n=[];try{n=await h.getRitualGroups(Ce)}catch{}const i=n.find(a=>a.id===t.group_id),s=i&&i.selection_mode==="random_one",o=i&&i.selection_mode==="percentage";document.getElementById("modal-title").textContent="Edit Ritual",document.getElementById("modal-content").innerHTML=`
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
        ${Mm(t.conditions)}
      </div>
      <button type="submit" class="btn btn-primary">Save Changes</button>
    </form>
  `,G()}function U$(e,t){const n=i=>i&&Object.keys(i).length?JSON.stringify(Object.keys(i).sort().map(s=>[s,i[s]])):"";return n(e)===n(t)}async function G$(e,t){var a,r;e.preventDefault();let n;try{n=Pm()}catch{return!1}let i;try{i=await Wm()}catch{return!1}const s={name:document.getElementById("ritual-name").value,prompt:document.getElementById("ritual-prompt").value,trigger:document.getElementById("ritual-trigger").value,approval_mode:document.getElementById("ritual-mode").value,note_required:document.getElementById("ritual-note-required").checked,artifact:((a=document.getElementById("ritual-artifact"))==null?void 0:a.value)||null,conditions:n,group_id:i||""},o=((r=Nt.find(l=>l.id===t))==null?void 0:r.conditions)??null;if(U$(o,n)&&delete s.conditions,i){const l=document.getElementById("ritual-weight"),c=document.getElementById("ritual-percentage");!document.getElementById("ritual-weight-group").classList.contains("hidden")&&l.value&&(s.weight=parseFloat(l.value)),!document.getElementById("ritual-percentage-group").classList.contains("hidden")&&c.value&&(s.percentage=parseFloat(c.value))}try{await h.updateRitual(t,s),await Ua(),H(),_("Ritual updated!","success")}catch(l){I("update ritual",l)}return!1}async function z$(e,t){if(confirm(`Delete ritual "${t}"? This cannot be undone.`))try{await h.deleteRitual(e),await Ua(),_("Ritual deleted","success")}catch(n){I("delete ritual",n)}}ae({"view-project":(e,t)=>{L$(t.projectId)},"view-project-settings":(e,t)=>{Fa(t.projectId)},"create-project":e=>{A$(e)},"update-project":(e,t)=>{C$(e,t.projectId)},"confirm-delete-project":(e,t)=>{B$(t.projectId)},"edit-project-ritual":(e,t)=>{F$(t.ritualId)},"delete-project-ritual":(e,t)=>{z$(t.ritualId,t.ritualName)},"create-project-ritual":e=>{H$(e)},"update-project-ritual":(e,t)=>{G$(e,t.ritualId)},"toggle-ritual-conditions":()=>{N$()},"ritual-group-change":()=>{O$()}});function Ym(){const t=new URLSearchParams(window.location.search).get("project");return t?no(t):Hm()}function V$(){const e=new URLSearchParams(window.location.search),t=e.get("project");if(!t)return;const n=Ai(no(t));!n||n===t||(e.set("project",n),history.replaceState(history.state,"",`${window.location.pathname}?${e.toString()}${window.location.hash}`))}function K$(e){const t=new URLSearchParams(window.location.search);e?t.set("project",Ai(e)):t.delete("project");const n=t.toString(),i=n?`${window.location.pathname}?${n}`:window.location.pathname;history.replaceState(history.state,"",i)}const kc={},Bi=new Map;let _c=null,Ec=null,xc=null,so=null,Ic=null,Sc=null,Tc=null,Qm=!1,Zn=!1,on=0;const W$=200;function Y$(e){Object.assign(kc,e)}function Q$({beforeNavigate:e,detailRoute:t,detailPopstate:n,restoreProject:i,issueNavigate:s,epicNavigate:o,beforeScrollRestore:a}={}){e&&(_c=e),t&&(Ec=t),n&&(xc=n),i&&(so=i),s&&(Ic=s),o&&(Sc=o),a&&(Tc=a)}function Zm(){return Object.keys(kc)}const Xm=["issues","query","board","sprints","epics","documents","rituals","my-issues"],Jm={issue:"issues",issues:"issues",epic:"epics",sprint:"sprints",document:"documents",projects:"projects",people:"people"},Z$={board:"issues",rituals:"projects"};function X$(e){const t=e==="my-issues"?"/":`/${e}`,n=Xm.includes(e)?Q():null;return n?`${t}?project=${encodeURIComponent(Ai(n))}`:t}function J$(){document.querySelectorAll(".sidebar-nav .nav-item[data-view], .issues-layout-toggle a[data-view]").forEach(Lc)}function Lc(e){var i;const t=(i=e==null?void 0:e.dataset)==null?void 0:i.view;if(!t)return;const n=X$(t);e.getAttribute("href")!==n&&e.setAttribute("href",n)}function oo(e){const t=Z$[e]||e;document.querySelectorAll(".nav-item").forEach(n=>{n.classList.toggle("active",n.dataset.view===t)})}function ef(){_c&&_c()}function O(e,t=!0,{transition:n=!1}={}){if(t&&an(),Kn(e),t){let o;const a=Ym(),r=a?encodeURIComponent(Ai(a)):null;e==="my-issues"?o=a?`/?project=${r}`:"/":e==="issues"&&window.location.search?o=`/issues${window.location.search}`:Xm.includes(e)&&a?o=`/${e}?project=${r}`:o=`/${e}`,history.pushState({view:e},"",o)}oo(e),ef();const i=()=>{document.querySelectorAll(".view").forEach(a=>a.classList.add("hidden"));const o=document.getElementById(`${e}-view`);o&&o.classList.remove("hidden")};n&&document.startViewTransition?document.startViewTransition(i):i();const s=kc[e];s&&s(),t&&window.scrollTo(0,0)}const ao={"gate-approvals":"inbox",approvals:"inbox",team:"people"},ek=new Set(["team","approvals","gate-approvals"]),tk={approvals:"kind=approvals","gate-approvals":"kind=approvals"};function tf(){var i;Kn(null);const e=window.location.pathname.split("/").filter(Boolean),t=e.length===0?"my-issues":ao[e[0]]||e[0],n=e.length<=1&&Zm().includes(t);document.querySelectorAll(".view").forEach(s=>s.classList.add("hidden")),n?((i=document.getElementById(`${t}-view`))==null||i.classList.remove("hidden"),oo(t)):oo(Jm[e[0]]||null)}function Ac(){var s;const t=window.location.pathname.split("/").filter(Boolean);so&&so(),C()||Kn("my-issues");let n="my-issues",i;if(t.length===0||t[0]==="")O("my-issues",!1);else if(Ec&&(i=Ec(t))){const o=Jm[t[0]];return o&&oo(o),i}else{if(n=t[0],ao[n]){if(t.length===1&&ek.has(n)){const a=tk[n]||window.location.search.slice(1);history.replaceState({view:ao[n]},"",`/${ao[n]}${a?`?${a}`:""}`)}n=ao[n]}Zm().includes(n)?O(n,!1):(n="my-issues",O("my-issues",!1))}(s=history.state)!=null&&s.view||history.replaceState({...history.state||{},view:n},"",window.location.href)}function an(){Zn=!1,on++,sf(window.scrollY)}function Ga(e){an(),history.pushState({view:"issue",identifier:e},"",`/issue/${e}`),Ic&&Ic(e)}function nf(e){an(),history.pushState({view:"epic",identifier:e},"",`/epic/${e}`),Sc&&Sc(e)}function Cc(e=Bc(),t=on){const n=e.map(i=>Bi.get(i)).find(i=>i!==void 0);n!==void 0?requestAnimationFrame(()=>{t===on&&(Tc&&Tc(),window.scrollTo(0,n),Zn=!1)}):t===on&&(Zn=!1)}let nk=0;function Bc(e=!1){var i;const t=window.location.href;let n=(i=history.state)==null?void 0:i.scrollKey;if(!n&&e){n=`s${Date.now().toString(36)}${++nk}`;try{history.replaceState({...history.state||{},scrollKey:n},"",t)}catch{n=null}}return n?[`entry:${n}`,t]:[t]}function sf(e){for(const t of Bc(!0))Bi.delete(t),Bi.set(t,e);for(;Bi.size>W$;)Bi.delete(Bi.keys().next().value)}function of(e){const t=on,n=Bc();if(e&&typeof e.then=="function"){const i=()=>{t===on&&Cc(n,t)};e.then(i,()=>{t===on&&(Zn=!1)}),setTimeout(()=>{t===on&&(Zn=!1)},ik)}else Cc(n,t)}const ik=1e4;function af(){Qm||(Qm=!0,window.addEventListener("scroll",()=>{Zn||sf(window.scrollY)},{passive:!0}),window.addEventListener("popstate",e=>{var n;Zn=!0,on++,so&&so({fromHistory:!0});const t=e.state&&xc?xc(e.state):!1;if(t){of(t);return}(n=e.state)!=null&&n.view?(O(e.state.view,!1),Cc()):of(Ac())}))}let Dc=[];function sk(e){const t=e.user_name||e.name||e.user_email||e.email||"Unknown";return{id:e.user_id||e.id,name:t,email:e.user_email||e.email||null,is_agent:!1,parent_user_id:null,parent_user_name:null}}function ok(e){return{id:e.id,name:e.name,email:null,is_agent:!0,parent_user_id:e.parent_user_id||null,parent_user_name:e.parent_user_name||null,avatar_url:e.avatar_url||null,kind:e.kind||null,registered_by_id:e.registered_by_id||null,idle:e.idle===!0}}function ro(e,t){const n=e().map(sk),i=t().map(ok);Dc=[...n,...i]}function Ot(e){return e&&Dc.find(t=>t.id===e)||null}function It(e){return e?e.is_agent?e.name||"Agent":e.name||e.email||"User":null}function za(e,t=!1){const n=u(e.name||e.email||"Unknown");if(!e.is_agent)return n;const i=e.parent_user_name?` (${u(e.parent_user_name)})`:" (agent)",s=t===!0?1:Number(t)||0;return`${s?`${"&nbsp;&nbsp;".repeat(s)}- `:""}${n}${i}`}function lo({includeIdle:e=!1,keepId:t=null}={}){const n=Dc.filter(v=>e||!v.idle||v.id===t),i=n.filter(v=>!v.is_agent),s=new Set(i.map(v=>v.id)),o=n.filter(v=>v.is_agent),a=new Set(o.map(v=>v.id)),r=(v,w)=>v.name.localeCompare(w.name),l=v=>v.registered_by_id&&a.has(v.registered_by_id),c=new Map,d=new Map;o.forEach(v=>{const[w,y]=l(v)?[c,v.registered_by_id]:[d,v.parent_user_id];w.has(y)||w.set(y,[]),w.get(y).push(v)});const p=[],f=(v,w)=>{p.push({assignee:v,indent:w}),(c.get(v.id)||[]).sort(r).forEach(k=>p.push({assignee:k,indent:2}))};return i.forEach(v=>{p.push({assignee:v,indent:!1}),(d.get(v.id)||[]).sort(r).forEach(w=>f(w,!0))}),o.filter(v=>!l(v)&&!s.has(v.parent_user_id)).sort(r).forEach(v=>f(v,!1)),p}function Di({keepId:e=null}={}){const t=document.getElementById("assignee-filter");if(!t)return;const n=e||t.value;let i=`
        <option value="">All Assignees</option>
        <option value="me">Assigned to me</option>
        <option value="unassigned">Unassigned</option>
    `;lo({keepId:n}).forEach(({assignee:s,indent:o})=>{i+=`<option value="${m(s.id)}">${za(s,o)}</option>`}),t.innerHTML=i,n&&(t.value=n)}function ak(e){const t=document.getElementById("assignee-filter");if(!t||!e)return;!Array.from(t.options).some(i=>i.value===e)&&Ot(e)&&Di({keepId:e}),t.value=e}let Mi=[];function bt(){return Mi}function rk(e){Mi=Array.isArray(e)?e:[]}function lk(e){const t=fm(e==null?void 0:e.avatar_url),n=m((e==null?void 0:e.name)||"Agent");return t?rc(t)?`
        <div class="agent-avatar agent-avatar-purple">
          <img class="avatar-img" src="${m(t)}" alt="${n}">
        </div>
      `:`<div class="agent-avatar agent-avatar-purple avatar-emoji">${u(t)}</div>`:`
    <div class="agent-avatar agent-avatar-purple">
      <span class="agent-emoji">🤖</span>
      <span class="agent-initial">${n.charAt(0).toUpperCase()}</span>
    </div>
  `}async function ck(e){var t,n;if(e||(e=(t=A())==null?void 0:t.id),!!e)try{const i=await h.getTeamAgents(e);if(((n=A())==null?void 0:n.id)!==e)return;Mi=i,ro(Lt,bt),Di()}catch(i){console.error("Failed to load team agents:",i),I("load team agents",i)}}async function co(e){var t;if(e||(e=(t=A())==null?void 0:t.id),!!e)try{Mi=await h.getTeamAgents(e),ro(Lt,bt),Di(),dk()}catch(n){I("load agents",n)}}function dk(){var o;const e=document.getElementById("agents-list");if(!e)return;const t=(o=J())==null?void 0:o.id,n=Mi.filter(a=>a.parent_user_id===t&&a.kind!=="session");if(n.length===0){e.innerHTML=W({icon:K.dashboard,heading:"No agents yet",description:"Create an agent to give CLI automation its own identity"});return}const i=re(),s=a=>{if(!a)return"Team-wide";const r=i.find(l=>l.id===a);return r?`Project ${r.key}`:"One project"};e.innerHTML=n.map(a=>{const r=m(a.id),l=Mi.filter(d=>d.registered_by_id===a.id).length,c=[s(a.agent_project_id),a.can_register?`Registrar · ${l} session${l===1?"":"s"}`:null,`Created ${Le(a.created_at)}`].filter(Boolean).join(" · ");return`
      <a class="list-row-2line agent-link-row" href="/people/${r}" data-action="view-person" data-user-id="${r}">
        <div class="agent-link-avatar" aria-hidden="true">${lk(a)}</div>
        <div class="list-row-main">
          <div class="list-row-title">${u(a.name)}${a.is_active===!1?' <span class="badge badge-neutral">Deactivated</span>':""}</div>
          <div class="list-row-sub">${u(c)}</div>
        </div>
        <span class="list-row-right list-row-sub">Open profile</span>
      </a>`}).join("")}function uk(){const e=re();document.getElementById("modal-title").textContent="Create Agent",document.getElementById("modal-content").innerHTML=`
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
  `;const t=document.getElementById("agent-project-scoped");t&&t.addEventListener("change",function(){document.getElementById("agent-project-select").style.display=this.checked?"block":"none"}),G()}function rf(e,t,n=!1){const i=u(t),s=n?`<p>Then give each Claude Code session its own identity:</p>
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
  `,G()}async function pk(e){var r,l,c,d;e.preventDefault();const t=(r=A())==null?void 0:r.id;if(!t)return _("No team selected","error"),!1;const n=document.getElementById("agent-name").value.trim(),i=((l=document.getElementById("agent-avatar"))==null?void 0:l.value.trim())||null,s=document.getElementById("agent-project-scoped").checked,o=(c=document.getElementById("agent-project"))==null?void 0:c.value,a=!!((d=document.getElementById("agent-registrar"))!=null&&d.checked);try{let p;s&&o?p=await h.createProjectAgent(o,n,i,a):p=await h.createTeamAgent(t,n,i,a),H(),rf("Agent Created",p.api_key,!!p.can_register),await co(),Va(p.id,{created:!0})}catch(p){I("create agent",p)}return!1}async function mk(e,t){if(confirm(`Generate a new API key for "${t}"? Existing keys will keep working.`))try{const n=await h.createAgentKey(e);rf("New Agent Key",n.key),Va(e,{credentials:!0})}catch(n){I("generate agent key",n)}}async function fk(e,t,n){const i=n?`Make "${t}" a registrar? Its keys will only be able to register session identities and read; it will no longer be able to write as itself.`:`Stop "${t}" being a registrar? It will write as itself again; the session identities it registered keep working until their keys expire, and cannot be renewed.`;if(confirm(i))try{await h.updateAgent(e,{can_register:n}),_(n?"Agent is now a registrar":"Agent is no longer a registrar","success"),await co(),Va(e)}catch(s){I("change registrar",s)}}function Va(e,{deleted:t=!1,created:n=!1,credentials:i=!1}={}){window.dispatchEvent(new CustomEvent("chaotic:agent-changed",{detail:{agentId:e,deleted:t,created:n,credentials:i}}))}function gk(){const e=document.getElementById("new-agent-key").textContent;navigator.clipboard.writeText(e).then(()=>{_("Agent API key copied to clipboard","success")}).catch(()=>{_("Failed to copy","error")})}async function hk(e,t){if(confirm(`Delete agent "${t}"? This will revoke all its API keys and cannot be undone.`))try{await h.deleteAgent(e),_("Agent deleted","success"),await co(),Va(e,{deleted:!0})}catch(n){I("delete agent",n)}}ae({"create-agent":e=>{pk(e)},"copy-agent-key":()=>{gk()},"dismiss-agent-modal":()=>{H(),co()},"delete-agent":(e,t)=>{e!=null&&e.type&&e.type!=="click"||hk(t.agentId,t.agentName)},"generate-agent-key":(e,t)=>{e!=null&&e.type&&e.type!=="click"||mk(t.agentId,t.agentName)},"toggle-agent-registrar":(e,t)=>{e!=null&&e.type&&e.type!=="click"||fk(t.agentId,t.agentName,t.canRegister!=="true")}});const lf=24,ot=new Map,_e=new Map,St=new Map;let rn=null;function vk(e){return Array.isArray(e)?[...e].map(String).sort():e}function cf(e){const t=Object.entries(e||{}).filter(([,n])=>n!=null&&n!==""&&!(Array.isArray(n)&&n.length===0)).map(([n,i])=>[n,vk(i)]).sort(([n],[i])=>n<i?-1:n>i?1:0);return JSON.stringify(t)}function Ka(e,t){for(_e.delete(e),_e.set(e,t);_e.size>lf;){const n=_e.keys().next().value;_e.delete(n)}df()}function df(){if(ot.size===0)return;const e=new Set;_e.forEach(t=>t.ids.forEach(n=>e.add(n))),ot.forEach((t,n)=>{e.has(n)||ot.delete(n)})}function bk(e){return(e||[]).filter(t=>t&&t.id&&!t._isOptimistic)}function uf(e){const t=_e.get(e);return t?(Ka(e,t),t.ids.map(n=>ot.get(n)).filter(Boolean)):null}function uo(e){return ot.get(e)}function yk(e){var t;return((t=_e.get(e))==null?void 0:t.meta)||{}}function pf(e,t){if(!e||!t)return!1;const n=Date.parse(e),i=Date.parse(t);return Number.isNaN(n)||Number.isNaN(i)?e>t:n>i}function Mc(e){const t=ot.get(e.id);if(!pf(t==null?void 0:t.updated_at,e.updated_at)){if(e.description==null&&(t==null?void 0:t.description)!=null&&t.updated_at===e.updated_at){ot.set(e.id,{...e,description:t.description});return}ot.set(e.id,e)}}const Rc=new Set;function wk(e){return Rc.add(e),()=>Rc.delete(e)}function mf(e,t,n){if(!Array.isArray(t))return;const i=bk(t);i.forEach(Mc);const s=_e.get(e);Ka(e,{ids:i.map(o=>o.id),meta:n??(s==null?void 0:s.meta)??{}}),Rc.forEach(o=>{try{o(e)}catch(a){console.error(a)}})}function $k(e,t){const n=_e.get(e);n&&(n.meta=t)}function Wa(e){e!=null&&e.id&&ot.has(e.id)&&Mc(e)}function kk(e){_e.delete(e),St.forEach((t,n)=>{t===e&&St.delete(n)}),rn===e&&(rn=null),df()}function _k(e){ot.delete(e),_e.forEach(t=>{t.ids.includes(e)&&(t.ids=t.ids.filter(n=>n!==e))})}function Ya(e){rn=e}function Ek(){return rn}function ff(e,t){for(St.delete(e),St.set(e,t);St.size>lf;)St.delete(St.keys().next().value)}function xk(e){const t=St.get(e);return t&&_e.has(t)?t:null}function Ik({maxQueries:e=3}={}){const t=[..._e.entries()].slice(-e),n=new Set(t.map(([s])=>s)),i=new Set;return t.forEach(([,s])=>s.ids.forEach(o=>i.add(o))),{queries:t.map(([s,o])=>[s,{ids:[...o.ids],meta:o.meta||{}}]),entities:[...i].map(s=>ot.get(s)).filter(Boolean),views:[...St.entries()].filter(([,s])=>n.has(s))}}function Sk(e){if(!e||!Array.isArray(e.queries))return;const t=new Map((e.entities||[]).filter(n=>n==null?void 0:n.id).map(n=>[n.id,n]));e.queries.forEach(([n,i])=>{_e.has(n)||!Array.isArray(i==null?void 0:i.ids)||(i.ids.forEach(s=>{t.has(s)&&Mc(t.get(s))}),Ka(n,{ids:i.ids.filter(s=>ot.has(s)),meta:i.meta||{}}))}),(e.views||[]).forEach(([n,i])=>{!St.has(n)&&_e.has(i)&&ff(n,i)})}function gf(e){const t=(e.labels||[]).map(i=>`${i.id}:${i.name}:${i.color}`).join(","),n=[e.status,e.priority,e.estimate,e.assignee_id,e.issue_type,e.title].map(i=>i??"").join("|");return`${e.id}|${e.updated_at}|${e.sprint_id??""}|${t}|${e.description==null?0:1}|${n}`}function hf(e,t){if(!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length)return!1;for(let n=0;n<e.length;n++)if(gf(e[n])!==gf(t[n]))return!1;return!0}const vf=["status","priority"],bf=["assignee_id","sprint_id","issue_type"],Tk={assignee_id:"unassigned",sprint_id:"no_sprint"},Lk=["scope","project_id","sort_by","order","limit"],Xn=e=>(e||[]).map(t=>String(t).toLowerCase());function Ak(e,t){if(e.search||t.search||t.sort_by==="random"||Lk.some(n=>(e[n]??null)!==(t[n]??null))||t.label!==void 0&&t.label_match!=="any")return!1;for(const n of vf)if(e[n]!==void 0&&(t[n]===void 0||!t[n].every(i=>e[n].includes(i))))return!1;for(const n of bf)if(e[n]!==void 0&&e[n]!==t[n])return!1;if(e.label!==void 0){if(t.label===void 0||e.label_match!==t.label_match)return!1;const n=Xn(e.label);if(!Xn(t.label).every(i=>n.includes(i)))return!1}if(e.exclude_label!==void 0){const n=Xn(t.exclude_label);if(!Xn(e.exclude_label).every(i=>n.includes(i)))return!1}return!0}function yf(e){const t=e.label===void 0?null:Xn(e.label),n=e.exclude_label===void 0?null:Xn(e.exclude_label);return i=>{for(const s of vf)if(e[s]!==void 0&&!e[s].includes(i[s]))return!1;for(const s of bf){if(e[s]===void 0)continue;const o=e[s]===Tk[s]?null:e[s];if((i[s]??null)!==o)return!1}if(t||n){const s=Xn((i.labels||[]).map(o=>o.name));if(t&&!t.some(o=>s.includes(o))||n&&n.some(o=>s.includes(o)))return!1}return!0}}function Ck(e){if(e!=null&&e.search)return null;const t=Object.fromEntries(JSON.parse(cf(e)));let n=null,i=null;if(_e.forEach((r,l)=>{if(n&&r.ids.length>=n.ids.length)return;let c;try{c=Object.fromEntries(JSON.parse(l))}catch{return}Ak(c,t)&&(n=r,i=l)}),!n)return null;Ka(i,n);const s=yf(t),o=n.ids.map(r=>ot.get(r)).filter(r=>r&&s(r)),a=t.limit;return{rows:o,complete:!(typeof a=="number"&&n.ids.length>=a)}}function Bk(){ot.clear(),_e.clear(),St.clear(),rn=null}gt((e,t,n)=>{if(e==="currentTeam"){((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&Bk();return}if(e!=="issues"||rn===null||!_e.has(rn)||C()!=="issues")return;const i=_e.get(rn);mf(rn,te(),i.meta)});let ln=0,Ri=!1,po=null,Qa=null,mo=0;const Jn=new Map;function Za(){const e=document.getElementById("ws-status-badge");e&&(e.classList.toggle("hidden",ln===0&&!Ri),e.textContent=Ri?"Stopped":"Offline",e.title=Ri?"Live updates stopped — reload to try again":"Live updates disconnected — reconnecting")}function Be(e,t){return Jn.has(e)||Jn.set(e,new Set),Jn.get(e).add(t),()=>{var n;return(n=Jn.get(e))==null?void 0:n.delete(t)}}function Dk(e){const t=Math.min(1e3*Math.pow(2,e),3e4),n=t*.25*(Math.random()*2-1);return Math.max(500,Math.round(t+n))}const Mk=1e3;function Xa(){Qa&&(clearTimeout(Qa),Qa=null)}const Rk="chaotic",jc=4001,jk=4003,Pk="chaotic.bearer.";function qk(e){return[Rk,Pk+e]}function wf(e,{isReconnect:t=!1}={}){po&&(clearTimeout(po),po=null),Xa();const n=p$();n&&(n.onopen=null,n.onmessage=null,n.onclose=null,n.onerror=null,n.close(),gc(null)),!t&&(ln>0||Ri)&&(ln=0,Ri=!1,Za());const i=h.getToken();if(!i)return;const s=++mo,a=`${window.location.protocol==="https:"?"wss:":"ws:"}//${window.location.host}/ws?team_id=${encodeURIComponent(e)}`;try{const r=new WebSocket(a,qk(i));gc(r);let l=!1;const c=()=>{if(l||s!==mo)return;l=!0,Xa();const d=ln>0;d&&_("Live updates reconnected","success"),ln=0,Za(),d&&Pc({type:"reconnected",entity:"connection",data:{}})};r.onopen=()=>{s===mo&&(console.log("WebSocket connected"),Xa(),Qa=setTimeout(c,Mk))},r.onmessage=d=>{if(s!==mo)return;c();let p;try{p=JSON.parse(d.data)}catch(f){console.error("WebSocket: malformed message",f);return}Pc(p)},r.onclose=d=>{if(s!==mo)return;console.log("WebSocket disconnected"),Xa();const p=d==null?void 0:d.code;if(p===jc||p===jk){gc(null),ln=0;const g=p===jc&&ec()===i;Ri=!g,Za();let v="forbidden";p===jc&&(v=g?"unauthorized":"superseded"),Pc({type:v,entity:"connection",data:{code:p,teamId:e}});return}ln++,ln===1&&_("Live updates disconnected. Reconnecting...","warning"),Za();const f=Dk(ln-1);po=setTimeout(()=>{po=null,A()&&A().id===e&&wf(e,{isReconnect:!0})},f)},r.onerror=d=>{console.error("WebSocket error:",d)}}catch(r){console.error("Failed to connect WebSocket:",r)}}function Pc(e){const{type:t,entity:n,data:i}=e;if(!t||!n){console.warn("WebSocket: ignoring message with missing type/entity",e);return}const s={type:t,entity:n},o=Jn.get(`${n}:${t}`);if(o)for(const l of o)try{l(i,s)}catch(c){console.error(`WebSocket handler error (${n}:${t}):`,c)}const a=Jn.get(n);if(a)for(const l of a)try{l(i,s)}catch(c){console.error(`WebSocket handler error (${n}):`,c)}const r=Jn.get("*");if(r)for(const l of r)try{l(i,s)}catch(c){console.error("WebSocket handler error (*):",c)}}gt(e=>{e==="currentProject"&&C()==="rituals"&&queueMicrotask(()=>$f())});async function $f(){const e=Q();if(e){Kn("projects"),await Fa(e,{tab:"sprint-rituals",replace:!0,onlyIfView:"projects"});return}const t=document.getElementById("rituals-content");t&&(t.innerHTML=W({icon:K.projects,heading:"Select a project",description:"Rituals live in each project's settings. Pick a project in the sidebar switcher, or press P."}))}async function Nk(e,t){try{await h.approveAttestation(e,t),_("Ritual approved!","success"),await wo(),ld()}catch(n){I("approve ritual",n)}}function qc(e){return e==="document"?`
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
        `:""}function Nc(e){var t,n;if(e==="document"){const i=(((t=document.getElementById("ritual-artifact-document"))==null?void 0:t.value)||"").trim();if(!i){_("This ritual requires the document you wrote for it.","error");return}return{document_id:i}}if(e==="url"){const i=(((n=document.getElementById("ritual-artifact-url"))==null?void 0:n.value)||"").trim();if(!i){_("This ritual requires a link to the artifact.","error");return}return{url:i}}return null}async function kf(e,t,n,i="",s=null,o=!1,a=null){document.getElementById("modal-title").textContent=`Sign off: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="complete-gate-ritual-form">
            <div class="form-group">
                <label for="gate-note">Note${o?" (required)":""}</label>
                <textarea id="gate-note" placeholder="Describe what was done..." ${o?"required":""}></textarea>
            </div>
            ${qc(i)}
            <button type="submit" class="btn btn-primary">Sign off</button>
        </form>
    `,document.getElementById("complete-gate-ritual-form").addEventListener("submit",r=>{Ok(r,e,t,i,s,n,o,a)}),G()}async function Ok(e,t,n,i="",s=null,o="",a=!1,r=null){var p,f;e.preventDefault();const l=document.getElementById("gate-note").value.trim();if(a&&!l)return _("This sign-off needs a note.","error"),document.getElementById("gate-note").focus(),!1;const c=Nc(i);if(c===void 0)return!1;const d=(f=(p=e.target)==null?void 0:p.querySelector)==null?void 0:f.call(p,'button[type="submit"]');if(d!=null&&d.disabled)return!1;d&&(d.disabled=!0);try{await h.completeGateRitual(t,n,l||null,c)}catch(g){return d&&(d.disabled=!1),I("complete gate ritual",g),r&&r(),!1}try{if(_(o?`Signed off on ${o}.`:"Signed off.","success"),await wo(),s)return H(),await s(),!1;const g=F_();g&&!g.in_limbo?(H(),_("Limbo cleared! Next sprint is now active.","success")):ld()}catch(g){console.error("Failed to refresh after a sign-off:",g)}return!1}function Hk(e,t,n,i,s="",o=!0){document.getElementById("modal-title").textContent=`Attest: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="attest-ticket-ritual-form">
            ${i?`<p class="ritual-prompt-hint">${u(i)}</p>`:""}
            <div class="form-group">
                <label for="attest-ritual-note">Note (${o?"required":"optional"})</label>
                <textarea id="attest-ritual-note" placeholder="Describe what was done..." ${o?"required":""}></textarea>
            </div>
            ${qc(s)}
            <button type="submit" class="btn btn-primary">Attest</button>
        </form>
    `,document.getElementById("attest-ticket-ritual-form").addEventListener("submit",a=>{Fk(a,e,t,s,o)}),G()}async function Fk(e,t,n,i="",s=!0){e.preventDefault();const o=document.getElementById("attest-ritual-note").value.trim();if(s&&!o)return _("A note is required for this attestation.","error"),!1;const a=Nc(i);if(a===void 0)return!1;try{await h.attestTicketRitual(t,n,o||null,a),_("Ritual attested!","success"),H(),await Po(n)}catch(r){I("attest ticket ritual",r)}return!1}async function Uk(e,t){try{await h.attestTicketRitual(e,t),_("Ritual attested!","success"),await Po(t)}catch(n){I("attest ticket ritual",n)}}async function Gk(e,t){try{await h.approveTicketRitual(e,t),_("Ritual approved!","success"),await Po(t)}catch(n){I("approve ticket ritual",n)}}function _f(e,t,n,i=null){document.getElementById("modal-title").textContent=`Reject: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="reject-ticket-ritual-form">
            <p class="ritual-prompt-hint">The gate stays pending and the ticket does not move. The attester is told why and can try again.</p>
            <div class="form-group">
                <label for="reject-ritual-note">Reason (required)</label>
                <textarea id="reject-ritual-note" placeholder="What has to change before this can pass?" required></textarea>
            </div>
            <button type="submit" class="btn btn-danger">Reject</button>
        </form>
    `,document.getElementById("reject-ticket-ritual-form").addEventListener("submit",s=>{zk(s,e,t,n,i)}),G()}async function zk(e,t,n,i,s=null){e.preventDefault();const o=document.getElementById("reject-ritual-note").value.trim();if(!o)return _("A rejection needs a reason.","error"),!1;try{await h.rejectTicketRitual(t,n,o),_(`"${i}" rejected. The attester has been told why.`,"success"),H(),s&&await s()}catch(a){I("reject ritual",a)}return!1}function Ef(e,t,n,i="",s=null,o=!1,a=null){document.getElementById("modal-title").textContent=`Sign off: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="complete-ticket-ritual-form">
            <div class="form-group">
                <label for="ticket-ritual-note">Note${o?" (required)":""}</label>
                <textarea id="ticket-ritual-note" placeholder="Describe what was done..." ${o?"required":""}></textarea>
            </div>
            ${qc(i)}
            <button type="submit" class="btn btn-primary">Sign off</button>
        </form>
    `,document.getElementById("complete-ticket-ritual-form").addEventListener("submit",r=>{Vk(r,e,t,i,s,o,a)}),G()}async function Vk(e,t,n,i="",s=null,o=!1,a=null){var d,p;e.preventDefault();const r=document.getElementById("ticket-ritual-note").value.trim();if(o&&!r)return _("This sign-off needs a note.","error"),document.getElementById("ticket-ritual-note").focus(),!1;const l=Nc(i);if(l===void 0)return!1;const c=(p=(d=e.target)==null?void 0:d.querySelector)==null?void 0:p.call(d,'button[type="submit"]');if(c!=null&&c.disabled)return!1;c&&(c.disabled=!0);try{await h.completeTicketGateRitual(t,n,r||null,l)}catch(f){return c&&(c.disabled=!1),I("complete ticket ritual",f),a&&a(),!1}_("Signed off.","success"),H();try{s?await s():await Po(n)}catch(f){console.error("Failed to refresh after a sign-off:",f)}return!1}ae({"approve-ticket-ritual":(e,t)=>{Gk(t.ritualId,t.issueId)},"reject-ticket-ritual":(e,t)=>{_f(t.ritualId,t.issueId,t.ritualName,()=>Po(t.issueId))},"complete-ticket-ritual":(e,t)=>{Ef(t.ritualId,t.issueId,t.ritualName,t.ritualArtifact||"",null,t.ritualNoteRequired==="1")},"attest-ticket-ritual-modal":(e,t)=>{Hk(t.ritualId,t.issueId,t.ritualName,t.ritualPrompt,t.ritualArtifact||"",t.ritualNoteRequired!=="")},"attest-ticket-ritual":(e,t)=>{Uk(t.ritualId,t.issueId)}});const Oc=/\[\[([^[\]\n]{0,80})$/;function Kk(e){return String(e||"").replace(/\s+/g," ").trim().replace(/[\\[\]`*_~<>&!|]/g,"\\$&")}function xf(e){return`/document/${encodeURIComponent(e)}`}function Wk(e){return`[${Kk(e.title)||"Untitled"}](${xf(e.id)})`}function Yk(e,t=(n=>(n=globalThis.location)==null?void 0:n.origin)()){if(!e||typeof e!="string")return null;let i;try{i=new URL(e,t||"http://localhost")}catch{return null}if(t&&i.origin!==t||!/^(\/|https?:\/\/)/i.test(e)||e.startsWith("//"))return null;const s=i.pathname.match(/^\/document\/([^/]+)\/?$/);if(!s)return null;let o;try{o=decodeURIComponent(s[1])}catch{return null}return Qk.test(o)?o:null}const Qk=/^[A-Za-z0-9_-]{1,64}$/;function Zk(e){for(const t of e.querySelectorAll("a")){const n=Yk(t.getAttribute("href"));if(!n){t.classList.remove("doc-link"),t.classList.length||t.removeAttribute("class");continue}t.classList.add("doc-link"),t.dataset.action="open-linked-document",t.dataset.documentId=n}}const If=6;async function Sf(e){const t=A();if(!t)return[];const n=(e||"").trim();try{const i=await h.getDocuments(t.id,null,n||null,null,If);return(Array.isArray(i)?i:[]).slice(0,If).map(s=>({id:s.id,title:String(s.title||"").replace(/\s+/g," ").trim()||"Untitled",icon:s.icon||null}))}catch{return[]}}function Tf(e){const t=ht(e),n=document.createElement("template");return n.innerHTML=t,Jk(n.content,e_),Zk(n.content),n.innerHTML}function Xk(e){return`/issue/${encodeURIComponent(e)}`}function Jk(e,t){const n=document.createTreeWalker(e,NodeFilter.SHOW_TEXT,{acceptNode:function(o){let a=o.parentElement;for(;a&&a!==e;){if(a.tagName==="CODE"||a.tagName==="PRE"||a.tagName==="A")return NodeFilter.FILTER_REJECT;a=a.parentElement}return NodeFilter.FILTER_ACCEPT}},!1),i=[];let s;for(;s=n.nextNode();)i.push(s);i.forEach(o=>{t(o)})}function e_(e){const t=e.textContent;if(!t)return;const n=/\b([A-Z]{2,10}-\d+)\b/g,i=/(^|\s)@([a-zA-Z0-9._-]+)/g,s=n.test(t),o=i.test(t);if(!s&&!o)return;const a=document.createDocumentFragment();let r=0,l=!1;const c=/\b([A-Z]{2,10}-\d+)\b|(^|\s)@([a-zA-Z0-9._-]+)/g;let d;for(;(d=c.exec(t))!==null;)if(l=!0,d.index>r&&a.appendChild(document.createTextNode(t.slice(r,d.index))),d[1]){const p=d[1],f=document.createElement("a");f.href=Xk(p),f.className="issue-link",f.textContent=p,a.appendChild(f),r=d.index+d[0].length}else if(d[3]){d[2]&&a.appendChild(document.createTextNode(d[2]));const p=document.createElement("span");p.className="mention",p.textContent="@"+d[3],a.appendChild(p),r=d.index+d[0].length}l&&(r<t.length&&a.appendChild(document.createTextNode(t.slice(r))),e.parentNode.replaceChild(a,e))}function ji(e){return e?Tf(e):""}function ei(e){return e?Tf(e):""}const Ja=new Map;function Hc(){var e;return`${((e=A())==null?void 0:e.id)??""}|${Q()??""}`}function Pi(e,t,n){Ja.set(e,{key:t,value:n})}function er(e,t){const n=Ja.get(e);return n&&n.key===t?n.value:void 0}function fo(e,...t){for(const n of t)n!==e&&Ja.delete(n)}function Fc(){Ja.clear()}function tr(e,t){if(e===t)return!0;try{return JSON.stringify(e)===JSON.stringify(t)}catch{return!1}}gt((e,t,n)=>{e==="currentTeam"&&((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&Fc(),e==="currentUser"&&((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&Fc()});function t_(e){if(e.mention_handle)return e.mention_handle;const t=e.user_name||e.name,n=e.user_email||e.email;return t?t.split(" ")[0].toLowerCase():n?n.split("@")[0].toLowerCase():"user"}function n_(e=[],t=[],{projectId:n}={}){const i=new Set,s=[];for(const o of e){const a=o.user_id||o.id;i.has(a)||(i.add(a),s.push({id:a,name:o.user_name||o.name||o.user_email||o.email||"User",email:o.user_email||o.email||"",handle:t_(o),isAgent:!1}))}for(const o of t)!o.mention_handle||o.is_active===!1||o.idle||i.has(o.id)||n!==void 0&&o.agent_project_id&&o.agent_project_id!==n||(i.add(o.id),s.push({id:o.id,name:o.name||"Agent",email:"",handle:o.mention_handle,isAgent:!0}));return s}function Lf(e,t={},n=6){const i=(e||"").toLowerCase();return n_(Lt(),bt(),t).filter(s=>!i||s.handle.includes(i)||s.name.toLowerCase().includes(i)||s.email.toLowerCase().includes(i)).slice(0,n)}function i_(e,t){return!(e.slice(0,t)+"\0"+e.slice(t)).replace(/(`{3,})[\s\S]*?(?:\1|$)/g,"").replace(/(`{1,2})[\s\S]*?\1/g,"").includes("\0")}function nr(e="new-comment",t="mention-suggestions",n={}){const i=document.getElementById(e),s=document.getElementById(t);if(!i||!s||(i.mentionContext=n,i.dataset.mentionsBound==="true"))return;i.dataset.mentionsBound="true";let o=-1,a=null,r=0,l=null,c=null;const d=()=>{s.classList.add("hidden"),s.innerHTML="",o=-1,a=null,c=null,r++,clearTimeout(l)},p=k=>{var E,L;const $=s.querySelectorAll(".mention-suggestion");$.length!==0&&(o=(k%$.length+$.length)%$.length,$.forEach((q,F)=>q.classList.toggle("highlighted",F===o)),(L=(E=$[o]).scrollIntoView)==null||L.call(E,{block:"nearest"}))},f=k=>{const $=i.selectionStart||0,E=i.value.slice(0,$).replace(/@([a-zA-Z0-9._-]*)$/,`@${k} `),L=i.value.slice($);i.value=E+L,i.focus(),d()},g=k=>{const $=i.selectionStart||0,E=i.value.slice(0,$),L=E.match(Oc);if(!L){d();return}const q=E.slice(0,L.index)+Wk(k);i.value=q+i.value.slice($),i.focus(),i.setSelectionRange(q.length,q.length),d(),i.dispatchEvent(new Event("input",{bubbles:!0}))},v=(k,$)=>{if(!k.length){d();return}c=$,s.innerHTML=k.map(E=>`
            <button type="button" class="mention-suggestion doc-ref-suggestion">
                <span class="mention-name">${E.icon?`${u(E.icon)} `:""}${u(E.title)}</span>
                <span class="mention-handle">document</span>
            </button>
        `).join(""),s.classList.remove("hidden"),a=E=>g(k[E]),s.querySelectorAll(".mention-suggestion").forEach((E,L)=>{E.addEventListener("click",()=>g(k[L])),E.addEventListener("mouseenter",()=>p(L))}),p(0)},w=k=>{const $=++r;clearTimeout(l),l=setTimeout(async()=>{const E=await Sf(k);if($!==r)return;const L=i.selectionStart||0,q=i.value.slice(0,L).match(Oc);!q||q[1]!==k||i.hidden||document.activeElement===i&&v(E,k)},150)},y=()=>{if(r++,clearTimeout(l),i.hidden){d();return}const k=i.selectionStart||0;if(i_(i.value,k)){d();return}const $=i.value.slice(0,k),E=$.match(Oc);if(E){c!==E[1]&&d(),c===null&&w(E[1]);return}const L=$.match(/(^|\s)@([a-zA-Z0-9._-]*)$/);if(!L){d();return}const q=L[2].toLowerCase(),F=Lf(q,i.mentionContext||{});if(!F.length){d();return}s.innerHTML=F.map(j=>`
            <button type="button" class="mention-suggestion" data-handle="${m(j.handle)}">
                <span class="mention-name">${u(j.name)}${j.isAgent?' <span class="mention-kind">agent</span>':""}</span>
                <span class="mention-handle">@${u(j.handle)}</span>
            </button>
        `).join(""),s.classList.remove("hidden"),a=j=>f(F[j].handle),s.querySelectorAll(".mention-suggestion").forEach((j,ie)=>{j.addEventListener("click",()=>f(j.dataset.handle)),j.addEventListener("mouseenter",()=>p(ie))}),p(0)};i.addEventListener("input",y),i.addEventListener("click",y),i.addEventListener("keydown",k=>{const $=!s.classList.contains("hidden");if(k.key==="Escape"&&$){k.preventDefault(),k.stopPropagation(),d();return}$&&(k.key==="ArrowDown"?(k.preventDefault(),p(o+1)):k.key==="ArrowUp"?(k.preventDefault(),p(o-1)):(k.key==="Enter"||k.key==="Tab")&&s.querySelectorAll(".mention-suggestion")[o]&&a&&(k.preventDefault(),a(o)))}),i.addEventListener("blur",()=>{setTimeout(d,150)})}let De=null,Af=!1,ti=!1,Cf="new-comment";function s_(){return De||(De=document.createElement("div"),De.className="quote-tooltip",De.setAttribute("role","button"),De.setAttribute("tabindex","0"),De.setAttribute("aria-label","Quote selection in comment"),De.textContent="Quote",De.addEventListener("keydown",e=>{(e.key==="Enter"||e.key===" ")&&(e.preventDefault(),e.stopPropagation(),ir())}),De.addEventListener("mousedown",e=>{e.preventDefault(),e.stopPropagation()}),De.addEventListener("click",e=>{e.preventDefault(),e.stopPropagation(),ir()}),document.body.appendChild(De),De)}function Bf(e,t){const n=s_();n.style.display="flex",ti=!0,n.style.left=`${e}px`,n.style.top=`${t-8}px`,n.style.transform="translate(-50%, -100%)",requestAnimationFrame(()=>{if(!ti)return;const i=n.getBoundingClientRect();i.left<4&&(n.style.left=`${4+i.width/2}px`),i.right>window.innerWidth-4&&(n.style.left=`${window.innerWidth-4-i.width/2}px`),i.top<4&&(n.style.top=`${t+8}px`,n.style.transform="translate(-50%, 0)")})}function go(){De&&(De.style.display="none"),ti=!1}function o_(){return ti}function Df(e){if(!e)return null;const t=e.nodeType===Node.TEXT_NODE?e.parentElement:e;return t&&(t.closest(".description-content")||t.closest(".comment-content")||t.closest(".document-content"))||null}function Uc(){const e=window.getSelection();if(!e||e.isCollapsed||!e.rangeCount)return null;const t=e.getRangeAt(0),n=Df(t.startContainer),i=Df(t.endContainer);return!n||!i||n!==i?null:e.toString().trim()||null}function a_(e){return e.split(`
`).map(t=>`> ${t}`).join(`
`)}function ir(e=Cf){const t=Uc();if(!t)return!1;const n=document.getElementById(e);if(!n)return!1;const i=a_(t),s=n.value,o=s&&!s.endsWith(`

`)?s.endsWith(`
`)?`
`:`

`:"";return n.value=s+o+i+`

`,n.dispatchEvent(new Event("input",{bubbles:!0})),window.getSelection().removeAllRanges(),go(),n.focus(),n.setSelectionRange(n.value.length,n.value.length),n.scrollIntoView&&n.scrollIntoView({behavior:"smooth",block:"nearest"}),!0}function r_(){var i;if(!Uc())return!1;const t=window.getSelection().getRangeAt(0),n=((i=t.getBoundingClientRect)==null?void 0:i.call(t))??{left:0,width:0,top:0};return Bf(n.left+n.width/2,n.top),!0}function l_(e){const t=e.clientX,n=e.clientY;setTimeout(()=>{if(!Uc()){go();return}Bf(t,n)},10)}function Mf({containerId:e="issue-detail-content",textareaId:t="new-comment",signal:n}={}){const i=document.getElementById(e);i&&(Cf=t,i.addEventListener("mouseup",l_,n?{signal:n}:void 0),Af||(Af=!0,document.addEventListener("mousedown",s=>{ti&&De&&!De.contains(s.target)&&go()}),document.addEventListener("selectionchange",()=>{ti&&setTimeout(()=>{const s=window.getSelection();(!s||s.isCollapsed)&&go()},50)}),document.addEventListener("keydown",s=>{s.key==="Escape"&&ti&&(s.stopImmediatePropagation(),go())}),document.addEventListener("keyup",s=>{s.key!=="Escape"&&r_()})))}function Rf(e){return e?e.replace(/^#{1,6}\s+/gm,"").replace(/\*\*([^*]+)\*\*/g,"$1").replace(/\*([^*]+)\*/g,"$1").replace(/__([^_]+)__/g,"$1").replace(/_([^_]+)_/g,"$1").replace(/`([^`]+)`/g,"$1").replace(/\[([^\]]+)\]\([^)]+\)/g,"$1").replace(/^[-*+]\s+/gm,"").replace(/^\d+\.\s+/gm,"").replace(/^>\s+/gm,"").replace(/\n+/g," ").trim():""}let En=[],ho=[],sr=null,ve=new Set,qi="list",ni=!1,Gc=null,or=null,zc=null,Vc=null,vo=null,Kc=0,jf=0;function ar(e){if(vo!==e)return!1;const t=document.getElementById("document-detail-view");return!!t&&!t.classList.contains("hidden")}const Wc=Cw();(Wc==="list"||Wc==="grid")&&(qi=Wc);function Pf(e){if(e!=="list"&&e!=="grid")return;qi=e,e==="grid"&&ni&&Yc(),Bw(e);const t=document.getElementById("doc-view-list"),n=document.getElementById("doc-view-grid");t&&n&&(t.classList.toggle("active",e==="list"),n.classList.toggle("active",e==="grid"));const i=document.getElementById("doc-select-btn");i&&i.classList.toggle("hidden",e==="grid"),cn()}function qf(){if(qi!=="list")return;ni=!0,ve.clear();const e=document.getElementById("doc-select-btn");e&&(e.textContent="Cancel",e.dataset.action="exit-selection-mode"),cn(),Oi()}function Yc(){ni=!1,ve.clear();const e=document.getElementById("doc-select-btn");e&&(e.textContent="Select",e.dataset.action="enter-selection-mode"),cn(),Oi()}function c_(){Gc&&clearTimeout(Gc),Gc=setTimeout(()=>{cn()},300)}function Nf(){const e=document.getElementById("doc-search");e&&(e.value=""),cn()}async function d_(){Nf()}function u_(){var i;const e=document.getElementById("doc-filter-chips");if(!e)return;const t=((i=document.getElementById("doc-search"))==null?void 0:i.value)||"",n=[];if(t&&n.push(`<span class="filter-chip">Search: "${u(t)}" <button class="chip-clear" data-action="clear-doc-search">×</button></span>`),n.length>0){let s=n.join(" ");n.length>1&&(s+=' <button class="btn btn-secondary btn-tiny" data-action="clear-all-doc-filters">Clear all</button>'),e.innerHTML=s,e.classList.remove("hidden")}else e.innerHTML="",e.classList.add("hidden")}function p_(){return En}function cn(){var n,i,s;const e=((i=(n=document.getElementById("doc-search"))==null?void 0:n.value)==null?void 0:i.toLowerCase())||"",t=((s=document.getElementById("doc-sort"))==null?void 0:s.value)||"updated_desc";u_(),ho=En.filter(o=>{var a,r;if(e){const l=(a=o.title)==null?void 0:a.toLowerCase().includes(e),c=(r=o.content)==null?void 0:r.toLowerCase().includes(e);if(!l&&!c)return!1}return!0}),ho.sort((o,a)=>{switch(t){case"title_asc":return(o.title||"").localeCompare(a.title||"");case"title_desc":return(a.title||"").localeCompare(o.title||"");case"updated_asc":return new Date(o.updated_at)-new Date(a.updated_at);case"updated_desc":default:return new Date(a.updated_at)-new Date(o.updated_at)}}),b_("",qi)}let Ni=0;async function m_(){var i;const e=sr||((i=A())==null?void 0:i.id);if(!e)return;const t=++Ni,n=Q()||null;try{const s=await h.getDocuments(e,n);if(t!==Ni)return;Pi("documents",`${e}|${n??""}`,s),En=s,cn()}catch(s){if(t!==Ni)return;const o=document.getElementById("documents-list");o&&(o.innerHTML=W({icon:K.documents,heading:"Failed to load documents",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-documents"},variant:"error"})),I("load documents",s)}}gt(e=>{e==="currentProject"&&C()==="documents"&&m_()});async function ii(e,t=null,{fromMemory:n=!1}={}){var r;if(e||(e=(r=A())==null?void 0:r.id),!e)return;sr=e,xm(-1);const i=++Ni;t===null&&(t=Q()||null);const s=`${e}|${t??""}`,o=n?er("documents",s):void 0,a=document.getElementById("documents-list");o?(En=o,cn()):a&&(a.innerHTML=Array(4).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="width: 24px"><div class="skeleton" style="width: 24px; height: 24px; border-radius: 4px;"></div></div>
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div class="skeleton skeleton-meta" style="margin-top: 6px;"></div>
            </div>
        </div>
    `).join(""));try{const l=await h.getDocuments(e,t);if(i!==Ni)return;Pi("documents",s,l);const c=o&&tr(En,l);En=l;const d=document.getElementById("doc-view-list"),p=document.getElementById("doc-view-grid");d&&p&&(d.classList.toggle("active",qi==="list"),p.classList.toggle("active",qi==="grid")),c||cn()}catch(l){if(i!==Ni)return;const c=document.getElementById("documents-list");c&&(c.innerHTML=W({icon:K.documents,heading:"Failed to load documents",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-documents"},variant:"error"})),I("load documents",l)}}function Of(){var t,n;if(C()!=="documents"||!((t=document.getElementById("document-detail-view"))!=null&&t.classList.contains("hidden")))return;const e=sr||((n=A())==null?void 0:n.id);e&&ii(e).catch(i=>console.error("Failed to refresh documents list:",i))}function f_(){return vo&&ar(vo)?vo:null}function Qc(e){ar(e)&&Ee(e,!1,{refresh:!0})}function Hf(e,t){ar(e)&&(_(t?`Document "${t}" was deleted`:"This document was deleted, or you can no longer see it","warning"),O("documents"))}function g_(e){return!e||e.length===0?"":e.slice(0,2).map(t=>`<span class="issue-label" style="background: ${oe(t.color)}20; color: ${oe(t.color)}">${u(t.name)}</span>`).join(" ")+(e.length>2?` <span class="text-muted">+${e.length-2}</span>`:"")}function h_(e){const t=e.labels&&e.labels.length>0?`<div class="grid-item-labels">${g_(e.labels)}</div>`:"";return`
    <div class="grid-item" data-doc-id="${m(e.id)}" data-action="view-document" data-document-id="${m(e.id)}">
      <div class="grid-item-header">
        <div class="grid-item-icon" style="background: var(--bg-tertiary)">
          ${u(e.icon)||"📄"}
        </div>
        <div class="grid-item-title">${u(e.title)}</div>
      </div>
      ${t}
      <div class="grid-item-description">${e.content?u(Rf(e.content).substring(0,100))+"...":"No content"}</div>
      <div class="grid-item-footer">
        <span>${e.project_id?"":'<span class="badge badge-secondary" title="Team-wide document">Global</span> '}${e.sprint_id?'<span class="badge badge-info" title="Sprint document">Sprint</span> ':""}${e.author_name?`By ${u(e.author_name)} · `:""}Updated ${new Date(e.updated_at).toLocaleDateString()}</span>
      </div>
    </div>
  `}function v_(e){const t=e.labels&&e.labels.length>0?e.labels.slice(0,2).map(r=>`<span class="issue-label" style="background: ${oe(r.color)}20; color: ${oe(r.color)}">${u(r.name)}</span>`).join(" ")+(e.labels.length>2?` <span class="text-muted">+${e.labels.length-2}</span>`:""):"",n=[];e.project_id||n.push('<span class="badge badge-secondary badge-small">Global</span>'),e.sprint_id&&n.push('<span class="badge badge-info badge-small">Sprint</span>');const i=e.content?Rf(e.content).substring(0,80):"No content",s=ni?`<div class="document-list-checkbox" data-action="toggle-doc-selection" data-doc-id="${m(e.id)}">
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
  `}function b_(e="",t="list"){var c;const n=document.getElementById("documents-list");if(!n)return;ve.clear(),Oi();const i=ho;if(i.length===0){const d=(c=document.getElementById("doc-search"))==null?void 0:c.value,p=Q(),f=d||p;n.innerHTML=W({icon:f?K.search:K.documents,heading:f?"No documents match your filters":"No documents yet",description:f?"Try different search terms or filters":"Create your first document to get started",...!f&&{cta:{label:"Create document",action:"showCreateDocumentModal"}}});return}const s=t==="grid"?h_:v_,o=t==="grid"?"documents-grid":"documents-list-view";if(!e){n.innerHTML=`<div class="${o}">${i.map(s).join("")}</div>`;return}const a={},r=re();i.forEach(d=>{let p,f;if(e==="project")if(p=d.project_id||"__global__",p==="__global__")f="Global (Team-wide)";else{const g=r.find(v=>v.id===d.project_id);f=g?g.name:"Unknown Project"}else e==="sprint"&&(p=d.sprint_id||"__no_sprint__",f=d.sprint_id?"Sprint":"No Sprint");a[p]||(a[p]={label:f,docs:[]}),a[p].docs.push(d)});let l="";for(const[d,p]of Object.entries(a)){const f=t==="grid"?"doc-group-content grid":"doc-group-content";l+=`
      <div class="doc-group">
        <div class="doc-group-header">
          <span class="doc-group-title">${u(p.label)}</span>
          <span class="doc-group-count">${p.docs.length}</span>
        </div>
        <div class="${f}">
          ${p.docs.map(s).join("")}
        </div>
      </div>
    `}n.innerHTML=l}function y_(e){ve.has(e)?ve.delete(e):ve.add(e);const t=document.getElementById(`doc-check-${e}`);t&&(t.checked=ve.has(e));const n=document.querySelector(`.grid-item[data-doc-id="${e}"]`);n&&n.classList.toggle("selected",ve.has(e)),Oi()}function w_(){ho.forEach(e=>ve.add(e.id)),ho.forEach(e=>{const t=document.getElementById(`doc-check-${e.id}`);t&&(t.checked=!0);const n=document.querySelector(`.grid-item[data-doc-id="${e.id}"]`);n&&n.classList.add("selected")}),Oi()}function Ff(){ve.forEach(e=>{const t=document.getElementById(`doc-check-${e}`);t&&(t.checked=!1);const n=document.querySelector(`.grid-item[data-doc-id="${e}"]`);n&&n.classList.remove("selected")}),ve.clear(),Oi()}function Oi(){const e=document.getElementById("doc-bulk-actions");e&&(ni?(e.classList.remove("hidden"),ve.size>0?e.innerHTML=`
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
      `):(e.classList.add("hidden"),e.innerHTML=""))}async function $_(){if(ve.size===0){_("No documents selected","error");return}const t=re().map(n=>`<option value="${n.id}">${u(n.name)}</option>`).join("");document.getElementById("modal-title").textContent=`Move ${ve.size} Document${ve.size>1?"s":""}`,document.getElementById("modal-content").innerHTML=`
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
  `,G()}async function k_(e){var a,r;e.preventDefault();const t=document.getElementById("bulk-move-project").value||null,n=Array.from(ve);let i=0;const s=[];for(const l of n)try{await h.updateDocument(l,{project_id:t}),i++}catch(c){console.error(`Failed to move document ${l}:`,c),s.push(((a=En.find(d=>d.id===l))==null?void 0:a.title)||l)}H(),Ff(),s.length===0?_(`Moved ${i} document${i>1?"s":""}!`,"success"):_(`Moved ${i}, failed to move: ${s.join(", ")}`,"warning");const o=(r=A())==null?void 0:r.id;return await ii(o),!1}async function __(){var o,a;if(ve.size===0){_("No documents selected","error");return}const e=ve.size;if(!confirm(`Are you sure you want to delete ${e} document${e>1?"s":""}? This cannot be undone.`))return;const t=Array.from(ve);let n=0;const i=[];for(const r of t)try{await h.deleteDocument(r),n++}catch(l){console.error(`Failed to delete document ${r}:`,l),i.push(((o=En.find(c=>c.id===r))==null?void 0:o.title)||r)}Yc(),i.length===0?_(`Deleted ${n} document${n>1?"s":""}!`,"success"):_(`Deleted ${n}, failed to delete: ${i.join(", ")}`,"warning");const s=(a=A())==null?void 0:a.id;await ii(s)}async function E_(e){const t=/Mac|iPhone|iPad/.test(navigator.userAgent)?"⌘":"Ctrl";try{const n=await h.getDocumentComments(e.id);return`
      <div class="comments-section" id="doc-comments-section">
        <h3>Comments</h3>
        <div class="comments-list">${n.length===0?'<div class="comments-empty">No comments yet</div>':n.map(s=>{var o,a;return`
          <div class="comment" data-comment-id="${m(s.id)}">
            <div class="comment-avatar">${((a=(o=s.author_name)==null?void 0:o.charAt(0))==null?void 0:a.toUpperCase())||"U"}</div>
            <div class="comment-body">
              <div class="comment-header">
                <span class="comment-author">${u(s.author_name||"Unknown")}</span>
                ${Vs(s.author)}
                <span class="comment-date">${Ne(s.created_at)}</span>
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
    `}}function x_(e,t,n=null){const i=document.getElementById("new-doc-comment");if(!i)return;const s=im(e);s&&(i.value=s),i.addEventListener("input",()=>{Aa(e,i.value)},{signal:t}),i.addEventListener("keydown",o=>{var a;o.key==="Enter"&&(o.metaKey||o.ctrlKey)&&(o.preventDefault(),(a=i.closest("form"))==null||a.requestSubmit())},{signal:t}),nr("new-doc-comment","doc-mention-suggestions",{projectId:n})}async function Ee(e,t=!0,{refresh:n=!1}={}){const i=n?Kc:++Kc,s=++jf,o=()=>i!==Kc||n&&(s!==jf||!ar(e));try{t&&an();const a=await h.getDocument(e);if(o())return;vo=a.id,t&&history.pushState({documentId:e},"",`/document/${e}`);const r=document.getElementById("document-detail-view");n||(document.querySelectorAll(".view").forEach(S=>S.classList.add("hidden")),r.classList.remove("hidden"));const l=await E_(a);let c=null,d=null,p=!1;if(a.project_id){const U=re().find(x=>x.id===a.project_id);if(c=U?U.name:null,a.sprint_id)try{const x=await h.getSprint(a.sprint_id);d=x?x.name:null}catch(x){console.error("Failed to load sprint name:",x),p=!0}}let f=a.content||"";const g=X.lexer(f);a.title&&g.length>0&&g[0].type==="heading"&&g[0].depth===1&&g[0].text.trim()===a.title.trim()&&(f=f.slice(g[0].raw.length).trimStart());const v=p_(),w=v.findIndex(S=>S.id===a.id),y=w>0?v[w-1]:null,k=w>=0&&w<v.length-1?v[w+1]:null,$=w>=0,E=C()||"documents",L=a.labels&&a.labels.length>0?a.labels.map(S=>`
          <span class="issue-label" style="background: ${oe(S.color)}20; color: ${oe(S.color)}">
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
              <span class="property-value-static">${u(a.author_name||"Unknown")} ${Vs(a.author)}</span>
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
    `,or&&or.abort(),or=new AbortController;const{signal:F}=or,j=r.querySelector(".sidebar-overflow-trigger"),ie=r.querySelector(".overflow-menu-dropdown");if(j&&ie){const S=()=>{ie.classList.add("hidden"),j.setAttribute("aria-expanded","false")},U=()=>{const x=ie.classList.toggle("hidden");j.setAttribute("aria-expanded",String(!x))};j.addEventListener("click",U,{signal:F}),document.addEventListener("click",x=>{!j.contains(x.target)&&!ie.contains(x.target)&&S()},{signal:F}),ie.addEventListener("keydown",x=>{x.key==="Escape"&&(S(),j.focus())},{signal:F})}x_(a.id,F,a.project_id||null),Mf({containerId:"document-detail-content",textareaId:"new-doc-comment",signal:F}),zc=y?y.id:null,Vc=k?k.id:null;const Z=S=>{if((S.metaKey||S.ctrlKey)&&S.shiftKey&&(S.key===">"||S.key==="."||S.code==="Period")&&ir("new-doc-comment")){S.preventDefault();return}S.metaKey||S.ctrlKey||S.altKey||document.getElementById("document-detail-view").classList.contains("hidden")||S.target.tagName==="INPUT"||S.target.tagName==="TEXTAREA"||S.target.tagName==="SELECT"||S.target.isContentEditable||document.querySelector(".modal-overlay:not(.hidden)")||(S.key==="ArrowLeft"&&zc?(S.preventDefault(),Ee(zc)):S.key==="ArrowRight"&&Vc&&(S.preventDefault(),Ee(Vc)))};document.addEventListener("keydown",Z,{signal:F})}catch(a){o()||(n?(a==null?void 0:a.status)===404?Hf(e):console.error("Failed to refresh document detail:",a):I("load document",a))}}async function rr(e,t,n=null,i=!1){const s=document.getElementById(e);if(s){if(!t){s.innerHTML='<option value="">Select project first</option>',s.disabled=!0;return}try{const o=await h.getSprints(t);let a=n;if(i&&!n){const l=o.find(c=>c.status==="active");l&&(a=l.id)}const r=o.map(l=>`<option value="${l.id}" ${l.id===a?"selected":""}>${u(l.name)}</option>`).join("");s.innerHTML=`<option value="">None</option>${r}`,s.disabled=!1}catch{s.innerHTML='<option value="">Error loading sprints</option>',s.disabled=!0}}}function Zc(e,t=""){return`
    <div class="form-group">
      <label for="${e}">Content</label>
      <div class="editor-tabs">
        <button type="button" class="editor-tab active" id="${e}-tab-write" data-action="set-doc-editor-mode" data-target="${e}" data-mode="write">Write</button>
        <button type="button" class="editor-tab" id="${e}-tab-preview" data-action="set-doc-editor-mode" data-target="${e}" data-mode="preview">Preview</button>
      </div>
      <textarea id="${e}" style="min-height: 200px">${u(t)}</textarea>
      <div id="${e}-preview" class="markdown-body editor-preview" style="display: none;"></div>
    </div>
  `}function I_(e,t){const n=document.getElementById(`${e}-tab-write`),i=document.getElementById(`${e}-tab-preview`),s=document.getElementById(e),o=document.getElementById(`${e}-preview`);if(!n||!i||!s||!o)return;const a=t==="preview";if(n.classList.toggle("active",!a),i.classList.toggle("active",a),s.style.display=a?"none":"block",o.style.display=a?"block":"none",a){const r=s.value.trim();o.innerHTML=r?ei(r):'<span class="text-muted">Nothing to preview.</span>'}}function Xc(e,t={title:"doc-title",content:"doc-content",icon:"doc-icon"},n=null){uc("the title, content and icon");const i=document.getElementById(t.title),s=document.getElementById(t.content),o=document.getElementById(t.icon),a=rm(e);if(a){const l=Tw(e),c=n!==null&&l!==null&&l.title===n.title&&l.content===n.content&&l.icon===n.icon,d=document.getElementById(`${t.content}-draft-warning`);n===null?(a.title&&i&&(i.value=a.title),a.content&&s&&(s.value=a.content),a.icon&&o&&(o.value=a.icon)):c?(i&&(i.value=a.title||""),s&&(s.value=a.content||""),o&&(o.value=a.icon||""),d&&(d.textContent="Restored your unsaved draft.",d.classList.remove("hidden"))):d&&(d.textContent="You have an unsaved draft from an older version of this document — it was not loaded here, to avoid overwriting newer changes.",d.classList.remove("hidden"))}const r=()=>{const l={title:(i==null?void 0:i.value)||"",content:(s==null?void 0:s.value)||"",icon:(o==null?void 0:o.value)||""};if(n!==null&&l.title===n.title&&l.content===n.content&&l.icon===n.icon){Ca(e,null);return}Ca(e,l,n)};[i,s,o].forEach(l=>l==null?void 0:l.addEventListener("input",r))}async function Uf(){bo=null;const e=re(),t=Hm()||"",n=e.map(i=>`<option value="${i.id}" ${i.id===t?"selected":""}>${u(i.name)}</option>`).join("");document.getElementById("modal-title").textContent="Create Document",document.getElementById("modal-content").innerHTML=`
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
      ${Zc("doc-content")}
      <div class="form-group">
        <label for="doc-icon">Icon (emoji)</label>
        <input type="text" id="doc-icon" placeholder="📄" maxlength="2">
      </div>
      <button type="submit" class="btn btn-primary">Create Document</button>
    </form>
  `,G(),Xc("new"),t&&await rr("doc-sprint",t,null,!0)}let bo=null;async function S_(e,t,n){bo=n||null;const s=re().map(o=>`<option value="${m(o.id)}" ${o.id===t?"selected":""}>${u(o.name)}</option>`).join("");document.getElementById("modal-title").textContent="Create Sprint Document",document.getElementById("modal-content").innerHTML=`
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
      ${Zc("doc-content")}
      <div class="form-group">
        <label for="doc-icon">Icon (emoji)</label>
        <input type="text" id="doc-icon" placeholder="📄" maxlength="2">
      </div>
      <button type="submit" class="btn btn-primary">Create Document</button>
    </form>
  `,G(),Xc("new"),t&&await rr("doc-sprint",t,e)}async function T_(e){var o;e.preventDefault();const t=(o=A())==null?void 0:o.id;if(!t)return _("No team selected","error"),!1;const n=document.getElementById("doc-project").value||null,i=document.getElementById("doc-sprint").value||null,s={title:document.getElementById("doc-title").value,content:document.getElementById("doc-content").value,icon:document.getElementById("doc-icon").value||null,project_id:n,sprint_id:i};try{if(await h.createDocument(t,s),Ca("new",null),await ii(t),H(),_("Document created!","success"),bo){const a=bo;bo=null,a()}}catch(a){I("create document",a)}return!1}let lr=null,Jc=null,ed=null,td=!1;async function Gf(e){try{const t=await h.getDocument(e);lr=e,Jc={title:t.title||"",content:t.content||""},ed=null;const i=re().map(s=>`<option value="${s.id}" ${s.id===t.project_id?"selected":""}>${u(s.name)}</option>`).join("");document.getElementById("modal-title").textContent="Edit Document",document.getElementById("modal-content").innerHTML=`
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
        ${Zc("edit-doc-content",t.content||"")}
        <div class="form-group">
          <label for="edit-doc-icon">Icon (emoji)</label>
          <input type="text" id="edit-doc-icon" value="${m(t.icon||"")}" maxlength="2">
        </div>
        <button type="submit" class="btn btn-primary">Update Document</button>
      </form>
    `,G(),Xc(e,{title:"edit-doc-title",content:"edit-doc-content",icon:"edit-doc-icon"},{title:t.title||"",content:t.content||"",icon:t.icon||""}),t.project_id&&await rr("edit-doc-sprint",t.project_id,t.sprint_id)}catch(t){I("load document",t)}}async function L_(e,t){var a,r;e.preventDefault();const n=document.getElementById("edit-doc-project").value||null,i=document.getElementById("edit-doc-sprint").value||null,s={title:document.getElementById("edit-doc-title").value,content:document.getElementById("edit-doc-content").value,icon:document.getElementById("edit-doc-icon").value||null,project_id:n,sprint_id:i};if(td)return!1;td=!0;const o=(r=(a=e==null?void 0:e.target)==null?void 0:a.querySelector)==null?void 0:r.call(a,'button[type="submit"]');o&&(o.disabled=!0);try{return await A_(t,s)}finally{td=!1,o&&(o.disabled=!1)}}async function A_(e,t){var o;const n=document.getElementById("edit-doc-content-draft-warning"),i=lr===e?Jc:null,s=ed;if(n&&i){let a=null;try{a=await h.getDocument(e)}catch{}const r=a&&{title:a.title||"",content:a.content||""},l=(d,p)=>d.title!==p.title||d.content!==p.content,c={title:t.title||"",content:t.content||""};if(lr!==e)return!1;if(r&&l(r,i)&&l(r,c)&&(!s||l(r,s))){const d=s!==null;return ed=r,n.textContent=d?'This document was changed AGAIN by someone else since the last warning, so nothing was saved. Review your title and text, then save again to overwrite their newer version. It will stay recoverable via "View history".':'This document was changed by someone else while you were editing, so nothing was saved. Review your title and text, then save again to overwrite their version. It will stay recoverable via "View history".',(o=n.scrollIntoView)==null||o.call(n,{block:"nearest"}),n.classList.remove("hidden"),!1}}try{await h.updateDocument(e,t),lr=null,Jc=null;const a=rm(e);a&&a.title===t.title&&a.content===t.content&&(a.icon||"")===(t.icon||"")&&Ca(e,null),H(),await Ee(e),_("Document updated!","success")}catch(a){I("update document",a)}return!1}async function C_(e){var t;if(confirm("Are you sure you want to delete this document?"))try{await h.deleteDocument(e);const n=(t=A())==null?void 0:t.id;await ii(n),O("documents"),_("Document deleted!","success")}catch(n){I("delete document",n)}}function B_(e,t){rr(e,t)}async function D_(e){document.getElementById("modal-title").textContent="Link Issue",document.getElementById("modal-content").innerHTML=`
    <form>
      <div class="form-group">
        <label for="link-issue-search">Search Issues</label>
        <input type="text" id="link-issue-search" placeholder="Search by title or ID..." data-action="search-issues-to-link" data-document-id="${m(e)}">
      </div>
      <div id="link-issue-results" class="link-results">
        <p class="empty-state-small">Enter a search term to find issues</p>
      </div>
    </form>
  `,G()}async function M_(e,t){var i;const n=document.getElementById("link-issue-results");if(!e||e.length<2){n.innerHTML='<p class="empty-state-small">Enter a search term to find issues</p>';return}try{const s=(i=A())==null?void 0:i.id,o=await h.searchIssues(s,e);if(o.length===0){n.innerHTML='<p class="empty-state-small">No issues found</p>';return}n.innerHTML=o.map(a=>`
      <div class="link-result-item" data-action="link-to-issue" data-document-id="${m(t)}" data-issue-id="${m(a.id)}">
        <span class="link-result-id">${u(a.identifier)}</span>
        <span class="link-result-title">${u(a.title)}</span>
      </div>
    `).join("")}catch{n.innerHTML='<p class="empty-state-small error">Error searching issues</p>'}}async function R_(e,t){try{await h.linkDocumentToIssue(e,t),H(),_("Issue linked!","success"),await Ee(e,!1)}catch(n){I("link issue",n)}}async function j_(e,t){if(confirm("Unlink this issue from the document?"))try{await h.unlinkDocumentFromIssue(e,t),_("Issue unlinked!","success"),await Ee(e,!1)}catch(n){I("unlink issue",n)}}let nd=!1;async function P_(e,t){if(e.preventDefault(),nd)return!1;const n=document.getElementById("new-doc-comment"),i=n.value.trim();if(!i)return _("Please enter a comment","error"),!1;nd=!0;try{const s=await h.createDocumentComment(t,i);n.value="",_("Comment added!","success"),Si(s),await Ee(t,!1)}catch(s){I("add comment",s)}finally{nd=!1}return!1}async function q_(e){var n;const t=(n=A())==null?void 0:n.id;if(!t){_("No team selected","error");return}try{const i=await h.getLabels(t);if(i.length===0){document.getElementById("modal-title").textContent="Add Label",document.getElementById("modal-content").innerHTML=`
        <p class="empty-state-small">No labels available. Create labels in Settings.</p>
      `,G();return}const s=i.map(o=>`
      <div class="label-select-item" data-action="add-label-to-doc" data-document-id="${m(e)}" data-label-id="${m(o.id)}" style="cursor: pointer; padding: 0.5rem; border-radius: 4px; margin-bottom: 0.5rem; display: flex; align-items: center; gap: 0.5rem;">
        <span class="badge" style="background-color: ${oe(o.color)}; color: white;">${u(o.name)}</span>
        ${o.description?`<span class="text-muted">${u(o.description)}</span>`:""}
      </div>
    `).join("");document.getElementById("modal-title").textContent="Add Label",document.getElementById("modal-content").innerHTML=`
      <div class="label-select-list">${s}</div>
    `,G()}catch(i){I("load labels",i)}}async function N_(e,t){try{await h.addLabelToDocument(e,t),H(),_("Label added!","success"),await Ee(e,!1)}catch(n){I("add label",n)}}async function O_(e,t){try{await h.removeLabelFromDocument(e,t),_("Label removed!","success"),await Ee(e,!1)}catch(n){I("remove label",n)}}ae({"view-document":(e,t)=>{e.preventDefault(),Ee(t.documentId)},"set-doc-editor-mode":(e,t)=>{I_(t.target,t.mode)},"retry-load-documents":()=>{ii(sr)},"retry-document-comments":(e,t)=>{Ee(t.documentId,!1)},"toggle-doc-selection":(e,t)=>{y_(t.docId)},"clear-doc-search":()=>{Nf()},"clear-all-doc-filters":()=>{d_()},"show-bulk-move-modal":()=>{$_()},"bulk-delete-documents":()=>{__()},"select-all-docs":()=>{w_()},"clear-doc-selection":()=>{Ff()},"exit-selection-mode":()=>{Yc()},"enter-selection-mode":()=>{qf()},"handle-bulk-move":e=>{k_(e)},"unlink-document-issue":(e,t)=>{j_(t.documentId,t.issueId)},"show-link-issue-modal":(e,t)=>{D_(t.documentId)},"add-document-comment":(e,t)=>{P_(e,t.documentId)},"remove-label-from-doc":(e,t)=>{O_(t.documentId,t.labelId)},"show-add-label-to-doc-modal":(e,t)=>{q_(t.documentId)},"show-edit-document-modal":(e,t)=>{Gf(t.documentId)},"delete-document":(e,t)=>{C_(t.documentId)},"create-document":e=>{T_(e)},"update-doc-sprint-dropdown":(e,t,n)=>{B_(t.sprintSelect,n.value)},"update-document":(e,t)=>{L_(e,t.documentId)},"search-issues-to-link":(e,t,n)=>{M_(n.value,t.documentId)},"link-to-issue":(e,t)=>{R_(t.documentId,t.issueId)},"add-label-to-doc":(e,t)=>{N_(t.documentId,t.labelId)}});let Ht=[],cr={},dr=new Set,dn=null,id=null,ur=[],yo=[],sd=[];function pr(){return cr}function H_(){return id}function F_(){return dn}gt(e=>{e==="currentProject"&&C()==="sprints"&&xn()});let od=0;async function xn({fromMemory:e=!1}={}){Sm(-1);const t=Q();if(!t){const a=document.getElementById("sprints-list");a&&(a.innerHTML=`
                <div class="empty-state">
                    <h3>Select a project</h3>
                    <p>Sprints belong to one project. Pick one in the sidebar switcher, or press P.</p>
                </div>
            `);return}const n=++od;sE();const i=document.getElementById("sprints-list"),s=Hc(),o=e?er("sprints",s):void 0;o?(Ht=o,zf()):i&&(i.innerHTML=Array(3).fill(0).map(()=>`
            <div class="skeleton-list-item">
                <div style="flex: 1">
                    <div class="skeleton skeleton-title"></div>
                    <div class="skeleton skeleton-meta" style="margin-top: 6px;"></div>
                </div>
            </div>
        `).join(""));try{const[,a]=await Promise.all([h.getCurrentSprint(t),h.getSprints(t)]),r=a.some(c=>c.status==="active")?a:await h.getSprints(t);if(n!==od)return;const l=o&&tr(Ht,r);Ht=r,Pi("sprints",s,r),l||zf(),await wo()}catch(a){return n!==od?void 0:(i&&(i.innerHTML=W({icon:K.sprints,heading:"Failed to load sprints",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-sprints"},variant:"error"})),I("load sprints",a),!1)}return!0}function zf(){const e=document.getElementById("sprints-list");if(!e)return;const t=Ht.find(o=>o.status==="active"),n=Ht.find(o=>o.status==="planned"),i=Ht.filter(o=>o.status==="completed");let s="";if(t){const o=t.budget?`${t.points_spent||0} / ${t.budget} points`:"No budget set",a=t.budget&&(t.points_spent||0)>t.budget;s+=`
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
        `,s+=U_(t)}if(n){const o=n.budget_explicit===!0?"set by hand":n.budget_explicit===!1?"follows project default":"",a=(n.budget?`${n.budget} point budget`:"No budget set")+(o?` <span class="text-muted">· ${o}</span>`:"");s+=`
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
        `),e.innerHTML=s||W({icon:K.sprints,heading:"No sprints yet",description:"Sprints are created automatically when you close the current one, or you can create one from the project settings."})}function Vf(e){if(!e.activated_at)return"";const t=new Date(e.activated_at),n=e.closed_at?new Date(e.closed_at):new Date,i=Math.max(1,Math.round((n-t)/864e5));return e.closed_at?`activated ${dd(e.activated_at)}, closed ${dd(e.closed_at)} (${i} day${i===1?"":"s"})`:`activated ${dd(e.activated_at)}, ${i} day${i===1?"":"s"} so far`}function U_(e){if(!(e.budget!==null&&e.budget!==void 0))return`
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
                    <span>${u(Vf(e))||"not yet activated"}</span>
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
    `}let ad=0;async function Hi(e,t=!0){var n;try{t&&an();const i=++ad,s=C(),o=await h.getSprint(e);if(i!==ad)return;if(!o){_("Sprint not found","error"),O("sprints");return}id=o;const a=(n=A())==null?void 0:n.id,[r,l,c]=await Promise.all([h.getIssues({sprint_id:e,limit:500}),h.getSprintTransactions(e).catch(d=>(console.error("Failed to load sprint transactions:",d),[])),a?h.getDocuments(a,o.project_id,null,e).catch(d=>(console.error("Failed to load sprint documents:",d),[])):[]]);if(i!==ad)return;ur=r,sd=l,yo=c,C()===s&&Pt(ur),t&&history.pushState({sprintId:e,view:"sprint"},"",`/sprint/${e}`),z_()}catch(i){console.error("Failed to load sprint:",i),_("Failed to load sprint","error"),O("sprints")}}async function G_(e){if(!e||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(e)){_("Invalid sprint ID","error"),O("sprints",!1);return}try{await Hi(e,!1)}catch{O("sprints",!1)}}function z_(){const e=id,t=ur;document.querySelectorAll(".view").forEach(g=>g.classList.add("hidden"));let n=document.getElementById("sprint-detail-view");n||(n=document.createElement("div"),n.id="sprint-detail-view",n.className="view",document.querySelector(".main-content").appendChild(n)),n.classList.remove("hidden");const i=C()||"sprints",s=t.filter(g=>eo.includes(g.status)),o=t.filter(g=>g.status==="done"),a=t.filter(g=>g.status==="canceled"),r=g=>g.reduce((v,w)=>v+(w.estimate||0),0),l=r(t.filter(g=>g.status!=="canceled")),c=r(o),d=a.length>0?`<div class="stat-note">${a.length} canceled not counted</div>`:"";let p="";e.status==="active"?p='<span class="badge badge-status-active">Active</span>':e.status==="planned"?p='<span class="badge badge-status-planned">Planned</span>':e.status==="completed"&&(p='<span class="badge badge-status-completed">Completed</span>');const f=e.budget?`${e.points_spent||0} / ${e.budget} points`:`${e.points_spent||0} points spent`;n.innerHTML=`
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
                    ${u(Vf(e))}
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
                        ${s.map(g=>rd(g)).join("")}
                    </div>
                `}
            </div>

            <details class="sprint-detail-section" ${o.length>0?"open":""}>
                <summary><h3>Completed Issues (${o.length})</h3></summary>
                ${o.length===0?W({icon:K.issues,heading:"No completed issues",description:"Issues will appear here once marked done"}):`
                    <div class="sprint-issues-list">
                        ${o.map(g=>rd(g)).join("")}
                    </div>
                `}
            </details>

            ${a.length>0?`
                <details class="sprint-detail-section">
                    <summary><h3>Canceled Issues (${a.length})</h3></summary>
                    <div class="sprint-issues-list">
                        ${a.map(g=>rd(g)).join("")}
                    </div>
                </details>
            `:""}

            <div class="sprint-detail-section sprint-budget-section" id="sprint-budget-ledger">
                <h3>Budget Ledger</h3>
                ${K_()}
            </div>

            <div class="sprint-detail-section">
                <div class="sprint-section-header">
                    <h3>Documents (${yo.length})</h3>
                    <button class="btn btn-secondary btn-small" data-action="create-sprint-document"
                        data-sprint-id="${m(e.id)}"
                        data-project-id="${m(e.project_id)}">
                        + New Document
                    </button>
                </div>
                ${yo.length>0?`
                    <div class="sprint-issues-list">
                        ${yo.map(g=>V_(g)).join("")}
                    </div>
                `:W({icon:K.documents,heading:"No documents yet",description:"Create a sprint document to get started"})}
            </div>
        </div>
    `}function rd(e){const n=["urgent","high","medium","low"].includes(e.priority)?e.priority:"",i=[...Am,"canceled"].includes(e.status)?e.status:"backlog",s=n?`badge-priority-${n}`:"",o=`status-dot-${i}`;return`
        <div class="sprint-issue-row" data-action="navigate-sprint-issue" data-issue-id="${m(e.id)}" data-issue-url="/issue/${encodeURIComponent(e.identifier)}">
            <span class="status-dot ${o}"></span>
            <span class="sprint-issue-identifier">${u(e.identifier)}</span>
            <span class="sprint-issue-title">${u(e.title)}</span>
            <span class="sprint-issue-meta">
                ${n?`<span class="badge ${s}">${rE(n)}</span>`:""}
                ${e.estimate!=null?`<span class="badge badge-estimate">${e.estimate}pt</span>`:""}
            </span>
        </div>
    `}function V_(e){const t=u(e.icon)||"📄";return`
        <div class="sprint-issue-row" data-action="navigate-sprint-document" data-document-id="${m(e.id)}" data-document-url="/document/${m(encodeURIComponent(e.id))}">
            <span class="sprint-issue-identifier">${t}</span>
            <span class="sprint-issue-title">${u(e.title||"Untitled")}</span>
            <span class="sprint-issue-meta">
                <span class="text-muted">${Ne(e.created_at)}</span>
            </span>
        </div>
    `}function K_(){const e=sd;if(!e||e.length===0)return`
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
                            <span class="ledger-item-date">${W_(n.created_at)}</span>
                        </div>
                    </div>
                `).join("")}
            </div>
        </div>
    `}function W_(e){return e?new Date(e).toLocaleDateString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}):""}function Y_(e,t,n,i){const s=i?T$(i):"";document.getElementById("modal-title").textContent=`Edit Sprint: ${t}`,document.getElementById("modal-content").innerHTML=`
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
    `,G()}async function Q_(e,t,n){var p,f,g,v;e.preventDefault();const i=(f=(p=document.getElementById("sprint-name"))==null?void 0:p.value)==null?void 0:f.trim(),s=document.getElementById("sprint-budget").value,o=s?parseInt(s):null,a=((g=document.querySelector('input[name="budget-scope"]:checked'))==null?void 0:g.value)||"this",r=(v=document.querySelector('form[data-action="handle-update-budget"]'))==null?void 0:v.dataset.currentBudget,l=r?parseInt(r):null,c=o!==l,d=Ht.find(w=>w.id===t);try{const w={};i&&(w.name=i);const y=a==="default"&&(d==null?void 0:d.status)==="planned"&&(d==null?void 0:d.budget_explicit)===!1;if(c&&!y&&(w.budget=o),Object.keys(w).length&&await h.updateSprint(t,w),a==="planned"){const $=Ht.filter(E=>E.status==="planned"&&E.id!==t);for(const E of $)await h.updateSprint(E.id,{budget:o})}a==="default"&&n&&await h.updateProject(n,{default_sprint_budget:o}),await xn(),H(),_(`Budget updated${a==="planned"?" (and planned sprints)":a==="default"?" (and set as project default)":""}!`,"success")}catch(w){I("update budget",w)}return!1}const Kf="The project has no default sprint budget, so this sprint (and later sprints that follow the default) will have no budget and arrears will not apply. Set a default in the project settings.";async function Z_(e,t=null){const n=Ht.find(c=>c.id===e),i=n?re().find(c=>c.id===n.project_id):null;if(i&&i.default_sprint_budget===null&&!confirm(`${Kf}

Follow the project default anyway?`))return;const s=c=>c==null?"unlimited":`${c} points`;t&&(t.disabled=!0);let o;try{o=await h.updateSprint(e,{budget_follows_default:!0})}catch(c){I("reset budget to project default",c),t&&(t.disabled=!1);try{await xn()}catch{}return}const a=(o==null?void 0:o.name)||(n==null?void 0:n.name)||"Sprint",r=n&&"budget"in n?` (was ${s(n.budget)})`:"";let l;try{l=await xn()!==!1}catch{l=!1}_(`'${a}' follows the project default budget again: ${s(o==null?void 0:o.budget)}${r}.`+(l?"":" Refresh to see it."),"success"),((o==null?void 0:o.budget)===null||(o==null?void 0:o.budget)===void 0)&&_(Kf,"warning")}async function X_(e){const t=Ht.find(l=>l.id===e);if(!t)return;document.getElementById("modal-title").textContent="Close Sprint",document.getElementById("modal-content").innerHTML=`
        <div style="text-align: center; padding: 12px 0;">
            <p style="color: var(--text-secondary); margin-bottom: 16px;">Loading sprint details...</p>
        </div>
    `,G();const n=eo;let i=0,s=!1,o=!1;try{const[l,c]=await Promise.all([h.getIssues({sprint_id:e,limit:500}),h.getRituals(t.project_id)]);i=l.filter(d=>n.includes(d.status)).length,s=c.some(d=>d.is_active&&d.trigger==="every_sprint")}catch(l){console.error("Failed to load sprint details:",l),o=!0}const a=t.points_spent||0,r=t.budget!==null&&t.budget!==void 0?`<strong>${a}</strong> / <strong>${t.budget}</strong> points spent`:`<strong>${a}</strong> points spent (no budget)`;document.getElementById("modal-content").innerHTML=`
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
    `}async function J_(e){try{const t=await h.closeSprint(e);await xn(),Qf(),t.limbo?tE(t):_("Sprint completed!","success")}catch(t){I("complete sprint",t)}}async function wo(){const e=Q();if(e)try{dn=await h.getLimboStatus(e),eE()}catch(t){console.error("Failed to load limbo status:",t)}}function eE(){const e=document.getElementById("limbo-banner");if(e&&e.remove(),!dn||!dn.in_limbo)return;const t=document.createElement("div");t.id="limbo-banner",t.className="limbo-banner",t.innerHTML=`
        <div class="limbo-banner-content">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
            <span><strong>Sprint in Limbo</strong> - ${dn.pending_rituals.length} ritual(s) pending</span>
            <button class="btn btn-small" data-action="show-limbo-details-modal">View Details</button>
        </div>
    `;const n=document.querySelector(".main-content");n&&n.insertBefore(t,n.firstChild)}function tE(e){const t=Q();document.getElementById("modal-title").textContent="Sprint In Limbo",document.getElementById("modal-content").innerHTML=`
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
    `,G(),nE(t)}async function nE(e){try{const t=await h.getLimboStatus(e),n=document.getElementById("limbo-rituals-list");if(!n)return;if(t.pending_rituals.length===0){n.innerHTML="<p>No pending rituals.</p>";return}n.innerHTML=t.pending_rituals.map(i=>`
            <div class="limbo-ritual-item">
                <div class="ritual-status">
                    ${i.attestation?i.attestation.approved_at?'<span class="ritual-done">✓</span>':'<span class="ritual-pending">⏳</span>':'<span class="ritual-todo">○</span>'}
                </div>
                <div class="ritual-info">
                    <div class="ritual-name">${u(i.name)} <span class="ritual-mode">(${u(i.approval_mode)})</span></div>
                    <div class="ritual-prompt markdown-body">${ht(i.prompt)}</div>
                    ${cd(i.attestation)}
                </div>
            </div>
        `).join("")}catch(t){console.error("Failed to load limbo rituals:",t)}}function ld(){var t,n;if(!dn)return;const e=Q();document.getElementById("modal-title").textContent="Limbo Status",(t=document.querySelector(".modal"))==null||t.classList.add("modal-wide"),document.getElementById("modal-content").innerHTML=`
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
                        <div class="ritual-prompt markdown-body">${ht(i.prompt)}</div>
                        ${cd(i.attestation)}
                        ${iE(i,e)}
                    </div>
                `).join("")}
            </div>
            ${((n=dn.completed_rituals)==null?void 0:n.length)>0?`
                <h4>Completed</h4>
                <div class="completed-rituals">
                    ${dn.completed_rituals.map(i=>`
                        <div class="completed-ritual">
                            <div class="completed-ritual-header">✓ ${u(i.name)}</div>
                            ${cd(i.attestation)}
                        </div>
                    `).join("")}
                </div>
            `:""}
        </div>
    `,G()}function cd(e){return!e||!e.note?"":`
        <div class="ritual-attestation-note">
            <div class="attestation-note-header">
                <span class="attestation-by">${u(e.attested_by_name||"Unknown")}</span>
                ${e.attested_at?`<span class="attestation-time">${u(Ne(e.attested_at))}</span>`:""}
            </div>
            <div class="attestation-note-content markdown-body">${ht(e.note)}</div>
        </div>
    `}function iE(e,t){return e.attestation&&e.attestation.approved_at?'<div class="ritual-actions"><span class="text-success">Completed</span></div>':e.attestation&&!e.attestation.approved_at?`
            <div class="ritual-actions">
                <span class="text-warning">Pending approval</span>
                <button class="btn btn-small btn-primary" data-action="approve-ritual" data-ritual-id="${m(e.id)}" data-project-id="${m(t)}">Approve</button>
            </div>
        `:e.approval_mode==="gate"?`
            <div class="ritual-actions">
                <button class="btn btn-small btn-primary" data-action="complete-gate-ritual" data-ritual-id="${m(e.id)}" data-project-id="${m(t)}" data-ritual-name="${m(e.name)}" data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Complete</button>
            </div>
        `:'<div class="ritual-actions"><span class="text-muted">Awaiting agent attestation</span></div>'}async function Wf(e){for(const t of e)if(!dr.has(t))try{(await h.getSprints(t)).forEach(i=>{cr[i.id]=i}),dr.add(t)}catch(n){console.error("Failed to load sprints for project",t,n)}}function sE(){cr={},dr=new Set,ur=[],sd=[],yo=[],mr={}}function oE(e,t){t.forEach(n=>{cr[n.id]=n}),dr.add(e)}let mr={};function aE(e){return mr[e]}function Yf(e,t){mr[e]=t??null}function Qf(){mr={}}ae({"retry-load-sprints":()=>xn(),"view-sprint":(e,t,n)=>{if(!(e.type==="keydown"&&(n==null?void 0:n.tagName)==="BUTTON")){if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.sprintUrl,"_blank");return}Hi(t.sprintId)}},"stop-propagation":()=>{},"show-edit-budget-modal":(e,t)=>{const n=t.budget?parseFloat(t.budget):null;Y_(t.sprintId,t.sprintName,n,t.projectId)},"follow-default-budget":(e,t,n)=>{Z_(t.sprintId,n)},"show-limbo-details-modal":()=>{ld()},"show-close-sprint-confirmation":(e,t)=>{X_(t.sprintId)},"handle-update-budget":(e,t)=>{Q_(e,t.sprintId,t.projectId)},"close-modal":()=>{H()},"confirm-close-sprint":(e,t,n)=>{n.disabled=!0,H(),J_(t.sprintId)},"dismiss-limbo-modal":()=>{H(),wo()},"approve-ritual":(e,t)=>{Nk(t.ritualId,t.projectId)},"complete-gate-ritual":(e,t)=>{kf(t.ritualId,t.projectId,t.ritualName,t.ritualArtifact||"",null,t.ritualNoteRequired==="1")},"scroll-to-budget-ledger":()=>{var e;(e=document.getElementById("sprint-budget-ledger"))==null||e.scrollIntoView({behavior:"smooth",block:"start"})},"navigate-sprint-issue":(e,t)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.issueUrl,"_blank");return}he(t.issueId)},"create-sprint-document":async(e,t)=>{await S_(t.sprintId,t.projectId,()=>{Hi(t.sprintId,!1)})},"navigate-sprint-document":(e,t)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.documentUrl,"_blank");return}Ee(t.documentId)}});function dd(e){return e?new Date(e).toLocaleDateString("en-US",{month:"short",day:"numeric"}):""}function rE(e){return{urgent:"Urgent",high:"High",medium:"Medium",low:"Low"}[e]||e}let Ft=[],ud=[],fr=-1,pd=null;const Zf=5,lE=new Set(["done","canceled"]),Xf=new Set;function cE(){return fr}function dE(e){fr=e;const t=e>=0?document.querySelectorAll("#my-issues-list .issue-row")[e]:null;pd=(t==null?void 0:t.dataset.issueId)??null}const Jf=[{status:"in_progress",label:"In progress"},{status:"in_review",label:"In review"},{status:"todo",label:"Todo"},{status:"backlog",label:"Backlog"},{status:"done",label:"Done"},{status:"canceled",label:"Canceled"}];function eg(e){const t=new Set(Jf.map(s=>s.status)),n=Jf.map(s=>({...s,issues:e.filter(o=>o.status===s.status)})),i=e.filter(s=>!t.has(s.status));return i.length&&n.push({status:"other",label:"Other",issues:i}),n.filter(s=>s.issues.length)}gt(e=>{e==="currentProject"&&C()==="my-issues"&&(Fi(),$o(),Ui())});function Qe(){return Ft}function si(e){Ft=e}let md=0;async function Fi(){var o;const e=A(),t=J();if(!e||!t)return;const n=++md,i=(o=document.getElementById("my-issues-status-filter"))==null?void 0:o.value,s=Q();pE();try{const a={assignee_id:t.id,status:i||void 0,limit:1e3};let r;if(s?r=await h.getIssues({...a,project_id:s}):r=await h.getTeamIssues(e.id,a),n!==md)return;Ft=eg(r).flatMap(l=>l.issues),C()==="my-issues"&&Pt(Ft),oi()}catch(a){if(n!==md)return;const r=document.getElementById("my-issues-list");r&&(r.innerHTML=W({icon:K.dashboard,heading:"Failed to load issues",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-my-issues"},variant:"error"})),I("load issues",a)}}async function Ui({showLoading:e=!0}={}){const t=A();if(!t)return;const n=document.getElementById("dashboard-activity-list");e&&n&&(n.innerHTML=`
            <div class="activity-item">
                <div class="activity-icon">⏳</div>
                <div class="activity-content">
                    <span class="activity-text">Loading activity...</span>
                </div>
            </div>
        `);try{const i=Q();ud=await h.getTeamActivities(t.id,0,10,{projectId:i}),uE()}catch{n&&(n.innerHTML=W({icon:K.activity,heading:"Failed to load activity",description:"Check your connection and try again",variant:"error"}))}}function uE(){const e=document.getElementById("dashboard-activity-list");if(e){if(!ud.length){e.innerHTML=W({icon:K.activity,heading:"No recent activity",description:"Create or update issues to see activity here"});return}e.innerHTML=ud.map(t=>{let n="";if(t.issue_identifier)n=` on <a href="#" class="activity-issue-link" data-action="navigate-to-issue-by-identifier" data-identifier="${m(t.issue_identifier)}"><strong>${u(t.issue_identifier)}</strong></a>`;else if(t.document_id&&t.document_title){const s=t.document_icon||"📄";n=` <a href="#" class="activity-doc-link" data-action="view-document" data-document-id="${m(t.document_id)}"><strong>${s} ${u(t.document_title)}</strong></a>`}else t.document_title&&(n=` <strong>${t.document_icon||"📄"} ${u(t.document_title)}</strong>`);const i=Yd(t);return`
        <div class="activity-item">
            <div class="activity-icon" aria-hidden="true">${kh(t.activity_type)}</div>
            <div class="activity-content">
                <span class="activity-text">${Xd(t)}${n}</span>
                <span class="activity-actor">by ${u(i)}</span>
                <time class="activity-time" datetime="${m(t.created_at||"")}">${Ne(t.created_at)}</time>
            </div>
        </div>
    `}).join("")}}function pE(){const e=document.getElementById("my-issues-list");e&&(e.innerHTML=Array(5).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge"></div>
                </div>
            </div>
        </div>
    `).join(""))}function tg(){Fi()}function oi(){var a,r;const e=document.getElementById("my-issues-list");if(!e)return;e.classList.add("issue-list-linear");const t=eg(Ft);Ft=t.flatMap(l=>l.issues),C()==="my-issues"&&Pt(Ft),fr=-1;const n=document.getElementById("my-issues-count");if(n&&(n.textContent=Ft.length?String(Ft.length):""),Ft.length===0){e.innerHTML=W({icon:K.dashboard,heading:"No issues assigned to you",description:"Issues assigned to you will appear here"});return}const i=document.activeElement,s=e.contains(i)?(a=i.closest(".issue-row"))==null?void 0:a.dataset.issueId:null,o=s?(r=i.dataset)==null?void 0:r.dropdownType:null;if(e.innerHTML=t.map(l=>{const c=lE.has(l.status)&&!Xf.has(l.status)&&l.issues.length>Zf,d=c?l.issues.slice(0,Zf):l.issues;return`
        <div class="dash-group" role="group" aria-labelledby="dash-group-${l.status}">
            <h4 class="dash-group-header" id="dash-group-${l.status}">
                <span class="dash-group-dot status-${l.status}" aria-hidden="true"></span>
                ${u(l.label)} <span class="dash-group-count">${l.issues.length}</span>
            </h4>
            ${d.map(p=>di(p)).join("")}
            ${c?`<button type="button" class="dash-group-more" data-action="dash-show-all" data-status="${l.status}">Show all ${l.issues.length}</button>`:""}
        </div>`}).join(""),s){const l=[...e.querySelectorAll(".issue-row")].find(d=>d.dataset.issueId===s),c=l&&(o?l.querySelector(`[data-dropdown-type="${o}"]`):l.querySelector(".issue-title"));c==null||c.focus({preventScroll:!0})}if(pd){const l=[...e.querySelectorAll(".issue-row")],c=l.findIndex(d=>d.dataset.issueId===pd);c!==-1&&(l[c].classList.add("keyboard-selected"),fr=c)}}let fd=0,gr=[],ng=null;async function $o(){var a;const e=document.getElementById("dashboard-sprint-status");if(!e)return;const t=++fd,n=Q(),i=`${((a=A())==null?void 0:a.id)??""}:${n??""}`;i!==ng&&(ng=i,ko=!1),gr=[];const s=re(),o=n?s.filter(r=>r.id===n):s;if(!o.length){e.innerHTML="";return}try{const r=o.map(async c=>{try{const d=await h.getCurrentSprint(c.id);if(!d)return null;let p={},f=!1;if(!n)return{project:c,sprint:d,statusCounts:p};try{const g=await h.getIssues({sprint_id:d.id,project_id:c.id,limit:500});for(const v of g)p[v.status]=(p[v.status]||0)+1}catch(g){console.error(`Failed to load issue counts for sprint ${d.id}:`,g),f=!0}return{project:c,sprint:d,statusCounts:p,countsFailed:f}}catch(d){return console.error(`Failed to load current sprint for project ${c.id}:`,d),null}}),l=(await Promise.all(r)).filter(Boolean);if(t!==fd)return;gr=l,lg(l,{single:!!n})}catch(r){if(t!==fd)return;console.error("Failed to load sprint status:",r),e.innerHTML=W({icon:K.dashboard,heading:"Couldn't load sprint status",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-sprint-status"},variant:"error"})}}const ig=5;let ko=!1;const sg=["done","in_review","in_progress","todo","backlog"];function hr(e){const t=e.points_spent||0,n=e.budget!==null&&e.budget!==void 0,i=n?e.budget:null,s=n&&t>i,o=n?i>0?Math.min(100,Math.round(t/i*100)):t>0?100:0:null,a=e.limbo?"limbo":s?"arrears":n&&o>=80?"near":"";return{spent:t,budget:i,hasBudget:n,overBudget:s,pct:o,state:a}}function mE(e){const t=({sprint:n})=>{const i=hr(n);return n.limbo?[0,0]:i.overBudget?[1,-(i.spent-i.budget)]:i.hasBudget?[2,-i.pct]:[3,-i.spent]};return e.map((n,i)=>({d:n,r:t(n),i})).sort((n,i)=>n.r[0]-i.r[0]||n.r[1]-i.r[1]||n.i-i.i).map(n=>n.d)}function fE(e){if(!e.activated_at)return null;const t=Date.now()-new Date(e.activated_at);return Number.isFinite(t)?Math.max(0,Math.floor(t/864e5))+1:null}function gE(e){return e.hasBudget?e.overBudget?`<strong>${e.spent-e.budget}</strong> pts over budget <span class="sprint-focus-muted">· ${e.spent}/${e.budget}</span>`:`<strong>${e.budget-e.spent}</strong> pts left <span class="sprint-focus-muted">· ${e.spent}/${e.budget}</span>`:`<strong>${e.spent}</strong> pts spent <span class="sprint-focus-muted">· no budget</span>`}function hE(e,t){return e.limbo?'<span class="badge badge-warning" title="Closed, waiting on sprint rituals">Limbo</span>':t.overBudget?'<span class="badge badge-danger" title="Over budget: close the sprint to keep working">Arrears</span>':""}const vE={near:"is-near",arrears:"is-over",limbo:"is-limbo"};function og(e){return vE[e.state]||""}function ag(e){return`<span class="meter ${og(e)}" aria-hidden="true"><span class="meter-fill" style="width: ${e.pct}%"></span></span>`}function bE(e,t){return e.limbo?"in limbo":t.overBudget?"in arrears":t.state==="near"?"nearly spent":""}function rg(e){return`data-action="view-sprint" data-sprint-id="${m(e.id)}" data-sprint-url="/sprint/${m(e.id)}"`}function yE({sprint:e,statusCounts:t,countsFailed:n}){const i=hr(e),s=t||{},o=Object.values(s).reduce((d,p)=>d+p,0),a=fE(e),r=n?"Issue counts unavailable":o?`${o} issue${o===1?"":"s"}`:"No issues planned",l=[a?`Day ${a}`:"",r].filter(Boolean).join(" · ");let c="";return e.limbo?c="Closed and waiting on sprint rituals before the next sprint starts.":i.overBudget&&(c="Over budget. Close the sprint to keep moving tickets."),`
        <button type="button" class="sprint-focus ${i.state}" ${rg(e)}>
            <span class="sprint-focus-top">
                <span class="sprint-focus-name">${u(e.name)}</span>
                ${hE(e,i)}
                <span class="sprint-focus-meta">${u(l)}</span>
            </span>
            <span class="sprint-focus-headline">${gE(i)}</span>
            ${i.hasBudget?ag(i):""}
            ${o?`
                <span class="sprint-issue-breakdown">
                    <span class="sprint-stacked-bar" aria-hidden="true">
                        ${sg.filter(d=>s[d]).map(d=>`<span class="sprint-stacked-segment status-${d}" style="width: ${s[d]/o*100}%"></span>`).join("")}
                    </span>
                    <span class="sprint-status-counts">
                        ${sg.filter(d=>s[d]).map(d=>`<span class="sprint-count-label status-${d}">${s[d]} ${Ke(d)}</span>`).join("")}
                    </span>
                </span>
            `:""}
            ${c?`<span class="sprint-focus-note ${i.state}">${c}</span>`:""}
        </button>
    `}function wE({project:e,sprint:t}){const n=hr(t),i=n.hasBudget?`${n.spent}/${n.budget}`:`${n.spent}`,s=bE(t,n),o=`${e.name}: ${t.name}, ${n.hasBudget?`${n.spent} of ${n.budget} pts`:`${n.spent} pts, no budget`}${s?`, ${s}`:""}`;return`
        <li>
            <button type="button" class="sprint-row ${n.state}" ${rg(t)} title="${m(o)}">
                <span class="state-dot ${og(n)}" aria-hidden="true"></span>
                <span class="sprint-row-project">${u(e.name)}</span>
                <span class="sprint-row-sprint">${u(t.name)}</span>
                ${n.hasBudget?ag(n):'<span class="sprint-row-nometer" aria-hidden="true"></span>'}
                <span class="meter-label">${i}<span class="sprint-row-unit"> pts</span>${n.hasBudget?"":'<span class="sr-only">, no budget</span>'}</span>
                ${s?`<span class="sr-only">, ${s}</span>`:""}
            </button>
        </li>
    `}function lg(e,{single:t=e.length===1&&!!Q()}={}){const n=document.getElementById("dashboard-sprint-status");if(!n)return;if(!e.length){n.innerHTML="";return}if(t){n.innerHTML=`
            <div class="section-header">
                <h3>Current sprint</h3>
            </div>
            ${yE(e[0])}
        `;return}const i=mE(e),s=i.filter(({sprint:d})=>d.limbo).length,o=i.filter(({sprint:d})=>!d.limbo&&hr(d).overBudget).length,a=[o?`${o} in arrears`:"",s?`${s} in limbo`:""].filter(Boolean).join(" · "),r=i.length>ig,l=ko?i:i.slice(0,ig),c=i.length-l.length;n.innerHTML=`
        <div class="section-header">
            <h3>Active sprints</h3>
            <span class="section-count">${i.length}</span>
            ${a?`<span class="sprint-attention">${a}</span>`:""}
        </div>
        <ul class="sprint-rows" id="dashboard-sprint-rows">
            ${l.map(wE).join("")}
        </ul>
        ${r?`<button type="button" class="dash-group-more sprint-rows-more" data-action="dash-sprints-toggle" aria-expanded="${ko}" aria-controls="dashboard-sprint-rows">${c>0?`Show all ${i.length}`:"Show fewer"}</button>`:""}
    `}ae({"filter-my-issues":()=>tg(),"navigate-to-issue-by-identifier":(e,t)=>{e.preventDefault(),Ga(t.identifier)},"retry-load-my-issues":()=>Fi(),"dash-show-all":(e,t)=>{Xf.add(t.status),oi()},"retry-load-sprint-status":()=>$o(),"dash-sprints-toggle":()=>{var e;gr.length&&(ko=!ko,lg(gr,{single:!1}),(e=document.querySelector('#dashboard-sprint-status [data-action="dash-sprints-toggle"]'))==null||e.focus())}});const cg=[{id:"none",label:"No template",title:"",description:""},{id:"bug",label:"Bug report",title:"Bug: ",description:`## Summary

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
`}];function _o(e=null){const t=e||Q()||"";Eg([]);const n=re().map(a=>`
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
                        ${ut("backlog")}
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
                                ${cg.map(a=>`<option value="${a.id}">${a.label}</option>`).join("")}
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
    `,bm(document.getElementById("create-issue-project")),G(),$r(),uc("the title and description");const i=document.getElementById("create-issue-title"),s=document.getElementById("create-issue-description"),o=Lw();o.title&&(i.value=o.title),o.description&&(s.value=o.description),i.addEventListener("input",()=>{lm(i.value,s.value)}),s.addEventListener("input",()=>{lm(i.value,s.value)}),i.focus()}function $E(){const e=document.getElementById("create-issue-options-panel"),t=document.getElementById("more-options-toggle");if(e&&t){const n=e.classList.toggle("collapsed");t.classList.toggle("expanded"),e.toggleAttribute("inert",n),t.setAttribute("aria-expanded",String(!n))}}function kE(e){const t=cg.find(s=>s.id===e);if(!t)return;const n=document.getElementById("create-issue-title"),i=document.getElementById("create-issue-description");n&&t.title!==void 0&&(n.value=t.title),i&&t.description!==void 0&&(i.value=t.description)}function dg(e,t){const n=re().find(i=>i.id===t);Eg([]),document.getElementById("modal-title").textContent="",document.getElementById("modal-content").innerHTML=`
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
                        ${ut("backlog")}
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
    `,G(),$r(),document.getElementById("create-issue-title").focus()}async function _E(e,t){const n=document.getElementById("create-issue-title").value.trim(),i=document.getElementById("create-issue-description").value.trim(),s=document.getElementById("create-issue-status").value,o=document.getElementById("create-issue-priority").value,a=document.getElementById("create-issue-type").value||"task",r=document.getElementById("create-issue-assignee").value||null,l=document.getElementById("create-issue-estimate").value,c=l?parseInt(l):null;if(!n){_("Please enter a title","error");return}try{const d=await h.createIssue(t,{title:n,description:i||null,status:s,priority:o,issue_type:a,assignee_id:r,estimate:c,label_ids:_g(),parent_id:e});H(),_(`Created sub-issue ${d.identifier}`,"success"),he(e)}catch(d){I("create sub-issue",d)}}async function EE(e,t,n){var a,r;sn();const s=(n||t.currentTarget).getBoundingClientRect(),o=document.createElement("div");if(o.className="inline-dropdown dropdown-positioning",o.style.top=`${s.top-8}px`,o.style.left=`${s.left}px`,o.style.transform="translateY(-100%)",o.style.animation="none",e==="status"){const l=document.getElementById("create-issue-status").value;o.innerHTML=`
            <div class="dropdown-header">Status</div>
            ${Am.map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="status" data-value="${c}" data-label="${m(Ke(c))}">
                    ${ut(c)}
                    <span>${Ke(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="priority"){const l=document.getElementById("create-issue-priority").value;o.innerHTML=`
            <div class="dropdown-header">Priority</div>
            ${vc.map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="priority" data-value="${c}" data-label="${m(qe(c))}">
                    ${wt(c)}
                    <span>${qe(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="type"){const l=document.getElementById("create-issue-type").value;o.innerHTML=`
            <div class="dropdown-header">Type</div>
            ${["task","bug","feature","chore","docs","tech_debt","refactor","epic"].map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="type" data-value="${c}" data-label="${m(We(c))}">
                    <span class="issue-type-badge type-${c}">${We(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="labels")if(!A())o.innerHTML='<div class="dropdown-header">Select a team first</div>';else{let l=fc(),c=!1;if(l.length===0)try{l=await h.getLabels(A().id),Zs(l)}catch(d){console.error("Failed to load labels:",d),c=!0}bd(o,{failed:c}),document.body.appendChild(o),requestAnimationFrame(()=>{requestAnimationFrame(()=>{o.classList.remove("dropdown-positioning")})}),Ys(o,{multiSelect:!0});return}else if(e==="assignee"){const l=document.getElementById("create-issue-assignee").value,c=lo({keepId:l});o.innerHTML=`
            <div class="dropdown-header">Assignee</div>
            <button class="dropdown-option ${l?"":"selected"}" data-action="set-create-field" data-field="assignee" data-value="" data-label="Assignee">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>
                <span>Unassigned</span>
            </button>
            ${c.length===0?`
                <div class="dropdown-empty">No team members or agents found</div>
            `:c.map(({assignee:d,indent:p})=>{const f=It(d)||"User";return`
                <button class="dropdown-option ${d.id===l?"selected":""}" data-action="set-create-field" data-field="assignee" data-value="${m(d.id)}" data-label="${m(f)}">
                    ${ft(d,"avatar-small")}
                    <span>${za(d,p)}</span>
                </button>
            `}).join("")}
        `}else if(e==="estimate"){const l=document.getElementById("create-issue-estimate").value,c=(a=document.getElementById("create-issue-project"))==null?void 0:a.value,d=Ci(c);o.innerHTML=`
            <div class="dropdown-header">Estimate</div>
            ${d.map(p=>{const f=p.value===null?"":String(p.value);return`
                <button class="dropdown-option ${f===l?"selected":""}${p.value===0?" dropdown-option-zero-estimate":""}" data-action="set-create-field" data-field="estimate" data-value="${m(f)}" data-label="${m(p.value!==null?p.label:"Estimate")}"${p.value===0?` title="${m(wc)}"`:""}>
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
                `}catch{o.innerHTML='<div class="dropdown-header">Failed to load sprints</div>'}}document.body.appendChild(o),requestAnimationFrame(()=>{requestAnimationFrame(()=>{o.classList.remove("dropdown-positioning")})}),Ys(o)}function xE(){const e=document.getElementById("create-issue-sprint"),t=document.getElementById("create-issue-sprint-label");e&&(e.value=""),t&&(t.textContent="Sprint")}function IE(e,t,n){document.getElementById(`create-issue-${e}`).value=t,document.getElementById(`create-issue-${e}-label`).textContent=n,pc();const i=u(n),s=document.querySelector(`.create-issue-modal .toolbar-btn[data-action="toggle-create-dropdown"][data-dropdown-type="${e}"]`);if(e==="status")s&&(s.innerHTML=`${ut(t)}<span id="create-issue-status-label">${i}</span>`);else if(e==="priority")s&&(s.innerHTML=`${wt(t)}<span id="create-issue-priority-label">${i}</span>`);else if(e==="type"){const o=document.getElementById("create-issue-type-btn");o&&(o.innerHTML=`<span class="issue-type-badge type-${t}">${We(t)}</span><span id="create-issue-type-label">${i}</span>`)}sn(),s==null||s.focus()}async function ug({keepOpen:e=!1}={}){var w,y;const t=document.getElementById("create-issue-project").value,n=document.getElementById("create-issue-title").value.trim(),i=document.getElementById("create-issue-description").value.trim(),s=document.getElementById("create-issue-status").value,o=document.getElementById("create-issue-priority").value,a=document.getElementById("create-issue-type").value||"task",r=document.getElementById("create-issue-assignee").value||null,l=document.getElementById("create-issue-estimate").value,c=l?parseInt(l):null,d=((w=document.getElementById("create-issue-sprint"))==null?void 0:w.value)||null,p=(y=document.getElementById("create-issue-due-date"))==null?void 0:y.value,f=p?new Date(`${p}T00:00:00Z`).toISOString():null;if(!t){_("Please select a project","error");return}if(!n){_("Please enter a title","error");return}const g=document.getElementById("btn-create-issue"),v=document.getElementById("btn-create-and-new");g&&(g.disabled=!0),v&&(v.disabled=!0);try{const k=await h.createIssue(t,{title:n,description:i||null,status:s,priority:o,issue_type:a,assignee_id:r,estimate:c,sprint_id:d,label_ids:_g(),due_date:f});_(`Created ${k.identifier}`,"success"),Aw(),C()==="issues"?Gt():C()==="my-issues"&&Fi(),e?(document.getElementById("create-issue-title").value="",document.getElementById("create-issue-description").value="",t$(),document.getElementById("create-issue-title").focus()):(H(),he(k.id))}catch(k){I("create issue",k)}finally{g&&(g.disabled=!1),v&&(v.disabled=!1)}}async function SE(){await ug({keepOpen:!1})}async function TE(){await ug({keepOpen:!0})}ae({"toggle-create-dropdown":(e,t,n)=>{EE(t.dropdownType,e,n)},"set-create-field":(e,t)=>{IE(t.field,t.value,t.label)},"create-issue-submit":()=>{SE()},"create-issue-and-new":()=>{TE()},"update-create-project":()=>{xE()},"apply-template":e=>{kE(e.target.value)},"toggle-create-options":()=>{$E()},"create-sub-issue-submit":(e,t)=>{_E(t.parentId,t.projectId)}});function Eo(e){if(!e||typeof e!="object")return!1;let t=!1;e.open_children&&e.open_children.message&&(_(e.open_children.message,"warning"),t=!0);const n=e.parent_prompt;return n&&n.id&&(LE(n,e.project_id),t=!0),t}function LE(e,t){const n=document.getElementById("modal-title"),i=document.getElementById("modal-content");!n||!i||(n.textContent=`Close ${e.identifier}?`,i.innerHTML=`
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
    `,G())}async function AE(e,t){try{const n=await h.updateIssue(e,{status:"done"});H(),_(`${t} closed`,"success"),Eo(n)}catch(n){I(`close ${t}`,n)}}ae({"parent-prompt-dismiss":()=>H(),"parent-prompt-close":(e,t)=>AE(t.parentId,t.identifier),"parent-prompt-add":(e,t)=>{H(),dg(t.parentId,t.projectId)}});function In(){const e=document.getElementById("status-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function ai(){const e=document.getElementById("priority-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function ri(){const e=document.getElementById("label-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function li(){const e=document.getElementById("exclude-label-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function vr(){const e=document.getElementById("group-by-select");return e?e.value:""}const pg=[{key:"status",label:"Status"},{key:"priority",label:"Priority"},{key:"type",label:"Type"},{key:"assignee",label:"Assignee"},{key:"sprint",label:"Sprint"},{key:"labels",label:"Labels"},{key:"exclude_labels",label:"Exclude Labels"}],gd=["done","canceled"],CE=eo,BE="all";function mg(e,t){return e.length===t.length&&t.every(n=>e.includes(n))}function Gi(e=In()){return e.length===0?"all":mg(e,eo)?"open":mg(e,gd)?"closed":null}function fg(e){var t,n,i;switch(e){case"status":{const s=Gi();return s==="all"?0:s?1:In().length}case"priority":return ai().length;case"type":return(t=document.getElementById("issue-type-filter"))!=null&&t.value?1:0;case"assignee":return(n=document.getElementById("assignee-filter"))!=null&&n.value?1:0;case"sprint":return(i=document.getElementById("sprint-filter"))!=null&&i.value?1:0;case"labels":return ri().length;case"exclude_labels":return li().length;default:return 0}}function hd(){let e=0;return pg.forEach(t=>{e+=fg(t.key)}),e}function gg(){var v,w,y,k,$,E;const e=new URLSearchParams,t=In(),n=ai(),i=ri(),s=li(),o=(v=document.getElementById("assignee-filter"))==null?void 0:v.value,a=Q()||"",r=(w=document.getElementById("sprint-filter"))==null?void 0:w.value,l=(y=document.getElementById("issue-type-filter"))==null?void 0:y.value,c=(k=document.getElementById("group-by-select"))==null?void 0:k.value,d=($=document.getElementById("sort-by-select"))==null?void 0:$.value,p=Gi(t);p==="all"?e.append("status",BE):p!=="open"&&t.forEach(L=>e.append("status",L)),n.forEach(L=>e.append("priority",L)),i.forEach(L=>e.append("label",L)),s.forEach(L=>e.append("exclude_label",L)),o&&e.set("assignee",o),a&&e.set("project",Ai(a)),r&&e.set("sprint",r),l&&e.set("issue_type",l),c&&e.set("groupBy",c),d&&d!=="created-desc"&&e.set("sort",d);const f=e.toString(),g=f?`/issues?${f}`:"/issues";history.replaceState({view:"issues"},"",g),Sw((E=A())==null?void 0:E.id,f)}function DE(e){var y;let t=new URLSearchParams(window.location.search);if(!["status","priority","label","exclude_label","assignee","sprint","issue_type","groupBy","sort","project"].some(k=>t.has(k))){const k=Iw((y=A())==null?void 0:y.id);if(k){t=new URLSearchParams(k);const $=`/issues?${t.toString()}`;history.replaceState({view:"issues"},"",$)}}const s=t.getAll("status"),o=document.getElementById("status-filter-dropdown");if(o&&(s.length>0||!o.dataset.statusApplied)){const k=s.length>0?s:CE;o.querySelectorAll('input[type="checkbox"]').forEach(E=>{E.checked=k.includes(E.value)}),o.dataset.statusApplied="true",hg()}const a=t.getAll("priority");if(a.length>0){const k=document.getElementById("priority-filter-dropdown");k&&(k.querySelectorAll('input[type="checkbox"]').forEach(E=>{E.checked=a.includes(E.value)}),vg())}const r=t.get("assignee");r&&ak(r);const l=no(t.get("project")),c=re();l&&(c.length?c.some(k=>k.id===l):_$(l))&&(e(!0),xt(l),e(!1));const d=t.get("sprint");if(d){const k=document.getElementById("sprint-filter");k&&(k.value=d)}const p=t.get("issue_type");if(p){const k=document.getElementById("issue-type-filter");k&&(k.value=p)}const f=t.getAll("label");if(f.length>0){const k=document.getElementById("label-filter-dropdown");k&&(k.querySelectorAll('input[type="checkbox"]').forEach(E=>{E.checked=f.includes(E.value)}),br())}const g=t.getAll("exclude_label");if(g.length>0){const k=document.getElementById("exclude-label-filter-dropdown");k&&(k.querySelectorAll('input[type="checkbox"]').forEach(E=>{E.checked=g.includes(E.value)}),yr())}const v=t.get("groupBy");if(v){const k=document.getElementById("group-by-select");k&&(k.value=v)}const w=t.get("sort");if(w){const k=document.getElementById("sort-by-select");k&&(k.value=w)}}function hg(){const e=In(),t=document.getElementById("status-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(!n)return;const i=Gi(e);i==="all"?n.textContent="All Statuses":i==="open"||i==="closed"?n.textContent=i==="open"?"Open":"Closed":e.length===1?n.textContent=Ke(e[0]):n.innerHTML=`${e.length} statuses<span class="multi-select-badge">${e.length}</span>`}function vg(){const e=ai(),t=document.getElementById("priority-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");n&&(e.length===0?n.textContent="All Priorities":e.length===1?n.textContent=qe(e[0]):n.innerHTML=`${e.length} priorities<span class="multi-select-badge">${e.length}</span>`)}function br(){var i,s;const e=ri(),t=document.getElementById("label-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(n)if(e.length===0)n.textContent="All Labels";else if(e.length===1){const o=t.querySelector(`input[value="${e[0]}"]`),a=((s=(i=o==null?void 0:o.closest("label"))==null?void 0:i.querySelector(".label-name"))==null?void 0:s.textContent)||"1 Label";n.textContent=a}else n.textContent=`${e.length} Labels`}function yr(){var i,s;const e=li(),t=document.getElementById("exclude-label-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(n)if(e.length===0)n.textContent="Exclude Labels";else if(e.length===1){const o=t.querySelector(`input[value="${e[0]}"]`),a=((s=(i=o==null?void 0:o.closest("label"))==null?void 0:i.querySelector(".label-name"))==null?void 0:s.textContent)||"1 Label";n.textContent=`Excl: ${a}`}else n.textContent=`Excl: ${e.length} Labels`}async function bg(){if(!A())return;let e;try{e=await h.getLabels(A().id)}catch(t){console.error("Failed to load labels for filter:",t);return}yg("label-filter-dropdown",e,"update-label-filter","clear-label-filter"),yg("exclude-label-filter-dropdown",e,"update-exclude-label-filter","clear-exclude-label-filter")}function yg(e,t,n,i){const s=document.getElementById(e);if(!s)return;const o=s.querySelector(".multi-select-options");o.innerHTML="",t.length===0?o.innerHTML='<div class="multi-select-empty">No labels available</div>':t.forEach(r=>{const l=document.createElement("label");l.className="multi-select-option",l.innerHTML=`
                <input type="checkbox" value="${r.id}" data-action="${n}">
                <span class="label-badge" style="background: ${oe(r.color)}; color: white; padding: 2px 6px; border-radius: 4px; font-size: 12px;">
                    <span class="label-name">${u(r.name)}</span>
                </span>
            `,o.appendChild(l)});const a=document.createElement("div");a.className="multi-select-actions",a.innerHTML=`<button type="button" class="btn btn-small" data-action="${i}">Clear</button>`,o.appendChild(a)}const wg=hc,ME=["task","bug","feature","chore","docs","tech_debt","refactor","epic"];let Ut=[],$g=Promise.resolve();const RE={status:"status",priority:"priority",type:"issue_type",assignee:"assignee_id",sprint:"sprint_id"};let zi=null;function jE(e){zi=e}function un(e){return zi==null?void 0:zi.get(e)}function wr(e){const t=document.querySelectorAll(`.issue-row[data-issue-id="${e}"]`);for(const n of t)if(!n.closest(".view.hidden"))return n;return t[0]||null}const PE={status:"status",priority:"priority",assignee_id:"assignee",estimate:"estimate",sprint_id:"sprint"};function kg(e,t){const n={ArrowDown:1,ArrowUp:-1,Home:"first",End:"last"}[e.key];if(n===void 0)return!1;const i=Array.from(t.querySelectorAll(".dropdown-option[data-action]"));if(i.length===0)return!1;e.preventDefault();const s=i.indexOf(document.activeElement);let o;return n==="first"?o=i[0]:n==="last"?o=i[i.length-1]:n===1?o=i[s<0?0:Math.min(i.length-1,s+1)]:o=i[s<0?i.length-1:Math.max(0,s-1)],o&&o.focus(),!0}function ci(){return!!document.querySelector(".inline-dropdown")}function _g(){return Ut}function Eg(e){Ut=e}async function vd(e,t,n,i){var p,f,g,v;e.preventDefault(),sn();const o=(i||e.currentTarget).getBoundingClientRect(),a=document.createElement("div");if(a.className="inline-dropdown",t==="status")a.innerHTML=`
            <div class="dropdown-header">Change status...</div>
            ${wg.map((w,y)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="status" data-value="${w}">
                    ${ut(w)}
                    <span>${Ke(w)}</span>
                    <span class="dropdown-shortcut">${y+1}</span>
                </button>
            `).join("")}
        `;else if(t==="priority")a.innerHTML=`
            <div class="dropdown-header">Change priority...</div>
            ${vc.map((w,y)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="priority" data-value="${w}">
                    ${wt(w)}
                    <span>${qe(w)}</span>
                    <span class="dropdown-shortcut">${y}</span>
                </button>
            `).join("")}
        `;else if(t==="type")a.innerHTML=`
            <div class="dropdown-header">Change type...</div>
            ${ME.map(w=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="issue_type" data-value="${w}">
                    <span class="issue-type-badge type-${w}">${We(w)}</span>
                </button>
            `).join("")}
        `;else if(t==="assignee"){const w=pe(),y=te().find($=>$.id===n)||Qe().find($=>$.id===n)||((w==null?void 0:w.id)===n?w:null)||un(n),k=lo({keepId:(y==null?void 0:y.assignee_id)||null});a.innerHTML=`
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
                    ${ft($,"avatar-small")}
                    <span>${za($,E)}</span>
                    ${L<9?`<span class="dropdown-shortcut">${L+1}</span>`:""}
                </button>
            `).join("")}
        `}else if(t==="estimate"){const w=document.querySelector(`.issue-row[data-issue-id="${n}"]`),y=(w==null?void 0:w.dataset.projectId)||((p=pe())==null?void 0:p.project_id),k=Ci(y);a.innerHTML=`
            <div class="dropdown-header">Set estimate...</div>
            ${k.map(($,E)=>`
                <button class="dropdown-option${$.value===0?" dropdown-option-zero-estimate":""}" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="estimate" data-value="${$.value}"${$.value===0?` title="${m(wc)}"`:""}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                    <span>${$.label}</span>
                    ${E<9&&$.value!==0?`<span class="dropdown-shortcut">${E}</span>`:""}
                </button>
            `).join("")}
        `}else if(t==="labels"){const w=te(),y=Qe(),k=pe(),$=w.find(x=>x.id===n)||y.find(x=>x.id===n)||un(n)||k,E=new Set((($==null?void 0:$.labels)||[]).map(x=>x.id));a.innerHTML='<div class="dropdown-header">Loading labels...</div>',a.classList.add("dropdown-positioning"),document.body.appendChild(a);const L=a.getBoundingClientRect();let q=o.bottom+4,F=o.left;F+L.width>window.innerWidth-8&&(F=o.right-L.width),q+L.height>window.innerHeight-8&&(q=o.top-L.height-4),a.style.top=`${q}px`,a.style.left=`${Math.max(8,F)}px`,Ys(a,{multiSelect:!0});let j=[];const ie=A();if(ie)try{j=await h.getLabels(ie.id)}catch(x){console.error("Failed to load labels:",x)}if(!a.parentNode)return;Ig(a,n,j,E);const Z=a.getBoundingClientRect();let S=o.bottom+4,U=o.left;U+Z.width>window.innerWidth-8&&(U=o.right-Z.width),S+Z.height>window.innerHeight-8&&(S=o.top-Z.height-4),a.style.top=`${S}px`,a.style.left=`${Math.max(8,U)}px`,a.classList.remove("dropdown-positioning");return}else if(t==="sprint"){const w=te(),y=Qe(),k=pe(),$=w.find(D=>D.id===n)||y.find(D=>D.id===n)||un(n)||k,E=($==null?void 0:$.project_id)||((f=document.querySelector(`.issue-row[data-issue-id="${n}"]`))==null?void 0:f.dataset.projectId);a.innerHTML='<div class="dropdown-header">Loading sprints...</div>',a.classList.add("dropdown-positioning"),document.body.appendChild(a);const L=a.getBoundingClientRect();let q=o.bottom+4,F=o.left;F+L.width>window.innerWidth-8&&(F=o.right-L.width),q+L.height>window.innerHeight-8&&(q=o.top-L.height-4),a.style.top=`${q}px`,a.style.left=`${Math.max(8,F)}px`,Ys(a);let j=[];if(E)try{j=await h.getSprints(E),oE(E,j)}catch(D){console.error("Failed to load sprints:",D)}if(!a.parentNode)return;const ie=j.filter(D=>D.status!=="completed"||D.id===($==null?void 0:$.sprint_id));a.innerHTML=`
            <div class="dropdown-header">Assign to sprint...</div>
            <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="sprint_id" data-value="__null__">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                <span>No Sprint</span>
                <span class="dropdown-shortcut">0</span>
            </button>
            ${ie.map((D,M)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="sprint_id" data-value="${m(D.id)}">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                    <span>${u(D.name)}${D.status==="active"?" (Active)":""}</span>
                    ${M<9?`<span class="dropdown-shortcut">${M+1}</span>`:""}
                </button>
            `).join("")}
        `;const Z=a.getBoundingClientRect();let S=o.bottom+4,U=o.left;U+Z.width>window.innerWidth-8&&(U=o.right-Z.width),S+Z.height>window.innerHeight-8&&(S=o.top-Z.height-4),a.style.top=`${S}px`,a.style.left=`${Math.max(8,U)}px`,a.classList.remove("dropdown-positioning");const x=D=>{const M=D.key;if(M==="Escape"||M==="Tab"){sn(),document.removeEventListener("keydown",x),Ws(null);return}if(kg(D,a))return;const me=parseInt(M);if(isNaN(me))return;const tt=a.querySelectorAll(".dropdown-option");let nt=!1;me===0?(Vi(n,"sprint_id",null),nt=!0):me>=1&&me<tt.length&&(tt[me].click(),nt=!0),nt&&(document.removeEventListener("keydown",x),Ws(null))};Ws(x),document.addEventListener("keydown",x),(g=a.querySelector(".dropdown-option[data-action]"))==null||g.focus();return}a.classList.add("dropdown-positioning"),document.body.appendChild(a);const r=a.getBoundingClientRect();let l=o.bottom+4,c=o.left;c+r.width>window.innerWidth-8&&(c=o.right-r.width),l+r.height>window.innerHeight-8&&(l=o.top-r.height-4),a.style.top=`${l}px`,a.style.left=`${Math.max(8,c)}px`,a.classList.remove("dropdown-positioning");const d=w=>{var E;const y=w.key;if(y==="Escape"||y==="Tab"){sn(),document.removeEventListener("keydown",d);return}if(kg(w,a))return;const k=parseInt(y);if(isNaN(k))return;let $=!1;if(t==="status"&&k>=1&&k<=6)Vi(n,"status",wg[k-1]),$=!0;else if(t==="priority"&&k>=0&&k<=4)Vi(n,"priority",vc[k]),$=!0;else if(t==="estimate"){const L=document.querySelector(`.issue-row[data-issue-id="${n}"]`),q=Ci((L==null?void 0:L.dataset.projectId)||((E=pe())==null?void 0:E.project_id));k>=0&&k<q.length&&q[k].value!==0&&(Vi(n,"estimate",q[k].value),$=!0)}$&&(document.removeEventListener("keydown",d),Ws(null))};Ws(d),document.addEventListener("keydown",d),(v=a.querySelector(".dropdown-option[data-action]"))==null||v.focus(),Ys(a)}function qE(e,t,n,i){vd(e,t,n,i)}function NE(e,t,n){$g=$g.then(()=>xg(e,t,n))}async function xg(e,t,n){const i=te(),s=Qe(),o=pe(),a=i.find(d=>d.id===e)||s.find(d=>d.id===e)||un(e)||o;if(!a)return;const r=(a.labels||[]).map(d=>d.id),l=r.indexOf(t);let c;if(l>=0?c=r.filter(d=>d!==t):c=[...r,t],n){const d=l<0;n.classList.toggle("selected",d),n.querySelector(".label-check").textContent=d?"✓":""}try{const d=await h.updateIssue(e,{label_ids:c}),p=d.labels||[],f=$=>({...$,labels:p,updated_at:d.updated_at??$.updated_at}),g=te();g.some($=>$.id===e)&&st(g.map($=>$.id===e?f($):$));const v=Qe();v.some($=>$.id===e)&&si(v.map($=>$.id===e?f($):$));const w=pe();(w==null?void 0:w.id)===e&&Li(f(w));const y=wr(e);if(y&&y.parentNode){const $=te().find(E=>E.id===e)||Qe().find(E=>E.id===e);$&&(y.outerHTML=di($))}const k=document.querySelector(".property-labels-btn");k&&(k.innerHTML=p.length>0?p.map($=>`
                    <span class="issue-label" style="background: ${oe($.color)}20; color: ${oe($.color)}">${u($.name)}</span>
                `).join(""):'<span class="text-muted">No Labels</span>')}catch(d){if(I("update labels",d),n){const p=l>=0;n.classList.toggle("selected",p),n.querySelector(".label-check").textContent=p?"✓":""}}}function Ig(e,t,n,i){e.dataset.dropdownType="labels",e.dataset.issueId=t,e.innerHTML=`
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
    `}async function Sg(e){const t=document.querySelector(`.inline-dropdown[data-dropdown-type="labels"][data-issue-id="${e}"]`),n=t==null?void 0:t.querySelector(".label-create-input"),i=A();if(!n||!i)return;const s=n.value.trim();if(s){n.disabled=!0;try{const o=await h.createLabel(i.id,{name:s}),a=await h.getLabels(i.id);Zs(a),o!=null&&o.id&&await xg(e,o.id,null);const r=te(),l=Qe(),c=pe(),d=r.find(f=>f.id===e)||l.find(f=>f.id===e)||un(e)||c,p=new Set(((d==null?void 0:d.labels)||[]).map(f=>f.id));t&&Ig(t,e,a,p),n.value=""}catch(o){I("create label",o)}finally{n.disabled=!1,n.focus()}}}function $r(){const e=document.getElementById("create-issue-labels-label");e&&(Ut.length===0?e.textContent="Labels":e.textContent=`Labels (${Ut.length})`)}function bd(e,{failed:t=!1}={}){const n=fc();e.dataset.dropdownType="create-labels",e.innerHTML=`
        <div class="dropdown-header">Labels</div>
        <div class="label-create-row">
            <input type="text" class="label-create-input" placeholder="New label..." data-action="create-issue-label-key">
            <button class="btn btn-small" data-action="create-label-for-create-issue">Add</button>
        </div>
        ${n.length===0?t?`<div class="dropdown-option dropdown-option-error" style="pointer-events: none"><span>Couldn't load labels</span></div>`:'<div class="dropdown-option" style="opacity: 0.5; pointer-events: none"><span>No labels available</span></div>':""}
        ${n.map(i=>{const s=Ut.includes(i.id);return`
                <button class="dropdown-option label-toggle ${s?"selected":""}" data-action="toggle-create-issue-label" data-label-id="${m(i.id)}">
                    <span class="label-check">${s?"✓":""}</span>
                    <span class="issue-label" style="background: ${oe(i.color)}20; color: ${oe(i.color)}">${u(i.name)}</span>
                </button>
            `}).join("")}
    `}function OE(e){const t=Ut.indexOf(e);t>=0?Ut.splice(t,1):Ut.push(e),pc(),$r();const n=document.querySelector('.inline-dropdown[data-dropdown-type="create-labels"]');n&&bd(n)}async function Tg(){const e=A();if(!e)return;const t=document.querySelector('.inline-dropdown[data-dropdown-type="create-labels"]'),n=t==null?void 0:t.querySelector(".label-create-input");if(!n)return;const i=n.value.trim();if(i){n.disabled=!0;try{const s=await h.createLabel(e.id,{name:i}),o=await h.getLabels(e.id);Zs(o),s!=null&&s.id&&!Ut.includes(s.id)&&(Ut.push(s.id),pc()),$r(),t&&bd(t),n.value=""}catch(s){I("create label",s)}finally{n.disabled=!1,n.focus()}}}async function Vi(e,t,n){var r;sn();const i=GE(e,t,n),s=KE(e,t),o=(r=uo(e))==null?void 0:r[t],a=Ag(e,t,()=>n);a&&yd(e,t,{focus:!0});try{const l={};l[t]=n;const c=await h.updateIssue(e,l);if(!c||!c.id)throw new Error("Invalid response from server");if(Eo(c),Lg(e,t,i)){const d={...c,...VE(e,t)};WE(e,{issue:d,myIssue:d,detail:d}),Wa(d),yd(e,t,{focus:!a})}}catch(l){if(I("update issue",l),Lg(e,t,i)){Ag(e,t,(d,p)=>d[t]===n?s[p]:d[t]);const c=uo(e);c&&c[t]===n&&Wa({...c,[t]:o}),yd(e,t,{focus:!1})}return}finally{zE(e,t,i)}if(_("Issue updated","success"),t==="status")try{const l=Q();if(l){const d=(await h.getSprints(l)).find(p=>p.status==="active");wd(d||null)}}catch{}}const HE=new Set(["sprint_id","status","priority","assignee_id","estimate","issue_type"]),Sn=new Map;function FE(e){const t=e&&Sn.get(e.id);if(!(t!=null&&t.size))return e;const n={...e};return t.forEach((i,s)=>{n[s]=i.value}),n}let UE=0;function GE(e,t,n){const i=++UE;return Sn.has(e)||Sn.set(e,new Map),Sn.get(e).set(t,{seq:i,value:n}),i}function Lg(e,t,n){var i,s;return((s=(i=Sn.get(e))==null?void 0:i.get(t))==null?void 0:s.seq)===n}function zE(e,t,n){var s;const i=Sn.get(e);((s=i==null?void 0:i.get(t))==null?void 0:s.seq)===n&&(i.delete(t),i.size===0&&Sn.delete(e))}function VE(e,t){var i;const n={};return(i=Sn.get(e))==null||i.forEach((s,o)=>{o!==t&&(n[o]=s.value)}),n}function KE(e,t){var i,s,o;const n=pe();return{issue:(i=te().find(a=>a.id===e))==null?void 0:i[t],myIssue:(s=Qe().find(a=>a.id===e))==null?void 0:s[t],detail:(n==null?void 0:n.id)===e?n[t]:void 0,extra:(o=un(e))==null?void 0:o[t]}}function Ag(e,t,n){const i=(c,d)=>({...c,[t]:n(c,d)});let s=!1;const o=te();o.some(c=>c.id===e)&&(s=!0,st(o.map(c=>c.id===e?i(c,"issue"):c)));const a=Qe();a.some(c=>c.id===e)&&(s=!0,si(a.map(c=>c.id===e?i(c,"myIssue"):c)));const r=pe();(r==null?void 0:r.id)===e&&(s=!0,Li(i(r,"detail")));const l=un(e);return l&&(s=!0,zi.set(i(l,"extra"))),s}function WE(e,t){var s;const n=te();t.issue&&n.some(o=>o.id===e)&&st(n.map(o=>o.id===e?t.issue:o));const i=Qe();t.myIssue&&i.some(o=>o.id===e)&&si(i.map(o=>o.id===e?t.myIssue:o)),t.detail&&((s=pe())==null?void 0:s.id)===e&&Li(t.detail),t.issue&&un(e)&&zi.set(t.issue)}function YE(e){return e==="estimate"||RE[vr()]===e}function QE(e,t,n,{focus:i}){var d;const s=wr(e);if(!s||!s.parentNode||!n)return;const o=s.contains(document.activeElement);if(s.closest("#issues-list")&&!s.closest(".view.hidden")&&YE(t)&&te().some(p=>p.id===e))yt();else if(t==="status"&&s.closest("#my-issues-list"))oi();else{const p=s.classList.contains("keyboard-selected");s.outerHTML=di(n),p&&((d=wr(e))==null||d.classList.add("keyboard-selected"))}if(!i&&!o)return;const r=wr(e),l=PE[t],c=l&&(r==null?void 0:r.querySelector(`[data-dropdown-type="${l}"]`));c&&c.focus({preventScroll:!0})}function yd(e,t,{focus:n}){const i=te().find(o=>o.id===e)||Qe().find(o=>o.id===e)||un(e);i&&Wa(i),QE(e,t,i,{focus:n});const s=pe();(s==null?void 0:s.id)===e&&HE.has(t)&&ZE(t,s)}function ZE(e,t){const n=document.getElementById("issue-detail-view");if(!n||n.classList.contains("hidden"))return;let i=e;e==="assignee_id"&&(i="assignee"),e==="sprint_id"&&(i="sprint"),e==="issue_type"&&(i="type");const s=n.querySelector(`.property-row[data-field="${i}"]`);if(!s)return;const o=s.querySelector(".property-value");if(o){if(e==="status")o.innerHTML=`
            ${ut(t.status)}
            <span>${Ke(t.status)}</span>
        `;else if(e==="priority")o.innerHTML=`
            ${wt(t.priority)}
            <span>${qe(t.priority)}</span>
        `;else if(e==="issue_type")o.innerHTML=`
            <span class="issue-type-badge type-${t.issue_type||"task"}">${We(t.issue_type)}</span>
        `;else if(e==="assignee_id"){const a=t.assignee_id?Ot(t.assignee_id):null,r=a?It(a):null;o.innerHTML=r?`${ft(a,"avatar-small")}<span>${u(r)}</span>`:'<span class="text-muted">Unassigned</span>'}else if(e==="sprint_id"){const a=f$(),r=t.sprint_id&&a?a.find(l=>l.id===t.sprint_id):null;o.innerHTML=`
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
            <span>${r?u(r.name):'<span class="text-muted">No Sprint</span>'}</span>
        `}else e==="estimate"&&(o.innerHTML=`
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            <span>${_n(t.estimate,t.project_id)}</span>
        `);o.classList.add("updated"),setTimeout(()=>o.classList.remove("updated"),500),o==null||o.focus()}}ae({"update-issue-field":(e,t)=>{e.type==="keydown"&&e.preventDefault();const n=t.value==="__null__"?null:t.value,i=t.field;i==="estimate"?Vi(t.issueId,i,n==="null"?null:Number(n)):Vi(t.issueId,i,n)},"toggle-issue-label":(e,t,n)=>{e.type==="keydown"&&e.preventDefault(),NE(t.issueId,t.labelId,n)},"create-label-from-dropdown":(e,t)=>{Sg(t.issueId)},"toggle-create-issue-label":(e,t)=>{OE(t.labelId)},"create-label-for-create-issue":()=>{Tg()},"label-create-key":(e,t)=>{e.key==="Enter"&&(e.preventDefault(),Sg(t.issueId))},"create-issue-label-key":e=>{e.key==="Enter"&&(e.preventDefault(),Tg())}});function kr(e){const n=document.getElementById(e).querySelector(".multi-select-options"),i=!n.classList.contains("hidden");document.querySelectorAll(".multi-select-options").forEach(s=>{s.classList.add("hidden")}),i||(n.classList.remove("hidden"),setTimeout(()=>{document.addEventListener("click",Cg)},0))}function Cg(e){e.target.closest(".multi-select-dropdown")||(document.querySelectorAll(".multi-select-options").forEach(t=>{t.classList.add("hidden")}),document.removeEventListener("click",Cg))}function XE(){const e=document.getElementById("filter-menu-dropdown"),t=document.getElementById("display-menu-dropdown");if(!e)return;t&&!t.classList.contains("hidden")&&t.classList.add("hidden"),!e.classList.contains("hidden")?(e.classList.add("hidden"),document.removeEventListener("click",Ki)):(e.classList.remove("hidden"),e.classList.remove("show-options"),Ze(),at(_m()),setTimeout(()=>{document.addEventListener("click",Ki)},0))}function JE(){const e=document.getElementById("display-menu-dropdown"),t=document.getElementById("filter-menu-dropdown");if(!e)return;t&&!t.classList.contains("hidden")&&t.classList.add("hidden"),!e.classList.contains("hidden")?(e.classList.add("hidden"),document.removeEventListener("click",Ki)):(e.classList.remove("hidden"),lx(),setTimeout(()=>{document.addEventListener("click",Ki)},0))}function Ki(e){const t=document.getElementById("filter-menu-dropdown"),n=document.getElementById("display-menu-dropdown"),i=e.composedPath(),s=document.querySelector(".filter-menu-container"),o=document.querySelector(".display-menu-container"),a=s&&i.includes(s),r=o&&i.includes(o);!a&&!r&&(t&&t.classList.add("hidden"),n&&n.classList.add("hidden"),document.removeEventListener("click",Ki))}function Wi(){const e=document.getElementById("filter-menu-dropdown"),t=document.getElementById("display-menu-dropdown");e&&e.classList.add("hidden"),t&&t.classList.add("hidden"),document.removeEventListener("click",Ki)}function Ze(){const e=document.getElementById("filter-menu-categories");if(!e)return;const t=Q();e.innerHTML=pg.map(n=>{const i=fg(n.key),s=_m()===n.key,o=n.key==="sprint"&&!t;return`
            <div class="filter-menu-category ${s?"active":""} ${o?"disabled":""}"
                 data-action="show-filter-category" data-category="${m(n.key)}" tabindex="-1">
                <span>${n.label}</span>
                ${i>0?`<span class="filter-menu-category-count">${i}</span>`:""}
                <span class="filter-menu-category-arrow">→</span>
            </div>
        `}).join("")}function at(e){o$(e),Ze();const t=document.getElementById("filter-menu-options");if(!t)return;switch(e){case"status":tx(t);break;case"priority":nx(t);break;case"type":ix(t);break;case"assignee":sx(t);break;case"sprint":ox(t);break;case"labels":ax(t);break;case"exclude_labels":rx(t);break}const n=t.querySelector(".filter-options-header");if(n){const i=document.createElement("button");i.type="button",i.className="filter-options-back",i.dataset.action="filter-menu-back",i.setAttribute("aria-label","Back to filter categories"),i.textContent="←",n.prepend(i)}}function ex(){const e=document.getElementById("filter-menu-dropdown");e&&e.classList.remove("show-options"),Ze()}function tx(e){const t=In(),n=[{value:"backlog",label:"Backlog",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-backlog"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>'},{value:"todo",label:"Todo",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-todo"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>'},{value:"in_progress",label:"In Progress",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-in-progress"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 0 12" fill="currentColor"/></svg>'},{value:"in_review",label:"In Review",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-in-review"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 6 6 6 6 0 0 1-6 6" fill="currentColor"/></svg>'},{value:"done",label:"Done",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-done"><circle cx="8" cy="8" r="6" fill="currentColor"/><path d="M5 8l2 2 4-4" stroke="var(--bg-primary)" stroke-width="1.5" fill="none"/></svg>'},{value:"canceled",label:"Canceled",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-canceled"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" stroke-width="1.5"/></svg>'}],i=Gi(t);let s=`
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
        `}),e.innerHTML=s}function nx(e){const t=ai(),n=[{value:"urgent",label:"Urgent",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="priority-urgent"><rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor"/><text x="8" y="11.5" text-anchor="middle" fill="var(--bg-primary)" font-size="10" font-weight="bold">!</text></svg>'},{value:"high",label:"High",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-high"><rect x="1" y="3" width="3" height="12" rx="1"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"medium",label:"Medium",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-medium"><rect x="1" y="6" width="3" height="9" rx="1" opacity="0.3"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"low",label:"Low",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-low"><rect x="1" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="6" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"no_priority",label:"No Priority",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="priority-none"><line x1="3" y1="8" x2="13" y2="8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/><line x1="3" y1="11" x2="13" y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/></svg>'}];let i=`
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
        `}),e.innerHTML=i}function ix(e){const t=document.getElementById("issue-type-filter"),n=(t==null?void 0:t.value)||"",i=[{value:"",label:"All Types"},{value:"task",label:"Task"},{value:"bug",label:"Bug"},{value:"feature",label:"Feature"},{value:"chore",label:"Chore"},{value:"docs",label:"Docs"},{value:"tech_debt",label:"Tech Debt"},{value:"refactor",label:"Refactor"},{value:"epic",label:"Epic"}];let s=`
        <div class="filter-options-header">
            <span class="filter-options-title">Type</span>
            ${n?'<button class="filter-options-clear" data-action="set-type-filter" data-value="">Clear</button>':""}
        </div>
    `;i.forEach(o=>{s+=`
            <label class="filter-option" data-action="set-type-filter" data-value="${m(o.value)}">
                <input type="radio" name="type-filter-radio" value="${o.value}" ${n===o.value?"checked":""}>
                <span class="filter-option-label">${o.label}</span>
            </label>
        `}),e.innerHTML=s}function sx(e){const t=document.getElementById("assignee-filter"),n=(t==null?void 0:t.value)||"";let i=`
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
    `;lo({keepId:n||null}).forEach(({assignee:s,indent:o})=>{i+=`
            <label class="filter-option" data-action="set-assignee-filter" data-value="${m(s.id)}">
                <input type="radio" name="assignee-filter-radio" value="${m(s.id)}" ${n===s.id?"checked":""}>
                <span class="filter-option-label">${za(s,o)}</span>
            </label>
        `}),e.innerHTML=i}function ox(e){if(!Q()){e.innerHTML=`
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
        `}),e.innerHTML=o}function ax(e){const t=ri(),n=document.getElementById("label-filter-dropdown"),i=(n==null?void 0:n.querySelectorAll('.multi-select-option input[type="checkbox"]'))||[];let s=`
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
            `}),e.innerHTML=s}function rx(e){const t=li(),n=document.getElementById("exclude-label-filter-dropdown"),i=(n==null?void 0:n.querySelectorAll('.multi-select-option input[type="checkbox"]'))||[];let s=`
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
            `}),e.innerHTML=s}function lx(){const e=document.getElementById("display-menu-dropdown");if(!e)return;const t=document.getElementById("sort-by-select"),n=document.getElementById("group-by-select"),i=(t==null?void 0:t.value)||"created-desc",s=(n==null?void 0:n.value)||"",o=[{value:"created-desc",label:"Newest"},{value:"created-asc",label:"Oldest"},{value:"updated-desc",label:"Recently Updated"},{value:"updated-asc",label:"Least Recently Updated"},{value:"priority-asc",label:"Priority ↑"},{value:"priority-desc",label:"Priority ↓"},{value:"title-asc",label:"Title A-Z"},{value:"title-desc",label:"Title Z-A"},{value:"random",label:"Random"}],a=[{value:"",label:"No grouping"},{value:"status",label:"Status"},{value:"priority",label:"Priority"},{value:"type",label:"Type"},{value:"assignee",label:"Assignee"},{value:"sprint",label:"Sprint"}];let r=`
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
    `;e.innerHTML=r}function Xe(){const e=document.getElementById("filter-chips-row");if(!e)return;const t=[],n=In();if(n.length>0){const d=Gi(n),p=d==="open"?"Open":d==="closed"?"Closed":n.map(f=>Ke(f)).join(", ");t.push({category:"status",label:"Status",value:p,clearAction:"clear-status-filter-new"})}const i=ai();if(i.length>0){const d=i.map(p=>qe(p)).join(", ");t.push({category:"priority",label:"Priority",value:d,clearAction:"clear-priority-filter-new"})}const s=document.getElementById("issue-type-filter");if(s!=null&&s.value){const d=s.options[s.selectedIndex];t.push({category:"type",label:"Type",value:d?d.text:s.value,clearAction:"clear-type-filter"})}const o=document.getElementById("assignee-filter");if(o!=null&&o.value){let d;o.value==="me"?d="Me":o.value==="unassigned"?d="Unassigned":d=It(Ot(o.value))||"Unknown",t.push({category:"assignee",label:"Assignee",value:d,clearAction:"clear-assignee-filter"})}const a=document.getElementById("sprint-filter");if(a!=null&&a.value){const d=a.options[a.selectedIndex];t.push({category:"sprint",label:"Sprint",value:(d==null?void 0:d.text)||a.value,clearAction:"clear-sprint-filter"})}const r=ri();if(r.length>0){const d=document.getElementById("label-filter-dropdown"),p=r.map(f=>{var w;const g=d==null?void 0:d.querySelector(`input[value="${f}"]`),v=(w=g==null?void 0:g.closest("label"))==null?void 0:w.querySelector(".label-name");return(v==null?void 0:v.textContent)||"Label"}).join(", ");t.push({category:"labels",label:"Labels",value:p,clearAction:"clear-label-filter-new"})}const l=li();if(l.length>0){const d=document.getElementById("exclude-label-filter-dropdown"),p=l.map(f=>{var w;const g=d==null?void 0:d.querySelector(`input[value="${f}"]`),v=(w=g==null?void 0:g.closest("label"))==null?void 0:w.querySelector(".label-name");return(v==null?void 0:v.textContent)||"Label"}).join(", ");t.push({category:"labels",label:"Excluded Labels",value:p,clearAction:"clear-exclude-label-filter-new"})}if(t.length===0){e.classList.add("hidden"),e.innerHTML="";return}e.classList.remove("hidden");let c=t.map(d=>`
        <span class="filter-chip" title="${m(d.label)}: ${m(d.value)}">
            <span class="filter-chip-label">${d.label}:</span>
            <span class="filter-chip-value">${u(d.value)}</span>
            <button class="filter-chip-remove" data-action="${d.clearAction}" title="Remove filter">×</button>
        </span>
    `).join("");t.length>1&&(c+='<button class="filter-chips-clear-all" data-action="clear-all-filters">Clear all</button>'),e.innerHTML=c}function Je(){const e=document.getElementById("filter-count-badge");if(!e)return;const t=hd();t===0?e.classList.add("hidden"):(e.textContent=t,e.classList.remove("hidden"))}async function Bg(){const e=document.getElementById("sprint-filter");if(!e)return;const t=Q(),n=e.value;if(!t){e.innerHTML='<option value="">All Sprints</option>',e.value="",wd(null);return}let i=`
        <option value="">All Sprints</option>
        <option value="no_sprint">No Sprint</option>
    `;try{const s=await h.getSprints(t),o=s.find(a=>a.status==="active");o&&(i+=`<option value="current">Current Sprint (${u(o.name)})</option>`),Yf(t,o==null?void 0:o.id),wd(o||null),s.forEach(a=>{const r=a.status==="active"?" (Active)":a.status==="completed"?" (Done)":"";i+=`<option value="${a.id}">${u(a.name)}${r}</option>`})}catch(s){console.error("Failed to load sprints:",s)}e.innerHTML=i,n&&Array.from(e.options).some(o=>o.value===n)&&(e.value=n)}function wd(e){const t=document.getElementById("sprint-budget-bar");if(!t)return;if(!e){t.classList.add("hidden");return}const n=e.points_spent||0,i=e.budget;if(i==null){t.classList.remove("hidden","arrears"),t.innerHTML=`
            <span class="budget-label">${u(e.name)}</span>
            <span class="budget-text">${n} points spent (no budget)</span>
        `;return}const s=i>0?Math.min(n/i*100,100):0,o=n>i,a=s>=80&&!o,r=o?"budget-over":a?"budget-warning":"";t.classList.remove("hidden"),t.classList.toggle("arrears",o),t.innerHTML=`
        <span class="budget-label">${u(e.name)}</span>
        <div class="budget-progress">
            <div class="budget-progress-fill ${r}" style="width: ${s}%"></div>
        </div>
        <span class="budget-text">${n} / ${i} points</span>
        ${o?'<span class="arrears-badge">In Arrears</span>':""}
    `}function cx(){const e=document.getElementById("issues-list");e.innerHTML=Array(5).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge"></div>
                </div>
            </div>
        </div>
    `).join("")}let Dg=!1;gt(e=>{if(e!=="currentProject"||C()!=="issues"||Dg)return;const t=document.getElementById("sprint-filter");t&&(t.value=""),Promise.all([Bg(),bg()]).then(()=>{const n=document.getElementById("label-filter-dropdown");n==null||n.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=!1});const i=document.getElementById("exclude-label-filter-dropdown");i==null||i.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=!1}),br(),yr(),dt(),Xe(),Je()}).catch(n=>{console.error("Failed to update filters on project switch:",n),dt(),Xe(),Je()})});function dx(){DE(e=>{Dg=e})}function _r(){hg(),dt(),Xe(),Je()}function Er(){const e=document.getElementById("status-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),_r()}function $d(){vg(),dt(),Xe(),Je()}function kd(){const e=document.getElementById("priority-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),$d()}function _d(){br(),dt(),Xe(),Je()}function xr(){const e=document.getElementById("label-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),_d()}function Ed(){yr(),dt(),Xe(),Je()}function Ir(){const e=document.getElementById("exclude-label-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),Ed()}function ux(e){return e.replace(/\\/g,"\\\\").replace(/"/g,'\\"')}function Mg(e,t){if(e.length===0)return[];const n=document.getElementById(t);return e.map(i=>{var s,o,a;return(a=(o=(s=n==null?void 0:n.querySelector(`input[value="${ux(i)}"]`))==null?void 0:s.closest("label"))==null?void 0:o.querySelector(".label-name"))==null?void 0:a.textContent}).filter(Boolean)}let xo=0;function Io(e){const t=document.getElementById("issues-hidden-closed-hint");if(t){if(!e){t.classList.add("hidden"),t.innerHTML="";return}t.innerHTML=`<span>${e} closed match${e===1?"":"es"} hidden by the Open filter</span> · <button type="button" class="btn-link" data-action="show-all-statuses">Show all statuses</button>`,t.classList.remove("hidden")}}function Rg(){var t,n,i,s,o,a;const e=new URLSearchParams(window.location.search);return JSON.stringify({team:((t=A())==null?void 0:t.id)||"",project:Q()||"",status:[...In()].sort(),priority:[...ai()].sort(),assignee:((n=document.getElementById("assignee-filter"))==null?void 0:n.value)||"",type:((i=document.getElementById("issue-type-filter"))==null?void 0:i.value)||"",sort:((s=document.getElementById("sort-by-select"))==null?void 0:s.value)||"",sprint:e.get("sprint")||"",label:e.getAll("label").sort(),excludeLabel:e.getAll("exclude_label").sort(),search:((a=(o=document.getElementById("issue-search"))==null?void 0:o.value)==null?void 0:a.trim())||""})}let Tn=null;function px(){document.querySelectorAll("#issues-list .keyboard-selected").forEach(e=>e.classList.remove("keyboard-selected"))}function Yi(e){var t;(t=document.getElementById("issues-list"))==null||t.classList.toggle("is-refreshing",!!e)}function jg(e,t){Yi(!1),Ya(e),st(t),C()==="issues"&&Pt(t),yt(),Tn=e,Io(yk(e).hiddenClosed||0)}function mx(e,t,{loading:n}){Ya(null),st(t),C()==="issues"&&Pt(t),yt(),Yi(n),Tn=e,Io(0)}function Pg(){Ya(null),Tn=null,Yi(!1),cx(),Io(0)}function fx(){const e=document.getElementById("issues-list");Io(0),e!=null&&e.querySelector(".issue-row")?Yi(!0):Pg()}function gx(){const e=xk(Rg()),t=e?uf(e):null;return t?(Wn(-1),jg(e,t),!0):(Pg(),!1)}function hx(e,t,n,i=()=>!0){if(!Array.isArray(t))return t;const s=new Map(e.map(c=>[c.id,c])),o=new Set(t.map(c=>c.id)),a=new Set(t.filter(c=>!n.has(c.id)).map(c=>c.title)),r=e.filter(c=>!n.has(c.id)&&!o.has(c.id)&&!(c._isOptimistic&&a.has(c.title))&&(c._isOptimistic||i(c))),l=[];for(const c of t){const d=s.get(c.id);if(!d&&n.has(c.id))continue;const p=d&&pf(d.updated_at,c.updated_at)?d:c;l.push(FE(p))}return r.length?[...r,...l]:l}async function Gt(){var y,k,$,E,L,q,F;Wn(-1),px();const e=++xo;if(!A())return;const t=Q()||"",n=In(),i=ai(),s=(y=document.getElementById("assignee-filter"))==null?void 0:y.value,o=($=(k=document.getElementById("issue-search"))==null?void 0:k.value)==null?void 0:$.trim();if(!t&&re().length===0){Tn=null,document.getElementById("issues-list").innerHTML=W({icon:K.projects,heading:"No projects yet",description:"Create a project first to add issues",cta:{label:"Create project",action:"showCreateProjectModal"}});return}const a=Rg(),r={limit:1e3},l=((E=document.getElementById("sort-by-select"))==null?void 0:E.value)||"created-desc",[c,d]=l.includes("-")?l.split("-"):[l,null];r.sort_by=c,d&&(r.order=d),n.length>0&&(r.status=n),i.length>0&&(r.priority=i),s&&(s==="me"?r.assignee_id=(L=J())==null?void 0:L.id:r.assignee_id=s);const p=(q=document.getElementById("sprint-filter"))==null?void 0:q.value;if(p)if(p==="current"){if(t){const j=aE(t);if(j!==void 0)j&&(r.sprint_id=j);else try{const Z=(await h.getSprints(t)).find(S=>S.status==="active");Yf(t,Z==null?void 0:Z.id),Z&&(r.sprint_id=Z.id)}catch(ie){console.error("Failed to resolve current sprint:",ie)}}}else r.sprint_id=p;const f=(F=document.getElementById("issue-type-filter"))==null?void 0:F.value;f&&(r.issue_type=f),o&&o.length>=1?r.search=o:r.fields="list";let g=!1,v=!1,w=null;try{const j=Mg(ri(),"label-filter-dropdown");j.length>0&&(r.label=j,r.label_match="any");const ie=Mg(li(),"exclude-label-filter-dropdown");ie.length>0&&(r.exclude_label=ie),t&&(r.project_id=t);const Z=t||`team:${A().id}`;w=cf({...r,scope:Z});const S=uf(w);if(S)g=!0,Tn===w&&Ek()===w&&hf(te(),S)||jg(w,S);else{const ce=Ck({...r,scope:Z});ce&&(ce.complete||ce.rows.length>0)?(v=!0,mx(w,ce.rows,{loading:!ce.complete})):fx()}const U=ce=>t?h.getIssues(ce):re().length>0?h.getTeamIssues(A().id,ce):Promise.resolve(void 0),x=r.search&&Gi(n)==="open"?U({...r,status:gd}).then(ce=>Array.isArray(ce)?ce.length:0).catch(ce=>(console.error("Failed to count closed search matches:",ce),0)):Promise.resolve(0),D=new Set(te().map(ce=>ce.id)),M=await U(r);if(mf(w,M),e!==xo)return;ff(a,w);const me=(g||v)&&Tn===w,tt=me?hx(te(),M,D,yf(r)):M,nt=me&&hf(te(),tt);Ya(w),st(tt),C()==="issues"&&Pt(Array.isArray(tt)?tt.filter(ce=>!ce._isOptimistic):tt);const _t=[...new Set(tt.map(ce=>ce.project_id).filter(Boolean))],vn=Object.keys(pr()).length;if(await Wf(_t),e!==xo)return;const Qt=Object.keys(pr()).length!==vn;(!nt||Qt)&&yt(),Tn=w,Yi(!1);const de=await x;if($k(w,{hiddenClosed:de}),e!==xo)return;Io(de)}catch(j){if(e!==xo)return;Yi(!1);const ie=(j==null?void 0:j.status)===403||(j==null?void 0:j.status)===404;if(g&&!ie){I("refresh issues",j);return}ie&&w&&kk(w),Tn=null;const Z=document.getElementById("issues-list");Z&&(Z.innerHTML=W({icon:K.issues,heading:"Failed to load issues",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-issues"},variant:"error"})),I("load issues",j)}}function vx(){clearTimeout(d$()),u$(setTimeout(()=>{Gt()},300))}function dt(){gg(),Gt()}async function qg(){if(gg(),vr()==="sprint"){const e=te(),t=[...new Set(e.map(n=>n.project_id))];await Wf(t)}yt()}function bx(){Xe(),Je()}function yx(e){const t=e==="open"?eo:e==="closed"?gd:[],n=document.getElementById("status-filter-dropdown");if(!n)return;n.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=t.includes(s.value)}),_r(),Ze(),at("status")}function wx(e,t){const n=document.getElementById("status-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,_r()),Ze(),at("status")}function $x(){Er(),Ze(),at("status"),Xe(),Je()}function kx(e,t){const n=document.getElementById("priority-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,$d()),Ze(),at("priority")}function _x(){kd(),Ze(),at("priority"),Xe(),Je()}function Ng(e){const t=document.getElementById("issue-type-filter");t&&(t.value=e,dt()),Ze(),at("type"),Xe(),Je(),Wi()}function Ex(){Ng("")}function Og(e){const t=document.getElementById("assignee-filter");t&&(t.value=e,dt()),Ze(),at("assignee"),Xe(),Je(),Wi()}function xx(){Og("")}function Hg(e){const t=document.getElementById("sprint-filter");t&&(t.value=e,dt()),Ze(),at("sprint"),Xe(),Je(),Wi()}function Ix(){Hg("")}function Sx(e,t){const n=document.getElementById("label-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,_d()),Ze(),at("labels")}function Tx(){xr(),Ze(),at("labels"),Xe(),Je()}function Lx(e,t){const n=document.getElementById("exclude-label-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,Ed()),Ze(),at("exclude_labels")}function Ax(){Ir(),Ze(),at("exclude_labels"),Xe(),Je()}function Cx(e){const t=document.getElementById("sort-by-select");t&&(t.value=e,Gt()),Wi()}function Bx(e){const t=document.getElementById("group-by-select");t&&(t.value=e,qg()),Wi()}function Dx(){Er(),kd();const e=document.getElementById("issue-type-filter");e&&(e.value="");const t=document.getElementById("assignee-filter");t&&(t.value="");const n=document.getElementById("sprint-filter");n&&(n.value="");const i=document.getElementById("issue-search");i&&(i.value=""),xr(),Ir(),dt(),Xe(),Je()}ae({"update-label-filter":()=>_d(),"clear-label-filter":()=>xr(),"update-exclude-label-filter":()=>Ed(),"clear-exclude-label-filter":()=>Ir(),"show-filter-category":(e,t)=>{var n,i;at(t.category),(n=document.getElementById("filter-menu-dropdown"))==null||n.classList.add("show-options"),(i=document.querySelector("#filter-menu-options .filter-options-back"))==null||i.focus()},"filter-menu-back":()=>{ex();const e=document.getElementById("filter-menu-categories"),t=(e==null?void 0:e.querySelector(".filter-menu-category.active"))||(e==null?void 0:e.querySelector(".filter-menu-category"));t==null||t.focus()},"clear-status-filter-new":()=>$x(),"set-status-preset":(e,t)=>yx(t.value),"show-all-statuses":()=>Er(),"toggle-status-option":(e,t)=>wx(t.filterValue,e),"clear-priority-filter-new":()=>_x(),"toggle-priority-option":(e,t)=>kx(t.filterValue,e),"set-type-filter":(e,t)=>Ng(t.value),"clear-type-filter":()=>Ex(),"set-assignee-filter":(e,t)=>Og(t.value),"clear-assignee-filter":()=>xx(),"set-sprint-filter":(e,t)=>Hg(t.value),"clear-sprint-filter":()=>Ix(),"clear-label-filter-new":()=>Tx(),"toggle-label-option":(e,t)=>Sx(t.filterValue,e),"clear-exclude-label-filter-new":()=>Ax(),"toggle-exclude-label-option":(e,t)=>Lx(t.filterValue,e),"set-sort":(e,t)=>Cx(t.value),"set-group-by":(e,t)=>Bx(t.value),"clear-all-filters":()=>Dx(),"retry-load-issues":()=>Gt()});const Fg=["task","bug","feature","chore","docs","tech_debt","refactor","epic"];function Ln(e){return e.reduce((t,n)=>t+(n.estimate||0),0)}function Qi(e){const t=Ln(e);return`<div class="issue-list-summary">${e.length} issues · ${t}pt</div>`}const Mx=60,Rx=150;let et=[],So=1/0,An=null,Sr=null,To=null;const Tr=new Map;let Zi=null,Lr=[],Lo=null;const Ug=e=>{var t;return`${((t=J())==null?void 0:t.id)??""}|${e}`},jx=24;function Px(){const e=typeof window.scrollY=="number"?window.scrollY:0,t=window.innerHeight||0;return Math.max(Mx,Math.ceil((e+2*t)/jx))}function Cn(e,t){if(e!==null&&(Zi!=null&&Zi.has(String(e))))return Lr.push({groupKey:e,ids:t.map(i=>i.id)}),"";const n=t.slice(0,Math.max(0,So));return So-=n.length,n.length<t.length&&et.push({groupKey:e,ids:t.slice(n.length).map(i=>i.id)}),n.map(i=>di(i)).join("")}function Gg(e,t){if(t===null)return e;const n=Array.prototype.find.call(e.querySelectorAll(".issue-group"),i=>i.dataset.group===String(t));return(n==null?void 0:n.querySelector(".issue-group-content"))||null}function zg(){clearTimeout(An),An=null,Id++,et=[],Sr=null,Lo=null,To=null}function xd(e=1/0){if(et.length===0)return;const t=document.getElementById("issues-list");if(!t||!(To!=null&&To.isConnected)){zg();return}const n=new Map(te().map(s=>[s.id,s]));let i=e;for(;et.length>0&&i>0;){const s=et[0],o=s.ids.slice(0,i),a=Gg(t,s.groupKey),r=o.map(l=>n.get(l)).filter(Boolean).map(l=>di(l)).join("");a==null||a.insertAdjacentHTML("beforeend",r),i-=o.length,o.length===s.ids.length?et.shift():s.ids=s.ids.slice(o.length)}if(Lo){const s=Lo;Ar(t,s.issueId)&&(Lo=null,Qg(t,s))}if(et.length===0){clearTimeout(An),An=null;const s=Sr;Sr=null,s&&!t.querySelector(".issue-row.keyboard-selected")&&Vg(s)}}const qx=e=>typeof requestAnimationFrame=="function"?requestAnimationFrame(()=>{An=setTimeout(e,0)}):An=setTimeout(e,16);let Id=0;function Nx(){if(clearTimeout(An),et.length===0)return;const e=++Id;qx(function t(){e===Id&&(xd(Rx),et.length>0&&(An=setTimeout(t,0)))})}function yt(){var d,p;const e=document.getElementById("issues-list");if(!e)return;const t=e.querySelector(".issue-row.keyboard-selected"),n=t==null?void 0:t.dataset.issueId,i=Yx(e),s=f=>{var g;return((g=f==null?void 0:f.closest(".issue-group"))==null?void 0:g.dataset.group)??null},o=[[n,s(t)],[i==null?void 0:i.issueId,s(i==null?void 0:i.row)]];e.classList.add("issue-list-linear"),zg(),So=Px();const a=te();if(a.length===0){const f=(p=(d=document.getElementById("issue-search"))==null?void 0:d.value)==null?void 0:p.trim(),g=hd()>0,v=f&&f.length>=2;if(g||v){const w=hd(),y=[];v&&y.push(`search "${f}"`),g&&y.push(`${w} active filter${w>1?"s":""}`),e.innerHTML=W({icon:K.issues,heading:"No matching issues",description:`No issues match your ${y.join(" and ")}`,cta:{label:"Clear all",action:"clear-all-filters"}})}else e.innerHTML=W({icon:K.issues,heading:"No issues found",description:"Create your first issue to get started",cta:{label:"Create issue",action:"showCreateIssueModal"}});Wn(-1),So=1/0;return}const r=vr();Zi=Tr.get(Ug(r))||null,Lr=[],r==="status"?Ox(e,a):r==="priority"?Hx(e,a):r==="type"?Fx(e,a):r==="assignee"?Ux(e,a):r==="sprint"?Gx(e,a):e.innerHTML=Qi(a)+Cn(null,a),So=1/0,To=e.firstElementChild,et.push(...Lr),Lr=[];const l=Zi;Zi=null,l!=null&&l.size&&(e.querySelectorAll(".issue-group").forEach(f=>{l.has(f.dataset.group)&&Wg(f,!0)}),o.forEach(([f,g])=>{f&&Wx(f,e,g)})),i&&(Ar(e,i.issueId)?Qg(e,i):et.length>0&&(Lo=i));const c=!!n&&Array.prototype.some.call(e.querySelectorAll(".issue-row"),f=>f.dataset.issueId===n);n&&et.length>0&&!c?Sr=n:Vg(n),Nx()}function Vg(e){const t=Em();if(t<0)return;const n=document.querySelectorAll(Ra);if(n.length===0){Wn(-1);return}let i=e?Array.prototype.findIndex.call(n,s=>s.dataset.issueId===e):-1;i<0&&(i=Math.min(t,n.length-1)),Wn(i),n[i].classList.add("keyboard-selected")}function Ox(e,t){const n={};hc.forEach(s=>n[s]=[]),t.forEach(s=>{n[s.status]&&n[s.status].push(s)});let i=Qi(t);hc.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${ut(s)}</span>
                    <span class="group-title">${Ke(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${Ln(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Cn(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function Hx(e,t){const n={};Lm.forEach(s=>n[s]=[]),t.forEach(s=>{n[s.priority]&&n[s.priority].push(s)});let i=Qi(t);Lm.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${wt(s)}</span>
                    <span class="group-title">${qe(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${Ln(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Cn(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function Fx(e,t){const n={};Fg.forEach(s=>n[s]=[]),t.forEach(s=>{const o=s.issue_type||"task";n[o]&&n[o].push(s)});let i=Qi(t);Fg.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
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
        `)}),e.innerHTML=i}function Ux(e,t){const n={},i="__unassigned__";n[i]=[];const s=lo({includeIdle:!0});s.forEach(({assignee:a})=>{n[a.id]=[]}),t.forEach(a=>{a.assignee_id&&n[a.assignee_id]?n[a.assignee_id].push(a):n[i].push(a)});let o=Qi(t);n[i].length>0&&(o+=`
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
        `),s.forEach(({assignee:a})=>{const r=n[a.id];if(!r||r.length===0)return;const l=It(a)||"Unknown",c=a.is_agent?a.parent_user_name?` (${a.parent_user_name})`:" (agent)":"";o+=`
            <div class="issue-group" data-group="${m(a.id)}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${m(a.id)}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${ft(a,"avatar-small")}</span>
                    <span class="group-title">${u(l)}${u(c)}</span>
                    <span class="group-count">${r.length}</span>
                    <span class="group-points">${Ln(r)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Cn(a.id,r)}
                </div>
            </div>
        `}),e.innerHTML=o}function Gx(e,t){const n="__no_sprint__",i={};i[n]=[];const s=[];t.forEach(l=>{l.sprint_id?(i[l.sprint_id]||(i[l.sprint_id]=[],s.push(l.sprint_id)),i[l.sprint_id].push(l)):i[n].push(l)});const o={active:0,planned:1,completed:2},a=pr();s.sort((l,c)=>{const d=a[l],p=a[c],f=d?o[d.status]??3:3,g=p?o[p.status]??3:3;return f-g});let r=Qi(t);s.forEach(l=>{const c=i[l];if(c.length===0)return;const d=a[l],p=d?d.name:l,f=d?d.status==="active"?" (Active)":d.status==="completed"?" (Done)":"":"",g=l.replace(/[^a-zA-Z0-9_-]/g,"_");r+=`
            <div class="issue-group" data-group="${g}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${g}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg></span>
                    <span class="group-title">${u(p)}${f}</span>
                    <span class="group-count">${c.length}</span>
                    <span class="group-points">${Ln(c)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Cn(g,c)}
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
        `),e.innerHTML=r}function Kg(e,t){return Array.prototype.find.call(e.querySelectorAll(".issue-group"),n=>n.dataset.group===String(t))||null}function Ar(e,t){return Array.prototype.find.call(e.querySelectorAll(".issue-row"),n=>n.dataset.issueId===t)||null}function zx(e,t){const n=Gg(e,t);if(!n)return;const i=new Map(te().map(s=>[s.id,s]));et=et.filter(s=>{if(String(s.groupKey)!==String(t))return!0;const o=s.ids.map(a=>i.get(a)).filter(Boolean).map(a=>di(a)).join("");return n.insertAdjacentHTML("beforeend",o),!1})}function Wg(e,t){var n;e.classList.toggle("collapsed",t),(n=e.querySelector(".issue-group-header"))==null||n.setAttribute("aria-expanded",String(!t))}function Vx(e,t){const n=Array.from(document.querySelectorAll(Ra)),i=e.querySelector(".issue-row.keyboard-selected");if(!i)return;let s=n.indexOf(i);s<0&&(i.classList.remove("keyboard-selected"),s=n.findIndex(o=>t.compareDocumentPosition(o)&Node.DOCUMENT_POSITION_FOLLOWING&&!t.contains(o)),s<0&&(s=n.length-1),s>=0&&n[s].classList.add("keyboard-selected")),Wn(s)}function Yg(e,t,n){Wg(t,n);const i=Ug(vr());Tr.has(i)||Tr.set(i,new Set);const s=Tr.get(i);n?s.add(t.dataset.group):(s.delete(t.dataset.group),zx(e,t.dataset.group)),Vx(e,t)}function Kx(e){const t=document.getElementById("issues-list"),n=t&&Kg(t,e);n&&Yg(t,n,!n.classList.contains("collapsed"))}function Wx(e,t=document.getElementById("issues-list"),n=void 0){var o;if(!e||!t)return;const i=et.find(a=>a.ids.includes(e)),s=i?i.groupKey===null?null:Kg(t,i.groupKey):(o=Ar(t,e))==null?void 0:o.closest(".issue-group");s!=null&&s.classList.contains("collapsed")&&(n!==void 0&&s.dataset.group===n||Yg(t,s,!1))}function Yx(e){var i;const t=document.activeElement;if(!t||t===e||!e.contains(t))return null;const n=t.closest(".issue-row");return n!=null&&n.dataset.issueId?{issueId:n.dataset.issueId,row:n,dropdownType:((i=t.dataset)==null?void 0:i.dropdownType)||null,isTitle:t.classList.contains("issue-title")}:null}function Qg(e,{issueId:t,dropdownType:n,isTitle:i}){if(e.contains(document.activeElement))return;const s=Ar(e,t);if(!s)return;const o=n?s.querySelector(`[data-dropdown-type="${n}"]`):i?s.querySelector(".issue-title"):s.querySelector("a[href], button");o==null||o.focus({preventScroll:!0})}function Zg(e,t){if(!e)return"";if(!t)return u(e);const n=e.toLowerCase().indexOf(t.toLowerCase());if(n===-1)return u(e);const i=e.slice(0,n),s=e.slice(n,n+t.length),o=e.slice(n+t.length);return`${u(i)}<mark class="search-match">${u(s)}</mark>${u(o)}`}function Qx(e,t,n=40){if(!e||!t)return null;const i=e.toLowerCase().indexOf(t.toLowerCase());if(i===-1)return null;const s=Math.max(0,i-n),o=Math.min(e.length,i+t.length+n),a=e.slice(s,o),r=Zg(a,t);return`${s>0?"…":""}${r}${o<e.length?"…":""}`}const Zx=new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric"});function di(e){var f,g,v;const t=e.assignee_id?Ot(e.assignee_id):null,n=t?It(t):null,i=new Date(e.created_at),s=Number.isNaN(i.getTime())?"":Zx.format(i),o=e.estimate!=null?_n(e.estimate,e.project_id):"",a=Ha(e.estimate,e.project_id),r=e.sprint_id?pr()[e.sprint_id]:null,l=r?r.name:null,c=(g=(f=document.getElementById("issue-search"))==null?void 0:f.value)==null?void 0:g.trim(),d=!!c&&((v=e.title)==null?void 0:v.toLowerCase().includes(c.toLowerCase())),p=c&&!d?Qx(e.description,c):null;return`
        <div class="issue-row" data-issue-id="${m(e.id)}" data-status="${e.status}" data-priority="${e.priority}" data-issue-type="${e.issue_type||"task"}" data-project-id="${m(e.project_id)}">
            <div class="issue-row-left">
                <button class="issue-icon-btn priority-btn" data-action="show-inline-dropdown" data-dropdown-type="priority" data-issue-id="${m(e.id)}" title="Priority: ${qe(e.priority)}">
                    ${wt(e.priority)}
                </button>
                <button class="issue-icon-btn status-btn" data-action="show-inline-dropdown" data-dropdown-type="status" data-issue-id="${m(e.id)}" title="Status: ${Ke(e.status)}">
                    ${ut(e.status)}
                </button>
                <span class="issue-identifier">${e.identifier}</span>
                <span class="issue-type-badge type-${e.issue_type||"task"}">${We(e.issue_type)}</span>
                <a class="issue-title" href="/issue/${encodeURIComponent(e.identifier)}" data-action="navigate-issue" data-issue-id="${m(e.id)}">${Zg(e.title,c)}${p?` <span class="issue-search-snippet" title="Matched in description">— ${p}</span>`:""}</a>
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
                    ${n?ft(t,"avatar-small"):'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>'}
                </button>
            </div>
        </div>
    `}function wt(e){const t={urgent:'<svg width="16" height="16" viewBox="0 0 16 16" class="priority-urgent"><rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor"/><text x="8" y="11.5" text-anchor="middle" fill="var(--bg-primary)" font-size="10" font-weight="bold">!</text></svg>',high:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-high"><rect x="1" y="3" width="3" height="12" rx="1"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',medium:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-medium"><rect x="1" y="6" width="3" height="9" rx="1" opacity="0.3"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',low:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-low"><rect x="1" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="6" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',no_priority:'<svg width="16" height="16" viewBox="0 0 16 16" class="priority-none"><line x1="3" y1="8" x2="13" y2="8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/><line x1="3" y1="11" x2="13" y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/></svg>'};return t[e]||t.no_priority}function ut(e){const t={backlog:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-backlog"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>',todo:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-todo"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',in_progress:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-progress"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 0 12" fill="currentColor"/></svg>',in_review:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-review"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 6 6 6 6 0 0 1-6 6" fill="currentColor"/></svg>',done:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-done"><circle cx="8" cy="8" r="6" fill="currentColor"/><path d="M5 8l2 2 4-4" stroke="var(--bg-primary)" stroke-width="1.5" fill="none"/></svg>',canceled:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-canceled"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" stroke-width="1.5"/></svg>'};return t[e]||t.backlog}ae({"toggle-group":(e,t)=>{if((e==null?void 0:e.type)==="keydown"){if(e.repeat)return;e.preventDefault()}Kx(t.group)},"show-inline-dropdown":(e,t,n)=>{vd(e,t.dropdownType,t.issueId,n)},"navigate-issue":(e,t)=>{e.metaKey||e.ctrlKey||e.shiftKey||e.button===1||(e.preventDefault(),he(t.issueId))}});const Ao=new Set(["image/png","image/jpeg","image/gif","image/webp"]),Sd={file:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',clip:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',remove:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>'},Co=new Map,Bn=new Map;function Td(e){for(const t of e||[])t&&zs.test(t.id)&&Co.set(t.id,t)}function Bo(e){return String(e||"").split(";")[0].trim().toLowerCase()}function Xg(e){let t=Bn.get(e);return t||(t={promise:null,url:null,type:null},Bn.set(e,t),t.promise=h.fetchAttachmentContent(e).then(n=>(t.type=Bo(n.type),Bn.get(e)===t&&Ao.has(t.type)&&(t.url=URL.createObjectURL(n)),t)),t.promise.catch(()=>{Bn.get(e)===t&&Bn.delete(e)})),t.promise}function Xx(e){const t=Bn.get(e);t!=null&&t.url&&URL.revokeObjectURL(t.url),Bn.delete(e)}function Jg(){for(const e of[...Bn.keys()])document.querySelector(`img[data-attachment-id="${e}"]`)||Xx(e)}function Jx(e){return`/api/attachments/${e}/content`}function eh(e,t){const n=document.createElement("a");return n.className="attachment-link",n.href=Jx(e),n.setAttribute("data-action","open-attachment"),n.setAttribute("data-attachment-ref",e),t&&n.setAttribute("data-filename",t),n.innerHTML=Sd.clip,n.append(` ${t||"Download attachment"}`),n}function eI(e,t){const n=document.createElement("span");n.className="attachment-unavailable";const i=(e==null?void 0:e.status)===410?"file no longer stored":(e==null?void 0:e.status)===404?"not found":"could not be loaded";return n.textContent=`${t||"Attachment"}: ${i}`,n}function Cr(e=document){var n;const t=e.querySelectorAll("img[data-attachment-id]:not([data-attachment-state])");for(const i of t){const s=i.getAttribute("data-attachment-id");if(!zs.test(s)){i.setAttribute("data-attachment-state","invalid");continue}const o=i.getAttribute("alt")||((n=Co.get(s))==null?void 0:n.filename)||"",a=Co.get(s);if(a&&!Ao.has(Bo(a.content_type))){i.replaceWith(eh(s,a.filename||o));continue}i.setAttribute("data-attachment-state","loading"),Xg(s).then(r=>{r.url?(i.src=r.url,i.setAttribute("data-attachment-state","loaded")):i.isConnected&&i.replaceWith(eh(s,o))},r=>{i.setAttribute("data-attachment-state","failed"),i.isConnected&&!i.closest(".attachment-thumb")&&i.replaceWith(eI(r,o))}).finally(Ad)}}let Ld=!1;function Ad(){Ld||(Ld=!0,queueMicrotask(()=>{Ld=!1,!(typeof document>"u")&&(Cr(document),Jg())}))}let Cd=null;function tI(){Cd||typeof MutationObserver>"u"||!document.body||(Cd=new MutationObserver(Ad),Cd.observe(document.body,{childList:!0,subtree:!0}),document.addEventListener("auxclick",yI),Ad())}async function th(e,t){try{const n=await h.fetchAttachmentContent(e),i=URL.createObjectURL(n),s=document.createElement("a");s.href=i,s.download=t||"attachment",s.rel="noopener",s.style.display="none",document.body.appendChild(s),s.click(),s.remove(),setTimeout(()=>URL.revokeObjectURL(i),1e4)}catch(n){I("download attachment",n)}}let Dn=null;function nI(){Dn==null||Dn.disconnect(),Dn=null;const e=document.getElementById("modal-overlay");!e||typeof MutationObserver>"u"||(Dn=new MutationObserver(()=>{var t;e.classList.contains("hidden")&&(Dn.disconnect(),Dn=null,(t=document.querySelector("#modal-content .attachment-viewer"))==null||t.remove(),Jg())}),Dn.observe(e,{attributes:!0,attributeFilter:["class"]}))}function iI(e,t){var n,i;document.getElementById("modal-title").textContent=t||"Attachment",document.getElementById("modal-content").innerHTML=`
        <figure class="attachment-viewer">
            <img data-attachment-id="${m(e)}" alt="${m(t||"")}">
            <figcaption class="attachment-viewer-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-action="download-attachment" data-attachment-id="${m(e)}" data-filename="${m(t||"")}">Download</button>
            </figcaption>
        </figure>`,(n=document.querySelector(".modal"))==null||n.classList.add("modal-wide"),G(),nI(),(i=document.querySelector("#modal-content .attachment-viewer-actions button"))==null||i.focus(),Cr(document.getElementById("modal-content"))}async function sI(e,{filename:t="",contentType:n=""}={}){if(!zs.test(e||""))return;const i=Co.get(e),s=t||(i==null?void 0:i.filename)||"";let o=Bo(n||(i==null?void 0:i.content_type));if(!o)try{o=(await Xg(e)).type}catch(a){I("open attachment",a);return}Ao.has(o)?iI(e,s):th(e,s)}let ne=null;function Bd(e){const t=Number(e)||0;return t<1024?`${t} B`:t<1024*1024?`${(t/1024).toFixed(t<10*1024?1:0)} KB`:`${(t/(1024*1024)).toFixed(1)} MB`}function oI(e,{userId:t,isAdmin:n}){return n!==!1||!!t&&e.uploader_id===t}function aI(e,t){const n=Ao.has(Bo(e.content_type)),i=e.filename||"attachment",s=[Bd(e.size),e.uploader_name||"Unknown",Ne(e.created_at)].filter(Boolean).map(u).join(" · ");return`
        <li class="attachment-item">
            <button type="button" class="attachment-open" data-action="open-attachment" data-attachment-id="${m(e.id)}" data-filename="${m(i)}" data-content-type="${m(e.content_type||"")}" title="${n?"View":"Download"} ${m(i)}">
                <span class="attachment-thumb">${n?`<img data-attachment-id="${m(e.id)}" alt="">`:Sd.file}</span>
                <span class="attachment-name">${u(i)}</span>
                <span class="attachment-meta">${s}</span>
            </button>
            ${oI(e,t)?`<button type="button" class="attachment-delete" data-action="delete-attachment" data-attachment-id="${m(e.id)}" data-filename="${m(i)}" title="Delete" aria-label="Delete ${m(i)}">${Sd.remove}</button>`:""}
        </li>`}const nh=10*1024*1024,rI=/^(image\/|video\/|audio\/|font\/)|^application\/(zip|gzip|x-gzip|x-tar|x-7z-compressed|x-rar-compressed|vnd\.rar|x-bzip2|x-xz|java-archive|vnd\.android\.package-archive|x-msdownload|wasm)$/,lI=2*1024*1024;function cI(e){const t=(e==null?void 0:e.name)||"file",n=Bo(e==null?void 0:e.type);return!e||e.size===0&&!n?`${t} is empty or a folder`:e.size>nh?`${t} is ${Bd(e.size)}; the limit is ${Bd(nh)}`:n&&!Ao.has(n)&&rI.test(n)?`${t} can't be attached: only PNG, JPEG, GIF, WebP, PDF or plain text`:null}const dI="Drop files here, or use Add. PNG, JPEG, GIF, WebP, PDF or text, up to 10 MB.";function ih(e,t){return e===null?'<p class="attachments-hint">Attachments could not be loaded.</p>':e.length?`<ul class="attachment-grid">${e.map(n=>aI(n,t)).join("")}</ul>`:`<p class="attachments-hint">${dI}</p>`}function uI(e,t,{userId:n=null,isAdmin:i=!1}={}){ne={issueId:e,attachments:t?[...t]:null,userId:n,isAdmin:i},Td(t||[]);const s=(t==null?void 0:t.length)||0;return`
        <section class="attachments${Array.isArray(t)&&!s?" is-empty":""}" id="issue-attachments" aria-label="Attachments" data-issue-id="${m(e)}">
            <div class="related-head">
                <h3 id="attachments-heading" tabindex="-1">Attachments <span class="section-count">${s||""}</span></h3>
                <label class="ticket-gate-text-btn attachments-add">
                    + Add
                    <input type="file" multiple class="sr-only" data-action="pick-attachments" data-issue-id="${m(e)}" aria-label="Attach files">
                </label>
            </div>
            <div class="attachments-status" role="status" aria-live="polite"></div>
            <div class="attachments-body">${ih(ne.attachments,{userId:n,isAdmin:i})}</div>
        </section>`}function Dd(e){const t=document.getElementById("issue-attachments");return t&&ne&&ne.issueId===e&&t.dataset.issueId===e?t:null}function Md(e,t){var i;const n=(i=Dd(e))==null?void 0:i.querySelector(".attachments-status");n&&(n.textContent=t)}function sh(e){const t=Dd(e);if(!t)return;const{attachments:n,userId:i,isAdmin:s}=ne;t.querySelector(".section-count").textContent=n!=null&&n.length?String(n.length):"",t.classList.toggle("is-empty",Array.isArray(n)&&n.length===0);const o=t.querySelector(".attachments-body");o.innerHTML=ih(n,{userId:i,isAdmin:s}),Cr(o)}function pI(){if(typeof crypto<"u"&&typeof crypto.randomUUID=="function")return crypto.randomUUID();const e=crypto.getRandomValues(new Uint8Array(16));e[6]=e[6]&15|64,e[8]=e[8]&63|128;const t=[...e].map(n=>n.toString(16).padStart(2,"0")).join("");return`${t.slice(0,8)}-${t.slice(8,12)}-${t.slice(12,16)}-${t.slice(16,20)}-${t.slice(20)}`}const mI=e=>new Promise(t=>setTimeout(t,e)),oh={inFlightRetryMs:1e3,inFlightTries:3},ah=e=>{var t;return((t=e==null?void 0:e.detail)==null?void 0:t.error_code)==="idempotency_in_flight"};async function fI(e,t){const n=pI(),i=()=>h.uploadAttachment(e,t,{idempotencyKey:n});try{return await i()}catch(s){if(!(s!=null&&s.isNetworkError)||t.size>lI)throw s}for(let s=1;;s++)try{return await i()}catch(o){if(!ah(o)||s>=oh.inFlightTries)throw o;await mI(oh.inFlightRetryMs)}}async function gI(e){try{const t=await h.getAttachments(e);return Td(t),(ne==null?void 0:ne.issueId)===e&&(ne.attachments=[...t]),t}catch{return null}}let rh=Promise.resolve();function lh(e,t){const n=[...t||[]],i=rh.then(()=>hI(e,n));return rh=i.catch(()=>0),i}async function hI(e,t){if(!t.length)return 0;let n=0,i=!1;for(const[s,o]of t.entries()){const a=cI(o);if(a){_(a,"error");continue}Md(e,t.length>1?`Uploading ${o.name} (${s+1} of ${t.length})…`:`Uploading ${o.name}…`);try{const r=await fI(e,o);n+=1,Td([r]),(ne==null?void 0:ne.issueId)===e&&ne.attachments&&(ne.attachments=[...ne.attachments.filter(l=>l.id!==r.id),r])}catch(r){r!=null&&r.isNetworkError||ah(r)?(i=!0,_(`${o.name} may not have been attached; the list shows what was`,"error")):I(`attach ${o.name}`,r)}}return(ne==null?void 0:ne.issueId)===e&&(i||n&&ne.attachments===null)&&await gI(e),sh(e),Md(e,n?n===1?"1 file attached":`${n} files attached`:""),n&&_(n===1?"File attached":`${n} files attached`,"success"),n}async function vI(e,t){if(!zs.test(e||"")||!confirm(`Delete ${t||"this attachment"}? Comments that show it will show it as missing.`))return!1;try{await h.deleteAttachment(e)}catch(a){return I("delete attachment",a),!1}Co.delete(e);const n=ne==null?void 0:ne.issueId,i=(ne==null?void 0:ne.attachments)||[],s=i.findIndex(a=>a.id===e);ne!=null&&ne.attachments&&(ne.attachments=i.filter(a=>a.id!==e)),sh(n);const o=Dd(n);if(o){const a=ne.attachments||[],r=a[Math.min(Math.max(s,0),a.length-1)],l=r?o.querySelector(`.attachment-open[data-attachment-id="${r.id}"]`):(o.classList.contains("is-empty")?document.querySelector('.sidebar-actions input[data-action="pick-attachments"]'):null)||o.querySelector("#attachments-heading");l==null||l.focus(),Md(n,`${t||"Attachment"} deleted`)}return _("Attachment deleted","success"),!0}function bI(e,t,n){if(!e)return;const i=r=>{var l;return Array.from(((l=r.dataTransfer)==null?void 0:l.types)||[]).includes("Files")},s=r=>{var l;return(l=document.getElementById("issue-attachments"))==null?void 0:l.classList.toggle("is-dragover",r)};e.addEventListener("dragover",r=>{i(r)&&(r.preventDefault(),r.dataTransfer&&(r.dataTransfer.dropEffect="copy"),s(!0))},{signal:n}),e.addEventListener("dragleave",r=>{r.relatedTarget&&e.contains(r.relatedTarget)||s(!1)},{signal:n}),e.addEventListener("drop",r=>{i(r)&&(r.preventDefault(),s(!1),lh(t,r.dataTransfer.files))},{signal:n});const o=new AbortController;n==null||n.addEventListener("abort",()=>o.abort(),{once:!0});const a=()=>e.isConnected&&!e.closest(".hidden");for(const r of["dragover","drop"])document.addEventListener(r,l=>{var c,d;if(!a()){o.abort();return}!i(l)||l.defaultPrevented||e.contains(l.target)||(d=(c=l.target)==null?void 0:c.closest)!=null&&d.call(c,'input[type="file"]')||(l.preventDefault(),l.dataTransfer&&(l.dataTransfer.dropEffect="none"),r==="drop"&&s(!1))},{signal:o.signal})}const Rd=(e,t)=>e.type==="click"||e.type==="keydown"&&t.tagName!=="A"&&t.tagName!=="BUTTON";function ch(e){sI(e.dataset.attachmentId||e.dataset.attachmentRef,{filename:e.dataset.filename||e.getAttribute("alt")||"",contentType:e.dataset.contentType||""})}function yI(e){var n,i;if(e.button!==1)return;const t=(i=(n=e.target)==null?void 0:n.closest)==null?void 0:i.call(n,'[data-action="open-attachment"]');t&&(e.preventDefault(),ch(t))}ae({"open-attachment":(e,t,n)=>{Rd(e,n)&&(e.preventDefault(),ch(n))},"download-attachment":(e,t,n)=>{Rd(e,n)&&th(t.attachmentId,t.filename)},"delete-attachment":(e,t,n)=>{Rd(e,n)&&vI(t.attachmentId,t.filename)},"pick-attachments":(e,t,n)=>{if(e.type!=="change")return;const i=[...n.files||[]];n.value="",lh(t.issueId,i)}});const Xi={check:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>',ring:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="12" cy="12" r="8"/></svg>',link:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>'};function Mn(e){return!!(e&&e.attestation&&!e.attestation.approved_at)}function Do(e){return!!(e&&e.approval_mode==="gate"&&!e.attestation)}function jd(e){const t=e&&e.last_rejection;return t&&!t.superseded_at?t:null}function Br(e){return Do(e)&&!!jd(e)}function Dr(e,{canAct:t=!1}={}){const n=e&&e.pending_rituals||[],i=e&&e.completed_rituals||[],s=[],o=[];for(const a of n)((Mn(a)||Do(a)&&!Br(a))&&t?s:o).push(a);return{needsYou:s,waiting:o,done:i,total:n.length+i.length}}function Pd(e,t,n){return e===1?t:n}function Mo(e){return Mn(e)?"Review":Br(e)?"Ask again for":Do(e)?"Sign off on":jd(e)?"Re-attest":"Attest"}function qd(e,t){return Mn(e)?"an admin":Do(e)&&!Br(e)?"a person":t||"the assignee"}function wI(e){return e&&e.trigger==="ticket_claim"?"needed to start":"needed to close"}function dh(e,t){return`<div class="ticket-gate-kicker">Waiting on ${u(e)}<span class="ticket-gate-when"> · ${wI(t)}</span></div>`}function uh(e){const t=e&&e.artifact_ref;if(!t||typeof t!="string")return"";if(/^https?:\/\//i.test(t))return`<a class="ticket-gate-artifact" href="${m(t)}" target="_blank" rel="noopener noreferrer">${Xi.link}${u(t.replace(/^https?:\/\//i,""))}</a>`;const n=`/document/${encodeURIComponent(t)}`;return`<a class="ticket-gate-artifact" href="${m(n)}" data-action="open-gate-document" data-document-id="${m(t)}">${Xi.link}Linked document</a>`}function ph(e){const t=e.attestation;return t?`
        <div class="ticket-gate-attestation">
            <div class="ticket-gate-by">${u(t.attested_by_name||"Someone")} attested ${u(Ne(t.attested_at))}</div>
            ${t.note?`<div class="ticket-gate-note markdown-body">${ht(t.note)}</div>`:""}
            ${uh(t)}
        </div>`:""}function mh(e){const t=u(e.rejected_by_name||"Someone"),n=e.rejected_at?` ${u(Ne(e.rejected_at))}`:"";return`${t} sent it back${n}: “${u(e.note||"")}”`}function Nd(e){const t=e&&e.last_rejection;return!t||!t.superseded_at||!Mn(e)?"":`<div class="ticket-gate-earlier">Sent back before: ${mh(t)}</div>`}const Ji=(e,t)=>`data-ritual-id="${m(e.id)}" data-issue-id="${m(t)}" data-ritual-name="${m(e.name)}"`;function $I(e,t){const n=`<button type="button" class="ticket-gate-text-btn" data-action="reject-ticket-ritual" ${Ji(e,t)}>Send back…</button>`;return Mn(e)?`
            <button type="button" class="btn btn-primary" data-action="approve-ticket-ritual" ${Ji(e,t)}>Approve</button>
            ${n}`:`
        <button type="button" class="btn btn-primary" data-action="complete-ticket-ritual" ${Ji(e,t)} data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Sign off</button>
        ${n}`}function kI(e,t,n){return Br(e)?n?`<button type="button" class="ticket-gate-text-btn" data-action="complete-ticket-ritual" ${Ji(e,t)} data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Sign off anyway</button>`:"":Mn(e)||Do(e)?"":e.note_required||e.artifact?`<button type="button" class="ticket-gate-text-btn" data-action="attest-ticket-ritual-modal" ${Ji(e,t)} data-ritual-prompt="${m(e.prompt||"")}" data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Attest it yourself…</button>`:`<button type="button" class="ticket-gate-text-btn" data-action="attest-ticket-ritual" ${Ji(e,t)}>Attest it yourself</button>`}function fh(e,t){if(e.length===0)return"";const[n,...i]=e,s=i.length?`, and ${i.length} more`:"";return`<div class="ticket-gate-then">${t}: ${u(Mo(n).toLowerCase())} <b>${u(n.name)}</b>${s}.</div>`}function Od(e,t){const{needsYou:n,waiting:i,done:s,total:o}=e,a=(l,c,d,p)=>`<li class="${c}"><span class="ticket-gate-li-ic">${l}</span><span class="ticket-gate-li-name">${u(d)}</span><span class="ticket-gate-li-who">${u(p)}</span></li>`,r=[...s.map(l=>{var c;return a(Xi.check,"done",l.name,(c=l.attestation)!=null&&c.attested_by_name?`by ${l.attestation.attested_by_name}`:"done")}),...n.map(l=>a(Xi.ring,"you",l.name,"waiting on you")),...i.map(l=>a(Xi.ring,"",l.name,`waiting on ${qd(l,t)}`))];return`
        <details class="ticket-gate-list">
            <summary>${s.length} of ${o} ${Pd(o,"ritual","rituals")} done</summary>
            <ul>${r.join("")}</ul>
        </details>`}function _I(e,{canAct:t=!1}={}){const{needsYou:n,waiting:i}=Dr(e,{canAct:t});return n[0]||i[0]||null}function EI(e,{canAct:t=!1,assigneeName:n=null}={}){const{needsYou:i,waiting:s,total:o}=Dr(e,{canAct:t});if(o===0)return"";const a=i[0]||s[0];return a?`Waiting on ${i.length?"you":qd(a,n)}: ${Mo(a).toLowerCase()} ${a.name}.`:`All ${o} ${Pd(o,"ritual","rituals")} done.`}function xI(e,t,{canAct:n=!1,assigneeName:i=null}={}){const s=Dr(e,{canAct:n}),{needsYou:o,waiting:a,total:r}=s;if(r===0)return"";if(o.length===0&&a.length===0)return`
            <section class="ticket-gate clear" aria-label="Rituals" tabindex="-1">
                <span class="ticket-gate-clear-ic">${Xi.check}</span>
                ${Od(s,i).replace(/<summary>[^<]*<\/summary>/,`<summary>All ${r} ${Pd(r,"ritual","rituals")} done</summary>`)}
            </section>`;if(o.length>0){const p=o[0];return`
            <section class="ticket-gate you" aria-label="Rituals" tabindex="-1" data-ritual-id="${m(p.id)}">
                ${dh("you",p)}
                <h2 class="ticket-gate-step">${u(Mo(p))} <b>${u(p.name)}</b></h2>
                ${p.prompt?`<div class="ticket-gate-asks markdown-body">${ht(p.prompt)}</div>`:""}
                ${ph(p)}
                ${Nd(p)}
                <div class="ticket-gate-actions">${$I(p,t)}</div>
                ${fh([...o.slice(1),...a],"Then")}
                ${Od(s,i)}
            </section>`}const l=a[0],c=l.attestation?null:jd(l),d=kI(l,t,n);return`
        <section class="ticket-gate waiting" aria-label="Rituals" tabindex="-1" data-ritual-id="${m(l.id)}">
            ${dh(qd(l,i),l)}
            <h2 class="ticket-gate-step">${u(Mo(l))} <b>${u(l.name)}</b></h2>
            ${c?`<div class="ticket-gate-asks">${mh(c)}</div>`:l.prompt?`<div class="ticket-gate-asks markdown-body">${ht(l.prompt)}</div>`:""}
            ${ph(l)}
            ${Nd(l)}
            ${d?`<div class="ticket-gate-actions">${d}</div>`:""}
            ${fh(a.slice(1),"After that")}
            ${Od(s,i)}
        </section>`}function II(e,{canAct:t=!1}={}){const{needsYou:n}=Dr(e,{canAct:t});if(n.length===0)return"";const i=n[0],s=n.length>1?`<span class="ticket-gate-sticky-more"> and ${n.length-1} more</span>`:"";return`
        <span class="ticket-gate-sticky-text">Waiting on you: ${u(Mo(i).toLowerCase())} <b>${u(i.name)}</b>${s}</span>
        <button type="button" class="ticket-gate-text-btn accent" data-action="scroll-to-ticket-gate">Go to it ↑</button>`}const gh={doc:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',remove:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'},hh=(e,t,n)=>`<a href="/issue/${encodeURIComponent(t)}" class="related-link" data-action="navigate-issue" data-issue-id="${m(e)}" data-identifier="${m(t)}"><span class="related-id">${u(t)}</span><span class="related-title">${u(n)}</span></a>`;function SI(e){return e.relation_type==="blocked_by"||e.relation_type==="blocks"&&e.direction==="incoming"?"Blocked by":e.relation_type==="blocks"?"Blocks":e.relation_type==="duplicates"?e.direction==="incoming"?"Duplicated by":"Duplicates":"Related"}const vh={"Blocked by":0,"Sub-issue":1,Blocks:2,Duplicates:3,"Duplicated by":3,Related:4,Document:5},TI=e=>`<a href="/document/${encodeURIComponent(e.id)}" class="related-link" data-action="open-linked-document" data-document-id="${m(e.id)}"><span class="related-title">${u(e.title||"Untitled")}</span></a>`;function LI(e,t=[],n=[],{formatEstimate:i=null,documents:s=[]}={}){const o=r=>r.estimate==null?"":` · ${u(i?i(r.estimate,r.project_id||e.project_id):`${r.estimate} pts`)}`,a=[...(t||[]).map(r=>({kind:"Sub-issue",html:`
                <li class="related-row">
                    <span class="related-status">${ut(r.status)}</span>
                    ${hh(r.id,r.identifier,r.title)}
                    <span class="related-kind">Sub-issue${o(r)}</span>
                </li>`})),...(n||[]).map(r=>{const l=SI(r);return{kind:l,html:`
                <li class="related-row">
                    <span class="related-status">${ut(r.related_issue_status)}</span>
                    ${hh(r.related_issue_id,r.related_issue_identifier,r.related_issue_title)}
                    <span class="related-kind${l==="Blocked by"?" blocked":""}">${l}</span>
                    <button type="button" class="related-remove" data-action="remove-relation" data-issue-id="${m(e.id)}" data-relation-id="${m(r.id)}" title="Remove link" aria-label="Remove link to ${m(r.related_issue_identifier)}">${gh.remove}</button>
                </li>`}}),...(s||[]).map(r=>({kind:"Document",html:`
                <li class="related-row">
                    <span class="related-status">${gh.doc}</span>
                    ${TI(r)}
                    <span class="related-kind">Document</span>
                </li>`}))].sort((r,l)=>vh[r.kind]-vh[l.kind]);return`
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
        </section>`}const AI=e=>e&&e.is_agent?` title="${m(e.owner_name?`AI agent of ${e.owner_name}`:"AI agent")}"`:"";function CI(e){return`
        <li class="comment timeline-comment">
            <div class="comment-avatar">${u((e.author_name||"U").charAt(0).toUpperCase())}</div>
            <div class="comment-body">
                <div class="comment-header">
                    <span class="comment-author"${AI(e.author)}>${u(e.author_name||"User")}</span>
                    <span class="comment-date">${u(Ne(e.created_at))}</span>
                </div>
                <div class="comment-content markdown-body">${ji(e.content).trim()}</div>
            </div>
        </li>`}const bh=(e,t,n=!1)=>`<details class="timeline-note"${n?" open":""}><summary>${e}</summary><div class="markdown-body comment-content">${ji(t).trim()}</div></details>`;function BI(e,{formatText:t,formatActor:n,gateShowsIt:i,awaitingReview:s}){let o,a="",r="";return e.activity_type==="ritual_attested"?(o=`Attested <b>${u(e.field_name||"a ritual")}</b>`,i?a=' · <button type="button" class="ticket-gate-text-btn accent" data-action="scroll-to-ticket-gate">waiting for review ↑</button>':(s&&(a=" · waiting for review"),e.new_value&&(r=bh("Note",e.new_value)))):e.activity_type==="ritual_rejected"?(o=`Sent back <b>${u(e.field_name||"a ritual")}</b>`,e.new_value&&(r=bh("Reason",e.new_value,!0))):o=t(e),`
        <li class="timeline-event${e.activity_type==="ritual_rejected"?" sent-back":""}">
            <span class="timeline-dot" aria-hidden="true"></span>
            <div class="timeline-event-body">
                <span class="timeline-text">${o}</span>${a}
                <span class="timeline-meta">· ${u(n(e))} · ${u(Ne(e.created_at))}</span>
                ${r}
            </div>
        </li>`}function DI(e,t){const n=new Set((e||[]).filter(s=>s.activity_type==="ritual_attested").map(s=>s.field_name));return[...t&&t.pending_rituals||[],...t&&t.completed_rituals||[]].filter(s=>s.attestation&&!n.has(s.name)).map(s=>({activity_type:"ritual_attested",field_name:s.name,new_value:s.attestation.note||null,user_name:s.attestation.attested_by_name||null,user:s.attestation.attester||null,created_at:s.attestation.attested_at}))}function MI(e){const t=[];let n=[];const i=()=>{n.length>1?t.push(`<li class="timeline-run"><details><summary>${n.length} updates</summary><ol class="timeline timeline-run-list">${n.join("")}</ol></details></li>`):t.push(...n),n=[]};for(const s of e)s.fold?n.push(s.html):(i(),t.push(s.html));return i(),t.join("")}function RI({comments:e=[],activities:t=[],ritualStatus:n=null,gateRitualName:i=null,activitiesTruncated:s=!1,commentsLoadFailed:o=!1,issueId:a},r){const l=new Set((n&&n.pending_rituals||[]).filter(g=>g.attestation&&!g.attestation.approved_at).map(g=>g.name)),c=[...t||[],...DI(t,n)],d=new Map;for(const g of c){if(g.activity_type!=="ritual_attested"||!l.has(g.field_name))continue;const v=d.get(g.field_name);(!v||new Date(g.created_at)>new Date(v.created_at))&&d.set(g.field_name,g)}const p=[...(e||[]).map(g=>({at:g.created_at,html:CI(g),fold:!1})),...c.filter(g=>g.activity_type!=="commented").map(g=>{const v=d.get(g.field_name)===g;return{at:g.created_at,html:BI(g,{...r,awaitingReview:v,gateShowsIt:v&&g.field_name===i}),fold:!v&&g.activity_type!=="ritual_rejected"}})].sort((g,v)=>new Date(g.at)-new Date(v.at)),f=(e||[]).length;return`
        <section class="issue-detail-section ticket-timeline" id="comments-section" aria-label="Comments and activity">
            <h3>Activity${f?` <span class="section-count">· ${f} ${f===1?"comment":"comments"}</span>`:""}</h3>
            ${o?`
                <div class="comments-error">
                    Comments failed to load.
                    <button type="button" class="btn btn-secondary btn-sm" data-action="retry-issue-comments" data-issue-id="${m(a)}">Retry</button>
                </div>`:""}
            ${s?'<div class="timeline-truncated">Older activity is not shown.</div>':""}
            ${p.length?`<ol class="timeline comments-list">${MI(p)}</ol>`:o?"":'<div class="comments-empty">No comments yet</div>'}
        </section>`}async function yh(e){try{const t=await h.getIssue(e),n=await h.getSprints(t.project_id),s=Ci(t.project_id).map(a=>`
            <option value="${a.value===null?"":a.value}" ${t.estimate===a.value?"selected":""}${a.value===0?` title="${m(wc)}"`:""}>${u(a.label)}</option>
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
        `,G();const o=document.getElementById("edit-issue-description");if(o){const a=_i(e);let r=!1;const l=t.description||"";if(a&&a===l)kn(e,null),Gd(e);else if(a){const c=om(e),d=document.getElementById("edit-issue-description-draft-warning");c!==null&&c===l?(o.value=a,d&&(d.textContent="Restored your unsaved description draft.",d.classList.remove("hidden"))):(r=!0,o.readOnly=!0,o.classList.add("field-locked"),d&&(o.setAttribute("aria-describedby",d.id),d.textContent="You have an unsaved description draft that was not written against the current description. Review it in the description editor on the issue page; until then the description can't be edited here. Other fields can.",d.classList.remove("hidden")))}r||uc("the description"),o.addEventListener("input",()=>{if(r)return;const c=o.value;c!==(t.description||"")?kn(e,c,t.description||""):kn(e,null),Gd(e)})}}catch(t){I("load issue",t)}}async function jI(e,t){try{const n=document.getElementById("edit-issue-title"),i=document.getElementById("edit-issue-description"),s=document.getElementById("edit-issue-status"),o=document.getElementById("edit-issue-priority"),a=document.getElementById("edit-issue-type"),r=document.getElementById("edit-issue-estimate"),l=document.getElementById("edit-issue-sprint");if(!n||!s||!o||!a)throw new Error("Required form fields not found");const c={title:n.value,description:i?i.value:"",priority:o.value,issue_type:a.value,estimate:r&&r.value?parseInt(r.value):null,sprint_id:l&&l.value?l.value:null};(!s.dataset.original||s.value!==s.dataset.original)&&(c.status=s.value);const d=await h.updateIssue(t,c);_i(t)===c.description&&kn(t,null),H(),await he(t),_("Issue updated!","success"),Eo(d)}catch(n){I("update issue",n)}}async function PI(e){if(confirm("Are you sure you want to delete this issue?"))try{await h.deleteIssue(e),await Gt(),await vt(),O("issues"),_("Issue deleted!","success")}catch(t){I("delete issue",t)}}ae({"update-issue":(e,t)=>{jI(e,t.issueId)}});const qI=1,NI={bold:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/></svg>',italic:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="19" y1="5" x2="10" y2="5"/><line x1="14" y1="19" x2="5" y2="19"/><line x1="15" y1="5" x2="9" y2="19"/></svg>',code:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',link:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',bulletList:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg>',blockquote:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="5" y1="5" x2="5" y2="19"/><line x1="10" y1="8" x2="19" y2="8"/><line x1="10" y1="12" x2="19" y2="12"/><line x1="10" y1="16" x2="16" y2="16"/></svg>'},OI=[["bold","Bold"],["italic","Italic"],["code","Code"],["link","Link"],["bulletList","Bulleted list"],["blockquote","Quote"]],HI="This comment uses markdown the editor would change, so it stays as markdown.";let es=null;function FI(){const e=document.querySelector('meta[name="chaotic-version"]'),t=e?e.getAttribute("data-editor"):"";return`/static/js/editor.bundle.js${!!t&&/^[0-9a-f]{8}$/.test(t)?`?v=${t}`:""}`}function Mr(e){return e&&e.API_VERSION===qI?e:null}function UI(){const e=Mr(window.ChaoticEditor);return e?Promise.resolve(e):es||(es=new Promise((t,n)=>{const i=document.createElement("script");i.src=FI(),i.async=!0,i.onload=()=>{const s=Mr(window.ChaoticEditor);s?t(s):n(new Error("editor bundle is a different version"))},i.onerror=()=>{i.remove(),n(new Error("editor bundle failed to load"))},document.head.appendChild(i)}).then(t=>(es=null,t),t=>{throw es=null,t}),es)}const ts=new Map;function GI(e,{signal:t,mentionContext:n={},placeholder:i="",restore:s=null}={}){const o=document.getElementById(e);if(!o||o.dataset.richComposer==="true")return null;o.dataset.richComposer="true";const a=o.closest("form"),r={textarea:o,form:a,editor:null,api:null,wrapper:null,toolbar:null,note:null,mode:"markdown",syncing:!1,composing:!1,pendingApi:null,destroyed:!1,mentionContext:n,placeholder:i||o.getAttribute("placeholder")||"",start:null};return ts.set(e,r),zI(r,t),o.addEventListener("compositionstart",()=>{r.composing=!0},{signal:t}),o.addEventListener("compositionend",()=>{if(r.composing=!1,r.pendingApi){const l=r.pendingApi;r.pendingApi=null,Hd(r,l,{focus:document.activeElement===o})}},{signal:t}),r.start=({focus:l=!1,restoreTo:c=null}={})=>{if(r.editor||r.destroyed||Dw()==="markdown")return;const d=Mr(window.ChaoticEditor);if(d){Hd(r,d,{focus:l,restore:c});return}UI().then(p=>{if(!(r.destroyed||r.editor||!p)){if(r.composing){r.pendingApi=p;return}Hd(r,p,{focus:l||document.activeElement===o})}}).catch(()=>{})},o.addEventListener("focus",()=>r.start(),{signal:t}),Ud(r,"markdown",{}),Mr(window.ChaoticEditor)&&r.start({restoreTo:s}),a==null||a.addEventListener("focusin",()=>a.classList.add("composer-active"),{signal:t}),a==null||a.addEventListener("focusout",l=>{!a.contains(l.relatedTarget)&&!o.value&&a.classList.remove("composer-active")},{signal:t}),s&&(a==null||a.classList.add("composer-active")),o.addEventListener("input",()=>{var l,c;if(!(r.syncing||r.mode!=="rich"||!r.editor)){if(!r.api.roundTripsCleanly(r.editor,o.value,ji)){Fd(r,{focus:!0,refused:!0});return}r.editor.commands.setContent(o.value,{contentType:"markdown",emitUpdate:!1}),r.editor.commands.focus("end"),(c=(l=r.wrapper).scrollIntoView)==null||c.call(l,{behavior:"smooth",block:"nearest"})}},{signal:t}),t==null||t.addEventListener("abort",()=>WI(e,r)),r}function zI(e,t){const{textarea:n,form:i}=e,s=document.createElement("div");s.className="toolbar rich-composer-toolbar",s.setAttribute("role","toolbar"),s.setAttribute("aria-label","Formatting"),s.innerHTML=`${OI.map(([r,l])=>`<button type="button" class="icon-btn" data-tool="${r}" title="${l}" aria-label="${l}" aria-pressed="false" tabindex="-1">${NI[r]}</button>`).join("")}
        <span class="toolbar-spacer"></span>
        <button type="button" class="btn-link rich-mode-toggle" data-tool="mode" aria-pressed="false" tabindex="0">Markdown</button>`;const o=document.createElement("div");o.className="rich-composer-note",o.setAttribute("role","status"),o.hidden=!0,s.addEventListener("mousedown",r=>{r.target.closest("button")&&r.preventDefault()},{signal:t}),s.addEventListener("click",r=>{const l=r.target.closest("button[data-tool]");if(l){if(l.dataset.tool==="mode"){e.mode==="rich"?Fd(e,{focus:!0,remember:!0}):wh(e,{focus:!0});return}if(!(!e.editor||e.mode!=="rich")){if(l.dataset.tool==="link"){const c=e.editor.getAttributes("link").href||"",d=window.prompt("Link URL (leave empty to remove the link)",c);if(d===null){e.editor.commands.focus();return}e.api.COMMANDS.link(e.editor,d)||_("That link can’t be added. Use an http, https or mailto address.","error")}else e.api.COMMANDS[l.dataset.tool](e.editor);Rr(e)}}},{signal:t}),s.addEventListener("keydown",r=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(r.key))return;const l=[...s.querySelectorAll("button")].filter(p=>!p.disabled&&!p.hidden),c=l.indexOf(document.activeElement);if(c<0||!l.length)return;r.preventDefault();const d=r.key==="Home"?0:r.key==="End"?l.length-1:(c+(r.key==="ArrowRight"?1:-1)+l.length)%l.length;l.forEach(p=>{p.tabIndex=-1}),l[d].tabIndex=0,l[d].focus()},{signal:t});const a=i==null?void 0:i.querySelector(".comment-box-foot");a?(a.prepend(s),i.append(o),i.classList.add("has-rich-composer")):i?(i.append(s,o),i.classList.add("has-rich-composer")):(n.insertAdjacentElement("afterend",s),s.insertAdjacentElement("afterend",o)),e.toolbar=s,e.note=o}function Hd(e,t,{focus:n=!1,restore:i=null}={}){VI(e,t)&&(wh(e,{focus:n||!!i,remember:!1}),i&&e.mode==="rich"&&KI(e,i))}function VI(e,t){const{textarea:n,form:i}=e,s=document.createElement("div");s.className="rich-composer",s.hidden=!0,n.insertAdjacentElement("beforebegin",s);try{e.editor=t.createEditor({element:s,markdown:"",placeholder:e.placeholder,getMentionItems:o=>Lf(o,e.mentionContext),getDocumentItems:async o=>(await Sf(o)).map(a=>({...a,href:xf(a.id)})),onUpdate:o=>{e.syncing=!0,n.value=o,n.dispatchEvent(new Event("input",{bubbles:!0})),e.syncing=!1,Rr(e)},onSubmit:()=>i==null?void 0:i.requestSubmit(),onEscape:()=>e.editor.commands.blur()})}catch{return s.remove(),e.editor=null,!1}return e.wrapper=s,e.api=t,e.editor.on("selectionUpdate",()=>Rr(e)),!0}function wh(e,{focus:t=!1,remember:n=!0}={}){if(n&&cm("rich"),!e.editor){e.start({focus:t});return}if(!e.api.roundTripsCleanly(e.editor,e.textarea.value,ji)){Fd(e,{focus:t,refused:!0});return}e.editor.commands.setContent(e.textarea.value||"",{contentType:"markdown",emitUpdate:!1}),Ud(e,"rich",{focus:t})}function Fd(e,{focus:t=!1,remember:n=!1,refused:i=!1}={}){n&&cm("markdown"),Ud(e,"markdown",{focus:t,refused:i})}function Ud(e,t,{focus:n=!1,refused:i=!1}={}){const{textarea:s,editor:o,wrapper:a,toolbar:r,note:l}=e,c=t==="rich"&&!!o;e.mode=c?"rich":"markdown",s.hidden=c,a&&(a.hidden=!c),r.classList.toggle("markdown-mode",!c);const d=r.querySelector(".rich-mode-toggle");d.setAttribute("aria-pressed",String(!c)),d.title=c?"Write raw markdown":"Back to the formatted editor",l.hidden=!i,l.textContent=i?HI:"",n&&(c?o.commands.focus("end"):(s.focus(),s.setSelectionRange(s.value.length,s.value.length))),Rr(e)}function Rr(e){if(!e.toolbar)return;const t=!!e.editor&&e.mode==="rich",n=t?e.api.activeMarks(e.editor):{};e.toolbar.querySelectorAll(".icon-btn[data-tool]").forEach(o=>{const a=!!n[o.dataset.tool];o.setAttribute("aria-pressed",String(a)),o.classList.toggle("is-active",a),o.disabled=!t,o.hidden=!t});const i=[...e.toolbar.querySelectorAll("button")],s=i.filter(o=>!o.disabled&&!o.hidden);s.some(o=>o.tabIndex===0)||(i.forEach(o=>{o.tabIndex=-1}),(s[0]||i.at(-1)).tabIndex=0)}function KI(e,{from:t,to:n}){const i=e.editor.state.doc.content.size,s=o=>Math.max(1,Math.min(o,i));try{e.editor.chain().focus().setTextSelection({from:s(t),to:s(n)}).run()}catch{e.editor.commands.focus("end")}}function WI(e,t){t.destroyed=!0,t.editor&&t.editor.destroy(),t.editor=null,document.querySelectorAll(".rich-mention-suggestions").forEach(n=>n.remove()),ts.get(e)===t&&ts.delete(e)}function YI(e){var i,s,o;const t=ts.get(e);if(t&&t.editor&&t.mode==="rich")return t.editor.commands.focus("end"),(s=(i=t.wrapper).scrollIntoView)==null||s.call(i,{behavior:"smooth",block:"nearest"}),!0;const n=document.getElementById(e);return n?(n.focus(),(o=n.scrollIntoView)==null||o.call(n,{behavior:"smooth",block:"nearest"}),!0):!1}function QI(e){const t=ts.get(e);if(!t||!t.editor||t.mode!=="rich"||!t.editor.isFocused)return null;const{from:n,to:i}=t.editor.state.selection;return{from:n,to:i}}function ZI(){for(const e of ts.values())if(e.editor&&(e.editor.view.composing||e.editor.isFocused&&document.querySelector(".rich-mention-suggestions:not([hidden])")))return!0;return!1}function $h(e){return e?'<span class="draft-indicator" title="Unsaved draft">Draft</span><span class="sr-only">: edit description (unsaved draft)</span>':'Edit<span class="sr-only"> description</span>'}function Gd(e){const t=!!_i(e);document.querySelectorAll(".description-edit-btn[data-issue-id]").forEach(n=>{n.dataset.issueId===e&&n.classList.contains("has-draft")!==t&&(n.classList.toggle("has-draft",t),n.innerHTML=$h(t))})}let zd=!1,Vd=!1,jr=null,Ro=null,jo=null,Pr=null,Kd=!1,qr=null;function Wd(e=null){Kd=!0,e&&(qr=e)}function kh(e){return{created:"✨",updated:"✏️",status_changed:"🔄",priority_changed:"⚡",assigned:"👤",unassigned:"👤",commented:"💬",labeled:"🏷️",unlabeled:"🏷️",moved_to_sprint:"🏃",removed_from_sprint:"🏃",doc_created:"📄",doc_updated:"📝",doc_deleted:"🗑️",doc_commented:"💬",ritual_attested:"✅",ritual_rejected:"⛔",ritual_approved:"✅",intent_opened:"🚦",intent_cleared:"🔓",intent_canceled:"✖️",lease_expired:"⌛",email_delivery_failed:"⚠️",moved:"📦"}[e]||"•"}function Yd(e){return e.user_name||e.user_email||"Unknown"}const Qd=e=>String(e||"").toLowerCase()==="claim"?"start":"close";function XI(e,t){var i,s;if(!e)return null;const n=(t==null?void 0:t(e))||((i=uo(e))==null?void 0:i.identifier)||((s=(te()||[]).find(o=>o.id===e))==null?void 0:s.identifier);return n?`<strong>${u(n)}</strong>`:null}function Zd(e,t){var o,a;const n=((o=uo(t.issue_id))==null?void 0:o.project_id)||((a=pe())==null?void 0:a.project_id),i=Number(e);if(Number.isNaN(i))return String(e);const s=_n(i,n);return s==="1 points"?"1 point":s}function JI(e){const t=new Date(String(e).replace(" ","T"));return Number.isNaN(t.getTime())?String(e):t.toLocaleDateString(void 0,{timeZone:"UTC"})}function e0(e,t,n){const{field_name:i,old_value:s,new_value:o}=e,a=r=>r!=null&&r!=="";switch(i){case"parent_id":{if(!a(o))return"Removed from its parent issue";const r=XI(o,n);return r?`Moved under ${r}`:"Moved under another issue"}case"title":{if(!a(o))return"Renamed";const r=o.length>100?`${o.substring(0,100)}...`:o;return`Renamed to <strong>${u(r)}</strong>`}case"description":return a(o)?a(s)?"Edited the description":"Added a description":"Removed the description";case"estimate":return a(o)?a(s)?`Changed the estimate from <strong>${u(Zd(s,e))}</strong> to <strong>${u(Zd(o,e))}</strong>`:`Estimated at <strong>${u(Zd(o,e))}</strong>`:"Removed the estimate";case"due_date":return a(o)?`Set the due date to <strong>${u(JI(o))}</strong>`:"Removed the due date";default:{const r=t[i]||String(i).replace(/_id$/,"").replace(/_/g," ").trim();return`Updated ${u(r)}`}}}function Xd(e,t={}){const n={status:"status",priority:"priority",assignee_id:"assignee",sprint_id:"sprint",title:"title",description:"description",estimate:"estimate"};switch(e.activity_type){case"created":return"Created issue";case"commented":{const i=e.new_value?u(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"",s=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return i?`<a href="#comments-section" class="activity-comment-link" title="${s}" data-action="scroll-to-comments">Added a comment</a>`:"Added a comment"}case"status_changed":return`Changed status from <strong>${u(Ke(e.old_value))}</strong> to <strong>${u(Ke(e.new_value))}</strong>`;case"priority_changed":return`Changed priority from <strong>${u(qe(e.old_value))}</strong> to <strong>${u(qe(e.new_value))}</strong>`;case"assigned":return"Assigned to someone";case"unassigned":return"Removed assignee";case"moved_to_sprint":return e.sprint_name?`Moved to sprint <strong>${u(e.sprint_name)}</strong>`:"Moved to sprint";case"moved":return e.old_value?`Moved from <strong>${u(e.old_value)}</strong> to <strong>${u(e.new_value||"")}</strong>`:"Moved to another project";case"removed_from_sprint":return e.sprint_name?`Removed from sprint <strong>${u(e.sprint_name)}</strong>`:"Removed from sprint";case"doc_created":return"Created document";case"doc_updated":return"Updated document";case"doc_deleted":return"Deleted document";case"doc_commented":return"Commented on document";case"ritual_attested":{const i=u(e.field_name||"ritual"),s=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return s?`<span class="activity-attestation-link" title="${s}">Attested to <strong>${i}</strong></span>`:`Attested to <strong>${i}</strong>`}case"ritual_rejected":{const i=u(e.field_name||"ritual"),s=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return s?`<span class="activity-attestation-link" title="${s}">Rejected <strong>${i}</strong></span>`:`Rejected <strong>${i}</strong>`}case"ritual_approved":return`Approved <strong>${u(e.new_value||"a ritual")}</strong>`;case"intent_opened":return`Tried to ${Qd(e.new_value)} it; waiting on rituals`;case"intent_cleared":return`No longer waiting on rituals to ${Qd(e.new_value)}`;case"intent_canceled":return`Canceled the pending ${Qd(e.new_value)}`;case"lease_expired":return"Claim expired; moved back to <strong>Todo</strong>";case"email_delivery_failed":return u(e.new_value||"An email could not be delivered");case"updated":return e.field_name==="issue_type"&&e.new_value?e.old_value?`Changed type from <strong>${u(We(e.old_value))}</strong> to <strong>${u(We(e.new_value))}</strong>`:`Changed type to <strong>${u(We(e.new_value))}</strong>`:e.field_name?e0(e,n,t.identifierOf):"Updated issue";default:{const i=String(e.activity_type||"").replace(/_/g," ").trim().toLowerCase();return i?u(i.charAt(0).toUpperCase()+i.slice(1)):"Activity"}}}async function Po(e){const t=()=>{var i;const n=(i=pe())==null?void 0:i.id;return!n||n===e};try{const n=await h.getTicketRitualsStatus(e);if(!t())return;jr=n,nu(e)}catch(n){if(console.error("Failed to load ticket rituals:",n),!t())return;jr=null,nu(e)}}function _h(){const e=J();if(!e||e.is_agent)return!1;const t=Lt();if(!t||t.length===0)return!0;const n=t.find(i=>i.user_id===e.id);return!!n&&(n.role==="admin"||n.role==="owner")}function t0(e){const t=J(),n=re().find(a=>a.id===(e==null?void 0:e.project_id)),i=A(),s=Lt()||[];if(!n||!i||n.team_id!==i.id||s.length===0)return{userId:(t==null?void 0:t.id)||null,isAdmin:null};const o=s.find(a=>a.user_id===(t==null?void 0:t.id));return{userId:(t==null?void 0:t.id)||null,isAdmin:!!o&&(o.role==="admin"||o.role==="owner")}}let qo=null,Jd=!0;function eu(){var o;const e=document.getElementById("ticket-gate-sticky");if(!e)return;const n=e.innerHTML.trim()!==""&&!Jd;e.classList.toggle("hidden",!n);const i=document.getElementById("issue-detail-view"),s=n&&((o=e.firstElementChild)==null?void 0:o.offsetHeight)||0;i&&i.style.setProperty("--gate-bar-h",`${s}px`)}function Eh(){qo&&(qo.disconnect(),qo=null),Jd=!0,eu()}const n0=()=>typeof CSS>"u"||typeof CSS.supports!="function"||CSS.supports("selector(:has(*))");function i0(){Eh();const e=document.getElementById("ticket-gate");!e||typeof IntersectionObserver>"u"||!n0()||(qo=new IntersectionObserver(t=>{Jd=t[t.length-1].isIntersecting,eu()}),qo.observe(e))}function s0(){var n,i;const e=document.getElementById("ticket-gate");if(!e||e.classList.contains("hidden"))return;(n=e.scrollIntoView)==null||n.call(e,{behavior:"smooth",block:"start"});const t=e.querySelector(".ticket-gate-actions .btn-primary");(i=t==null?void 0:t.focus)==null||i.call(t,{preventScroll:!0})}let tu=null;function nu(e){var g;const t=document.getElementById("ticket-gate"),n=document.getElementById("ticket-gate-sticky"),i=!!t&&t.dataset.issueId===e&&tu===e,s=document.activeElement,o=!!t&&!!s&&(t.contains(s)||s===document.body),a=jr,r=_h(),l=pe(),c=l&&l.id===e?l:null,d=c!=null&&c.assignee_id?Ot(c.assignee_id):null,p=d?It(d):(c==null?void 0:c.assignee_name)||null;if(((v,w)=>{v&&(v.innerHTML=w,v.classList.toggle("hidden",w.trim()===""))})(t,a?xI(a,e,{canAct:r,assigneeName:p}):""),t&&(t.dataset.issueId=e),tu=e,n){const v=a?II(a,{canAct:r}):"";n.innerHTML=v?`<div class="ticket-gate-sticky-bar">${v}</div>`:"",eu()}if(i){const v=document.getElementById("ticket-gate-live");if(v&&(v.textContent=a?EI(a,{canAct:r,assigneeName:p}):""),o&&t&&!t.classList.contains("hidden")){const w=t.querySelector(".ticket-gate-actions .btn-primary")||t.querySelector(".ticket-gate");(g=w==null?void 0:w.focus)==null||g.call(w,{preventScroll:!0})}}}function Nr({focus:e=!1}={}){var n;const t=document.querySelector("#issue-detail-view details.related-add[open]");return t?(t.open=!1,e&&((n=t.querySelector("summary"))==null||n.focus()),!0):!1}function o0(e){document.addEventListener("keydown",t=>{t.key==="Escape"&&Nr({focus:!0})&&(t.stopPropagation(),t.preventDefault())},{capture:!0,signal:e}),document.addEventListener("click",t=>{var n,i;(i=(n=t.target).closest)!=null&&i.call(n,"details.related-add")||Nr()},{signal:e})}async function No(e,{scrollToTop:t=!1}={}){t&&Bh()&&(Rn(!0),window.scrollTo(0,0));try{let n;return e.includes("-")?n=await h.getIssueByIdentifier(e):n=await h.getIssue(e),n?(await he(n.id,!1,{scrollToTop:t}),!0):(Rn(!1),O("my-issues",!1),!1)}catch{return Rn(!1),O("my-issues",!1),!1}}let zt={issueId:null,identifier:null,prev:null,next:null},Or=null,ns=null;function iu(e){return su=!0,he(e)}let su=!1;function is(e){const t=Qs(),n=ns===e?-1:t.findIndex(i=>i.id===e);if(n<0){const i=zt.issueId===e;return{issueList:t,currentIndex:n,inList:!1,byNumber:!0,loading:!i,prevIssue:i?zt.prev:null,nextIssue:i?zt.next:null}}return{issueList:t,currentIndex:n,prevIssue:n>0?t[n-1]:null,nextIssue:n>=0&&n<t.length-1?t[n+1]:null,inList:n>=0,byNumber:!1}}const xh=50;async function Ih(e,{force:t=!1}={}){var c,d;if(!(e!=null&&e.id)||!e.project_id||typeof e.identifier!="string")return;const n=`${e.id}|${e.identifier}`;if(Or===n||!t&&zt.issueId===e.id&&zt.identifier===e.identifier||!is(e.id).byNumber)return;const i=e.identifier.lastIndexOf("-"),s=e.identifier.slice(0,i),o=Number.isInteger(e.number)?e.number:Number(e.identifier.slice(i+1));if(i<1||!Number.isInteger(o)||o<1)return;const a=(p,f)=>{const g=[];for(let v=p;v>=1&&g.length<xh;v+=f)g.push(`${s}-${v}`);return g},r=(p,f)=>p.length?h.queryIssues({projectId:e.project_id,where:`identifier=${p.join(",")}`,order:f,limit:1}):null,l=p=>{var g;const f=(g=p==null?void 0:p.issues)==null?void 0:g[0];return f?{id:f.id,identifier:f.identifier,title:f.title}:null};Or=n;try{const[p,f]=await Promise.all([r(a(o-1,-1),"-identifier"),r(a(o+1,1),"identifier")]);if(((c=pe())==null?void 0:c.id)!==e.id)return;zt={issueId:e.id,identifier:e.identifier,prev:l(p),next:l(f)},au()}catch(p){console.error("Failed to load adjacent issues:",p),((d=pe())==null?void 0:d.id)===e.id&&(zt={issueId:e.id,identifier:e.identifier,prev:null,next:null},au())}finally{Or===n&&(Or=null)}}function Sh(e){const t=pe(),n=document.getElementById("issue-detail-view");!t||!n||n.classList.contains("hidden")||zt.issueId===t.id&&(e!=null&&e.project_id&&e.project_id!==t.project_id||Ih(t,{force:!0}))}function ou({issueList:e,currentIndex:t,prevIssue:n,nextIssue:i,inList:s,byNumber:o,loading:a}){if(!s&&!o)return"";const r=(c,d)=>o?d?`${c} issue (${d.identifier})`:a?`${c} issue (loading)`:`${c} issue (none within ${xh} numbers)`:`${c} issue`,l=o?'<span class="issue-nav-counter" title="Not opened from a list: the arrows step through this project by issue number">by number</span>':`<span class="issue-nav-counter">${t+1} / ${e.length}</span>`;return`
                        <div class="issue-nav-arrows"${o&&a?' aria-busy="true"':""}>
                            <button class="issue-nav-btn" ${n?`data-action="${o?"navigate-issue-by-number":"navigate-issue"}" data-issue-id="${m(n.id)}" data-identifier="${m(n.identifier)}"`:"disabled"} title="${m(r("Previous",n))}" aria-label="${m(r("Previous",n))}">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg>
                            </button>
                            ${l}
                            <button class="issue-nav-btn" ${i?`data-action="${o?"navigate-issue-by-number":"navigate-issue"}" data-issue-id="${m(i.id)}" data-identifier="${m(i.identifier)}"`:"disabled"} title="${m(r("Next",i))}" aria-label="${m(r("Next",i))}">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                            </button>
                        </div>`}function au(){var a;const e=document.getElementById("issue-detail-view");if(!e||e.classList.contains("hidden"))return;const t=pe();if(!t)return;const n=is(t.id);Ro=n.prevIssue?n.prevIssue.id:null,jo=n.nextIssue?n.nextIssue.id:null;const i=e.querySelector(".issue-detail-nav");if(!i)return;const s=i.querySelector(".issue-nav-arrows"),o=ou(n);s?o?s.outerHTML=o:s.remove():o&&((a=i.querySelector(".back-link"))==null||a.insertAdjacentHTML("afterend",o))}gt(e=>{e==="detailNavContext"&&au()});let Oo=0;const Th=500;function a0(){Oo++,Rn(!1)}let Lh=0,ru={seq:0,issueId:null},Hr=!1;function Ah(){if(document.querySelector(".description-inline-editor"))return"editor";if(ci())return"transient";const e=document.getElementById("issue-detail-view");if(e!=null&&e.querySelector("details.related-add[open]")||e!=null&&e.querySelector(".timeline-run details[open]"))return"transient";const t=document.getElementById("mention-suggestions");return t&&!t.classList.contains("hidden")||Hr||ZI()?"transient":null}function Ch(e){return Wd(),e==="editor"?"deferred":"retry"}function r0(e){var n;const t=document.getElementById("issue-detail-view");return!!t&&!t.classList.contains("hidden")&&((n=pe())==null?void 0:n.id)===e}function l0(e){return te().find(t=>t.id===e)||uo(e)||Qs().find(t=>t.id===e)||null}function Bh(){const e=document.getElementById("issue-detail-view");return!!e&&!e.classList.contains("hidden")}function Rn(e){const t=e?document.querySelector("#issue-detail-view:not(.hidden) #issue-detail-content"):document.getElementById("issue-detail-content");t&&(t.classList.toggle("detail-loading",e),e?t.setAttribute("aria-busy","true"):t.removeAttribute("aria-busy"))}function c0(e){const t=document.getElementById("issue-detail-view"),n=t==null?void 0:t.querySelector("#issue-detail-content");if(!n)return;Eh(),tu=null,Li(e);const i=is(e.id);Ro=i.prevIssue?i.prevIssue.id:null,jo=i.nextIssue?i.nextIssue.id:null;const s=re().find(r=>r.id===e.project_id),o=e.assignee_id?Ot(e.assignee_id):null,a=C()||"my-issues";document.querySelectorAll(".view").forEach(r=>r.classList.add("hidden")),t.classList.remove("hidden"),Rn(!1),n.innerHTML=`
            <div class="detail-layout detail-from-row" aria-busy="true">
                <div class="detail-main">
                    <div class="issue-detail-nav">
                        <button class="back-link" data-action="navigate-to" data-view="${m(a)}" title="Back" aria-label="Back">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        </button>
                        ${ou(i)}
                        <span class="issue-detail-breadcrumb">${s?u(s.name):"Project"} › ${u(e.identifier)}</span>
                    </div>
                    <h1 class="issue-detail-title">${u(e.title)}</h1>
                    <div class="issue-state" role="group" aria-label="Status, assignee and priority">
                        <div class="property-row"><span class="property-label sr-only">Status</span><span class="property-value">${ut(e.status)}<span>${Ke(e.status)}</span></span></div>
                        <div class="property-row"><span class="property-label sr-only">Assignee</span><span class="property-value">${o?`${ft(o,"avatar-small")}<span>${u(It(o))}</span>`:'<span class="text-muted">Unassigned</span>'}</span></div>
                        <div class="property-row"><span class="property-label sr-only">Priority</span><span class="property-value">${wt(e.priority)}<span>${qe(e.priority)}</span></span></div>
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
            </div>`}async function he(e,t=!0,{refresh:n=!1,scrollToTop:i=!1}={}){var d,p,f,g;const s=n?Oo:++Oo,o=Bh()?(d=pe())==null?void 0:d.id:null,a=!n&&o!==e;let r=!1;const l=()=>{a&&(t||i)&&!r&&(r=!0,window.scrollTo(0,0))},c=++Lh;if(n){const v=Ah();if(v)return Ch(v)}try{t&&an();let v=!1;if(!n&&zt.issueId!==null&&(zt={issueId:null,identifier:null,prev:null,next:null}),!n){const B=!t&&((p=history.state)==null?void 0:p.byNumber)&&history.state.issueId===e;ns=su||B?e:null,su=!1}if(!n){const B=l0(e);B?c0(B):a&&o&&Rn(!0),B&&(t&&(history.pushState({issueId:e,view:C(),...ns===e?{byNumber:!0}:{}},"",`/issue/${B.identifier}`),v=!0),l())}let w=!1;const[y,k,$,E,L,q,F,j]=await Promise.all([h.getIssue(e),h.getComments(e).catch(B=>(console.error("Failed to load comments:",B),w=!0,[])),h.getActivities(e,0,Th),h.getSubIssues(e),h.getRelations(e),h.getTicketRitualsStatus(e).catch(()=>({pending_rituals:[],completed_rituals:[]})),h.getAttachments(e).catch(B=>(console.error("Failed to load attachments:",B),null)),h.getIssueDocuments(e).catch(B=>(console.error("Failed to load linked documents:",B),null))]),ie=[...k].sort((B,fe)=>new Date(B.created_at)-new Date(fe.created_at)),Z=[y.parent_id?h.getIssue(y.parent_id):Promise.resolve(null),h.getSprints(y.project_id).catch(B=>(console.error("Failed to load sprints:",B),[]))],[S,U]=await Promise.all(Z);if(s!==Oo)return"dropped";if(!n&&ru.issueId===e&&ru.seq>c){if(t&&!v){const B=((f=pe())==null?void 0:f.identifier)||y.identifier;history.pushState({issueId:e,view:C(),...ns===e?{byNumber:!0}:{}},"",`/issue/${B}`)}return"dropped"}let x=null,D=null,M=null;if(n){if(c!==Lh||!r0(e))return"dropped";const B=Ah();if(B)return Ch(B);M=window.scrollY;const fe=document.activeElement;D=QI("new-comment"),fe!=null&&fe.id&&document.getElementById("issue-detail-view").contains(fe)&&(x={id:fe.id,start:fe.selectionStart,end:fe.selectionEnd})}jr=q,t&&!v&&history.pushState({issueId:e,view:C(),...ns===e?{byNumber:!0}:{}},"",`/issue/${y.identifier}`),Li(y),Tm(U),Kd=!1,qr=null,document.querySelectorAll(".view").forEach(B=>B.classList.add("hidden"));const me=document.getElementById("issue-detail-view");me.classList.remove("hidden");const tt=C()||"my-issues",nt=re().find(B=>B.id===y.project_id),_t=y.assignee_id?Ot(y.assignee_id):null,vn=_t?It(_t):null,Qt=y.sprint_id?U.find(B=>B.id===y.sprint_id):null,de=is(y.id),{prevIssue:ce,nextIssue:Ie}=de;l(),Rn(!1),me.querySelector("#issue-detail-content").innerHTML=`
            <div class="detail-layout">
                <div class="detail-main">
                    <div id="ticket-gate-sticky" class="ticket-gate-sticky hidden" role="region" aria-label="Rituals waiting on you"></div>
                    <div class="issue-detail-nav">
                        <button class="back-link" data-action="navigate-to" data-view="${m(tt)}" title="Back" aria-label="Back">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        </button>
                        ${ou(de)}
                        <span class="issue-detail-breadcrumb">${nt?u(nt.name):"Project"} › ${u(y.identifier)}</span>
                        <a class="issue-chat-link" href="/issue/${encodeURIComponent(y.identifier)}/chat" data-action="open-channel" data-kind="issue" data-ref="${m(y.identifier)}" title="This ticket's comments as a live chat">Chat</a>
                    </div>

                    <h1 class="issue-detail-title">${u(y.title)}</h1>
                    <div class="issue-state" role="group" aria-label="Status, assignee and priority">
                    <div class="property-row" data-field="status" data-action="show-detail-dropdown" data-dropdown-type="status" data-issue-id="${m(y.id)}">
                        <span class="property-label sr-only" id="issue-state-status-label">Status</span>
                        <button class="property-value" id="issue-state-status" aria-labelledby="issue-state-status-label issue-state-status">
                            ${ut(y.status)}
                            <span>${Ke(y.status)}</span>
                        </button>
                    </div>
                    <div class="property-row" data-field="assignee" data-action="show-detail-dropdown" data-dropdown-type="assignee" data-issue-id="${m(y.id)}">
                        <span class="property-label sr-only" id="issue-state-assignee-label">Assignee</span>
                        <button class="property-value" id="issue-state-assignee" aria-labelledby="issue-state-assignee-label issue-state-assignee">
                            ${vn?`${ft(_t,"avatar-small")}<span>${u(vn)}</span>`:'<span class="text-muted">Unassigned</span>'}
                        </button>
                    </div>
                    <div class="property-row" data-field="priority" data-action="show-detail-dropdown" data-dropdown-type="priority" data-issue-id="${m(y.id)}">
                        <span class="property-label sr-only" id="issue-state-priority-label">Priority</span>
                        <button class="property-value" id="issue-state-priority" aria-labelledby="issue-state-priority-label issue-state-priority">
                            ${wt(y.priority)}
                            <span>${qe(y.priority)}</span>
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
                                ${$h(!!_i(y.id))}
                            </button>
                        </div>
                        <div class="description-content markdown-body ${y.description?"":"empty"}" data-action="edit-description" data-issue-id="${m(y.id)}">
                            ${y.description?ei(y.description):'<span class="add-description-link">Add description...</span>'}
                        </div>
                    </div>

                    ${uI(y.id,F,t0(y))}

                    ${LI(y,E,L,{formatEstimate:_n,documents:j})}

                    ${RI({comments:ie,activities:$,ritualStatus:q,commentsLoadFailed:w,issueId:y.id,gateRitualName:((g=_I(q,{canAct:_h()}))==null?void 0:g.name)||null,activitiesTruncated:$.length>=Th},{formatText:B=>Xd(B,{identifierOf:fe=>fe===y.parent_id?y.parent_identifier:void 0}),formatActor:Yd})}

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
                                <span>${Qt?u(Qt.name):'<span class="text-muted">No Sprint</span>'}</span>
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
                            <button class="property-value${Ha(y.estimate,y.project_id)?" out-of-scale":""}" ${Ha(y.estimate,y.project_id)?'title="Estimate outside current scale"':""}>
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
                            <span class="property-value-static">${y.creator?ft(y.creator,"avatar-small"):""}<span>${u(y.creator_name||"Unknown")}</span> ${Vs(y.creator)}</span>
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
        `,Pr&&Pr.abort(),Pr=new AbortController;const{signal:Zt}=Pr;i0(),nu(y.id),nr("new-comment","mention-suggestions",{projectId:y.project_id}),Mf({signal:Zt}),o0(Zt),bI(me.querySelector(".detail-main"),y.id,Zt),Cr(me);const se=document.getElementById("new-comment");if(Hr=!1,se){se.addEventListener("compositionstart",()=>{Hr=!0},{signal:Zt}),se.addEventListener("compositionend",()=>{Hr=!1},{signal:Zt});const B=im(y.id);B&&(se.value=B),se.addEventListener("input",()=>{Aa(y.id,se.value)}),se.addEventListener("keydown",fe=>{var Ls;fe.key==="Enter"&&(fe.metaKey||fe.ctrlKey)&&(fe.preventDefault(),(Ls=se.closest("form"))==null||Ls.requestSubmit())}),GI("new-comment",{signal:Zt,mentionContext:{projectId:y.project_id},placeholder:"Add a comment…",restore:D})}Ro=ce?ce.id:null,jo=Ie?Ie.id:null,Ih(y);const wi=B=>{var ga,ha;if((B.metaKey||B.ctrlKey)&&B.shiftKey&&(B.key===">"||B.key==="."||B.code==="Period")&&ir()){B.preventDefault();return}if(B.metaKey||B.ctrlKey||B.altKey||document.getElementById("issue-detail-view").classList.contains("hidden")||B.target.tagName==="INPUT"||B.target.tagName==="TEXTAREA"||B.target.tagName==="SELECT"||B.target.isContentEditable||document.querySelector(".modal-overlay:not(.hidden)")||document.querySelector(".description-inline-editor")||ci())return;const fe=is((ga=pe())==null?void 0:ga.id).byNumber?iu:he;B.key==="ArrowLeft"&&Ro?(B.preventDefault(),fe(Ro)):B.key==="ArrowRight"&&jo?(B.preventDefault(),fe(jo)):B.key==="c"?(B.preventDefault(),B.stopImmediatePropagation(),YI("new-comment")):B.key==="j"?(B.preventDefault(),B.stopImmediatePropagation(),Fr(1)):B.key==="k"?(B.preventDefault(),B.stopImmediatePropagation(),Fr(-1)):B.key==="d"&&(B.preventDefault(),(ha=document.querySelector('[data-action="edit-description"]'))==null||ha.click());const As={s:"status",p:"priority",a:"assignee",l:"labels",e:"estimate",t:"type"}[B.key];if(As){const bn=document.querySelector(`.property-row[data-field="${As}"]`);bn&&(B.preventDefault(),bn.click())}};if(document.addEventListener("keydown",wi,{signal:Zt}),x){const B=document.getElementById(x.id);if(B&&(B.focus({preventScroll:!0}),typeof x.start=="number"&&typeof B.setSelectionRange=="function"))try{B.setSelectionRange(x.start,x.end)}catch{}}return M!==null&&window.scrollTo(0,M),n&&(ru={seq:c,issueId:e}),"rendered"}catch(v){if(n)console.error("Failed to refresh issue detail:",v);else{if(s!==Oo)return"dropped";Rn(!1),I("load issue",v);const w=document.querySelector("#issue-detail-content .detail-from-row .issue-detail-description");if(w){const y=(v==null?void 0:v.status)===403||(v==null?void 0:v.status)===404;w.innerHTML=W(y?{icon:K.issues,heading:"Issue not found",description:"It may have been deleted, or you no longer have access to it",variant:"error"}:{icon:K.issues,heading:"Failed to load issue",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-issue-comments",data:{"issue-id":e}},variant:"error"})}}return"failed"}}async function d0(e,t){if(e.preventDefault(),zd)return!1;const n=document.getElementById("new-comment").value;Aa(t,null),zd=!0;try{const i=await h.createComment(t,n);_("Comment added!","success"),Si(i),await he(t)}catch(i){Aa(t,n),I("add comment",i)}finally{zd=!1}return!1}async function u0(e){const t=pe()||await h.getIssue(e),n=document.querySelector(".issue-detail-description");if(!n||n.querySelector(".description-inline-editor"))return;const i=n.querySelector(".section-header");i&&(i.style.display="none");const s=n.querySelector(".description-content");if(!s)return;s.innerHTML=`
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
    `,s.classList.remove("empty");const o=document.getElementById("edit-description"),a=_i(e),r=document.getElementById("description-draft-warning");if(a){o.value=a;const c=om(e);r&&(c===null||c!==(t.description||""))&&(r.textContent="This description has changed since your draft — review before saving. If you overwrite it, the current version stays recoverable via Description history.",r.classList.remove("hidden"))}nr("edit-description","edit-description-mention-suggestions",{projectId:t.project_id}),o.addEventListener("input",()=>{const c=o.value;c!==(t.description||"")?kn(e,c,t.description||""):kn(e,null);const d=document.getElementById("edit-description-preview");d&&d.style.display!=="none"&&Dh()}),o.addEventListener("keydown",c=>{var d,p;c.key==="Enter"&&(c.metaKey||c.ctrlKey)&&(c.preventDefault(),(d=document.getElementById("save-description-edit"))==null||d.click()),c.key==="Escape"&&(c.preventDefault(),c.stopPropagation(),(p=document.getElementById("cancel-description-edit"))==null||p.click())}),o.focus(),document.getElementById("cancel-description-edit").addEventListener("click",()=>{var p,f;if(!((((p=document.getElementById("edit-description"))==null?void 0:p.value)??"")!==(t.description||"")&&!confirm("Discard your unsaved description changes?"))){if(kn(e,null),Kd){he(e,!1);return}i&&(i.style.display=""),Gd(e),s.className=`description-content markdown-body ${t.description?"":"empty"}`,s.setAttribute("data-action","edit-description"),s.setAttribute("data-issue-id",t.id),s.innerHTML=t.description?ei(t.description):'<span class="add-description-link">Add description...</span>',(f=n.querySelector('[data-action="edit-description"]'))==null||f.focus()}});let l=null;document.getElementById("save-description-edit").addEventListener("click",async()=>{var g,v,w;if(Vd)return;const c=(g=document.getElementById("edit-description"))==null?void 0:g.value;if(c===void 0)return;const d=qr?qr.description||"":null;if(d!==null&&d!==(t.description||"")&&d!==c&&d!==l){const y=l!==null;l=d;const k=document.getElementById("description-draft-warning");k&&(k.textContent=y?"This description was changed AGAIN by someone else since the last warning, so nothing was saved. Review your text, then Save again to overwrite their newer version. It will stay recoverable via Description history.":"This description was changed by someone else while you were editing, so nothing was saved. Review your text, then Save again to overwrite their version. It will stay recoverable via Description history.",(v=k.scrollIntoView)==null||v.call(k,{block:"nearest"}),k.classList.remove("hidden"));return}const p=document.getElementById("save-description-edit");Vd=!0,p&&(p.disabled=!0);const f=window.scrollY;try{await h.updateIssue(e,{description:c}),kn(e,null),_("Description updated","success"),await he(e,!1),window.scrollTo(0,f),(w=document.querySelector('.issue-detail-description [data-action="edit-description"]'))==null||w.focus()}catch(y){I("update description",y)}finally{Vd=!1,p&&(p.disabled=!1)}})}function Dh(){const e=document.getElementById("edit-description"),t=document.getElementById("edit-description-preview");if(!e||!t)return;const n=e.value.trim();t.innerHTML=n?ei(n):'<span class="text-muted">Nothing to preview.</span>'}function p0(e){const t=document.getElementById("edit-description-tab-write"),n=document.getElementById("edit-description-tab-preview"),i=document.getElementById("edit-description"),s=document.getElementById("edit-description-preview");if(!t||!n||!i||!s)return;const o=e==="preview";t.classList.toggle("active",!o),n.classList.toggle("active",o),i.style.display=o?"none":"block",s.style.display=o?"block":"none",o?Dh():i.focus()}function m0(e){document.getElementById("modal-title").textContent="Add Relation",document.getElementById("modal-content").innerHTML=`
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
    `,G(),document.getElementById("relation-issue-search").focus()}async function f0(e,t){var i;const n=document.getElementById("relation-search-results");if(!e||e.length<2){n.innerHTML='<p class="empty-state-small">Enter a search term to find issues</p>';return}try{const s=(i=A())==null?void 0:i.id,a=(await h.searchIssues(s,e)).filter(r=>r.id!==t);if(a.length===0){n.innerHTML='<p class="empty-state-small">No issues found</p>';return}n.innerHTML=a.map(r=>`
            <div class="link-result-item" data-action="select-issue-for-relation" data-issue-id="${m(r.id)}" data-identifier="${m(r.identifier)}" data-title="${m(r.title)}">
                <span class="link-result-id">${u(r.identifier)}</span>
                <span class="link-result-title">${u(r.title)}</span>
            </div>
        `).join("")}catch{n.innerHTML='<p class="empty-state-small error">Error searching issues</p>'}}function g0(e,t,n){document.getElementById("selected-related-issue-id").value=e,document.getElementById("selected-issue-info").textContent=`${t}: ${n}`,document.getElementById("selected-issue-display").style.display="flex",document.getElementById("relation-search-results").style.display="none",document.getElementById("relation-issue-search").value=t,document.getElementById("add-relation-btn").disabled=!1}function h0(){document.getElementById("selected-related-issue-id").value="",document.getElementById("selected-issue-display").style.display="none",document.getElementById("relation-search-results").style.display="block",document.getElementById("relation-issue-search").value="",document.getElementById("add-relation-btn").disabled=!0,document.getElementById("relation-issue-search").focus()}async function v0(e,t){e.preventDefault();const n=document.getElementById("relation-type").value,i=document.getElementById("selected-related-issue-id").value;if(!i)return _("Please select an issue","error"),!1;try{n==="blocked_by"?await h.createRelation(i,t,"blocks"):await h.createRelation(t,i,n),H(),_("Relation added","success"),he(t)}catch(s){I("add relation",s)}return!1}async function b0(e,t){try{await h.deleteRelation(e,t),_("Relation removed","success"),he(e)}catch(n){I("remove relation",n)}}function Fr(e){const t=pe();if(!t)return;const n=Qs()||[],i=ns===t.id?-1:n.findIndex(o=>o.id===t.id);if(i===-1){const o=is(t.id),a=e>0?o.nextIssue:o.prevIssue;o.byNumber&&a&&iu(a.id);return}const s=i+e;s<0||s>=n.length||he(n[s].id)}function Mh(e,t){e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button===1||(e.preventDefault(),Ee(t))}ae({"navigate-issue-by-number":(e,t)=>{e.metaKey||e.ctrlKey||e.shiftKey||e.button===1||(e.preventDefault(),iu(t.issueId))},"retry-issue-comments":(e,t)=>{he(t.issueId,!1)},"show-detail-dropdown":(e,t,n)=>{qE(e,t.dropdownType,t.issueId,n)},"edit-description":(e,t)=>{if(e.target.closest("a"))return;const n=window.getSelection();n&&!n.isCollapsed&&n.toString().trim()||u0(t.issueId)},"open-gate-document":(e,t)=>Mh(e,t.documentId),"open-linked-document":(e,t)=>Mh(e,t.documentId),"scroll-to-ticket-gate":()=>{s0()},"save-comment":(e,t)=>{d0(e,t.issueId)},"show-add-relation-modal":(e,t)=>{Nr(),m0(t.issueId)},"remove-relation":(e,t)=>{b0(t.issueId,t.relationId)},"show-create-sub-issue-modal":(e,t)=>{Nr(),dg(t.issueId,t.projectId)},"handle-add-relation":(e,t)=>{v0(e,t.issueId)},"search-issues-to-relate":(e,t,n)=>{f0(n.value,t.issueId)},"select-issue-for-relation":(e,t)=>{g0(t.issueId,t.identifier,t.title)},"clear-selected-relation":()=>{h0()},"set-description-editor-mode":(e,t)=>{p0(t.mode)},"scroll-to-comments":e=>{var t;e.preventDefault(),(t=document.getElementById("comments-section"))==null||t.scrollIntoView({behavior:"smooth"})},"navigate-prev-issue":()=>Fr(-1),"navigate-next-issue":()=>Fr(1),edit:(e,t)=>yh(t.issueId),delete:(e,t)=>PI(t.issueId)});function y0(e){return e==="gate"?"Sign off":"Approve"}function w0(e){return Object.entries(e||{}).filter(([,t])=>t!=null).map(([t,n])=>`data-${t.replace(/[A-Z]/g,i=>`-${i.toLowerCase()}`)}="${m(String(n))}"`).join(" ")}function Rh(e,{approveAction:t,sendBackAction:n=null,data:i={},busy:s=!1,size:o="",sendBackClass:a="ticket-gate-text-btn"}={}){const r=w0(i),l=s?' aria-disabled="true" aria-busy="true"':"",d=[`<button type="button" class="${o==="sm"?"btn btn-primary btn-sm":"btn btn-primary"}" data-action="${m(t)}" ${r}${l}>${y0(e)}</button>`];return n&&d.push(`<button type="button" class="${m(a)}" data-action="${m(n)}" ${r}${l}>Send back…</button>`),d}const $0={gate_pending:"Gate pending",mention:"Mention",assignment:"Assignment",review_requested:"Review requested",agent_status:"Agent",gate_rejected:"Rejected",push_device_added:"New device",children_closed:"Nothing left open",sprint_ritual:"Sprint"};let ss=0,Vt=!1,xe=null,jn=null;const os=new Set,Ho=new Map,jh=new Set(["review_requested","gate_pending","sprint_ritual"]),lu={all:null,approvals:["review_requested","gate_pending","sprint_ritual"],mentions:["mention"],assigned:["assignment"]};let rt="all";const Tt=new Map,pn=new Set,as=new Map,Ur=new Set,Kt=new Map,$t=new Map;function Ph(e){Kt.get(e)===null&&Kt.set(e,ss)}function cu(e){const t=$t.get(e);t&&t.confirmedAfter===null&&(t.confirmedAfter=ss)}const Gr="inbox-list";let Me={id:Gr};function k0(e,t,{empty:n="",reload:i=null}={}){Me={id:e,empty:n,reload:i},xe=null,qt(qh(t||[])),us()}function qh(e){return e.filter(t=>!Kt.has(t.id)).map(t=>{const n=$t.get(t.id);return n&&!t.read_at?{...t,read_at:n.readAt}:t}).filter(t=>!(Vt&&$t.has(t.id)&&t.id!==xe))}function _0(e){for(const[t,n]of Kt)n!==null&&e>n&&Kt.delete(t);for(const[t,n]of $t)n.confirmedAfter!==null&&e>n.confirmedAfter&&$t.delete(t)}function E0(e,t){t!=null&&t.id&&(e==="archived"?(Kt.has(t.id)||Kt.set(t.id,null),Ph(t.id)):e==="read"&&cu(t.id))}async function rs(){const e=A();if(e){try{const t=await h.getInboxUnreadCount(e.id);Js(t.unread_count||0)}catch(t){console.error("Failed to refresh inbox unread count:",t)}ls()}}function ls(){const e=document.getElementById("inbox-unread-badge");if(!e)return;const t=Ma();e.textContent=t>99?"99+":String(t),e.classList.toggle("hidden",t===0);const n=document.getElementById("inbox-header-count");n&&(n.textContent=t>0&&rt==="all"?`${t} unread`:"")}async function ui({focusFirst:e=!1,background:t=!1}={}){var o;const n=A();if(!n)return;if(Me.id!==Gr){const a=document.getElementById(Me.id);if(a&&!a.closest(".view.hidden")&&C()!=="inbox"){t&&((o=Me.reload)==null||o.call(Me));return}Me={id:Gr}}const i=document.getElementById("inbox-list");if(!i)return;const s=++ss;t||(jn={focusFirst:e||!!(jn!=null&&jn.focusFirst)},xe=null,x0(i));try{const a=await h.getInbox(n.id,{unread:Vt,kinds:lu[rt],limit:100,includeArchived:rt==="approvals"});if(s!==ss)return;const r=new Set(Kt.keys());_0(s);const l=Kh(qh(a||[])),c=jn;jn=null,c?(qt(l),us(),c.focusFirst&&!Ye()&&T0()):I0(l,r)}catch(a){if(s!==ss)return;jn?(jn=null,i.innerHTML=W({icon:K.inbox,heading:"Failed to load inbox",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-inbox"},variant:"error"}),I("load inbox",a)):console.error("Failed to refresh inbox:",a)}rs()}function x0(e){e.innerHTML=Array(3).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge" style="width: 100px"></div>
                </div>
            </div>
        </div>
    `).join("")}function zr(e){return e&&[...document.querySelectorAll(`#${Me.id} .inbox-row`)].find(t=>t.dataset.entryId===e)||null}function Nh(e){return(e==null?void 0:e.querySelector(".inbox-row-toggle"))||e||null}function Oh(){var n,i;const e=document.activeElement,t=(n=e==null?void 0:e.closest)==null?void 0:n.call(e,`#${Me.id} .inbox-row`);return t?{entryId:t.dataset.entryId,inPanel:!!e.closest(".inbox-row-expanded-panel"),action:((i=e.dataset)==null?void 0:i.action)||null}:null}function Hh(e,t){if(!e)return;const n=zr(e.entryId);let i=null;n&&e.action&&(i=[...n.querySelectorAll(`[data-action="${e.action}"]`)].find(s=>!!s.closest(".inbox-row-expanded-panel")===e.inPanel)||null),i||(i=Nh(n||t)),i==null||i.focus({preventScroll:!0})}function I0(e,t){const n=document.getElementById(Me.id);if(!n)return;const i=le(),s=[...n.querySelectorAll(".inbox-row")],o=n.querySelector(".inbox-row.keyboard-selected"),a=(o==null?void 0:o.dataset.entryId)||null,r=o?s.indexOf(o):-1,l=Oh(),c=window.scrollY,d=n.scrollTop;let p=e,f=null;if(xe&&!e.some(w=>w.id===xe)){const w=i.find(y=>y.id===xe);if(w&&Vt&&!t.has(xe)){p=[...e];const y=p.findIndex(k=>k.created_at<w.created_at);p.splice(y===-1?p.length:y,0,w),p=Kh(p),jh.has(w.kind)&&(f=w)}else xe=null}qt(p),us(),f&&cs(f);let g=-1;a&&(g=p.findIndex(w=>w.id===a),g===-1&&p.length&&(g=Math.min(r,p.length-1))),g>=0?Fo(g,{focus:!1}):Da(-1);const v=g>=0?n.querySelectorAll(".inbox-row")[g]:null;Hh(l,v),n.scrollTop!==d&&(n.scrollTop=d),window.scrollY!==c&&window.scrollTo(0,c)}function S0(e,t){if(!(t!=null&&t.id))return!1;const n=le().find(i=>i.id===t.id);return e==="read"?!n||!!n.read_at:e==="archived"?!n:!1}function Pn(e){const t=le();for(const n of new Set(e)){const i=zr(n),s=t.find(l=>l.id===n);if(!i||!s)continue;const o=i.contains(document.activeElement)?Oh():null,a=document.createElement("template");a.innerHTML=Vr(s).trim();const r=a.content.firstElementChild;i.classList.contains("keyboard-selected")&&r.classList.add("keyboard-selected"),i.replaceWith(r),Hh(o,r)}}function Fo(e,{focus:t=!0}={}){const n=document.querySelectorAll(`#${Me.id} .inbox-row`);if(n.forEach(s=>s.classList.remove("keyboard-selected")),n.length===0){Da(-1);return}const i=Math.max(0,Math.min(e,n.length-1));n[i].classList.add("keyboard-selected"),Da(i),t&&Nh(n[i]).focus({preventScroll:!0})}function T0(){Fo(0)}async function pi(e){const t=le(),n=t.findIndex(a=>a.id===e);if(n===-1)return;const i=t[n],s=!i.read_at,o=!!i.archived_at;if(xe===e&&(xe=null),Ho.delete(e),Tt.delete(e),Ur.delete(e),as.delete(e),Kt.set(e,null),qt(t.filter(a=>a.id!==e)),s&&Js(Math.max(0,Ma()-1)),us(),ls(),Fo(n,{focus:!Ye()}),!o)try{await h.archiveInbox(e),Ph(e)}catch(a){Kt.delete(e),console.error("Failed to archive inbox entry:",a)}}function Fh(e){var s,o;const t=le(),n=t.findIndex(a=>a.id===e);if(n===-1)return;const i=xe;xe=i===e?null:e,xe===e&&(Uh(e),cs(t[n])),Pn([i,e]),Fo(n),xe===e&&((o=(s=zr(e))==null?void 0:s.scrollIntoView)==null||o.call(s,{block:"nearest"}))}function Uh(e){const t=le(),n=t.find(s=>s.id===e);if(!n||n.read_at)return;const i=new Date().toISOString();n.read_at=i,$t.set(e,{readAt:i,confirmedAfter:null}),qt([...t]),Js(Math.max(0,Ma()-1)),ls(),h.markInboxRead(e).then(()=>cu(e),s=>{var a;((a=$t.get(e))==null?void 0:a.readAt)===i&&$t.delete(e);const o=le().find(r=>r.id===e);o&&o.read_at===i&&(o.read_at=null,qt([...le()]),Pn([e])),rs(),I("mark inbox entry read",s)})}function L0(e){var i;const n=le().findIndex(s=>s.id===e);if(n!==-1){if(Uh(e),Vt)xe===e&&(xe=null),qt(le().filter(s=>s.id!==e)),us(),Fo(n);else if(Pn([e]),!document.activeElement||document.activeElement===document.body){const s=zr(e);(i=s==null?void 0:s.querySelector(".inbox-row-toggle"))==null||i.focus({preventScroll:!0})}}}function A0(){if(xe===null)return!1;const e=xe;return xe=null,Pn([e]),!0}function Gh(e,t){document.querySelectorAll(`#${Me.id} [data-action="reassign-inbox-entry"]`).forEach(n=>{n.dataset.entryId===e&&(t?(n.setAttribute("aria-disabled","true"),n.setAttribute("aria-busy","true")):(n.removeAttribute("aria-disabled"),n.removeAttribute("aria-busy")))})}function C0(e){if(os.has(e))return;const t=le().find(d=>d.id===e);if(!t||!t.issue_id||!t.source_user_id)return;const n=t.source_user_name||"sender",i=t.issue_identifier||"this ticket",s=Ho.get(e)||"",o=s?`Already posted on ${u(i)}. Submitting reassigns it to ${u(n)} without posting it again, unless you change it.`:`Posted on ${u(i)} before it is reassigned, so ${u(n)} knows why.`;document.getElementById("modal-title").textContent=`Reassign ${i} back to ${n}`,document.getElementById("modal-content").innerHTML=`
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
    `;const a=document.getElementById("inbox-reassign-form"),r=document.getElementById("inbox-reassign-comment"),l=document.getElementById("inbox-reassign-error");r.addEventListener("input",()=>{r.value.trim()&&l.classList.add("hidden")}),r.addEventListener("keydown",d=>{d.key==="Enter"&&(d.metaKey||d.ctrlKey)&&(d.preventDefault(),a.requestSubmit?a.requestSubmit():a.dispatchEvent(new Event("submit",{cancelable:!0})))});let c=!1;a.addEventListener("submit",async d=>{var w;if(d.preventDefault(),c)return;if(!le().some(y=>y.id===e)){_(`That inbox item is gone, so ${i} was not reassigned.`,"warning"),a.isConnected&&H();return}const p=r.value.trim();if(!p){l.classList.remove("hidden"),r.focus();return}const f=document.getElementById("inbox-reassign-submit");c=!0,f&&(f.disabled=!0);const g=await B0(e,p);c=!1;const v=a.isConnected&&Ye();if(g){if(v&&(H(),!document.activeElement||document.activeElement===document.body)){const y=document.querySelector(`#${Me.id} .inbox-row.keyboard-selected`);(w=y==null?void 0:y.querySelector(".inbox-row-toggle"))==null||w.focus({preventScroll:!0})}}else f&&f.isConnected&&(f.disabled=!1)}),G()}async function B0(e,t){if(os.has(e))return!1;const n=le().find(r=>r.id===e);if(!n||!n.issue_id||!n.source_user_id)return!1;const i=typeof t=="string"?t.trim():"";if(!i)return!1;const s=n.source_user_name||"sender",o=n.issue_identifier||"issue";os.add(e),Gh(e,!0);const a=(r,l)=>(os.delete(e),Gh(e,!1),I(r,l),!1);if(Ho.get(e)!==i){let r;try{r=await h.createComment(n.issue_id,i)}catch(l){return a(`comment on ${o}`,l)}Ho.set(e,i),Si(r)}try{await h.updateIssue(n.issue_id,{assignee_id:n.source_user_id})}catch(r){return a(`reassign ${o} back to ${s}`,r)}return os.delete(e),Ho.delete(e),pi(e),!0}function D0(){zh(!Vt)}function zh(e){e!==Vt&&(Vt=e,document.querySelectorAll('[data-action="set-inbox-filter"]').forEach(t=>{const n=t.dataset.filter==="unread"===Vt;t.classList.toggle("active",n),t.setAttribute("aria-pressed",n?"true":"false")}),ui({focusFirst:!0}))}function M0(e){!(e in lu)||e===rt||(rt=e,Vh(),ui({focusFirst:!0}))}function R0(){const e=new URLSearchParams(window.location.search).get("kind");!e||!(e in lu)||e===rt||(rt=e,Vh())}function Vh(){document.querySelectorAll('[data-action="mark-all-inbox-read"]').forEach(e=>{e.disabled=rt!=="all",e.title=rt==="all"?"":"Only on Everything: it marks every kind read"}),ls(),document.querySelectorAll('[data-action="set-inbox-kind"]').forEach(e=>{const t=e.dataset.kind===rt;e.classList.toggle("active",t),e.setAttribute("aria-pressed",t?"true":"false")})}async function cs(e,{force:t=!1}={}){var o;if(!e||!du(e)||e.state==="resolved")return;const n=Tt.get(e.id),i={};Tt.set(e.id,(n==null?void 0:n.state)==="ready"&&!t?{...n,token:i}:{state:"loading",token:i}),t&&Pn([e.id]);let s;try{if(e.kind==="sprint_ritual"){const a=await h.getLimboStatus(e.project_id);s={state:"ready",ritual:a!=null&&a.in_limbo&&(a.pending_rituals||[]).find(l=>l.id===e.ritual_id)||null,decided:null,sprintClosed:!(a!=null&&a.in_limbo)}}else{const a=await h.getTicketRitualsStatus(e.issue_id),r=((a==null?void 0:a.pending_rituals)||[]).find(c=>c.id===e.ritual_id)||null,l=r?null:((a==null?void 0:a.completed_rituals)||[]).find(c=>c.id===e.ritual_id)||null;s={state:"ready",ritual:r,decided:l}}}catch(a){console.error("Failed to load ritual for inbox entry:",a),s=(n==null?void 0:n.state)==="ready"&&!t?n:{state:"error"}}((o=Tt.get(e.id))==null?void 0:o.token)===i&&(Tt.set(e.id,s),Pn([e.id]))}function Kh(e){if(rt!=="approvals")return e;const t=e.filter(n=>n.kind==="sprint_ritual");return t.length?[...t,...e.filter(n=>n.kind!=="sprint_ritual")]:e}function j0(e){e&&Q()===e&&wo()}function du(e){return!jh.has(e.kind)||!e.ritual_id?!1:e.kind==="sprint_ritual"?!!e.project_id:!!e.issue_id}function uu(e,t){return e.kind==="sprint_ritual"?(t==null?void 0:t.approval_mode)==="gate"?"gate":"review":e.kind==="review_requested"?"review":"gate"}function P0(e){return(e.actions||[]).some(t=>t.kind==="approve")}function q0(e){return(e.actions||[]).length>0}function N0(e){var c;const t=d=>({meta:"",body:`<div class="inbox-decision-status">${d}</div>`});if(e.state==="resolved")return t("Already decided. Nothing is waiting on you here.");const n=Tt.get(e.id);if(!n||n.state==="loading")return{meta:"",body:'<div class="inbox-decision-status" role="status">Loading the attestation…</div>'};if(n.state==="error")return t(`Couldn’t load the attestation.
            <button type="button" class="ticket-gate-text-btn accent" data-action="retry-inbox-decision"
                data-entry-id="${m(e.id)}">Try again</button>`);const i=n.ritual;if(!i){if(n.sprintClosed)return t("The sprint has closed. Nothing is waiting on you here.");if(e.kind==="sprint_ritual")return t("Already done. Nothing is waiting on you here.");if(n.decided){const d=(c=n.decided.attestation)==null?void 0:c.approved_by_name;return t(`Already decided${d?` by ${u(d)}`:""}. Nothing is waiting on you here.`)}return t("This ritual no longer applies to the ticket. Open it to see where it stands.")}const s=uu(e,i)==="review",o=i.last_rejection&&!i.last_rejection.superseded_at?i.last_rejection:null,a=i.prompt?`<details class="inbox-decision-asks" data-entry-id="${m(e.id)}"${Ur.has(e.id)?" open":""}><summary>What ${u(i.name)} asks</summary>
               <div class="inbox-decision-asks-text markdown-body">${ht(i.prompt)}</div></details>`:"";let r="";e.kind==="sprint_ritual"&&s&&!i.attestation?r='<div class="inbox-decision-status">Waiting on an attestation.</div>':s&&!Mn(i)?r=o?`<div class="inbox-decision-status">Sent back by ${u(o.rejected_by_name||"someone")}: “${u(o.note||"")}”. Waiting on a new attestation.</div>`:'<div class="inbox-decision-status">Not attested any more. Waiting on a new attestation.</div>':!s&&o&&(r=`<div class="inbox-decision-status">Sent back by ${u(o.rejected_by_name||"someone")}: “${u(o.note||"")}”.</div>`);const l=i.attestation;return s?l?{meta:Wh(l.attested_by_name||"Someone","attested"),body:`<div class="inbox-expanded-body inbox-expanded-markdown">
                ${l.note?`<div class="markdown-body">${ht(l.note)}</div>`:'<div class="text-muted">No note.</div>'}
                ${uh(l)}
            </div>`,after:Nd(i)+a+r}:{meta:"",body:"",after:a+r}:{meta:"Waiting on a sign-off",body:i.prompt?`<div class="inbox-expanded-body inbox-expanded-markdown"><div class="markdown-body">${ht(i.prompt)}</div></div>`:"",after:r}}function Wh(e,t){return`${u(e)} ${u(t)}`}const O0={assignment:"assigned you this",mention:"mentioned you",review_requested:"attested",gate_rejected:"sent it back",agent_status:"changed your agent"};function ds(e){const t=Tt.get(e.id),n=(t==null?void 0:t.state)==="ready"?t.ritual:null;if(!n||!P0(e))return null;if(e.kind==="sprint_ritual")return n.approval_mode==="gate"?n.attestation?null:n:n.attestation&&!n.attestation.approved_at?n:null;if(e.kind==="review_requested")return Mn(n)?n:null;const i=n.last_rejection&&!n.last_rejection.superseded_at;return!n.attestation&&!i?n:null}function H0(e){if(!du(e))return[];const t=ds(e);if(e.kind==="sprint_ritual"){if(!t)return[];const a=uu(e,t);return Rh(a,{approveAction:a==="review"?"approve-inbox-entry":"sign-off-inbox-entry",size:"sm",busy:pn.has(e.id),data:{entryId:e.id,ritualId:t.id,projectId:e.project_id,ritualName:t.name,...a==="gate"?{ritualArtifact:t.artifact||""}:{}}})}const n=q0(e)?`<button type="button" class="inbox-action-btn" data-action="comment-inbox-entry"
        data-entry-id="${m(e.id)}">Comment…</button>`:"";if(!t)return n?[n]:[];const i=e.kind==="review_requested",[s,o]=Rh(i?"review":"gate",{approveAction:i?"approve-inbox-entry":"sign-off-inbox-entry",sendBackAction:"send-back-inbox-entry",size:"sm",sendBackClass:"inbox-action-btn",busy:pn.has(e.id),data:{entryId:e.id,ritualId:t.id,issueId:e.issue_id,ritualName:t.name,...i?{}:{ritualArtifact:t.artifact||""}}});return[s,o,n].filter(Boolean)}const F0=()=>["approve-inbox-entry","sign-off-inbox-entry","send-back-inbox-entry","comment-inbox-entry"].map(e=>`#${Me.id} [data-action="${e}"]`).join(", ");function Yh(e,t){document.querySelectorAll(F0()).forEach(n=>{n.dataset.entryId===e&&(t?(n.setAttribute("aria-disabled","true"),n.setAttribute("aria-busy","true")):(n.removeAttribute("aria-disabled"),n.removeAttribute("aria-busy")))})}async function pu(e,{comment:t=null}={}){if(pn.has(e))return!1;const n=le().find(l=>l.id===e),i=n?ds(n):null;if(!i)return n&&_("This is no longer waiting on a decision from you.","error"),!1;const s=uu(n,i)==="review",o=n.kind==="sprint_ritual";pn.add(e),Yh(e,!0);const a=`${s?"approve":"sign off on"} ${i.name}`;try{t&&s&&as.get(e)!==t&&(Si(await h.createComment(n.issue_id,t)),as.set(e,t)),o?s?await h.approveAttestation(i.id,n.project_id):await h.completeGateRitual(i.id,n.project_id,t||null):s?await h.approveTicketRitual(i.id,n.issue_id):await h.completeTicketGateRitual(i.id,n.issue_id,t||null)}catch(l){return pn.delete(e),Yh(e,!1),I(a,l),cs(n,{force:!0}),!1}pn.delete(e),Tt.delete(e),as.delete(e);const r=n.issue_identifier?` on ${n.issue_identifier}`:"";return o&&j0(n.project_id),_(`${s?"Approved":"Signed off on"} ${i.name}${r}.`,"success"),pi(e),!0}function U0(e){if(pn.has(e.entryId))return;const t=le().find(s=>s.id===e.entryId);if((t==null?void 0:t.kind)==="sprint_ritual"){const s=e.entryId,o=ds(t);kf(e.ritualId,e.projectId,e.ritualName,e.ritualArtifact||"",()=>{Tt.delete(s),pi(s)},!!(o!=null&&o.note_required),()=>cs(t,{force:!0}));return}const n=t?ds(t):null,i=!!(n!=null&&n.note_required);if(e.ritualArtifact||i){const s=e.entryId;Ef(e.ritualId,e.issueId,e.ritualName,e.ritualArtifact||"",()=>{Tt.delete(s),pi(s)},i,()=>{t&&cs(t,{force:!0})});return}pu(e.entryId)}function G0(e){const t=e.entryId;pn.has(t)||_f(e.ritualId,e.issueId,e.ritualName,()=>{Tt.delete(t),pi(t)})}function z0(e){const t=le().find(c=>c.id===e);if(!t||!t.issue_id||pn.has(e))return;const n=ds(t),i=!!n&&!(t.kind==="gate_pending"&&n.artifact),s=t.kind==="review_requested"?"Comment and approve":"Comment and sign off",o=t.issue_identifier||"the ticket";document.getElementById("modal-title").textContent=`Comment on ${o}`,document.getElementById("modal-content").innerHTML=`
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
    `;const a=document.getElementById("inbox-comment-form"),r=document.getElementById("inbox-comment-text"),l=document.getElementById("inbox-comment-error");r.addEventListener("input",()=>{r.value.trim()&&l.classList.add("hidden")}),r.addEventListener("keydown",c=>{if(c.key==="Enter"&&(c.metaKey||c.ctrlKey)){c.preventDefault();const d=a.querySelector('button.btn-primary[type="submit"]');a.requestSubmit?a.requestSubmit(d||void 0):d==null||d.click()}}),a.addEventListener("submit",async c=>{var v,w;if(c.preventDefault(),!r.value.trim()){l.classList.remove("hidden"),r.focus();return}const d=[...a.querySelectorAll('button[type="submit"]')];d.forEach(y=>{y.disabled=!0});const p=((v=c.submitter)==null?void 0:v.value)==="decide";if(await V0(e,r.value,{decide:p})){H();return}d.forEach(y=>{document.contains(y)&&(y.disabled=!1)});const g=le().find(y=>y.id===e);(!g||!ds(g))&&((w=a.querySelector('button[value="decide"]'))==null||w.remove())}),G(),r.focus()}async function V0(e,t,{decide:n=!1}={}){const i=(t||"").trim(),s=le().find(a=>a.id===e);if(!i||!s||!s.issue_id)return!1;if(n)return pu(e,{comment:i});if(as.get(e)===i)return as.delete(e),_(`Comment posted on ${s.issue_identifier||"the ticket"}.`,"success"),!0;let o;try{o=await h.createComment(s.issue_id,i)}catch(a){return I(`comment on ${s.issue_identifier||"the ticket"}`,a),!1}return Si(o),_(`Comment posted on ${s.issue_identifier||"the ticket"}.`,"success"),!0}const K0='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>',W0='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="12" height="3" rx="1"/><path d="M3 6v6.5a1 1 0 001 1h8a1 1 0 001-1V6M6.5 9h3"/></svg>';function Y0(e){const t=[...(e||"").trim()][0];return t?t.toUpperCase():"•"}function Vr(e){const t=!e.read_at,n=e.id===xe,i=$0[e.kind]||e.kind,s=`badge badge-inbox-${e.kind}`,o=e.kind==="sprint_ritual"&&e.project_id?re().find(c=>c.id===e.project_id):null,a=e.issue_identifier||e.document_title||(o==null?void 0:o.name)||"",r=[`data-entry-id="${m(e.id)}"`,e.issue_id?`data-issue-id="${m(e.issue_id)}"`:"",e.document_id?`data-document-id="${m(e.document_id)}"`:""].filter(Boolean).join(" "),l=`inbox-panel-${e.id}`;return`
        <div class="inbox-row${t?" inbox-row-unread":""}${n?" inbox-row-expanded":""}"
             ${r}>
            <div class="inbox-row-main">
                <button type="button" class="inbox-row-toggle" data-action="toggle-inbox-expand"
                        data-entry-id="${m(e.id)}"
                        aria-expanded="${n?"true":"false"}"${n?` aria-controls="${m(l)}"`:""}>
                    ${t?'<span class="inbox-row-unread-dot" title="Unread"></span>':'<span class="inbox-row-dot-spacer" aria-hidden="true"></span>'}
                    <span class="inbox-row-avatar" aria-hidden="true">${u(Y0(e.source_user_name))}</span>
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
                ${n?Q0(e,a,l):""}
            </div>
            <div class="inbox-row-meta">
                <span class="inbox-row-hover-actions">
                    ${t?`<button type="button" class="inbox-row-action" data-action="mark-inbox-read"
                        data-entry-id="${m(e.id)}" title="Mark read" aria-label="Mark read">${K0}</button>`:""}
                    ${e.archived_at?"":`<button type="button" class="inbox-row-archive inbox-row-action" data-action="archive-inbox-entry"
                        data-entry-id="${m(e.id)}" title="Archive (e)" aria-label="Archive">${W0}</button>`}
                </span>
                <span class="inbox-row-time">${u(y$(e.created_at))}</span>
            </div>
        </div>
    `}function Q0(e,t,n){const i=e.kind==="assignment"&&e.source_user_id&&e.issue_id,s=e.issue_id||e.document_id,o=e.source_user_name,a=t?`Open ${u(t)}`:"Open",r=du(e),l=[...r?H0(e):[],i?`<button type="button" class="inbox-action-btn" data-action="reassign-inbox-entry"
                    data-entry-id="${m(e.id)}"${os.has(e.id)?' aria-disabled="true" aria-busy="true"':""}>Reassign back${o?` to ${u(o)}`:""}</button>`:"",s?`<button type="button" class="inbox-action-btn" data-action="open-inbox-full"
                    data-entry-id="${m(e.id)}"
                    ${e.issue_id?`data-issue-id="${m(e.issue_id)}"`:""}
                    ${e.document_id?`data-document-id="${m(e.document_id)}"`:""}>${a}</button>`:"",e.archived_at?"":`<button type="button" class="inbox-action-btn" data-action="archive-inbox-entry"
                data-entry-id="${m(e.id)}">Archive</button>`].filter(Boolean).join(""),c=r?N0(e):null,d=O0[e.kind],p=o&&e.source_user_id!==e.recipient_user_id,f=c?c.meta:p&&d?Wh(o,d):"",g=c?c.body:e.body?`<div class="inbox-expanded-body">${u(e.body)}</div>`:"";return`
        <div class="inbox-row-expanded-panel" id="${m(n)}" role="region"
             aria-label="${m(e.title)}">
            ${f?`<div class="inbox-expanded-source">${f}</div>`:""}
            ${g||""}
            ${(c==null?void 0:c.after)||""}
            <div class="inbox-action-bar">${l}</div>
        </div>
    `}const Qh={all:{noun:"items",heading:"Inbox zero",description:"Approvals, mentions, assignments, and more will show up here."},approvals:{noun:"approvals",heading:"Nothing to approve",description:"Reviews, gates and sprint rituals waiting on you show up here. Rituals are the checks a project runs when tickets are claimed or closed and when a sprint closes."},mentions:{noun:"mentions",heading:"No mentions",description:"Comments that @mention you will show up here."},assigned:{noun:"assignments",heading:"Nothing newly assigned",description:"Tickets someone assigns to you will show up here."}};function us(){const e=document.getElementById(Me.id);if(!e)return;const t=le();if(Me.id!==Gr){e.innerHTML=t.length?t.map(Vr).join(""):Me.empty||"";return}if(t.length===0){const n=Qh[rt]||Qh.all;e.innerHTML=W({icon:K.inbox,heading:Vt?`No unread ${n.noun}`:n.heading,description:Vt?"Nothing unread right now.":n.description});return}e.innerHTML=X0(t)}function Z0(e,t=new Date){const n=new Date(e);if(Number.isNaN(n.getTime()))return"Older";const i=o=>new Date(o.getFullYear(),o.getMonth(),o.getDate()).getTime(),s=Math.round((i(t)-i(n))/864e5);return s<=0?"Today":s===1?"Yesterday":s<7?"Last 7 days":"Older"}function X0(e){let t="";if(rt==="approvals"){const i=[];for(;e.length&&e[0].kind==="sprint_ritual";)i.push(e[0]),e=e.slice(1);i.length&&(t=`
        <section class="inbox-group inbox-sprint-close" aria-labelledby="inbox-group-sprint">
            <h3 class="inbox-group-header" id="inbox-group-sprint">Sprint close <span class="section-count">${i.length}</span></h3>
            <p class="inbox-group-note text-muted">The sprint closes when these are done.</p>
            ${i.map(s=>Vr(s)).join("")}
        </section>`)}const n=[];for(const i of e){const s=Z0(i.created_at),o=n[n.length-1];o&&o.label===s?o.entries.push(i):n.push({label:s,entries:[i]})}return t+n.map((i,s)=>`
        <section class="inbox-group" aria-labelledby="inbox-group-${s}">
            <h3 class="inbox-group-header" id="inbox-group-${s}">${u(i.label)}</h3>
            ${i.entries.map(o=>Vr(o)).join("")}
        </section>
    `).join("")}async function J0(e){var s;const t=le().find(o=>o.id===e);if(!t||t.read_at)return;const n=new Date().toISOString();$t.set(e,{readAt:n,confirmedAfter:null});try{await h.markInboxRead(e)}catch(o){((s=$t.get(e))==null?void 0:s.readAt)===n&&$t.delete(e);const a=le().find(r=>r.id===e);a&&a.read_at===n&&(a.read_at=null,qt([...le()]),Pn([e])),console.error("Failed to mark inbox entry read:",o);return}cu(e);const i=le().find(o=>o.id===e);i&&!i.read_at?(i.read_at=n,qt([...le()]),Js(Math.max(0,Ma()-1)),ls(),Pn([e])):rs()}async function eS(){const e=A();if(!(!e||rt!=="all"))try{await h.markAllInboxRead(e.id);const t=new Date().toISOString();for(const n of le())n.read_at||$t.set(n.id,{readAt:t,confirmedAfter:ss});qt(le().map(n=>({...n,read_at:n.read_at||t}))),Js(0),ls(),us(),C()==="inbox"&&ui({background:!0})}catch(t){I("mark all inbox entries read",t)}}function tS(e){e.entryId&&J0(e.entryId),e.issueId?he(e.issueId):e.documentId&&Ee(e.documentId)}function nS(e){var n,i;const t=(n=e==null?void 0:e.dataset)==null?void 0:n.entryId;t&&((i=le().find(s=>s.id===t))!=null&&i.archived_at||pi(t))}function iS(e){var t;(t=e==null?void 0:e.dataset)!=null&&t.entryId&&Fh(e.dataset.entryId)}const sS='a[href], button, input, textarea, select, label, summary, [contenteditable]:not([contenteditable="false"])';function oS(e,t){if(!e||e===t||!e.closest)return!1;const n=e.closest(sS);return n&&n!==t&&(t!=null&&t.contains(n))?!0:!!e.closest(".inbox-row-expanded-panel")}function aS(e){var n;const t=typeof window<"u"?(n=window.getSelection)==null?void 0:n.call(window):null;return!t||t.isCollapsed||t.toString()===""||!e?!1:e.contains(t.anchorNode)||e.contains(t.focusNode)}typeof document<"u"&&document.addEventListener("toggle",e=>{var n;const t=e.target;!((n=t==null?void 0:t.classList)!=null&&n.contains("inbox-decision-asks"))||!t.dataset.entryId||(t.open?Ur.add(t.dataset.entryId):Ur.delete(t.dataset.entryId))},!0),ae({"toggle-inbox-expand":(e,t,n)=>{var i;e.type==="keydown"&&e.defaultPrevented||e.type==="click"&&aS((i=n==null?void 0:n.closest)==null?void 0:i.call(n,".inbox-row"))||oS(e.target,n)||(e.preventDefault(),t.entryId&&Fh(t.entryId))},"open-inbox-full":(e,t)=>{e.preventDefault(),tS(t)},"reassign-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&C0(t.entryId)},"close-inbox-reassign":e=>{e.preventDefault(),H()},"archive-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&pi(t.entryId)},"toggle-inbox-unread-filter":()=>D0(),"set-inbox-filter":(e,t)=>zh(t.filter==="unread"),"mark-inbox-read":(e,t)=>{e.preventDefault(),t.entryId&&L0(t.entryId)},"mark-all-inbox-read":()=>eS(),"set-inbox-kind":(e,t)=>M0(t.kind),"approve-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&pu(t.entryId)},"sign-off-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&U0(t)},"send-back-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&G0(t)},"close-inbox-comment":e=>{e.preventDefault(),H()},"comment-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&z0(t.entryId)},"retry-inbox-decision":(e,t)=>{e.preventDefault();const n=le().find(i=>i.id===t.entryId);n&&cs(n,{force:!0})},"retry-load-inbox":()=>ui({focusFirst:!0})});let Uo=[],ps=[],mi=[];function mu(){return Uo}function Zh(e){Uo=Array.isArray(e)?e:[],Xh()}function Lt(){return ps}async function Kr(e=null){try{Uo=await(e||h.getMyTeams()),Xh()}catch(t){I("load teams",t)}}function Xh(){const e=document.getElementById("team-list");Uo.length===0?e.innerHTML='<div class="dropdown-item" style="color: var(--text-secondary)">No teams yet</div>':e.innerHTML=Uo.map(t=>`
            <button class="dropdown-item" data-action="select-team" data-team-json="${m(JSON.stringify(t))}">${u(t.name)}</button>
        `).join("")}async function Wr(e,t=!1,{seed:n=null}={}){fi=null,Ti(e),nv(),document.getElementById("current-team-name").textContent=e.name;const i=document.getElementById("mobile-team-name");i&&(i.textContent=e.name);const s=document.getElementById("team-description-text");if(s&&(s.textContent=e.description||""),document.getElementById("team-dropdown").classList.add("hidden"),wf(e.id),n&&lS(n)){let o=!1;try{cS(n),fi=e.id,t?Ac():O(C()||"my-issues"),o=!0}catch(a){console.error("Failed to paint from the boot cache:",a),fi=null}if(o){Jh(e).catch(a=>console.error("Failed to refresh team data:",a));return}}await Jh(e),t?Ac():O(C()||"my-issues")}let fi=null;function rS(){var e;return fi&&fi===((e=A())==null?void 0:e.id)?fi:null}async function Jh(e){var t;await Promise.all([vt(),SS(),uS(),ck(),rs()]),((t=A())==null?void 0:t.id)===e.id&&(fi=e.id)}function lS(e){const t=new URLSearchParams(window.location.search).get("project"),n=t==null?void 0:t.toUpperCase();return!t||Array.isArray(e.projects)&&e.projects.some(i=>i.id===t||typeof i.key=="string"&&i.key.toUpperCase()===n)}function cS(e){S$(Array.isArray(e.projects)?e.projects:[]),Om(),Nm(),Zs(Array.isArray(e.labels)?e.labels:[]),ps=Array.isArray(e.members)?e.members:[],rk(e.agents),ro(Lt,bt),Di(),Sk(e.issues)}function ev(){document.getElementById("team-dropdown").classList.toggle("hidden")}function dS(){document.getElementById("user-dropdown").classList.toggle("hidden")}async function uS(){var t,n;const e=(t=A())==null?void 0:t.id;if(e)try{const i=await h.getTeamMembers(e);if(((n=A())==null?void 0:n.id)!==e)return;ps=i,ro(Lt,bt),Di()}catch(i){console.error("Failed to load team members:",i),I("load team members",i)}}function pS(){return Array(3).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
            </div>
        </div>
    `).join("")}let fu=0;async function tv(){var n,i;const e=(n=A())==null?void 0:n.id;if(!e)return;const t=++fu;try{const s=await h.getTeamMembers(e);if(t!==fu||((i=A())==null?void 0:i.id)!==e)return;ps=s,ro(Lt,bt),Di()}catch(s){if(t!==fu)return;ps=[],I("load team members",s)}mS()}function ms(){var n;const e=(n=J())==null?void 0:n.id,t=ps.find(i=>i.user_id===e);return(t==null?void 0:t.role)==="admin"||(t==null?void 0:t.role)==="owner"}function mS(){var t;const e=ms();for(const n of["invite-member-btn","edit-team-btn"])(t=document.getElementById(n))==null||t.classList.toggle("hidden",!e)}let Yr=0;async function Qr(){var i;if(!A())return;const e=++Yr,t=A().id,n=document.getElementById("team-invitations-list");n&&(n.innerHTML=pS());try{const s=await h.getTeamInvitations(t);if(e!==Yr||((i=A())==null?void 0:i.id)!==t)return;mi=s,gu()}catch(s){if(e!==Yr)return;if((s==null?void 0:s.status)===403){mi=[],gu();return}console.error("Failed to load team invitations:",s),iv(!0),document.getElementById("team-invitations-list").innerHTML=`
      <div class="empty-state empty-state-error" style="padding: 1rem">
        <h3>Couldn't load invitations</h3>
        <button class="btn btn-secondary btn-small" data-action="retry-load-team-invitations">Retry</button>
      </div>
    `}}function nv(){Yr++,mi=[],gu()}function iv(e){var t;(t=document.getElementById("people-invitations"))==null||t.classList.toggle("hidden",!e)}function gu(){const e=document.getElementById("team-invitations-list");if(!e)return;const t=document.getElementById("people-invitations-count");if(t&&(t.textContent=String(mi.length)),iv(mi.length>0),mi.length===0){e.innerHTML="";return}const n=ms();e.innerHTML=mi.map(i=>`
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
    `).join("")}function sv(){document.getElementById("modal-title").textContent="Invite Team Member",document.getElementById("modal-content").innerHTML=`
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
    `,G()}async function fS(e){e.preventDefault();const t=document.getElementById("invite-email").value,n=document.getElementById("invite-role").value;try{const i=await h.createInvitation(A().id,t,n);if(await Qr(),i&&i.accept_url)return vS(t,hS(i.accept_url),i.email_queued===!0),!1;H(),_("Invitation created. An email was queued; delivery isn't confirmed.","info")}catch(i){gS(i)?_(`${i.message} Its Cancel button is under Pending Invitations.`,"error"):I("send invitation",i)}return!1}function gS(e){if((e==null?void 0:e.status)!==409)return!1;const t=e.detail;return t&&typeof t=="object"?t.error_code==="invitation_pending":typeof t=="string"&&t.includes("pending invitation")}function ov(e){let t=String(e??"").trim();if(!t||/[/?#@\\\s%]/.test(t))return!1;t.includes(":")&&!t.startsWith("[")&&(t=`[${t}]`);let n;try{n=new URL(`http://${t}/`).hostname}catch{return!1}return n=n.replace(/\.$/,""),n==="localhost"||n.endsWith(".localhost")||/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(n)||n==="0.0.0.0"?!0:/^\[::(1|ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}|ffff:0:0)?\]$/.test(n)}function hS(e,t=window.location.origin){let n,i;try{n=new URL(e),i=new URL(t)}catch{return e}return!ov(n.hostname)||ov(i.hostname)?e:i.origin+n.pathname}function vS(e,t,n=!1){var o;const i=u(e),s=n?`An email was queued to ${i}; delivery isn't confirmed, so you can also pass on this link. You won't be able to see it again.`:`This server does not send email: send this link to ${i} yourself. You won't be able to see it again.`;document.getElementById("modal-title").textContent="Invitation Created",document.getElementById("modal-content").innerHTML=`
        <div class="api-key-created">
            <p class="warning-text">${s}</p>
            <div class="api-key-display">
                <code id="invite-link">${u(t)}</code>
                <button type="button" class="btn btn-secondary" data-action="copy-invite-link">Copy link</button>
            </div>
            <button type="button" class="btn btn-secondary" data-action="dismiss-invite-link">Done</button>
        </div>
    `,Ye()||G(),(o=document.querySelector('[data-action="copy-invite-link"]'))==null||o.focus(),av()}function av(e="invite-link"){const t=document.getElementById("modal-overlay");if(!t||typeof MutationObserver>"u")return;const n=new MutationObserver(()=>{if(!t.classList.contains("hidden"))return;n.disconnect(),document.getElementById(e)&&(document.getElementById("modal-content").innerHTML="")});n.observe(t,{attributes:!0,attributeFilter:["class"]})}async function bS(){const e=document.getElementById("invite-link");if(e)try{await navigator.clipboard.writeText(e.textContent),_("Invitation link copied","success")}catch{const t=document.createRange();t.selectNodeContents(e);const n=window.getSelection();n.removeAllRanges(),n.addRange(t),_("Could not copy: the link is selected, copy it by hand","error")}}async function yS(e){let t;try{t=await h.issueInvitationVerificationCode(A().id,e)}catch(n){I("get a verification code",n);return}$S(t)}function wS(e,t){const n=new Date(e).getTime(),i=new Date(t).getTime();if(Number.isNaN(n)||Number.isNaN(i))return"invitation time unknown";const s=Math.abs(n-i)/1e3;let o;return s<3600?o=`${Math.max(1,Math.round(s/60))} min`:s<2*86400?o=`${Math.round(s/3600)} h`:o=`${Math.round(s/86400)} days`,`${o} ${n>=i?"after":"before"} the invitation was created`}function $S(e){const t=(e==null?void 0:e.account)||{},n=t.created_at?new Date(t.created_at).toLocaleString():"",i=wS(t.created_at,e==null?void 0:e.invitation_created_at),s=e!=null&&e.expires_at?new Date(e.expires_at).toLocaleTimeString():"";document.getElementById("modal-title").textContent="Invitation Code",document.getElementById("modal-content").innerHTML=`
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
    `,Ye()||G(),av("invitation-code")}async function kS(e){if(confirm("Are you sure you want to remove this member?"))try{await h.removeMember(A().id,e),await tv(),_("Member removed!","success"),window.dispatchEvent(new CustomEvent("chaotic:member-removed",{detail:{userId:e}}))}catch(t){I("remove member",t)}}async function _S(e){try{await h.deleteInvitation(A().id,e),await Qr(),_("Invitation canceled!","success")}catch(t){I("cancel invitation",t)}}function rv(){ev(),document.getElementById("modal-title").textContent="Create Team",document.getElementById("modal-content").innerHTML=`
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
    `,G()}function ES(){A()&&(document.getElementById("modal-title").textContent="Edit Team",document.getElementById("modal-content").innerHTML=`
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
    `,G())}async function xS(e){e.preventDefault();const t={name:document.getElementById("team-name").value,key:document.getElementById("team-key").value.toUpperCase(),description:document.getElementById("team-description").value};try{const n=await h.createTeam(t);await Kr(),await Wr(n),H(),_("Team created!","success")}catch(n){I("create team",n)}return!1}async function IS(e){if(e.preventDefault(),!A())return!1;const t={name:document.getElementById("team-name").value,description:document.getElementById("team-description").value};try{const n=await h.updateTeam(A().id,t);Ti(n),document.getElementById("current-team-name").textContent=n.name;const i=document.getElementById("team-description-text");i&&(i.textContent=n.description||""),await Kr(),H(),_("Team updated!","success")}catch(n){I("update team",n)}return!1}async function SS(){var t,n;const e=(t=A())==null?void 0:t.id;if(e)try{const i=await h.getLabels(e);if(((n=A())==null?void 0:n.id)!==e)return;Zs(i)}catch(i){console.error("Failed to load labels:",i),I("load labels",i)}}document.addEventListener("click",e=>{if(!e.target.closest(".team-selector")&&!e.target.closest("#team-dropdown")){const t=document.getElementById("team-dropdown");t&&t.classList.add("hidden")}if(!e.target.closest(".user-menu")&&!e.target.closest("#user-dropdown")){const t=document.getElementById("user-dropdown");t&&t.classList.add("hidden")}}),ae({"select-team":(e,t)=>{Wr(JSON.parse(t.teamJson))},"remove-member":(e,t)=>{e!=null&&e.type&&e.type!=="click"||kS(t.userId)},"delete-invitation":(e,t)=>{e!=null&&e.type&&e.type!=="click"||_S(t.invitationId)},"issue-invitation-code":(e,t)=>{e!=null&&e.type&&e.type!=="click"||yS(t.invitationId)},"retry-load-team-invitations":()=>{Qr()},"invite-member":e=>{fS(e)},"copy-invite-link":()=>{bS()},"dismiss-invite-link":()=>{H()},"create-team":e=>{xS(e)},"update-team":e=>{IS(e)}});let Wt=null,mn=0,fs=null,gs=null,Go=null,hu=!1;function TS(){return _w()}function lv(){Ew()}function cv(e){const t=e.trim().toUpperCase().split(/\s+/).filter(Boolean);return t.length===0?"":t.length===1?t[0].substring(0,4):t.slice(0,4).map(n=>n[0]).join("")}function LS(){Wt||(Wt=document.createElement("div"),Wt.id="onboarding-overlay",Wt.className="onboarding-overlay",document.getElementById("app").appendChild(Wt))}function zo(){if(!Wt)return;const e=hu?uv():dv(),t=e[mn],n=e.map((i,s)=>`<span class="onboarding-dot${s===mn?" active":""}${s<mn?" completed":""}"></span>`).join("");Wt.innerHTML=`
        <div class="onboarding-container">
            <div class="onboarding-progress">${n}</div>
            <div class="onboarding-step">
                ${t.html}
            </div>
        </div>
    `,t.onMount&&t.onMount()}function dv(){return[{html:`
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
            `,onMount(){const e=document.getElementById("onboarding-team-name"),t=document.getElementById("onboarding-team-key");e.addEventListener("input",()=>{t.dataset.manual||(t.value=cv(e.value))}),t.addEventListener("input",()=>{t.dataset.manual="true"}),e.focus()}},{html:`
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
            `,onMount(){const e=document.getElementById("onboarding-project-name"),t=document.getElementById("onboarding-project-key");e.addEventListener("input",()=>{t.dataset.manual||(t.value=cv(e.value))}),t.addEventListener("input",()=>{t.dataset.manual="true"}),e.focus()}},{html:`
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
            `,onMount(){const e=document.getElementById("onboarding-done-team"),t=document.getElementById("onboarding-done-project"),n=document.getElementById("onboarding-done-issue");e&&fs&&(e.textContent=`${fs.name} (${fs.key})`),t&&gs&&(t.textContent=`${gs.name} (${gs.key})`),n&&Go&&(n.textContent=`${Go.identifier} - ${Go.title}`)}}]}function uv(){const e='<div class="onboarding-skip"><a href="#" data-action="onboarding-finish">Close tour</a></div>';return[{html:`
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
            `}]}function vu(e,t){const n=document.getElementById(e);n&&(n.textContent=t,n.classList.remove("hidden"))}function bu(e){const t=document.getElementById(e);t&&(t.textContent="",t.classList.add("hidden"))}function hs(e,t){const n=document.getElementById(e);n&&(n.disabled=t,t?(n.dataset.originalText=n.textContent,n.textContent="Creating..."):n.dataset.originalText&&(n.textContent=n.dataset.originalText))}function AS(){const e=hu?uv():dv();mn<e.length-1&&(mn++,zo())}function CS(){lv(),mv(),gi()}function BS(){lv(),mv(),gi()}async function DS(e){e.preventDefault(),bu("onboarding-team-error"),hs("onboarding-team-submit",!0);const t=document.getElementById("onboarding-team-name").value.trim(),n=document.getElementById("onboarding-team-key").value.toUpperCase().trim();try{fs=await h.createTeam({name:t,key:n}),mn++,zo()}catch(i){vu("onboarding-team-error",i.message||"Failed to create team"),hs("onboarding-team-submit",!1)}}async function MS(e){e.preventDefault(),bu("onboarding-project-error"),hs("onboarding-project-submit",!0);const t=document.getElementById("onboarding-project-name").value.trim(),n=document.getElementById("onboarding-project-key").value.toUpperCase().trim();try{gs=await h.createProject(fs.id,{name:t,key:n}),mn++,zo()}catch(i){vu("onboarding-project-error",i.message||"Failed to create project"),hs("onboarding-project-submit",!1)}}async function RS(e){e.preventDefault(),bu("onboarding-issue-error"),hs("onboarding-issue-submit",!0);const t=document.getElementById("onboarding-issue-title").value.trim();try{Go=await h.createIssue(gs.id,{title:t}),mn++,zo()}catch(n){vu("onboarding-issue-error",n.message||"Failed to create issue"),hs("onboarding-issue-submit",!1)}}function pv(e=!1){hu=e,mn=0,fs=null,gs=null,Go=null,LS(),zo()}function mv(){Wt&&(Wt.remove(),Wt=null)}function fv(){xw(),pv(!0)}ae({"onboarding-next":e=>{e.preventDefault(),AS()},"onboarding-skip":e=>{e.preventDefault(),CS()},"onboarding-finish":e=>{e.preventDefault(),BS()},"onboarding-create-team":e=>{DS(e)},"onboarding-create-project":e=>{MS(e)},"onboarding-create-issue":e=>{RS(e)}});const gv="/oauth/consent/";function jS(e){if(!e||!e.startsWith(gv))return null;const t=e.slice(gv.length);return/^[A-Za-z0-9_-]{16,64}$/.test(t)?t:null}function PS(e){let t;try{t=new URL(e).protocol}catch{return!1}return e.startsWith(t)?t==="https:"||t==="http:"?!0:/^[a-z][a-z0-9+-]*(\.[a-z0-9+-]+)+:$/.test(t):!1}function qS(){let e=document.getElementById("oauth-consent-screen");return e||(e=document.createElement("div"),e.id="oauth-consent-screen",e.className="screen",(document.getElementById("app")||document.body).appendChild(e)),e}function NS(e){document.querySelectorAll(".screen").forEach(t=>t.classList.add("hidden")),e.classList.remove("hidden")}const hv={builtin:"Built-in sign-in",recognized:"Recognized app",cimd:"Identified by its website",unverified:"Unverified app (registered itself)"};function Zr(e){const t=hv[e.trust]||hv.unverified,n=e.host?` · ${u(e.host)}`:"";return`<span class="oauth-badge oauth-badge-${m(e.trust)}">${u(t)}${n}</span>`}function OS(e,t){return e.teams.map(n=>`<option value="${m(n.id)}"${n.id===t?" selected":""}>${u(n.name)}</option>`).join("")}function HS(e,t){const n=e&&t?e.agents.find(o=>o.id===t):null;if(!n)return"";const i=n.owned_by_viewer?"Your agent":`${u(n.owner_name||"Another member")}'s agent`,s=n.active_api_keys?` It also has ${n.active_api_keys} active API key${n.active_api_keys===1?"":"s"}:
             disconnecting this app won't revoke them, and revoking them won't disconnect the app.`:"";return`${i}.${s}`}function vv(e,t){const n=['<option value="">Create a new agent</option>'];for(const i of e?e.agents:[]){const s=i.id===t?" selected":"",o=i.owned_by_viewer||!i.owner_name?"":` (${i.owner_name}'s)`;n.push(`<option value="${m(i.id)}"${s}>${u(i.name+o)}</option>`)}return n.join("")}function bv(e){return!e||e.projects.length===0?'<p class="oauth-muted">This team has no projects yet.</p>':e.projects.map(t=>`
        <label class="oauth-check">
            <input type="checkbox" name="oauth-project" value="${m(t.id)}">
            <span>${u(t.name)} <span class="oauth-muted">${u(t.key)}</span></span>
        </label>`).join("")}function FS(e){return e.policies.map(t=>{const n=t.available&&t.requested,i=t.available?t.requested?"":" (not requested by the app)":" (coming soon)";return`
        <label class="oauth-check${n?"":" oauth-disabled"}">
            <input type="radio" name="oauth-policy" value="${m(t.name)}"
                ${n?"":"disabled"} ${t.name==="write"&&n?"checked":""}>
            <span>${u(t.name)}${u(i)}</span>
        </label>`}).join("")}function US(e,t){const n=u(t.client.name),i=t.offline_access?`<p class="oauth-note">You stay signed in on this device while you use the app at least once every
             ${t.refresh_idle_days} days, for at most ${t.refresh_absolute_days} days. You can sign
             the device out at any time from Connected apps.</p>`:"";e.innerHTML=`
        <div class="oauth-consent oauth-app-sign-in">
            <h1>Sign in to <span class="oauth-app">${n}</span> as you?</h1>
            <p>${Zr(t.client)}</p>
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
        </div>`}function GS(e,t){if(t.acts_as==="person"){US(e,t);return}const n=t.suggested_team_id||t.teams[0]&&t.teams[0].id||"",i=t.teams.find(l=>l.id===n),s=u(t.client.name),o=t.offline_access?`<p class="oauth-note">The app asked to stay connected while you're away. It stays connected while it
             is used at least once every ${t.refresh_idle_days} days, for at most
             ${t.refresh_absolute_days} days. You can disconnect it at any time.</p>`:"",a=t.loopback_redirect?`<p class="oauth-warning">The approval goes to a program on <strong>this computer</strong>
             (${u(t.redirect_host)}). Approve only if you just started connecting an app here.</p>`:"",r=t.teams.length===0;e.innerHTML=`
        <div class="oauth-consent">
            <h1>Connect <span class="oauth-app">${s}</span> to Chaotic?</h1>
            <p>${Zr(t.client)}</p>
            <p class="oauth-redirect">Approving sends access to
                <strong class="oauth-redirect-host">${u(t.redirect_host)}</strong></p>
            ${a}
            <form id="oauth-consent-form">
                <fieldset>
                    <legend>Team</legend>
                    <select id="oauth-team" ${r?"disabled":""}>${OS(t,n)}</select>
                    ${r?'<p class="oauth-warning">You need to belong to a team first.</p>':""}
                </fieldset>
                <fieldset>
                    <legend>Acts as</legend>
                    <select id="oauth-agent">${vv(i,t.suggested_agent_id)}</select>
                    <input id="oauth-agent-name" type="text" maxlength="255"
                        value="${m(t.default_agent_name)}" aria-label="New agent name">
                    <p id="oauth-agent-info" class="oauth-note hidden"></p>
                    <p class="oauth-muted">The app works as this agent, not as you. A new agent is yours
                        and can be disconnected on its own.</p>
                </fieldset>
                <fieldset>
                    <legend>Projects</legend>
                    <p class="oauth-muted">Leave all unchecked to allow every project in the team.</p>
                    <div id="oauth-projects">${bv(i)}</div>
                </fieldset>
                <fieldset>
                    <legend>Access</legend>
                    ${FS(t)}
                </fieldset>
                ${o}
                <p id="oauth-error" class="oauth-warning hidden" role="alert"></p>
                <div class="oauth-actions">
                    <button type="button" id="oauth-deny" class="btn btn-secondary">Deny</button>
                    <button type="submit" id="oauth-approve" class="btn btn-primary" ${r?"disabled":""}>
                        Approve</button>
                </div>
            </form>
        </div>`,yu(e,t)}function yu(e,t){var o;const n=e.querySelector("#oauth-agent"),i=e.querySelector("#oauth-agent-name");n&&i&&i.classList.toggle("hidden",n.value!=="");const s=e.querySelector("#oauth-agent-info");if(s&&n&&t){const a=(o=e.querySelector("#oauth-team"))==null?void 0:o.value,r=HS(t.teams.find(l=>l.id===a),n.value);s.innerHTML=r,s.classList.toggle("hidden",r==="")}}function zS(e){if(e.querySelector(".oauth-app-sign-in-form"))return{policy:"write"};const n=e.querySelector("#oauth-agent").value||null,i=[...e.querySelectorAll('input[name="oauth-project"]:checked')].map(a=>a.value),s=e.querySelector('input[name="oauth-policy"]:checked'),o={team_id:e.querySelector("#oauth-team").value,agent_id:n,project_ids:i.length?i:null,policy:s?s.value:"write"};if(!n){const a=e.querySelector("#oauth-agent-name").value.trim();a&&(o.agent_name=a)}return o}function VS(e,t){const n=e.querySelector("#oauth-error");n&&(n.textContent=t,n.classList.remove("hidden"))}function Vo(e,t){e.innerHTML=`
        <div class="oauth-consent">
            <h1>This connection request can't be used</h1>
            <p>${u(t)}</p>
            <p>Start connecting the app again from the app itself.</p>
        </div>`}function KS(e,t){e.innerHTML=`
        <div class="oauth-consent">
            <h1>Sign in again to continue</h1>
            <p>To approve an app, sign in to Chaotic in this browser. A login made by the command-line tool
                can't approve apps.</p>
            <div class="oauth-actions">
                <button type="button" id="oauth-sign-in-again" class="btn btn-primary">Sign in again</button>
            </div>
        </div>`,e.querySelector("#oauth-sign-in-again").addEventListener("click",()=>{h.logout(),t()})}function WS(e,t,n,i){var r,l,c;const s=e.querySelector("#oauth-team");s==null||s.addEventListener("change",()=>{const d=n.teams.find(p=>p.id===s.value);e.querySelector("#oauth-agent").innerHTML=vv(d,null),e.querySelector("#oauth-projects").innerHTML=bv(d),yu(e,n)}),(r=e.querySelector("#oauth-agent"))==null||r.addEventListener("change",()=>yu(e,n));let o=!1;const a=async d=>{if(!o){o=!0;try{const p=d?await h.approveOAuthRequest(t,zS(e)):await h.denyOAuthRequest(t);if(!PS(p.redirect)){Vo(e,"The app's return address isn't one a browser should be sent to.");return}i(p.redirect)}catch(p){if(o=!1,p&&p.status===404){Vo(e,"It has expired, was already answered, or belongs to someone else.");return}VS(e,p&&p.message||"Something went wrong")}}};(l=e.querySelector("#oauth-consent-form"))==null||l.addEventListener("submit",d=>{d.preventDefault(),a(!0)}),(c=e.querySelector("#oauth-deny"))==null||c.addEventListener("click",()=>a(!1))}async function YS(e,t=i=>window.location.assign(i),n=()=>window.location.reload()){const i=qS();NS(i),i.innerHTML='<div class="oauth-consent"><p>Loading…</p></div>';let s;try{s=await h.getOAuthRequest(e)}catch(o){o&&o.status===404?Vo(i,"It has expired, was already answered, or belongs to someone else."):o&&o.status===403&&o.detail&&o.detail.error_code==="web_login_required"?KS(i,n):o&&o.status===403?Vo(i,"Only a person signed in to Chaotic can approve an app."):Vo(i,o&&o.message||"Something went wrong");return}GS(i,s),WS(i,e,s,t)}const wu="/invite/",Ko="/invite",$u="chaotic.inviteToken",yv="invite-auth-notice";let ku=null;const QS="This invitation is no longer valid.",ZS={owner:"an owner",admin:"an admin",member:"a member"};function XS(e){if(!e||!e.startsWith(wu))return null;const t=e.slice(wu.length).replace(/\/$/,"");return/^[A-Za-z0-9_-]{16,128}$/.test(t)?t:null}function wv(){const{pathname:e}=window.location,t=XS(e);if(t){ku=t;try{sessionStorage.setItem($u,t)}catch{}return history.replaceState(null,"",Ko),t}if(!$v(e))return null;let n=null;try{n=sessionStorage.getItem($u)}catch{}const i=n||ku;return i&&/^[A-Za-z0-9_-]{16,128}$/.test(i)?i:null}function $v(e){return e===Ko||e===`${Ko}/`}function kv(e){return $v(e)||!!(e&&e.startsWith(wu))}function _u(){ku=null;try{sessionStorage.removeItem($u)}catch{}}function JS(e){const t=e||"",n=t.indexOf("@"),i=n===-1?"":t.slice(0,n),s=n===-1?"":t.slice(n+1);return!i||!s?"***":i.length===1?`***@${s}`:`${i[0]}***@${s}`}function e1(){let e=document.getElementById("invite-screen");return e||(e=document.createElement("div"),e.id="invite-screen",e.className="screen",(document.getElementById("app")||document.body).appendChild(e)),e}function Eu(e){document.querySelectorAll(".screen").forEach(t=>t.classList.add("hidden")),e.classList.remove("hidden")}function _v(){const e=e1();return Xr(),Eu(e),e}function t1(){var e;(e=document.getElementById("invite-screen"))==null||e.classList.add("hidden"),Xr()}function Xr(){var e;(e=document.getElementById(yv))==null||e.remove()}function xu(e){const t=e.invited_by_name?`<strong>${u(e.invited_by_name)}</strong> invited you to join`:"You have been invited to join",n=ZS[e.role]||`a ${u(e.role)}`;return`
        <p class="invite-lead">${t}</p>
        <h1 class="invite-team">${u(e.team_name)}</h1>
        <p>on Chaotic, as ${n}.</p>
        <p class="invite-muted">Sent to <strong>${u(e.email_hint)}</strong>${n1(e)}</p>`}function n1(e){const t=new Date(e.expires_at);if(Number.isNaN(t.getTime()))return"";const n=t.toLocaleDateString(void 0,{year:"numeric",month:"long",day:"numeric"});return` · expires ${u(n)}`}const i1="Ask whoever invited you to send a new invitation.",s1="Reload the page to try again.";function Iu(e,t=QS,n=i1){e.innerHTML=`
        <div class="invite-page">
            <h1>${u(t)}</h1>
            <p class="invite-muted">${u(n)}</p>
            <div class="invite-actions">
                <a class="btn btn-secondary" href="/">Go to Chaotic</a>
            </div>
        </div>`}function o1(e){e.innerHTML=`
        <div class="invite-page">
            <h1>Open your invitation link again</h1>
            <p>This page doesn't have an invitation to show. Open the link in your
                invitation email again, all of it if it was split across lines.</p>
            <p class="invite-muted">If this happens each time you reload, your browser may be blocking
                site storage for Chaotic; open the link and accept without reloading.</p>
            <div class="invite-actions">
                <a class="btn btn-secondary" href="/">Go to Chaotic</a>
            </div>
        </div>`}function Ev(){window.location.pathname!==Ko&&history.replaceState(null,"",Ko),o1(_v())}function a1(e,t){e.innerHTML=`
        <div class="invite-page">
            ${xu(t)}
            <p>Sign in with that address to accept, or create an account with it.</p>
            <div class="invite-actions">
                <button type="button" id="invite-sign-up" class="btn btn-secondary">Create an account</button>
                <button type="button" id="invite-sign-in" class="btn btn-primary">Sign in to accept</button>
            </div>
        </div>`}function r1(e,t,n){const i=JS(n.email).toLowerCase()!==String(t.email_hint||"").toLowerCase(),s=`<p class="invite-muted">Signed in as <strong>${u(n.email)}</strong></p>`;if(i){e.innerHTML=`
            <div class="invite-page">
                ${xu(t)}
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
            ${xu(t)}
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
        </div>`}function l1(e){const t=new Date(e);return Number.isNaN(t.getTime())?"":t.toLocaleTimeString(void 0,{hour:"2-digit",minute:"2-digit"})}function c1(e,{onVerified:t,signOut:n}){const i=e.querySelector("#invite-verify"),s=e.querySelector("#invite-send-code"),o=e.querySelector("#invite-code-form"),a=e.querySelector("#invite-code"),r=e.querySelector("#invite-confirm-code"),l=e.querySelector("#invite-verify-status"),c=p=>{l.textContent=p,l.classList.remove("hidden")},d=()=>{var p;o.classList.remove("hidden"),(p=a.focus)==null||p.call(a)};s.addEventListener("click",async()=>{if(!s.disabled){s.disabled=!0;try{const p=await h.requestEmailVerification(),f=l1(p.expires_at);c(`We sent a code to ${p.email}${f?`; it works until ${f}`:""}.`),s.textContent="Send a new code",d()}catch(p){const f=p&&p.detail&&p.detail.error_code;if(p&&p.status===401){n();return}if(f==="email_already_verified"){t();return}c(p&&p.message||"Something went wrong"),p&&p.status===429&&d()}finally{s.disabled=!1}}}),o.addEventListener("submit",async p=>{var g;if(p.preventDefault(),r.disabled)return;const f=a.value.trim();if(f){r.disabled=!0;try{await h.confirmEmailVerification(f)}catch(v){r.disabled=!1;const w=v&&v.detail&&v.detail.error_code;v&&v.status===401?n():w==="email_already_verified"?t():(c(v&&v.message||"Something went wrong"),(g=a.select)==null||g.call(a));return}r.disabled=!1,i.classList.add("hidden"),t()}})}function d1(e,t){Xr();const n=document.querySelector("#auth-screen .auth-container");if(!n)return;const i=document.createElement("div");i.id=yv,i.className="invite-auth-notice",i.innerHTML=`
        <p>Sign in or create an account to join <strong>${u(e.team_name)}</strong>.
            Use the address the invitation was sent to: <strong>${u(e.email_hint)}</strong>.</p>
        <p><a href="#" id="invite-back">Back to the invitation</a></p>`,n.insertBefore(i,n.firstChild),i.querySelector("#invite-back").addEventListener("click",s=>{s.preventDefault(),Xr(),t()})}function Jr(e,t){const n=e.querySelector("#invite-error");n&&(n.textContent=t,n.classList.remove("hidden"))}async function u1(e,{user:t=null,showAuth:n,enterTeam:i,signOut:s}={}){var d,p;const o=_v();o.innerHTML='<div class="invite-page"><p>Loading invitation…</p></div>';let a;try{a=await h.getInvitation(e)}catch(f){f&&f.status===404?(_u(),Iu(o)):Iu(o,f&&f.message||"Something went wrong.",s1);return}if(!t){a1(o,a);const f=g=>{d1(a,()=>Eu(o)),n(g)};o.querySelector("#invite-sign-in").addEventListener("click",()=>f("login")),o.querySelector("#invite-sign-up").addEventListener("click",()=>f("signup"));return}r1(o,a,t),(d=o.querySelector("#invite-sign-out"))==null||d.addEventListener("click",()=>s());const r=o.querySelector("#invite-accept");if(!r)return;let l=!1;const c=async f=>{var v,w;if(l)return;l=!0,r.disabled=!0;let g;try{g=f===void 0?await h.acceptInvitation(e):await h.acceptInvitation(e,f)}catch(y){l=!1,r.disabled=!1;const k=y&&y.detail&&y.detail.error_code;if(f!==void 0&&(k==="invalid_verification_code"||k==="invitation_code_expired"||y&&y.status===429)){Jr(o,y&&y.message||"That code did not work."),(w=(v=o.querySelector("#invite-admin-code"))==null?void 0:v.select)==null||w.call(v);return}y&&y.status===401?s():y&&(y.status===404||y.status===400)?(_u(),Iu(o)):y&&y.status===403&&y.detail&&y.detail.error_code==="email_unverified"?(Jr(o,"Verify your email address to continue."),o.querySelector("#invite-accept-actions").classList.add("hidden"),o.querySelector("#invite-verify").classList.remove("hidden")):y&&y.status===403?Jr(o,`This invitation is for a different email address. Only ${a.email_hint} can accept it.`):Jr(o,y&&y.message||"Something went wrong");return}_u(),xv(o,a);try{await i(g.team_id,a.team_name)}catch(y){console.error("Joined the team but could not open it:",y),Eu(o),xv(o,a)}};r.addEventListener("click",()=>c()),(p=o.querySelector("#invite-admin-code-form"))==null||p.addEventListener("submit",f=>{f.preventDefault();const g=o.querySelector("#invite-admin-code").value.trim();g&&c(g)}),c1(o,{onVerified:()=>{o.querySelector("#invite-verify").classList.add("hidden"),o.querySelector("#invite-error").classList.add("hidden"),o.querySelector("#invite-accept-actions").classList.remove("hidden"),c()},signOut:s})}function xv(e,t){e.innerHTML=`
        <div class="invite-page">
            <h1>You joined <span class="invite-team">${u(t.team_name)}</span></h1>
            <div class="invite-actions">
                <a class="btn btn-primary" href="/">Go to ${u(t.team_name)}</a>
            </div>
        </div>`}function Su(e){return u1(e,{user:J(),showAuth:t=>{Qo(),t==="signup"?Av():Lv()},enterTeam:async(t,n)=>{history.replaceState(null,"","/"),t1(),await gi({teamId:t}),_(`You joined ${n}`,"success")},signOut:()=>{h.logout(),jt(null),Ti(null),Su(e)}})}async function Iv(){const e=wv();if(e){await Su(e);return}if(kv(window.location.pathname)){Ev();return}Qo()}async function gi({teamId:e,teamsRequest:t=null,snapshot:n=null}={}){var r,l;const i=jS(window.location.pathname);if(i){await YS(i);return}const s=wv();if(s){await Su(s);return}if(kv(window.location.pathname)){Ev();return}y1(),tf(),el(),h1();const o=!e&&((l=(r=n==null?void 0:n.teams)==null?void 0:r.find)==null?void 0:l.call(r,c=>c.id===n.teamId));if(o){await p1(n,o,t);return}await Kr(t);const a=mu();if(a.length===0&&!TS()){pv();return}a.length===0&&Kn("my-issues");try{if(a.length>0){const c=e&&a.find(d=>d.id===e)||a[0];await Wr(c,!0)}}finally{af()}}async function p1(e,t,n){Zh(e.teams);try{await Wr(t,!0,{seed:e})}finally{af()}Promise.resolve(n||Kr().then(mu)).then(async i=>{var o;if(!Array.isArray(i))return;Zh(i);const s=i.find(a=>a.id===t.id);if(!s){await f1(),window.location.reload();return}if(((o=A())==null?void 0:o.id)===s.id&&s.name!==A().name){Ti(s);const a=document.getElementById("current-team-name");a&&(a.textContent=s.name)}},i=>console.error("Failed to refresh teams:",i))}const m1=2e3;let vs=null,Sv=!1,Tv=!1;function f1(){return Tv=!0,clearTimeout(vs),vs=null,oc()}function Tu(){if(clearTimeout(vs),vs=null,Tv)return Promise.resolve();const e=J(),t=A();return!(e!=null&&e.id)||!(t!=null&&t.id)||um(ec())!==e.id||rS()!==t.id?Promise.resolve():Nw(e.id,{user:e,teams:mu(),teamId:t.id,projects:re(),labels:fc(),members:Lt(),agents:bt(),issues:Ik({maxQueries:3})})}function g1(){clearTimeout(vs),vs=setTimeout(Tu,m1)}function h1(){Sv||(Sv=!0,wk(g1),document.addEventListener("visibilitychange",v1),window.addEventListener("pagehide",b1))}function v1(){document.visibilityState==="hidden"&&Tu()}function b1(){Tu()}let bs=null,Wo=null,At=null,Ct=null;function Yo(){bs||(bs=document.getElementById("auth-screen"),Wo=document.getElementById("main-screen"),At=document.getElementById("login-form"),Ct=document.getElementById("signup-form"))}function Qo(){Yo(),bs&&bs.classList.remove("hidden"),Wo&&Wo.classList.add("hidden")}function y1(){Yo(),bs&&bs.classList.add("hidden"),Wo&&Wo.classList.remove("hidden")}function Lv(){Yo(),At&&At.classList.remove("hidden"),Ct&&Ct.classList.add("hidden")}function Av(){Yo(),At&&At.classList.add("hidden"),Ct&&Ct.classList.remove("hidden")}async function w1(e){e.preventDefault();const t=document.getElementById("login-email").value,n=document.getElementById("login-password").value;try{await h.login(t,n),jt(await h.getMe()),await gi(),_("Welcome back!","success")}catch(i){I("log in",i)}return!1}async function $1(e){e.preventDefault();const t=document.getElementById("signup-name").value,n=document.getElementById("signup-email").value,i=document.getElementById("signup-password").value;try{await h.signup(t,n,i),await h.login(n,i),jt(await h.getMe()),await gi(),_("Account created successfully!","success")}catch(s){I("sign up",s)}return!1}function Cv(){h.logout(),jt(null),Ti(null),Qo(),_("Signed out","success")}function Bv(e){return typeof e=="string"&&(e.startsWith("https://")||/^data:image\/(?:png|jpeg|webp|gif);base64,/.test(e)||/^\/api\/avatars\/[0-9a-f]{64}$/.test(e))}function el(){var i;const e=J();if(!e)return;const t=document.getElementById("user-name");if(t){t.textContent=e.name;const s=(i=t.parentElement)==null?void 0:i.querySelector(".badge-agent");s&&s.remove(),e.is_agent&&t.insertAdjacentHTML("afterend",gm(!0))}const n=document.getElementById("user-avatar");if(n){const s=e.avatar_url,o=s&&!Bv(s)&&(/^[a-z][a-z0-9+.-]*:[\\/]{2}/i.test(s)||/^data:/i.test(s)||/^[\\/]/.test(s))?null:s;o?Bv(o)?(n.className="avatar-small",n.innerHTML=`<img class="avatar-img" src="${m(o)}" alt="${m(e.name)}">`):(n.className="avatar-small avatar-emoji",n.textContent=o):(n.className="avatar-small",n.textContent=e.name.charAt(0).toUpperCase())}}function k1(){Yo();const e=At==null?void 0:At.querySelector("form");e&&e.addEventListener("submit",s=>w1(s));const t=Ct==null?void 0:Ct.querySelector("form");t&&t.addEventListener("submit",s=>$1(s));const n=At==null?void 0:At.querySelector(".auth-switch a");n&&n.addEventListener("click",s=>{s.preventDefault(),Av()});const i=Ct==null?void 0:Ct.querySelector(".auth-switch a");i&&i.addEventListener("click",s=>{s.preventDefault(),Lv()})}let Lu=[];async function Au(){try{Lu=await h.getApiKeys(),_1()}catch(e){I("load API keys",e)}}function _1(){const e=document.getElementById("api-keys-list");if(e){if(Lu.length===0){e.innerHTML=W({icon:K.dashboard,heading:"No API keys yet",description:"Create one to get started"});return}e.innerHTML=Lu.map(t=>`
        <div class="api-key-item ${t.is_active?"":"revoked"}">
            <div class="api-key-info">
                <div class="api-key-name">${u(t.name)}</div>
                <div class="api-key-meta">
                    <code class="api-key-prefix">${u(t.key_prefix)}...</code>
                    <span class="api-key-date">Created ${Le(t.created_at)}</span>
                    ${t.last_used_at?`<span class="api-key-date">Last used ${Le(t.last_used_at)}</span>`:""}
                    ${t.is_active?"":'<span class="api-key-revoked">Revoked</span>'}
                </div>
            </div>
            ${t.is_active?`
                <button class="btn btn-danger-outline" data-action="revoke-api-key" data-key-id="${m(t.id)}" data-key-name="${m(t.name)}">Revoke</button>
            `:""}
        </div>
    `).join("")}}function E1(){document.getElementById("modal-title").textContent="Create API Key",document.getElementById("modal-content").innerHTML=`
        <form data-action="create-api-key">
            <div class="form-group">
                <label for="api-key-name">Key Name</label>
                <input type="text" id="api-key-name" placeholder="e.g., CLI, CI/CD, Personal" required>
                <p class="form-help">A descriptive name to identify this key.</p>
            </div>
            <button type="submit" class="btn btn-primary">Create Key</button>
        </form>
    `,G()}async function x1(e){e.preventDefault();const t=document.getElementById("api-key-name").value.trim();try{const n=await h.createApiKey(t);H(),document.getElementById("modal-title").textContent="API Key Created",document.getElementById("modal-content").innerHTML=`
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
        `,G()}catch(n){I("create API key",n)}return!1}async function I1(){const e=document.getElementById("new-api-key").textContent;try{await navigator.clipboard.writeText(e),_("API key copied to clipboard","success")}catch{_("Failed to copy","error")}}async function S1(e,t){if(confirm(`Revoke API key "${t}"? This cannot be undone.`))try{await h.revokeApiKey(e),_("API key revoked","success"),await Au()}catch(n){I("revoke API key",n)}}ae({"create-api-key":e=>{x1(e)},"copy-api-key":()=>{I1()},"dismiss-api-key-modal":()=>{H(),Au()},"revoke-api-key":(e,t)=>{S1(t.keyId,t.keyName)}});async function T1(e){const t=e.querySelector("#current-password").value,n=e.querySelector("#new-password").value,i=e.querySelector("#confirm-new-password").value;if(n!==i)return _("The new passwords do not match","error"),!1;const s=e.querySelector('button[type="submit"]');s&&(s.disabled=!0);try{return await h.changePassword(t,n),e.reset(),_("Password changed","success"),!0}catch(o){return I("change password",o),!1}finally{s&&(s.disabled=!1)}}ae({"change-password":(e,t,n)=>{T1(n)}});let Cu=[];async function Dv(){try{Cu=await h.getConnections(),A1()}catch(e){I("load connected apps",e)}}function Bu(e){const t=e.client||{};return t.name||t.client_id||"Unknown app"}function L1(e){const t=e.team_name||"a team";if(e.project_ids===null||e.project_ids===void 0)return`all of ${t}`;const n=e.project_ids.length;return`${n} project${n===1?"":"s"} in ${t}`}function A1(){const e=document.getElementById("connected-apps-list");if(e){if(Cu.length===0){e.innerHTML=W({icon:K.dashboard,heading:"No connected apps",description:"Apps you approve over OAuth, such as an MCP connector or Chaotic for Android, appear here."});return}e.innerHTML=Cu.map(t=>t.acts_as==="person"?C1(t):`
        <div class="api-key-item connected-app-item">
            <div class="api-key-info">
                <div class="api-key-name">${u(Bu(t))} ${Zr(t.client||{trust:"unverified"})}</div>
                <div class="api-key-meta">
                    <span>as ${u(t.agent?t.agent.name:"an agent")}</span>
                    <span>${u(L1(t))}</span>
                    <span>policy ${u(t.policy)}</span>
                    <span class="api-key-date">Connected ${Le(t.created_at)}</span>
                    ${t.last_used_at?`<span class="api-key-date">Last used ${Le(t.last_used_at)}</span>`:""}
                </div>
                ${t.client&&t.client.client_id!==t.client.name?`<div class="api-key-meta"><code>${u(t.client.client_id)}</code></div>`:""}
            </div>
            <button class="btn btn-danger-outline" data-action="revoke-connection" data-connection-id="${m(t.id)}" data-connection-name="${m(Bu(t))}">Disconnect</button>
        </div>
    `).join("")}}function C1(e){const n=`${e.device_name||"A device"} · ${Bu(e)}`;return`
        <div class="api-key-item connected-app-item connected-app-device">
            <div class="api-key-info">
                <div class="api-key-name">${u(n)} ${Zr(e.client||{trust:"unverified"})}</div>
                <div class="api-key-meta">
                    <span>as you</span>
                    <span>every team you belong to</span>
                    <span class="api-key-date">Signed in ${Le(e.created_at)}</span>
                    ${e.last_used_at?`<span class="api-key-date">Last used ${Le(e.last_used_at)}</span>`:""}
                </div>
            </div>
            <button class="btn btn-danger-outline" data-action="revoke-connection" data-connection-id="${m(e.id)}" data-connection-name="${m(n)}">Sign out</button>
        </div>
    `}async function Mv(e,t){if(confirm(`Disconnect "${t}"? It stops working on its next request and has to be approved again to reconnect.`))try{await h.revokeConnection(e),_("App disconnected","success"),await Dv()}catch(n){I("disconnect app",n)}}ae({"revoke-connection":(e,t)=>{Mv(t.connectionId,t.connectionName)}});let Du=[];async function Rv(){try{Du=await h.getPushDevices(),B1()}catch(e){I("load push devices",e)}}const jv={expired:"Paused: its sign-in expired. Open the app to resume.",needs_reregistration:"Paused: the server key changed. Open the app to resume."};function Pv(e){return e.label||e.platform||"Unnamed device"}function B1(){const e=document.getElementById("push-devices-list");if(e){if(Du.length===0){e.innerHTML=W({icon:K.dashboard,heading:"No devices",description:"Phones you turn on notifications for in the Chaotic app appear here."});return}e.innerHTML=Du.map(t=>`
        <div class="api-key-item push-device-item">
            <div class="api-key-info">
                <div class="api-key-name">${u(Pv(t))}</div>
                <div class="api-key-meta">
                    ${t.platform&&t.label?`<span>${u(t.platform)}</span>`:""}
                    <span>via ${u(t.endpoint_host)}</span>
                    <span class="api-key-date">Added ${Le(t.created_at)}</span>
                    ${t.last_success_at?`<span class="api-key-date">Last notified ${Le(t.last_success_at)}</span>`:""}
                    ${t.failure_count?`<span>${u(String(t.failure_count))} failed deliveries</span>`:""}
                    ${jv[t.status]?`<span class="push-device-status">${u(jv[t.status])}</span>`:""}
                </div>
            </div>
            <button class="btn btn-danger-outline" data-action="remove-push-device" data-installation-id="${m(t.installation_id)}" data-device-name="${m(Pv(t))}">Remove</button>
        </div>
    `).join("")}}async function D1(e,t){if(confirm(`Stop sending notifications to "${t}"? The app registers again the next time it starts while signed in.`))try{await h.deletePushDevice(e),_("Device removed","success"),await Rv()}catch(n){I("remove push device",n)}}ae({"remove-push-device":(e,t)=>{D1(t.installationId,t.deviceName)}});let tl=!1,Yt=0,kt=[],nl=[],Mu=null,qv=()=>!0;const M1=/^([a-z0-9]{2,10})-(\d{1,9})$/i;function R1(e,t=()=>!0){Mu=e,qv=t}function j1(e){nl=e,kt=[...e]}function qn(){return tl}function P1(){if(tl)return;tl=!0,Yt=0,kt=[...nl];const e=document.createElement("div");e.id="command-palette-overlay",e.className="command-palette-overlay",e.onclick=n=>{n.target===e&&il()},e.innerHTML=`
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
    `,document.body.appendChild(e);const t=e.querySelector(".command-input");t.addEventListener("input",n=>q1(n.target.value)),t.addEventListener("keydown",O1),e.addEventListener("mousemove",n=>{const i=n.target.closest('[data-action="execute-command"]'),s=i?Number(i.dataset.commandIndex):-1;i&&s!==Yt&&N1(s)}),Zo(),requestAnimationFrame(()=>t.focus())}function il(){tl=!1;const e=document.getElementById("command-palette-overlay");e&&e.remove()}function q1(e){const t=e.toLowerCase().trim();if(!t)kt=[...nl];else{kt=nl.filter(s=>s.title.toLowerCase().includes(t)||s.subtitle.toLowerCase().includes(t)||s.category.toLowerCase().includes(t));const i=t.match(M1);if(i&&Mu&&qv(i[1].toUpperCase())){const s=`${i[1].toUpperCase()}-${i[2].replace(/^0+(?=\d)/,"")}`;kt.unshift({id:"open-issue",title:`Open ${s}`,subtitle:"Go to this issue",icon:"🔗",category:"Issue",action:()=>Mu(s)})}}const n=[];for(const i of kt)n.includes(i.category)||n.push(i.category);kt=n.flatMap(i=>kt.filter(s=>s.category===i)),Yt=0,Zo()}function Zo(){const e=document.getElementById("command-results");if(!e)return;if(kt.length===0){e.innerHTML='<div class="command-empty">No commands found</div>';return}const t={};kt.forEach(o=>{t[o.category]||(t[o.category]=[]),t[o.category].push(o)});let n="",i=0;for(const[o,a]of Object.entries(t)){n+=`<div class="command-group">
            <div class="command-group-title">${u(o)}</div>`;for(const r of a)n+=`
                <div class="command-item ${i===Yt?"selected":""}"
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
            `,i++;n+="</div>"}e.innerHTML=n;const s=e.querySelector(".command-item.selected");s&&s.scrollIntoView&&s.scrollIntoView({block:"nearest"})}function N1(e){Yt=e,Zo()}function Nv(e){const t=kt[e];t&&(il(),t.action())}function O1(e){switch(e.key){case"ArrowDown":e.preventDefault(),Yt=Math.min(Yt+1,kt.length-1),Zo();break;case"ArrowUp":e.preventDefault(),Yt=Math.max(Yt-1,0),Zo();break;case"Enter":e.preventDefault(),Nv(Yt);break;case"Escape":e.preventDefault(),il();break}}ae({"execute-command":(e,t)=>{Nv(Number(t.commandIndex))}});const Ru=new Map;function H1(e,t){Ru.set(e,t)}function F1(e){var n;const t=Ru.has(e)&&document.getElementById(Ru.get(e));return t?(t.focus(),(n=t.select)==null||n.call(t),!0):!1}const U1=[{title:"Navigation",shortcuts:[{key:"m",description:"Home"},{key:"i",description:"Issues"},{key:"b",description:"Issues as a board"},{key:"p",description:"Switch project"},{key:"g p",description:"Projects"},{key:"g s",description:"Sprints"},{key:"g d",description:"Documents"},{key:"g e",description:"Epics"},{key:"g r",description:"Rituals (in Project settings)"},{key:"g a",description:"Approvals"},{key:"g w",description:"Inbox"},{key:"g t",description:"People"},{key:"g ,",description:"Settings"}]},{title:"Actions",shortcuts:[{key:"⌘K",description:"Command palette"},{key:"/",description:"Filter this screen, or search issues"},{key:"c",description:"Create new item"},{key:"?",description:"Show shortcuts"},{key:"Esc",description:"Close modal / dropdown"}]},{title:"Issue List",shortcuts:[{key:"j / k",description:"Navigate list"},{key:"Enter",description:"Open selected issue"},{key:"e",description:"Edit selected issue"},{key:"s",description:"Change status"},{key:"p",description:"Change priority"},{key:"a",description:"Change assignee"}]},{title:"Issue Detail",shortcuts:[{key:"c",description:"Focus comment box"},{key:"d",description:"Edit description"},{key:"j / k",description:"Next / previous issue"},{key:"← / →",description:"Previous / next issue"},{key:"s",description:"Status"},{key:"p",description:"Priority"},{key:"a",description:"Assignee"},{key:"l",description:"Labels"},{key:"e",description:"Estimate"},{key:"t",description:"Type"},{key:"⌘⇧.",description:"Quote selection into comment"}]},{title:"Documents",shortcuts:[{key:"j / k",description:"Navigate list"},{key:"Enter",description:"Open selected document"},{key:"e",description:"Edit selected document"}]},{title:"Document Detail",shortcuts:[{key:"← / →",description:"Previous / next document"},{key:"⌘⇧.",description:"Quote selection into comment"}]},{title:"Board",shortcuts:[{key:"j / k",description:"Navigate cards"},{key:"Enter",description:"Open selected card"}]},{title:"Inbox",shortcuts:[{key:"j / k",description:"Navigate entries"},{key:"Enter",description:"Open selected entry (marks it read)"}]},{title:"General",shortcuts:[{key:"⌘Enter",description:"Submit form / comment"}]}];function G1(e){return`<div class="shortcut-row">
        <span class="shortcut-description">${u(e.description)}</span>
        <span class="shortcut-keys">${e.key.split(" / ").map(t=>`<kbd class="kbd-hint">${u(t.trim())}</kbd>`).join('<span class="shortcut-separator">/</span>')}</span>
    </div>`}function z1(e){return`<div class="shortcut-group">
        <h4 class="shortcut-group-title">${u(e.title)}</h4>
        ${e.shortcuts.map(G1).join("")}
    </div>`}function Ov(){document.getElementById("modal-title").textContent="Keyboard Shortcuts",document.getElementById("modal-content").innerHTML=`
        <div class="shortcuts-help">
            ${U1.map(z1).join("")}
        </div>
    `,G()}const sl=100,ju="status!=done,canceled",V1=["created","updated","priority","status","title","estimate"];function Ae(e){return e==null?"":u(String(e))}function Hv(e,t,n){return`<a href="/issue/${encodeURIComponent(e)}" data-action="navigate-issue" data-issue-id="${m(t)}">${Ae(n)}</a>`}function Fv(e,t){var n;return e[`${t}_name`]||((n=e[t])==null?void 0:n.name)||""}const Pu=[{id:"identifier",label:"ID",fixed:!0,render:e=>Hv(e.identifier,e.id,e.identifier)},{id:"title",label:"Title",fixed:!0,render:e=>Hv(e.identifier,e.id,e.title)},{id:"status",label:"Status",render:e=>Ae(Ke(e.status))},{id:"priority",label:"Priority",render:e=>Ae(qe(e.priority))},{id:"type",label:"Type",render:e=>Ae(We(e.issue_type))},{id:"assignee",label:"Assignee",render:e=>Ae(Fv(e,"assignee"))},{id:"creator",label:"Creator",render:e=>Ae(Fv(e,"creator"))},{id:"project",label:"Project",render:e=>Ae(e.project_key)},{id:"sprint",label:"Sprint",render:e=>Ae(e.sprint_name)},{id:"labels",label:"Labels",render:e=>(e.labels||[]).map(t=>{const n=oe(t.color);return`<span class="issue-label" style="background: ${n}20; color: ${n}">${Ae(t.name)}</span>`}).join(" ")},{id:"estimate",label:"Estimate",render:e=>Ae(e.estimate)},{id:"parent",label:"Parent",render:e=>e.parent_identifier?`<a href="/issue/${encodeURIComponent(e.parent_identifier)}" data-action="navigate-issue" data-issue-id="${m(e.parent_id)}">${Ae(e.parent_identifier)}</a>`:""},{id:"created",label:"Created",render:e=>Ae(Le(e.created_at))},{id:"updated",label:"Updated",render:e=>Ae(Le(e.updated_at))},{id:"completed",label:"Completed",render:e=>Ae(Le(e.completed_at))},{id:"due",label:"Due",render:e=>Ae(Le(e.due_date))}],ol=Object.fromEntries(Pu.map(e=>[e.id,e])),K1=Pu.filter(e=>e.fixed).map(e=>e.id),qu=["identifier","title","status","priority","assignee","updated"];function Nu(e){const t=new Set,n=[];for(const s of e||[]){const o=String(s).trim();!ol[o]||t.has(o)||(t.add(o),n.push(o))}return n.length===0?[...qu]:[...K1.filter(s=>!t.has(s)),...n]}function W1(e,t){return e.length===t.length&&e.every((n,i)=>n===t[i])}function Y1(e){const t=new URLSearchParams(e||""),n=parseInt(t.get("page")||"1",10);return{projectId:t.get("project")||null,teamScope:t.get("scope")==="team",where:t.has("where")?t.get("where"):null,order:t.get("order")||null,cols:t.has("cols")?Nu(t.get("cols").split(",")):[...qu],group:t.get("group")||null,view:t.get("view")||null,page:Number.isSafeInteger(n)&&n>=1?n:1}}function Q1(e){const t=new URLSearchParams;e.teamScope?t.set("scope","team"):e.projectId&&t.set("project",Ai(e.projectId)),e.where!==null&&e.where!==void 0&&t.set("where",e.where),e.order&&t.set("order",e.order),e.cols&&!W1(e.cols,qu)&&t.set("cols",e.cols.join(",")),e.group&&t.set("group",e.group),e.view&&t.set("view",e.view),e.page&&e.page>1&&t.set("page",String(e.page));const n=t.toString();return n?`/query?${n}`:"/query"}function Z1(e){return`'${String(e).replace(/'/g,"'\\''")}'`}function X1({where:e,order:t,teamScope:n,projectKey:i=null,limit:s=sl,skip:o=0}){const a=["chaotic","issue","list"];let r=e||"",l=null;n||i?(a.push("--all-projects"),n||(r=r?`project=${i} (${r})`:`project=${i}`)):l="Runs in your CLI's current project.",a.push("--where",Z1(r));const c=(t||"").split(",").map(d=>d.trim()).filter(Boolean);if(c.length>0){const d=c[0],p=d.startsWith("-"),f=d.replace(/^[-+]/,"");let g=null;V1.includes(f)?(a.push("--sort",f,"--order",p?"desc":"asc"),c.length>1&&(g=`The CLI sorts by one field; only "${d}" was copied.`)):g=`The CLI cannot sort by "${f}"; the order was not copied.`,g&&(l=l?`${l} ${g}`:g)}return a.push("--limit",String(s)),o>0&&a.push("--skip",String(o)),{command:a.join(" "),warning:l}}function J1(e){if(!e)return"The query failed.";if(Array.isArray(e.detail)){const t=e.detail.map(n=>n&&typeof n.msg=="string"?n.msg:"").filter(Boolean);if(t.length)return t.join("; ")}return e.message||"The query failed."}function eT(e,t){const n=Nu(t).map(o=>ol[o]),i=n.map(o=>`<th data-col="${m(o.id)}">${Ae(o.label)}</th>`).join(""),s=e.map(o=>`<tr class="query-row" data-issue-id="${m(o.id)}">${n.map(a=>`<td class="query-col-${m(a.id)}">${a.render(o)}</td>`).join("")}</tr>`).join("");return`<table class="query-table"><thead><tr>${i}</tr></thead><tbody>${s}</tbody></table>`}function tT(e,t,n){const i=e===1?"issue":"issues";if(e===0)return'<span class="query-total">0 issues</span>';const s=t>0,o=t+n<e;return`<span class="query-total">${n===0?`${e} ${i}`:`${t+1}–${t+n} of ${e} ${i}`}</span>
        <button type="button" class="btn btn-secondary btn-small" data-query-page="-1"${s?"":" disabled"}>Previous</button>
        <button type="button" class="btn btn-secondary btn-small" data-query-page="1"${o?"":" disabled"}>Next</button>`}let N=null,Ou=null,lt=null,Hu=0,ys=!1,Uv=!1;function ye(e){return document.getElementById(e)}function Gv(e){return{projectId:e.projectId,teamScope:e.teamScope,where:e.where,order:e.order,page:e.page}}function zv(e){const t=Q1({...Ou,cols:N.cols,group:N.group,view:N.view}),n=window.location.pathname+window.location.search;e==="push"&&t!==n?history.pushState({view:"query"},"",t):history.replaceState({view:"query"},"",t)}function Fu(){N&&io(N.teamScope?null:N.projectId)}function nT(){N&&(!N.teamScope&&N.projectId!==Q()?xt(N.projectId):Fu())}function iT(){const e=ye("query-columns-menu");e&&(e.innerHTML=Pu.map(t=>`
        <label class="query-column-option">
            <input type="checkbox" value="${m(t.id)}"${N.cols.includes(t.id)?" checked":""}${t.fixed?" disabled":""}>
            ${Ae(t.label)}
        </label>`).join(""))}function al(e){const t=ye("query-error");t&&(e?(t.innerHTML=`<strong>Query error:</strong> ${Ae(e)}`,t.classList.remove("hidden")):(t.innerHTML="",t.classList.add("hidden")))}function Vv(e){const t=ye("query-notice");t&&(t.textContent=e||"",t.classList.toggle("hidden",!e))}function Uu(e){var t;(t=ye("query-pager"))==null||t.querySelectorAll("button[data-query-page]").forEach(n=>{e?n.disabled=!0:n.dataset.enabled==="true"&&(n.disabled=!1)})}function Xo(){const e=ye("query-results"),t=ye("query-pager");if(!e)return;if(!lt){e.innerHTML="",t&&(t.innerHTML="");return}const{issues:n,total:i,skip:s}=lt;n.length===0?e.innerHTML=`<div class="empty-state">${i>0?"No issues on this page.":"No issues match this query."}</div>`:e.innerHTML=eT(n,N.cols),t&&(t.innerHTML=tT(i,s,n.length),t.querySelectorAll("button[data-query-page]").forEach(o=>{o.dataset.enabled=String(!o.disabled)}),ys&&Uu(!0))}async function rl(e="replace",{onSuccess:t=null,onFailure:n=null}={}){if(!N)return;const i=A(),s=N.teamScope?{teamId:i==null?void 0:i.id}:{projectId:N.projectId};if(!s.teamId&&!s.projectId){lt=null,Xo(),al(N.teamScope?"Select a team first.":"Select a project.");return}const o=++Hu,a=N.where===null?ju:N.where,r=ye("query-results");ys=!0,r&&r.classList.add("loading"),Uu(!0);const l=()=>o===Hu&&C()==="query";try{const c=await h.queryIssues({...s,where:a,order:N.order,skip:(N.page-1)*sl,limit:sl});if(!l())return;N.where=c.where,N.order=c.order||null,Ou=Gv(N),lt={issues:c.issues||[],total:c.total,skip:c.skip};const d=ye("query-where");d&&d.value.trim()===a.trim()&&(d.value=c.where),al(null),ys=!1,Xo(),zv(e),t&&t()}catch(c){if(!l())return;ys=!1,n?n():lt=null,Xo(),al(J1(c))}finally{o===Hu&&(ys=!1,r&&r.classList.remove("loading"),Uu(!1))}}function Kv(){if(!N)return;const e=ye("query-where");return N.where=e?e.value.trim():"",N.page=1,rl("push")}function sT(e){if(!N)return;const t={teamScope:N.teamScope,projectId:N.projectId,page:N.page};return N.teamScope=!e,e&&(N.projectId=e),N.page=1,Vv(null),rl("push",{onSuccess:()=>{e?xt(e):qm(),Fu()},onFailure:()=>{Object.assign(N,t),Fu()}})}function oT(e,t){if(!N||!ol[e]||ol[e].fixed)return;const n=N.cols.filter(i=>i!==e);N.cols=Nu(t?[...n,e]:n),Xo(),zv("replace")}function aT(e){if(!N||!lt||ys)return;const t=N.page+e;if(t<1||e>0&&lt.skip+lt.issues.length>=lt.total)return;const n={page:N.page,result:lt};return N.page=t,rl("push",{onFailure:()=>{N.page=n.page,lt=n.result}})}async function rT(){if(!N)return null;const e=ye("query-where"),t=e?e.value.trim():N.where??ju,n=N.teamScope?null:re().find(a=>a.id===N.projectId),{command:i,warning:s}=X1({where:t,order:N.order,teamScope:N.teamScope,projectKey:(n==null?void 0:n.key)||null,limit:sl,skip:lt?lt.skip:0}),o=ye("query-cli-preview");try{await navigator.clipboard.writeText(i),_(s?`Copied. ${s}`:"Copied CLI command",s?"warning":"success"),o&&o.classList.add("hidden")}catch{o&&(o.textContent=i,o.classList.remove("hidden")),_("Could not copy; the command is shown below the box","warning")}return i}function lT(){var e,t,n,i,s,o;Uv||(Uv=!0,(e=ye("query-where"))==null||e.addEventListener("keydown",a=>{a.key==="Enter"&&!a.shiftKey&&!a.isComposing&&(a.preventDefault(),Kv())}),(t=ye("query-run-btn"))==null||t.addEventListener("click",()=>Kv()),(n=ye("query-copy-cli-btn"))==null||n.addEventListener("click",()=>rT()),(i=ye("query-columns-btn"))==null||i.addEventListener("click",a=>{a.stopPropagation();const r=ye("query-columns-menu");if(!r)return;const l=r.classList.toggle("hidden")===!1;a.currentTarget.setAttribute("aria-expanded",String(l))}),(s=ye("query-columns-menu"))==null||s.addEventListener("change",a=>{a.target.matches('input[type="checkbox"]')&&oT(a.target.value,a.target.checked)}),(o=ye("query-pager"))==null||o.addEventListener("click",a=>{const r=a.target.closest("button[data-query-page]");!r||r.disabled||aT(Number(r.dataset.queryPage))}),document.addEventListener("click",a=>{var l;const r=ye("query-columns-menu");r&&!r.classList.contains("hidden")&&!a.target.closest("#query-columns-picker")&&(r.classList.add("hidden"),(l=ye("query-columns-btn"))==null||l.setAttribute("aria-expanded","false"))}))}function cT(){var s,o;lT();const e=Y1(window.location.search);e.projectId=no(e.projectId);const t=re();let n=null;if(!e.teamScope){const a=r=>r&&t.some(l=>l.id===r);if(!a(e.projectId)){const r=e.projectId;e.projectId=a(Q())?Q():null,r&&(n=e.projectId?"The project in this link is not available to you; showing your current project.":"The project in this link is not available to you; showing all projects.")}e.projectId||(e.teamScope=!0)}N=e,Ou=Gv(N),lt=null;const i=ye("query-where");return i&&(i.value=N.where===null?ju:N.where),(s=ye("query-cli-preview"))==null||s.classList.add("hidden"),(o=ye("query-columns-menu"))==null||o.classList.add("hidden"),nT(),iT(),al(null),Vv(n),Xo(),rl("replace")}let ws=[];function dT(){return ws}gt(e=>{e==="currentProject"&&C()==="epics"&&Nn()});let Gu=0;const $s=new Set(["done","canceled"]),zu={open:"Open",in_progress:"In progress",all_done:"All sub-issues done",needs_you:"Approvals",shipped:"Closed",all:"All"};let fn="open",Jo="",ea=new Set;H1("epics","epics-filter");function Wv(e,t){var i;return t?[e.title,e.identifier,(i=e.owner)==null?void 0:i.name,...(e.in_flight||[]).map(s=>s.title)].filter(Boolean).join(`
`).toLowerCase().includes(t):!0}async function Nn({fromMemory:e=!1}={}){var o;Xs(-1);const t=document.getElementById("epics-list");if(!t)return;const n=++Gu;t._epicProgress=null,nb(t);const i=Hc(),s=e?er("epics",i):void 0;s?Yv(s,t):t.innerHTML=Array(4).fill(0).map(()=>`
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
        `).join("");try{if(!((o=A())!=null&&o.id)){ws=[],t.innerHTML=W({icon:K.projects,heading:"Select a team",description:"Choose a team to view its epics"});return}const a=Q(),r=a?await h.getProjectEpicProgress(a):await h.getTeamEpicProgress(A().id);if(n!==Gu||(Pi("epics",i,r),s&&tr(s,r)))return;Yv(r,t)}catch(a){if(n!==Gu)return;ws=[],t.innerHTML=W({icon:K.epics,heading:"Failed to load epics",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-epics"},variant:"error"}),I("load epics",a)}}function Yv(e,t){var n;if(!((n=e==null?void 0:e.epics)!=null&&n.length)){ws=[],t.innerHTML=W({icon:K.epics,heading:"No epics found",description:"Epics help you organize related issues into larger goals",cta:{label:"Create epic",action:"showCreateEpicModal"}});return}cl(e,t)}function ta(e,t){return`${e} ${t}${e===1?"":"s"}`}function uT(e,t){return t<=0?"-":e>=t?"100%":`${Math.floor(e/t*100)}%`}function Vu(e){const t=e?new Date(e).getTime():NaN;return Number.isNaN(t)?0:t}function pT(e){const t=Ne(e);return t?/ago$|^just now$|future/.test(t)?t:`on ${t}`:""}function Qv(e){if(!e||e.length===0)return'<span class="epic-sprint-strip" aria-hidden="true"></span>';const t=Math.max(1,...e.map(i=>i.points||0));return`<span class="epic-sprint-strip" aria-label="Points closed per sprint, oldest first">${e.map(i=>{const s=i.points?Math.max(15,Math.round(i.points/t*100)):0,o=`${i.name}${i.status==="active"?" (current)":""}: ${ta(i.closed||0,"issue")} closed, ${i.points||0} pts`;return`<span class="epic-sprint-tick${i.status==="active"?" epic-sprint-current":""}" title="${m(o)}"><span class="epic-sprint-fill" style="height: ${s}%"></span></span>`}).join("")}</span>`}const Zv=[["in_progress","in progress"],["in_review","in review"],["todo","todo"],["backlog","backlog"]];function Xv(e){const n={...e.epic.children||{}};let i=Vu(e.epic.last_activity_at),s=(e.epic.awaiting_human||[]).length;for(const o of e.subs){const a=Xv(o),r=o.epic.status;ll(a.children)>0&&n[r]>0&&(n[r]-=1,n.total=(n.total||0)-1);for(const l of["total","backlog","todo","in_progress","in_review","done","canceled"])n[l]=(n[l]||0)+(a.children[l]||0);i=Math.max(i,a.last),s+=a.asks}return e.rolled={children:n,last:i,asks:s},e.rolled}function ll(e){return(e.total||0)-(e.canceled||0)}function Jv(e){return(e.backlog||0)+(e.todo||0)+(e.in_progress||0)+(e.in_review||0)}function eb(e){const t=e.rolled.children;return!$s.has(e.epic.status)&&ll(t)>0&&Jv(t)===0&&e.subs.every(n=>$s.has(n.epic.status))}const Ku={open:e=>!$s.has(e.epic.status),in_progress:e=>!$s.has(e.epic.status)&&(e.rolled.children.in_progress||0)+(e.rolled.children.in_review||0)>0,all_done:eb,needs_you:e=>e.rolled.asks>0,shipped:e=>$s.has(e.epic.status),all:()=>!0};function tb(e,t=Zv.slice(0,2)){const n=t.filter(([i])=>e[i]>0).map(([i,s])=>`${e[i]} ${s}`);return n.length?n.join(" · "):""}function mT(e){return(e.in_flight||[]).map(t=>`${t.assignee?t.assignee.name:"Unassigned"}: ${t.title}`).join(`
`)}function fT(e){const t=ll(e);if(t<=0)return'<span class="meter-label">No sub-issues</span>';const n=e.done||0,i=`${uT(n,t)} done: ${n} of ${t}`+(e.canceled?`, ${e.canceled} canceled`:"")+(Jv(e)?`
${tb(e,Zv)}`:"");return`
        <div class="meter" title="${m(i)}"><div class="meter-fill" style="width: ${Math.round(n/t*100)}%"></div></div>
        <span class="meter-label">${n} of ${t}</span>`}function gT(e,{grouped:t,depth:n,shownSubs:i}){const s=e.epic,{children:o,last:a,asks:r}=e.rolled,l=$s.has(s.status),c=s.status_pinned&&!l?' <span class="epic-status-pinned-mark" title="Status set by hand, so it no longer follows its sub-issues">✎<span class="sr-only"> (status set by hand)</span></span>':"",d=s.status==="canceled"?' <span class="epic-canceled-tag">Canceled</span>':"",p=t?`<span class="epic-project-key">${u(s.project_key)}</span> `:"",f=s.owner?Ot(s.owner.id)||s.owner:null,g=`<span class="epic-assignee" title="${m(f?It(f):"Unassigned")}">${f?ft(f,"avatar-small"):'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>'}</span>`,v=ll(o)<=0,w=[];if(l)w.push(s.completed_at?`Closed ${u(pT(s.completed_at))}`:"Closed");else if(!eb(e)){const E=tb(o),L=mT(s);E?w.push(L?`<span title="${m(L)}">${E}</span>`:E):v&&w.push("No sub-issues yet")}r&&w.push(`<span class="epic-needs-you">${ta(r,"approval")}</span>`);const y=ea.has(s.id),k=i?`<button type="button" class="epic-subs-toggle" data-epic-toggle-subs="${m(s.id)}" aria-expanded="${y}" aria-label="${y?"Hide":"Show"} ${m(ta(i,"sub-epic"))}" title="${m(ta(i,"sub-epic"))}">${y?"▾":"▸"}</button> `:"",$=a?`${s.identifier} · updated ${Ne(new Date(a).toISOString())}`:s.identifier;return`
        <div class="list-row-2line epic-row${l?" epic-row-closed":""}${v?" epic-row-empty":""}${n?" epic-row-sub":""}" data-identifier="${m(s.identifier)}" title="${m($)}" style="--epic-depth: ${n}">
            <span class="epic-spark">${Qv(s.sprints)}</span>
            <span class="list-row-title">${k}${p}${u(s.title)}${c}${d}</span>
            <span class="list-row-sub">${w.join(" · ")}</span>
            <span class="list-row-right">${fT(o)}${g}</span>
        </div>`}function cl(e,t){const n=(e==null?void 0:e.epics)||[],i=(e==null?void 0:e.untracked)||[],s=new Set([...n.map($=>$.project_key),...i.map($=>$.project_key)]).size>1,o=new Map(n.map($=>[$.id,{epic:$,subs:[],parent:null}]));for(const $ of o.values()){const E=$.epic.parent_epic_id&&o.get($.epic.parent_epic_id);E&&E!==$&&($.parent=E,E.subs.push($))}for(const $ of o.values())$.parent&&!hT($)&&($.parent=null);for(const $ of o.values())$.subs=[];for(const $ of o.values())$.parent&&$.parent.subs.push($);[...o.values()].filter($=>!$.parent).forEach(Xv);const a=Ku[fn]||Ku.open,r=$=>a($)&&Wv($.epic,Jo),l=fn==="shipped"?($,E)=>Vu(E.epic.completed_at||E.epic.last_activity_at)-Vu($.epic.completed_at||$.epic.last_activity_at):($,E)=>E.rolled.last-$.rolled.last,c=$=>{for(let E=$.parent;E;E=E.parent)if(r(E))return E;return null},d=[...o.values()].filter(r),p=new Map,f=[];for(const $ of d){const E=c($);E?(p.has(E)||p.set(E,[]),p.get(E).push($)):f.push($)}const g=[],v=($,E)=>{const L=(p.get($)||[]).sort(l);g.push(gT($,{grouped:s,depth:E,shownSubs:L.length})),ws.push($.epic),L.length&&ea.has($.epic.id)&&L.forEach(q=>v(q,E+1))};ws=[],f.sort(l).forEach($=>v($,0));const w=Object.entries(zu).map(([$,E])=>{const L=[...o.values()].filter(q=>Ku[$](q)&&Wv(q.epic,Jo)).length;return`<button type="button" class="segmented-btn${$===fn?" active":""}" data-epics-filter="${$}" aria-pressed="${$===fn}">${E} <span class="segmented-count">${L}</span></button>`}).join(""),y=i.filter($=>$.open),k=y.length&&fn!=="shipped"?`<p class="epic-untracked-note">${y.map($=>`${s?`${u($.project_key)}: `:""}${ta($.open,"open issue")}`).join(", ")} in no epic.</p>`:"";t.innerHTML=`
        <div class="epic-sections">
            <div class="segmented epic-filter" role="group" aria-label="Show">${w}</div>
            <section class="epic-section epic-section-list">
                ${g.length?`<div class="epic-section-rows">${g.join("")}</div>`:`<p class="epic-filter-empty">${Jo?`No epics in ${u(zu[fn])} match “${u(Jo)}”.`:`No epics in ${u(zu[fn])}.`}</p>`}
            </section>
            ${k}
        </div>
    `,t._epicProgress=e,nb(t),t._epicClickHandler||(t._epicClickHandler=$=>{const E=$.target.closest("[data-epics-filter]");if(E){if(E.dataset.epicsFilter===fn)return;fn=E.dataset.epicsFilter,Xs(-1),cl(t._epicProgress,t);return}const L=$.target.closest("[data-epic-toggle-subs]");if(L){const F=L.dataset.epicToggleSubs;ea.has(F)?ea.delete(F):ea.add(F),Xs(-1),cl(t._epicProgress,t);return}const q=$.target.closest(".epic-row");q&&q.dataset.identifier&&nf(q.dataset.identifier)},t.addEventListener("click",t._epicClickHandler))}function nb(e){const t=document.getElementById("epics-filter");t&&!t._epicFilterHandler&&(t._epicFilterHandler=()=>{Jo=t.value.trim().toLowerCase(),e._epicProgress&&(Xs(-1),cl(e._epicProgress,e))},t.addEventListener("input",t._epicFilterHandler),t.addEventListener("keydown",n=>{n.key==="Enter"&&(n.preventDefault(),t.blur())}))}function hT(e){const t=new Set;for(let n=e;n;n=n.parent){if(t.has(n))return!1;t.add(n)}return!0}function vT(){const e=Q(),t=re().map(n=>`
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
    `,G(),document.getElementById("create-epic-form").addEventListener("submit",bT),document.getElementById("create-epic-title").focus()}async function bT(e){e.preventDefault();const t=document.getElementById("create-epic-project").value,n=document.getElementById("create-epic-title").value.trim(),i=document.getElementById("create-epic-description").value.trim();if(!t){_("Please select a project","error");return}if(!n){_("Please enter a title","error");return}try{const s=await h.createIssue(t,{title:n,description:i||null,issue_type:"epic"});H(),_(`Created epic ${s.identifier}`,"success"),Nn()}catch(s){I("create epic",s)}}async function ib(e){try{let t;if(e.includes("-")?t=await h.getIssueByIdentifier(e):t=await h.getIssue(e),t){if(t.issue_type!=="epic"){he(t.id,!1);return}await na(t.id,!1)}else O("epics",!1)}catch{O("epics",!1)}}async function na(e,t=!0,{focus:n=null}={}){var i;try{t&&an();const s=await h.getIssue(e);if(s.issue_type!=="epic"){he(e,t);return}const{overview:o,progress:a,inbox:r}=await sb(s);t&&history.pushState({epicId:e,view:C()},"",`/epic/${s.identifier}`),document.querySelectorAll(".view").forEach(d=>d.classList.add("hidden"));const l=document.getElementById("epic-detail-view");l.classList.remove("hidden");const c={epic:s,overview:o,progress:a,inbox:r||[]};l._epicState=c,dl(l),ab(l,c),IT(l),n&&((i=document.getElementById(n))==null||i.scrollIntoView({block:"start"}))}catch(s){I("load epic",s)}}async function sb(e){var o;const t=(o=A())==null?void 0:o.id,[n,i,s]=await Promise.all([h.getEpicOverview(e.id),h.getProjectEpicProgress(e.project_id).catch(()=>null),t?h.getInbox(t,{kinds:cb,includeArchived:!0,limit:200}).catch(()=>[]):Promise.resolve([])]);return{overview:n,progress:i,inbox:s}}function hi(){const e=document.getElementById("epic-detail-view"),t=e==null?void 0:e._epicState;if(!e||e.classList.contains("hidden")||!t)return null;const n=new Set([t.epic.id]);for(const s of t.overview.tickets||[])n.add(s.id);for(const s of t.overview.issues||[])n.add(s.id);const i=new Set((t.overview.documents||[]).map(s=>s.id));return{epicId:t.epic.id,ids:n,documentIds:i}}function ob(e){if(ci()||e.querySelector(".inbox-row-expanded, [data-epic-more-activity]:disabled"))return!0;const t=document.activeElement;return!!t&&e.contains(t)&&t.matches('input, textarea, select, [contenteditable="true"]')}async function yT(e){var r,l;const t=document.getElementById("epic-detail-view");if(((r=hi())==null?void 0:r.epicId)!==e)return"dropped";if(ob(t))return"retry";const n=t._epicState;let i,s;try{if(i=await h.getIssue(e),i.issue_type!=="epic")return"dropped";s=await sb(i)}catch(c){return console.error("Failed to refresh epic:",c),"failed"}if(((l=hi())==null?void 0:l.epicId)!==e||t._epicState!==n)return"dropped";if(ob(t))return"retry";const o=window.scrollY,a={epic:i,...s,inbox:s.inbox||[]};return t._epicState=a,dl(t),ab(t,a),window.scrollY!==o&&window.scrollTo(window.scrollX,o),"rendered"}function dl(e){const t=e._epicState,n=e.querySelector("#epic-detail-content"),i=n.dataset.epicId===t.epic.id,s=r=>r.id||(r.closest(".epic-page-goal")?"goal":null),o=()=>[...n.querySelectorAll("details.epic-page-section, .epic-page-goal details")],a=i?new Map(o().map(r=>[s(r),r.open])):null;if(n.innerHTML=xT(t),n.dataset.epicId=t.epic.id,a)for(const r of o()){const l=s(r);a.has(l)&&(r.open=a.get(l))}_T(t)}function ab(e,t){const n=()=>e._epicState===t&&!e.classList.contains("hidden")&&e.querySelector("#epic-subissues");jE({get:i=>n()?(t.overview.issues||[]).find(s=>s.id===i):void 0,set:i=>{t.overview.issues=(t.overview.issues||[]).map(s=>s.id===i.id?i:s),t.overview.tickets=t.overview.tickets.map(s=>s.id===i.id?{...s,status:i.status,estimate:i.estimate,updated_at:i.updated_at||s.updated_at,completed_at:i.completed_at??null}:s),dl(e)}})}const rb={open:"Open",in_progress:"In progress",in_review:"In review",todo:"Todo",backlog:"Backlog",done:"Done",all:"All"};let vi="open";const lb=e=>e==="all"?()=>!0:e==="open"?t=>!db.has(t.status):t=>t.status===e;function wT(e){const t=Object.entries(rb).map(([s,o])=>{const a=e.filter(lb(s)).length;return`<button type="button" class="segmented-btn${s===vi?" active":""}" data-epic-sub-filter="${s}" aria-pressed="${s===vi}">${o} <span class="segmented-count">${a}</span></button>`}).join(""),n=vi==="done",i=e.filter(lb(vi)).sort((s,o)=>n?ks(o.completed_at)-ks(s.completed_at):ks(o.updated_at)-ks(s.updated_at));return`
        <div class="segmented epic-filter" role="group" aria-label="Show">${t}</div>
        ${i.length?`<div class="issues-list epic-page-issues">${i.map(di).join("")}</div>`:`<p class="epic-page-empty">No sub-issues in ${u(rb[vi])}.</p>`}`}const cb=["review_requested","gate_pending"],db=new Set(["done","canceled"]);function ks(e){const t=e?new Date(e).getTime():NaN;return Number.isNaN(t)?0:t}function $T(e){return new Set([e.epic.id,...e.overview.tickets.map(t=>t.id)])}function Wu(e){const t=$T(e);return e.inbox.filter(n=>n.issue_id&&t.has(n.issue_id)&&n.state!=="resolved")}const kT='<p class="epic-page-empty">No approvals waiting.</p>';function _T(e){if(!Wu(e).length)return;const t=()=>k0("epic-needs-you-rows",Wu(e),{empty:kT,reload:()=>{var i;const n=(i=A())==null?void 0:i.id;n&&h.getInbox(n,{kinds:cb,includeArchived:!0,limit:200}).then(s=>{e.inbox=s||[],document.getElementById("epic-needs-you-rows")&&t()}).catch(()=>{})}});t()}function Yu(e,t,n,i,{open:s=!0,collapsible:o=!1}={}){const a=`${u(t)}${n==null?"":` <span class="section-count">${n}</span>`}`;return o?`
            <details class="issue-detail-section epic-page-section" id="${e}"${s?" open":""}>
                <summary><h3>${a}</h3></summary>
                ${i}
            </details>`:`
        <section class="issue-detail-section epic-page-section" id="${e}">
            <h3>${a}</h3>
            ${i}
        </section>`}function ET(e){return`<div class="epic-page-docs">${e.map(t=>`
        <div class="epic-page-doc" data-document-id="${m(t.id)}" role="link" tabindex="0">
            <span class="epic-page-doc-icon" aria-hidden="true">${u(t.icon||"📄")}</span>
            <span class="epic-page-doc-title">${u(t.title)}</span>
            <span class="epic-page-doc-links">${(t.linked_to||[]).map(n=>`<span class="epic-page-tag">${u(n)}</span>`).join("")}</span>
            ${t.updated_at?`<span class="epic-page-when">${u(Ne(t.updated_at))}</span>`:""}
        </div>`).join("")}</div>`}function ub(e,t){return e.map(n=>`
        <div class="activity-item">
            <div class="activity-icon" aria-hidden="true">${kh(n.activity_type)}</div>
            <div class="activity-content">
                ${t.get(n.issue_id)?`<span class="epic-page-tag">${u(t.get(n.issue_id))}</span>`:""}
                <span class="activity-text">${Xd(n,{identifierOf:i=>t.get(i)})}</span>
                <span class="activity-actor">by ${u(Yd(n))}</span>
                <span class="activity-time">${Ne(n.created_at)}</span>
            </div>
        </div>`).join("")}function xT(e){var Z;const{epic:t,overview:n,progress:i}=e,s=C()||"epics",o=re().find(S=>S.id===t.project_id),a=t.assignee_id?Ot(t.assignee_id):null,r=a?It(a):null,l=(i==null?void 0:i.epics)||[],d=new Map(l.map(S=>[S.id,S])).get(t.id),p=n.tickets.filter(S=>S.issue_type!=="epic"),f=p.filter(S=>S.status==="done"),g=p.filter(S=>S.status!=="canceled"),v=S=>S.reduce((U,x)=>U+(x.estimate??1),0),w=g.length?Math.round(f.length/g.length*100):0,y=Math.max(ks(t.updated_at),...n.tickets.map(S=>ks(S.updated_at))),k=dT(),$=k.findIndex(S=>S.id===t.id),E=$>0?k[$-1]:null,L=$>=0&&$<k.length-1?k[$+1]:null,q=$>=0,F=new Map([[t.id,t.identifier],...n.tickets.map(S=>[S.id,S.identifier])]),j=Wu(e),ie=[`${ut(t.status)} ${u(Ke(t.status))}`,r?u(r):'<span class="text-muted">Unassigned</span>',y?`Updated ${u(Ne(new Date(y).toISOString()))}`:""].filter(Boolean).join(' <span class="epic-page-dot">·</span> ');return`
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
                ${t.status_pinned&&!db.has(t.status)?`
                <div class="epic-page-pinned text-muted">Status set by hand, so it no longer follows its sub-issues.
                    <button class="btn btn-secondary btn-small" data-action="epic-follow-children" data-epic-id="${m(t.id)}">Follow sub-issues</button>
                </div>`:""}

                <div class="epic-page-progress">
                    <div class="epic-detail-progress">
                        <div class="epic-detail-progress-bar">
                            <div class="epic-detail-progress-fill${w===100?" epic-progress-complete":""}" style="width: ${w}%"></div>
                        </div>
                        <div class="epic-detail-progress-label">
                            <span>${f.length} of ${g.length} sub-issues done · ${v(f)} of ${v(g)} points</span>
                            <span>${g.length?`${w}%`:"No sub-issues yet"}</span>
                        </div>
                    </div>
                </div>

                ${j.length?`
                <section class="issue-detail-section epic-page-section" id="epic-approvals" aria-label="Approvals">
                    <div id="epic-needs-you-rows" class="inbox-list epic-page-inbox"></div>
                </section>`:""}

                ${n.documents.length?Yu("epic-documents","Documents",n.documents.length,ET(n.documents)):""}

                ${n.tickets.length?Yu("epic-subissues","Sub-issues",n.tickets.length,wT(n.issues||[])):""}

                ${n.tickets.length?"":W({icon:K.issues,heading:"No sub-issues yet",description:"Break this epic down by creating sub-issues"})}

                ${Yu("epic-activity","Activity",null,`
                    <div class="activity-list" id="epic-activity-rows">
                        ${n.activities.length?ub(n.activities,F):'<p class="epic-page-empty">No activity yet.</p>'}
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
                        <span class="property-value-static">${wt(t.priority)} ${qe(t.priority)}</span>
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
                        <span class="property-value-static epic-page-sprints" title="Points closed toward this goal in each recent sprint, oldest first">${Qv(d.sprints)}</span>
                    </div>`:""}
                    <div class="property-row">
                        <span class="property-label">Created</span>
                        <span class="property-value-static">${new Date(t.created_at).toLocaleDateString()}</span>
                    </div>
                </div>
            </aside>
        </div>
    `}function IT(e){e._epicPageHandler||(e._epicPageHandler=async t=>{var r;const n=e._epicState,i=t.target.closest("[data-epic-more-activity]");if(i&&n){i.disabled=!0;try{const l=await h.getEpicOverview(n.epic.id,{activitySkip:Number(i.dataset.skip)||0}),c=new Map([[n.epic.id,n.epic.identifier],...n.overview.tickets.map(d=>[d.id,d.identifier])]);(r=e.querySelector("#epic-activity-rows"))==null||r.insertAdjacentHTML("beforeend",ub(l.activities,c)),l.more_activity?(i.dataset.skip=String((Number(i.dataset.skip)||0)+l.activities.length),i.disabled=!1):i.remove()}catch(l){i.disabled=!1,I("load activity",l)}return}const s=t.target.closest("[data-epic-sub-filter]");if(s){s.dataset.epicSubFilter!==vi&&(vi=s.dataset.epicSubFilter,dl(e));return}const o=t.target.closest('.issue-row[data-issue-type="epic"] .issue-title');if(o&&!(t.metaKey||t.ctrlKey||t.shiftKey||t.button===1)){t.preventDefault(),t.stopPropagation(),na(o.dataset.issueId);return}if(t.target.closest("#epic-needs-you-rows"))return;const a=t.target.closest(".epic-page-doc");if(a){Ee(a.dataset.documentId);return}},e.addEventListener("click",e._epicPageHandler),e.addEventListener("keydown",t=>{var i,s;if(t.key!=="Enter")return;const n=(s=(i=t.target).closest)==null?void 0:s.call(i,".epic-page-doc");n&&Ee(n.dataset.documentId)}))}ae({"navigate-epic":(e,t)=>{na(t.epicId)},"epic-open-as-ticket":(e,t)=>{he(t.epicId)},"epic-follow-children":async(e,t)=>{try{await h.updateIssue(t.epicId,{status_follows_children:!0}),_("Status now follows its sub-issues"),await na(t.epicId,!1)}catch(n){I("update epic",n)}}});function ST(e){let t=!1,n=null;return function(s){var a,r,l,c,d,p,f,g,v;if(s.metaKey||s.ctrlKey||s.altKey||s.isComposing)return;if(s.key==="Escape"&&((a=e.isInlineDropdownOpen)!=null&&a.call(e))){s.preventDefault(),e.closeInlineDropdowns();return}if(Yn(s.target)){s.key==="Escape"&&!s.defaultPrevented&&(e.isModalOpen()&&e.isModalDirty&&!e.isModalDirty()?(s.preventDefault(),e.closeModal()):s.target.blur());return}const o=e.isModalOpen();if(s.key==="Escape"){if(s.preventDefault(),o)if((r=e.isModalDirty)!=null&&r.call(e)){if(s.repeat)return;(l=e.confirmDiscardModal)!=null&&l.call(e)?e.closeModal():(c=e.focusModalField)==null||c.call(e)}else e.closeModal();else document.body.classList.contains("sidebar-open")&&e.closeSidebar?e.closeSidebar():e.leaveDetailView&&((d=e.isDetailViewActive)!=null&&d.call(e))&&e.isMenuOpen&&!e.isMenuOpen()?e.leaveDetailView():e.closeDropdowns();return}if(!o){if(s.key==="g"){t=!0,clearTimeout(n),n=setTimeout(()=>{t=!1},1e3);return}if(t){if(t=!1,clearTimeout(n),(p=e.isDetailViewActive)!=null&&p.call(e)&&["p","s","t","e","a","d"].includes(s.key))return;switch(s.key){case"i":e.navigateTo("issues");break;case"p":e.navigateTo("projects");break;case"s":e.navigateTo("sprints");break;case"d":e.navigateTo("documents");break;case"t":e.navigateTo("people");break;case"e":e.navigateTo("epics");break;case"r":e.navigateTo("rituals");break;case"w":e.navigateTo("inbox");break;case",":e.navigateTo("settings");break}return}switch(s.key){case"c":if((f=e.isDetailViewActive)!=null&&f.call(e))break;s.preventDefault(),e.showCreateIssueModal();break;case"m":s.preventDefault(),e.navigateTo("my-issues");break;case"i":s.preventDefault(),e.navigateTo("issues");break;case"b":s.preventDefault(),e.navigateTo("board");break;case"p":if((g=e.isDetailViewActive)!=null&&g.call(e))break;s.preventDefault(),(v=e.openProjectSwitcher)!=null&&v.call(e)||e.navigateTo("projects");break;case"?":s.preventDefault(),e.showKeyboardShortcutsHelp();break;case"/":s.preventDefault(),e.focusSearch();break}}}}function TT(e){return function(n){var i;if(n.metaKey||n.ctrlKey){if(n.key==="Enter"){if(e.isModalOpen()){const s=e.getModalForm();if(s)n.preventDefault(),s.dispatchEvent(new Event("submit",{cancelable:!0}));else{const o=e.getModalPrimaryBtn();o&&!o.disabled&&(n.preventDefault(),o.click())}}else{const s=(i=document.activeElement)==null?void 0:i.closest("form");s&&(n.preventDefault(),s.dispatchEvent(new Event("submit",{bubbles:!0,cancelable:!0})))}return}n.key==="k"&&(n.preventDefault(),e.isCommandPaletteOpen()?e.closeCommandPalette():e.isModalOpen()||e.openCommandPalette())}}}function gn(e,t,n=Ra){const i=document.querySelectorAll(n);i.length!==0&&(e=Math.max(0,Math.min(i.length-1,e)),i.forEach(s=>s.classList.remove("keyboard-selected")),t(e),i[e].classList.add("keyboard-selected"),i[e].scrollIntoView({block:"nearest",behavior:"smooth"}))}function pb(){const e=document.querySelector(".main-content");e&&(e.hasAttribute("tabindex")||e.setAttribute("tabindex","-1"),e.focus({preventScroll:!0}))}function ia(e){var n,i;return(i=(n=e.target).closest)!=null&&i.call(n,".sidebar-nav")?!e.metaKey&&!e.ctrlKey&&!e.altKey&&(e.key==="j"||e.key==="k")?(pb(),!1):!0:!1}function LT(e){const t=Ra;function n(s){return s<0?null:document.querySelectorAll(t)[s]||null}function i(s,o,a,r){const l=n(o);if(!l)return;const c=l.dataset.issueId;if(!c||c.startsWith("temp-"))return;s.preventDefault(),s.stopImmediatePropagation();const d=l.querySelector(`.${r}`);d&&e.showInlineDropdown&&e.showInlineDropdown(s,a,c,d)}return function(o){var l,c,d,p,f;if(e.getCurrentView()!=="issues"||(l=e.isDetailViewActive)!=null&&l.call(e)||Yn(o.target)||ia(o)||(o.key==="Enter"||o.key===" ")&&((d=(c=o.target).closest)!=null&&d.call(c,".issue-group-header"))||e.isModalOpen()||e.isCommandPaletteOpen()||(p=e.isInlineDropdownOpen)!=null&&p.call(e))return;["j","k","ArrowDown","ArrowUp"].includes(o.key)&&((f=e.beforeNavigate)==null||f.call(e));const a=document.querySelectorAll(t);if(a.length===0)return;const r=e.getSelectedIndex();switch(o.key){case"j":case"ArrowDown":o.preventDefault(),gn(r+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":o.preventDefault(),gn(r-1,e.setSelectedIndex,t);break;case"Enter":if(r>=0&&a[r]){o.preventDefault();const g=a[r].dataset.issueId;g&&!g.startsWith("temp-")&&e.viewIssue(g)}break;case"e":if(r>=0&&a[r]){o.preventDefault();const g=a[r].dataset.issueId;g&&!g.startsWith("temp-")&&e.showEditIssueModal(g)}break;case"s":i(o,r,"status","status-btn");break;case"p":i(o,r,"priority","priority-btn");break;case"a":i(o,r,"assignee","assignee-btn");break;case"Escape":r>=0&&(o.preventDefault(),a.forEach(g=>g.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function AT(e){const t="#documents-list .list-item, #documents-list .grid-item";return function(i){var a;if(e.getCurrentView()!=="documents"||(a=e.isDetailViewActive)!=null&&a.call(e)||Yn(i.target)||ia(i)||e.isModalOpen()||e.isCommandPaletteOpen())return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex();switch(i.key){case"j":case"ArrowDown":i.preventDefault(),gn(o+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":i.preventDefault(),gn(o-1,e.setSelectedIndex,t);break;case"Enter":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.documentId;r&&e.viewDocument(r)}break;case"e":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.documentId;r&&e.showEditDocumentModal&&e.showEditDocumentModal(r)}break;case"Escape":o>=0&&(i.preventDefault(),s.forEach(r=>r.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function On(){return["issue-detail-view","epic-detail-view","document-detail-view","sprint-detail-view"].some(e=>{const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")})}function CT(e){const t="#inbox-list .inbox-row";return function(i){var r,l,c,d,p,f;if(e.getCurrentView()!=="inbox"||(r=e.isDetailViewActive)!=null&&r.call(e)||Yn(i.target)||ia(i)||e.isModalOpen()||e.isCommandPaletteOpen()||i.isComposing||(l=e.isInlineDropdownOpen)!=null&&l.call(e))return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex(),a=g=>{var w,y,k,$;const v=!!((y=(w=document.activeElement)==null?void 0:w.closest)!=null&&y.call(w,"#inbox-list"));if((k=e.collapseInboxExpand)==null||k.call(e),gn(o+g,e.setSelectedIndex,t),v){const E=document.querySelector(`${t}.keyboard-selected`);($=(E==null?void 0:E.querySelector(".inbox-row-toggle"))||E)==null||$.focus({preventScroll:!0})}};switch(i.key){case"j":case"ArrowDown":i.preventDefault(),a(1);break;case"k":case"ArrowUp":i.preventDefault(),a(-1);break;case"Enter":if((d=(c=i.target).closest)!=null&&d.call(c,"#inbox-list")&&i.target.closest('a[href], button, summary, [contenteditable]:not([contenteditable="false"])'))break;o>=0&&s[o]&&(i.preventDefault(),e.toggleInboxExpand(s[o]));break;case"e":o>=0&&s[o]&&e.archiveInboxEntry&&(i.preventDefault(),e.archiveInboxEntry(s[o]));break;case"Escape":if((p=e.isEscapeLayerAbove)!=null&&p.call(e))break;if((f=e.collapseInboxExpand)!=null&&f.call(e)){i.preventDefault(),i.stopImmediatePropagation();break}o>=0&&(i.preventDefault(),i.stopImmediatePropagation(),s.forEach(g=>g.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function BT(e){const t="#kanban-board .kanban-card";return function(i){var a;if(e.getCurrentView()!=="board"||(a=e.isDetailViewActive)!=null&&a.call(e)||Yn(i.target)||ia(i)||e.isModalOpen()||e.isCommandPaletteOpen())return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex();switch(i.key){case"j":case"ArrowDown":i.preventDefault(),gn(o+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":i.preventDefault(),gn(o-1,e.setSelectedIndex,t);break;case"Enter":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.id;r&&e.viewIssue(r)}break;case"Escape":o>=0&&(i.preventDefault(),s.forEach(r=>r.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function DT(){const e=".sidebar-nav .nav-item";return function(n){const i=document.activeElement;if(!i||!i.classList.contains("nav-item"))return;const s=Array.from(document.querySelectorAll(e)),o=s.indexOf(i);if(o===-1)return;let a;switch(n.key){case"ArrowDown":a=s[Math.min(s.length-1,o+1)];break;case"ArrowUp":a=s[Math.max(0,o-1)];break;case"Home":a=s[0];break;case"End":a=s[s.length-1];break;default:return}a&&(n.preventDefault(),a.focus())}}function Qu(e){const{view:t,selector:n,open:i}=e;return function(o){var l,c,d,p;if(e.getCurrentView()!==t||(l=e.isDetailViewActive)!=null&&l.call(e)||Yn(o.target)||ia(o)||e.isModalOpen()||e.isCommandPaletteOpen()||(c=e.isInlineDropdownOpen)!=null&&c.call(e))return;const a=document.querySelectorAll(n);if(a.length===0)return;const r=e.getSelectedIndex();switch(o.key){case"j":case"ArrowDown":o.preventDefault(),gn(r+1,e.setSelectedIndex,n);break;case"k":case"ArrowUp":o.preventDefault(),gn(r-1,e.setSelectedIndex,n);break;case"Enter":if((p=(d=o.target).closest)!=null&&p.call(d,'button, a[href], [role="button"]'))break;r>=0&&a[r]&&(o.preventDefault(),i(a[r]));break;case"Escape":r>=0&&(o.preventDefault(),a.forEach(f=>f.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}const MT={document:{listLabel:"Document history",bodyField:"content",fetchList:e=>h.getDocumentRevisions(e),fetchOne:(e,t)=>h.getDocumentRevision(e,t)},issue:{listLabel:"Description history",bodyField:"description",fetchList:e=>h.getIssueDescriptionRevisions(e),fetchOne:(e,t)=>h.getIssueDescriptionRevision(e,t)}};let V=null,Hn=0;async function mb(e,t){var o,a;const n=MT[e];if(!n){I("open revision history",new Error(`Unknown entity type: ${e}`));return}const i=++Hn;V=null;let s;try{s=await n.fetchList(t)}catch(r){I("load revision history",r);return}if(i===Hn){if(V={token:i,entityType:e,entityId:t,adapter:n,revisions:s,cache:new Map,mode:"view",viewVersion:((o=s[0])==null?void 0:o.version)??null,compareFromVersion:null,compareToVersion:null},V.viewVersion!=null)try{const r=await n.fetchOne(t,V.viewVersion);if(i!==Hn)return;V.cache.set(V.viewVersion,r)}catch(r){i===Hn&&I("load revision",r)}document.getElementById("modal-title").textContent=n.listLabel,(a=document.querySelector(".modal"))==null||a.classList.add("modal-wide"),ul(),G()}}function ul(){const e=document.getElementById("modal-content");if(!e||!V)return;if(V.revisions.length===0){e.innerHTML='<p class="text-muted">No revisions yet.</p>';return}const t=RT(),n=V.mode==="compare"?PT():jT();e.innerHTML=`
    <div class="revision-viewer">
      <aside class="revision-list">${t}</aside>
      <div class="revision-panel">${n}</div>
    </div>
  `}function RT(){const e=V.revisions.map(n=>{const i=V.mode==="view"?n.version===V.viewVersion:n.version===V.compareFromVersion||n.version===V.compareToVersion,s=V.mode==="compare"?n.version===V.compareFromVersion?' <span class="rev-tag">from</span>':n.version===V.compareToVersion?' <span class="rev-tag">to</span>':"":"";return`
      <button
        class="revision-list-item${i?" is-selected":""}"
        data-action="select-revision-version"
        data-version="${n.version}"
      >
        <div class="revision-version">v${n.version}${s}</div>
        <div class="revision-meta">
          <span class="revision-author">${u(n.author_name||"Unknown")} ${Vs(n.author)}</span>
          <span class="revision-time">${Ne(n.created_at)}</span>
        </div>
      </button>
    `}).join("");return`
    <div class="revision-list-header">
      <button class="btn btn-secondary btn-tiny" data-action="toggle-revision-compare">
        ${V.mode==="compare"?"Exit compare":"Compare versions"}
      </button>
    </div>
    <div class="revision-list-items">${e}</div>
  `}function jT(){const e=V.viewVersion;if(e==null)return'<p class="text-muted">Pick a version.</p>';const t=V.cache.get(e);if(!t)return'<p class="text-muted">Loading…</p>';const n=t.title?`<h3 class="revision-snapshot-title">${u(t.title)}</h3>`:"",i=t[V.adapter.bodyField]||"",s=i?`<div class="markdown-body">${ht(i)}</div>`:'<p class="text-muted">(empty)</p>';return`
    <div class="revision-panel-header">
      <div>
        <strong>v${t.version}</strong>
        <span class="text-muted"> &middot; ${u(t.author_name||"Unknown")} &middot; ${Ne(t.created_at)}</span>
      </div>
    </div>
    ${n}
    ${s}
  `}function PT(){const e=V.compareFromVersion,t=V.compareToVersion;if(e==null||t==null)return`
      <p class="text-muted">
        Pick two versions in the sidebar to compare.
        ${e!=null?`<br>From: v${e}`:""}
        ${t!=null?`<br>To: v${t}`:""}
      </p>
    `;const n=V.cache.get(e),i=V.cache.get(t);if(!n||!i)return'<p class="text-muted">Loading…</p>';const s=n[V.adapter.bodyField]||"",o=i[V.adapter.bodyField]||"",a=qT(s,o);let r="";return"title"in n&&n.title!==i.title&&(r=`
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
  `}function qT(e,t){const n=e.split(`
`),i=t.split(`
`),s=NT(n,i);return s.every(a=>a.type==="equal")?'<p class="text-muted">No changes.</p>':`<div class="revision-diff">${s.map(a=>a.type==="equal"?a.lines.map(r=>`<div class="diff-line diff-context">${u(r)||"&nbsp;"}</div>`).join(""):a.type==="add"?a.lines.map(r=>`<div class="diff-line diff-add">+ ${u(r)||"&nbsp;"}</div>`).join(""):a.type==="del"?a.lines.map(r=>`<div class="diff-line diff-del">- ${u(r)||"&nbsp;"}</div>`).join(""):"").join("")}</div>`}function NT(e,t){const n=e.length,i=t.length,s=Array(n+1).fill(null).map(()=>new Int32Array(i+1));for(let l=n-1;l>=0;l--)for(let c=i-1;c>=0;c--)e[l]===t[c]?s[l][c]=s[l+1][c+1]+1:s[l][c]=Math.max(s[l+1][c],s[l][c+1]);const o=[];let a=0,r=0;for(;a<n&&r<i;)e[a]===t[r]?(sa(o,"equal",e[a]),a++,r++):s[a+1][r]>=s[a][r+1]?(sa(o,"del",e[a]),a++):(sa(o,"add",t[r]),r++);for(;a<n;)sa(o,"del",e[a++]);for(;r<i;)sa(o,"add",t[r++]);return o}function sa(e,t,n){const i=e[e.length-1];i&&i.type===t?i.lines.push(n):e.push({type:t,lines:[n]})}async function OT(e){if(!V)return;const t=V.token,n=V;if(!n.cache.has(e))try{const i=await n.adapter.fetchOne(n.entityId,e);if(V!==n||Hn!==t)return;n.cache.set(e,i)}catch(i){V===n&&Hn===t&&I("load revision",i);return}n.mode==="view"?n.viewVersion=e:n.compareFromVersion==null?n.compareFromVersion=e:n.compareToVersion==null&&e!==n.compareFromVersion?e<n.compareFromVersion?(n.compareToVersion=n.compareFromVersion,n.compareFromVersion=e):n.compareToVersion=e:e<n.compareFromVersion?(n.compareToVersion=n.compareFromVersion,n.compareFromVersion=e):e!==n.compareFromVersion&&(n.compareToVersion=e),ul()}function HT(){if(!V)return;const e=V.token,t=V;if(t.mode==="view"){t.mode="compare";const n=t.viewVersion,i=t.revisions.findIndex(a=>a.version===n);if(i>=0&&i+1<t.revisions.length){const a=t.revisions[i+1].version;t.compareFromVersion=a,t.compareToVersion=n}else t.compareFromVersion=n,t.compareToVersion=null;let s=null;const o=[t.compareFromVersion,t.compareToVersion].filter(a=>a!=null&&!t.cache.has(a));Promise.all(o.map(a=>t.adapter.fetchOne(t.entityId,a).then(r=>{V===t&&Hn===e&&t.cache.set(a,r)}).catch(r=>{s||(s=r)}))).then(()=>{V!==t||Hn!==e||(s&&I("load revisions to compare",s),ul())})}else t.mode="view",t.compareFromVersion=null,t.compareToVersion=null;ul()}ae({"show-document-revisions":(e,t)=>{mb("document",t.documentId)},"show-issue-description-revisions":(e,t)=>{mb("issue",t.issueId)},"select-revision-version":(e,t)=>{OT(Number(t.version))},"toggle-revision-compare":()=>{HT()},"close-revision-viewer":()=>{V=null,H()}});function pl(e){return bt().find(t=>t.id===(e==null?void 0:e.user_id))||null}function fb(e){if(!e)return"Team-wide";const t=re().find(n=>n.id===e);return t?`Project ${t.key}`:"One project"}function gb(e,t=J()){return!(e!=null&&e.is_agent)||!t||!pl(e)?!1:e.owner_id===t.id||ms()}function hb(e){const t=pl(e);return t?!!t.can_register:(e==null?void 0:e.kind)==="service"}function FT(e,t){var n,i;return((n=bt().find(s=>s.id===e))==null?void 0:n.name)||((i=t.find(s=>s.user_id===e))==null?void 0:i.name)}function hn(e,t){return`<dt>${u(e)}</dt><dd>${t}</dd>`}function ml(e,t){return e?`<a href="/people/${m(e)}" data-action="view-person" data-user-id="${m(e)}">${u(t||"Unknown")}</a>`:u(t||"Unknown")}function UT(e,t=[]){if(!(e!=null&&e.is_agent))return"";const n=pl(e);if(!n)return`
        <section class="agent-profile-section">
            <div class="section-header"><h3>Access</h3></div>
            <dl class="agent-access">
                ${hn("Scope","A guest from another team, with a membership here")}
                ${hn("Owner",ml(e.owner_id,e.owner_name))}
            </dl>
        </section>`;const i=(n.kind||e.kind)==="session",s=hb(e),o=[hn("Scope",u(fb(n.agent_project_id??e.project_id))),hn("Owner",ml(e.owner_id||n.parent_user_id,e.owner_name||n.parent_user_name))];if(n.is_active===!1&&o.push(hn("Status","Deactivated: its keys no longer sign in")),i){const f=n.registered_by_id;o.push(hn("Registered by",f?ml(f,FT(f,t)):"A registrar")),o.push(hn("Last used",n.last_used_at?u(Le(n.last_used_at)):"Never"))}else o.push(hn("Registrar",s?"Yes: registers one identity per session and cannot write as itself":"No"));if(s){const f=bt().filter(g=>g.registered_by_id===e.user_id&&g.is_active!==!1);o.push(hn("Sessions registered",f.length?f.map(g=>ml(g.id,g.name)).join(", "):"None active"))}const a=gb(e),r=m(e.user_id),l=m(e.name||"Agent"),c=n.is_active!==!1,d=a?`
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
    `}let vb=0;async function fl(e){var r;if(((r=document.getElementById("agent-credentials"))==null?void 0:r.dataset.agentId)!==e)return;const t=++vb;let n,i;try{[n,i]=await Promise.all([h.getAgentKeys(e),h.getConnections().catch(()=>[])])}catch(l){n=null,console.error("Failed to load agent credentials:",l)}if(t!==vb)return;const s=document.getElementById("agent-credentials");if(!s||s.dataset.agentId!==e)return;if(s.removeAttribute("aria-busy"),n===null){s.innerHTML='<p class="person-bio-empty">Couldn’t load its keys.</p>';return}const o=(i||[]).filter(l=>{var c;return l.acts_as!=="person"&&((c=l.agent)==null?void 0:c.id)===e}),a=n.filter(l=>l.is_active);if(!a.length&&!o.length){s.innerHTML='<p class="person-bio-empty">No active keys or connected apps.</p>';return}s.innerHTML=[...a.map(l=>`
            <div class="list-row-2line">
                <div class="list-row-main">
                    <div class="list-row-title">API key <code>${u(l.key_prefix||"")}…</code>${l.name?` · ${u(l.name)}`:""}</div>
                    <div class="list-row-sub">Created ${u(Le(l.created_at))}${l.owner_name?` by ${u(l.owner_name)}`:""} · ${l.last_used_at?`last used ${u(Le(l.last_used_at))}`:"never used"}</div>
                </div>
                <div class="list-row-right">
                    <button class="btn btn-danger-outline btn-small" data-action="revoke-agent-key" data-key-id="${m(l.id)}" data-agent-id="${m(e)}">Revoke</button>
                </div>
            </div>`),...o.map(l=>{var d;const c=((d=l.client)==null?void 0:d.name)||"An app";return`
            <div class="list-row-2line">
                <div class="list-row-main">
                    <div class="list-row-title">Connected app: ${u(c)}</div>
                    <div class="list-row-sub">Acts as this agent · connected ${u(Le(l.created_at))}${l.last_used_at?` · last used ${u(Le(l.last_used_at))}`:""}</div>
                </div>
                <div class="list-row-right">
                    <button class="btn btn-danger-outline btn-small" data-action="revoke-agent-connection" data-connection-id="${m(l.id)}" data-connection-name="${m(c)}" data-agent-id="${m(e)}">Disconnect</button>
                </div>
            </div>`})].join("")}async function GT(e,t){if(confirm("Revoke this key? Anything signing in with it stops working at once."))try{await h.revokeApiKey(e),fl(t)}catch(n){I("revoke the key",n)}}const gl={bio:4e3,pronouns:40,tagline:120,name:255};let Re=[],oa=null,bb=new Map,Zu=!1,hl=0,aa=null,_s=null,ra=null,vl=!1,Xu=0,Ju={teamId:null,role:null};async function yb(e,t){const n=await h.getTeamRoster(e,{includeIdle:t}),i=J(),s=Array.isArray(n)?n.find(o=>o.user_id===(i==null?void 0:i.id)):null;return Ju={teamId:e,role:(s==null?void 0:s.role)??null},n}function zT(e,t){!t||oa!==e||(Re=Re.map(n=>n.user_id===t.user_id?t:n))}function VT(){return Array(4).fill(0).map(()=>`
        <div class="list-row-2line person-row-skeleton">
            <div class="skeleton skeleton-title"></div>
        </div>
    `).join("")}async function KT(e){try{const t=await h.getTeamIssues(e,{status:["in_progress"],sort_by:"updated",order:"desc",limit:200}),n=new Map;for(const i of t||[])i.assignee_id&&(n.has(i.assignee_id)||n.set(i.assignee_id,[]),n.get(i.assignee_id).push(i));return n}catch(t){return console.error("Failed to load what the team is working on:",t),new Map}}async function bl(){const e=A();if(!e)return;const t=++hl,n=Zu,i=document.getElementById("people-list");i&&(i.innerHTML=VT(),i.setAttribute("aria-busy","true"));const s=document.getElementById("people-show-idle");s&&(s.checked=Zu),tv().then(()=>{t===hl&&(ms()?Qr():nv(),oa===e.id&&Es())});try{const[o,a]=await Promise.all([yb(e.id,n),KT(e.id)]);if(t!==hl)return;Re=o,oa=e.id,bb=a,Es()}catch(o){if(t!==hl)return;i==null||i.removeAttribute("aria-busy"),i&&(i.innerHTML=W({icon:K.team,heading:"Couldn't load the roster",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-people"},variant:"error"})),I("load the roster",o)}}function yl(e){if(!e.is_agent){const i=e.role||"member";return i.charAt(0).toUpperCase()+i.slice(1)}const n=[e.kind==="session"?"Session":e.kind==="service"?"Registrar":"Agent"];return e.owner_name&&n.push(`of ${e.owner_name}`),e.idle&&n.push("· idle"),n.join(" ")}function WT(e){const t=bb.get(e.user_id)||[];if(t.length){const[n]=t,i=t.length>1?` and ${t.length-1} more`:"";return`<span class="status-dot status-dot-in_progress" aria-hidden="true"></span>Working on ${u(n.identifier)} ${u(n.title)}${i}`}return e.is_agent?`${e.owner_name?`Agent of ${u(e.owner_name)}`:"Agent"}${e.idle?" · idle":""}`:e.tagline?u(e.tagline):u(yl(e))}function YT(e){const t=m(e.user_id),n=e.mention_handle?` <span class="person-row-handle">@${u(e.mention_handle)}</span>`:"",i=[];return e.is_agent?(i.push(`<span class="badge badge-neutral">${u(fb(e.project_id))}</span>`),hb(e)?i.push('<span class="badge badge-accent">Registrar</span>'):e.kind==="session"&&i.push('<span class="badge badge-neutral">Session</span>')):e.role&&e.role!=="member"&&i.push(`<span class="badge badge-neutral">${u(yl(e))}</span>`),`
        <a class="list-row-2line person-row${e.idle?" person-row-idle":""}"
           href="/people/${t}" data-action="view-person" data-user-id="${t}">
            <span class="person-row-avatar" aria-hidden="true">${ft(e,`avatar person-avatar${e.is_agent?" person-avatar-agent":""}`)}</span>
            <span class="list-row-main">
                <span class="list-row-title">${u(e.name)}${n}</span>
                <span class="list-row-sub">${WT(e)}</span>
            </span>
            <span class="list-row-right">${i.join("")}</span>
        </a>
    `}function wb(e,t,n,i=""){return`
        <div class="section-header people-section-header">
            <h3>${e} <span class="section-count">${t.length}</span></h3>${i}
        </div>
        <div class="people-rows">${t.map(YT).join("")||`<p class="people-empty">${n}</p>`}</div>
    `}function Es(){const e=document.getElementById("people-list");if(!e)return;e.removeAttribute("aria-busy");const t=Re.filter(o=>!o.is_agent),n=Re.filter(o=>o.is_agent),i=J(),s=i?`<button class="btn btn-secondary btn-small" data-action="edit-profile" data-user-id="${m(i.id)}">Edit your profile</button>`:"";e.innerHTML=wb("Humans",t,"No one yet.",s)+wb("Agents",n,"No agents yet.")+QT()}function QT(){var s;if(!ms())return"";const e=new Set(Re.map(o=>o.user_id)),t=new Set(bt().map(o=>o.id)),n=(s=J())==null?void 0:s.id,i=Lt().filter(o=>!e.has(o.user_id)&&!t.has(o.user_id));return i.length?`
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
    `:""}function ZT(e){return{user_id:e.id,name:e.name,avatar_url:e.avatar_url,pronouns:e.pronouns,tagline:e.tagline,bio:e.bio,mention_handle:null,is_agent:!0,role:null,kind:e.kind,owner_id:e.parent_user_id,owner_name:e.parent_user_name,project_id:e.agent_project_id,idle:!!e.idle,joined_at:e.created_at}}function XT(e){var i,s,o;const t=(i=A())==null?void 0:i.id;if(!t||!e)return!1;let n=null;return e.id===((s=J())==null?void 0:s.id)&&Ju.teamId===t?n=Ju.role:oa===t&&(n=((o=Re.find(a=>a.user_id===e.id))==null?void 0:o.role)??null),n==="admin"||n==="owner"}function $b(e,t=J()){return!e||!t?!1:e.user_id===t.id?!0:!!e.is_agent&&(e.owner_id===t.id||XT(t))}async function kb(e,t,{fresh:n=!1}={}){if(!n&&oa===e){const o=Re.find(a=>a.user_id===t);if(o)return o}const s=(await yb(e,!0)).find(o=>o.user_id===t)||null;return zT(e,s),s}let _b=0,la=null;async function wl(e,t=!0){var r;t&&an(),ef();const n=++_b,i=A();if(!i)return;const s=window.location.pathname,o=()=>{var l;return n!==_b||((l=A())==null?void 0:l.id)!==i.id||window.location.pathname!==s};let a;try{a=await kb(i.id,e)}catch(l){if(o())return;I("load this profile",l),t||history.replaceState({view:"people"},"","/people"),O("people",t);return}if(!o()){if(!a){const l=bt().find(c=>c.id===e);l&&(a=ZT(l))}if(!a){_("Not on this team’s roster","error"),t||history.replaceState({view:"people"},"","/people"),O("people",t);return}t&&history.pushState({personId:e,view:"people"},"",`/people/${encodeURIComponent(e)}`),Kn("people"),oo("people"),ep(a),window.scrollTo(0,0),(r=document.querySelector("#person-detail-view .person-profile-name"))==null||r.focus({preventScroll:!0})}}function JT(){let e=document.getElementById("person-detail-view");return e||(e=document.createElement("div"),e.id="person-detail-view",e.className="view",document.querySelector(".main-content").appendChild(e)),e}function ep(e,{withIssues:t=!0}={}){var l;document.querySelectorAll(".view").forEach(c=>c.classList.add("hidden"));const n=JT();n.classList.remove("hidden"),n.dataset.userId=e.user_id,la=e;const i=m(e.user_id),s=$b(e),o=e.user_id===((l=J())==null?void 0:l.id),a=e.bio?`<div class="person-bio markdown-body">${ei(e.bio)}</div>`:`<p class="person-bio-empty">${o?"You haven’t written a bio yet.":"No bio yet."}</p>`,r=e.joined_at?`<span>Joined ${u(new Date(e.joined_at).toLocaleDateString())}</span>`:"";n.innerHTML=`
        <div class="view-header">
            <a href="/people" class="person-back" data-action="back-to-roster">← Roster</a>
            <div class="view-actions">
                ${s?`<button class="btn btn-primary" data-action="edit-profile" data-user-id="${i}">${o?"Edit your profile":"Edit profile"}</button>`:""}
            </div>
        </div>
        <div class="person-profile">
            ${ft(e,"avatar person-avatar-large")}
            <div class="person-profile-body">
                <h2 class="person-profile-name" tabindex="-1">${u(e.name)}${e.pronouns?`<span class="person-pronouns">${u(e.pronouns)}</span>`:""}</h2>
                ${e.mention_handle?`<div class="person-handle">@${u(e.mention_handle)}</div>`:""}
                ${e.tagline?`<div class="person-tagline">${u(e.tagline)}</div>`:""}
                <div class="person-role">${u(yl(e))}${r?" · ":""}${r}</div>
            </div>
        </div>
        ${a}
        <div class="person-sections">
            <section class="person-work">
                <div class="section-header"><h3>Working on</h3></div>
                <div id="person-issues" class="person-issues"><div class="skeleton skeleton-title"></div></div>
            </section>
            ${e.is_agent?UT(e,Re):""}
            ${!e.is_agent||!pl(e)?eL(e):""}
        </div>
    `,t&&iL(e.user_id),gb(e)&&fl(e.user_id)}function eL(e){var i;if(!ms())return"";const t=Lt().find(s=>s.user_id===e.user_id);if(!t)return"";const n=e.user_id!==((i=J())==null?void 0:i.id)&&t.role!=="owner";return`
        <section class="agent-profile-section">
            <div class="section-header"><h3>Membership</h3></div>
            <dl class="agent-access">
                <dt>Role</dt><dd>${u(yl(e))}</dd>
                ${t.user_email?`<dt>Email</dt><dd>${u(t.user_email)}</dd>`:""}
            </dl>
            ${n?`<div class="agent-profile-actions"><button class="btn btn-danger-outline" data-action="remove-member" data-user-id="${m(e.user_id)}">Remove from team</button></div>`:""}
        </section>
    `}function $l(){const e=document.getElementById("people-view");return!!e&&!e.classList.contains("hidden")}function tL(e){const{agentId:t,deleted:n,created:i,credentials:s}=e.detail||{};if(s){fl(t);return}if(n){Re=Re.filter(o=>o.user_id!==t),ca(t)?O("people"):$l()&&Es();return}if(i){$l()&&bl();return}ca(t)&&la?ep(la):$l()&&Es()}function nL(e){const{userId:t}=e.detail||{};Re=Re.filter(n=>n.user_id!==t),ca(t)?O("people"):$l()&&Es()}typeof window<"u"&&(window.addEventListener("chaotic:agent-changed",tL),window.addEventListener("chaotic:member-removed",nL));const Eb=["in_progress","in_review","todo"];let xb=0;async function iL(e){const t=A();if(!t)return;const n=++xb;let i;try{i=await h.getTeamIssues(t.id,{assignee_id:e,status:Eb,sort_by:"status",order:"asc",limit:20})}catch(a){i=null,console.error("Failed to load their issues:",a)}if(n!==xb)return;const s=document.getElementById("person-issues");if(!s)return;if(i===null){s.innerHTML='<p class="person-bio-empty">Couldn’t load their issues.</p>';return}if(!i.length){s.innerHTML='<p class="person-bio-empty">Nothing open assigned.</p>';return}const o=a=>Eb.indexOf(a.status);s.innerHTML=[...i].sort((a,r)=>o(a)-o(r)).map(a=>`
        <a class="person-issue" href="/issue/${encodeURIComponent(a.identifier)}" data-action="person-open-issue" data-identifier="${m(a.identifier)}">
            <span class="person-issue-id">${u(a.identifier)}</span>
            <span class="person-issue-title">${u(a.title)}</span>
            <span class="person-issue-status">${u(String(a.status).replace("_"," "))}</span>
        </a>
    `).join("")}const tp=["name","avatar_url","pronouns","tagline","bio"];function sL(e){const t=(n,i)=>{const s=String(i??"").replace(/\r\n?/g,`
`);return n==="bio"&&s.startsWith(`
`)?s.slice(1):s};return Object.fromEntries(tp.map(n=>[n,t(n,e==null?void 0:e[n])]))}let np=0;async function oL(e){var l;const t=J(),n=A();if(!t||!n)return;const i=++np,s=window.location.pathname;let o;try{o=await kb(n.id,e,{fresh:!0})}catch(c){i===np&&I("load this profile",c);return}if(i!==np||window.location.pathname!==s||((l=A())==null?void 0:l.id)!==n.id||(!o&&e===t.id&&(o={...t,user_id:t.id}),!o||!$b(o,t)))return;aa=e,ra=o,_s=sL(o),Xu++;const a=e===t.id,r=c=>m(c||"");document.getElementById("modal-title").textContent=a?"Edit your profile":`Edit ${o.name}`,document.getElementById("modal-content").innerHTML=`
        <form data-action="save-profile">
            <div class="form-group">
                <label for="profile-name">Name</label>
                <input type="text" id="profile-name" value="${r(o.name)}" maxlength="${gl.name}" required>
            </div>
            <div class="form-group">
                <label for="profile-avatar">Avatar</label>
                <input type="text" id="profile-avatar" value="${r(o.avatar_url)}" placeholder="An emoji, or an https image URL">
            </div>
            <div class="form-group">
                <label for="profile-photo">Photo</label>
                <div class="profile-photo-row">
                    <input type="file" id="profile-photo" accept="image/png,image/jpeg,image/webp,image/gif" data-action="pick-profile-photo"${da?" disabled":""}>
                    <button type="button" class="btn btn-secondary btn-small${ac.test(o.avatar_url||"")?"":" hidden"}" id="profile-photo-remove" data-action="remove-profile-photo"${da?" disabled":""}>Remove photo</button>
                </div>
                <p class="form-help">Uploads at once, cropped square and resized to ${Tb}px.</p>
            </div>
            <div class="form-group">
                <label for="profile-pronouns">Pronouns</label>
                <input type="text" id="profile-pronouns" value="${r(o.pronouns)}" maxlength="${gl.pronouns}" placeholder="e.g. they/them">
            </div>
            <div class="form-group">
                <label for="profile-tagline">Tagline</label>
                <input type="text" id="profile-tagline" value="${r(o.tagline)}" maxlength="${gl.tagline}" placeholder="One line under your name">
            </div>
            <div class="form-group">
                <label for="profile-bio">Bio</label>
                <textarea id="profile-bio" rows="8" maxlength="${gl.bio}" placeholder="Markdown: who you are, what you work on, how to work with you">${u(o.bio||"")}</textarea>
                <p class="form-help">Leave a field blank to clear it.</p>
            </div>
            <button type="submit" class="btn btn-primary"${vl?" disabled":""}>Save</button>
        </form>
    `,G()}function aL(e,t=null){const n=o=>{var a;return((a=e.querySelector(`#${o}`))==null?void 0:a.value)??""},i={name:n("profile-name"),avatar_url:n("profile-avatar").trim(),pronouns:n("profile-pronouns"),tagline:n("profile-tagline"),bio:n("profile-bio")},s={};for(const o of tp){const a=t?String(t[o]??""):null;(o==="avatar_url"?i[o]===(a==null?void 0:a.trim()):i[o]===a)||(s[o]=o==="avatar_url"?i[o]||null:i[o])}return s}function Ib(e){var i;const t=window.scrollY,n=document.getElementById("person-issues");ep(e,{withIssues:!1}),n&&((i=document.getElementById("person-issues"))==null||i.replaceWith(n)),window.scrollTo(0,t)}function ca(e){const t=document.getElementById("person-detail-view");return!!t&&!t.classList.contains("hidden")&&t.dataset.userId===e}function Sb(){aa=null,_s=null,ra=null,H()}async function rL(e){e.preventDefault();const t=aa;if(!t||vl)return;const n=e.target.closest("form")||e.target,i=aL(n,_s);if(!Object.keys(i).length){Sb();return}const s=J(),o=t===(s==null?void 0:s.id),a=ra,r=Xu,l=n.querySelector('button[type="submit"]');vl=!0,l&&(l.disabled=!0);try{const c=o?await h.updateMe(i):await h.updateAgent(t,i),d=Object.fromEntries(tp.map(p=>[p,(c==null?void 0:c[p])??null]));Re=Re.map(p=>p.user_id===t?{...p,...d}:p),o&&(jt({...s,...d}),el()),r===Xu&&Sb(),_("Profile saved","success"),ca(t)?Ib({...a,...d}):Es()}catch(c){I("save the profile",c)}finally{vl=!1,l&&(l.disabled=!1);const c=document.querySelector('#modal-content form[data-action="save-profile"] button[type="submit"]');c&&(c.disabled=!1)}}const Tb=256;async function lL(e,t=Tb){var l;const n=await createImageBitmap(e),i=Math.min(n.width,n.height),s=document.createElement("canvas");s.width=t,s.height=t,s.getContext("2d").drawImage(n,(n.width-i)/2,(n.height-i)/2,i,i,0,0,t,t),(l=n.close)==null||l.call(n);const o=c=>new Promise(d=>s.toBlob(d,c,.9)),a=await o("image/webp");let r=a&&a.type==="image/webp"?a:null;if(!r){const c=s.getContext("2d");c.globalCompositeOperation="destination-over",c.fillStyle="#fff",c.fillRect(0,0,t,t),r=await o("image/jpeg")}if(!r)throw new Error("This browser could not convert the picture. Try a PNG or JPEG file.");return r}let da=!1;function Lb(e){for(const t of["profile-photo","profile-photo-remove"]){const n=document.getElementById(t);n&&(n.disabled=e)}}function cL(e,t){var s;if(!e||!t||t.id&&t.id!==e)return;const n=t.avatar_url??null;Re=Re.map(o=>o.user_id===e?{...o,avatar_url:n}:o);const i=J();if(i&&i.id===e&&(jt({...i,avatar_url:n}),el()),aa===e&&_s){const o=document.getElementById("profile-avatar");o&&(o.value=n||""),_s={..._s,avatar_url:n||""},ra={...ra,avatar_url:n},(s=document.getElementById("profile-photo-remove"))==null||s.classList.toggle("hidden",!ac.test(n||""))}la&&ca(e)&&Ib({...la,avatar_url:n})}function Ab(){const e=J(),t=aa||(e==null?void 0:e.id);return t?{userId:t,self:t===(e==null?void 0:e.id)}:null}async function Cb(e,t,n,i){if(!(da||!e)){da=!0,Lb(!0);try{cL(e.userId,await t()),_(n,"success")}catch(s){I(i,s)}finally{da=!1,Lb(!1)}}}async function dL(e,t=lL){var s;const n=(s=e.files)==null?void 0:s[0];if(!n)return;const i=Ab();try{await Cb(i,async()=>{const o=await t(n);return i.self?h.uploadAvatar(o):h.uploadAgentAvatar(i.userId,o)},"Photo uploaded","upload the photo")}finally{e.value=""}}function uL(){const e=Ab();return Cb(e,()=>e.self?h.deleteAvatar():h.deleteAgentAvatar(e.userId),"Photo removed","remove the photo")}function ip(e){return e.metaKey||e.ctrlKey||e.shiftKey||e.button===1}ae({"view-person":(e,t)=>{e.type!=="click"||ip(e)||(e.preventDefault(),wl(t.userId))},"edit-profile":(e,t)=>{e.type==="click"&&(e.preventDefault(),oL(t.userId))},"view-my-profile":e=>{var n;if(e.type!=="click")return;e.preventDefault(),(n=document.getElementById("user-dropdown"))==null||n.classList.add("hidden");const t=J();t&&wl(t.id)},"pick-profile-photo":(e,t,n)=>{e.type==="change"&&dL(n)},"remove-profile-photo":e=>{e.type==="click"&&uL()},"save-profile":e=>{rL(e)},"retry-load-people":e=>{e.type==="click"&&bl()},"person-open-issue":(e,t)=>{e.type!=="click"||ip(e)||(e.preventDefault(),Ga(t.identifier))},"revoke-agent-key":(e,t)=>{e.type==="click"&&GT(t.keyId,t.agentId)},"revoke-agent-connection":async(e,t)=>{e.type==="click"&&(await Mv(t.connectionId,t.connectionName),fl(t.agentId))},"back-to-roster":e=>{e.type!=="click"||ip(e)||(e.preventDefault(),O("people"))},"toggle-people-idle":(e,t,n)=>{e.type==="change"&&(Zu=!!n.checked,bl())}});const pL=[{key:"backlog",label:"Backlog"},{key:"todo",label:"Todo"},{key:"in_progress",label:"In Progress"},{key:"in_review",label:"In Review"},{key:"done",label:"Done"}];let Bt=[],kl=null,_l=null,sp=0;gt(e=>{e==="currentProject"&&C()==="board"&&ua()});async function ua({fromMemory:e=!1}={}){Ba(-1);const t=++sp,n=Q();if(!n){const a=document.getElementById("kanban-board");a&&(a.innerHTML=re().length===0?W({icon:K.projects,heading:"No projects yet",description:"Create a project first to add a board",cta:{label:"Create project",action:"showCreateProjectModal"}}):W({icon:K.board,heading:"Select a project",description:"Board shows one project at a time. Pick one in the sidebar switcher, or press P."}));return}const i=document.getElementById("kanban-board"),s=Hc(),o=e?er("board",s):void 0;o?(Bt=o,kl=s,C()==="board"&&Pt(Bt),xs()):i&&(i.innerHTML=Array(4).fill(0).map(()=>`
            <div class="kanban-column" style="opacity: 0.5;">
                <div class="kanban-column-header">
                    <div class="skeleton skeleton-title" style="width: 80px;"></div>
                </div>
                <div class="skeleton" style="height: 60px; border-radius: 6px; margin-bottom: 8px;"></div>
                <div class="skeleton" style="height: 60px; border-radius: 6px;"></div>
            </div>
        `).join(""));try{const a=await h.getIssues({project_id:n});if(t!==sp)return;const r=o&&tr(Bt,a);Bt=a,kl=s,Pi("board",s,a),C()==="board"&&Pt(Bt),r||xs()}catch(a){if(t!==sp)return;i&&(i.innerHTML=W({icon:K.issues,heading:"Failed to load board",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-board"},variant:"error"})),I("load board",a)}}const op=Uw(()=>ua(),200);function xs(){var n;const e=document.getElementById("kanban-board");if(!e)return;const t=(n=e.querySelector(".kanban-card.keyboard-selected"))==null?void 0:n.dataset.id;kl&&Pi("board",kl,Bt),e.innerHTML=pL.map(i=>{const s=Bt.filter(o=>o.status===i.key);return`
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
                    `:s.map(mL).join("")}
                </div>
            </div>
        `}).join(""),fL(t)}function mL(e){const t=e.assignee_id?Ot(e.assignee_id):null,n=t?It(t):null,i=e.estimate!=null?_n(e.estimate,e.project_id):"",s=Ha(e.estimate,e.project_id),o=(e.labels||[]).slice(0,2);return`
        <div class="kanban-card" draggable="true" data-action="board-card" data-id="${m(e.id)}" data-identifier="${m(e.identifier)}">
            <div class="kanban-card-top">
                <span class="kanban-card-identifier">${u(e.identifier)}</span>
                ${n?`<span class="kanban-card-assignee" title="${m(n)}">${ft(t,"avatar-small")}</span>`:""}
            </div>
            <div class="kanban-card-title">${u(e.title)}</div>
            <div class="kanban-card-meta">
                <span class="kanban-card-priority" title="Priority: ${m(qe(e.priority))}">${wt(e.priority)}</span>
                ${i?`<span class="estimate-badge${s?" out-of-scale":""}"${s?' title="Estimate outside current scale"':""}>${u(i)}</span>`:""}
                ${o.map(a=>`<span class="issue-label" title="${m(a.name)}" style="background: ${oe(a.color)}20; color: ${oe(a.color)}">${u(a.name)}</span>`).join("")}
            </div>
        </div>
    `}function fL(e){const t=Im();if(t<0)return;const n=document.querySelectorAll("#kanban-board .kanban-card");if(n.length===0){Ba(-1);return}let i=e?Array.prototype.findIndex.call(n,s=>s.dataset.id===e):-1;i<0&&(i=Math.min(t,n.length-1)),Ba(i),n[i].classList.add("keyboard-selected")}function gL(e,t){e.dataTransfer.setData("text/plain",t.dataset.id),_l=t.dataset.id,t.classList.add("dragging")}function hL(e,t){t.classList.remove("dragging"),_l=null}function Bb(e){const t=Bt.find(n=>n.id===_l);return!!t&&t.status===e}function vL(e,t){e.preventDefault(),!Bb(t.dataset.status)&&t.classList.add("drag-over")}function bL(e,t){t.classList.remove("drag-over")}function yL(e,t){e.preventDefault();const n=Bt.find(i=>i.id===t.dataset.id);n&&Bb(n.status)||t.classList.add("drag-over")}function wL(e,t){t.classList.remove("drag-over")}async function $L(e,t){e.preventDefault(),t.classList.remove("drag-over");const n=e.dataTransfer.getData("text/plain"),i=t.dataset.status,s=Bt.find(a=>a.id===n);if(!s)return;const o=s.status;if(o!==i){s.status=i,xs();try{const a=await h.updateIssue(n,{status:i});_("Status updated","success"),Eo(a)}catch(a){s.status=o,xs(),I("update status",a)}}}async function kL(e,t){e.preventDefault(),t.classList.remove("drag-over");const n=_l||e.dataTransfer.getData("text/plain"),i=t.dataset.id;if(!n||!i||n===i)return;const s=t.closest(".kanban-column"),o=s==null?void 0:s.dataset.status;if(!o)return;const a=Bt.find(l=>l.id===n);if(!a)return;const r=a.status;if(r!==o){a.status=o,xs();try{const l=await h.updateIssue(n,{status:o});_("Status updated","success"),Eo(l)}catch(l){a.status=r,xs(),I("update status",l)}}}ae({"board-card":(e,t,n)=>{e.type==="click"?e.metaKey||e.ctrlKey||e.shiftKey||e.button===1?window.open(`/issue/${encodeURIComponent(t.identifier)}`,"_blank"):(e.preventDefault(),he(t.id)):e.type==="dragstart"?gL(e,n):e.type==="dragend"?hL(e,n):e.type==="dragover"?yL(e,n):e.type==="dragleave"?wL(e,n):e.type==="drop"&&kL(e,n)},"board-column":(e,t,n)=>{e.type==="dragover"?vL(e,n):e.type==="dragleave"?bL(e,n):e.type==="drop"&&$L(e,n)},"retry-load-board":()=>ua()});const Is=1e3,_L=300*1e3,EL=80;let Y=null,Db=!1;function xL(e,t){return`/${e}/${encodeURIComponent(t)}/chat`}function IL(){let e=document.getElementById("channel-view");return e||(e=document.createElement("div"),e.id="channel-view",e.className="view hidden",document.querySelector(".main-content").appendChild(e)),e}function Mb(){const e=document.getElementById("channel-view");return!!(Y&&e&&!e.classList.contains("hidden"))}async function Rb(e,t){const n=[];for(let i=0;;i+=Is){const s=e==="issue"?await h.getCommentsPage(t,{skip:i,limit:Is}):await h.getDocumentCommentsPage(t,{skip:i,limit:Is});if(n.push(...s||[]),!s||s.length<Is)return n}}async function ap(e,t,{push:n=!0}={}){let i;try{if(e==="issue"){const s=await h.getIssueByIdentifier(t);i={id:s.id,title:`${s.identifier} · ${s.title}`,projectId:s.project_id}}else{const s=await h.getDocument(t);i={id:s.id,title:s.title,projectId:s.project_id||null}}i.comments=await Rb(e,i.id)}catch(s){return I(`open this ${e==="issue"?"ticket":"document"}'s chat`,s),!1}return Y={kind:e,ref:t,...i},n&&history.pushState({channel:{kind:e,ref:t}},"",xL(e,t)),Db||(Db=!0,Be("comment",ML),Be("connection:reconnected",()=>{Mb()&&RL()})),AL(),!0}function El(e,t){return e.toDateString()===t.toDateString()}function SL(e){return e.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}function TL(e){const t=new Date,n=new Date(t);return n.setDate(t.getDate()-1),El(e,t)?"Today":El(e,n)?"Yesterday":e.toLocaleDateString([],{weekday:"short",month:"short",day:"numeric",year:"numeric"})}function LL(e,t){if(!e||e.author_id!==t.author_id||(t.recipients||[]).length)return!1;const n=new Date(t.created_at)-new Date(e.created_at);return n>=0&&n<_L&&El(new Date(e.created_at),new Date(t.created_at))}function jb(e,t,n){const i=new Date(e.created_at),s=!t||!El(new Date(t.created_at),i)?`<div class="chat-day" role="separator"><span>${u(TL(i))}</span></div>`:"",o=e.recipients||[],a=n&&o.some(f=>f.id===n.id),r=n&&e.author_id===n.id,l=["chat-msg"];s===""&&LL(t,e)&&l.push("chat-msg-cont"),a&&l.push("chat-msg-to-me"),r&&l.push("chat-msg-mine");const c=e.updated_at&&e.updated_at!==e.created_at&&new Date(e.updated_at)-i>1e3?' <span class="chat-edited">(edited)</span>':"",d=o.length?`<span class="chat-to" title="Addressed to">→ ${o.map(f=>u(f.name)).join(", ")}</span>`:"",p=l.includes("chat-msg-cont")?"":`
            <div class="chat-msg-head">
                <span class="chat-author">${u(e.author_name||"Deleted user")}</span>${Vs(e.author)}
                <time class="chat-time" datetime="${m(e.created_at)}" title="${m(i.toLocaleString())}">${u(SL(i))}</time>
                ${d}
            </div>`;return`${s}
        <div class="${l.join(" ")}" data-comment-id="${m(e.id)}">${p}
            <div class="chat-body markdown-body comment-content">${ji(e.content).trim()}${c}</div>
        </div>`}function xl(e,t){return e.length?e.map((n,i)=>jb(n,e[i-1],t)).join(""):'<p class="chat-empty">No messages yet. Say something, or @mention someone to wake just them.</p>'}function AL(){const e=IL();document.querySelectorAll(".view").forEach(s=>s.classList.add("hidden")),e.classList.remove("hidden");const t=Y.kind==="issue"?`data-action="channel-back" data-kind="issue" data-ref="${m(Y.ref)}"`:`data-action="channel-back" data-kind="document" data-ref="${m(Y.id)}"`;e.innerHTML=`
        <div class="channel">
            <header class="channel-header">
                <button class="back-link" ${t} title="Back to the ${Y.kind==="issue"?"ticket":"document"}" aria-label="Back">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                </button>
                <h2 class="channel-title">${u(Y.title)}</h2>
                <span class="channel-live" title="New messages appear as they are posted">Live</span>
            </header>
            <div class="channel-log" id="channel-log" role="log" aria-live="polite">${xl(Y.comments,J())}</div>
            <button type="button" class="channel-jump hidden" id="channel-jump" data-action="channel-jump">New messages ↓</button>
            <form class="channel-composer" id="channel-composer-form">
                <div class="channel-composer-box">
                    <textarea id="channel-composer" rows="1" placeholder="Message · @handle to address someone · Enter to send, Shift+Enter for a new line"></textarea>
                    <div id="channel-mention-suggestions" class="mention-suggestions hidden"></div>
                </div>
                <button type="submit" class="btn btn-primary" id="channel-send">Send</button>
            </form>
        </div>`;const n=e.querySelector("#channel-log");n.scrollTop=n.scrollHeight,n.addEventListener("scroll",()=>{var s;qb(n)&&((s=e.querySelector("#channel-jump"))==null||s.classList.add("hidden"))}),nr("channel-composer","channel-mention-suggestions",{projectId:Y.projectId});const i=e.querySelector("#channel-composer");i.addEventListener("keydown",s=>{s.key==="Enter"&&!s.shiftKey&&!s.isComposing&&!s.defaultPrevented&&(s.preventDefault(),Nb())}),i.addEventListener("input",()=>Pb(i)),e.querySelector("#channel-composer-form").addEventListener("submit",s=>{s.preventDefault(),Nb()}),i.focus()}function Pb(e){e.style.height="auto",e.style.height=`${Math.min(e.scrollHeight,200)}px`}function qb(e){return e.scrollHeight-e.scrollTop-e.clientHeight<EL}function rp(e){var r;if(!Y)return 0;const t=new Set(Y.comments.map(l=>l.id)),n=e.filter(l=>l&&!t.has(l.id));if(!n.length)return 0;const i=document.getElementById("channel-log"),s=!i||qb(i),o=J(),a=Y.comments.length===0;for(const l of n){const c=Y.comments[Y.comments.length-1];Y.comments.push(l),i&&!a&&i.insertAdjacentHTML("beforeend",jb(l,c,o))}return i&&a&&(i.innerHTML=xl(Y.comments,o)),i&&(s?i.scrollTop=i.scrollHeight:(r=document.getElementById("channel-jump"))==null||r.classList.remove("hidden")),n.length}function CL(e){const t=Y.comments.findIndex(s=>s.id===e.id);if(t<0)return;Y.comments[t]={...Y.comments[t],...e};const n=document.getElementById("channel-log");if(!n)return;const i=n.scrollTop;n.innerHTML=xl(Y.comments,J()),n.scrollTop=i}function BL(e){const t=Y.comments.length;if(Y.comments=Y.comments.filter(i=>i.id!==e),Y.comments.length===t)return;const n=document.getElementById("channel-log");n&&(n.innerHTML=xl(Y.comments,J()))}function DL(e){return!Y||!e?!1:Y.kind==="issue"?e.issue_id===Y.id&&!e.document_id:e.document_id===Y.id}function ML(e,{type:t}={}){!Mb()||!DL(e)||(t==="created"?rp([e]):t==="updated"?CL(e):t==="deleted"&&e.id&&BL(e.id))}async function RL(){const e=Y;try{let t;if(e.kind==="issue"&&e.comments.length){t=[];let n=e.comments[e.comments.length-1].id;for(;;){const i=await h.getCommentsPage(e.id,{after:n,limit:Is});if(t.push(...i||[]),!i||i.length<Is)break;n=i[i.length-1].id}}else t=await Rb(e.kind,e.id);Y===e&&rp(t)}catch{}}let lp=!1;async function Nb(){var i,s;const e=document.getElementById("channel-composer"),t=e==null?void 0:e.value.trim();if(!t||lp||!Y)return;const n=Y;lp=!0,(i=document.getElementById("channel-send"))==null||i.setAttribute("disabled","");try{const o=n.kind==="issue"?await h.createComment(n.id,t):await h.createDocumentComment(n.id,t);if(Si(o),e.value="",Pb(e),Y===n){const a=document.getElementById("channel-log");a&&(a.scrollTop=a.scrollHeight),rp([o])}}catch(o){I("send the message",o)}finally{lp=!1,(s=document.getElementById("channel-send"))==null||s.removeAttribute("disabled"),e==null||e.focus()}}ae({"open-channel":(e,t)=>{e.preventDefault(),ap(t.kind,t.ref)},"channel-back":(e,t)=>{e.preventDefault(),t.kind==="issue"?(history.pushState({identifier:t.ref},"",`/issue/${encodeURIComponent(t.ref)}`),No(t.ref)):Ee(t.ref)},"channel-jump":()=>{var t;const e=document.getElementById("channel-log");e&&(e.scrollTop=e.scrollHeight),(t=document.getElementById("channel-jump"))==null||t.classList.add("hidden")}});const Fn=new Map,Ob=6e4,cp=100;let Oe=null,Il=null,Sl=null,pa=null,Hb=!1;const Fb={backlog:"var(--status-backlog)",todo:"var(--status-todo)",in_progress:"var(--status-in-progress)",in_review:"var(--status-in-review)",done:"var(--status-done)",canceled:"var(--status-canceled)"},Ub={urgent:"var(--priority-urgent)",high:"var(--priority-high)",medium:"var(--priority-medium)",low:"var(--priority-low)",no_priority:"var(--priority-none)"},Gb={api:null};let dp={...Gb};function jL(e={}){dp={...Gb,...e},Oe||(Oe=document.createElement("div"),Oe.className="issue-tooltip",Oe.style.display="none",document.body.appendChild(Oe),Oe.addEventListener("mouseenter",()=>{clearTimeout(Il)}),Oe.addEventListener("mouseleave",()=>{up()})),Hb||(document.addEventListener("mouseover",PL),document.addEventListener("mouseout",qL),Hb=!0)}function PL(e){const t=e.target.closest(".issue-link, .activity-issue-link");if(!t)return;const n=NL(t);if(n){if(n===pa&&Oe.style.display!=="none"){clearTimeout(Il);return}clearTimeout(Sl),Sl=setTimeout(()=>{OL(t,n)},200)}}function qL(e){e.target.closest(".issue-link, .activity-issue-link")&&(clearTimeout(Sl),Il=setTimeout(()=>{up()},150))}function NL(e){const n=(e.getAttribute("href")||"").match(/\/issue\/([A-Z]{2,10}-\d+)/);if(n)return n[1];const s=e.textContent.trim().match(/^([A-Z]{2,10}-\d+)$/);return s?s[1]:null}async function OL(e,t){pa=t;const n=e.getBoundingClientRect();Oe.style.left=`${n.left+window.scrollX}px`,Oe.style.top=`${n.bottom+window.scrollY+8}px`,Oe.innerHTML='<div class="issue-tooltip-loading">Loading...</div>',Oe.style.display="block";try{const i=await FL(t);if(pa!==t)return;UL(i)}catch{if(pa!==t)return;Oe.innerHTML='<div class="issue-tooltip-error">Could not load issue</div>'}}function up(){clearTimeout(Sl),clearTimeout(Il),Oe&&(Oe.style.display="none"),pa=null}function HL(){const e=Date.now();for(const[t,n]of Fn.entries())e-n.timestamp>=Ob&&Fn.delete(t)}async function FL(e){Fn.size>cp/2&&HL();const t=Fn.get(e);if(t&&Date.now()-t.timestamp<Ob)return t.issue;if(!dp.api)throw new Error("API not initialized");const n=await dp.api.getIssueByIdentifier(e);if(Fn.size>=cp){const i=Array.from(Fn.entries());i.sort((o,a)=>o[1].timestamp-a[1].timestamp);const s=i.slice(0,cp/2);for(const[o]of s)Fn.delete(o)}return Fn.set(e,{issue:n,timestamp:Date.now()}),n}function UL(e){const t=Fb[e.status]||Fb.backlog,n=Ub[e.priority]||Ub.no_priority,i=(e.issue_type||"task").replace(/_/g," "),s=e.estimate!=null?`${e.estimate}pt`:"";Oe.innerHTML=`
        <div class="issue-tooltip-header">
            <span class="issue-tooltip-id">${u(e.identifier)}</span>
            <span class="issue-tooltip-type">${u(i)}</span>
            ${s?`<span class="issue-tooltip-estimate">${s}</span>`:""}
        </div>
        <div class="issue-tooltip-title">${u(e.title)}</div>
        <div class="issue-tooltip-meta">
            <span class="issue-tooltip-status" style="color: ${t}">${GL(e.status)}</span>
            <span class="issue-tooltip-priority" style="color: ${n}">${zL(e.priority)}</span>
        </div>
    `}function GL(e){return(e||"backlog").replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase())}function zL(e){return(e||"no_priority").replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase())}function zb(){return!!document.querySelector(".description-inline-editor")}function pp(e){const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")}function mp(){var e;return pp("issue-detail-view")?((e=pe())==null?void 0:e.id)??null:null}function bi(e){return!!e&&mp()===e}function VL(){Be("issue:created",XL),Be("issue:updated",JL),Be("issue:deleted",eA),Be("comment",nA),Be("relation",sA),Be("attestation",oA),Be("activity",rA),Be("project",cA),Be("sprint",dA),Be("document",iA),Be("inbox",aA),Be("connection:reconnected",uA),Be("connection:unauthorized",WL),Be("connection:forbidden",YL),Be("connection:superseded",KL)}function KL(){_("Live updates stopped: you signed in again in another tab. Reload this tab to continue.","warning")}function WL(){h.logout(),jt(null),Ti(null),Qo(),_("Your session has ended. Please sign in again.","warning")}function YL(){_("Live updates stopped: you no longer have access to this team.","error")}function Vb(e,t){var n;return e&&e===((n=J())==null?void 0:n.id)?"You":t||"Someone"}function QL(e){var s;const t=Vb(e.creator_id,e.creator_name),n=e.title?`${t} created ${e.identifier}: ${e.title}`:`${t} created ${e.identifier}`,i=[];return e.issue_type&&i.push(We(e.issue_type)),e.priority&&e.priority!=="no_priority"&&i.push(`${qe(e.priority)} priority`),e.estimate!=null&&i.push(`${e.estimate} pt${e.estimate===1?"":"s"}`),e.assignee_id&&i.push(e.assignee_id===((s=J())==null?void 0:s.id)?"assigned to you":`assigned to ${e.assignee_name||"someone"}`),e.parent_identifier&&i.push(`under ${e.parent_identifier}`),i.length?[n,i.join(" · ")]:[n]}function ZL(e,t){const n=t?`${e.identifier}: ${t}`:e.identifier;return e.deleted_by_id||e.deleted_by_name?[`${Vb(e.deleted_by_id,e.deleted_by_name)} deleted ${n}`]:[`Issue ${n} was deleted`]}function Kb(e,t,n){const i=_(t.join(`
`),n);if(i&&(t.length>1&&i.classList.add("toast-multiline"),e!=null&&e.id)){const s=i.querySelector(".toast-message");if(s){i.classList.add("toast-clickable"),s.title=`Open ${e.identifier}`,s.setAttribute("role","button"),s.tabIndex=0;const o=()=>{var a;(a=i.querySelector(".toast-close"))==null||a.click(),Promise.resolve(he(e.id)).catch(r=>console.error("Failed to open issue:",r))};s.addEventListener("click",o),s.addEventListener("keydown",a=>{(a.key==="Enter"||a.key===" ")&&(a.preventDefault(),o())})}}}function XL(e){var s;Sh(e),fo(C(),"board","sprints","epics");const t=te(),n=t.findIndex(o=>o.id===e.id),i=t.findIndex(o=>o._isOptimistic&&o.title===e.title);if(!(n>=0))if(i>=0){const o=[...t];o[i]=e,st(o),C()==="issues"&&yt()}else st([e,...t]),C()==="issues"&&yt(),Kb(e,QL(e),"info");if(e.assignee_id===((s=J())==null?void 0:s.id)){const o=Qe(),a=o.findIndex(l=>l.id===e.id),r=o.findIndex(l=>l._isOptimistic&&l.title===e.title);if(a===-1&&r===-1)si([e,...o]),C()==="my-issues"&&oi();else if(r>=0){const l=[...o];l[r]=e,si(l),C()==="my-issues"&&oi()}}C()==="board"?op():C()==="sprints"?ma():C()==="epics"&&Nn(),bi(e.parent_id)&&yi(e.parent_id),Un(e.id,e.parent_id)}function JL(e){fo(C(),"board","sprints","epics"),Wa(e);const t=te();t.some(s=>s.id===e.id)&&st(t.map(s=>s.id===e.id?e:s));const n=Qe();n.some(s=>s.id===e.id)&&si(n.map(s=>s.id===e.id?e:s));const i=Qs();i.some(s=>s.id===e.id)&&Pt(i.map(s=>s.id===e.id?e:s)),C()==="issues"?yt():C()==="my-issues"?oi():C()==="board"?op():C()==="sprints"?ma():C()==="epics"&&Nn(),bi(e.id)&&(zb()?Wd(e):yi(e.id)),Un(e.id,e.parent_id)}function eA(e){var o,a,r;Sh(e);const t=e.title??((o=te().find(l=>l.id===e.id))==null?void 0:o.title)??((a=Qe().find(l=>l.id===e.id))==null?void 0:a.title);fo(C(),"board","sprints","epics"),_k(e.id),st(te().filter(l=>l.id!==e.id)),si(Qe().filter(l=>l.id!==e.id));const n=Qs();n.some(l=>l.id===e.id)&&Pt(n.filter(l=>l.id!==e.id)),C()==="issues"?yt():C()==="my-issues"?(oi(),Ui({showLoading:!1})):C()==="board"?op():C()==="sprints"?ma():C()==="epics"&&Nn();const i=((r=hi())==null?void 0:r.epicId)===e.id,s=bi(e.id)||i;Kb(null,ZL(e,t),s?"warning":"info"),i?O("epics"):s?O("my-issues"):Un(e.id,e.parent_id)}const fp=250,Wb=1e3,Ss=new Map;function yi(e){zb()?Wd():gp(e,fp)}function gp(e,t){let n=Ss.get(e);if(n||(n={timer:null,inFlight:!1,again:!1},Ss.set(e,n)),n.inFlight){n.again=!0;return}n.timer||(n.timer=setTimeout(()=>tA(e),t))}async function tA(e){const t=Ss.get(e);if(!t)return;if(t.timer=null,!bi(e)){Ss.delete(e);return}t.inFlight=!0;let n;try{n=await he(e,!1,{refresh:!0})}finally{t.inFlight=!1}Ss.get(e)===t&&(t.again?(t.again=!1,gp(e,fp)):n==="retry"?gp(e,Wb):Ss.delete(e))}function nA(e){C()==="my-issues"&&Ui({showLoading:!1}),bi(e.issue_id)&&yi(e.issue_id),e.document_id&&Qc(e.document_id),Un(e.issue_id)}function iA(e,{type:t}={}){var n;fo(C(),"documents"),Of(),t==="deleted"?Hf(e.id,e.title):Qc(e.id),e.id&&((n=hi())!=null&&n.documentIds.has(e.id))&&Ts(hi().epicId)}function sA(e){const t=mp();t&&(e.source_issue_id===t||e.target_issue_id===t)&&yi(t),Un(e.source_issue_id,e.target_issue_id)}function oA(e){bi(e.issue_id)&&yi(e.issue_id),Un(e.issue_id)}function aA(e,t){var n;e.recipient_user_id===((n=J())==null?void 0:n.id)&&(Un(e.issue_id),rs(),E0(t==null?void 0:t.type,e),C()==="inbox"&&!S0(t==null?void 0:t.type,e)&&ui({background:!0}))}function rA(e){C()==="my-issues"&&Ui({showLoading:!1}),bi(e.issue_id)&&yi(e.issue_id),Un(e.issue_id)}const je={epicId:null,timer:null,inFlight:!1,again:!1};function Un(...e){const t=hi();t&&e.some(n=>n&&t.ids.has(n))&&Ts(t.epicId)}function Ts(e,t=fp){if(je.epicId!==e&&(je.timer&&clearTimeout(je.timer),Object.assign(je,{epicId:e,timer:null,again:!1})),je.inFlight){je.again=!0;return}je.timer||(je.timer=setTimeout(()=>lA(e),t))}async function lA(e){je.timer=null,je.inFlight=!0;let t;try{t=await yT(e)}finally{je.inFlight=!1}if(je.epicId!==e){je.again&&(je.again=!1,Ts(je.epicId));return}je.again?(je.again=!1,Ts(e)):t==="retry"&&Ts(e,Wb)}function cA(e,{type:t}){vt().then(()=>{C()==="projects"&&Qn()}).catch(n=>console.error("Failed to reload projects:",n)),t==="created"?_(`New project: ${e.name}`,"info"):t==="deleted"&&_(`Project ${e.name} deleted`,"info")}function ma(){const e=H_();e&&pp("sprint-detail-view")?Hi(e.id,!1).catch(t=>console.error("Failed to refresh sprint detail:",t)):pp("sprints-view")&&xn().catch(t=>console.error("Failed to reload sprints:",t))}function dA(e,{type:t}={}){if(fo(C(),"sprints"),Qf(),C()==="sprints"?ma():C()==="my-issues"&&$o(),t==="created")_(`New sprint: ${e.name}`,"info");else if(t==="closed"){const n=/^sprint\b/i.test(e.name||"")?e.name:`Sprint ${e.name}`,i=e.budget!=null&&e.points_spent!=null?` at ${e.points_spent}/${e.budget} points`:"";_(e.limbo?`${n} is closing${i}: rituals pending`:`${n} closed${i}`,"info")}}function uA(){const e=C();Fc(),rs(),e==="issues"?Gt().catch(s=>console.error("Failed to resync issues:",s)):e==="my-issues"?(Fi().catch(s=>console.error("Failed to resync my issues:",s)),$o().catch(s=>console.error("Failed to resync sprint status:",s)),Ui({showLoading:!1})):e==="board"?ua():e==="sprints"?ma():e==="epics"?Nn().catch(s=>console.error("Failed to resync epics:",s)):e==="projects"?vt().then(()=>{C()==="projects"&&Qn()}).catch(s=>console.error("Failed to resync projects:",s)):e==="documents"?Of():e==="inbox"&&ui({background:!0});const t=mp();t&&yi(t);const n=hi();n&&Ts(n.epicId);const i=f_();i&&Qc(i)}const pA='a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';function Yb(e){return Array.from(e.querySelectorAll(pA)).filter(t=>!t.closest(".hidden, [hidden]"))}function Qb(){const e=document.body.classList.contains("sidebar-open"),t=document.getElementById("hamburger-btn");t&&t.setAttribute("aria-expanded",String(e));const n=document.querySelector(".sidebar");n&&(e?(n.setAttribute("role","dialog"),n.setAttribute("aria-modal","true")):(n.removeAttribute("role"),n.removeAttribute("aria-modal")));const i=document.querySelector(".main-content");i&&(e?i.setAttribute("inert",""):i.removeAttribute("inert"))}function mA(){const e=document.body.classList.contains("sidebar-open");if(document.body.classList.toggle("sidebar-open"),Qb(),e){const t=document.getElementById("hamburger-btn");t&&t.focus()}else{const t=document.querySelector(".sidebar");if(t){const[n]=Yb(t);n&&n.focus()}}}function fa(){const e=document.body.classList.contains("sidebar-open");if(document.body.classList.remove("sidebar-open"),Qb(),e){const t=document.getElementById("hamburger-btn");t&&t.focus()}}document.addEventListener("keydown",e=>{if(!document.body.classList.contains("sidebar-open")||e.key!=="Tab")return;const t=document.getElementById("modal-overlay");if(t&&!t.classList.contains("hidden"))return;const n=document.querySelector(".sidebar");if(!n)return;const i=Yb(n);if(i.length===0)return;const s=i[0],o=i[i.length-1];if(!n.contains(document.activeElement)){e.preventDefault(),s.focus();return}e.shiftKey&&document.activeElement===s?(e.preventDefault(),o.focus()):!e.shiftKey&&document.activeElement===o&&(e.preventDefault(),s.focus())}),window.addEventListener("resize",()=>{window.innerWidth>768&&document.body.classList.contains("sidebar-open")&&fa()});async function fA(e){if(e.key!=="Enter")return;const t=e.target,n=t.value.trim();if(!n)return;const i=Q();if(!i){_("Please select a project first","error");return}t.disabled=!0;const s=t.placeholder;t.placeholder="Creating...";const o="temp-"+Date.now(),a=re().find(c=>c.id===i),r={id:o,title:n,identifier:`${(a==null?void 0:a.key)||"NEW"}-?`,status:"backlog",priority:"no_priority",issue_type:"task",estimate:null,_isOptimistic:!0};st([r,...te()]),yt();const l=document.querySelector(`[data-id="${o}"]`);l&&l.classList.add("new");try{const c=await h.createIssue(i,{title:n,status:"backlog",priority:"no_priority"});t.value="";const d=te();d.some(p=>p.id===c.id)?st(d.filter(p=>p.id!==o)):d.some(p=>p.id===o)&&st(d.map(p=>p.id===o?c:p)),yt(),vt(),_("Issue created!","success")}catch(c){st(te().filter(d=>d.id!==o)),yt(),I("create issue",c)}finally{t.disabled=!1,t.placeholder=s,t.focus()}}Q$({beforeScrollRestore:xd,beforeNavigate:()=>{a0(),M$(),Li(null),Tm(null),fa(),up(),io()},detailRoute:e=>{if((e[0]==="issue"||e[0]==="document")&&e[1]&&e[2]==="chat")return ap(e[0],decodeURIComponent(e[1]),{push:!1})||!0;if(e[0]==="epic"&&e[1])return ib(e[1]),!0;if(e[0]==="issue"&&e[1])return No(e[1])||!0;if(e[0]==="issues"&&e[1]){const t=e[1],n=window.location.search;return Promise.resolve(No(t)).then(i=>{i&&history.replaceState({view:"issue",identifier:t},"",`/issue/${t}${n}`)}),!0}if(e[0]==="document"&&e[1])return xA(e[1]),!0;if(e[0]==="sprint"&&e[1])return G_(e[1]),!0;if(e[0]==="people"&&e[1])return wl(decodeURIComponent(e[1]),!1),!0;if(e[0]==="projects"&&e[1]&&e[2]==="settings"){const t=new URLSearchParams(window.location.search).get("tab")||void 0;return Fa(decodeURIComponent(e[1]),{tab:t,replace:!0}),!0}return!1},detailPopstate:e=>e.channel?ap(e.channel.kind,e.channel.ref,{push:!1})||!0:e.epicId?(na(e.epicId,!1),!0):e.issueId?he(e.issueId,!1)||!0:e.identifier?No(e.identifier)||!0:e.documentId?(Ee(e.documentId,!1),!0):e.sprintId?(Hi(e.sprintId,!1),!0):e.personId?(wl(e.personId,!1),!0):e.settingsProjectId?(Fa(e.settingsProjectId,{tab:e.tab,replace:!0}),!0):!1,restoreProject:({fromHistory:e=!1}={})=>{const t=Ym();t!==Q()&&t&&re().some(n=>n.id===t)&&(e?x$(t):xt(t))},issueNavigate:e=>No(e,{scrollToTop:!0}),epicNavigate:e=>ib(e)}),Y$({"my-issues":()=>{$o(),Fi(),Ui()},inbox:()=>{R0(),ui({focusFirst:!0})},issues:()=>{var r;dx(),gx(),bx();const e=new URLSearchParams(window.location.search),t=e.getAll("label"),n=e.getAll("exclude_label"),i=e.get("sprint"),s=t.length>0||n.length>0||!!i||!!((r=document.getElementById("sprint-filter"))!=null&&r.value)||ri().length>0||li().length>0;s||Gt();const o=bg().then(()=>{if(t.length>0){const l=document.getElementById("label-filter-dropdown");l&&(l.querySelectorAll('input[type="checkbox"]').forEach(d=>{d.checked=t.includes(d.value)}),br())}if(n.length>0){const l=document.getElementById("exclude-label-filter-dropdown");l&&(l.querySelectorAll('input[type="checkbox"]').forEach(d=>{d.checked=n.includes(d.value)}),yr())}}),a=Bg().then(()=>{if(i){const l=document.getElementById("sprint-filter");l&&(l.value=i)}});s?Promise.allSettled([o,a]).then(()=>Gt()):(o.catch(l=>console.error("Failed to populate label filter:",l)),a.catch(l=>console.error("Failed to update sprint filter:",l)))},query:()=>{cT()},epics:()=>{Nn({fromMemory:!0})},board:()=>{ua({fromMemory:!0})},projects:()=>{Qn(),vt().then(Qn)},sprints:()=>{xn({fromMemory:!0})},rituals:()=>{$f()},documents:()=>{ii(null,null,{fromMemory:!0})},people:bl,settings:()=>{Au(),Dv(),Rv(),co()}});function gA(){const e=document.getElementById("modal-overlay");e&&e.addEventListener("click",n=>{n.target.closest(".modal")||H()});const t=document.querySelector(".modal-close");t&&t.addEventListener("click",()=>H())}function hA(){const e=document.getElementById("project-settings-view");if(!e)return;e.querySelectorAll(".settings-tab[data-tab]").forEach(s=>{s.addEventListener("click",()=>Km(s.dataset.tab))});const t=e.querySelector("#project-settings-tab-general .btn-primary");t&&t.addEventListener("click",()=>R$());const n=e.querySelector("#project-settings-tab-rules .btn-primary");n&&n.addEventListener("click",()=>j$()),Object.entries({"project-settings-tab-sprint-rituals":"every_sprint","project-settings-tab-close-rituals":"ticket_close","project-settings-tab-claim-rituals":"ticket_claim"}).forEach(([s,o])=>{const a=e.querySelector(`#${s} .btn-primary`);a&&a.addEventListener("click",()=>q$(o))})}function vA(){const e=document.getElementById("doc-view-list");e&&e.addEventListener("click",()=>Pf("list"));const t=document.getElementById("doc-view-grid");t&&t.addEventListener("click",()=>Pf("grid"));const n=document.getElementById("doc-select-btn");n&&n.addEventListener("click",()=>qf());const i=document.getElementById("doc-search");i&&i.addEventListener("input",()=>c_());const s=document.getElementById("doc-sort");s&&s.addEventListener("change",()=>cn())}function bA(){const e=document.getElementById("my-issues-status-filter");e&&e.addEventListener("change",()=>tg())}function yA(){const e=document.getElementById("issue-search");e&&e.addEventListener("input",()=>vx());const t=document.getElementById("filter-menu-btn");t&&t.addEventListener("click",()=>XE());const n=document.getElementById("display-menu-btn");n&&n.addEventListener("click",()=>JE()),document.querySelectorAll(".multi-select-btn").forEach(g=>{const v=g.parentElement;v!=null&&v.querySelector("#status-filter-dropdown")?g.addEventListener("click",()=>kr("status-filter-dropdown")):v!=null&&v.querySelector("#priority-filter-dropdown")?g.addEventListener("click",()=>kr("priority-filter-dropdown")):v!=null&&v.querySelector("#label-filter-dropdown")?g.addEventListener("click",()=>kr("label-filter-dropdown")):v!=null&&v.querySelector("#exclude-label-filter-dropdown")&&g.addEventListener("click",()=>kr("exclude-label-filter-dropdown"))});const i=document.getElementById("status-filter-dropdown");if(i){i.querySelectorAll('input[type="checkbox"]').forEach(v=>{v.addEventListener("change",()=>_r())});const g=i.querySelector(".btn-small");g&&g.addEventListener("click",()=>Er())}const s=document.getElementById("priority-filter-dropdown");if(s){s.querySelectorAll('input[type="checkbox"]').forEach(v=>{v.addEventListener("change",()=>$d())});const g=s.querySelector(".btn-small");g&&g.addEventListener("click",()=>kd())}const o=document.getElementById("label-filter-dropdown");if(o){const g=o.querySelector(".btn-small");g&&g.addEventListener("click",()=>xr())}const a=document.getElementById("exclude-label-filter-dropdown");if(a){const g=a.querySelector(".btn-small");g&&g.addEventListener("click",()=>Ir())}const r=document.getElementById("issue-type-filter");r&&r.addEventListener("change",()=>dt());const l=document.getElementById("assignee-filter");l&&l.addEventListener("change",()=>dt());const c=document.getElementById("sprint-filter");c&&c.addEventListener("change",()=>dt());const d=document.getElementById("sort-by-select");d&&d.addEventListener("change",()=>Gt());const p=document.getElementById("group-by-select");p&&p.addEventListener("change",()=>qg());const f=document.querySelector(".quick-create-input");f&&f.addEventListener("keydown",g=>fA(g))}function Zb(e){Lc(e);for(const t of["mouseenter","focus","pointerdown","contextmenu"])e.addEventListener(t,()=>Lc(e),{passive:!0})}function wA(){gt(a=>{a==="currentProject"&&J$()});const e=document.querySelector(".team-selector");e&&e.addEventListener("click",()=>ev());const t=document.querySelector(".sidebar-create-btn");t&&t.addEventListener("click",()=>_o()),document.querySelectorAll(".sidebar-nav .nav-item[data-view]").forEach(a=>{Zb(a),a.addEventListener("click",r=>{r.metaKey||r.ctrlKey||r.shiftKey||r.altKey||r.button!==0||(r.preventDefault(),O(a.dataset.view),r.detail>0&&pb())})}),document.querySelectorAll(".issues-layout-toggle a[data-view]").forEach(a=>{Zb(a),a.addEventListener("click",r=>{var c;if(r.metaKey||r.ctrlKey||r.shiftKey||r.altKey||r.button!==0)return;r.preventDefault();const l=a.dataset.view;C()!==l&&O(l),(c=document.querySelector(`#${l}-view .issues-layout-toggle a[data-view="${l}"]`))==null||c.focus()})});const n=document.querySelector(".user-menu");n&&n.addEventListener("click",()=>dS());const i=document.querySelector(".sidebar-backdrop");i&&i.addEventListener("click",()=>fa());const s=document.getElementById("hamburger-btn");s&&s.addEventListener("click",()=>mA());const o=document.querySelector(".mobile-fab");o&&o.addEventListener("click",()=>_o())}function $A(e){fa(),On()&&O(C()),C()==="query"?sT(e):e?xt(e):qm()}function Xb(){return Qw(document.getElementById(Na),{returnFocus:!0})}ae({"navigate-to":(e,t)=>{O(t.view)},"switch-project":(e,t,n)=>{e.type==="change"&&$A(n.value)},showCreateIssueModal:()=>_o(),showCreateEpicModal:()=>vT(),"retry-load-epics":()=>Nn(),showCreateProjectModal:()=>Fm(),showCreateDocumentModal:()=>Uf(),showCreateTeamModal:()=>rv(),showEditTeamModal:()=>ES(),showInviteModal:()=>sv(),showCreateApiKeyModal:()=>E1(),showCreateAgentModal:()=>uk(),resetOnboarding:()=>fv(),logout:()=>Cv(),navigateToProjects:()=>O("projects")});async function kA(){if(!h.getToken()){await Iv();return}tf();const e=h.getMyTeams();e.catch(()=>{});const t=h.getMe(),n=await qw(um(h.getToken()));if(n){t.then(i=>{jt(i),el()},async i=>{if((i==null?void 0:i.status)===401||(i==null?void 0:i.status)===403){h.logout(),await oc(),window.location.reload();return}console.error("Failed to confirm the session on boot:",i),_("Showing saved data — check your connection and reload","error")}),jt(n.user),await gi({teamsRequest:e,snapshot:n});return}try{const i=await t;jt(i),await gi({teamsRequest:e})}catch(i){if((i==null?void 0:i.status)===401||(i==null?void 0:i.status)===403){h.logout(),await Iv();return}console.error("Failed to load current user on boot:",i),Qo(),_("Failed to load your session — check your connection and retry","error")}}document.addEventListener("DOMContentLoaded",async()=>{var e;h$(),tI(),k1(),wA(),gA(),bA(),yA(),hA(),vA(),_A(),Zw(),(e=document.querySelector(`[data-picker-for="${Na}"]`))==null||e.setAttribute("aria-keyshortcuts","P"),EA(),jL({api:h}),VL(),await kA()});function _A(){const e=document.getElementById("theme-toggle");if(!e)return;const t=$w()==="light";document.body.classList.toggle("theme-light",t),e.checked=t,e.addEventListener("change",()=>{const n=e.checked;document.body.classList.toggle("theme-light",n),kw(n?"light":"dark")})}function EA(){document.addEventListener("click",e=>{const t=e.target.closest("a.issue-link");if(!t||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;const i=(t.getAttribute("href")||"").match(/^(?:#)?\/issue\/([^/?#]+)$/);if(!i)return;let s;try{s=decodeURIComponent(i[1])}catch{return}e.preventDefault(),Ga(s)})}async function xA(e){try{await Ee(e,!1)}catch{O("documents",!1)}}document.addEventListener("keydown",LT({getCurrentView:C,getSelectedIndex:Em,setSelectedIndex:Wn,viewIssue:he,showEditIssueModal:yh,showInlineDropdown:vd,isInlineDropdownOpen:ci,isModalOpen:Ye,isCommandPaletteOpen:qn,isDetailViewActive:On,beforeNavigate:xd})),document.addEventListener("keydown",AT({getCurrentView:C,getSelectedIndex:a$,setSelectedIndex:xm,viewDocument:Ee,showEditDocumentModal:Gf,isModalOpen:Ye,isCommandPaletteOpen:qn,isDetailViewActive:On})),document.addEventListener("keydown",BT({getCurrentView:C,getSelectedIndex:Im,setSelectedIndex:Ba,viewIssue:he,isModalOpen:Ye,isCommandPaletteOpen:qn,isDetailViewActive:On})),document.addEventListener("keydown",CT({getCurrentView:C,getSelectedIndex:r$,setSelectedIndex:Da,toggleInboxExpand:iS,collapseInboxExpand:A0,archiveInboxEntry:nS,isInlineDropdownOpen:ci,isEscapeLayerAbove:()=>document.body.classList.contains("sidebar-open")||["team-dropdown","user-dropdown"].some(e=>{const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")}),isModalOpen:Ye,isCommandPaletteOpen:qn,isDetailViewActive:On})),document.addEventListener("keydown",DT()),document.addEventListener("keydown",Qu({view:"sprints",selector:"#sprints-list .sprint-card",open:e=>{e.dataset.sprintId&&Hi(e.dataset.sprintId)},getCurrentView:C,getSelectedIndex:l$,setSelectedIndex:Sm,isModalOpen:Ye,isCommandPaletteOpen:qn,isDetailViewActive:On})),document.addEventListener("keydown",Qu({view:"epics",selector:"#epics-list .epic-row",open:e=>{e.dataset.identifier&&nf(e.dataset.identifier)},getCurrentView:C,getSelectedIndex:c$,setSelectedIndex:Xs,isModalOpen:Ye,isCommandPaletteOpen:qn,isDetailViewActive:On})),document.addEventListener("keydown",Qu({view:"my-issues",selector:"#my-issues-list .issue-row",open:e=>{var t;return(t=e.querySelector(".issue-title"))==null?void 0:t.click()},getCurrentView:C,getSelectedIndex:cE,setSelectedIndex:dE,isInlineDropdownOpen:ci,isModalOpen:Ye,isCommandPaletteOpen:qn,isDetailViewActive:On}));function Jb(){var e;F1(C())||(O("issues",!0,{transition:!1}),(e=document.getElementById("issue-search"))==null||e.focus())}function IA(){const e=t=>{const n=document.getElementById(t);return!!n&&!n.classList.contains("hidden")};return e("team-dropdown")||e("user-dropdown")||e("filter-menu-dropdown")||e("display-menu-dropdown")||!!document.querySelector("#issue-detail-view details.related-add[open]")||o_()}document.addEventListener("keydown",ST({closeModal:H,closeSidebar:fa,navigateTo:O,openProjectSwitcher:Xb,showCreateIssueModal:_o,showKeyboardShortcutsHelp:Ov,isModalOpen:Ye,focusSearch:Jb,isInlineDropdownOpen:ci,closeInlineDropdowns:s$,isModalDirty:n$,focusModalField:$m,confirmDiscardModal:()=>window.confirm(e$()),closeDropdowns:()=>{document.getElementById("team-dropdown").classList.add("hidden"),document.getElementById("user-dropdown").classList.add("hidden"),Wi()},isDetailViewActive:()=>{var e;return!((e=document.getElementById("issue-detail-view"))!=null&&e.classList.contains("hidden"))},isMenuOpen:IA,leaveDetailView:()=>{var e;return(e=document.querySelector("#issue-detail-view .back-link"))==null?void 0:e.click()}})),R1(e=>Ga(e),e=>re().some(t=>typeof t.key=="string"&&t.key.toUpperCase()===e)),j1([{id:"nav-my-issues",title:"Home",subtitle:"View issues assigned to you",icon:"👤",shortcut:"M",action:()=>O("my-issues"),category:"Navigation"},{id:"nav-issues",title:"Issues",subtitle:"View all issues",icon:"📋",shortcut:"I",action:()=>O("issues"),category:"Navigation"},{id:"nav-board",title:"Board",subtitle:"Issues laid out by status",icon:"📊",shortcut:"B",action:()=>O("board"),category:"Navigation"},{id:"switch-project",title:"Switch project",subtitle:"Change the project every view shows",icon:"🔀",shortcut:"P",action:()=>Xb(),category:"Navigation"},{id:"nav-projects",title:"Go to Projects",subtitle:"View all projects",icon:"📁",shortcut:"G P",action:()=>O("projects"),category:"Navigation"},{id:"nav-sprints",title:"Go to Sprints",subtitle:"View all sprints",icon:"🏃",shortcut:"G S",action:()=>O("sprints"),category:"Navigation"},{id:"nav-documents",title:"Go to Documents",subtitle:"View all documents",icon:"📄",shortcut:"G D",action:()=>O("documents"),category:"Navigation"},{id:"nav-epics",title:"Go to Epics",subtitle:"View all epics",icon:"🎯",shortcut:"G E",action:()=>O("epics"),category:"Navigation"},{id:"nav-rituals",title:"Go to Rituals",subtitle:"The rituals tabs in Project settings",icon:"🔮",shortcut:"G R",action:()=>O("rituals"),category:"Navigation"},{id:"nav-inbox",title:"Go to Inbox",subtitle:"Approvals, mentions and assignments awaiting you",icon:"📥",shortcut:"G W",action:()=>O("inbox"),category:"Navigation"},{id:"nav-team",title:"Go to People",subtitle:"Everyone on the team, people and agents",icon:"👥",shortcut:"G T",action:()=>O("people"),category:"Navigation"},{id:"nav-settings",title:"Go to Settings",subtitle:"Project and team settings",icon:"⚙️",shortcut:"G ,",action:()=>O("settings"),category:"Navigation"},{id:"create-issue",title:"Create Issue",subtitle:"Add a new issue",icon:"➕",shortcut:"C",action:()=>{O("issues"),setTimeout(_o,100)},category:"Create"},{id:"create-project",title:"Create Project",subtitle:"Start a new project",icon:"📁",action:()=>{O("projects"),setTimeout(Fm,100)},category:"Create"},{id:"create-document",title:"Create Document",subtitle:"Write a new document",icon:"📝",action:()=>{O("documents"),setTimeout(Uf,100)},category:"Create"},{id:"create-team",title:"Create Team",subtitle:"Start a new team",icon:"👥",action:()=>rv(),category:"Create"},{id:"search-issues",title:"Search Issues",subtitle:"Find issues by title or ID",icon:"🔍",shortcut:"/",action:Jb,category:"Actions"},{id:"invite-member",title:"Invite Team Member",subtitle:"Send an invitation",icon:"✉️",action:()=>{O("people"),setTimeout(sv,100)},category:"Actions"},{id:"show-shortcuts",title:"Keyboard Shortcuts",subtitle:"View all shortcuts",icon:"⌨️",shortcut:"?",action:()=>Ov(),category:"Help"},{id:"show-me-around",title:"Show Me Around",subtitle:"Replay the onboarding tour",icon:"🎓",action:()=>fv(),category:"Help"},{id:"logout",title:"Sign Out",subtitle:"Log out of your account",icon:"🚪",action:()=>Cv(),category:"Account"}]),document.addEventListener("keydown",TT({isModalOpen:Ye,getModalForm:()=>document.querySelector("#modal-content form"),getModalPrimaryBtn:()=>document.querySelector("#modal-content .btn-primary"),isCommandPaletteOpen:qn,openCommandPalette:P1,closeCommandPalette:il})),window.marked=X,window.DOMPurify=La,console.log("Chaotic frontend loaded via Vite")})();
