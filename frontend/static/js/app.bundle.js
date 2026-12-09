var PL=Object.defineProperty;var qL=(Kt,Oe,jn)=>Oe in Kt?PL(Kt,Oe,{enumerable:!0,configurable:!0,writable:!0,value:jn}):Kt[Oe]=jn;var le=(Kt,Oe,jn)=>qL(Kt,typeof Oe!="symbol"?Oe+"":Oe,jn);(function(){"use strict";var Ku;function Kt(){return{async:!1,breaks:!1,extensions:null,gfm:!0,hooks:null,pedantic:!1,renderer:null,silent:!1,tokenizer:null,walkTokens:null}}var Oe=Kt();function jn(e){Oe=e}var $s={exec:()=>null};function ee(e,t=""){let n=typeof e=="string"?e:e.source;const i={replace:(s,o)=>{let a=typeof o=="string"?o:o.source;return a=a.replace(He.caret,"$1"),n=n.replace(s,a),i},getRegex:()=>new RegExp(n,t)};return i}var He={codeRemoveIndent:/^(?: {1,4}| {0,3}\t)/gm,outputLinkReplace:/\\([\[\]])/g,indentCodeCompensation:/^(\s+)(?:```)/,beginningSpace:/^\s+/,endingHash:/#$/,startingSpaceChar:/^ /,endingSpaceChar:/ $/,nonSpaceChar:/[^ ]/,newLineCharGlobal:/\n/g,tabCharGlobal:/\t/g,multipleSpaceGlobal:/\s+/g,blankLine:/^[ \t]*$/,doubleBlankLine:/\n[ \t]*\n[ \t]*$/,blockquoteStart:/^ {0,3}>/,blockquoteSetextReplace:/\n {0,3}((?:=+|-+) *)(?=\n|$)/g,blockquoteSetextReplace2:/^ {0,3}>[ \t]?/gm,listReplaceTabs:/^\t+/,listReplaceNesting:/^ {1,4}(?=( {4})*[^ ])/g,listIsTask:/^\[[ xX]\] /,listReplaceTask:/^\[[ xX]\] +/,anyLine:/\n.*\n/,hrefBrackets:/^<(.*)>$/,tableDelimiter:/[:|]/,tableAlignChars:/^\||\| *$/g,tableRowBlankLine:/\n[ \t]*$/,tableAlignRight:/^ *-+: *$/,tableAlignCenter:/^ *:-+: *$/,tableAlignLeft:/^ *:-+ *$/,startATag:/^<a /i,endATag:/^<\/a>/i,startPreScriptTag:/^<(pre|code|kbd|script)(\s|>)/i,endPreScriptTag:/^<\/(pre|code|kbd|script)(\s|>)/i,startAngleBracket:/^</,endAngleBracket:/>$/,pedanticHrefTitle:/^([^'"]*[^\s])\s+(['"])(.*)\2/,unicodeAlphaNumeric:/[\p{L}\p{N}]/u,escapeTest:/[&<>"']/,escapeReplace:/[&<>"']/g,escapeTestNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/,escapeReplaceNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,unescapeTest:/&(#(?:\d+)|(?:#x[0-9A-Fa-f]+)|(?:\w+));?/ig,caret:/(^|[^\[])\^/g,percentDecode:/%25/g,findPipe:/\|/g,splitPipe:/ \|/,slashPipe:/\\\|/g,carriageReturn:/\r\n|\r/g,spaceLine:/^ +$/gm,notSpaceStart:/^\S*/,endingNewline:/\n$/,listItemRegex:e=>new RegExp(`^( {0,3}${e})((?:[	 ][^\\n]*)?(?:\\n|$))`),nextBulletRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`),hrRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}((?:- *){3,}|(?:_ *){3,}|(?:\\* *){3,})(?:\\n+|$)`),fencesBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}(?:\`\`\`|~~~)`),headingBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}#`),htmlBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}<(?:[a-z].*>|!--)`,"i")},Hb=/^(?:[ \t]*(?:\n|$))+/,Fb=/^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/,Ub=/^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}\1[~`]* *(?=\n|$)|$)/,ks=/^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/,Gb=/^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/,vl=/(?:[*+-]|\d{1,9}[.)])/,rp=/^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?!\s*?\n|bull |blockCode|fences|blockquote|heading|html|table))+?)\n {0,3}(=+|-+) *(?:\n+|$)/,lp=ee(rp).replace(/bull/g,vl).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}/).replace(/html/g,/ {0,3}<[^\n>]+>\n/).replace(/\|table/g,"").getRegex(),zb=ee(rp).replace(/bull/g,vl).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}/).replace(/html/g,/ {0,3}<[^\n>]+>\n/).replace(/table/g,/ {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).getRegex(),bl=/^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table| +\n)[^\n]+)*)/,Vb=/^[^\n]+/,yl=/(?!\s*\])(?:\\.|[^\[\]\\])+/,Kb=ee(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<.*?>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label",yl).replace("title",/(?:"(?:\\"?|[^"\\])*"|'[^'\n]*(?:\n[^'\n]+)*\n?'|\([^()]*\))/).getRegex(),Wb=ee(/^( {0,3}bull)([ \t][^\n]+?)?(?:\n|$)/).replace(/bull/g,vl).getRegex(),na="address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul",wl=/<!--(?:-?>|[\s\S]*?(?:-->|$))/,Yb=ee("^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n+|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>\\n*|$)|<![A-Z][\\s\\S]*?(?:>\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>\\n*|$)|</?(tag)(?: +|\\n|/?>)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!script|pre|style|textarea)([a-z][\\w-]*)(?:attribute)*? */?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</(?!script|pre|style|textarea)[a-z][\\w-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))","i").replace("comment",wl).replace("tag",na).replace("attribute",/ +[a-zA-Z:_][\w.:-]*(?: *= *"[^"\n]*"| *= *'[^'\n]*'| *= *[^\s"'=<>`]+)?/).getRegex(),cp=ee(bl).replace("hr",ks).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("|lheading","").replace("|table","").replace("blockquote"," {0,3}>").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",na).getRegex(),Qb=ee(/^( {0,3}> ?(paragraph|[^\n]*)(?:\n|$))+/).replace("paragraph",cp).getRegex(),$l={blockquote:Qb,code:Fb,def:Kb,fences:Ub,heading:Gb,hr:ks,html:Yb,lheading:lp,list:Wb,newline:Hb,paragraph:cp,table:$s,text:Vb},dp=ee("^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr",ks).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("blockquote"," {0,3}>").replace("code","(?: {4}| {0,3}	)[^\\n]").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",na).getRegex(),Zb={...$l,lheading:zb,table:dp,paragraph:ee(bl).replace("hr",ks).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("|lheading","").replace("table",dp).replace("blockquote"," {0,3}>").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",na).getRegex()},Xb={...$l,html:ee(`^ *(?:comment *(?:\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1> *(?:\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?> *(?:\\n{2,}|\\s*$))`).replace("comment",wl).replace(/tag/g,"(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(),def:/^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/,heading:/^(#{1,6})(.*)(?:\n+|$)/,fences:$s,lheading:/^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/,paragraph:ee(bl).replace("hr",ks).replace("heading",` *#{1,6} *[^
]`).replace("lheading",lp).replace("|table","").replace("blockquote"," {0,3}>").replace("|fences","").replace("|list","").replace("|html","").replace("|tag","").getRegex()},Jb=/^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/,ey=/^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/,up=/^( {2,}|\\)\n(?!\s*$)/,ty=/^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/,ia=/[\p{P}\p{S}]/u,kl=/[\s\p{P}\p{S}]/u,pp=/[^\s\p{P}\p{S}]/u,ny=ee(/^((?![*_])punctSpace)/,"u").replace(/punctSpace/g,kl).getRegex(),mp=/(?!~)[\p{P}\p{S}]/u,iy=/(?!~)[\s\p{P}\p{S}]/u,sy=/(?:[^\s\p{P}\p{S}]|~)/u,oy=/\[[^[\]]*?\]\((?:\\.|[^\\\(\)]|\((?:\\.|[^\\\(\)])*\))*\)|`[^`]*?`|<[^<>]*?>/g,fp=/^(?:\*+(?:((?!\*)punct)|[^\s*]))|^_+(?:((?!_)punct)|([^\s_]))/,ay=ee(fp,"u").replace(/punct/g,ia).getRegex(),ry=ee(fp,"u").replace(/punct/g,mp).getRegex(),gp="^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)",ly=ee(gp,"gu").replace(/notPunctSpace/g,pp).replace(/punctSpace/g,kl).replace(/punct/g,ia).getRegex(),cy=ee(gp,"gu").replace(/notPunctSpace/g,sy).replace(/punctSpace/g,iy).replace(/punct/g,mp).getRegex(),dy=ee("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)","gu").replace(/notPunctSpace/g,pp).replace(/punctSpace/g,kl).replace(/punct/g,ia).getRegex(),uy=ee(/\\(punct)/,"gu").replace(/punct/g,ia).getRegex(),py=ee(/^<(scheme:[^\s\x00-\x1f<>]*|email)>/).replace("scheme",/[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email",/[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex(),my=ee(wl).replace("(?:-->|$)","-->").getRegex(),fy=ee("^comment|^</[a-zA-Z][\\w:-]*\\s*>|^<[a-zA-Z][\\w-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment",my).replace("attribute",/\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex(),sa=/(?:\[(?:\\.|[^\[\]\\])*\]|\\.|`[^`]*`|[^\[\]\\`])*?/,gy=ee(/^!?\[(label)\]\(\s*(href)(?:(?:[ \t]*(?:\n[ \t]*)?)(title))?\s*\)/).replace("label",sa).replace("href",/<(?:\\.|[^\n<>\\])+>|[^ \t\n\x00-\x1f]*/).replace("title",/"(?:\\"?|[^"\\])*"|'(?:\\'?|[^'\\])*'|\((?:\\\)?|[^)\\])*\)/).getRegex(),hp=ee(/^!?\[(label)\]\[(ref)\]/).replace("label",sa).replace("ref",yl).getRegex(),vp=ee(/^!?\[(ref)\](?:\[\])?/).replace("ref",yl).getRegex(),hy=ee("reflink|nolink(?!\\()","g").replace("reflink",hp).replace("nolink",vp).getRegex(),_l={_backpedal:$s,anyPunctuation:uy,autolink:py,blockSkip:oy,br:up,code:ey,del:$s,emStrongLDelim:ay,emStrongRDelimAst:ly,emStrongRDelimUnd:dy,escape:Jb,link:gy,nolink:vp,punctuation:ny,reflink:hp,reflinkSearch:hy,tag:fy,text:ty,url:$s},vy={..._l,link:ee(/^!?\[(label)\]\((.*?)\)/).replace("label",sa).getRegex(),reflink:ee(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label",sa).getRegex()},El={..._l,emStrongRDelimAst:cy,emStrongLDelim:ry,url:ee(/^((?:ftp|https?):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/,"i").replace("email",/[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![-_])/).getRegex(),_backpedal:/(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/,del:/^(~~?)(?=[^\s~])((?:\\.|[^\\])*?(?:\\.|[^\s~\\]))\1(?=[^~]|$)/,text:/^([`~]+|[^`~])(?:(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|https?:\/\/|ftp:\/\/|www\.|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)))/},by={...El,br:ee(up).replace("{2,}","*").getRegex(),text:ee(El.text).replace("\\b_","\\b_| {2,}\\n").replace(/\{2,\}/g,"*").getRegex()},oa={normal:$l,gfm:Zb,pedantic:Xb},_s={normal:_l,gfm:El,breaks:by,pedantic:vy},yy={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"},bp=e=>yy[e];function At(e,t){if(t){if(He.escapeTest.test(e))return e.replace(He.escapeReplace,bp)}else if(He.escapeTestNoEncode.test(e))return e.replace(He.escapeReplaceNoEncode,bp);return e}function yp(e){try{e=encodeURI(e).replace(He.percentDecode,"%")}catch{return null}return e}function wp(e,t){var o;const n=e.replace(He.findPipe,(a,r,l)=>{let c=!1,d=r;for(;--d>=0&&l[d]==="\\";)c=!c;return c?"|":" |"}),i=n.split(He.splitPipe);let s=0;if(i[0].trim()||i.shift(),i.length>0&&!((o=i.at(-1))!=null&&o.trim())&&i.pop(),t)if(i.length>t)i.splice(t);else for(;i.length<t;)i.push("");for(;s<i.length;s++)i[s]=i[s].trim().replace(He.slashPipe,"|");return i}function Es(e,t,n){const i=e.length;if(i===0)return"";let s=0;for(;s<i&&e.charAt(i-s-1)===t;)s++;return e.slice(0,i-s)}function wy(e,t){if(e.indexOf(t[1])===-1)return-1;let n=0;for(let i=0;i<e.length;i++)if(e[i]==="\\")i++;else if(e[i]===t[0])n++;else if(e[i]===t[1]&&(n--,n<0))return i;return n>0?-2:-1}function $p(e,t,n,i,s){const o=t.href,a=t.title||null,r=e[1].replace(s.other.outputLinkReplace,"$1");i.state.inLink=!0;const l={type:e[0].charAt(0)==="!"?"image":"link",raw:n,href:o,title:a,text:r,tokens:i.inlineTokens(r)};return i.state.inLink=!1,l}function $y(e,t,n){const i=e.match(n.other.indentCodeCompensation);if(i===null)return t;const s=i[1];return t.split(`
`).map(o=>{const a=o.match(n.other.beginningSpace);if(a===null)return o;const[r]=a;return r.length>=s.length?o.slice(s.length):o}).join(`
`)}var aa=class{constructor(e){le(this,"options");le(this,"rules");le(this,"lexer");this.options=e||Oe}space(e){const t=this.rules.block.newline.exec(e);if(t&&t[0].length>0)return{type:"space",raw:t[0]}}code(e){const t=this.rules.block.code.exec(e);if(t){const n=t[0].replace(this.rules.other.codeRemoveIndent,"");return{type:"code",raw:t[0],codeBlockStyle:"indented",text:this.options.pedantic?n:Es(n,`
`)}}}fences(e){const t=this.rules.block.fences.exec(e);if(t){const n=t[0],i=$y(n,t[3]||"",this.rules);return{type:"code",raw:n,lang:t[2]?t[2].trim().replace(this.rules.inline.anyPunctuation,"$1"):t[2],text:i}}}heading(e){const t=this.rules.block.heading.exec(e);if(t){let n=t[2].trim();if(this.rules.other.endingHash.test(n)){const i=Es(n,"#");(this.options.pedantic||!i||this.rules.other.endingSpaceChar.test(i))&&(n=i.trim())}return{type:"heading",raw:t[0],depth:t[1].length,text:n,tokens:this.lexer.inline(n)}}}hr(e){const t=this.rules.block.hr.exec(e);if(t)return{type:"hr",raw:Es(t[0],`
`)}}blockquote(e){const t=this.rules.block.blockquote.exec(e);if(t){let n=Es(t[0],`
`).split(`
`),i="",s="";const o=[];for(;n.length>0;){let a=!1;const r=[];let l;for(l=0;l<n.length;l++)if(this.rules.other.blockquoteStart.test(n[l]))r.push(n[l]),a=!0;else if(!a)r.push(n[l]);else break;n=n.slice(l);const c=r.join(`
`),d=c.replace(this.rules.other.blockquoteSetextReplace,`
    $1`).replace(this.rules.other.blockquoteSetextReplace2,"");i=i?`${i}
${c}`:c,s=s?`${s}
${d}`:d;const p=this.lexer.state.top;if(this.lexer.state.top=!0,this.lexer.blockTokens(d,o,!0),this.lexer.state.top=p,n.length===0)break;const f=o.at(-1);if((f==null?void 0:f.type)==="code")break;if((f==null?void 0:f.type)==="blockquote"){const g=f,b=g.raw+`
`+n.join(`
`),y=this.blockquote(b);o[o.length-1]=y,i=i.substring(0,i.length-g.raw.length)+y.raw,s=s.substring(0,s.length-g.text.length)+y.text;break}else if((f==null?void 0:f.type)==="list"){const g=f,b=g.raw+`
`+n.join(`
`),y=this.list(b);o[o.length-1]=y,i=i.substring(0,i.length-f.raw.length)+y.raw,s=s.substring(0,s.length-g.raw.length)+y.raw,n=b.substring(o.at(-1).raw.length).split(`
`);continue}}return{type:"blockquote",raw:i,tokens:o,text:s}}}list(e){let t=this.rules.block.list.exec(e);if(t){let n=t[1].trim();const i=n.length>1,s={type:"list",raw:"",ordered:i,start:i?+n.slice(0,-1):"",loose:!1,items:[]};n=i?`\\d{1,9}\\${n.slice(-1)}`:`\\${n}`,this.options.pedantic&&(n=i?n:"[*+-]");const o=this.rules.other.listItemRegex(n);let a=!1;for(;e;){let l=!1,c="",d="";if(!(t=o.exec(e))||this.rules.block.hr.test(e))break;c=t[0],e=e.substring(c.length);let p=t[2].split(`
`,1)[0].replace(this.rules.other.listReplaceTabs,$=>" ".repeat(3*$.length)),f=e.split(`
`,1)[0],g=!p.trim(),b=0;if(this.options.pedantic?(b=2,d=p.trimStart()):g?b=t[1].length+1:(b=t[2].search(this.rules.other.nonSpaceChar),b=b>4?1:b,d=p.slice(b),b+=t[1].length),g&&this.rules.other.blankLine.test(f)&&(c+=f+`
`,e=e.substring(f.length+1),l=!0),!l){const $=this.rules.other.nextBulletRegex(b),w=this.rules.other.hrRegex(b),_=this.rules.other.fencesBeginRegex(b),L=this.rules.other.headingBeginRegex(b),q=this.rules.other.htmlBeginRegex(b);for(;e;){const H=e.split(`
`,1)[0];let j;if(f=H,this.options.pedantic?(f=f.replace(this.rules.other.listReplaceNesting,"  "),j=f):j=f.replace(this.rules.other.tabCharGlobal,"    "),_.test(f)||L.test(f)||q.test(f)||$.test(f)||w.test(f))break;if(j.search(this.rules.other.nonSpaceChar)>=b||!f.trim())d+=`
`+j.slice(b);else{if(g||p.replace(this.rules.other.tabCharGlobal,"    ").search(this.rules.other.nonSpaceChar)>=4||_.test(p)||L.test(p)||w.test(p))break;d+=`
`+f}!g&&!f.trim()&&(g=!0),c+=H+`
`,e=e.substring(H.length+1),p=j.slice(b)}}s.loose||(a?s.loose=!0:this.rules.other.doubleBlankLine.test(c)&&(a=!0));let y=null,E;this.options.gfm&&(y=this.rules.other.listIsTask.exec(d),y&&(E=y[0]!=="[ ] ",d=d.replace(this.rules.other.listReplaceTask,""))),s.items.push({type:"list_item",raw:c,task:!!y,checked:E,loose:!1,text:d,tokens:[]}),s.raw+=c}const r=s.items.at(-1);if(r)r.raw=r.raw.trimEnd(),r.text=r.text.trimEnd();else return;s.raw=s.raw.trimEnd();for(let l=0;l<s.items.length;l++)if(this.lexer.state.top=!1,s.items[l].tokens=this.lexer.blockTokens(s.items[l].text,[]),!s.loose){const c=s.items[l].tokens.filter(p=>p.type==="space"),d=c.length>0&&c.some(p=>this.rules.other.anyLine.test(p.raw));s.loose=d}if(s.loose)for(let l=0;l<s.items.length;l++)s.items[l].loose=!0;return s}}html(e){const t=this.rules.block.html.exec(e);if(t)return{type:"html",block:!0,raw:t[0],pre:t[1]==="pre"||t[1]==="script"||t[1]==="style",text:t[0]}}def(e){const t=this.rules.block.def.exec(e);if(t){const n=t[1].toLowerCase().replace(this.rules.other.multipleSpaceGlobal," "),i=t[2]?t[2].replace(this.rules.other.hrefBrackets,"$1").replace(this.rules.inline.anyPunctuation,"$1"):"",s=t[3]?t[3].substring(1,t[3].length-1).replace(this.rules.inline.anyPunctuation,"$1"):t[3];return{type:"def",tag:n,raw:t[0],href:i,title:s}}}table(e){var a;const t=this.rules.block.table.exec(e);if(!t||!this.rules.other.tableDelimiter.test(t[2]))return;const n=wp(t[1]),i=t[2].replace(this.rules.other.tableAlignChars,"").split("|"),s=(a=t[3])!=null&&a.trim()?t[3].replace(this.rules.other.tableRowBlankLine,"").split(`
`):[],o={type:"table",raw:t[0],header:[],align:[],rows:[]};if(n.length===i.length){for(const r of i)this.rules.other.tableAlignRight.test(r)?o.align.push("right"):this.rules.other.tableAlignCenter.test(r)?o.align.push("center"):this.rules.other.tableAlignLeft.test(r)?o.align.push("left"):o.align.push(null);for(let r=0;r<n.length;r++)o.header.push({text:n[r],tokens:this.lexer.inline(n[r]),header:!0,align:o.align[r]});for(const r of s)o.rows.push(wp(r,o.header.length).map((l,c)=>({text:l,tokens:this.lexer.inline(l),header:!1,align:o.align[c]})));return o}}lheading(e){const t=this.rules.block.lheading.exec(e);if(t)return{type:"heading",raw:t[0],depth:t[2].charAt(0)==="="?1:2,text:t[1],tokens:this.lexer.inline(t[1])}}paragraph(e){const t=this.rules.block.paragraph.exec(e);if(t){const n=t[1].charAt(t[1].length-1)===`
`?t[1].slice(0,-1):t[1];return{type:"paragraph",raw:t[0],text:n,tokens:this.lexer.inline(n)}}}text(e){const t=this.rules.block.text.exec(e);if(t)return{type:"text",raw:t[0],text:t[0],tokens:this.lexer.inline(t[0])}}escape(e){const t=this.rules.inline.escape.exec(e);if(t)return{type:"escape",raw:t[0],text:t[1]}}tag(e){const t=this.rules.inline.tag.exec(e);if(t)return!this.lexer.state.inLink&&this.rules.other.startATag.test(t[0])?this.lexer.state.inLink=!0:this.lexer.state.inLink&&this.rules.other.endATag.test(t[0])&&(this.lexer.state.inLink=!1),!this.lexer.state.inRawBlock&&this.rules.other.startPreScriptTag.test(t[0])?this.lexer.state.inRawBlock=!0:this.lexer.state.inRawBlock&&this.rules.other.endPreScriptTag.test(t[0])&&(this.lexer.state.inRawBlock=!1),{type:"html",raw:t[0],inLink:this.lexer.state.inLink,inRawBlock:this.lexer.state.inRawBlock,block:!1,text:t[0]}}link(e){const t=this.rules.inline.link.exec(e);if(t){const n=t[2].trim();if(!this.options.pedantic&&this.rules.other.startAngleBracket.test(n)){if(!this.rules.other.endAngleBracket.test(n))return;const o=Es(n.slice(0,-1),"\\");if((n.length-o.length)%2===0)return}else{const o=wy(t[2],"()");if(o===-2)return;if(o>-1){const r=(t[0].indexOf("!")===0?5:4)+t[1].length+o;t[2]=t[2].substring(0,o),t[0]=t[0].substring(0,r).trim(),t[3]=""}}let i=t[2],s="";if(this.options.pedantic){const o=this.rules.other.pedanticHrefTitle.exec(i);o&&(i=o[1],s=o[3])}else s=t[3]?t[3].slice(1,-1):"";return i=i.trim(),this.rules.other.startAngleBracket.test(i)&&(this.options.pedantic&&!this.rules.other.endAngleBracket.test(n)?i=i.slice(1):i=i.slice(1,-1)),$p(t,{href:i&&i.replace(this.rules.inline.anyPunctuation,"$1"),title:s&&s.replace(this.rules.inline.anyPunctuation,"$1")},t[0],this.lexer,this.rules)}}reflink(e,t){let n;if((n=this.rules.inline.reflink.exec(e))||(n=this.rules.inline.nolink.exec(e))){const i=(n[2]||n[1]).replace(this.rules.other.multipleSpaceGlobal," "),s=t[i.toLowerCase()];if(!s){const o=n[0].charAt(0);return{type:"text",raw:o,text:o}}return $p(n,s,n[0],this.lexer,this.rules)}}emStrong(e,t,n=""){let i=this.rules.inline.emStrongLDelim.exec(e);if(!i||i[3]&&n.match(this.rules.other.unicodeAlphaNumeric))return;if(!(i[1]||i[2]||"")||!n||this.rules.inline.punctuation.exec(n)){const o=[...i[0]].length-1;let a,r,l=o,c=0;const d=i[0][0]==="*"?this.rules.inline.emStrongRDelimAst:this.rules.inline.emStrongRDelimUnd;for(d.lastIndex=0,t=t.slice(-1*e.length+o);(i=d.exec(t))!=null;){if(a=i[1]||i[2]||i[3]||i[4]||i[5]||i[6],!a)continue;if(r=[...a].length,i[3]||i[4]){l+=r;continue}else if((i[5]||i[6])&&o%3&&!((o+r)%3)){c+=r;continue}if(l-=r,l>0)continue;r=Math.min(r,r+l+c);const p=[...i[0]][0].length,f=e.slice(0,o+i.index+p+r);if(Math.min(o,r)%2){const b=f.slice(1,-1);return{type:"em",raw:f,text:b,tokens:this.lexer.inlineTokens(b)}}const g=f.slice(2,-2);return{type:"strong",raw:f,text:g,tokens:this.lexer.inlineTokens(g)}}}}codespan(e){const t=this.rules.inline.code.exec(e);if(t){let n=t[2].replace(this.rules.other.newLineCharGlobal," ");const i=this.rules.other.nonSpaceChar.test(n),s=this.rules.other.startingSpaceChar.test(n)&&this.rules.other.endingSpaceChar.test(n);return i&&s&&(n=n.substring(1,n.length-1)),{type:"codespan",raw:t[0],text:n}}}br(e){const t=this.rules.inline.br.exec(e);if(t)return{type:"br",raw:t[0]}}del(e){const t=this.rules.inline.del.exec(e);if(t)return{type:"del",raw:t[0],text:t[2],tokens:this.lexer.inlineTokens(t[2])}}autolink(e){const t=this.rules.inline.autolink.exec(e);if(t){let n,i;return t[2]==="@"?(n=t[1],i="mailto:"+n):(n=t[1],i=n),{type:"link",raw:t[0],text:n,href:i,tokens:[{type:"text",raw:n,text:n}]}}}url(e){var n;let t;if(t=this.rules.inline.url.exec(e)){let i,s;if(t[2]==="@")i=t[0],s="mailto:"+i;else{let o;do o=t[0],t[0]=((n=this.rules.inline._backpedal.exec(t[0]))==null?void 0:n[0])??"";while(o!==t[0]);i=t[0],t[1]==="www."?s="http://"+t[0]:s=t[0]}return{type:"link",raw:t[0],text:i,href:s,tokens:[{type:"text",raw:i,text:i}]}}}inlineText(e){const t=this.rules.inline.text.exec(e);if(t){const n=this.lexer.state.inRawBlock;return{type:"text",raw:t[0],text:t[0],escaped:n}}}},Wt=class op{constructor(t){le(this,"tokens");le(this,"options");le(this,"state");le(this,"tokenizer");le(this,"inlineQueue");this.tokens=[],this.tokens.links=Object.create(null),this.options=t||Oe,this.options.tokenizer=this.options.tokenizer||new aa,this.tokenizer=this.options.tokenizer,this.tokenizer.options=this.options,this.tokenizer.lexer=this,this.inlineQueue=[],this.state={inLink:!1,inRawBlock:!1,top:!0};const n={other:He,block:oa.normal,inline:_s.normal};this.options.pedantic?(n.block=oa.pedantic,n.inline=_s.pedantic):this.options.gfm&&(n.block=oa.gfm,this.options.breaks?n.inline=_s.breaks:n.inline=_s.gfm),this.tokenizer.rules=n}static get rules(){return{block:oa,inline:_s}}static lex(t,n){return new op(n).lex(t)}static lexInline(t,n){return new op(n).inlineTokens(t)}lex(t){t=t.replace(He.carriageReturn,`
`),this.blockTokens(t,this.tokens);for(let n=0;n<this.inlineQueue.length;n++){const i=this.inlineQueue[n];this.inlineTokens(i.src,i.tokens)}return this.inlineQueue=[],this.tokens}blockTokens(t,n=[],i=!1){var s,o,a;for(this.options.pedantic&&(t=t.replace(He.tabCharGlobal,"    ").replace(He.spaceLine,""));t;){let r;if((o=(s=this.options.extensions)==null?void 0:s.block)!=null&&o.some(c=>(r=c.call({lexer:this},t,n))?(t=t.substring(r.raw.length),n.push(r),!0):!1))continue;if(r=this.tokenizer.space(t)){t=t.substring(r.raw.length);const c=n.at(-1);r.raw.length===1&&c!==void 0?c.raw+=`
`:n.push(r);continue}if(r=this.tokenizer.code(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="paragraph"||(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.at(-1).src=c.text):n.push(r);continue}if(r=this.tokenizer.fences(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.heading(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.hr(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.blockquote(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.list(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.html(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.def(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="paragraph"||(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.raw,this.inlineQueue.at(-1).src=c.text):this.tokens.links[r.tag]||(this.tokens.links[r.tag]={href:r.href,title:r.title});continue}if(r=this.tokenizer.table(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.lheading(t)){t=t.substring(r.raw.length),n.push(r);continue}let l=t;if((a=this.options.extensions)!=null&&a.startBlock){let c=1/0;const d=t.slice(1);let p;this.options.extensions.startBlock.forEach(f=>{p=f.call({lexer:this},d),typeof p=="number"&&p>=0&&(c=Math.min(c,p))}),c<1/0&&c>=0&&(l=t.substring(0,c+1))}if(this.state.top&&(r=this.tokenizer.paragraph(l))){const c=n.at(-1);i&&(c==null?void 0:c.type)==="paragraph"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=c.text):n.push(r),i=l.length!==t.length,t=t.substring(r.raw.length);continue}if(r=this.tokenizer.text(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=c.text):n.push(r);continue}if(t){const c="Infinite loop on byte: "+t.charCodeAt(0);if(this.options.silent){console.error(c);break}else throw new Error(c)}}return this.state.top=!0,n}inline(t,n=[]){return this.inlineQueue.push({src:t,tokens:n}),n}inlineTokens(t,n=[]){var r,l,c;let i=t,s=null;if(this.tokens.links){const d=Object.keys(this.tokens.links);if(d.length>0)for(;(s=this.tokenizer.rules.inline.reflinkSearch.exec(i))!=null;)d.includes(s[0].slice(s[0].lastIndexOf("[")+1,-1))&&(i=i.slice(0,s.index)+"["+"a".repeat(s[0].length-2)+"]"+i.slice(this.tokenizer.rules.inline.reflinkSearch.lastIndex))}for(;(s=this.tokenizer.rules.inline.anyPunctuation.exec(i))!=null;)i=i.slice(0,s.index)+"++"+i.slice(this.tokenizer.rules.inline.anyPunctuation.lastIndex);for(;(s=this.tokenizer.rules.inline.blockSkip.exec(i))!=null;)i=i.slice(0,s.index)+"["+"a".repeat(s[0].length-2)+"]"+i.slice(this.tokenizer.rules.inline.blockSkip.lastIndex);let o=!1,a="";for(;t;){o||(a=""),o=!1;let d;if((l=(r=this.options.extensions)==null?void 0:r.inline)!=null&&l.some(f=>(d=f.call({lexer:this},t,n))?(t=t.substring(d.raw.length),n.push(d),!0):!1))continue;if(d=this.tokenizer.escape(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.tag(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.link(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.reflink(t,this.tokens.links)){t=t.substring(d.raw.length);const f=n.at(-1);d.type==="text"&&(f==null?void 0:f.type)==="text"?(f.raw+=d.raw,f.text+=d.text):n.push(d);continue}if(d=this.tokenizer.emStrong(t,i,a)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.codespan(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.br(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.del(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.autolink(t)){t=t.substring(d.raw.length),n.push(d);continue}if(!this.state.inLink&&(d=this.tokenizer.url(t))){t=t.substring(d.raw.length),n.push(d);continue}let p=t;if((c=this.options.extensions)!=null&&c.startInline){let f=1/0;const g=t.slice(1);let b;this.options.extensions.startInline.forEach(y=>{b=y.call({lexer:this},g),typeof b=="number"&&b>=0&&(f=Math.min(f,b))}),f<1/0&&f>=0&&(p=t.substring(0,f+1))}if(d=this.tokenizer.inlineText(p)){t=t.substring(d.raw.length),d.raw.slice(-1)!=="_"&&(a=d.raw.slice(-1)),o=!0;const f=n.at(-1);(f==null?void 0:f.type)==="text"?(f.raw+=d.raw,f.text+=d.text):n.push(d);continue}if(t){const f="Infinite loop on byte: "+t.charCodeAt(0);if(this.options.silent){console.error(f);break}else throw new Error(f)}}return n}},ra=class{constructor(e){le(this,"options");le(this,"parser");this.options=e||Oe}space(e){return""}code({text:e,lang:t,escaped:n}){var o;const i=(o=(t||"").match(He.notSpaceStart))==null?void 0:o[0],s=e.replace(He.endingNewline,"")+`
`;return i?'<pre><code class="language-'+At(i)+'">'+(n?s:At(s,!0))+`</code></pre>
`:"<pre><code>"+(n?s:At(s,!0))+`</code></pre>
`}blockquote({tokens:e}){return`<blockquote>
${this.parser.parse(e)}</blockquote>
`}html({text:e}){return e}heading({tokens:e,depth:t}){return`<h${t}>${this.parser.parseInline(e)}</h${t}>
`}hr(e){return`<hr>
`}list(e){const t=e.ordered,n=e.start;let i="";for(let a=0;a<e.items.length;a++){const r=e.items[a];i+=this.listitem(r)}const s=t?"ol":"ul",o=t&&n!==1?' start="'+n+'"':"";return"<"+s+o+`>
`+i+"</"+s+`>
`}listitem(e){var n;let t="";if(e.task){const i=this.checkbox({checked:!!e.checked});e.loose?((n=e.tokens[0])==null?void 0:n.type)==="paragraph"?(e.tokens[0].text=i+" "+e.tokens[0].text,e.tokens[0].tokens&&e.tokens[0].tokens.length>0&&e.tokens[0].tokens[0].type==="text"&&(e.tokens[0].tokens[0].text=i+" "+At(e.tokens[0].tokens[0].text),e.tokens[0].tokens[0].escaped=!0)):e.tokens.unshift({type:"text",raw:i+" ",text:i+" ",escaped:!0}):t+=i+" "}return t+=this.parser.parse(e.tokens,!!e.loose),`<li>${t}</li>
`}checkbox({checked:e}){return"<input "+(e?'checked="" ':"")+'disabled="" type="checkbox">'}paragraph({tokens:e}){return`<p>${this.parser.parseInline(e)}</p>
`}table(e){let t="",n="";for(let s=0;s<e.header.length;s++)n+=this.tablecell(e.header[s]);t+=this.tablerow({text:n});let i="";for(let s=0;s<e.rows.length;s++){const o=e.rows[s];n="";for(let a=0;a<o.length;a++)n+=this.tablecell(o[a]);i+=this.tablerow({text:n})}return i&&(i=`<tbody>${i}</tbody>`),`<table>
<thead>
`+t+`</thead>
`+i+`</table>
`}tablerow({text:e}){return`<tr>
${e}</tr>
`}tablecell(e){const t=this.parser.parseInline(e.tokens),n=e.header?"th":"td";return(e.align?`<${n} align="${e.align}">`:`<${n}>`)+t+`</${n}>
`}strong({tokens:e}){return`<strong>${this.parser.parseInline(e)}</strong>`}em({tokens:e}){return`<em>${this.parser.parseInline(e)}</em>`}codespan({text:e}){return`<code>${At(e,!0)}</code>`}br(e){return"<br>"}del({tokens:e}){return`<del>${this.parser.parseInline(e)}</del>`}link({href:e,title:t,tokens:n}){const i=this.parser.parseInline(n),s=yp(e);if(s===null)return i;e=s;let o='<a href="'+e+'"';return t&&(o+=' title="'+At(t)+'"'),o+=">"+i+"</a>",o}image({href:e,title:t,text:n,tokens:i}){i&&(n=this.parser.parseInline(i,this.parser.textRenderer));const s=yp(e);if(s===null)return At(n);e=s;let o=`<img src="${e}" alt="${n}"`;return t&&(o+=` title="${At(t)}"`),o+=">",o}text(e){return"tokens"in e&&e.tokens?this.parser.parseInline(e.tokens):"escaped"in e&&e.escaped?e.text:At(e.text)}},xl=class{strong({text:e}){return e}em({text:e}){return e}codespan({text:e}){return e}del({text:e}){return e}html({text:e}){return e}text({text:e}){return e}link({text:e}){return""+e}image({text:e}){return""+e}br(){return""}},Yt=class ap{constructor(t){le(this,"options");le(this,"renderer");le(this,"textRenderer");this.options=t||Oe,this.options.renderer=this.options.renderer||new ra,this.renderer=this.options.renderer,this.renderer.options=this.options,this.renderer.parser=this,this.textRenderer=new xl}static parse(t,n){return new ap(n).parse(t)}static parseInline(t,n){return new ap(n).parseInline(t)}parse(t,n=!0){var s,o;let i="";for(let a=0;a<t.length;a++){const r=t[a];if((o=(s=this.options.extensions)==null?void 0:s.renderers)!=null&&o[r.type]){const c=r,d=this.options.extensions.renderers[c.type].call({parser:this},c);if(d!==!1||!["space","hr","heading","code","table","blockquote","list","html","paragraph","text"].includes(c.type)){i+=d||"";continue}}const l=r;switch(l.type){case"space":{i+=this.renderer.space(l);continue}case"hr":{i+=this.renderer.hr(l);continue}case"heading":{i+=this.renderer.heading(l);continue}case"code":{i+=this.renderer.code(l);continue}case"table":{i+=this.renderer.table(l);continue}case"blockquote":{i+=this.renderer.blockquote(l);continue}case"list":{i+=this.renderer.list(l);continue}case"html":{i+=this.renderer.html(l);continue}case"paragraph":{i+=this.renderer.paragraph(l);continue}case"text":{let c=l,d=this.renderer.text(c);for(;a+1<t.length&&t[a+1].type==="text";)c=t[++a],d+=`
`+this.renderer.text(c);n?i+=this.renderer.paragraph({type:"paragraph",raw:d,text:d,tokens:[{type:"text",raw:d,text:d,escaped:!0}]}):i+=d;continue}default:{const c='Token with "'+l.type+'" type was not found.';if(this.options.silent)return console.error(c),"";throw new Error(c)}}}return i}parseInline(t,n=this.renderer){var s,o;let i="";for(let a=0;a<t.length;a++){const r=t[a];if((o=(s=this.options.extensions)==null?void 0:s.renderers)!=null&&o[r.type]){const c=this.options.extensions.renderers[r.type].call({parser:this},r);if(c!==!1||!["escape","html","link","image","strong","em","codespan","br","del","text"].includes(r.type)){i+=c||"";continue}}const l=r;switch(l.type){case"escape":{i+=n.text(l);break}case"html":{i+=n.html(l);break}case"link":{i+=n.link(l);break}case"image":{i+=n.image(l);break}case"strong":{i+=n.strong(l);break}case"em":{i+=n.em(l);break}case"codespan":{i+=n.codespan(l);break}case"br":{i+=n.br(l);break}case"del":{i+=n.del(l);break}case"text":{i+=n.text(l);break}default:{const c='Token with "'+l.type+'" type was not found.';if(this.options.silent)return console.error(c),"";throw new Error(c)}}}return i}},la=(Ku=class{constructor(e){le(this,"options");le(this,"block");this.options=e||Oe}preprocess(e){return e}postprocess(e){return e}processAllTokens(e){return e}provideLexer(){return this.block?Wt.lex:Wt.lexInline}provideParser(){return this.block?Yt.parse:Yt.parseInline}},le(Ku,"passThroughHooks",new Set(["preprocess","postprocess","processAllTokens"])),Ku),ky=class{constructor(...e){le(this,"defaults",Kt());le(this,"options",this.setOptions);le(this,"parse",this.parseMarkdown(!0));le(this,"parseInline",this.parseMarkdown(!1));le(this,"Parser",Yt);le(this,"Renderer",ra);le(this,"TextRenderer",xl);le(this,"Lexer",Wt);le(this,"Tokenizer",aa);le(this,"Hooks",la);this.use(...e)}walkTokens(e,t){var i,s;let n=[];for(const o of e)switch(n=n.concat(t.call(this,o)),o.type){case"table":{const a=o;for(const r of a.header)n=n.concat(this.walkTokens(r.tokens,t));for(const r of a.rows)for(const l of r)n=n.concat(this.walkTokens(l.tokens,t));break}case"list":{const a=o;n=n.concat(this.walkTokens(a.items,t));break}default:{const a=o;(s=(i=this.defaults.extensions)==null?void 0:i.childTokens)!=null&&s[a.type]?this.defaults.extensions.childTokens[a.type].forEach(r=>{const l=a[r].flat(1/0);n=n.concat(this.walkTokens(l,t))}):a.tokens&&(n=n.concat(this.walkTokens(a.tokens,t)))}}return n}use(...e){const t=this.defaults.extensions||{renderers:{},childTokens:{}};return e.forEach(n=>{const i={...n};if(i.async=this.defaults.async||i.async||!1,n.extensions&&(n.extensions.forEach(s=>{if(!s.name)throw new Error("extension name required");if("renderer"in s){const o=t.renderers[s.name];o?t.renderers[s.name]=function(...a){let r=s.renderer.apply(this,a);return r===!1&&(r=o.apply(this,a)),r}:t.renderers[s.name]=s.renderer}if("tokenizer"in s){if(!s.level||s.level!=="block"&&s.level!=="inline")throw new Error("extension level must be 'block' or 'inline'");const o=t[s.level];o?o.unshift(s.tokenizer):t[s.level]=[s.tokenizer],s.start&&(s.level==="block"?t.startBlock?t.startBlock.push(s.start):t.startBlock=[s.start]:s.level==="inline"&&(t.startInline?t.startInline.push(s.start):t.startInline=[s.start]))}"childTokens"in s&&s.childTokens&&(t.childTokens[s.name]=s.childTokens)}),i.extensions=t),n.renderer){const s=this.defaults.renderer||new ra(this.defaults);for(const o in n.renderer){if(!(o in s))throw new Error(`renderer '${o}' does not exist`);if(["options","parser"].includes(o))continue;const a=o,r=n.renderer[a],l=s[a];s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d||""}}i.renderer=s}if(n.tokenizer){const s=this.defaults.tokenizer||new aa(this.defaults);for(const o in n.tokenizer){if(!(o in s))throw new Error(`tokenizer '${o}' does not exist`);if(["options","rules","lexer"].includes(o))continue;const a=o,r=n.tokenizer[a],l=s[a];s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d}}i.tokenizer=s}if(n.hooks){const s=this.defaults.hooks||new la;for(const o in n.hooks){if(!(o in s))throw new Error(`hook '${o}' does not exist`);if(["options","block"].includes(o))continue;const a=o,r=n.hooks[a],l=s[a];la.passThroughHooks.has(o)?s[a]=c=>{if(this.defaults.async)return Promise.resolve(r.call(s,c)).then(p=>l.call(s,p));const d=r.call(s,c);return l.call(s,d)}:s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d}}i.hooks=s}if(n.walkTokens){const s=this.defaults.walkTokens,o=n.walkTokens;i.walkTokens=function(a){let r=[];return r.push(o.call(this,a)),s&&(r=r.concat(s.call(this,a))),r}}this.defaults={...this.defaults,...i}}),this}setOptions(e){return this.defaults={...this.defaults,...e},this}lexer(e,t){return Wt.lex(e,t??this.defaults)}parser(e,t){return Yt.parse(e,t??this.defaults)}parseMarkdown(e){return(n,i)=>{const s={...i},o={...this.defaults,...s},a=this.onError(!!o.silent,!!o.async);if(this.defaults.async===!0&&s.async===!1)return a(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));if(typeof n>"u"||n===null)return a(new Error("marked(): input parameter is undefined or null"));if(typeof n!="string")return a(new Error("marked(): input parameter is of type "+Object.prototype.toString.call(n)+", string expected"));o.hooks&&(o.hooks.options=o,o.hooks.block=e);const r=o.hooks?o.hooks.provideLexer():e?Wt.lex:Wt.lexInline,l=o.hooks?o.hooks.provideParser():e?Yt.parse:Yt.parseInline;if(o.async)return Promise.resolve(o.hooks?o.hooks.preprocess(n):n).then(c=>r(c,o)).then(c=>o.hooks?o.hooks.processAllTokens(c):c).then(c=>o.walkTokens?Promise.all(this.walkTokens(c,o.walkTokens)).then(()=>c):c).then(c=>l(c,o)).then(c=>o.hooks?o.hooks.postprocess(c):c).catch(a);try{o.hooks&&(n=o.hooks.preprocess(n));let c=r(n,o);o.hooks&&(c=o.hooks.processAllTokens(c)),o.walkTokens&&this.walkTokens(c,o.walkTokens);let d=l(c,o);return o.hooks&&(d=o.hooks.postprocess(d)),d}catch(c){return a(c)}}}onError(e,t){return n=>{if(n.message+=`
Please report this to https://github.com/markedjs/marked.`,e){const i="<p>An error occurred:</p><pre>"+At(n.message+"",!0)+"</pre>";return t?Promise.resolve(i):i}if(t)return Promise.reject(n);throw n}}},Pn=new ky;function X(e,t){return Pn.parse(e,t)}X.options=X.setOptions=function(e){return Pn.setOptions(e),X.defaults=Pn.defaults,jn(X.defaults),X},X.getDefaults=Kt,X.defaults=Oe,X.use=function(...e){return Pn.use(...e),X.defaults=Pn.defaults,jn(X.defaults),X},X.walkTokens=function(e,t){return Pn.walkTokens(e,t)},X.parseInline=Pn.parseInline,X.Parser=Yt,X.parser=Yt.parse,X.Renderer=ra,X.TextRenderer=xl,X.Lexer=Wt,X.lexer=Wt.lex,X.Tokenizer=aa,X.Hooks=la,X.parse=X,X.options,X.setOptions,X.use,X.walkTokens,X.parseInline,Yt.parse,Wt.lex;/*! @license DOMPurify 3.3.1 | (c) Cure53 and other contributors | Released under the Apache license 2.0 and Mozilla Public License 2.0 | github.com/cure53/DOMPurify/blob/3.3.1/LICENSE */const{entries:kp,setPrototypeOf:_p,isFrozen:_y,getPrototypeOf:Ey,getOwnPropertyDescriptor:xy}=Object;let{freeze:Fe,seal:ut,create:Il}=Object,{apply:Sl,construct:Tl}=typeof Reflect<"u"&&Reflect;Fe||(Fe=function(t){return t}),ut||(ut=function(t){return t}),Sl||(Sl=function(t,n){for(var i=arguments.length,s=new Array(i>2?i-2:0),o=2;o<i;o++)s[o-2]=arguments[o];return t.apply(n,s)}),Tl||(Tl=function(t){for(var n=arguments.length,i=new Array(n>1?n-1:0),s=1;s<n;s++)i[s-1]=arguments[s];return new t(...i)});const ca=Ge(Array.prototype.forEach),Iy=Ge(Array.prototype.lastIndexOf),Ep=Ge(Array.prototype.pop),xs=Ge(Array.prototype.push),Sy=Ge(Array.prototype.splice),da=Ge(String.prototype.toLowerCase),Ll=Ge(String.prototype.toString),Al=Ge(String.prototype.match),Is=Ge(String.prototype.replace),Ty=Ge(String.prototype.indexOf),Ly=Ge(String.prototype.trim),wt=Ge(Object.prototype.hasOwnProperty),Ue=Ge(RegExp.prototype.test),Ss=Ay(TypeError);function Ge(e){return function(t){t instanceof RegExp&&(t.lastIndex=0);for(var n=arguments.length,i=new Array(n>1?n-1:0),s=1;s<n;s++)i[s-1]=arguments[s];return Sl(e,t,i)}}function Ay(e){return function(){for(var t=arguments.length,n=new Array(t),i=0;i<t;i++)n[i]=arguments[i];return Tl(e,n)}}function V(e,t){let n=arguments.length>2&&arguments[2]!==void 0?arguments[2]:da;_p&&_p(e,null);let i=t.length;for(;i--;){let s=t[i];if(typeof s=="string"){const o=n(s);o!==s&&(_y(t)||(t[i]=o),s=o)}e[s]=!0}return e}function Cy(e){for(let t=0;t<e.length;t++)wt(e,t)||(e[t]=null);return e}function Ct(e){const t=Il(null);for(const[n,i]of kp(e))wt(e,n)&&(Array.isArray(i)?t[n]=Cy(i):i&&typeof i=="object"&&i.constructor===Object?t[n]=Ct(i):t[n]=i);return t}function Ts(e,t){for(;e!==null;){const i=xy(e,t);if(i){if(i.get)return Ge(i.get);if(typeof i.value=="function")return Ge(i.value)}e=Ey(e)}function n(){return null}return n}const xp=Fe(["a","abbr","acronym","address","area","article","aside","audio","b","bdi","bdo","big","blink","blockquote","body","br","button","canvas","caption","center","cite","code","col","colgroup","content","data","datalist","dd","decorator","del","details","dfn","dialog","dir","div","dl","dt","element","em","fieldset","figcaption","figure","font","footer","form","h1","h2","h3","h4","h5","h6","head","header","hgroup","hr","html","i","img","input","ins","kbd","label","legend","li","main","map","mark","marquee","menu","menuitem","meter","nav","nobr","ol","optgroup","option","output","p","picture","pre","progress","q","rp","rt","ruby","s","samp","search","section","select","shadow","slot","small","source","spacer","span","strike","strong","style","sub","summary","sup","table","tbody","td","template","textarea","tfoot","th","thead","time","tr","track","tt","u","ul","var","video","wbr"]),Cl=Fe(["svg","a","altglyph","altglyphdef","altglyphitem","animatecolor","animatemotion","animatetransform","circle","clippath","defs","desc","ellipse","enterkeyhint","exportparts","filter","font","g","glyph","glyphref","hkern","image","inputmode","line","lineargradient","marker","mask","metadata","mpath","part","path","pattern","polygon","polyline","radialgradient","rect","stop","style","switch","symbol","text","textpath","title","tref","tspan","view","vkern"]),Bl=Fe(["feBlend","feColorMatrix","feComponentTransfer","feComposite","feConvolveMatrix","feDiffuseLighting","feDisplacementMap","feDistantLight","feDropShadow","feFlood","feFuncA","feFuncB","feFuncG","feFuncR","feGaussianBlur","feImage","feMerge","feMergeNode","feMorphology","feOffset","fePointLight","feSpecularLighting","feSpotLight","feTile","feTurbulence"]),By=Fe(["animate","color-profile","cursor","discard","font-face","font-face-format","font-face-name","font-face-src","font-face-uri","foreignobject","hatch","hatchpath","mesh","meshgradient","meshpatch","meshrow","missing-glyph","script","set","solidcolor","unknown","use"]),Dl=Fe(["math","menclose","merror","mfenced","mfrac","mglyph","mi","mlabeledtr","mmultiscripts","mn","mo","mover","mpadded","mphantom","mroot","mrow","ms","mspace","msqrt","mstyle","msub","msup","msubsup","mtable","mtd","mtext","mtr","munder","munderover","mprescripts"]),Dy=Fe(["maction","maligngroup","malignmark","mlongdiv","mscarries","mscarry","msgroup","mstack","msline","msrow","semantics","annotation","annotation-xml","mprescripts","none"]),Ip=Fe(["#text"]),Sp=Fe(["accept","action","align","alt","autocapitalize","autocomplete","autopictureinpicture","autoplay","background","bgcolor","border","capture","cellpadding","cellspacing","checked","cite","class","clear","color","cols","colspan","controls","controlslist","coords","crossorigin","datetime","decoding","default","dir","disabled","disablepictureinpicture","disableremoteplayback","download","draggable","enctype","enterkeyhint","exportparts","face","for","headers","height","hidden","high","href","hreflang","id","inert","inputmode","integrity","ismap","kind","label","lang","list","loading","loop","low","max","maxlength","media","method","min","minlength","multiple","muted","name","nonce","noshade","novalidate","nowrap","open","optimum","part","pattern","placeholder","playsinline","popover","popovertarget","popovertargetaction","poster","preload","pubdate","radiogroup","readonly","rel","required","rev","reversed","role","rows","rowspan","spellcheck","scope","selected","shape","size","sizes","slot","span","srclang","start","src","srcset","step","style","summary","tabindex","title","translate","type","usemap","valign","value","width","wrap","xmlns","slot"]),Ml=Fe(["accent-height","accumulate","additive","alignment-baseline","amplitude","ascent","attributename","attributetype","azimuth","basefrequency","baseline-shift","begin","bias","by","class","clip","clippathunits","clip-path","clip-rule","color","color-interpolation","color-interpolation-filters","color-profile","color-rendering","cx","cy","d","dx","dy","diffuseconstant","direction","display","divisor","dur","edgemode","elevation","end","exponent","fill","fill-opacity","fill-rule","filter","filterunits","flood-color","flood-opacity","font-family","font-size","font-size-adjust","font-stretch","font-style","font-variant","font-weight","fx","fy","g1","g2","glyph-name","glyphref","gradientunits","gradienttransform","height","href","id","image-rendering","in","in2","intercept","k","k1","k2","k3","k4","kerning","keypoints","keysplines","keytimes","lang","lengthadjust","letter-spacing","kernelmatrix","kernelunitlength","lighting-color","local","marker-end","marker-mid","marker-start","markerheight","markerunits","markerwidth","maskcontentunits","maskunits","max","mask","mask-type","media","method","mode","min","name","numoctaves","offset","operator","opacity","order","orient","orientation","origin","overflow","paint-order","path","pathlength","patterncontentunits","patterntransform","patternunits","points","preservealpha","preserveaspectratio","primitiveunits","r","rx","ry","radius","refx","refy","repeatcount","repeatdur","restart","result","rotate","scale","seed","shape-rendering","slope","specularconstant","specularexponent","spreadmethod","startoffset","stddeviation","stitchtiles","stop-color","stop-opacity","stroke-dasharray","stroke-dashoffset","stroke-linecap","stroke-linejoin","stroke-miterlimit","stroke-opacity","stroke","stroke-width","style","surfacescale","systemlanguage","tabindex","tablevalues","targetx","targety","transform","transform-origin","text-anchor","text-decoration","text-rendering","textlength","type","u1","u2","unicode","values","viewbox","visibility","version","vert-adv-y","vert-origin-x","vert-origin-y","width","word-spacing","wrap","writing-mode","xchannelselector","ychannelselector","x","x1","x2","xmlns","y","y1","y2","z","zoomandpan"]),Tp=Fe(["accent","accentunder","align","bevelled","close","columnsalign","columnlines","columnspan","denomalign","depth","dir","display","displaystyle","encoding","fence","frame","height","href","id","largeop","length","linethickness","lspace","lquote","mathbackground","mathcolor","mathsize","mathvariant","maxsize","minsize","movablelimits","notation","numalign","open","rowalign","rowlines","rowspacing","rowspan","rspace","rquote","scriptlevel","scriptminsize","scriptsizemultiplier","selection","separator","separators","stretchy","subscriptshift","supscriptshift","symmetric","voffset","width","xmlns"]),ua=Fe(["xlink:href","xml:id","xlink:title","xml:space","xmlns:xlink"]),My=ut(/\{\{[\w\W]*|[\w\W]*\}\}/gm),Ry=ut(/<%[\w\W]*|[\w\W]*%>/gm),jy=ut(/\$\{[\w\W]*/gm),Py=ut(/^data-[\-\w.\u00B7-\uFFFF]+$/),qy=ut(/^aria-[\-\w]+$/),Lp=ut(/^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i),Ny=ut(/^(?:\w+script|data):/i),Oy=ut(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g),Ap=ut(/^html$/i),Hy=ut(/^[a-z][.\w]*(-[.\w]+)+$/i);var Cp=Object.freeze({__proto__:null,ARIA_ATTR:qy,ATTR_WHITESPACE:Oy,CUSTOM_ELEMENT:Hy,DATA_ATTR:Py,DOCTYPE_NAME:Ap,ERB_EXPR:Ry,IS_ALLOWED_URI:Lp,IS_SCRIPT_OR_DATA:Ny,MUSTACHE_EXPR:My,TMPLIT_EXPR:jy});const Ls={element:1,text:3,progressingInstruction:7,comment:8,document:9},Fy=function(){return typeof window>"u"?null:window},Uy=function(t,n){if(typeof t!="object"||typeof t.createPolicy!="function")return null;let i=null;const s="data-tt-policy-suffix";n&&n.hasAttribute(s)&&(i=n.getAttribute(s));const o="dompurify"+(i?"#"+i:"");try{return t.createPolicy(o,{createHTML(a){return a},createScriptURL(a){return a}})}catch{return console.warn("TrustedTypes policy "+o+" could not be created."),null}},Bp=function(){return{afterSanitizeAttributes:[],afterSanitizeElements:[],afterSanitizeShadowDOM:[],beforeSanitizeAttributes:[],beforeSanitizeElements:[],beforeSanitizeShadowDOM:[],uponSanitizeAttribute:[],uponSanitizeElement:[],uponSanitizeShadowNode:[]}};function Dp(){let e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:Fy();const t=P=>Dp(P);if(t.version="3.3.1",t.removed=[],!e||!e.document||e.document.nodeType!==Ls.document||!e.Element)return t.isSupported=!1,t;let{document:n}=e;const i=n,s=i.currentScript,{DocumentFragment:o,HTMLTemplateElement:a,Node:r,Element:l,NodeFilter:c,NamedNodeMap:d=e.NamedNodeMap||e.MozNamedAttrMap,HTMLFormElement:p,DOMParser:f,trustedTypes:g}=e,b=l.prototype,y=Ts(b,"cloneNode"),E=Ts(b,"remove"),$=Ts(b,"nextSibling"),w=Ts(b,"childNodes"),_=Ts(b,"parentNode");if(typeof a=="function"){const P=n.createElement("template");P.content&&P.content.ownerDocument&&(n=P.content.ownerDocument)}let L,q="";const{implementation:H,createNodeIterator:j,createDocumentFragment:J,getElementsByTagName:Y}=n,{importNode:A}=i;let U=Bp();t.isSupported=typeof kp=="function"&&typeof _=="function"&&H&&H.createHTMLDocument!==void 0;const{MUSTACHE_EXPR:x,ERB_EXPR:D,TMPLIT_EXPR:R,DATA_ATTR:pe,ARIA_ATTR:Pe,IS_SCRIPT_OR_DATA:dt,ATTR_WHITESPACE:qe,CUSTOM_ELEMENT:Je}=Cp;let{IS_ALLOWED_URI:dn}=Cp,S=null;const G=V({},[...xp,...Cl,...Bl,...Dl,...Ip]);let ve=null;const Jo=V({},[...Sp,...Ml,...Tp,...ua]);let me=Object.seal(Il(null,{tagNameCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},attributeNameCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},allowCustomizedBuiltInElements:{writable:!0,configurable:!1,enumerable:!0,value:!1}})),Rn=null,ms=null;const fs=Object.seal(Il(null,{tagCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},attributeCheck:{writable:!0,configurable:!1,enumerable:!0,value:null}}));let $b=!0,Wu=!0,kb=!1,_b=!0,gs=!1,dl=!0,ui=!1,Yu=!1,Qu=!1,hs=!1,ul=!1,pl=!1,Eb=!0,xb=!1;const LL="user-content-";let Zu=!0,ea=!1,vs={},zt=null;const Xu=V({},["annotation-xml","audio","colgroup","desc","foreignobject","head","iframe","math","mi","mn","mo","ms","mtext","noembed","noframes","noscript","plaintext","script","style","svg","template","thead","title","video","xmp"]);let Ib=null;const Sb=V({},["audio","video","img","source","image","track"]);let Ju=null;const Tb=V({},["alt","class","for","id","label","name","pattern","placeholder","role","summary","title","value","style","xmlns"]),ml="http://www.w3.org/1998/Math/MathML",fl="http://www.w3.org/2000/svg",un="http://www.w3.org/1999/xhtml";let bs=un,ep=!1,tp=null;const AL=V({},[ml,fl,un],Ll);let gl=V({},["mi","mo","mn","ms","mtext"]),hl=V({},["annotation-xml"]);const CL=V({},["title","style","font","a","script"]);let ta=null;const BL=["application/xhtml+xml","text/html"],DL="text/html";let Ee=null,ys=null;const ML=n.createElement("form"),Lb=function(v){return v instanceof RegExp||v instanceof Function},np=function(){let v=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};if(!(ys&&ys===v)){if((!v||typeof v!="object")&&(v={}),v=Ct(v),ta=BL.indexOf(v.PARSER_MEDIA_TYPE)===-1?DL:v.PARSER_MEDIA_TYPE,Ee=ta==="application/xhtml+xml"?Ll:da,S=wt(v,"ALLOWED_TAGS")?V({},v.ALLOWED_TAGS,Ee):G,ve=wt(v,"ALLOWED_ATTR")?V({},v.ALLOWED_ATTR,Ee):Jo,tp=wt(v,"ALLOWED_NAMESPACES")?V({},v.ALLOWED_NAMESPACES,Ll):AL,Ju=wt(v,"ADD_URI_SAFE_ATTR")?V(Ct(Tb),v.ADD_URI_SAFE_ATTR,Ee):Tb,Ib=wt(v,"ADD_DATA_URI_TAGS")?V(Ct(Sb),v.ADD_DATA_URI_TAGS,Ee):Sb,zt=wt(v,"FORBID_CONTENTS")?V({},v.FORBID_CONTENTS,Ee):Xu,Rn=wt(v,"FORBID_TAGS")?V({},v.FORBID_TAGS,Ee):Ct({}),ms=wt(v,"FORBID_ATTR")?V({},v.FORBID_ATTR,Ee):Ct({}),vs=wt(v,"USE_PROFILES")?v.USE_PROFILES:!1,$b=v.ALLOW_ARIA_ATTR!==!1,Wu=v.ALLOW_DATA_ATTR!==!1,kb=v.ALLOW_UNKNOWN_PROTOCOLS||!1,_b=v.ALLOW_SELF_CLOSE_IN_ATTR!==!1,gs=v.SAFE_FOR_TEMPLATES||!1,dl=v.SAFE_FOR_XML!==!1,ui=v.WHOLE_DOCUMENT||!1,hs=v.RETURN_DOM||!1,ul=v.RETURN_DOM_FRAGMENT||!1,pl=v.RETURN_TRUSTED_TYPE||!1,Qu=v.FORCE_BODY||!1,Eb=v.SANITIZE_DOM!==!1,xb=v.SANITIZE_NAMED_PROPS||!1,Zu=v.KEEP_CONTENT!==!1,ea=v.IN_PLACE||!1,dn=v.ALLOWED_URI_REGEXP||Lp,bs=v.NAMESPACE||un,gl=v.MATHML_TEXT_INTEGRATION_POINTS||gl,hl=v.HTML_INTEGRATION_POINTS||hl,me=v.CUSTOM_ELEMENT_HANDLING||{},v.CUSTOM_ELEMENT_HANDLING&&Lb(v.CUSTOM_ELEMENT_HANDLING.tagNameCheck)&&(me.tagNameCheck=v.CUSTOM_ELEMENT_HANDLING.tagNameCheck),v.CUSTOM_ELEMENT_HANDLING&&Lb(v.CUSTOM_ELEMENT_HANDLING.attributeNameCheck)&&(me.attributeNameCheck=v.CUSTOM_ELEMENT_HANDLING.attributeNameCheck),v.CUSTOM_ELEMENT_HANDLING&&typeof v.CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements=="boolean"&&(me.allowCustomizedBuiltInElements=v.CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements),gs&&(Wu=!1),ul&&(hs=!0),vs&&(S=V({},Ip),ve=[],vs.html===!0&&(V(S,xp),V(ve,Sp)),vs.svg===!0&&(V(S,Cl),V(ve,Ml),V(ve,ua)),vs.svgFilters===!0&&(V(S,Bl),V(ve,Ml),V(ve,ua)),vs.mathMl===!0&&(V(S,Dl),V(ve,Tp),V(ve,ua))),v.ADD_TAGS&&(typeof v.ADD_TAGS=="function"?fs.tagCheck=v.ADD_TAGS:(S===G&&(S=Ct(S)),V(S,v.ADD_TAGS,Ee))),v.ADD_ATTR&&(typeof v.ADD_ATTR=="function"?fs.attributeCheck=v.ADD_ATTR:(ve===Jo&&(ve=Ct(ve)),V(ve,v.ADD_ATTR,Ee))),v.ADD_URI_SAFE_ATTR&&V(Ju,v.ADD_URI_SAFE_ATTR,Ee),v.FORBID_CONTENTS&&(zt===Xu&&(zt=Ct(zt)),V(zt,v.FORBID_CONTENTS,Ee)),v.ADD_FORBID_CONTENTS&&(zt===Xu&&(zt=Ct(zt)),V(zt,v.ADD_FORBID_CONTENTS,Ee)),Zu&&(S["#text"]=!0),ui&&V(S,["html","head","body"]),S.table&&(V(S,["tbody"]),delete Rn.tbody),v.TRUSTED_TYPES_POLICY){if(typeof v.TRUSTED_TYPES_POLICY.createHTML!="function")throw Ss('TRUSTED_TYPES_POLICY configuration option must provide a "createHTML" hook.');if(typeof v.TRUSTED_TYPES_POLICY.createScriptURL!="function")throw Ss('TRUSTED_TYPES_POLICY configuration option must provide a "createScriptURL" hook.');L=v.TRUSTED_TYPES_POLICY,q=L.createHTML("")}else L===void 0&&(L=Uy(g,s)),L!==null&&typeof q=="string"&&(q=L.createHTML(""));Fe&&Fe(v),ys=v}},Ab=V({},[...Cl,...Bl,...By]),Cb=V({},[...Dl,...Dy]),RL=function(v){let T=_(v);(!T||!T.tagName)&&(T={namespaceURI:bs,tagName:"template"});const M=da(v.tagName),fe=da(T.tagName);return tp[v.namespaceURI]?v.namespaceURI===fl?T.namespaceURI===un?M==="svg":T.namespaceURI===ml?M==="svg"&&(fe==="annotation-xml"||gl[fe]):!!Ab[M]:v.namespaceURI===ml?T.namespaceURI===un?M==="math":T.namespaceURI===fl?M==="math"&&hl[fe]:!!Cb[M]:v.namespaceURI===un?T.namespaceURI===fl&&!hl[fe]||T.namespaceURI===ml&&!gl[fe]?!1:!Cb[M]&&(CL[M]||!Ab[M]):!!(ta==="application/xhtml+xml"&&tp[v.namespaceURI]):!1},Vt=function(v){xs(t.removed,{element:v});try{_(v).removeChild(v)}catch{E(v)}},pi=function(v,T){try{xs(t.removed,{attribute:T.getAttributeNode(v),from:T})}catch{xs(t.removed,{attribute:null,from:T})}if(T.removeAttribute(v),v==="is")if(hs||ul)try{Vt(T)}catch{}else try{T.setAttribute(v,"")}catch{}},Bb=function(v){let T=null,M=null;if(Qu)v="<remove></remove>"+v;else{const ke=Al(v,/^[\r\n\t ]+/);M=ke&&ke[0]}ta==="application/xhtml+xml"&&bs===un&&(v='<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>'+v+"</body></html>");const fe=L?L.createHTML(v):v;if(bs===un)try{T=new f().parseFromString(fe,ta)}catch{}if(!T||!T.documentElement){T=H.createDocument(bs,"template",null);try{T.documentElement.innerHTML=ep?q:fe}catch{}}const Ne=T.body||T.documentElement;return v&&M&&Ne.insertBefore(n.createTextNode(M),Ne.childNodes[0]||null),bs===un?Y.call(T,ui?"html":"body")[0]:ui?T.documentElement:Ne},Db=function(v){return j.call(v.ownerDocument||v,v,c.SHOW_ELEMENT|c.SHOW_COMMENT|c.SHOW_TEXT|c.SHOW_PROCESSING_INSTRUCTION|c.SHOW_CDATA_SECTION,null)},ip=function(v){return v instanceof p&&(typeof v.nodeName!="string"||typeof v.textContent!="string"||typeof v.removeChild!="function"||!(v.attributes instanceof d)||typeof v.removeAttribute!="function"||typeof v.setAttribute!="function"||typeof v.namespaceURI!="string"||typeof v.insertBefore!="function"||typeof v.hasChildNodes!="function")},Mb=function(v){return typeof r=="function"&&v instanceof r};function pn(P,v,T){ca(P,M=>{M.call(t,v,T,ys)})}const Rb=function(v){let T=null;if(pn(U.beforeSanitizeElements,v,null),ip(v))return Vt(v),!0;const M=Ee(v.nodeName);if(pn(U.uponSanitizeElement,v,{tagName:M,allowedTags:S}),dl&&v.hasChildNodes()&&!Mb(v.firstElementChild)&&Ue(/<[/\w!]/g,v.innerHTML)&&Ue(/<[/\w!]/g,v.textContent)||v.nodeType===Ls.progressingInstruction||dl&&v.nodeType===Ls.comment&&Ue(/<[/\w]/g,v.data))return Vt(v),!0;if(!(fs.tagCheck instanceof Function&&fs.tagCheck(M))&&(!S[M]||Rn[M])){if(!Rn[M]&&Pb(M)&&(me.tagNameCheck instanceof RegExp&&Ue(me.tagNameCheck,M)||me.tagNameCheck instanceof Function&&me.tagNameCheck(M)))return!1;if(Zu&&!zt[M]){const fe=_(v)||v.parentNode,Ne=w(v)||v.childNodes;if(Ne&&fe){const ke=Ne.length;for(let rt=ke-1;rt>=0;--rt){const mn=y(Ne[rt],!0);mn.__removalCount=(v.__removalCount||0)+1,fe.insertBefore(mn,$(v))}}}return Vt(v),!0}return v instanceof l&&!RL(v)||(M==="noscript"||M==="noembed"||M==="noframes")&&Ue(/<\/no(script|embed|frames)/i,v.innerHTML)?(Vt(v),!0):(gs&&v.nodeType===Ls.text&&(T=v.textContent,ca([x,D,R],fe=>{T=Is(T,fe," ")}),v.textContent!==T&&(xs(t.removed,{element:v.cloneNode()}),v.textContent=T)),pn(U.afterSanitizeElements,v,null),!1)},jb=function(v,T,M){if(Eb&&(T==="id"||T==="name")&&(M in n||M in ML))return!1;if(!(Wu&&!ms[T]&&Ue(pe,T))){if(!($b&&Ue(Pe,T))){if(!(fs.attributeCheck instanceof Function&&fs.attributeCheck(T,v))){if(!ve[T]||ms[T]){if(!(Pb(v)&&(me.tagNameCheck instanceof RegExp&&Ue(me.tagNameCheck,v)||me.tagNameCheck instanceof Function&&me.tagNameCheck(v))&&(me.attributeNameCheck instanceof RegExp&&Ue(me.attributeNameCheck,T)||me.attributeNameCheck instanceof Function&&me.attributeNameCheck(T,v))||T==="is"&&me.allowCustomizedBuiltInElements&&(me.tagNameCheck instanceof RegExp&&Ue(me.tagNameCheck,M)||me.tagNameCheck instanceof Function&&me.tagNameCheck(M))))return!1}else if(!Ju[T]){if(!Ue(dn,Is(M,qe,""))){if(!((T==="src"||T==="xlink:href"||T==="href")&&v!=="script"&&Ty(M,"data:")===0&&Ib[v])){if(!(kb&&!Ue(dt,Is(M,qe,"")))){if(M)return!1}}}}}}}return!0},Pb=function(v){return v!=="annotation-xml"&&Al(v,Je)},qb=function(v){pn(U.beforeSanitizeAttributes,v,null);const{attributes:T}=v;if(!T||ip(v))return;const M={attrName:"",attrValue:"",keepAttr:!0,allowedAttributes:ve,forceKeepAttr:void 0};let fe=T.length;for(;fe--;){const Ne=T[fe],{name:ke,namespaceURI:rt,value:mn}=Ne,ws=Ee(ke),sp=mn;let De=ke==="value"?sp:Ly(sp);if(M.attrName=ws,M.attrValue=De,M.keepAttr=!0,M.forceKeepAttr=void 0,pn(U.uponSanitizeAttribute,v,M),De=M.attrValue,xb&&(ws==="id"||ws==="name")&&(pi(ke,v),De=LL+De),dl&&Ue(/((--!?|])>)|<\/(style|title|textarea)/i,De)){pi(ke,v);continue}if(ws==="attributename"&&Al(De,"href")){pi(ke,v);continue}if(M.forceKeepAttr)continue;if(!M.keepAttr){pi(ke,v);continue}if(!_b&&Ue(/\/>/i,De)){pi(ke,v);continue}gs&&ca([x,D,R],Ob=>{De=Is(De,Ob," ")});const Nb=Ee(v.nodeName);if(!jb(Nb,ws,De)){pi(ke,v);continue}if(L&&typeof g=="object"&&typeof g.getAttributeType=="function"&&!rt)switch(g.getAttributeType(Nb,ws)){case"TrustedHTML":{De=L.createHTML(De);break}case"TrustedScriptURL":{De=L.createScriptURL(De);break}}if(De!==sp)try{rt?v.setAttributeNS(rt,ke,De):v.setAttribute(ke,De),ip(v)?Vt(v):Ep(t.removed)}catch{pi(ke,v)}}pn(U.afterSanitizeAttributes,v,null)},jL=function P(v){let T=null;const M=Db(v);for(pn(U.beforeSanitizeShadowDOM,v,null);T=M.nextNode();)pn(U.uponSanitizeShadowNode,T,null),Rb(T),qb(T),T.content instanceof o&&P(T.content);pn(U.afterSanitizeShadowDOM,v,null)};return t.sanitize=function(P){let v=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},T=null,M=null,fe=null,Ne=null;if(ep=!P,ep&&(P="<!-->"),typeof P!="string"&&!Mb(P))if(typeof P.toString=="function"){if(P=P.toString(),typeof P!="string")throw Ss("dirty is not a string, aborting")}else throw Ss("toString is not a function");if(!t.isSupported)return P;if(Yu||np(v),t.removed=[],typeof P=="string"&&(ea=!1),ea){if(P.nodeName){const mn=Ee(P.nodeName);if(!S[mn]||Rn[mn])throw Ss("root node is forbidden and cannot be sanitized in-place")}}else if(P instanceof r)T=Bb("<!---->"),M=T.ownerDocument.importNode(P,!0),M.nodeType===Ls.element&&M.nodeName==="BODY"||M.nodeName==="HTML"?T=M:T.appendChild(M);else{if(!hs&&!gs&&!ui&&P.indexOf("<")===-1)return L&&pl?L.createHTML(P):P;if(T=Bb(P),!T)return hs?null:pl?q:""}T&&Qu&&Vt(T.firstChild);const ke=Db(ea?P:T);for(;fe=ke.nextNode();)Rb(fe),qb(fe),fe.content instanceof o&&jL(fe.content);if(ea)return P;if(hs){if(ul)for(Ne=J.call(T.ownerDocument);T.firstChild;)Ne.appendChild(T.firstChild);else Ne=T;return(ve.shadowroot||ve.shadowrootmode)&&(Ne=A.call(i,Ne,!0)),Ne}let rt=ui?T.outerHTML:T.innerHTML;return ui&&S["!doctype"]&&T.ownerDocument&&T.ownerDocument.doctype&&T.ownerDocument.doctype.name&&Ue(Ap,T.ownerDocument.doctype.name)&&(rt="<!DOCTYPE "+T.ownerDocument.doctype.name+`>
`+rt),gs&&ca([x,D,R],mn=>{rt=Is(rt,mn," ")}),L&&pl?L.createHTML(rt):rt},t.setConfig=function(){let P=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};np(P),Yu=!0},t.clearConfig=function(){ys=null,Yu=!1},t.isValidAttribute=function(P,v,T){ys||np({});const M=Ee(P),fe=Ee(v);return jb(M,fe,T)},t.addHook=function(P,v){typeof v=="function"&&xs(U[P],v)},t.removeHook=function(P,v){if(v!==void 0){const T=Iy(U[P],v);return T===-1?void 0:Sy(U[P],T,1)[0]}return Ep(U[P])},t.removeHooks=function(P){U[P]=[]},t.removeAllHooks=function(){U=Bp()},t}var pa=Dp();const Rl="chaotic_";function et(e){try{return localStorage.getItem(Rl+e)}catch{return null}}function pt(e,t){try{localStorage.setItem(Rl+e,t)}catch{}}function Bt(e){try{localStorage.removeItem(Rl+e)}catch{}}function jl(){return et("token")}function Gy(e){e?pt("token",e):Bt("token")}function zy(){return et("theme")}function Vy(e){pt("theme",e)}function Mp(){return et("last_project")}function Pl(e){pt("last_project",e)}function Ky(){return et("onboarding_complete")==="true"}function Wy(){pt("onboarding_complete","true")}function Yy(){Bt("onboarding_complete")}function Qy(e){return e?et(`issues_filters_${e}`):null}function Zy(e,t){e&&(t?pt(`issues_filters_${e}`,t):Bt(`issues_filters_${e}`))}function Rp(e){return et(`comment_draft_${e}`)}function ma(e,t){t?pt(`comment_draft_${e}`,t):Bt(`comment_draft_${e}`)}function jp(e){try{const t=JSON.parse(e);return t&&typeof t=="object"&&typeof t.draft=="string"?t:null}catch{return null}}function mi(e){const t=et(`description_draft_${e}`);if(!t)return null;const n=jp(t);return n?n.draft:t}function Pp(e){const t=et(`description_draft_${e}`);if(!t)return null;const n=jp(t);return n&&typeof n.basedOn=="string"?n.basedOn:null}function fn(e,t,n=""){t?pt(`description_draft_${e}`,JSON.stringify({draft:t,basedOn:n})):Bt(`description_draft_${e}`)}function qp(e){try{const t=JSON.parse(e);return t&&typeof t=="object"&&t.draft&&typeof t.draft=="object"?t:null}catch{return null}}function Np(e){var n;const t=et(`document_draft_${e}`);return t?((n=qp(t))==null?void 0:n.draft)??null:null}function Xy(e){const t=et(`document_draft_${e}`);if(!t)return null;const n=qp(t);return n&&n.basedOn&&typeof n.basedOn=="object"?n.basedOn:null}function fa(e,t,n=null){t&&(t.title||t.content||t.icon)?pt(`document_draft_${e}`,JSON.stringify({draft:t,basedOn:n})):Bt(`document_draft_${e}`)}function Jy(){return{title:et("create_issue_title"),description:et("create_issue_description")}}function Op(e,t){e?pt("create_issue_title",e):Bt("create_issue_title"),t?pt("create_issue_description",t):Bt("create_issue_description")}function ew(){Bt("create_issue_title"),Bt("create_issue_description")}function tw(){return et("doc_view_mode")}function nw(e){pt("doc_view_mode",e)}function iw(){return et("composer_mode")==="markdown"?"markdown":"rich"}function Hp(e){pt("composer_mode",e==="markdown"?"markdown":"rich")}const sw="chaotic-boot-cache",ql="snapshot",Nl="last",Fp=1,ow=336*60*60*1e3,aw=250;let qn=null;function rw(){return qn||(qn=new Promise((e,t)=>{var i;let n;try{n=(i=globalThis.indexedDB)==null?void 0:i.open(sw,1)}catch(s){t(s);return}if(!n){t(new Error("IndexedDB unavailable"));return}n.onupgradeneeded=()=>n.result.createObjectStore(ql),n.onsuccess=()=>{const s=n.result;s.onversionchange=()=>{s.close(),qn=null},e(s)},n.onerror=()=>t(n.error),n.onblocked=()=>t(new Error("IndexedDB blocked"))}),qn.catch(()=>{qn=null}),qn)}function Ol(e,t){return rw().then(n=>new Promise((i,s)=>{const o=n.transaction(ql,e),a=t(o.objectStore(ql));o.oncomplete=()=>i(a==null?void 0:a.result),o.onerror=()=>s(o.error),o.onabort=()=>s(o.error)}))}function Up(e){var t;try{const n=String(e).split(".")[1];if(!n)return null;const i=atob(n.replace(/-/g,"+").replace(/_/g,"/")),s=(t=JSON.parse(i))==null?void 0:t.sub;return typeof s=="string"&&s?s:null}catch{return null}}function lw(e){if(!e)return Promise.resolve(null);const t=Ol("readonly",i=>i.get(Nl)).then(i=>!i||i.version!==Fp||i.userId!==e||!(Date.now()-i.savedAt<ow)?null:i).catch(()=>null),n=new Promise(i=>setTimeout(()=>i(null),aw));return Promise.race([t,n])}function cw(e,t){if(!e)return Promise.resolve();const n={...t,version:Fp,userId:e,savedAt:Date.now()};return Ol("readwrite",i=>i.put(n,Nl)).then(()=>{},()=>{})}function Hl(){return Ol("readwrite",e=>e.delete(Nl)).then(()=>{},()=>{})}const As=/^[0-9a-f-]{36}$/,dw=/^\/api\/attachments\/([0-9a-f-]{36})\/content$/;function Gp(e){if(typeof e!="string"||e==="")return null;const t=window.location.origin;let n;try{n=new URL(e,t)}catch{return null}if(n.origin!==t||n.search!==""||n.hash!==""||n.username||n.password)return null;const i=dw.exec(n.pathname);return i?i[1]:null}function uw(e){for(const t of e.querySelectorAll("img[src]")){const n=Gp(t.getAttribute("src"));n&&(t.removeAttribute("src"),t.removeAttribute("srcset"),t.setAttribute("data-attachment-id",n),t.classList.add("attachment-inline"),!t.closest("a[href]")&&(t.setAttribute("data-action","open-attachment"),t.setAttribute("tabindex","0"),t.setAttribute("role","button"),t.setAttribute("aria-label",`View ${t.getAttribute("alt")||"image"}`)))}for(const t of e.querySelectorAll("a[href]")){const n=Gp(t.getAttribute("href"));n&&(t.setAttribute("data-attachment-ref",n),t.setAttribute("data-action","open-attachment"),t.classList.add("attachment-link"))}}const zp="/api";class pw{constructor(){this.token=jl()}setToken(t){this.token=t,Gy(t)}getToken(){return this.token}async request(t,n,i=null,{headers:s=null}={}){const o={"Content-Type":"application/json","X-Chaotic-Interactive":"1"};this.token&&(o.Authorization=`Bearer ${this.token}`),s&&Object.assign(o,s);const a={method:t,headers:o},r=typeof Blob<"u"&&i instanceof Blob;r&&(o["Content-Type"]=i.type||"application/octet-stream"),i&&(t==="POST"||t==="PATCH"||t==="PUT")&&(a.body=r?i:JSON.stringify(i));let l;try{l=await fetch(`${zp}${n}`,a)}catch(d){const p=new Error("Network error - check your connection");throw p.isNetworkError=!0,p.cause=d,p}if(l.status===204)return null;let c;try{c=await l.json()}catch{const d=l.headers.get("content-type")||"unknown";throw l.ok?new Error(`Invalid response from server (expected JSON, got ${d})`):new Error(`Request failed (${l.status})`)}if(!l.ok){let d;typeof c.detail=="string"?d=c.detail:c.detail&&typeof c.detail=="object"&&c.detail.message?d=c.detail.message:d="An error occurred";const p=new Error(d);throw p.status=l.status,p.detail=c.detail,p}return c}async signup(t,n,i){return this.request("POST","/auth/signup",{name:t,email:n,password:i})}async login(t,n){const i=await this.request("POST","/auth/login",{email:t,password:n,client:"web"});return this.setToken(i.access_token),i}async getMe(){return this.request("GET","/auth/me")}async requestEmailVerification(){return this.request("POST","/auth/email-verification")}async confirmEmailVerification(t){return this.request("POST","/auth/email-verification/confirm",{code:t})}async changePassword(t,n){return this.request("POST","/auth/password",{current_password:t,new_password:n})}async getOAuthRequest(t){return this.request("GET",`/oauth/requests/${encodeURIComponent(t)}`)}async approveOAuthRequest(t,n){return this.request("POST",`/oauth/requests/${encodeURIComponent(t)}/approve`,n)}async denyOAuthRequest(t){return this.request("POST",`/oauth/requests/${encodeURIComponent(t)}/deny`,{})}logout(){this.setToken(null),Hl()}async getUser(t){return this.request("GET",`/users/${t}`)}async updateMe(t){return this.request("PATCH","/users/me",t)}async uploadAvatar(t){return this.request("PUT","/users/me/avatar",t)}async deleteAvatar(){return this.request("DELETE","/users/me/avatar")}async uploadAgentAvatar(t,n){return this.request("PUT",`/agents/${t}/avatar`,n)}async deleteAgentAvatar(t){return this.request("DELETE",`/agents/${t}/avatar`)}async createTeam(t){return this.request("POST","/teams",t)}async getMyTeams(){return this.request("GET","/teams")}async getTeam(t){return this.request("GET",`/teams/${t}`)}async updateTeam(t,n){return this.request("PATCH",`/teams/${t}`,n)}async deleteTeam(t){return this.request("DELETE",`/teams/${t}`)}async getTeamMembers(t){return this.request("GET",`/teams/${t}/members`)}async updateMemberRole(t,n,i){return this.request("PATCH",`/teams/${t}/members/${n}`,{role:i})}async removeMember(t,n){return this.request("DELETE",`/teams/${t}/members/${n}`)}async createInvitation(t,n,i="member"){return this.request("POST",`/teams/${t}/invitations`,{email:n,role:i})}async getTeamInvitations(t){return this.request("GET",`/teams/${t}/invitations`)}async getInvitation(t){return this.request("GET",`/teams/invitations/${encodeURIComponent(t)}`)}async acceptInvitation(t,n){const i=`/teams/invitations/${encodeURIComponent(t)}/accept`;return n===void 0?this.request("POST",i):this.request("POST",i,{code:n})}async deleteInvitation(t,n){return this.request("DELETE",`/teams/${t}/invitations/${n}`)}async issueInvitationVerificationCode(t,n){return this.request("POST",`/teams/${t}/invitations/${encodeURIComponent(n)}/verification-code`)}async createProject(t,n){return this.request("POST",`/teams/${t}/projects`,n)}async getProjects(t){return this.request("GET",`/teams/${t}/projects`)}async getProject(t){return this.request("GET",`/projects/${t}`)}async updateProject(t,n){return this.request("PATCH",`/projects/${t}`,n)}async deleteProject(t){return this.request("DELETE",`/projects/${t}`)}async createIssue(t,n){return this.request("POST",`/projects/${t}/issues`,n)}async getIssues(t={}){const n=new URLSearchParams;return Object.entries(t).forEach(([i,s])=>{s==null||s===""||(Array.isArray(s)?s.forEach(o=>n.append(i,o)):n.append(i,s))}),this.request("GET",`/issues?${n.toString()}`)}async queryIssues({projectId:t=null,teamId:n=null,where:i=null,filter:s=null,order:o=null,skip:a=0,limit:r=100}={}){let l;if(t)l=`/projects/${encodeURIComponent(t)}/issues/query`;else if(n)l=`/teams/${encodeURIComponent(n)}/issues/query`;else throw new Error("queryIssues needs a projectId or a teamId");const c=new URLSearchParams;return i!=null&&i!==""&&c.set("where",i),s&&c.set("filter",typeof s=="string"?s:JSON.stringify(s)),o&&c.set("order",o),c.set("skip",String(a)),c.set("limit",String(r)),this.request("GET",`${l}?${c.toString()}`)}async searchIssues(t,n,i=null,s=0,o=50){let a=`/issues/search?team_id=${t}&q=${encodeURIComponent(n)}&skip=${s}&limit=${o}`;return i&&(a+=`&project_id=${i}`),this.request("GET",a)}async getTeamIssues(t,n={}){const i=new URLSearchParams({team_id:t});return Object.entries(n).forEach(([s,o])=>{o==null||o===""||(Array.isArray(o)?o.forEach(a=>i.append(s,a)):i.append(s,o))}),this.request("GET",`/issues?${i.toString()}`)}async getIssue(t){return this.request("GET",`/issues/${t}`)}async getIssueByIdentifier(t){return this.request("GET",`/issues/identifier/${t}`)}async updateIssue(t,n){return this.request("PATCH",`/issues/${t}`,n)}async deleteIssue(t){return this.request("DELETE",`/issues/${t}`)}async getIssueDescriptionRevisions(t){return this.request("GET",`/issues/${t}/description-revisions`)}async getIssueDescriptionRevision(t,n){return this.request("GET",`/issues/${t}/description-revisions/${n}`)}async createComment(t,n){return this.request("POST",`/issues/${t}/comments`,{content:n})}async getComments(t){return this.request("GET",`/issues/${t}/comments`)}async updateComment(t,n,i){return this.request("PATCH",`/issues/${t}/comments/${n}`,{content:i})}async deleteComment(t,n){return this.request("DELETE",`/issues/${t}/comments/${n}`)}async getActivities(t,n=0,i=50){return this.request("GET",`/issues/${t}/activities?skip=${n}&limit=${i}`)}async getTeamActivities(t,n=0,i=20,{projectId:s}={}){let o=`/issues/activities?team_id=${t}&skip=${n}&limit=${i}`;return s&&(o+=`&project_id=${s}`),this.request("GET",o)}async getProjectEpicProgress(t){return this.request("GET",`/projects/${t}/epics`)}async getEpicOverview(t,{activitySkip:n=0,activityLimit:i=50}={}){const s=new URLSearchParams({activity_skip:n,activity_limit:i});return this.request("GET",`/issues/${t}/epic-overview?${s.toString()}`)}async getTeamEpicProgress(t){return this.request("GET",`/teams/${t}/epics`)}async getSubIssues(t){return this.request("GET",`/issues/${t}/sub-issues`)}async getRelations(t){return this.request("GET",`/issues/${t}/relations`)}async createRelation(t,n,i="blocks"){return this.request("POST",`/issues/${t}/relations`,{related_issue_id:n,relation_type:i})}async deleteRelation(t,n){return this.request("DELETE",`/issues/${t}/relations/${n}`)}async getAttachments(t){return this.request("GET",`/issues/${t}/attachments`)}async uploadAttachment(t,n,{idempotencyKey:i}={}){const s=encodeURIComponent(n.name||"file"),o=i?{"Idempotency-Key":i}:null;return this.request("POST",`/issues/${t}/attachments?filename=${s}`,n,{headers:o})}async deleteAttachment(t){return this.request("DELETE",`/attachments/${encodeURIComponent(t)}`)}async fetchAttachmentContent(t){if(!As.test(t))throw new Error("Not an attachment id");const n={};this.token&&(n.Authorization=`Bearer ${this.token}`);let i;try{i=await fetch(`${zp}/attachments/${t}/content`,{headers:n,credentials:"same-origin",redirect:"error"})}catch(s){const o=new Error("Network error - check your connection");throw o.isNetworkError=!0,o.cause=s,o}if(!i.ok){let s=null;try{s=(await i.json()).detail}catch{}const o=typeof s=="string"?s:(s==null?void 0:s.message)||`Request failed (${i.status})`,a=new Error(o);throw a.status=i.status,a.detail=s,a}return i.blob()}async getSprints(t,n=null){let i=`/projects/${t}/sprints`;return n&&(i+=`?sprint_status=${n}`),this.request("GET",i)}async getSprint(t){return this.request("GET",`/sprints/${t}`)}async updateSprint(t,n){return this.request("PATCH",`/sprints/${t}`,n)}async closeSprint(t){return this.request("POST",`/sprints/${t}/close`)}async getCurrentSprint(t){return this.request("GET",`/sprints/current?project_id=${t}`)}async getSprintTransactions(t){return this.request("GET",`/sprints/${t}/transactions`)}async createRitual(t,n){return this.request("POST",`/projects/${t}/rituals`,n)}async getRituals(t){return this.request("GET",`/projects/${t}/rituals`)}async getRitual(t){return this.request("GET",`/rituals/${t}`)}async updateRitual(t,n){return this.request("PATCH",`/rituals/${t}`,n)}async deleteRitual(t){return this.request("DELETE",`/rituals/${t}`)}async getLimboStatus(t){return this.request("GET",`/rituals/limbo?project_id=${t}`)}attestationBody(t,n){const i={};return t&&(i.note=t),n&&n.document_id&&(i.document_id=n.document_id),n&&n.url&&(i.url=n.url),i}async attestRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/attest?project_id=${n}`,this.attestationBody(i,s))}async approveAttestation(t,n){return this.request("POST",`/rituals/${t}/approve?project_id=${n}`,{})}async completeGateRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/complete?project_id=${n}`,this.attestationBody(i,s))}async getRitualGroups(t){return this.request("GET",`/rituals/groups?project_id=${t}`)}async createRitualGroup(t,n){return this.request("POST",`/rituals/groups?project_id=${t}`,n)}async updateRitualGroup(t,n){return this.request("PATCH",`/rituals/groups/${t}`,n)}async deleteRitualGroup(t){return this.request("DELETE",`/rituals/groups/${t}`)}async getTicketRitualsStatus(t){return this.request("GET",`/rituals/issue/${t}/pending`)}async attestTicketRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/attest-issue/${n}`,this.attestationBody(i,s))}async completeTicketGateRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/complete-issue/${n}`,this.attestationBody(i,s))}async approveTicketRitual(t,n){return this.request("POST",`/rituals/${t}/approve-issue/${n}`,{})}async rejectTicketRitual(t,n,i){return this.request("POST",`/rituals/${t}/reject-issue/${n}`,{note:i})}async createDocument(t,n){return this.request("POST",`/teams/${t}/documents`,n)}async getDocuments(t,n=null,i=null,s=null,o=null){let a=`/teams/${t}/documents`;const r=[];return n&&r.push(`project_id=${n}`),s&&r.push(`sprint_id=${s}`),i&&r.push(`search=${encodeURIComponent(i)}`),o&&r.push(`limit=${encodeURIComponent(o)}`),r.length&&(a+=`?${r.join("&")}`),this.request("GET",a)}async getDocument(t){return this.request("GET",`/documents/${encodeURIComponent(t)}`)}async updateDocument(t,n){return this.request("PATCH",`/documents/${encodeURIComponent(t)}`,n)}async deleteDocument(t){return this.request("DELETE",`/documents/${encodeURIComponent(t)}`)}async getDocumentRevisions(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/revisions`)}async getDocumentRevision(t,n){return this.request("GET",`/documents/${encodeURIComponent(t)}/revisions/${n}`)}async getDocumentIssues(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/issues`)}async linkDocumentToIssue(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/issues/${n}`)}async unlinkDocumentFromIssue(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/issues/${n}`)}async getIssueDocuments(t){return this.request("GET",`/issues/${t}/documents`)}async getDocumentComments(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/comments`)}async createDocumentComment(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/comments`,{content:n})}async updateDocumentComment(t,n,i){return this.request("PATCH",`/documents/${encodeURIComponent(t)}/comments/${n}`,{content:i})}async deleteDocumentComment(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/comments/${n}`)}async getDocumentLabels(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/labels`)}async addLabelToDocument(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/labels/${n}`)}async removeLabelFromDocument(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/labels/${n}`)}async createLabel(t,n){return this.request("POST",`/teams/${t}/labels`,n)}async getLabels(t){return this.request("GET",`/teams/${t}/labels`)}async getLabel(t){return this.request("GET",`/labels/${t}`)}async updateLabel(t,n){return this.request("PATCH",`/labels/${t}`,n)}async deleteLabel(t){return this.request("DELETE",`/labels/${t}`)}async createApiKey(t){return this.request("POST","/api-keys",{name:t})}async getApiKeys(){return this.request("GET","/api-keys")}async revokeApiKey(t){return this.request("DELETE",`/api-keys/${t}`)}async getConnections(){return this.request("GET","/oauth/connections")}async revokeConnection(t){return this.request("DELETE",`/oauth/connections/${encodeURIComponent(t)}`)}async getPushDevices(){return this.request("GET","/push/devices")}async deletePushDevice(t){return this.request("DELETE",`/push/devices/${encodeURIComponent(t)}`)}async createTeamAgent(t,n,i=null,s=!1){const o={name:n,avatar_url:i};return s&&(o.can_register=!0),this.request("POST",`/teams/${t}/agents`,o)}async createProjectAgent(t,n,i=null,s=!1){const o={name:n,avatar_url:i};return s&&(o.can_register=!0),this.request("POST",`/projects/${t}/agents`,o)}async getTeamRoster(t,{includeIdle:n=!1}={}){const i=n?"?include_idle=true":"";return this.request("GET",`/teams/${t}/roster${i}`)}async getTeamAgents(t){return this.request("GET",`/teams/${t}/agents`)}async getAgent(t){return this.request("GET",`/agents/${t}`)}async updateAgent(t,n){return this.request("PATCH",`/agents/${t}`,n)}async deleteAgent(t){return this.request("DELETE",`/agents/${t}`)}async createAgentKey(t){return this.request("POST",`/agents/${t}/keys`)}async getAgentKeys(t){return this.request("GET",`/agents/${encodeURIComponent(t)}/keys`)}async getInbox(t,{unread:n=!1,kinds:i=null,includeArchived:s=!1,skip:o=0,limit:a=50}={}){const r=new URLSearchParams({team_id:t,skip:o,limit:a});n&&r.set("unread","true"),s&&r.set("include_archived","true");for(const l of i||[])r.append("kind",l);return this.request("GET",`/inbox?${r.toString()}`)}async getInboxUnreadCount(t){return this.request("GET",`/inbox/unread-count?team_id=${t}`)}async markInboxRead(t){return this.request("POST",`/inbox/${t}/read`,{})}async archiveInbox(t){return this.request("POST",`/inbox/${t}/archive`,{})}async markAllInboxRead(t){return this.request("POST",`/inbox/mark-all-read?team_id=${t}`,{})}}const h=new pw;function ze(e){return e?e.replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase()):""}function Me(e){return e?e==="no_priority"?"No Priority":e.replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase()):""}function xe(e){if(!e)return"";const t=new Date(e);return isNaN(t.getTime())?"":t.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}function ae(e){if(typeof e!="string"||!/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(e))return"#888888";if(e.length===4){const[,t,n,i]=e;return`#${t}${t}${n}${n}${i}${i}`}return e}function u(e){if(!e)return"";const t={"&":"&amp;","<":"&lt;",">":"&gt;"};return String(e).replace(/[&<>]/g,n=>t[n])}function m(e){return u(e).replace(/'/g,"&#39;").replace(/"/g,"&quot;")}function mw(e,t=300){let n;const i=function(...s){clearTimeout(n),n=setTimeout(()=>e.apply(this,s),t)};return i.cancel=function(){clearTimeout(n)},i}function Re(e){if(!e)return"";const t=new Date(e);if(isNaN(t.getTime()))return"";const i=new Date-t;if(i<0)return"in the future";const s=Math.floor(i/6e4),o=Math.floor(i/36e5),a=Math.floor(i/864e5);return s<1?"just now":s<60?`${s}m ago`:o<24?`${o}h ago`:a<7?`${a}d ago`:t.toLocaleDateString()}function tt(e){return{task:"Task",bug:"Bug",feature:"Feature",chore:"Chore",docs:"Docs",tech_debt:"Tech Debt",refactor:"Refactor",epic:"Epic"}[e]||"Task"}const Fl=/^\/api\/avatars\/[0-9a-f]{64}$/,fw=/^data:image\/(?:png|jpeg|webp|gif);base64,/;function Ul(e){return typeof e=="string"&&(e.startsWith("https://")||fw.test(e)||Fl.test(e))}function Vp(e){return typeof e!="string"||!e?null:Ul(e)?e:/^[a-z][a-z0-9+.-]*:[\\/]{2}/i.test(e)||/^data:/i.test(e)||/^[\\/]/.test(e)?null:e}function $t(e,t="avatar-small"){const n=(e==null?void 0:e.name)||(e==null?void 0:e.email)||"User",i=Vp(e==null?void 0:e.avatar_url);return i?Ul(i)?`<img class="${t} avatar-img" src="${m(i)}" alt="${m(n)}">`:`<div class="${t} avatar-emoji">${u(i)}</div>`:`<div class="${t}">${n.charAt(0).toUpperCase()}</div>`}function Kp(e,t=null){if(!e)return"";const n=t?`AI agent of ${t}`:"AI agent";return`<span class="badge badge-agent" title="${m(n)}">agent</span>`}function ga(e){if(e!=null&&e.is_agent&&(e==null?void 0:e.kind)==="session"){const t=e.registered_by_name,n=t?`session · via ${t}`:"session",i=e.owner_name?`AI session identity of ${e.owner_name}`:"AI session identity";return`<span class="badge badge-agent" title="${m(i)}">${u(n)}</span>`}return Kp(e==null?void 0:e.is_agent,e==null?void 0:e.owner_name)}const gw=7,Gl=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value"),Wp=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"selectedIndex"),hw='<svg class="picker-chevron" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>',vw='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';let Yp=!1;function bw(){Yp||(Yp=!0,Object.defineProperty(HTMLSelectElement.prototype,"value",{...Gl,set(e){var t;Gl.set.call(this,e),(t=this._picker)==null||t.sync()}}),Object.defineProperty(HTMLSelectElement.prototype,"selectedIndex",{...Wp,set(e){var t;Wp.set.call(this,e),(t=this._picker)==null||t.sync()}}))}let be=null,yw=0;function zl({restoreFocus:e=!0}={}){return be?(be.close(e),!0):!1}function ww(e,{returnFocus:t=!1}={}){var i;const n=(i=e==null?void 0:e._picker)==null?void 0:i.button;if(!n||n.disabled||!n.isConnected||typeof n.checkVisibility=="function"&&!n.checkVisibility({visibilityProperty:!0}))return!1;if((be==null?void 0:be.select)!==e){const s=document.activeElement;Vl(e,n,t?s&&s!==document.body?s:null:void 0)}return!0}function $w(e=document){e.querySelectorAll("select[data-picker]").forEach(Qp)}function Qp(e){var i;if(!e||e._picker)return((i=e==null?void 0:e._picker)==null?void 0:i.button)||null;const t=document.createElement("button");t.type="button",t.className="picker-btn",t.setAttribute("aria-haspopup","listbox"),t.setAttribute("aria-expanded","false"),e.id&&(t.dataset.pickerFor=e.id),t.innerHTML=`<span class="picker-label"></span>${hw}`,e.classList.add("picker-native"),e.setAttribute("aria-hidden","true"),e.tabIndex=-1,e.insertAdjacentElement("afterend",t);const n=()=>{Zp(e,t),(be==null?void 0:be.select)===e&&be.refresh()};return e._picker={button:t,sync:n},bw(),e.addEventListener("change",n),typeof MutationObserver<"u"&&new MutationObserver(n).observe(e,{childList:!0,subtree:!0,characterData:!0,attributes:!0,attributeFilter:["disabled","selected","hidden"]}),t.addEventListener("click",s=>{s.preventDefault(),(be==null?void 0:be.select)===e?zl():Vl(e,t)}),t.addEventListener("keydown",s=>{s.metaKey||s.ctrlKey||s.altKey||(["ArrowDown","ArrowUp","Enter"," "].includes(s.key)?(s.preventDefault(),s.stopPropagation(),(be==null?void 0:be.select)!==e&&Vl(e,t)):s.key.length===1&&e.dataset.pickerKeys!=="pass"&&s.stopPropagation())}),n(),t}function Zp(e,t){const n=e.options[e.selectedIndex],i=n?n.textContent.trim():"",s=(n==null?void 0:n.dataset.hint)||"",o=t.querySelector(".picker-label");o.textContent=i,s&&o.insertAdjacentHTML("afterbegin",`<span class="picker-label-hint">${u(s)}</span>`),t.disabled=e.disabled,t.title=i;const a=e.getAttribute("aria-label");a&&t.setAttribute("aria-label",i?`${a}: ${i}`:a)}function Xp(e){return[...e.options].filter(t=>!t.hidden).map(t=>({value:t.value,text:t.textContent.trim(),hint:t.dataset.hint||"",disabled:t.disabled}))}function kw(){const e=t=>{t.preventDefault(),t.stopPropagation()};document.addEventListener("click",e,{capture:!0,once:!0}),setTimeout(()=>document.removeEventListener("click",e,!0),1e3)}function Vl(e,t,n){zl({restoreFocus:!1});const i=Xp(e),s=`picker-list-${++yw}`,o=i.length>=gw,a=e.getAttribute("aria-label")||"Options",r=document.createElement("div");r.className="picker-popover",r.tabIndex=-1,r.innerHTML=`
        ${o?`<input type="text" class="picker-search" placeholder="Filter…" aria-label="Filter ${m(a)}"
            role="combobox" aria-expanded="true" aria-controls="${s}" aria-autocomplete="list" autocomplete="off" spellcheck="false">`:""}
        <ul class="picker-list" role="listbox" id="${s}" tabindex="-1" aria-label="${m(a)}"></ul>
    `,document.body.appendChild(r);const l=r.querySelector(".picker-list"),c=r.querySelector(".picker-search"),d=x=>Math.max(0,x.findIndex(D=>!D.disabled));let p=i.findIndex(x=>x.value===e.value&&!x.disabled);p===-1&&(p=d(i));let f=i;const g=()=>{var D;l.innerHTML=f.length?f.map((R,pe)=>`
                <li role="option" id="${s}-${pe}" class="picker-option${pe===p?" active":""}${R.disabled?" disabled":""}"
                    data-index="${pe}" data-value="${m(R.value)}"
                    aria-selected="${R.value===e.value?"true":"false"}"${R.disabled?' aria-disabled="true"':""}>
                    <span class="picker-option-text">${u(R.text)}</span>
                    ${R.hint?`<span class="picker-option-hint">${u(R.hint)}</span>`:""}
                    ${R.value===e.value?`<span class="picker-check">${vw}</span>`:""}
                </li>`).join(""):'<li class="picker-empty" role="presentation">No matches</li>';const x=l.querySelector(".picker-option.active");x?(c||l).setAttribute("aria-activedescendant",x.id):(c||l).removeAttribute("aria-activedescendant"),(D=x==null?void 0:x.scrollIntoView)==null||D.call(x,{block:"nearest"})},b=()=>{var dn,S;const x=l.scrollTop,D=t.getBoundingClientRect(),R=((dn=window.visualViewport)==null?void 0:dn.width)||window.innerWidth,pe=((S=window.visualViewport)==null?void 0:S.height)||window.innerHeight;r.style.minWidth=`${Math.min(Math.max(D.width,220),R-16)}px`,r.style.maxHeight="",r.style.top="0px";const Pe=r.offsetWidth||Math.max(D.width,220),dt=r.offsetHeight;r.style.left=`${Math.max(8,Math.min(D.left,R-Pe-8))}px`;const qe=pe-D.bottom-12,Je=D.top-12;if(dt>qe&&Je>qe){const G=Math.max(120,Je);r.style.maxHeight=`${G}px`,r.style.top=`${Math.max(8,D.top-4-Math.min(dt,G))}px`}else r.style.maxHeight=`${Math.max(120,qe)}px`,r.style.top=`${D.bottom+4}px`;l.scrollTop=x},y=x=>{if(!x||x.disabled||e.disabled)return;if(![...e.options].some(R=>R.value===x.value&&!R.disabled)){A(!0);return}const D=x.value!==e.value;Gl.set.call(e,x.value),Zp(e,t),A(!0),D&&e.dispatchEvent(new Event("change",{bubbles:!0}))},E=x=>{let D=p+x;for(;D>=0&&D<f.length&&f[D].disabled;)D+=x;D<0||D>=f.length||(p=D,g())},$=(x,D)=>{let R=x;for(;R>=0&&R<f.length&&f[R].disabled;)R+=D;R>=0&&R<f.length&&(p=R,g())},w=x=>{if(!(x.metaKey||x.ctrlKey))switch(x.stopPropagation(),x.key){case"ArrowDown":x.preventDefault(),E(1);break;case"ArrowUp":x.preventDefault(),E(-1);break;case"Home":c||(x.preventDefault(),$(0,1));break;case"End":c||(x.preventDefault(),$(f.length-1,-1));break;case"PageDown":x.preventDefault(),$(Math.min(f.length-1,p+8),-1);break;case"PageUp":x.preventDefault(),$(Math.max(0,p-8),1);break;case"Enter":x.preventDefault(),y(f[p]);break;case"Escape":x.preventDefault(),A(!0);break;case"Tab":A(!0);break;case" ":c||(x.preventDefault(),y(f[p]));break;default:if(!c&&x.key.length===1&&!x.metaKey&&!x.ctrlKey&&!x.altKey){_=(Date.now()-L<700?_:"")+x.key.toLowerCase(),L=Date.now();const D=f.findIndex(R=>!R.disabled&&R.text.toLowerCase().startsWith(_));D!==-1&&(p=D,g())}}};let _="",L=0;const q=()=>{const x=c.value.trim().toLowerCase();f=x?i.filter(R=>R.text.toLowerCase().includes(x)||R.hint.toLowerCase().includes(x)):i;const D=f.findIndex(R=>R.value===e.value&&!R.disabled);p=!x&&D!==-1?D:d(f),g()},H=x=>{if(r.contains(x.target)||t.contains(x.target))return;const D=t.closest("#modal-overlay");D&&D.contains(x.target)&&!x.target.closest(".modal")&&kw(),A(!1)},j=x=>{(x==null?void 0:x.type)==="scroll"&&x.target instanceof Node&&r.contains(x.target)||b()},J=x=>{x.key!=="Escape"||r.contains(x.target)||(x.preventDefault(),x.stopPropagation(),A(!0))},Y=()=>A(!1);function A(x){var D,R;(be==null?void 0:be.popover)===r&&(be=null,r.remove(),t.setAttribute("aria-expanded","false"),t.classList.remove("open"),t.removeAttribute("aria-controls"),document.removeEventListener("pointerdown",H,!0),document.removeEventListener("keydown",J,!0),window.removeEventListener("popstate",Y),window.removeEventListener("resize",j),window.removeEventListener("scroll",j,!0),x&&(n===void 0?t.focus({preventScroll:!0}):n!=null&&n.isConnected?n.focus({preventScroll:!0}):(R=(D=document.activeElement)==null?void 0:D.blur)==null||R.call(D)))}l.addEventListener("click",x=>{const D=x.target.closest(".picker-option");D&&y(f[Number(D.dataset.index)])}),l.addEventListener("mousemove",x=>{const D=x.target.closest(".picker-option");if(!D)return;const R=Number(D.dataset.index);R!==p&&(p=R,g())}),r.addEventListener("keydown",w),c&&c.addEventListener("input",q),document.addEventListener("pointerdown",H,!0),document.addEventListener("keydown",J,!0),window.addEventListener("popstate",Y),window.addEventListener("resize",j),window.addEventListener("scroll",j,!0),be={select:e,button:t,popover:r,close:A,refresh:()=>{const x=Xp(e);!(x.length===i.length&&x.every((R,pe)=>R.value===i[pe].value&&R.text===i[pe].text&&R.hint===i[pe].hint&&R.disabled===i[pe].disabled))||e.disabled?A(!1):g()}},t.setAttribute("aria-expanded","true"),t.setAttribute("aria-controls",s),t.classList.add("open"),g(),b(),(c||l).focus({preventScroll:!0})}let fi=null;const _w='a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';let gi=null,Cs=!1,hi=null;function Kl(e){hi=e||null}function Ew(){return hi?`Close this dialog? ${hi[0].toUpperCase()}${hi.slice(1)} will be kept as a draft; anything else you changed will be lost.`:"Close this dialog? Your changes will be lost."}function Wl(){Cs=!0}function xw(){Cs=!1}function Jp(){var e;(e=document.querySelector('#modal-content input:not([type="hidden"]), #modal-content textarea')||document.querySelector("#modal-content select"))==null||e.focus()}function Iw(){if(Cs)return!0;const e=document.getElementById("modal-content");if(!e)return!1;for(const t of e.querySelectorAll("input, textarea, select"))if(t.tagName==="SELECT"){const n=Array.from(t.options);if(t.multiple){if(n.some(i=>i.selected!==i.defaultSelected))return!0}else{const i=Math.max(0,n.findIndex(s=>s.defaultSelected));if(n.length&&t.selectedIndex!==i)return!0}}else{if(t.type==="hidden")continue;if(t.type==="checkbox"||t.type==="radio"){if(t.checked!==t.defaultChecked)return!0}else if(t.value!==t.defaultValue)return!0}return!1}function z(){hi=null,gi=document.activeElement,Cs=!1,document.getElementById("modal-overlay").classList.remove("hidden"),setTimeout(()=>{try{const e=document.querySelector("#modal-content input, #modal-content textarea");e&&e.focus()}catch{}},50)}function F(){var e;hi=null,Qt(),zl({restoreFocus:!1}),Cs=!1,document.getElementById("modal-overlay").classList.add("hidden"),(e=document.querySelector(".modal"))==null||e.classList.remove("modal-wide"),gi&&document.contains(gi)&&typeof gi.focus=="function"&&gi.focus(),gi=null}document.addEventListener("keydown",e=>{if(e.key!=="Tab")return;const t=document.getElementById("modal-overlay");if(!t||t.classList.contains("hidden"))return;const n=t.querySelector(".modal")||t,i=n.querySelectorAll(_w);if(i.length===0)return;const s=i[0],o=i[i.length-1];if(!n.contains(document.activeElement)){e.preventDefault(),s.focus();return}e.shiftKey&&document.activeElement===s?(e.preventDefault(),o.focus()):!e.shiftKey&&document.activeElement===o&&(e.preventDefault(),s.focus())});function Ve(){const e=document.getElementById("modal-overlay");return e?!e.classList.contains("hidden"):!1}function k(e,t="success"){const n=document.getElementById("toast-container"),i=document.createElement("div");i.className=`toast toast-${t}`,t==="error"&&i.setAttribute("role","alert");const s=document.createElement("span");s.className="toast-message",s.textContent=e,i.appendChild(s);const o=document.createElement("button");o.type="button",o.className="toast-close",o.setAttribute("aria-label","Dismiss"),o.textContent="×",i.appendChild(o),n.appendChild(i);const a=()=>{i.classList.add("toast-exit"),i.addEventListener("animationend",()=>i.remove(),{once:!0}),setTimeout(()=>{i.parentNode&&i.remove()},500)},l=Math.min(1e4,Math.max(t==="error"||t==="warning"?5e3:3e3,e.length*50));let c=l,d=Date.now(),p=setTimeout(a,l);return o.addEventListener("click",()=>{clearTimeout(p),a()}),i.addEventListener("mouseenter",()=>{clearTimeout(p),c-=Date.now()-d}),i.addEventListener("mouseleave",()=>{d=Date.now(),p=setTimeout(a,Math.max(c,500))}),i}function Bs(e){const n=(Array.isArray(e==null?void 0:e.warnings)?e.warnings:[]).filter(s=>typeof s=="string"&&s);if(n.length===0)return 0;const i=k(n.join(`
`),"warning");return i==null||i.classList.add("toast-multiline"),n.length}function Sw(e){if(!e)return"An unknown error occurred";if(Array.isArray(e.detail)){const n=e.detail.map(i=>i&&typeof i.msg=="string"?i.msg.replace(/^Value error, /,""):"").filter(Boolean);if(n.length)return n.join("; ")}if(typeof e.message=="string"&&e.message)return e.message;const t=e.detail;if(t){if(typeof t=="string")return t;if(typeof t=="object"&&t.message)return t.message}return"An unknown error occurred"}function I(e,t){const n=Sw(t),i=t!=null&&t.isNetworkError?" (network)":(t==null?void 0:t.status)>=500?" (server)":"";k(`Failed to ${e}: ${n}${i}`,"error")}function Qt(){document.querySelectorAll(".inline-dropdown").forEach(e=>e.remove()),fi&&(document.removeEventListener("keydown",fi),fi=null)}function Tw(){var n;const e=document.activeElement,t=!!((n=e==null?void 0:e.closest)!=null&&n.call(e,".inline-dropdown"));Qt(),t&&Ve()&&Jp()}function Ds(e){fi&&document.removeEventListener("keydown",fi),fi=e,e&&document.addEventListener("keydown",e)}function Ms(e,t={}){const{multiSelect:n=!1}=t,i=s=>{n&&e.contains(s.target)||(Qt(),document.removeEventListener("click",i,!0))};return setTimeout(()=>document.addEventListener("click",i,!0),0),()=>document.removeEventListener("click",i,!0)}let ce={...{currentUser:null,currentView:"my-issues",issues:[],detailNavContext:[],assignees:[],labels:[],activeFilterCategory:"status",selectedIssueIndex:-1,selectedDocIndex:-1,selectedBoardIndex:-1,selectedInboxIndex:-1,selectedSprintIndex:-1,selectedEpicIndex:-1,inboxEntries:[],inboxUnreadCount:0,searchDebounceTimer:null,websocket:null,currentTeam:null,currentProject:null,currentDetailIssue:null,currentDetailSprints:null}};const Yl=new Set;function ye(e,t){if(typeof e=="string"){const n=ce[e];ce[e]=t,em(e,t,n)}else if(typeof e=="object"){const n=[];for(const[i,s]of Object.entries(e)){const o=ce[i];ce[i]=s,n.push({key:i,value:s,oldValue:o})}n.forEach(({key:i,value:s,oldValue:o})=>{em(i,s,o)})}}function mt(e){return Yl.add(e),()=>Yl.delete(e)}function em(e,t,n){t!==n&&Yl.forEach(i=>{try{i(e,t,n)}catch(s){console.error("State subscriber error:",s)}})}const re=()=>ce.currentUser,Dt=e=>ye("currentUser",e),B=()=>ce.currentView,Nn=e=>ye("currentView",e),ne=()=>ce.issues,nt=e=>ye("issues",e),Rs=()=>ce.detailNavContext,Mt=e=>ye("detailNavContext",e),Ql=()=>ce.labels,js=e=>ye("labels",e),tm=()=>ce.activeFilterCategory,Lw=e=>ye("activeFilterCategory",e),nm=()=>ce.selectedIssueIndex,On=e=>ye("selectedIssueIndex",e),Aw=()=>ce.selectedDocIndex,im=e=>ye("selectedDocIndex",e),sm=()=>ce.selectedBoardIndex,ha=e=>ye("selectedBoardIndex",e),Cw=()=>ce.selectedInboxIndex,va=e=>ye("selectedInboxIndex",e),Bw=()=>ce.selectedSprintIndex,om=e=>ye("selectedSprintIndex",e),Dw=()=>ce.selectedEpicIndex,Ps=e=>ye("selectedEpicIndex",e),ie=()=>ce.inboxEntries,Rt=e=>ye("inboxEntries",e),ba=()=>ce.inboxUnreadCount,qs=e=>ye("inboxUnreadCount",e),Mw=()=>ce.searchDebounceTimer,Rw=e=>ye("searchDebounceTimer",e),jw=()=>ce.websocket,Zl=e=>ye("websocket",e),C=()=>ce.currentTeam,vi=e=>ye("currentTeam",e),Z=()=>ce.currentProject,kt=e=>ye("currentProject",e||null),Pw=e=>{ce.currentProject=e||null},he=()=>ce.currentDetailIssue,bi=e=>ye("currentDetailIssue",e),qw=()=>ce.currentDetailSprints,am=e=>ye("currentDetailSprints",e),Xl=["backlog","todo","in_progress","in_review","done","canceled"],Ns=["backlog","todo","in_progress","in_review"],rm=["urgent","high","medium","low","no_priority"],Jl=["no_priority","urgent","high","medium","low"],lm=["backlog","todo","in_progress","in_review","done"],ya="#issues-list > .issue-row, #issues-list .issue-group:not(.collapsed) .issue-row";function Hn(e){if(!e)return!1;const t=e.tagName;return t==="INPUT"||t==="TEXTAREA"||t==="SELECT"||!!e.isContentEditable}const ec={};function se(e){Object.assign(ec,e)}function Nw(e){var o;const t=e.target.closest("[data-action]");if(!t||t.tagName==="FORM")return;const n=e.type;if((n==="keydown"||n==="input")&&t!==e.target&&Hn(e.target)||n==="keydown"&&e.key!=="Enter"&&e.key!==" ")return;const i=t.dataset.action,s=ec[i];if(!s){typeof process<"u"&&((o=process.env)==null?void 0:o.NODE_ENV)!=="production"&&console.warn(`[event-delegation] No handler registered for action "${i}"`);return}s(e,t.dataset,t)}let cm=!1;function Ow(){if(!cm){cm=!0;for(const e of["click","change","input","keydown","dragstart","dragend","dragover","dragleave","drop"])document.addEventListener(e,Nw);document.addEventListener("submit",e=>{const t=e.target;if(!t.dataset||!t.dataset.action)return;const n=ec[t.dataset.action];n&&(e.preventDefault(),n(e,t.dataset,t))})}}function Hw(e){const t=document.createElement("template");return t.innerHTML=e,uw(t.content),t.innerHTML}const Fw=["for","form","formaction","list","headers","usemap","popovertarget","popovertargetaction","commandfor","command","anchor","itemref"];function dm(e,t){t.tagName==="input"&&((e.getAttribute("type")||"").toLowerCase()!=="checkbox"?e.remove():e.setAttribute("disabled",""))}function ft(e){if(!e)return"";try{X.setOptions({breaks:!0,gfm:!0});const n=X.parse(e).replace(/<(\/?)(?:title|style|textarea|xmp)\b[^>]*>/gi,s=>s.replace(/</g,"&lt;").replace(/>/g,"&gt;"));pa.addHook("uponSanitizeElement",dm);let i;try{i=pa.sanitize(n,{FORCE_BODY:!0,ALLOW_DATA_ATTR:!1,SANITIZE_NAMED_PROPS:!0,FORBID_TAGS:["form","button","select","option","optgroup","datalist","fieldset","output"],FORBID_ATTR:Fw,ALLOW_ARIA_ATTR:!1})}finally{pa.removeHook("uponSanitizeElement",dm)}return i.includes("/api/attachments/")?Hw(i):i}catch(t){return console.error("Markdown parsing error:",t),e.replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\n/g,"<br>")}}function Uw(e){if(!e)return"";const t=new Date(e);if(isNaN(t.getTime()))return"";const i=new Date-t;if(i<0)return"just now";const s=Math.floor(i/1e3),o=Math.floor(s/60),a=Math.floor(o/60),r=Math.floor(a/24);return s<60?"just now":o<60?`${o}m ago`:a<24?`${a}h ago`:r===1?"yesterday":r<7?`${r}d ago`:t.toLocaleDateString()}function Q({icon:e,heading:t,description:n,cta:i,variant:s}){const o=i?`
        <button class="btn btn-primary empty-state-cta" data-action="${m(i.action)}"${i.data?Object.entries(i.data).map(([r,l])=>` data-${m(r)}="${m(l)}"`).join(""):""}>${u(i.label)}</button>
    `:"";return`
        <div class="empty-state${s==="error"?" empty-state-error":""}">
            <div class="empty-state-icon">${e}</div>
            <h3>${u(t)}</h3>
            <p>${u(n)}</p>
            ${o}
        </div>
    `}const W={issues:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',board:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>',sprints:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>',documents:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>',projects:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',dashboard:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>',epics:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',activity:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',search:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',rituals:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2v4"/><path d="m6.4 6.4 2.8 2.8"/><path d="M2 12h4"/><path d="m6.4 17.6 2.8-2.8"/><path d="M12 18v4"/><path d="m14.8 14.8 2.8 2.8"/><path d="M18 12h4"/><path d="m14.8 9.2 2.8-2.8"/></svg>',team:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',inbox:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>'},wa={estimate:["gte","lte","eq","isnull"],priority:["eq","in","isnull"],issue_type:["eq","in","isnull"],status:["eq","in","isnull"],labels:["contains","isnull"]},$a={eq:"equals",in:"in (comma-separated)",gte:">=",lte:"<=",contains:"contains",isnull:"is empty"};let um=0;function pm(e){um=0;let t="";if(e&&typeof e=="object")for(const[n,i]of Object.entries(e)){const[s,o]=n.split("__");t+=mm(s,o,i)}return`
        <div class="form-group">
            <label>Conditions (optional)</label>
            <div id="condition-rows">
                ${t}
            </div>
            <button type="button" class="btn btn-secondary btn-small" data-action="add-condition-row">+ Add Condition</button>
            <p class="form-help">Filter which tickets this ritual applies to.</p>
            <p id="condition-error" class="form-error" style="display: none; color: #e53e3e;"></p>
        </div>
    `}function mm(e="",t="",n=""){const i=um++,s=Object.keys(wa).map(c=>`<option value="${c}" ${c===e?"selected":""}>${c}</option>`).join(""),a=(e?wa[e]:wa.estimate).map(c=>`<option value="${c}" ${c===t?"selected":""}>${$a[c]}</option>`).join(""),r=n===!0?"":Array.isArray(n)?n.join(","):n??"",l=t==="isnull";return`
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
    `}function Gw(){const e=document.getElementById("condition-rows");e&&e.insertAdjacentHTML("beforeend",mm()),ka()}function zw(e){const t=document.getElementById(`condition-row-${e}`);t&&t.remove(),ka()}function Vw(e){const t=document.getElementById(`condition-row-${e}`);if(!t)return;const n=t.querySelector(".condition-field"),i=t.querySelector(".condition-operator"),s=n.value;if(!s)return;const o=wa[s]||[];i.innerHTML=o.map(a=>`<option value="${a}">${$a[a]}</option>`).join(""),fm(e),ka()}function fm(e){const t=document.getElementById(`condition-operator-${e}`),n=document.getElementById(`condition-value-${e}`);t&&n&&(n.style.display=t.value==="isnull"?"none":"")}function Os(e){const t=document.getElementById("condition-error");t&&(t.textContent=e,t.style.display="block")}function ka(){const e=document.getElementById("condition-error");e&&(e.style.display="none")}function gm(){var i,s,o;const e=document.querySelectorAll(".condition-row"),t={},n=new Set;for(const a of e){const r=(i=a.querySelector(".condition-field"))==null?void 0:i.value,l=(s=a.querySelector(".condition-operator"))==null?void 0:s.value,c=a.querySelector(".condition-value");let d=(o=c==null?void 0:c.value)==null?void 0:o.trim();if(!r&&!l)continue;if(!r)throw Os("Please select a field for all condition rows, or remove empty rows."),new Error("Incomplete condition row: missing field");if(!l)throw Os("Please select an operator for all condition rows."),new Error("Incomplete condition row: missing operator");const p=`${r}__${l}`;if(n.has(p))throw Os(`Duplicate condition: ${r} ${$a[l]}. Each field+operator combination can only be used once.`),new Error(`Duplicate condition key: ${p}`);if(n.add(p),l==="isnull")t[p]=!0;else if(l==="in"||l==="contains")t[p]=d?d.split(",").map(f=>f.trim()).filter(f=>f):[];else if(l==="gte"||l==="lte"||r==="estimate"){if(!d)throw Os(`Please enter a numeric value for ${r} ${$a[l]}.`),new Error(`Missing numeric value for ${p}`);const f=parseInt(d,10);if(isNaN(f))throw Os(`Invalid number "${d}" for ${r}. Please enter a valid integer.`),new Error(`Invalid numeric value for ${p}: ${d}`);t[p]=f}else t[p]=d}return ka(),Object.keys(t).length>0?t:null}se({"add-condition-row":()=>{Gw()},"remove-condition-row":(e,t)=>{zw(Number(t.rowId))},"update-operator-options":(e,t)=>{Vw(Number(t.rowId))},"toggle-value-input":(e,t)=>{fm(Number(t.rowId))}});let Se=[];const _a="project-switcher",tc="all";function Hs(e=Z()){const t=document.getElementById(_a);t&&(t.value=e||"")}function Kw(e){Pw(e),e&&Pl(e),Hs(e)}mt((e,t)=>{e==="currentProject"&&(t&&Pl(t),Hs(t),f$(t||""))});function hm(){Pl(tc),kt(null)}const Ww=Object.freeze({value:0,label:"0 points"}),nc='Charges nothing when the issue closes. "No estimate" counts as 1 point.',Ea={fibonacci:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:3,label:"3 points"},{value:5,label:"5 points"},{value:8,label:"8 points"},{value:13,label:"13 points"},{value:21,label:"21 points"}],linear:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:3,label:"3 points"},{value:4,label:"4 points"},{value:5,label:"5 points"},{value:6,label:"6 points"},{value:7,label:"7 points"},{value:8,label:"8 points"},{value:9,label:"9 points"},{value:10,label:"10 points"}],powers_of_2:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:4,label:"4 points"},{value:8,label:"8 points"},{value:16,label:"16 points"},{value:32,label:"32 points"},{value:64,label:"64 points"}],tshirt:[{value:null,label:"No estimate"},{value:1,label:"XS"},{value:2,label:"S"},{value:3,label:"M"},{value:5,label:"L"},{value:8,label:"XL"}]};function oe(){return Se}function Yw(e){Se=e}function yi(e){const t=Se.find(i=>i.id===e),n=(t==null?void 0:t.estimate_scale)||"fibonacci";return[...Ea[n]||Ea.fibonacci,Ww]}function wi(e,t){if(e==null)return"No estimate";const i=yi(t).find(s=>s.value===e);return i?i.label:`${e} points`}function xa(e,t){return e==null||e===0?!1:!yi(t).some(i=>i.value===e)}function Qw(e){const t=Se.find(a=>a.id===e),n=(t==null?void 0:t.estimate_scale)||"fibonacci",i=(Ea[n]||Ea.fibonacci).filter(a=>a.value!==null);if(n==="tshirt")return`This project uses t-shirt estimates (${i.map(r=>`${r.label}=${r.value}pt`).join(", ")}). Budget is in points.`;const s=i.map(a=>a.value).join(", ");return`${{fibonacci:"Fibonacci",linear:"Linear",powers_of_2:"Powers of 2"}[n]||n} scale: ${s}`}async function gt(){var t,n;const e=(t=C())==null?void 0:t.id;if(e)try{const i=await h.getProjects(e);if(((n=C())==null?void 0:n.id)!==e)return;Se=i,bm(),vm()}catch(i){I("load projects",i)}}function vm(){const e=Z();if(e&&Se.some(s=>s.id===e))return;const n=new URLSearchParams(window.location.search).get("project");if(n&&Se.some(s=>s.id===n)){kt(n);return}const i=Mp();if(i===tc){e&&kt(null);return}if(i&&Se.some(s=>s.id===i)){kt(i);return}Se.length>0&&kt(Se[0].id)}function bm(){const e=document.getElementById(_a);e&&(e.innerHTML='<option value="">All projects</option>'+Se.map(t=>`<option value="${m(t.id)}" data-hint="${m(t.key||"")}">${u(t.name)}</option>`).join(""),Hs())}function ym(){const e=Mp();return e===tc?null:e}function Fn(){const e=document.getElementById("projects-list");if(Se.length===0){e.innerHTML=Q({icon:W.projects,heading:"No projects yet",description:"Create your first project to get started",cta:{label:"Create project",action:"showCreateProjectModal"}});return}e.innerHTML=Se.map(t=>`
        <div class="grid-item" data-action="view-project" data-project-id="${m(t.id)}">
            <div class="grid-item-header">
                <div class="grid-item-icon" style="background: ${ae(t.color)}20; color: ${ae(t.color)}">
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
    `).join("")}function Zw(e){kt(e),O("issues")}function wm(){document.getElementById("modal-title").textContent="Create Project",document.getElementById("modal-content").innerHTML=`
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
    `,z()}async function Xw(e){e.preventDefault();const t=C();if(!t){k("Create a team first before creating a project.","error");return}const n={name:document.getElementById("project-name").value,key:document.getElementById("project-key").value.toUpperCase(),description:document.getElementById("project-description").value,color:document.getElementById("project-color").value,estimate_scale:document.getElementById("project-estimate-scale").value,human_rituals_required:document.getElementById("project-human-rituals-required").checked};try{await h.createProject(t.id,n),await gt(),Fn(),F(),k("Project created!","success")}catch(i){I("create project",i)}return!1}async function Jw(e,t){e.preventDefault();const n={name:document.getElementById("project-name").value,description:document.getElementById("project-description").value,color:document.getElementById("project-color").value,estimate_scale:document.getElementById("project-estimate-scale").value,human_rituals_required:document.getElementById("project-human-rituals-required").checked};try{await h.updateProject(t,n),await gt(),Fn(),F(),k("Project updated!","success")}catch(i){I("update project",i)}return!1}async function e$(e){const t=Se.find(n=>n.id===e);if(t&&confirm(`Are you sure you want to delete "${t.name}"? This will delete all issues in this project.`))try{await h.deleteProject(e),await gt(),Fn(),F(),k("Project deleted","success")}catch(n){I("delete project",n)}}let Te=null;function $m(e,t){const n=document.getElementById(e);n&&(n.checked=t)}async function t$(e){const t=document.getElementById("ps-default-epic");if(!t)return;t.disabled=!0,t.innerHTML='<option value="">None</option>';let n;try{n=await h.getIssues({project_id:e.id,issue_type:"epic",limit:500})||[]}catch{return}if(Te!==e.id)return;const i=n.filter(o=>o.id===e.default_epic_id||o.status!=="done"&&o.status!=="canceled"),s=e.default_epic_id&&!i.some(o=>o.id===e.default_epic_id)?`<option value="${m(e.default_epic_id)}">Current default (not an open epic)</option>`:"";t.innerHTML='<option value="">None</option>'+s+i.map(o=>`<option value="${m(o.id)}">${u(o.identifier)} ${u(o.title)}</option>`).join(""),t.value=e.default_epic_id||"",t.disabled=!1}async function Ia(e,{tab:t="general",replace:n=!1,onlyIfView:i}={}){if(n||Zt(),Se.length===0&&(await gt(),i&&B()!==i))return;e!==Te&&(jt=[]),Te=e,Nn("projects");const s=Se.find(r=>r.id===e);if(!s){k("Project not found","error"),O("projects");return}document.getElementById("project-settings-title").textContent=`${s.name} Settings`,document.getElementById("ps-name").value=s.name||"",document.getElementById("ps-key").value=s.key||"",document.getElementById("ps-description").value=s.description||"",document.getElementById("ps-color").value=s.color||"#6366f1",document.getElementById("ps-estimate-scale").value=s.estimate_scale||"fibonacci",document.getElementById("ps-default-sprint-budget").value=s.default_sprint_budget||"",document.getElementById("ps-unestimated-handling").value=s.unestimated_handling||"default_one_point",document.getElementById("ps-human-rituals-required").checked=s.human_rituals_required===!0,document.getElementById("ps-require-estimate-on-claim").checked=s.require_estimate_on_claim===!0,$m("ps-require-assignee-on-claim",s.require_assignee_on_claim===!0),$m("ps-require-epic-on-close",s.require_epic_on_close===!0),t$(s),document.querySelectorAll(".view").forEach(r=>r.classList.add("hidden")),document.getElementById("project-settings-view").classList.remove("hidden");const o=_m(e,t),a=Em(e,o.tab);n?window.history.replaceState(o,"",a):window.history.pushState(o,"",a),xm(t)}const km=["general","rules","sprint-rituals","close-rituals","claim-rituals"];function _m(e,t){return{view:"project-settings",settingsProjectId:e,tab:km.includes(t)?t:"general"}}function Em(e,t){const n=`/projects/${encodeURIComponent(e)}/settings`;return t==="general"?n:`${n}?tab=${t}`}function xm(e){km.includes(e)||(e="general");const t=Te;t&&window.location.pathname===`/projects/${encodeURIComponent(t)}/settings`&&window.history.replaceState(_m(t,e),"",Em(t,e)),document.querySelectorAll(".settings-tab").forEach(i=>{i.classList.toggle("active",i.dataset.tab===e)}),document.querySelectorAll(".settings-tab-content").forEach(i=>{i.classList.add("hidden")});const n=document.getElementById(`project-settings-tab-${e}`);n&&n.classList.remove("hidden"),e.endsWith("-rituals")&&(!jt||jt.length===0)&&Sa()}function n$(){Te=null,jt=[]}async function i$(){if(!Te)return;const e=document.getElementById("ps-name").value.trim();if(!e){k("Project name is required","error");return}const t={name:e,description:document.getElementById("ps-description").value,color:document.getElementById("ps-color").value};try{await h.updateProject(Te,t),await gt(),k("Settings saved","success");const n=Se.find(i=>i.id===Te);n&&(document.getElementById("project-settings-title").textContent=`${n.name} Settings`)}catch(n){I("save project settings",n)}}async function s$(){if(!Te)return;const e=document.getElementById("ps-default-sprint-budget").value,t=e?parseInt(e):null,n={estimate_scale:document.getElementById("ps-estimate-scale").value,default_sprint_budget:t,unestimated_handling:document.getElementById("ps-unestimated-handling").value,human_rituals_required:document.getElementById("ps-human-rituals-required").checked,require_estimate_on_claim:document.getElementById("ps-require-estimate-on-claim").checked},i=document.getElementById("ps-require-assignee-on-claim");i&&(n.require_assignee_on_claim=i.checked);const s=document.getElementById("ps-require-epic-on-close");s&&(n.require_epic_on_close=s.checked);const o=document.getElementById("ps-default-epic");o&&!o.disabled&&(n.default_epic_id=o.value||null);try{await h.updateProject(Te,n),await gt(),k("Settings saved","success")}catch(a){I("save settings",a)}}let jt=[];async function Sa(){const e=Te;if(!e)return!1;try{const t=await h.getRituals(e);return e!==Te?!1:(jt=t,o$(),!0)}catch(t){return I("load rituals",t),!1}}function o$(){if(!document.getElementById("ps-sprint-rituals-list"))return;const e=jt.filter(i=>!i.trigger||i.trigger==="every_sprint"),t=jt.filter(i=>i.trigger==="ticket_close"),n=jt.filter(i=>i.trigger==="ticket_claim");ic("ps-sprint-rituals-list",e,"sprint"),ic("ps-close-rituals-list",t,"close"),ic("ps-claim-rituals-list",n,"claim")}function ic(e,t,n){const i=document.getElementById(e);if(!i)return;if(t.length===0){const o={sprint:"sprint close",close:"ticket close",claim:"ticket claim"};i.innerHTML=`<p class="empty-state">No ${o[n]} rituals configured.</p>`;return}const s=o=>m(o||"auto");i.innerHTML=t.map(o=>{let a="";if(o.group_name){const r=o.weight!=null&&o.weight!==1?` w:${o.weight}`:o.percentage!=null?` ${o.percentage}%`:"";a=`<span class="badge badge-ritual-group">${u(o.group_name)}${r}</span>`}return`
    <div class="ritual-item mode-${s(o.approval_mode)}">
      <div class="ritual-item-info">
        <div class="ritual-item-name">${u(o.name)}</div>
        <div class="ritual-item-prompt-fade">
          <div class="ritual-item-prompt markdown-body">${ft(o.prompt)}</div>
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
  `}).join("")}async function a$(e){if(!Te)return;let t=[];try{t=await h.getRitualGroups(Te)}catch{}document.getElementById("modal-title").textContent="Create Ritual",document.getElementById("modal-content").innerHTML=`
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
        ${pm(null)}
      </div>
      <button type="submit" class="btn btn-primary">Create Ritual</button>
    </form>
  `,z()}function r$(){var n;const e=(n=document.getElementById("ritual-trigger"))==null?void 0:n.value,t=document.getElementById("ritual-conditions-section");t&&(t.style.display=e==="every_sprint"?"none":"")}function l$(){const e=document.getElementById("ritual-group"),t=document.getElementById("ritual-group-create-inline"),n=document.getElementById("ritual-weight-group"),i=document.getElementById("ritual-percentage-group");if(e.value==="__create__")t.classList.remove("hidden"),n.classList.add("hidden"),i.classList.add("hidden");else if(t.classList.add("hidden"),e.value){const o=e.options[e.selectedIndex].dataset.mode;n.classList.toggle("hidden",o!=="random_one"),i.classList.toggle("hidden",o!=="percentage")}else n.classList.add("hidden"),i.classList.add("hidden")}async function Im(){const e=document.getElementById("ritual-group");if(e.value==="__create__"){const t=document.getElementById("ritual-new-group-name").value.trim();if(!t)throw k("Group name is required","error"),new Error("Group name required");const n=document.getElementById("ritual-new-group-mode").value;return(await h.createRitualGroup(Te,{name:t,selection_mode:n})).id}return e.value||null}async function c$(e){var s;e.preventDefault();let t;try{t=gm()}catch{return!1}let n;try{n=await Im()}catch{return!1}const i={name:document.getElementById("ritual-name").value,prompt:document.getElementById("ritual-prompt").value,trigger:document.getElementById("ritual-trigger").value,approval_mode:document.getElementById("ritual-mode").value,note_required:document.getElementById("ritual-note-required").checked,artifact:((s=document.getElementById("ritual-artifact"))==null?void 0:s.value)||null,conditions:t};if(n){i.group_id=n;const o=document.getElementById("ritual-weight"),a=document.getElementById("ritual-percentage");!document.getElementById("ritual-weight-group").classList.contains("hidden")&&o.value&&(i.weight=parseFloat(o.value)),!document.getElementById("ritual-percentage-group").classList.contains("hidden")&&a.value&&(i.percentage=parseFloat(a.value))}try{await h.createRitual(Te,i),await Sa(),F(),k("Ritual created!","success")}catch(o){I("create ritual",o)}return!1}async function d$(e){const t=jt.find(a=>a.id===e);if(!t)return;let n=[];try{n=await h.getRitualGroups(Te)}catch{}const i=n.find(a=>a.id===t.group_id),s=i&&i.selection_mode==="random_one",o=i&&i.selection_mode==="percentage";document.getElementById("modal-title").textContent="Edit Ritual",document.getElementById("modal-content").innerHTML=`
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
        ${pm(t.conditions)}
      </div>
      <button type="submit" class="btn btn-primary">Save Changes</button>
    </form>
  `,z()}function u$(e,t){const n=i=>i&&Object.keys(i).length?JSON.stringify(Object.keys(i).sort().map(s=>[s,i[s]])):"";return n(e)===n(t)}async function p$(e,t){var a,r;e.preventDefault();let n;try{n=gm()}catch{return!1}let i;try{i=await Im()}catch{return!1}const s={name:document.getElementById("ritual-name").value,prompt:document.getElementById("ritual-prompt").value,trigger:document.getElementById("ritual-trigger").value,approval_mode:document.getElementById("ritual-mode").value,note_required:document.getElementById("ritual-note-required").checked,artifact:((a=document.getElementById("ritual-artifact"))==null?void 0:a.value)||null,conditions:n,group_id:i||""},o=((r=jt.find(l=>l.id===t))==null?void 0:r.conditions)??null;if(u$(o,n)&&delete s.conditions,i){const l=document.getElementById("ritual-weight"),c=document.getElementById("ritual-percentage");!document.getElementById("ritual-weight-group").classList.contains("hidden")&&l.value&&(s.weight=parseFloat(l.value)),!document.getElementById("ritual-percentage-group").classList.contains("hidden")&&c.value&&(s.percentage=parseFloat(c.value))}try{await h.updateRitual(t,s),await Sa(),F(),k("Ritual updated!","success")}catch(l){I("update ritual",l)}return!1}async function m$(e,t){if(confirm(`Delete ritual "${t}"? This cannot be undone.`))try{await h.deleteRitual(e),await Sa(),k("Ritual deleted","success")}catch(n){I("delete ritual",n)}}se({"view-project":(e,t)=>{Zw(t.projectId)},"view-project-settings":(e,t)=>{Ia(t.projectId)},"create-project":e=>{Xw(e)},"update-project":(e,t)=>{Jw(e,t.projectId)},"confirm-delete-project":(e,t)=>{e$(t.projectId)},"edit-project-ritual":(e,t)=>{d$(t.ritualId)},"delete-project-ritual":(e,t)=>{m$(t.ritualId,t.ritualName)},"create-project-ritual":e=>{c$(e)},"update-project-ritual":(e,t)=>{p$(e,t.ritualId)},"toggle-ritual-conditions":()=>{r$()},"ritual-group-change":()=>{l$()}});function Sm(){const t=new URLSearchParams(window.location.search).get("project");return t||ym()}function f$(e){const t=new URLSearchParams(window.location.search);e?t.set("project",e):t.delete("project");const n=t.toString(),i=n?`${window.location.pathname}?${n}`:window.location.pathname;history.replaceState(history.state,"",i)}const sc={},Tm=new Map;let oc=null,ac=null,rc=null,Fs=null,lc=null,cc=null,dc=null,Lm=!1;function g$(e){Object.assign(sc,e)}function h$({beforeNavigate:e,detailRoute:t,detailPopstate:n,restoreProject:i,issueNavigate:s,epicNavigate:o,beforeScrollRestore:a}={}){e&&(oc=e),t&&(ac=t),n&&(rc=n),i&&(Fs=i),s&&(lc=s),o&&(cc=o),a&&(dc=a)}function Am(){return Object.keys(sc)}const Cm=["issues","query","board","sprints","epics","documents","rituals","my-issues"],Bm={issue:"issues",issues:"issues",epic:"epics",sprint:"sprints",document:"documents",projects:"projects",people:"people"},v$={board:"issues",rituals:"projects"};function b$(e){const t=e==="my-issues"?"/":`/${e}`,n=Cm.includes(e)?Z():null;return n?`${t}?project=${encodeURIComponent(n)}`:t}function y$(){document.querySelectorAll(".sidebar-nav .nav-item[data-view], .issues-layout-toggle a[data-view]").forEach(uc)}function uc(e){var i;const t=(i=e==null?void 0:e.dataset)==null?void 0:i.view;if(!t)return;const n=b$(t);e.getAttribute("href")!==n&&e.setAttribute("href",n)}function Us(e){const t=v$[e]||e;document.querySelectorAll(".nav-item").forEach(n=>{n.classList.toggle("active",n.dataset.view===t)})}function Dm(){oc&&oc()}function O(e,t=!0,{transition:n=!1}={}){if(t&&Zt(),Nn(e),t){let o;const a=Sm();e==="my-issues"?o=a?`/?project=${a}`:"/":e==="issues"&&window.location.search?o=`/issues${window.location.search}`:Cm.includes(e)&&a?o=`/${e}?project=${a}`:o=`/${e}`,history.pushState({view:e},"",o)}Us(e),Dm();const i=()=>{document.querySelectorAll(".view").forEach(a=>a.classList.add("hidden"));const o=document.getElementById(`${e}-view`);o&&o.classList.remove("hidden")};n&&document.startViewTransition?document.startViewTransition(i):i();const s=sc[e];s&&s(),t&&window.scrollTo(0,0)}const Gs={"gate-approvals":"inbox",approvals:"inbox",team:"people"},w$=new Set(["team","approvals","gate-approvals"]),$$={approvals:"kind=approvals","gate-approvals":"kind=approvals"};function Mm(){var i;Nn(null);const e=window.location.pathname.split("/").filter(Boolean),t=e.length===0?"my-issues":Gs[e[0]]||e[0],n=e.length<=1&&Am().includes(t);document.querySelectorAll(".view").forEach(s=>s.classList.add("hidden")),n?((i=document.getElementById(`${t}-view`))==null||i.classList.remove("hidden"),Us(t)):Us(Bm[e[0]]||null)}function pc(){var i;const t=window.location.pathname.split("/").filter(Boolean);Fs&&Fs(),B()||Nn("my-issues");let n="my-issues";if(t.length===0||t[0]==="")O("my-issues",!1);else if(ac&&ac(t)){const s=Bm[t[0]];s&&Us(s);return}else{if(n=t[0],Gs[n]){if(t.length===1&&w$.has(n)){const o=$$[n]||window.location.search.slice(1);history.replaceState({view:Gs[n]},"",`/${Gs[n]}${o?`?${o}`:""}`)}n=Gs[n]}Am().includes(n)?O(n,!1):(n="my-issues",O("my-issues",!1))}(i=history.state)!=null&&i.view||history.replaceState({view:n},"",window.location.href)}function Zt(){Tm.set(window.location.href,window.scrollY)}function mc(e){Zt(),history.pushState({view:"issue",identifier:e},"",`/issue/${e}`),lc&&lc(e)}function Rm(e){Zt(),history.pushState({view:"epic",identifier:e},"",`/epic/${e}`),cc&&cc(e)}function jm(){const e=Tm.get(window.location.href);e!==void 0&&requestAnimationFrame(()=>{dc&&dc(),window.scrollTo(0,e)})}function Pm(){Lm||(Lm=!0,window.addEventListener("popstate",e=>{var t;if(Fs&&Fs({fromHistory:!0}),e.state&&rc&&rc(e.state)){jm();return}(t=e.state)!=null&&t.view?O(e.state.view,!1):pc(),jm()}))}let fc=[];function k$(e){const t=e.user_name||e.name||e.user_email||e.email||"Unknown";return{id:e.user_id||e.id,name:t,email:e.user_email||e.email||null,is_agent:!1,parent_user_id:null,parent_user_name:null}}function _$(e){return{id:e.id,name:e.name,email:null,is_agent:!0,parent_user_id:e.parent_user_id||null,parent_user_name:e.parent_user_name||null,avatar_url:e.avatar_url||null,kind:e.kind||null,registered_by_id:e.registered_by_id||null,idle:e.idle===!0}}function zs(e,t){const n=e().map(k$),i=t().map(_$);fc=[...n,...i]}function Pt(e){return e&&fc.find(t=>t.id===e)||null}function _t(e){return e?e.is_agent?e.name||"Agent":e.name||e.email||"User":null}function Ta(e,t=!1){const n=u(e.name||e.email||"Unknown");if(!e.is_agent)return n;const i=e.parent_user_name?` (${u(e.parent_user_name)})`:" (agent)",s=t===!0?1:Number(t)||0;return`${s?`${"&nbsp;&nbsp;".repeat(s)}- `:""}${n}${i}`}function Vs({includeIdle:e=!1,keepId:t=null}={}){const n=fc.filter(b=>e||!b.idle||b.id===t),i=n.filter(b=>!b.is_agent),s=new Set(i.map(b=>b.id)),o=n.filter(b=>b.is_agent),a=new Set(o.map(b=>b.id)),r=(b,y)=>b.name.localeCompare(y.name),l=b=>b.registered_by_id&&a.has(b.registered_by_id),c=new Map,d=new Map;o.forEach(b=>{const[y,E]=l(b)?[c,b.registered_by_id]:[d,b.parent_user_id];y.has(E)||y.set(E,[]),y.get(E).push(b)});const p=[],f=(b,y)=>{p.push({assignee:b,indent:y}),(c.get(b.id)||[]).sort(r).forEach($=>p.push({assignee:$,indent:2}))};return i.forEach(b=>{p.push({assignee:b,indent:!1}),(d.get(b.id)||[]).sort(r).forEach(y=>f(y,!0))}),o.filter(b=>!l(b)&&!s.has(b.parent_user_id)).sort(r).forEach(b=>f(b,!1)),p}function $i({keepId:e=null}={}){const t=document.getElementById("assignee-filter");if(!t)return;const n=e||t.value;let i=`
        <option value="">All Assignees</option>
        <option value="me">Assigned to me</option>
        <option value="unassigned">Unassigned</option>
    `;Vs({keepId:n}).forEach(({assignee:s,indent:o})=>{i+=`<option value="${m(s.id)}">${Ta(s,o)}</option>`}),t.innerHTML=i,n&&(t.value=n)}function E$(e){const t=document.getElementById("assignee-filter");if(!t||!e)return;!Array.from(t.options).some(i=>i.value===e)&&Pt(e)&&$i({keepId:e}),t.value=e}let ki=[];function ht(){return ki}function x$(e){ki=Array.isArray(e)?e:[]}function I$(e){const t=Vp(e==null?void 0:e.avatar_url),n=m((e==null?void 0:e.name)||"Agent");return t?Ul(t)?`
        <div class="agent-avatar agent-avatar-purple">
          <img class="avatar-img" src="${m(t)}" alt="${n}">
        </div>
      `:`<div class="agent-avatar agent-avatar-purple avatar-emoji">${u(t)}</div>`:`
    <div class="agent-avatar agent-avatar-purple">
      <span class="agent-emoji">🤖</span>
      <span class="agent-initial">${n.charAt(0).toUpperCase()}</span>
    </div>
  `}async function S$(e){var t,n;if(e||(e=(t=C())==null?void 0:t.id),!!e)try{const i=await h.getTeamAgents(e);if(((n=C())==null?void 0:n.id)!==e)return;ki=i,zs(It,ht),$i()}catch(i){console.error("Failed to load team agents:",i),I("load team agents",i)}}async function Ks(e){var t;if(e||(e=(t=C())==null?void 0:t.id),!!e)try{ki=await h.getTeamAgents(e),zs(It,ht),$i(),T$()}catch(n){I("load agents",n)}}function T$(){var o;const e=document.getElementById("agents-list");if(!e)return;const t=(o=re())==null?void 0:o.id,n=ki.filter(a=>a.parent_user_id===t&&a.kind!=="session");if(n.length===0){e.innerHTML=Q({icon:W.dashboard,heading:"No agents yet",description:"Create an agent to give CLI automation its own identity"});return}const i=oe(),s=a=>{if(!a)return"Team-wide";const r=i.find(l=>l.id===a);return r?`Project ${r.key}`:"One project"};e.innerHTML=n.map(a=>{const r=m(a.id),l=ki.filter(d=>d.registered_by_id===a.id).length,c=[s(a.agent_project_id),a.can_register?`Registrar · ${l} session${l===1?"":"s"}`:null,`Created ${xe(a.created_at)}`].filter(Boolean).join(" · ");return`
      <a class="list-row-2line agent-link-row" href="/people/${r}" data-action="view-person" data-user-id="${r}">
        <div class="agent-link-avatar" aria-hidden="true">${I$(a)}</div>
        <div class="list-row-main">
          <div class="list-row-title">${u(a.name)}${a.is_active===!1?' <span class="badge badge-neutral">Deactivated</span>':""}</div>
          <div class="list-row-sub">${u(c)}</div>
        </div>
        <span class="list-row-right list-row-sub">Open profile</span>
      </a>`}).join("")}function L$(){const e=oe();document.getElementById("modal-title").textContent="Create Agent",document.getElementById("modal-content").innerHTML=`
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
  `;const t=document.getElementById("agent-project-scoped");t&&t.addEventListener("change",function(){document.getElementById("agent-project-select").style.display=this.checked?"block":"none"}),z()}function qm(e,t,n=!1){const i=u(t),s=n?`<p>Then give each Claude Code session its own identity:</p>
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
  `,z()}async function A$(e){var r,l,c,d;e.preventDefault();const t=(r=C())==null?void 0:r.id;if(!t)return k("No team selected","error"),!1;const n=document.getElementById("agent-name").value.trim(),i=((l=document.getElementById("agent-avatar"))==null?void 0:l.value.trim())||null,s=document.getElementById("agent-project-scoped").checked,o=(c=document.getElementById("agent-project"))==null?void 0:c.value,a=!!((d=document.getElementById("agent-registrar"))!=null&&d.checked);try{let p;s&&o?p=await h.createProjectAgent(o,n,i,a):p=await h.createTeamAgent(t,n,i,a),F(),qm("Agent Created",p.api_key,!!p.can_register),await Ks(),La(p.id,{created:!0})}catch(p){I("create agent",p)}return!1}async function C$(e,t){if(confirm(`Generate a new API key for "${t}"? Existing keys will keep working.`))try{const n=await h.createAgentKey(e);qm("New Agent Key",n.key),La(e,{credentials:!0})}catch(n){I("generate agent key",n)}}async function B$(e,t,n){const i=n?`Make "${t}" a registrar? Its keys will only be able to register session identities and read; it will no longer be able to write as itself.`:`Stop "${t}" being a registrar? It will write as itself again; the session identities it registered keep working until their keys expire, and cannot be renewed.`;if(confirm(i))try{await h.updateAgent(e,{can_register:n}),k(n?"Agent is now a registrar":"Agent is no longer a registrar","success"),await Ks(),La(e)}catch(s){I("change registrar",s)}}function La(e,{deleted:t=!1,created:n=!1,credentials:i=!1}={}){window.dispatchEvent(new CustomEvent("chaotic:agent-changed",{detail:{agentId:e,deleted:t,created:n,credentials:i}}))}function D$(){const e=document.getElementById("new-agent-key").textContent;navigator.clipboard.writeText(e).then(()=>{k("Agent API key copied to clipboard","success")}).catch(()=>{k("Failed to copy","error")})}async function M$(e,t){if(confirm(`Delete agent "${t}"? This will revoke all its API keys and cannot be undone.`))try{await h.deleteAgent(e),k("Agent deleted","success"),await Ks(),La(e,{deleted:!0})}catch(n){I("delete agent",n)}}se({"create-agent":e=>{A$(e)},"copy-agent-key":()=>{D$()},"dismiss-agent-modal":()=>{F(),Ks()},"delete-agent":(e,t)=>{e!=null&&e.type&&e.type!=="click"||M$(t.agentId,t.agentName)},"generate-agent-key":(e,t)=>{e!=null&&e.type&&e.type!=="click"||C$(t.agentId,t.agentName)},"toggle-agent-registrar":(e,t)=>{e!=null&&e.type&&e.type!=="click"||B$(t.agentId,t.agentName,t.canRegister!=="true")}});const Nm=24,it=new Map,we=new Map,Et=new Map;let Xt=null;function R$(e){return Array.isArray(e)?[...e].map(String).sort():e}function Om(e){const t=Object.entries(e||{}).filter(([,n])=>n!=null&&n!==""&&!(Array.isArray(n)&&n.length===0)).map(([n,i])=>[n,R$(i)]).sort(([n],[i])=>n<i?-1:n>i?1:0);return JSON.stringify(t)}function Aa(e,t){for(we.delete(e),we.set(e,t);we.size>Nm;){const n=we.keys().next().value;we.delete(n)}Hm()}function Hm(){if(it.size===0)return;const e=new Set;we.forEach(t=>t.ids.forEach(n=>e.add(n))),it.forEach((t,n)=>{e.has(n)||it.delete(n)})}function j$(e){return(e||[]).filter(t=>t&&t.id&&!t._isOptimistic)}function Fm(e){const t=we.get(e);return t?(Aa(e,t),t.ids.map(n=>it.get(n)).filter(Boolean)):null}function gc(e){return it.get(e)}function P$(e){var t;return((t=we.get(e))==null?void 0:t.meta)||{}}function Um(e,t){if(!e||!t)return!1;const n=Date.parse(e),i=Date.parse(t);return Number.isNaN(n)||Number.isNaN(i)?e>t:n>i}function hc(e){const t=it.get(e.id);if(!Um(t==null?void 0:t.updated_at,e.updated_at)){if(e.description==null&&(t==null?void 0:t.description)!=null&&t.updated_at===e.updated_at){it.set(e.id,{...e,description:t.description});return}it.set(e.id,e)}}const vc=new Set;function q$(e){return vc.add(e),()=>vc.delete(e)}function Gm(e,t,n){if(!Array.isArray(t))return;const i=j$(t);i.forEach(hc);const s=we.get(e);Aa(e,{ids:i.map(o=>o.id),meta:n??(s==null?void 0:s.meta)??{}}),vc.forEach(o=>{try{o(e)}catch(a){console.error(a)}})}function N$(e,t){const n=we.get(e);n&&(n.meta=t)}function Ca(e){e!=null&&e.id&&it.has(e.id)&&hc(e)}function O$(e){we.delete(e),Et.forEach((t,n)=>{t===e&&Et.delete(n)}),Xt===e&&(Xt=null),Hm()}function H$(e){it.delete(e),we.forEach(t=>{t.ids.includes(e)&&(t.ids=t.ids.filter(n=>n!==e))})}function Ba(e){Xt=e}function F$(){return Xt}function zm(e,t){for(Et.delete(e),Et.set(e,t);Et.size>Nm;)Et.delete(Et.keys().next().value)}function U$(e){const t=Et.get(e);return t&&we.has(t)?t:null}function G$({maxQueries:e=3}={}){const t=[...we.entries()].slice(-e),n=new Set(t.map(([s])=>s)),i=new Set;return t.forEach(([,s])=>s.ids.forEach(o=>i.add(o))),{queries:t.map(([s,o])=>[s,{ids:[...o.ids],meta:o.meta||{}}]),entities:[...i].map(s=>it.get(s)).filter(Boolean),views:[...Et.entries()].filter(([,s])=>n.has(s))}}function z$(e){if(!e||!Array.isArray(e.queries))return;const t=new Map((e.entities||[]).filter(n=>n==null?void 0:n.id).map(n=>[n.id,n]));e.queries.forEach(([n,i])=>{we.has(n)||!Array.isArray(i==null?void 0:i.ids)||(i.ids.forEach(s=>{t.has(s)&&hc(t.get(s))}),Aa(n,{ids:i.ids.filter(s=>it.has(s)),meta:i.meta||{}}))}),(e.views||[]).forEach(([n,i])=>{!Et.has(n)&&we.has(i)&&zm(n,i)})}function Vm(e){const t=(e.labels||[]).map(i=>`${i.id}:${i.name}:${i.color}`).join(","),n=[e.status,e.priority,e.estimate,e.assignee_id,e.issue_type,e.title].map(i=>i??"").join("|");return`${e.id}|${e.updated_at}|${e.sprint_id??""}|${t}|${e.description==null?0:1}|${n}`}function Km(e,t){if(!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length)return!1;for(let n=0;n<e.length;n++)if(Vm(e[n])!==Vm(t[n]))return!1;return!0}const Wm=["status","priority"],Ym=["assignee_id","sprint_id","issue_type"],V$={assignee_id:"unassigned",sprint_id:"no_sprint"},K$=["scope","project_id","sort_by","order","limit"],Un=e=>(e||[]).map(t=>String(t).toLowerCase());function W$(e,t){if(e.search||t.search||t.sort_by==="random"||K$.some(n=>(e[n]??null)!==(t[n]??null))||t.label!==void 0&&t.label_match!=="any")return!1;for(const n of Wm)if(e[n]!==void 0&&(t[n]===void 0||!t[n].every(i=>e[n].includes(i))))return!1;for(const n of Ym)if(e[n]!==void 0&&e[n]!==t[n])return!1;if(e.label!==void 0){if(t.label===void 0||e.label_match!==t.label_match)return!1;const n=Un(e.label);if(!Un(t.label).every(i=>n.includes(i)))return!1}if(e.exclude_label!==void 0){const n=Un(t.exclude_label);if(!Un(e.exclude_label).every(i=>n.includes(i)))return!1}return!0}function Qm(e){const t=e.label===void 0?null:Un(e.label),n=e.exclude_label===void 0?null:Un(e.exclude_label);return i=>{for(const s of Wm)if(e[s]!==void 0&&!e[s].includes(i[s]))return!1;for(const s of Ym){if(e[s]===void 0)continue;const o=e[s]===V$[s]?null:e[s];if((i[s]??null)!==o)return!1}if(t||n){const s=Un((i.labels||[]).map(o=>o.name));if(t&&!t.some(o=>s.includes(o))||n&&n.some(o=>s.includes(o)))return!1}return!0}}function Y$(e){if(e!=null&&e.search)return null;const t=Object.fromEntries(JSON.parse(Om(e)));let n=null,i=null;if(we.forEach((r,l)=>{if(n&&r.ids.length>=n.ids.length)return;let c;try{c=Object.fromEntries(JSON.parse(l))}catch{return}W$(c,t)&&(n=r,i=l)}),!n)return null;Aa(i,n);const s=Qm(t),o=n.ids.map(r=>it.get(r)).filter(r=>r&&s(r)),a=t.limit;return{rows:o,complete:!(typeof a=="number"&&n.ids.length>=a)}}function Q$(){it.clear(),we.clear(),Et.clear(),Xt=null}mt((e,t,n)=>{if(e==="currentTeam"){((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&Q$();return}if(e!=="issues"||Xt===null||!we.has(Xt)||B()!=="issues")return;const i=we.get(Xt);Gm(Xt,ne(),i.meta)});let Jt=0,_i=!1,Ws=null,Da=null,Ys=0;const Gn=new Map;function Ma(){const e=document.getElementById("ws-status-badge");e&&(e.classList.toggle("hidden",Jt===0&&!_i),e.textContent=_i?"Stopped":"Offline",e.title=_i?"Live updates stopped — reload to try again":"Live updates disconnected — reconnecting")}function Ke(e,t){return Gn.has(e)||Gn.set(e,new Set),Gn.get(e).add(t),()=>{var n;return(n=Gn.get(e))==null?void 0:n.delete(t)}}function Z$(e){const t=Math.min(1e3*Math.pow(2,e),3e4),n=t*.25*(Math.random()*2-1);return Math.max(500,Math.round(t+n))}const X$=1e3;function Ra(){Da&&(clearTimeout(Da),Da=null)}const J$="chaotic",bc=4001,ek=4003,tk="chaotic.bearer.";function nk(e){return[J$,tk+e]}function Zm(e,{isReconnect:t=!1}={}){Ws&&(clearTimeout(Ws),Ws=null),Ra();const n=jw();n&&(n.onopen=null,n.onmessage=null,n.onclose=null,n.onerror=null,n.close(),Zl(null)),!t&&(Jt>0||_i)&&(Jt=0,_i=!1,Ma());const i=h.getToken();if(!i)return;const s=++Ys,a=`${window.location.protocol==="https:"?"wss:":"ws:"}//${window.location.host}/ws?team_id=${encodeURIComponent(e)}`;try{const r=new WebSocket(a,nk(i));Zl(r);let l=!1;const c=()=>{if(l||s!==Ys)return;l=!0,Ra();const d=Jt>0;d&&k("Live updates reconnected","success"),Jt=0,Ma(),d&&yc({type:"reconnected",entity:"connection",data:{}})};r.onopen=()=>{s===Ys&&(console.log("WebSocket connected"),Ra(),Da=setTimeout(c,X$))},r.onmessage=d=>{if(s!==Ys)return;c();let p;try{p=JSON.parse(d.data)}catch(f){console.error("WebSocket: malformed message",f);return}yc(p)},r.onclose=d=>{if(s!==Ys)return;console.log("WebSocket disconnected"),Ra();const p=d==null?void 0:d.code;if(p===bc||p===ek){Zl(null),Jt=0;const g=p===bc&&jl()===i;_i=!g,Ma();let b="forbidden";p===bc&&(b=g?"unauthorized":"superseded"),yc({type:b,entity:"connection",data:{code:p,teamId:e}});return}Jt++,Jt===1&&k("Live updates disconnected. Reconnecting...","warning"),Ma();const f=Z$(Jt-1);Ws=setTimeout(()=>{Ws=null,C()&&C().id===e&&Zm(e,{isReconnect:!0})},f)},r.onerror=d=>{console.error("WebSocket error:",d)}}catch(r){console.error("Failed to connect WebSocket:",r)}}function yc(e){const{type:t,entity:n,data:i}=e;if(!t||!n){console.warn("WebSocket: ignoring message with missing type/entity",e);return}const s={type:t,entity:n},o=Gn.get(`${n}:${t}`);if(o)for(const l of o)try{l(i,s)}catch(c){console.error(`WebSocket handler error (${n}:${t}):`,c)}const a=Gn.get(n);if(a)for(const l of a)try{l(i,s)}catch(c){console.error(`WebSocket handler error (${n}):`,c)}const r=Gn.get("*");if(r)for(const l of r)try{l(i,s)}catch(c){console.error("WebSocket handler error (*):",c)}}mt(e=>{e==="currentProject"&&B()==="rituals"&&queueMicrotask(()=>Xm())});async function Xm(){const e=Z();if(e){Nn("projects"),await Ia(e,{tab:"sprint-rituals",replace:!0,onlyIfView:"projects"});return}const t=document.getElementById("rituals-content");t&&(t.innerHTML=Q({icon:W.projects,heading:"Select a project",description:"Rituals live in each project's settings. Pick a project in the sidebar switcher, or press P."}))}async function ik(e,t){try{await h.approveAttestation(e,t),k("Ritual approved!","success"),await io(),zc()}catch(n){I("approve ritual",n)}}function wc(e){return e==="document"?`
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
        `:""}function $c(e){var t,n;if(e==="document"){const i=(((t=document.getElementById("ritual-artifact-document"))==null?void 0:t.value)||"").trim();if(!i){k("This ritual requires the document you wrote for it.","error");return}return{document_id:i}}if(e==="url"){const i=(((n=document.getElementById("ritual-artifact-url"))==null?void 0:n.value)||"").trim();if(!i){k("This ritual requires a link to the artifact.","error");return}return{url:i}}return null}async function Jm(e,t,n,i="",s=null){document.getElementById("modal-title").textContent=`Sign off: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="complete-gate-ritual-form">
            <div class="form-group">
                <label for="gate-note">Note</label>
                <textarea id="gate-note" placeholder="Describe what was done..."></textarea>
            </div>
            ${wc(i)}
            <button type="submit" class="btn btn-primary">Sign off</button>
        </form>
    `,document.getElementById("complete-gate-ritual-form").addEventListener("submit",o=>{sk(o,e,t,i,s,n)}),z()}async function sk(e,t,n,i="",s=null,o=""){e.preventDefault();const a=document.getElementById("gate-note").value,r=$c(i);if(r===void 0)return!1;try{if(await h.completeGateRitual(t,n,a||null,r),k(o?`Signed off on ${o}.`:"Signed off.","success"),await io(),s)return F(),await s(),!1;const l=a_();l&&!l.in_limbo?(F(),k("Limbo cleared! Next sprint is now active.","success")):zc()}catch(l){I("complete gate ritual",l)}return!1}function ok(e,t,n,i,s="",o=!0){document.getElementById("modal-title").textContent=`Attest: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="attest-ticket-ritual-form">
            ${i?`<p class="ritual-prompt-hint">${u(i)}</p>`:""}
            <div class="form-group">
                <label for="attest-ritual-note">Note (${o?"required":"optional"})</label>
                <textarea id="attest-ritual-note" placeholder="Describe what was done..." ${o?"required":""}></textarea>
            </div>
            ${wc(s)}
            <button type="submit" class="btn btn-primary">Attest</button>
        </form>
    `,document.getElementById("attest-ticket-ritual-form").addEventListener("submit",a=>{ak(a,e,t,s,o)}),z()}async function ak(e,t,n,i="",s=!0){e.preventDefault();const o=document.getElementById("attest-ritual-note").value.trim();if(s&&!o)return k("A note is required for this attestation.","error"),!1;const a=$c(i);if(a===void 0)return!1;try{await h.attestTicketRitual(t,n,o||null,a),k("Ritual attested!","success"),F(),await $o(n)}catch(r){I("attest ticket ritual",r)}return!1}async function rk(e,t){try{await h.attestTicketRitual(e,t),k("Ritual attested!","success"),await $o(t)}catch(n){I("attest ticket ritual",n)}}async function lk(e,t){try{await h.approveTicketRitual(e,t),k("Ritual approved!","success"),await $o(t)}catch(n){I("approve ticket ritual",n)}}function ef(e,t,n,i=null){document.getElementById("modal-title").textContent=`Reject: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="reject-ticket-ritual-form">
            <p class="ritual-prompt-hint">The gate stays pending and the ticket does not move. The attester is told why and can try again.</p>
            <div class="form-group">
                <label for="reject-ritual-note">Reason (required)</label>
                <textarea id="reject-ritual-note" placeholder="What has to change before this can pass?" required></textarea>
            </div>
            <button type="submit" class="btn btn-danger">Reject</button>
        </form>
    `,document.getElementById("reject-ticket-ritual-form").addEventListener("submit",s=>{ck(s,e,t,n,i)}),z()}async function ck(e,t,n,i,s=null){e.preventDefault();const o=document.getElementById("reject-ritual-note").value.trim();if(!o)return k("A rejection needs a reason.","error"),!1;try{await h.rejectTicketRitual(t,n,o),k(`"${i}" rejected. The attester has been told why.`,"success"),F(),s&&await s()}catch(a){I("reject ritual",a)}return!1}function tf(e,t,n,i="",s=null){document.getElementById("modal-title").textContent=`Sign off: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="complete-ticket-ritual-form">
            <div class="form-group">
                <label for="ticket-ritual-note">Note</label>
                <textarea id="ticket-ritual-note" placeholder="Describe what was done..."></textarea>
            </div>
            ${wc(i)}
            <button type="submit" class="btn btn-primary">Sign off</button>
        </form>
    `,document.getElementById("complete-ticket-ritual-form").addEventListener("submit",o=>{dk(o,e,t,i,s)}),z()}async function dk(e,t,n,i="",s=null){e.preventDefault();const o=document.getElementById("ticket-ritual-note").value,a=$c(i);if(a===void 0)return!1;try{await h.completeTicketGateRitual(t,n,o||null,a),k("Signed off.","success"),F(),s?await s():await $o(n)}catch(r){I("complete ticket ritual",r)}return!1}se({"approve-ticket-ritual":(e,t)=>{lk(t.ritualId,t.issueId)},"reject-ticket-ritual":(e,t)=>{ef(t.ritualId,t.issueId,t.ritualName,()=>$o(t.issueId))},"complete-ticket-ritual":(e,t)=>{tf(t.ritualId,t.issueId,t.ritualName,t.ritualArtifact||"")},"attest-ticket-ritual-modal":(e,t)=>{ok(t.ritualId,t.issueId,t.ritualName,t.ritualPrompt,t.ritualArtifact||"",t.ritualNoteRequired!=="")},"attest-ticket-ritual":(e,t)=>{rk(t.ritualId,t.issueId)}});const kc=/\[\[([^[\]\n]{0,80})$/;function uk(e){return String(e||"").replace(/\s+/g," ").trim().replace(/[\\[\]`*_~<>&!|]/g,"\\$&")}function nf(e){return`/document/${encodeURIComponent(e)}`}function pk(e){return`[${uk(e.title)||"Untitled"}](${nf(e.id)})`}function mk(e,t=(n=>(n=globalThis.location)==null?void 0:n.origin)()){if(!e||typeof e!="string")return null;let i;try{i=new URL(e,t||"http://localhost")}catch{return null}if(t&&i.origin!==t||!/^(\/|https?:\/\/)/i.test(e)||e.startsWith("//"))return null;const s=i.pathname.match(/^\/document\/([^/]+)\/?$/);if(!s)return null;let o;try{o=decodeURIComponent(s[1])}catch{return null}return fk.test(o)?o:null}const fk=/^[A-Za-z0-9_-]{1,64}$/;function gk(e){for(const t of e.querySelectorAll("a")){const n=mk(t.getAttribute("href"));if(!n){t.classList.remove("doc-link"),t.classList.length||t.removeAttribute("class");continue}t.classList.add("doc-link"),t.dataset.action="open-linked-document",t.dataset.documentId=n}}const sf=6;async function of(e){const t=C();if(!t)return[];const n=(e||"").trim();try{const i=await h.getDocuments(t.id,null,n||null,null,sf);return(Array.isArray(i)?i:[]).slice(0,sf).map(s=>({id:s.id,title:String(s.title||"").replace(/\s+/g," ").trim()||"Untitled",icon:s.icon||null}))}catch{return[]}}function af(e){const t=ft(e),n=document.createElement("template");return n.innerHTML=t,vk(n.content,bk),gk(n.content),n.innerHTML}function hk(e){return`/issue/${encodeURIComponent(e)}`}function vk(e,t){const n=document.createTreeWalker(e,NodeFilter.SHOW_TEXT,{acceptNode:function(o){let a=o.parentElement;for(;a&&a!==e;){if(a.tagName==="CODE"||a.tagName==="PRE"||a.tagName==="A")return NodeFilter.FILTER_REJECT;a=a.parentElement}return NodeFilter.FILTER_ACCEPT}},!1),i=[];let s;for(;s=n.nextNode();)i.push(s);i.forEach(o=>{t(o)})}function bk(e){const t=e.textContent;if(!t)return;const n=/\b([A-Z]{2,10}-\d+)\b/g,i=/(^|\s)@([a-zA-Z0-9._-]+)/g,s=n.test(t),o=i.test(t);if(!s&&!o)return;const a=document.createDocumentFragment();let r=0,l=!1;const c=/\b([A-Z]{2,10}-\d+)\b|(^|\s)@([a-zA-Z0-9._-]+)/g;let d;for(;(d=c.exec(t))!==null;)if(l=!0,d.index>r&&a.appendChild(document.createTextNode(t.slice(r,d.index))),d[1]){const p=d[1],f=document.createElement("a");f.href=hk(p),f.className="issue-link",f.textContent=p,a.appendChild(f),r=d.index+d[0].length}else if(d[3]){d[2]&&a.appendChild(document.createTextNode(d[2]));const p=document.createElement("span");p.className="mention",p.textContent="@"+d[3],a.appendChild(p),r=d.index+d[0].length}l&&(r<t.length&&a.appendChild(document.createTextNode(t.slice(r))),e.parentNode.replaceChild(a,e))}function Qs(e){return e?af(e):""}function zn(e){return e?af(e):""}const ja=new Map;function _c(){var e;return`${((e=C())==null?void 0:e.id)??""}|${Z()??""}`}function Ei(e,t,n){ja.set(e,{key:t,value:n})}function Pa(e,t){const n=ja.get(e);return n&&n.key===t?n.value:void 0}function Zs(e,...t){for(const n of t)n!==e&&ja.delete(n)}function Ec(){ja.clear()}function qa(e,t){if(e===t)return!0;try{return JSON.stringify(e)===JSON.stringify(t)}catch{return!1}}mt((e,t,n)=>{e==="currentTeam"&&((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&Ec(),e==="currentUser"&&((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&Ec()});function yk(e){if(e.mention_handle)return e.mention_handle;const t=e.user_name||e.name,n=e.user_email||e.email;return t?t.split(" ")[0].toLowerCase():n?n.split("@")[0].toLowerCase():"user"}function wk(e=[],t=[],{projectId:n}={}){const i=new Set,s=[];for(const o of e){const a=o.user_id||o.id;i.has(a)||(i.add(a),s.push({id:a,name:o.user_name||o.name||o.user_email||o.email||"User",email:o.user_email||o.email||"",handle:yk(o),isAgent:!1}))}for(const o of t)!o.mention_handle||o.is_active===!1||o.idle||i.has(o.id)||n!==void 0&&o.agent_project_id&&o.agent_project_id!==n||(i.add(o.id),s.push({id:o.id,name:o.name||"Agent",email:"",handle:o.mention_handle,isAgent:!0}));return s}function rf(e,t={},n=6){const i=(e||"").toLowerCase();return wk(It(),ht(),t).filter(s=>!i||s.handle.includes(i)||s.name.toLowerCase().includes(i)||s.email.toLowerCase().includes(i)).slice(0,n)}function $k(e,t){return!(e.slice(0,t)+"\0"+e.slice(t)).replace(/(`{3,})[\s\S]*?(?:\1|$)/g,"").replace(/(`{1,2})[\s\S]*?\1/g,"").includes("\0")}function xc(e="new-comment",t="mention-suggestions",n={}){const i=document.getElementById(e),s=document.getElementById(t);if(!i||!s||(i.mentionContext=n,i.dataset.mentionsBound==="true"))return;i.dataset.mentionsBound="true";let o=-1,a=null,r=0,l=null,c=null;const d=()=>{s.classList.add("hidden"),s.innerHTML="",o=-1,a=null,c=null,r++,clearTimeout(l)},p=$=>{var _,L;const w=s.querySelectorAll(".mention-suggestion");w.length!==0&&(o=($%w.length+w.length)%w.length,w.forEach((q,H)=>q.classList.toggle("highlighted",H===o)),(L=(_=w[o]).scrollIntoView)==null||L.call(_,{block:"nearest"}))},f=$=>{const w=i.selectionStart||0,_=i.value.slice(0,w).replace(/@([a-zA-Z0-9._-]*)$/,`@${$} `),L=i.value.slice(w);i.value=_+L,i.focus(),d()},g=$=>{const w=i.selectionStart||0,_=i.value.slice(0,w),L=_.match(kc);if(!L){d();return}const q=_.slice(0,L.index)+pk($);i.value=q+i.value.slice(w),i.focus(),i.setSelectionRange(q.length,q.length),d(),i.dispatchEvent(new Event("input",{bubbles:!0}))},b=($,w)=>{if(!$.length){d();return}c=w,s.innerHTML=$.map(_=>`
            <button type="button" class="mention-suggestion doc-ref-suggestion">
                <span class="mention-name">${_.icon?`${u(_.icon)} `:""}${u(_.title)}</span>
                <span class="mention-handle">document</span>
            </button>
        `).join(""),s.classList.remove("hidden"),a=_=>g($[_]),s.querySelectorAll(".mention-suggestion").forEach((_,L)=>{_.addEventListener("click",()=>g($[L])),_.addEventListener("mouseenter",()=>p(L))}),p(0)},y=$=>{const w=++r;clearTimeout(l),l=setTimeout(async()=>{const _=await of($);if(w!==r)return;const L=i.selectionStart||0,q=i.value.slice(0,L).match(kc);!q||q[1]!==$||i.hidden||document.activeElement===i&&b(_,$)},150)},E=()=>{if(r++,clearTimeout(l),i.hidden){d();return}const $=i.selectionStart||0;if($k(i.value,$)){d();return}const w=i.value.slice(0,$),_=w.match(kc);if(_){c!==_[1]&&d(),c===null&&y(_[1]);return}const L=w.match(/(^|\s)@([a-zA-Z0-9._-]*)$/);if(!L){d();return}const q=L[2].toLowerCase(),H=rf(q,i.mentionContext||{});if(!H.length){d();return}s.innerHTML=H.map(j=>`
            <button type="button" class="mention-suggestion" data-handle="${m(j.handle)}">
                <span class="mention-name">${u(j.name)}${j.isAgent?' <span class="mention-kind">agent</span>':""}</span>
                <span class="mention-handle">@${u(j.handle)}</span>
            </button>
        `).join(""),s.classList.remove("hidden"),a=j=>f(H[j].handle),s.querySelectorAll(".mention-suggestion").forEach((j,J)=>{j.addEventListener("click",()=>f(j.dataset.handle)),j.addEventListener("mouseenter",()=>p(J))}),p(0)};i.addEventListener("input",E),i.addEventListener("click",E),i.addEventListener("keydown",$=>{const w=!s.classList.contains("hidden");if($.key==="Escape"&&w){$.preventDefault(),$.stopPropagation(),d();return}w&&($.key==="ArrowDown"?($.preventDefault(),p(o+1)):$.key==="ArrowUp"?($.preventDefault(),p(o-1)):($.key==="Enter"||$.key==="Tab")&&s.querySelectorAll(".mention-suggestion")[o]&&a&&($.preventDefault(),a(o)))}),i.addEventListener("blur",()=>{setTimeout(d,150)})}let Le=null,lf=!1,Vn=!1,cf="new-comment";function kk(){return Le||(Le=document.createElement("div"),Le.className="quote-tooltip",Le.setAttribute("role","button"),Le.setAttribute("tabindex","0"),Le.setAttribute("aria-label","Quote selection in comment"),Le.textContent="Quote",Le.addEventListener("keydown",e=>{(e.key==="Enter"||e.key===" ")&&(e.preventDefault(),e.stopPropagation(),Na())}),Le.addEventListener("mousedown",e=>{e.preventDefault(),e.stopPropagation()}),Le.addEventListener("click",e=>{e.preventDefault(),e.stopPropagation(),Na()}),document.body.appendChild(Le),Le)}function df(e,t){const n=kk();n.style.display="flex",Vn=!0,n.style.left=`${e}px`,n.style.top=`${t-8}px`,n.style.transform="translate(-50%, -100%)",requestAnimationFrame(()=>{if(!Vn)return;const i=n.getBoundingClientRect();i.left<4&&(n.style.left=`${4+i.width/2}px`),i.right>window.innerWidth-4&&(n.style.left=`${window.innerWidth-4-i.width/2}px`),i.top<4&&(n.style.top=`${t+8}px`,n.style.transform="translate(-50%, 0)")})}function Xs(){Le&&(Le.style.display="none"),Vn=!1}function _k(){return Vn}function uf(e){if(!e)return null;const t=e.nodeType===Node.TEXT_NODE?e.parentElement:e;return t&&(t.closest(".description-content")||t.closest(".comment-content")||t.closest(".document-content"))||null}function Ic(){const e=window.getSelection();if(!e||e.isCollapsed||!e.rangeCount)return null;const t=e.getRangeAt(0),n=uf(t.startContainer),i=uf(t.endContainer);return!n||!i||n!==i?null:e.toString().trim()||null}function Ek(e){return e.split(`
`).map(t=>`> ${t}`).join(`
`)}function Na(e=cf){const t=Ic();if(!t)return!1;const n=document.getElementById(e);if(!n)return!1;const i=Ek(t),s=n.value,o=s&&!s.endsWith(`

`)?s.endsWith(`
`)?`
`:`

`:"";return n.value=s+o+i+`

`,n.dispatchEvent(new Event("input",{bubbles:!0})),window.getSelection().removeAllRanges(),Xs(),n.focus(),n.setSelectionRange(n.value.length,n.value.length),n.scrollIntoView&&n.scrollIntoView({behavior:"smooth",block:"nearest"}),!0}function xk(){var i;if(!Ic())return!1;const t=window.getSelection().getRangeAt(0),n=((i=t.getBoundingClientRect)==null?void 0:i.call(t))??{left:0,width:0,top:0};return df(n.left+n.width/2,n.top),!0}function Ik(e){const t=e.clientX,n=e.clientY;setTimeout(()=>{if(!Ic()){Xs();return}df(t,n)},10)}function pf({containerId:e="issue-detail-content",textareaId:t="new-comment",signal:n}={}){const i=document.getElementById(e);i&&(cf=t,i.addEventListener("mouseup",Ik,n?{signal:n}:void 0),lf||(lf=!0,document.addEventListener("mousedown",s=>{Vn&&Le&&!Le.contains(s.target)&&Xs()}),document.addEventListener("selectionchange",()=>{Vn&&setTimeout(()=>{const s=window.getSelection();(!s||s.isCollapsed)&&Xs()},50)}),document.addEventListener("keydown",s=>{s.key==="Escape"&&Vn&&(s.stopImmediatePropagation(),Xs())}),document.addEventListener("keyup",s=>{s.key!=="Escape"&&xk()})))}function mf(e){return e?e.replace(/^#{1,6}\s+/gm,"").replace(/\*\*([^*]+)\*\*/g,"$1").replace(/\*([^*]+)\*/g,"$1").replace(/__([^_]+)__/g,"$1").replace(/_([^_]+)_/g,"$1").replace(/`([^`]+)`/g,"$1").replace(/\[([^\]]+)\]\([^)]+\)/g,"$1").replace(/^[-*+]\s+/gm,"").replace(/^\d+\.\s+/gm,"").replace(/^>\s+/gm,"").replace(/\n+/g," ").trim():""}let gn=[],Js=[],Oa=null,ue=new Set,xi="list",Kn=!1,Sc=null,Ha=null,Tc=null,Lc=null,eo=null,Ac=0,ff=0;function Fa(e){if(eo!==e)return!1;const t=document.getElementById("document-detail-view");return!!t&&!t.classList.contains("hidden")}const Cc=tw();(Cc==="list"||Cc==="grid")&&(xi=Cc);function gf(e){if(e!=="list"&&e!=="grid")return;xi=e,e==="grid"&&Kn&&Bc(),nw(e);const t=document.getElementById("doc-view-list"),n=document.getElementById("doc-view-grid");t&&n&&(t.classList.toggle("active",e==="list"),n.classList.toggle("active",e==="grid"));const i=document.getElementById("doc-select-btn");i&&i.classList.toggle("hidden",e==="grid"),en()}function hf(){if(xi!=="list")return;Kn=!0,ue.clear();const e=document.getElementById("doc-select-btn");e&&(e.textContent="Cancel",e.dataset.action="exit-selection-mode"),en(),Si()}function Bc(){Kn=!1,ue.clear();const e=document.getElementById("doc-select-btn");e&&(e.textContent="Select",e.dataset.action="enter-selection-mode"),en(),Si()}function Sk(){Sc&&clearTimeout(Sc),Sc=setTimeout(()=>{en()},300)}function vf(){const e=document.getElementById("doc-search");e&&(e.value=""),en()}async function Tk(){vf()}function Lk(){var i;const e=document.getElementById("doc-filter-chips");if(!e)return;const t=((i=document.getElementById("doc-search"))==null?void 0:i.value)||"",n=[];if(t&&n.push(`<span class="filter-chip">Search: "${u(t)}" <button class="chip-clear" data-action="clear-doc-search">×</button></span>`),n.length>0){let s=n.join(" ");n.length>1&&(s+=' <button class="btn btn-secondary btn-tiny" data-action="clear-all-doc-filters">Clear all</button>'),e.innerHTML=s,e.classList.remove("hidden")}else e.innerHTML="",e.classList.add("hidden")}function Ak(){return gn}function en(){var n,i,s;const e=((i=(n=document.getElementById("doc-search"))==null?void 0:n.value)==null?void 0:i.toLowerCase())||"",t=((s=document.getElementById("doc-sort"))==null?void 0:s.value)||"updated_desc";Lk(),Js=gn.filter(o=>{var a,r;if(e){const l=(a=o.title)==null?void 0:a.toLowerCase().includes(e),c=(r=o.content)==null?void 0:r.toLowerCase().includes(e);if(!l&&!c)return!1}return!0}),Js.sort((o,a)=>{switch(t){case"title_asc":return(o.title||"").localeCompare(a.title||"");case"title_desc":return(a.title||"").localeCompare(o.title||"");case"updated_asc":return new Date(o.updated_at)-new Date(a.updated_at);case"updated_desc":default:return new Date(a.updated_at)-new Date(o.updated_at)}}),jk("",xi)}let Ii=0;async function Ck(){var i;const e=Oa||((i=C())==null?void 0:i.id);if(!e)return;const t=++Ii,n=Z()||null;try{const s=await h.getDocuments(e,n);if(t!==Ii)return;Ei("documents",`${e}|${n??""}`,s),gn=s,en()}catch(s){if(t!==Ii)return;const o=document.getElementById("documents-list");o&&(o.innerHTML=Q({icon:W.documents,heading:"Failed to load documents",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-documents"},variant:"error"})),I("load documents",s)}}mt(e=>{e==="currentProject"&&B()==="documents"&&Ck()});async function Wn(e,t=null,{fromMemory:n=!1}={}){var r;if(e||(e=(r=C())==null?void 0:r.id),!e)return;Oa=e,im(-1);const i=++Ii;t===null&&(t=Z()||null);const s=`${e}|${t??""}`,o=n?Pa("documents",s):void 0,a=document.getElementById("documents-list");o?(gn=o,en()):a&&(a.innerHTML=Array(4).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="width: 24px"><div class="skeleton" style="width: 24px; height: 24px; border-radius: 4px;"></div></div>
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div class="skeleton skeleton-meta" style="margin-top: 6px;"></div>
            </div>
        </div>
    `).join(""));try{const l=await h.getDocuments(e,t);if(i!==Ii)return;Ei("documents",s,l);const c=o&&qa(gn,l);gn=l;const d=document.getElementById("doc-view-list"),p=document.getElementById("doc-view-grid");d&&p&&(d.classList.toggle("active",xi==="list"),p.classList.toggle("active",xi==="grid")),c||en()}catch(l){if(i!==Ii)return;const c=document.getElementById("documents-list");c&&(c.innerHTML=Q({icon:W.documents,heading:"Failed to load documents",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-documents"},variant:"error"})),I("load documents",l)}}function bf(){var t,n;if(B()!=="documents"||!((t=document.getElementById("document-detail-view"))!=null&&t.classList.contains("hidden")))return;const e=Oa||((n=C())==null?void 0:n.id);e&&Wn(e).catch(i=>console.error("Failed to refresh documents list:",i))}function Bk(){return eo&&Fa(eo)?eo:null}function Dc(e){Fa(e)&&_e(e,!1,{refresh:!0})}function yf(e,t){Fa(e)&&(k(t?`Document "${t}" was deleted`:"This document was deleted, or you can no longer see it","warning"),O("documents"))}function Dk(e){return!e||e.length===0?"":e.slice(0,2).map(t=>`<span class="issue-label" style="background: ${ae(t.color)}20; color: ${ae(t.color)}">${u(t.name)}</span>`).join(" ")+(e.length>2?` <span class="text-muted">+${e.length-2}</span>`:"")}function Mk(e){const t=e.labels&&e.labels.length>0?`<div class="grid-item-labels">${Dk(e.labels)}</div>`:"";return`
    <div class="grid-item" data-doc-id="${m(e.id)}" data-action="view-document" data-document-id="${m(e.id)}">
      <div class="grid-item-header">
        <div class="grid-item-icon" style="background: var(--bg-tertiary)">
          ${u(e.icon)||"📄"}
        </div>
        <div class="grid-item-title">${u(e.title)}</div>
      </div>
      ${t}
      <div class="grid-item-description">${e.content?u(mf(e.content).substring(0,100))+"...":"No content"}</div>
      <div class="grid-item-footer">
        <span>${e.project_id?"":'<span class="badge badge-secondary" title="Team-wide document">Global</span> '}${e.sprint_id?'<span class="badge badge-info" title="Sprint document">Sprint</span> ':""}${e.author_name?`By ${u(e.author_name)} · `:""}Updated ${new Date(e.updated_at).toLocaleDateString()}</span>
      </div>
    </div>
  `}function Rk(e){const t=e.labels&&e.labels.length>0?e.labels.slice(0,2).map(r=>`<span class="issue-label" style="background: ${ae(r.color)}20; color: ${ae(r.color)}">${u(r.name)}</span>`).join(" ")+(e.labels.length>2?` <span class="text-muted">+${e.labels.length-2}</span>`:""):"",n=[];e.project_id||n.push('<span class="badge badge-secondary badge-small">Global</span>'),e.sprint_id&&n.push('<span class="badge badge-info badge-small">Sprint</span>');const i=e.content?mf(e.content).substring(0,80):"No content",s=Kn?`<div class="document-list-checkbox" data-action="toggle-doc-selection" data-doc-id="${m(e.id)}">
         <input type="checkbox" id="doc-check-${e.id}" ${ue.has(e.id)?"checked":""}>
       </div>`:"";return`
    <div class="list-item document-list-item${Kn&&ue.has(e.id)?" selected":""}" data-action="${Kn?"toggle-doc-selection":"view-document"}" data-document-id="${m(e.id)}" data-doc-id="${m(e.id)}">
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
  `}function jk(e="",t="list"){var c;const n=document.getElementById("documents-list");if(!n)return;ue.clear(),Si();const i=Js;if(i.length===0){const d=(c=document.getElementById("doc-search"))==null?void 0:c.value,p=Z(),f=d||p;n.innerHTML=Q({icon:f?W.search:W.documents,heading:f?"No documents match your filters":"No documents yet",description:f?"Try different search terms or filters":"Create your first document to get started",...!f&&{cta:{label:"Create document",action:"showCreateDocumentModal"}}});return}const s=t==="grid"?Mk:Rk,o=t==="grid"?"documents-grid":"documents-list-view";if(!e){n.innerHTML=`<div class="${o}">${i.map(s).join("")}</div>`;return}const a={},r=oe();i.forEach(d=>{let p,f;if(e==="project")if(p=d.project_id||"__global__",p==="__global__")f="Global (Team-wide)";else{const g=r.find(b=>b.id===d.project_id);f=g?g.name:"Unknown Project"}else e==="sprint"&&(p=d.sprint_id||"__no_sprint__",f=d.sprint_id?"Sprint":"No Sprint");a[p]||(a[p]={label:f,docs:[]}),a[p].docs.push(d)});let l="";for(const[d,p]of Object.entries(a)){const f=t==="grid"?"doc-group-content grid":"doc-group-content";l+=`
      <div class="doc-group">
        <div class="doc-group-header">
          <span class="doc-group-title">${u(p.label)}</span>
          <span class="doc-group-count">${p.docs.length}</span>
        </div>
        <div class="${f}">
          ${p.docs.map(s).join("")}
        </div>
      </div>
    `}n.innerHTML=l}function Pk(e){ue.has(e)?ue.delete(e):ue.add(e);const t=document.getElementById(`doc-check-${e}`);t&&(t.checked=ue.has(e));const n=document.querySelector(`.grid-item[data-doc-id="${e}"]`);n&&n.classList.toggle("selected",ue.has(e)),Si()}function qk(){Js.forEach(e=>ue.add(e.id)),Js.forEach(e=>{const t=document.getElementById(`doc-check-${e.id}`);t&&(t.checked=!0);const n=document.querySelector(`.grid-item[data-doc-id="${e.id}"]`);n&&n.classList.add("selected")}),Si()}function wf(){ue.forEach(e=>{const t=document.getElementById(`doc-check-${e}`);t&&(t.checked=!1);const n=document.querySelector(`.grid-item[data-doc-id="${e}"]`);n&&n.classList.remove("selected")}),ue.clear(),Si()}function Si(){const e=document.getElementById("doc-bulk-actions");e&&(Kn?(e.classList.remove("hidden"),ue.size>0?e.innerHTML=`
        <span class="bulk-count">${ue.size} selected</span>
        <button class="btn btn-secondary btn-small" data-action="show-bulk-move-modal">Move to Project</button>
        <button class="btn btn-danger btn-small" data-action="bulk-delete-documents">Delete</button>
        <button class="btn btn-secondary btn-small" data-action="select-all-docs">Select All</button>
        <button class="btn btn-secondary btn-small" data-action="clear-doc-selection">Clear</button>
        <button class="btn btn-secondary btn-small" data-action="exit-selection-mode">Done</button>
      `:e.innerHTML=`
        <span class="bulk-count">Select documents</span>
        <button class="btn btn-secondary btn-small" data-action="select-all-docs">Select All</button>
        <button class="btn btn-secondary btn-small" data-action="exit-selection-mode">Done</button>
      `):(e.classList.add("hidden"),e.innerHTML=""))}async function Nk(){if(ue.size===0){k("No documents selected","error");return}const t=oe().map(n=>`<option value="${n.id}">${u(n.name)}</option>`).join("");document.getElementById("modal-title").textContent=`Move ${ue.size} Document${ue.size>1?"s":""}`,document.getElementById("modal-content").innerHTML=`
    <form data-action="handle-bulk-move">
      <div class="form-group">
        <label for="bulk-move-project">Move to Project</label>
        <select id="bulk-move-project" required>
          <option value="">Global (Team-wide)</option>
          ${t}
        </select>
      </div>
      <p class="text-muted">This will move ${ue.size} selected document${ue.size>1?"s":""} to the chosen project.</p>
      <button type="submit" class="btn btn-primary">Move Documents</button>
    </form>
  `,z()}async function Ok(e){var a,r;e.preventDefault();const t=document.getElementById("bulk-move-project").value||null,n=Array.from(ue);let i=0;const s=[];for(const l of n)try{await h.updateDocument(l,{project_id:t}),i++}catch(c){console.error(`Failed to move document ${l}:`,c),s.push(((a=gn.find(d=>d.id===l))==null?void 0:a.title)||l)}F(),wf(),s.length===0?k(`Moved ${i} document${i>1?"s":""}!`,"success"):k(`Moved ${i}, failed to move: ${s.join(", ")}`,"warning");const o=(r=C())==null?void 0:r.id;return await Wn(o),!1}async function Hk(){var o,a;if(ue.size===0){k("No documents selected","error");return}const e=ue.size;if(!confirm(`Are you sure you want to delete ${e} document${e>1?"s":""}? This cannot be undone.`))return;const t=Array.from(ue);let n=0;const i=[];for(const r of t)try{await h.deleteDocument(r),n++}catch(l){console.error(`Failed to delete document ${r}:`,l),i.push(((o=gn.find(c=>c.id===r))==null?void 0:o.title)||r)}Bc(),i.length===0?k(`Deleted ${n} document${n>1?"s":""}!`,"success"):k(`Deleted ${n}, failed to delete: ${i.join(", ")}`,"warning");const s=(a=C())==null?void 0:a.id;await Wn(s)}async function Fk(e){const t=/Mac|iPhone|iPad/.test(navigator.userAgent)?"⌘":"Ctrl";try{const n=await h.getDocumentComments(e.id);return`
      <div class="comments-section" id="doc-comments-section">
        <h3>Comments</h3>
        <div class="comments-list">${n.length===0?'<div class="comments-empty">No comments yet</div>':n.map(s=>{var o,a;return`
          <div class="comment" data-comment-id="${m(s.id)}">
            <div class="comment-avatar">${((a=(o=s.author_name)==null?void 0:o.charAt(0))==null?void 0:a.toUpperCase())||"U"}</div>
            <div class="comment-body">
              <div class="comment-header">
                <span class="comment-author">${u(s.author_name||"Unknown")}</span>
                ${ga(s.author)}
                <span class="comment-date">${Re(s.created_at)}</span>
              </div>
              <div class="comment-content markdown-body">${Qs(s.content)}</div>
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
    `}}function Uk(e,t,n=null){const i=document.getElementById("new-doc-comment");if(!i)return;const s=Rp(e);s&&(i.value=s),i.addEventListener("input",()=>{ma(e,i.value)},{signal:t}),i.addEventListener("keydown",o=>{var a;o.key==="Enter"&&(o.metaKey||o.ctrlKey)&&(o.preventDefault(),(a=i.closest("form"))==null||a.requestSubmit())},{signal:t}),xc("new-doc-comment","doc-mention-suggestions",{projectId:n})}async function _e(e,t=!0,{refresh:n=!1}={}){const i=n?Ac:++Ac,s=++ff,o=()=>i!==Ac||n&&(s!==ff||!Fa(e));try{t&&Zt();const a=await h.getDocument(e);if(o())return;eo=a.id,t&&history.pushState({documentId:e},"",`/document/${e}`);const r=document.getElementById("document-detail-view");n||(document.querySelectorAll(".view").forEach(A=>A.classList.add("hidden")),r.classList.remove("hidden"));const l=await Fk(a);let c=null,d=null,p=!1;if(a.project_id){const U=oe().find(x=>x.id===a.project_id);if(c=U?U.name:null,a.sprint_id)try{const x=await h.getSprint(a.sprint_id);d=x?x.name:null}catch(x){console.error("Failed to load sprint name:",x),p=!0}}let f=a.content||"";const g=X.lexer(f);a.title&&g.length>0&&g[0].type==="heading"&&g[0].depth===1&&g[0].text.trim()===a.title.trim()&&(f=f.slice(g[0].raw.length).trimStart());const b=Ak(),y=b.findIndex(A=>A.id===a.id),E=y>0?b[y-1]:null,$=y>=0&&y<b.length-1?b[y+1]:null,w=y>=0,_=B()||"documents",L=a.labels&&a.labels.length>0?a.labels.map(A=>`
          <span class="issue-label" style="background: ${ae(A.color)}20; color: ${ae(A.color)}">
            ${u(A.name)}
            <button class="btn-remove-label" data-action="remove-label-from-doc" data-document-id="${m(a.id)}" data-label-id="${m(A.id)}" title="Remove label">&times;</button>
          </span>
        `).join(""):'<span class="text-muted">No Labels</span>';let q='<span class="text-muted">None</span>';try{const A=await h.getDocumentIssues(a.id);A.length>0&&(q=A.map(U=>`
          <div class="linked-item">
            <span class="linked-item-id">${u(U.identifier)}</span>
            <span class="linked-item-title">${u(U.title)}</span>
            <button class="btn btn-danger btn-tiny" data-action="unlink-document-issue" data-document-id="${m(a.id)}" data-issue-id="${m(U.id)}" title="Unlink">&times;</button>
          </div>
        `).join(""))}catch(A){console.error("Failed to load linked issues:",A),q=`<span class="sidebar-load-error">Couldn't load linked issues</span>`}if(o())return;r.querySelector("#document-detail-content").innerHTML=`
      <div class="detail-layout">
        <div class="detail-main">
          <div class="issue-detail-nav">
            <button class="back-link" data-action="navigate-to" data-view="${m(_)}">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
              Back
            </button>
            ${w?`
            <div class="issue-nav-arrows">
              <button class="issue-nav-btn" ${E?`data-action="view-document" data-document-id="${m(E.id)}"`:"disabled"} title="Previous document">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg>
              </button>
              <span class="issue-nav-counter">${y+1} / ${b.length}</span>
              <button class="issue-nav-btn" ${$?`data-action="view-document" data-document-id="${m($.id)}"`:"disabled"} title="Next document">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
              </button>
            </div>
            `:""}
            <span class="issue-detail-breadcrumb">${c?u(c)+" ›":""} ${u(a.title)}</span>
          </div>

          <h1 class="issue-detail-title">${a.icon?u(a.icon)+" ":""}${u(a.title)}</h1>

          <div class="document-content markdown-body">${f?zn(f):'<p class="text-muted">No content</p>'}</div>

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
              <span class="property-value-static">${u(a.author_name||"Unknown")} ${ga(a.author)}</span>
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
    `,Ha&&Ha.abort(),Ha=new AbortController;const{signal:H}=Ha,j=r.querySelector(".sidebar-overflow-trigger"),J=r.querySelector(".overflow-menu-dropdown");if(j&&J){const A=()=>{J.classList.add("hidden"),j.setAttribute("aria-expanded","false")},U=()=>{const x=J.classList.toggle("hidden");j.setAttribute("aria-expanded",String(!x))};j.addEventListener("click",U,{signal:H}),document.addEventListener("click",x=>{!j.contains(x.target)&&!J.contains(x.target)&&A()},{signal:H}),J.addEventListener("keydown",x=>{x.key==="Escape"&&(A(),j.focus())},{signal:H})}Uk(a.id,H,a.project_id||null),pf({containerId:"document-detail-content",textareaId:"new-doc-comment",signal:H}),Tc=E?E.id:null,Lc=$?$.id:null;const Y=A=>{if((A.metaKey||A.ctrlKey)&&A.shiftKey&&(A.key===">"||A.key==="."||A.code==="Period")&&Na("new-doc-comment")){A.preventDefault();return}A.metaKey||A.ctrlKey||A.altKey||document.getElementById("document-detail-view").classList.contains("hidden")||A.target.tagName==="INPUT"||A.target.tagName==="TEXTAREA"||A.target.tagName==="SELECT"||A.target.isContentEditable||document.querySelector(".modal-overlay:not(.hidden)")||(A.key==="ArrowLeft"&&Tc?(A.preventDefault(),_e(Tc)):A.key==="ArrowRight"&&Lc&&(A.preventDefault(),_e(Lc)))};document.addEventListener("keydown",Y,{signal:H})}catch(a){o()||(n?(a==null?void 0:a.status)===404?yf(e):console.error("Failed to refresh document detail:",a):I("load document",a))}}async function Ua(e,t,n=null,i=!1){const s=document.getElementById(e);if(s){if(!t){s.innerHTML='<option value="">Select project first</option>',s.disabled=!0;return}try{const o=await h.getSprints(t);let a=n;if(i&&!n){const l=o.find(c=>c.status==="active");l&&(a=l.id)}const r=o.map(l=>`<option value="${l.id}" ${l.id===a?"selected":""}>${u(l.name)}</option>`).join("");s.innerHTML=`<option value="">None</option>${r}`,s.disabled=!1}catch{s.innerHTML='<option value="">Error loading sprints</option>',s.disabled=!0}}}function Mc(e,t=""){return`
    <div class="form-group">
      <label for="${e}">Content</label>
      <div class="editor-tabs">
        <button type="button" class="editor-tab active" id="${e}-tab-write" data-action="set-doc-editor-mode" data-target="${e}" data-mode="write">Write</button>
        <button type="button" class="editor-tab" id="${e}-tab-preview" data-action="set-doc-editor-mode" data-target="${e}" data-mode="preview">Preview</button>
      </div>
      <textarea id="${e}" style="min-height: 200px">${u(t)}</textarea>
      <div id="${e}-preview" class="markdown-body editor-preview" style="display: none;"></div>
    </div>
  `}function Gk(e,t){const n=document.getElementById(`${e}-tab-write`),i=document.getElementById(`${e}-tab-preview`),s=document.getElementById(e),o=document.getElementById(`${e}-preview`);if(!n||!i||!s||!o)return;const a=t==="preview";if(n.classList.toggle("active",!a),i.classList.toggle("active",a),s.style.display=a?"none":"block",o.style.display=a?"block":"none",a){const r=s.value.trim();o.innerHTML=r?zn(r):'<span class="text-muted">Nothing to preview.</span>'}}function Rc(e,t={title:"doc-title",content:"doc-content",icon:"doc-icon"},n=null){Kl("the title, content and icon");const i=document.getElementById(t.title),s=document.getElementById(t.content),o=document.getElementById(t.icon),a=Np(e);if(a){const l=Xy(e),c=n!==null&&l!==null&&l.title===n.title&&l.content===n.content&&l.icon===n.icon,d=document.getElementById(`${t.content}-draft-warning`);n===null?(a.title&&i&&(i.value=a.title),a.content&&s&&(s.value=a.content),a.icon&&o&&(o.value=a.icon)):c?(i&&(i.value=a.title||""),s&&(s.value=a.content||""),o&&(o.value=a.icon||""),d&&(d.textContent="Restored your unsaved draft.",d.classList.remove("hidden"))):d&&(d.textContent="You have an unsaved draft from an older version of this document — it was not loaded here, to avoid overwriting newer changes.",d.classList.remove("hidden"))}const r=()=>{const l={title:(i==null?void 0:i.value)||"",content:(s==null?void 0:s.value)||"",icon:(o==null?void 0:o.value)||""};if(n!==null&&l.title===n.title&&l.content===n.content&&l.icon===n.icon){fa(e,null);return}fa(e,l,n)};[i,s,o].forEach(l=>l==null?void 0:l.addEventListener("input",r))}async function $f(){to=null;const e=oe(),t=ym()||"",n=e.map(i=>`<option value="${i.id}" ${i.id===t?"selected":""}>${u(i.name)}</option>`).join("");document.getElementById("modal-title").textContent="Create Document",document.getElementById("modal-content").innerHTML=`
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
      ${Mc("doc-content")}
      <div class="form-group">
        <label for="doc-icon">Icon (emoji)</label>
        <input type="text" id="doc-icon" placeholder="📄" maxlength="2">
      </div>
      <button type="submit" class="btn btn-primary">Create Document</button>
    </form>
  `,z(),Rc("new"),t&&await Ua("doc-sprint",t,null,!0)}let to=null;async function zk(e,t,n){to=n||null;const s=oe().map(o=>`<option value="${m(o.id)}" ${o.id===t?"selected":""}>${u(o.name)}</option>`).join("");document.getElementById("modal-title").textContent="Create Sprint Document",document.getElementById("modal-content").innerHTML=`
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
      ${Mc("doc-content")}
      <div class="form-group">
        <label for="doc-icon">Icon (emoji)</label>
        <input type="text" id="doc-icon" placeholder="📄" maxlength="2">
      </div>
      <button type="submit" class="btn btn-primary">Create Document</button>
    </form>
  `,z(),Rc("new"),t&&await Ua("doc-sprint",t,e)}async function Vk(e){var o;e.preventDefault();const t=(o=C())==null?void 0:o.id;if(!t)return k("No team selected","error"),!1;const n=document.getElementById("doc-project").value||null,i=document.getElementById("doc-sprint").value||null,s={title:document.getElementById("doc-title").value,content:document.getElementById("doc-content").value,icon:document.getElementById("doc-icon").value||null,project_id:n,sprint_id:i};try{if(await h.createDocument(t,s),fa("new",null),await Wn(t),F(),k("Document created!","success"),to){const a=to;to=null,a()}}catch(a){I("create document",a)}return!1}let Ga=null,jc=null,Pc=null,qc=!1;async function kf(e){try{const t=await h.getDocument(e);Ga=e,jc={title:t.title||"",content:t.content||""},Pc=null;const i=oe().map(s=>`<option value="${s.id}" ${s.id===t.project_id?"selected":""}>${u(s.name)}</option>`).join("");document.getElementById("modal-title").textContent="Edit Document",document.getElementById("modal-content").innerHTML=`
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
        ${Mc("edit-doc-content",t.content||"")}
        <div class="form-group">
          <label for="edit-doc-icon">Icon (emoji)</label>
          <input type="text" id="edit-doc-icon" value="${m(t.icon||"")}" maxlength="2">
        </div>
        <button type="submit" class="btn btn-primary">Update Document</button>
      </form>
    `,z(),Rc(e,{title:"edit-doc-title",content:"edit-doc-content",icon:"edit-doc-icon"},{title:t.title||"",content:t.content||"",icon:t.icon||""}),t.project_id&&await Ua("edit-doc-sprint",t.project_id,t.sprint_id)}catch(t){I("load document",t)}}async function Kk(e,t){var a,r;e.preventDefault();const n=document.getElementById("edit-doc-project").value||null,i=document.getElementById("edit-doc-sprint").value||null,s={title:document.getElementById("edit-doc-title").value,content:document.getElementById("edit-doc-content").value,icon:document.getElementById("edit-doc-icon").value||null,project_id:n,sprint_id:i};if(qc)return!1;qc=!0;const o=(r=(a=e==null?void 0:e.target)==null?void 0:a.querySelector)==null?void 0:r.call(a,'button[type="submit"]');o&&(o.disabled=!0);try{return await Wk(t,s)}finally{qc=!1,o&&(o.disabled=!1)}}async function Wk(e,t){var o;const n=document.getElementById("edit-doc-content-draft-warning"),i=Ga===e?jc:null,s=Pc;if(n&&i){let a=null;try{a=await h.getDocument(e)}catch{}const r=a&&{title:a.title||"",content:a.content||""},l=(d,p)=>d.title!==p.title||d.content!==p.content,c={title:t.title||"",content:t.content||""};if(Ga!==e)return!1;if(r&&l(r,i)&&l(r,c)&&(!s||l(r,s))){const d=s!==null;return Pc=r,n.textContent=d?'This document was changed AGAIN by someone else since the last warning, so nothing was saved. Review your title and text, then save again to overwrite their newer version. It will stay recoverable via "View history".':'This document was changed by someone else while you were editing, so nothing was saved. Review your title and text, then save again to overwrite their version. It will stay recoverable via "View history".',(o=n.scrollIntoView)==null||o.call(n,{block:"nearest"}),n.classList.remove("hidden"),!1}}try{await h.updateDocument(e,t),Ga=null,jc=null;const a=Np(e);a&&a.title===t.title&&a.content===t.content&&(a.icon||"")===(t.icon||"")&&fa(e,null),F(),await _e(e),k("Document updated!","success")}catch(a){I("update document",a)}return!1}async function Yk(e){var t;if(confirm("Are you sure you want to delete this document?"))try{await h.deleteDocument(e);const n=(t=C())==null?void 0:t.id;await Wn(n),O("documents"),k("Document deleted!","success")}catch(n){I("delete document",n)}}function Qk(e,t){Ua(e,t)}async function Zk(e){document.getElementById("modal-title").textContent="Link Issue",document.getElementById("modal-content").innerHTML=`
    <form>
      <div class="form-group">
        <label for="link-issue-search">Search Issues</label>
        <input type="text" id="link-issue-search" placeholder="Search by title or ID..." data-action="search-issues-to-link" data-document-id="${m(e)}">
      </div>
      <div id="link-issue-results" class="link-results">
        <p class="empty-state-small">Enter a search term to find issues</p>
      </div>
    </form>
  `,z()}async function Xk(e,t){var i;const n=document.getElementById("link-issue-results");if(!e||e.length<2){n.innerHTML='<p class="empty-state-small">Enter a search term to find issues</p>';return}try{const s=(i=C())==null?void 0:i.id,o=await h.searchIssues(s,e);if(o.length===0){n.innerHTML='<p class="empty-state-small">No issues found</p>';return}n.innerHTML=o.map(a=>`
      <div class="link-result-item" data-action="link-to-issue" data-document-id="${m(t)}" data-issue-id="${m(a.id)}">
        <span class="link-result-id">${u(a.identifier)}</span>
        <span class="link-result-title">${u(a.title)}</span>
      </div>
    `).join("")}catch{n.innerHTML='<p class="empty-state-small error">Error searching issues</p>'}}async function Jk(e,t){try{await h.linkDocumentToIssue(e,t),F(),k("Issue linked!","success"),await _e(e,!1)}catch(n){I("link issue",n)}}async function e_(e,t){if(confirm("Unlink this issue from the document?"))try{await h.unlinkDocumentFromIssue(e,t),k("Issue unlinked!","success"),await _e(e,!1)}catch(n){I("unlink issue",n)}}let Nc=!1;async function t_(e,t){if(e.preventDefault(),Nc)return!1;const n=document.getElementById("new-doc-comment"),i=n.value.trim();if(!i)return k("Please enter a comment","error"),!1;Nc=!0;try{const s=await h.createDocumentComment(t,i);n.value="",k("Comment added!","success"),Bs(s),await _e(t,!1)}catch(s){I("add comment",s)}finally{Nc=!1}return!1}async function n_(e){var n;const t=(n=C())==null?void 0:n.id;if(!t){k("No team selected","error");return}try{const i=await h.getLabels(t);if(i.length===0){document.getElementById("modal-title").textContent="Add Label",document.getElementById("modal-content").innerHTML=`
        <p class="empty-state-small">No labels available. Create labels in Settings.</p>
      `,z();return}const s=i.map(o=>`
      <div class="label-select-item" data-action="add-label-to-doc" data-document-id="${m(e)}" data-label-id="${m(o.id)}" style="cursor: pointer; padding: 0.5rem; border-radius: 4px; margin-bottom: 0.5rem; display: flex; align-items: center; gap: 0.5rem;">
        <span class="badge" style="background-color: ${ae(o.color)}; color: white;">${u(o.name)}</span>
        ${o.description?`<span class="text-muted">${u(o.description)}</span>`:""}
      </div>
    `).join("");document.getElementById("modal-title").textContent="Add Label",document.getElementById("modal-content").innerHTML=`
      <div class="label-select-list">${s}</div>
    `,z()}catch(i){I("load labels",i)}}async function i_(e,t){try{await h.addLabelToDocument(e,t),F(),k("Label added!","success"),await _e(e,!1)}catch(n){I("add label",n)}}async function s_(e,t){try{await h.removeLabelFromDocument(e,t),k("Label removed!","success"),await _e(e,!1)}catch(n){I("remove label",n)}}se({"view-document":(e,t)=>{e.preventDefault(),_e(t.documentId)},"set-doc-editor-mode":(e,t)=>{Gk(t.target,t.mode)},"retry-load-documents":()=>{Wn(Oa)},"retry-document-comments":(e,t)=>{_e(t.documentId,!1)},"toggle-doc-selection":(e,t)=>{Pk(t.docId)},"clear-doc-search":()=>{vf()},"clear-all-doc-filters":()=>{Tk()},"show-bulk-move-modal":()=>{Nk()},"bulk-delete-documents":()=>{Hk()},"select-all-docs":()=>{qk()},"clear-doc-selection":()=>{wf()},"exit-selection-mode":()=>{Bc()},"enter-selection-mode":()=>{hf()},"handle-bulk-move":e=>{Ok(e)},"unlink-document-issue":(e,t)=>{e_(t.documentId,t.issueId)},"show-link-issue-modal":(e,t)=>{Zk(t.documentId)},"add-document-comment":(e,t)=>{t_(e,t.documentId)},"remove-label-from-doc":(e,t)=>{s_(t.documentId,t.labelId)},"show-add-label-to-doc-modal":(e,t)=>{n_(t.documentId)},"show-edit-document-modal":(e,t)=>{kf(t.documentId)},"delete-document":(e,t)=>{Yk(t.documentId)},"create-document":e=>{Vk(e)},"update-doc-sprint-dropdown":(e,t,n)=>{Qk(t.sprintSelect,n.value)},"update-document":(e,t)=>{Kk(e,t.documentId)},"search-issues-to-link":(e,t,n)=>{Xk(n.value,t.documentId)},"link-to-issue":(e,t)=>{Jk(t.documentId,t.issueId)},"add-label-to-doc":(e,t)=>{i_(t.documentId,t.labelId)}});let qt=[],za={},Va=new Set,tn=null,Oc=null,Ka=[],no=[],Hc=[];function Wa(){return za}function o_(){return Oc}function a_(){return tn}mt(e=>{e==="currentProject"&&B()==="sprints"&&hn()});let Fc=0;async function hn({fromMemory:e=!1}={}){om(-1);const t=Z();if(!t){const a=document.getElementById("sprints-list");a&&(a.innerHTML=`
                <div class="empty-state">
                    <h3>Select a project</h3>
                    <p>Sprints belong to one project. Pick one in the sidebar switcher, or press P.</p>
                </div>
            `);return}const n=++Fc;k_();const i=document.getElementById("sprints-list"),s=_c(),o=e?Pa("sprints",s):void 0;o?(qt=o,_f()):i&&(i.innerHTML=Array(3).fill(0).map(()=>`
            <div class="skeleton-list-item">
                <div style="flex: 1">
                    <div class="skeleton skeleton-title"></div>
                    <div class="skeleton skeleton-meta" style="margin-top: 6px;"></div>
                </div>
            </div>
        `).join(""));try{const[,a]=await Promise.all([h.getCurrentSprint(t),h.getSprints(t)]),r=a.some(c=>c.status==="active")?a:await h.getSprints(t);if(n!==Fc)return;const l=o&&qa(qt,r);qt=r,Ei("sprints",s,r),l||_f(),await io()}catch(a){return n!==Fc?void 0:(i&&(i.innerHTML=Q({icon:W.sprints,heading:"Failed to load sprints",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-sprints"},variant:"error"})),I("load sprints",a),!1)}return!0}function _f(){const e=document.getElementById("sprints-list");if(!e)return;const t=qt.find(o=>o.status==="active"),n=qt.find(o=>o.status==="planned"),i=qt.filter(o=>o.status==="completed");let s="";if(t){const o=t.budget?`${t.points_spent||0} / ${t.budget} points`:"No budget set",a=t.budget&&(t.points_spent||0)>t.budget;s+=`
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
        `,s+=r_(t)}if(n){const o=n.budget_explicit===!0?"set by hand":n.budget_explicit===!1?"follows project default":"",a=(n.budget?`${n.budget} point budget`:"No budget set")+(o?` <span class="text-muted">· ${o}</span>`:"");s+=`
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
        `),e.innerHTML=s||Q({icon:W.sprints,heading:"No sprints yet",description:"Sprints are created automatically when you close the current one, or you can create one from the project settings."})}function Ef(e){if(!e.activated_at)return"";const t=new Date(e.activated_at),n=e.closed_at?new Date(e.closed_at):new Date,i=Math.max(1,Math.round((n-t)/864e5));return e.closed_at?`activated ${Kc(e.activated_at)}, closed ${Kc(e.closed_at)} (${i} day${i===1?"":"s"})`:`activated ${Kc(e.activated_at)}, ${i} day${i===1?"":"s"} so far`}function r_(e){if(!(e.budget!==null&&e.budget!==void 0))return`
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
                    <span>${u(Ef(e))||"not yet activated"}</span>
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
    `}let Uc=0;async function Ti(e,t=!0){var n;try{t&&Zt();const i=++Uc,s=B(),o=await h.getSprint(e);if(i!==Uc)return;if(!o){k("Sprint not found","error"),O("sprints");return}Oc=o;const a=(n=C())==null?void 0:n.id,[r,l,c]=await Promise.all([h.getIssues({sprint_id:e,limit:500}),h.getSprintTransactions(e).catch(d=>(console.error("Failed to load sprint transactions:",d),[])),a?h.getDocuments(a,o.project_id,null,e).catch(d=>(console.error("Failed to load sprint documents:",d),[])):[]]);if(i!==Uc)return;Ka=r,Hc=l,no=c,B()===s&&Mt(Ka),t&&history.pushState({sprintId:e,view:"sprint"},"",`/sprint/${e}`),c_()}catch(i){console.error("Failed to load sprint:",i),k("Failed to load sprint","error"),O("sprints")}}async function l_(e){if(!e||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(e)){k("Invalid sprint ID","error"),O("sprints",!1);return}try{await Ti(e,!1)}catch{O("sprints",!1)}}function c_(){const e=Oc,t=Ka;document.querySelectorAll(".view").forEach(g=>g.classList.add("hidden"));let n=document.getElementById("sprint-detail-view");n||(n=document.createElement("div"),n.id="sprint-detail-view",n.className="view",document.querySelector(".main-content").appendChild(n)),n.classList.remove("hidden");const i=B()||"sprints",s=t.filter(g=>Ns.includes(g.status)),o=t.filter(g=>g.status==="done"),a=t.filter(g=>g.status==="canceled"),r=g=>g.reduce((b,y)=>b+(y.estimate||0),0),l=r(t.filter(g=>g.status!=="canceled")),c=r(o),d=a.length>0?`<div class="stat-note">${a.length} canceled not counted</div>`:"";let p="";e.status==="active"?p='<span class="badge badge-status-active">Active</span>':e.status==="planned"?p='<span class="badge badge-status-planned">Planned</span>':e.status==="completed"&&(p='<span class="badge badge-status-completed">Completed</span>');const f=e.budget?`${e.points_spent||0} / ${e.budget} points`:`${e.points_spent||0} points spent`;n.innerHTML=`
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
                    ${u(Ef(e))}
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
                ${s.length===0?Q({icon:W.issues,heading:"No open issues",description:"All issues in this sprint are completed"}):`
                    <div class="sprint-issues-list">
                        ${s.map(g=>Gc(g)).join("")}
                    </div>
                `}
            </div>

            <details class="sprint-detail-section" ${o.length>0?"open":""}>
                <summary><h3>Completed Issues (${o.length})</h3></summary>
                ${o.length===0?Q({icon:W.issues,heading:"No completed issues",description:"Issues will appear here once marked done"}):`
                    <div class="sprint-issues-list">
                        ${o.map(g=>Gc(g)).join("")}
                    </div>
                `}
            </details>

            ${a.length>0?`
                <details class="sprint-detail-section">
                    <summary><h3>Canceled Issues (${a.length})</h3></summary>
                    <div class="sprint-issues-list">
                        ${a.map(g=>Gc(g)).join("")}
                    </div>
                </details>
            `:""}

            <div class="sprint-detail-section sprint-budget-section" id="sprint-budget-ledger">
                <h3>Budget Ledger</h3>
                ${u_()}
            </div>

            <div class="sprint-detail-section">
                <div class="sprint-section-header">
                    <h3>Documents (${no.length})</h3>
                    <button class="btn btn-secondary btn-small" data-action="create-sprint-document"
                        data-sprint-id="${m(e.id)}"
                        data-project-id="${m(e.project_id)}">
                        + New Document
                    </button>
                </div>
                ${no.length>0?`
                    <div class="sprint-issues-list">
                        ${no.map(g=>d_(g)).join("")}
                    </div>
                `:Q({icon:W.documents,heading:"No documents yet",description:"Create a sprint document to get started"})}
            </div>
        </div>
    `}function Gc(e){const n=["urgent","high","medium","low"].includes(e.priority)?e.priority:"",i=[...lm,"canceled"].includes(e.status)?e.status:"backlog",s=n?`badge-priority-${n}`:"",o=`status-dot-${i}`;return`
        <div class="sprint-issue-row" data-action="navigate-sprint-issue" data-issue-id="${m(e.id)}" data-issue-url="/issue/${encodeURIComponent(e.identifier)}">
            <span class="status-dot ${o}"></span>
            <span class="sprint-issue-identifier">${u(e.identifier)}</span>
            <span class="sprint-issue-title">${u(e.title)}</span>
            <span class="sprint-issue-meta">
                ${n?`<span class="badge ${s}">${x_(n)}</span>`:""}
                ${e.estimate!=null?`<span class="badge badge-estimate">${e.estimate}pt</span>`:""}
            </span>
        </div>
    `}function d_(e){const t=u(e.icon)||"📄";return`
        <div class="sprint-issue-row" data-action="navigate-sprint-document" data-document-id="${m(e.id)}" data-document-url="/document/${m(encodeURIComponent(e.id))}">
            <span class="sprint-issue-identifier">${t}</span>
            <span class="sprint-issue-title">${u(e.title||"Untitled")}</span>
            <span class="sprint-issue-meta">
                <span class="text-muted">${Re(e.created_at)}</span>
            </span>
        </div>
    `}function u_(){const e=Hc;if(!e||e.length===0)return`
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
                            <span class="ledger-item-date">${p_(n.created_at)}</span>
                        </div>
                    </div>
                `).join("")}
            </div>
        </div>
    `}function p_(e){return e?new Date(e).toLocaleDateString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}):""}function m_(e,t,n,i){const s=i?Qw(i):"";document.getElementById("modal-title").textContent=`Edit Sprint: ${t}`,document.getElementById("modal-content").innerHTML=`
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
    `,z()}async function f_(e,t,n){var p,f,g,b;e.preventDefault();const i=(f=(p=document.getElementById("sprint-name"))==null?void 0:p.value)==null?void 0:f.trim(),s=document.getElementById("sprint-budget").value,o=s?parseInt(s):null,a=((g=document.querySelector('input[name="budget-scope"]:checked'))==null?void 0:g.value)||"this",r=(b=document.querySelector('form[data-action="handle-update-budget"]'))==null?void 0:b.dataset.currentBudget,l=r?parseInt(r):null,c=o!==l,d=qt.find(y=>y.id===t);try{const y={};i&&(y.name=i);const E=a==="default"&&(d==null?void 0:d.status)==="planned"&&(d==null?void 0:d.budget_explicit)===!1;if(c&&!E&&(y.budget=o),Object.keys(y).length&&await h.updateSprint(t,y),a==="planned"){const w=qt.filter(_=>_.status==="planned"&&_.id!==t);for(const _ of w)await h.updateSprint(_.id,{budget:o})}a==="default"&&n&&await h.updateProject(n,{default_sprint_budget:o}),await hn(),F(),k(`Budget updated${a==="planned"?" (and planned sprints)":a==="default"?" (and set as project default)":""}!`,"success")}catch(y){I("update budget",y)}return!1}const xf="The project has no default sprint budget, so this sprint (and later sprints that follow the default) will have no budget and arrears will not apply. Set a default in the project settings.";async function g_(e,t=null){const n=qt.find(c=>c.id===e),i=n?oe().find(c=>c.id===n.project_id):null;if(i&&i.default_sprint_budget===null&&!confirm(`${xf}

Follow the project default anyway?`))return;const s=c=>c==null?"unlimited":`${c} points`;t&&(t.disabled=!0);let o;try{o=await h.updateSprint(e,{budget_follows_default:!0})}catch(c){I("reset budget to project default",c),t&&(t.disabled=!1);try{await hn()}catch{}return}const a=(o==null?void 0:o.name)||(n==null?void 0:n.name)||"Sprint",r=n&&"budget"in n?` (was ${s(n.budget)})`:"";let l;try{l=await hn()!==!1}catch{l=!1}k(`'${a}' follows the project default budget again: ${s(o==null?void 0:o.budget)}${r}.`+(l?"":" Refresh to see it."),"success"),((o==null?void 0:o.budget)===null||(o==null?void 0:o.budget)===void 0)&&k(xf,"warning")}async function h_(e){const t=qt.find(l=>l.id===e);if(!t)return;document.getElementById("modal-title").textContent="Close Sprint",document.getElementById("modal-content").innerHTML=`
        <div style="text-align: center; padding: 12px 0;">
            <p style="color: var(--text-secondary); margin-bottom: 16px;">Loading sprint details...</p>
        </div>
    `,z();const n=Ns;let i=0,s=!1,o=!1;try{const[l,c]=await Promise.all([h.getIssues({sprint_id:e,limit:500}),h.getRituals(t.project_id)]);i=l.filter(d=>n.includes(d.status)).length,s=c.some(d=>d.is_active&&d.trigger==="every_sprint")}catch(l){console.error("Failed to load sprint details:",l),o=!0}const a=t.points_spent||0,r=t.budget!==null&&t.budget!==void 0?`<strong>${a}</strong> / <strong>${t.budget}</strong> points spent`:`<strong>${a}</strong> points spent (no budget)`;document.getElementById("modal-content").innerHTML=`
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
    `}async function v_(e){try{const t=await h.closeSprint(e);await hn(),Tf(),t.limbo?y_(t):k("Sprint completed!","success")}catch(t){I("complete sprint",t)}}async function io(){const e=Z();if(e)try{tn=await h.getLimboStatus(e),b_()}catch(t){console.error("Failed to load limbo status:",t)}}function b_(){const e=document.getElementById("limbo-banner");if(e&&e.remove(),!tn||!tn.in_limbo)return;const t=document.createElement("div");t.id="limbo-banner",t.className="limbo-banner",t.innerHTML=`
        <div class="limbo-banner-content">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
            <span><strong>Sprint in Limbo</strong> - ${tn.pending_rituals.length} ritual(s) pending</span>
            <button class="btn btn-small" data-action="show-limbo-details-modal">View Details</button>
        </div>
    `;const n=document.querySelector(".main-content");n&&n.insertBefore(t,n.firstChild)}function y_(e){const t=Z();document.getElementById("modal-title").textContent="Sprint In Limbo",document.getElementById("modal-content").innerHTML=`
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
    `,z(),w_(t)}async function w_(e){try{const t=await h.getLimboStatus(e),n=document.getElementById("limbo-rituals-list");if(!n)return;if(t.pending_rituals.length===0){n.innerHTML="<p>No pending rituals.</p>";return}n.innerHTML=t.pending_rituals.map(i=>`
            <div class="limbo-ritual-item">
                <div class="ritual-status">
                    ${i.attestation?i.attestation.approved_at?'<span class="ritual-done">✓</span>':'<span class="ritual-pending">⏳</span>':'<span class="ritual-todo">○</span>'}
                </div>
                <div class="ritual-info">
                    <div class="ritual-name">${u(i.name)} <span class="ritual-mode">(${u(i.approval_mode)})</span></div>
                    <div class="ritual-prompt markdown-body">${ft(i.prompt)}</div>
                    ${Vc(i.attestation)}
                </div>
            </div>
        `).join("")}catch(t){console.error("Failed to load limbo rituals:",t)}}function zc(){var t,n;if(!tn)return;const e=Z();document.getElementById("modal-title").textContent="Limbo Status",(t=document.querySelector(".modal"))==null||t.classList.add("modal-wide"),document.getElementById("modal-content").innerHTML=`
        <div class="limbo-details">
            <p>Complete all pending rituals to exit limbo and activate the next sprint.</p>
            <div class="limbo-rituals-detail">
                ${tn.pending_rituals.map(i=>`
                    <div class="limbo-ritual-detail-item">
                        <div class="ritual-header">
                            <span class="ritual-status-icon">
                                ${i.attestation?i.attestation.approved_at?"✓":"⏳":"○"}
                            </span>
                            <strong>${u(i.name)}</strong>
                            <span class="badge badge-ritual-${m(i.approval_mode)}">${u(i.approval_mode)}</span>
                        </div>
                        <div class="ritual-prompt markdown-body">${ft(i.prompt)}</div>
                        ${Vc(i.attestation)}
                        ${$_(i,e)}
                    </div>
                `).join("")}
            </div>
            ${((n=tn.completed_rituals)==null?void 0:n.length)>0?`
                <h4>Completed</h4>
                <div class="completed-rituals">
                    ${tn.completed_rituals.map(i=>`
                        <div class="completed-ritual">
                            <div class="completed-ritual-header">✓ ${u(i.name)}</div>
                            ${Vc(i.attestation)}
                        </div>
                    `).join("")}
                </div>
            `:""}
        </div>
    `,z()}function Vc(e){return!e||!e.note?"":`
        <div class="ritual-attestation-note">
            <div class="attestation-note-header">
                <span class="attestation-by">${u(e.attested_by_name||"Unknown")}</span>
                ${e.attested_at?`<span class="attestation-time">${u(Re(e.attested_at))}</span>`:""}
            </div>
            <div class="attestation-note-content markdown-body">${ft(e.note)}</div>
        </div>
    `}function $_(e,t){return e.attestation&&e.attestation.approved_at?'<div class="ritual-actions"><span class="text-success">Completed</span></div>':e.attestation&&!e.attestation.approved_at?`
            <div class="ritual-actions">
                <span class="text-warning">Pending approval</span>
                <button class="btn btn-small btn-primary" data-action="approve-ritual" data-ritual-id="${m(e.id)}" data-project-id="${m(t)}">Approve</button>
            </div>
        `:e.approval_mode==="gate"?`
            <div class="ritual-actions">
                <button class="btn btn-small btn-primary" data-action="complete-gate-ritual" data-ritual-id="${m(e.id)}" data-project-id="${m(t)}" data-ritual-name="${m(e.name)}" data-ritual-artifact="${m(e.artifact||"")}">Complete</button>
            </div>
        `:'<div class="ritual-actions"><span class="text-muted">Awaiting agent attestation</span></div>'}async function If(e){for(const t of e)if(!Va.has(t))try{(await h.getSprints(t)).forEach(i=>{za[i.id]=i}),Va.add(t)}catch(n){console.error("Failed to load sprints for project",t,n)}}function k_(){za={},Va=new Set,Ka=[],Hc=[],no=[],Ya={}}function __(e,t){t.forEach(n=>{za[n.id]=n}),Va.add(e)}let Ya={};function E_(e){return Ya[e]}function Sf(e,t){Ya[e]=t??null}function Tf(){Ya={}}se({"retry-load-sprints":()=>hn(),"view-sprint":(e,t,n)=>{if(!(e.type==="keydown"&&(n==null?void 0:n.tagName)==="BUTTON")){if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.sprintUrl,"_blank");return}Ti(t.sprintId)}},"stop-propagation":()=>{},"show-edit-budget-modal":(e,t)=>{const n=t.budget?parseFloat(t.budget):null;m_(t.sprintId,t.sprintName,n,t.projectId)},"follow-default-budget":(e,t,n)=>{g_(t.sprintId,n)},"show-limbo-details-modal":()=>{zc()},"show-close-sprint-confirmation":(e,t)=>{h_(t.sprintId)},"handle-update-budget":(e,t)=>{f_(e,t.sprintId,t.projectId)},"close-modal":()=>{F()},"confirm-close-sprint":(e,t,n)=>{n.disabled=!0,F(),v_(t.sprintId)},"dismiss-limbo-modal":()=>{F(),io()},"approve-ritual":(e,t)=>{ik(t.ritualId,t.projectId)},"complete-gate-ritual":(e,t)=>{Jm(t.ritualId,t.projectId,t.ritualName,t.ritualArtifact||"")},"scroll-to-budget-ledger":()=>{var e;(e=document.getElementById("sprint-budget-ledger"))==null||e.scrollIntoView({behavior:"smooth",block:"start"})},"navigate-sprint-issue":(e,t)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.issueUrl,"_blank");return}de(t.issueId)},"create-sprint-document":async(e,t)=>{await zk(t.sprintId,t.projectId,()=>{Ti(t.sprintId,!1)})},"navigate-sprint-document":(e,t)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.documentUrl,"_blank");return}_e(t.documentId)}});function Kc(e){return e?new Date(e).toLocaleDateString("en-US",{month:"short",day:"numeric"}):""}function x_(e){return{urgent:"Urgent",high:"High",medium:"Medium",low:"Low"}[e]||e}let Nt=[],Wc=[],Qa=-1,Yc=null;const Lf=5,I_=new Set(["done","canceled"]),Af=new Set;function S_(){return Qa}function T_(e){Qa=e;const t=e>=0?document.querySelectorAll("#my-issues-list .issue-row")[e]:null;Yc=(t==null?void 0:t.dataset.issueId)??null}const Cf=[{status:"in_progress",label:"In progress"},{status:"in_review",label:"In review"},{status:"todo",label:"Todo"},{status:"backlog",label:"Backlog"},{status:"done",label:"Done"},{status:"canceled",label:"Canceled"}];function Bf(e){const t=new Set(Cf.map(s=>s.status)),n=Cf.map(s=>({...s,issues:e.filter(o=>o.status===s.status)})),i=e.filter(s=>!t.has(s.status));return i.length&&n.push({status:"other",label:"Other",issues:i}),n.filter(s=>s.issues.length)}mt(e=>{e==="currentProject"&&B()==="my-issues"&&(Li(),so(),Ai())});function We(){return Nt}function Yn(e){Nt=e}let Qc=0;async function Li(){var o;const e=C(),t=re();if(!e||!t)return;const n=++Qc,i=(o=document.getElementById("my-issues-status-filter"))==null?void 0:o.value,s=Z();A_();try{const a={assignee_id:t.id,status:i||void 0,limit:1e3};let r;if(s?r=await h.getIssues({...a,project_id:s}):r=await h.getTeamIssues(e.id,a),n!==Qc)return;Nt=Bf(r).flatMap(l=>l.issues),B()==="my-issues"&&Mt(Nt),Qn()}catch(a){if(n!==Qc)return;const r=document.getElementById("my-issues-list");r&&(r.innerHTML=Q({icon:W.dashboard,heading:"Failed to load issues",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-my-issues"},variant:"error"})),I("load issues",a)}}async function Ai({showLoading:e=!0}={}){const t=C();if(!t)return;const n=document.getElementById("dashboard-activity-list");e&&n&&(n.innerHTML=`
            <div class="activity-item">
                <div class="activity-icon">⏳</div>
                <div class="activity-content">
                    <span class="activity-text">Loading activity...</span>
                </div>
            </div>
        `);try{const i=Z();Wc=await h.getTeamActivities(t.id,0,10,{projectId:i}),L_()}catch{n&&(n.innerHTML=Q({icon:W.activity,heading:"Failed to load activity",description:"Check your connection and try again",variant:"error"}))}}function L_(){const e=document.getElementById("dashboard-activity-list");if(e){if(!Wc.length){e.innerHTML=Q({icon:W.activity,heading:"No recent activity",description:"Create or update issues to see activity here"});return}e.innerHTML=Wc.map(t=>{let n="";if(t.issue_identifier)n=` on <a href="#" class="activity-issue-link" data-action="navigate-to-issue-by-identifier" data-identifier="${m(t.issue_identifier)}"><strong>${u(t.issue_identifier)}</strong></a>`;else if(t.document_id&&t.document_title){const s=t.document_icon||"📄";n=` <a href="#" class="activity-doc-link" data-action="view-document" data-document-id="${m(t.document_id)}"><strong>${s} ${u(t.document_title)}</strong></a>`}else t.document_title&&(n=` <strong>${t.document_icon||"📄"} ${u(t.document_title)}</strong>`);const i=Bd(t);return`
        <div class="activity-item">
            <div class="activity-icon" aria-hidden="true">${eh(t.activity_type)}</div>
            <div class="activity-content">
                <span class="activity-text">${Md(t)}${n}</span>
                <span class="activity-actor">by ${u(i)}</span>
                <time class="activity-time" datetime="${m(t.created_at||"")}">${Re(t.created_at)}</time>
            </div>
        </div>
    `}).join("")}}function A_(){const e=document.getElementById("my-issues-list");e&&(e.innerHTML=Array(5).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge"></div>
                </div>
            </div>
        </div>
    `).join(""))}function Df(){Li()}function Qn(){var a,r;const e=document.getElementById("my-issues-list");if(!e)return;e.classList.add("issue-list-linear");const t=Bf(Nt);Nt=t.flatMap(l=>l.issues),B()==="my-issues"&&Mt(Nt),Qa=-1;const n=document.getElementById("my-issues-count");if(n&&(n.textContent=Nt.length?String(Nt.length):""),Nt.length===0){e.innerHTML=Q({icon:W.dashboard,heading:"No issues assigned to you",description:"Issues assigned to you will appear here"});return}const i=document.activeElement,s=e.contains(i)?(a=i.closest(".issue-row"))==null?void 0:a.dataset.issueId:null,o=s?(r=i.dataset)==null?void 0:r.dropdownType:null;if(e.innerHTML=t.map(l=>{const c=I_.has(l.status)&&!Af.has(l.status)&&l.issues.length>Lf,d=c?l.issues.slice(0,Lf):l.issues;return`
        <div class="dash-group" role="group" aria-labelledby="dash-group-${l.status}">
            <h4 class="dash-group-header" id="dash-group-${l.status}">
                <span class="dash-group-dot status-${l.status}" aria-hidden="true"></span>
                ${u(l.label)} <span class="dash-group-count">${l.issues.length}</span>
            </h4>
            ${d.map(p=>ti(p)).join("")}
            ${c?`<button type="button" class="dash-group-more" data-action="dash-show-all" data-status="${l.status}">Show all ${l.issues.length}</button>`:""}
        </div>`}).join(""),s){const l=[...e.querySelectorAll(".issue-row")].find(d=>d.dataset.issueId===s),c=l&&(o?l.querySelector(`[data-dropdown-type="${o}"]`):l.querySelector(".issue-title"));c==null||c.focus({preventScroll:!0})}if(Yc){const l=[...e.querySelectorAll(".issue-row")],c=l.findIndex(d=>d.dataset.issueId===Yc);c!==-1&&(l[c].classList.add("keyboard-selected"),Qa=c)}}let Zc=0,Za=[],Mf=null;async function so(){var a;const e=document.getElementById("dashboard-sprint-status");if(!e)return;const t=++Zc,n=Z(),i=`${((a=C())==null?void 0:a.id)??""}:${n??""}`;i!==Mf&&(Mf=i,oo=!1),Za=[];const s=oe(),o=n?s.filter(r=>r.id===n):s;if(!o.length){e.innerHTML="";return}try{const r=o.map(async c=>{try{const d=await h.getCurrentSprint(c.id);if(!d)return null;let p={},f=!1;if(!n)return{project:c,sprint:d,statusCounts:p};try{const g=await h.getIssues({sprint_id:d.id,project_id:c.id,limit:500});for(const b of g)p[b.status]=(p[b.status]||0)+1}catch(g){console.error(`Failed to load issue counts for sprint ${d.id}:`,g),f=!0}return{project:c,sprint:d,statusCounts:p,countsFailed:f}}catch(d){return console.error(`Failed to load current sprint for project ${c.id}:`,d),null}}),l=(await Promise.all(r)).filter(Boolean);if(t!==Zc)return;Za=l,Of(l,{single:!!n})}catch(r){if(t!==Zc)return;console.error("Failed to load sprint status:",r),e.innerHTML=Q({icon:W.dashboard,heading:"Couldn't load sprint status",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-sprint-status"},variant:"error"})}}const Rf=5;let oo=!1;const jf=["done","in_review","in_progress","todo","backlog"];function Xa(e){const t=e.points_spent||0,n=e.budget!==null&&e.budget!==void 0,i=n?e.budget:null,s=n&&t>i,o=n?i>0?Math.min(100,Math.round(t/i*100)):t>0?100:0:null,a=e.limbo?"limbo":s?"arrears":n&&o>=80?"near":"";return{spent:t,budget:i,hasBudget:n,overBudget:s,pct:o,state:a}}function C_(e){const t=({sprint:n})=>{const i=Xa(n);return n.limbo?[0,0]:i.overBudget?[1,-(i.spent-i.budget)]:i.hasBudget?[2,-i.pct]:[3,-i.spent]};return e.map((n,i)=>({d:n,r:t(n),i})).sort((n,i)=>n.r[0]-i.r[0]||n.r[1]-i.r[1]||n.i-i.i).map(n=>n.d)}function B_(e){if(!e.activated_at)return null;const t=Date.now()-new Date(e.activated_at);return Number.isFinite(t)?Math.max(0,Math.floor(t/864e5))+1:null}function D_(e){return e.hasBudget?e.overBudget?`<strong>${e.spent-e.budget}</strong> pts over budget <span class="sprint-focus-muted">· ${e.spent}/${e.budget}</span>`:`<strong>${e.budget-e.spent}</strong> pts left <span class="sprint-focus-muted">· ${e.spent}/${e.budget}</span>`:`<strong>${e.spent}</strong> pts spent <span class="sprint-focus-muted">· no budget</span>`}function M_(e,t){return e.limbo?'<span class="badge badge-warning" title="Closed, waiting on sprint rituals">Limbo</span>':t.overBudget?'<span class="badge badge-danger" title="Over budget: close the sprint to keep working">Arrears</span>':""}const R_={near:"is-near",arrears:"is-over",limbo:"is-limbo"};function Pf(e){return R_[e.state]||""}function qf(e){return`<span class="meter ${Pf(e)}" aria-hidden="true"><span class="meter-fill" style="width: ${e.pct}%"></span></span>`}function j_(e,t){return e.limbo?"in limbo":t.overBudget?"in arrears":t.state==="near"?"nearly spent":""}function Nf(e){return`data-action="view-sprint" data-sprint-id="${m(e.id)}" data-sprint-url="/sprint/${m(e.id)}"`}function P_({sprint:e,statusCounts:t,countsFailed:n}){const i=Xa(e),s=t||{},o=Object.values(s).reduce((d,p)=>d+p,0),a=B_(e),r=n?"Issue counts unavailable":o?`${o} issue${o===1?"":"s"}`:"No issues planned",l=[a?`Day ${a}`:"",r].filter(Boolean).join(" · ");let c="";return e.limbo?c="Closed and waiting on sprint rituals before the next sprint starts.":i.overBudget&&(c="Over budget. Close the sprint to keep moving tickets."),`
        <button type="button" class="sprint-focus ${i.state}" ${Nf(e)}>
            <span class="sprint-focus-top">
                <span class="sprint-focus-name">${u(e.name)}</span>
                ${M_(e,i)}
                <span class="sprint-focus-meta">${u(l)}</span>
            </span>
            <span class="sprint-focus-headline">${D_(i)}</span>
            ${i.hasBudget?qf(i):""}
            ${o?`
                <span class="sprint-issue-breakdown">
                    <span class="sprint-stacked-bar" aria-hidden="true">
                        ${jf.filter(d=>s[d]).map(d=>`<span class="sprint-stacked-segment status-${d}" style="width: ${s[d]/o*100}%"></span>`).join("")}
                    </span>
                    <span class="sprint-status-counts">
                        ${jf.filter(d=>s[d]).map(d=>`<span class="sprint-count-label status-${d}">${s[d]} ${ze(d)}</span>`).join("")}
                    </span>
                </span>
            `:""}
            ${c?`<span class="sprint-focus-note ${i.state}">${c}</span>`:""}
        </button>
    `}function q_({project:e,sprint:t}){const n=Xa(t),i=n.hasBudget?`${n.spent}/${n.budget}`:`${n.spent}`,s=j_(t,n),o=`${e.name}: ${t.name}, ${n.hasBudget?`${n.spent} of ${n.budget} pts`:`${n.spent} pts, no budget`}${s?`, ${s}`:""}`;return`
        <li>
            <button type="button" class="sprint-row ${n.state}" ${Nf(t)} title="${m(o)}">
                <span class="state-dot ${Pf(n)}" aria-hidden="true"></span>
                <span class="sprint-row-project">${u(e.name)}</span>
                <span class="sprint-row-sprint">${u(t.name)}</span>
                ${n.hasBudget?qf(n):'<span class="sprint-row-nometer" aria-hidden="true"></span>'}
                <span class="meter-label">${i}<span class="sprint-row-unit"> pts</span>${n.hasBudget?"":'<span class="sr-only">, no budget</span>'}</span>
                ${s?`<span class="sr-only">, ${s}</span>`:""}
            </button>
        </li>
    `}function Of(e,{single:t=e.length===1&&!!Z()}={}){const n=document.getElementById("dashboard-sprint-status");if(!n)return;if(!e.length){n.innerHTML="";return}if(t){n.innerHTML=`
            <div class="section-header">
                <h3>Current sprint</h3>
            </div>
            ${P_(e[0])}
        `;return}const i=C_(e),s=i.filter(({sprint:d})=>d.limbo).length,o=i.filter(({sprint:d})=>!d.limbo&&Xa(d).overBudget).length,a=[o?`${o} in arrears`:"",s?`${s} in limbo`:""].filter(Boolean).join(" · "),r=i.length>Rf,l=oo?i:i.slice(0,Rf),c=i.length-l.length;n.innerHTML=`
        <div class="section-header">
            <h3>Active sprints</h3>
            <span class="section-count">${i.length}</span>
            ${a?`<span class="sprint-attention">${a}</span>`:""}
        </div>
        <ul class="sprint-rows" id="dashboard-sprint-rows">
            ${l.map(q_).join("")}
        </ul>
        ${r?`<button type="button" class="dash-group-more sprint-rows-more" data-action="dash-sprints-toggle" aria-expanded="${oo}" aria-controls="dashboard-sprint-rows">${c>0?`Show all ${i.length}`:"Show fewer"}</button>`:""}
    `}se({"filter-my-issues":()=>Df(),"navigate-to-issue-by-identifier":(e,t)=>{e.preventDefault(),mc(t.identifier)},"retry-load-my-issues":()=>Li(),"dash-show-all":(e,t)=>{Af.add(t.status),Qn()},"retry-load-sprint-status":()=>so(),"dash-sprints-toggle":()=>{var e;Za.length&&(oo=!oo,Of(Za,{single:!1}),(e=document.querySelector('#dashboard-sprint-status [data-action="dash-sprints-toggle"]'))==null||e.focus())}});const Hf=[{id:"none",label:"No template",title:"",description:""},{id:"bug",label:"Bug report",title:"Bug: ",description:`## Summary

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
`}];function ao(e=null){const t=e||Z()||"";ng([]);const n=oe().map(a=>`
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
                        ${ct("backlog")}
                        <span id="create-issue-status-label">Backlog</span>
                    </button>
                    <button type="button" class="toolbar-btn" data-action="toggle-create-dropdown" data-dropdown-type="priority">
                        ${bt("no_priority")}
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
                                ${Hf.map(a=>`<option value="${a.id}">${a.label}</option>`).join("")}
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
    `,Qp(document.getElementById("create-issue-project")),z(),ir(),Kl("the title and description");const i=document.getElementById("create-issue-title"),s=document.getElementById("create-issue-description"),o=Jy();o.title&&(i.value=o.title),o.description&&(s.value=o.description),i.addEventListener("input",()=>{Op(i.value,s.value)}),s.addEventListener("input",()=>{Op(i.value,s.value)}),i.focus()}function N_(){const e=document.getElementById("create-issue-options-panel"),t=document.getElementById("more-options-toggle");if(e&&t){const n=e.classList.toggle("collapsed");t.classList.toggle("expanded"),e.toggleAttribute("inert",n),t.setAttribute("aria-expanded",String(!n))}}function O_(e){const t=Hf.find(s=>s.id===e);if(!t)return;const n=document.getElementById("create-issue-title"),i=document.getElementById("create-issue-description");n&&t.title!==void 0&&(n.value=t.title),i&&t.description!==void 0&&(i.value=t.description)}function Ff(e,t){const n=oe().find(i=>i.id===t);ng([]),document.getElementById("modal-title").textContent="",document.getElementById("modal-content").innerHTML=`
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
                        ${ct("backlog")}
                        <span id="create-issue-status-label">Backlog</span>
                    </button>
                    <button type="button" class="toolbar-btn" data-action="toggle-create-dropdown" data-dropdown-type="priority">
                        ${bt("no_priority")}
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
    `,z(),ir(),document.getElementById("create-issue-title").focus()}async function H_(e,t){const n=document.getElementById("create-issue-title").value.trim(),i=document.getElementById("create-issue-description").value.trim(),s=document.getElementById("create-issue-status").value,o=document.getElementById("create-issue-priority").value,a=document.getElementById("create-issue-type").value||"task",r=document.getElementById("create-issue-assignee").value||null,l=document.getElementById("create-issue-estimate").value,c=l?parseInt(l):null;if(!n){k("Please enter a title","error");return}try{const d=await h.createIssue(t,{title:n,description:i||null,status:s,priority:o,issue_type:a,assignee_id:r,estimate:c,label_ids:tg(),parent_id:e});F(),k(`Created sub-issue ${d.identifier}`,"success"),de(e)}catch(d){I("create sub-issue",d)}}async function F_(e,t,n){var a,r;Qt();const s=(n||t.currentTarget).getBoundingClientRect(),o=document.createElement("div");if(o.className="inline-dropdown dropdown-positioning",o.style.top=`${s.top-8}px`,o.style.left=`${s.left}px`,o.style.transform="translateY(-100%)",o.style.animation="none",e==="status"){const l=document.getElementById("create-issue-status").value;o.innerHTML=`
            <div class="dropdown-header">Status</div>
            ${lm.map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="status" data-value="${c}" data-label="${m(ze(c))}">
                    ${ct(c)}
                    <span>${ze(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="priority"){const l=document.getElementById("create-issue-priority").value;o.innerHTML=`
            <div class="dropdown-header">Priority</div>
            ${Jl.map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="priority" data-value="${c}" data-label="${m(Me(c))}">
                    ${bt(c)}
                    <span>${Me(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="type"){const l=document.getElementById("create-issue-type").value;o.innerHTML=`
            <div class="dropdown-header">Type</div>
            ${["task","bug","feature","chore","docs","tech_debt","refactor","epic"].map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="type" data-value="${c}" data-label="${m(tt(c))}">
                    <span class="issue-type-badge type-${c}">${tt(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="labels")if(!C())o.innerHTML='<div class="dropdown-header">Select a team first</div>';else{let l=Ql(),c=!1;if(l.length===0)try{l=await h.getLabels(C().id),js(l)}catch(d){console.error("Failed to load labels:",d),c=!0}td(o,{failed:c}),document.body.appendChild(o),requestAnimationFrame(()=>{requestAnimationFrame(()=>{o.classList.remove("dropdown-positioning")})}),Ms(o,{multiSelect:!0});return}else if(e==="assignee"){const l=document.getElementById("create-issue-assignee").value,c=Vs({keepId:l});o.innerHTML=`
            <div class="dropdown-header">Assignee</div>
            <button class="dropdown-option ${l?"":"selected"}" data-action="set-create-field" data-field="assignee" data-value="" data-label="Assignee">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>
                <span>Unassigned</span>
            </button>
            ${c.length===0?`
                <div class="dropdown-empty">No team members or agents found</div>
            `:c.map(({assignee:d,indent:p})=>{const f=_t(d)||"User";return`
                <button class="dropdown-option ${d.id===l?"selected":""}" data-action="set-create-field" data-field="assignee" data-value="${m(d.id)}" data-label="${m(f)}">
                    ${$t(d,"avatar-small")}
                    <span>${Ta(d,p)}</span>
                </button>
            `}).join("")}
        `}else if(e==="estimate"){const l=document.getElementById("create-issue-estimate").value,c=(a=document.getElementById("create-issue-project"))==null?void 0:a.value,d=yi(c);o.innerHTML=`
            <div class="dropdown-header">Estimate</div>
            ${d.map(p=>{const f=p.value===null?"":String(p.value);return`
                <button class="dropdown-option ${f===l?"selected":""}${p.value===0?" dropdown-option-zero-estimate":""}" data-action="set-create-field" data-field="estimate" data-value="${m(f)}" data-label="${m(p.value!==null?p.label:"Estimate")}"${p.value===0?` title="${m(nc)}"`:""}>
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
                `}catch{o.innerHTML='<div class="dropdown-header">Failed to load sprints</div>'}}document.body.appendChild(o),requestAnimationFrame(()=>{requestAnimationFrame(()=>{o.classList.remove("dropdown-positioning")})}),Ms(o)}function U_(){const e=document.getElementById("create-issue-sprint"),t=document.getElementById("create-issue-sprint-label");e&&(e.value=""),t&&(t.textContent="Sprint")}function G_(e,t,n){document.getElementById(`create-issue-${e}`).value=t,document.getElementById(`create-issue-${e}-label`).textContent=n,Wl();const i=u(n),s=document.querySelector(`.create-issue-modal .toolbar-btn[data-action="toggle-create-dropdown"][data-dropdown-type="${e}"]`);if(e==="status")s&&(s.innerHTML=`${ct(t)}<span id="create-issue-status-label">${i}</span>`);else if(e==="priority")s&&(s.innerHTML=`${bt(t)}<span id="create-issue-priority-label">${i}</span>`);else if(e==="type"){const o=document.getElementById("create-issue-type-btn");o&&(o.innerHTML=`<span class="issue-type-badge type-${t}">${tt(t)}</span><span id="create-issue-type-label">${i}</span>`)}Qt(),s==null||s.focus()}async function Uf({keepOpen:e=!1}={}){var y,E;const t=document.getElementById("create-issue-project").value,n=document.getElementById("create-issue-title").value.trim(),i=document.getElementById("create-issue-description").value.trim(),s=document.getElementById("create-issue-status").value,o=document.getElementById("create-issue-priority").value,a=document.getElementById("create-issue-type").value||"task",r=document.getElementById("create-issue-assignee").value||null,l=document.getElementById("create-issue-estimate").value,c=l?parseInt(l):null,d=((y=document.getElementById("create-issue-sprint"))==null?void 0:y.value)||null,p=(E=document.getElementById("create-issue-due-date"))==null?void 0:E.value,f=p?new Date(`${p}T00:00:00Z`).toISOString():null;if(!t){k("Please select a project","error");return}if(!n){k("Please enter a title","error");return}const g=document.getElementById("btn-create-issue"),b=document.getElementById("btn-create-and-new");g&&(g.disabled=!0),b&&(b.disabled=!0);try{const $=await h.createIssue(t,{title:n,description:i||null,status:s,priority:o,issue_type:a,assignee_id:r,estimate:c,sprint_id:d,label_ids:tg(),due_date:f});k(`Created ${$.identifier}`,"success"),ew(),B()==="issues"?Ht():B()==="my-issues"&&Li(),e?(document.getElementById("create-issue-title").value="",document.getElementById("create-issue-description").value="",xw(),document.getElementById("create-issue-title").focus()):(F(),de($.id))}catch($){I("create issue",$)}finally{g&&(g.disabled=!1),b&&(b.disabled=!1)}}async function z_(){await Uf({keepOpen:!1})}async function V_(){await Uf({keepOpen:!0})}se({"toggle-create-dropdown":(e,t,n)=>{F_(t.dropdownType,e,n)},"set-create-field":(e,t)=>{G_(t.field,t.value,t.label)},"create-issue-submit":()=>{z_()},"create-issue-and-new":()=>{V_()},"update-create-project":()=>{U_()},"apply-template":e=>{O_(e.target.value)},"toggle-create-options":()=>{N_()},"create-sub-issue-submit":(e,t)=>{H_(t.parentId,t.projectId)}});function ro(e){if(!e||typeof e!="object")return!1;let t=!1;e.open_children&&e.open_children.message&&(k(e.open_children.message,"warning"),t=!0);const n=e.parent_prompt;return n&&n.id&&(K_(n,e.project_id),t=!0),t}function K_(e,t){const n=document.getElementById("modal-title"),i=document.getElementById("modal-content");!n||!i||(n.textContent=`Close ${e.identifier}?`,i.innerHTML=`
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
    `,z())}async function W_(e,t){try{const n=await h.updateIssue(e,{status:"done"});F(),k(`${t} closed`,"success"),ro(n)}catch(n){I(`close ${t}`,n)}}se({"parent-prompt-dismiss":()=>F(),"parent-prompt-close":(e,t)=>W_(t.parentId,t.identifier),"parent-prompt-add":(e,t)=>{F(),Ff(t.parentId,t.projectId)}});function vn(){const e=document.getElementById("status-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function Zn(){const e=document.getElementById("priority-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function Xn(){const e=document.getElementById("label-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function Jn(){const e=document.getElementById("exclude-label-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function Ja(){const e=document.getElementById("group-by-select");return e?e.value:""}const Gf=[{key:"status",label:"Status"},{key:"priority",label:"Priority"},{key:"type",label:"Type"},{key:"assignee",label:"Assignee"},{key:"sprint",label:"Sprint"},{key:"labels",label:"Labels"},{key:"exclude_labels",label:"Exclude Labels"}],Xc=["done","canceled"],Y_=Ns,Q_="all";function zf(e,t){return e.length===t.length&&t.every(n=>e.includes(n))}function Ci(e=vn()){return e.length===0?"all":zf(e,Ns)?"open":zf(e,Xc)?"closed":null}function Vf(e){var t,n,i;switch(e){case"status":{const s=Ci();return s==="all"?0:s?1:vn().length}case"priority":return Zn().length;case"type":return(t=document.getElementById("issue-type-filter"))!=null&&t.value?1:0;case"assignee":return(n=document.getElementById("assignee-filter"))!=null&&n.value?1:0;case"sprint":return(i=document.getElementById("sprint-filter"))!=null&&i.value?1:0;case"labels":return Xn().length;case"exclude_labels":return Jn().length;default:return 0}}function Jc(){let e=0;return Gf.forEach(t=>{e+=Vf(t.key)}),e}function Kf(){var b,y,E,$,w,_;const e=new URLSearchParams,t=vn(),n=Zn(),i=Xn(),s=Jn(),o=(b=document.getElementById("assignee-filter"))==null?void 0:b.value,a=Z()||"",r=(y=document.getElementById("sprint-filter"))==null?void 0:y.value,l=(E=document.getElementById("issue-type-filter"))==null?void 0:E.value,c=($=document.getElementById("group-by-select"))==null?void 0:$.value,d=(w=document.getElementById("sort-by-select"))==null?void 0:w.value,p=Ci(t);p==="all"?e.append("status",Q_):p!=="open"&&t.forEach(L=>e.append("status",L)),n.forEach(L=>e.append("priority",L)),i.forEach(L=>e.append("label",L)),s.forEach(L=>e.append("exclude_label",L)),o&&e.set("assignee",o),a&&e.set("project",a),r&&e.set("sprint",r),l&&e.set("issue_type",l),c&&e.set("groupBy",c),d&&d!=="created-desc"&&e.set("sort",d);const f=e.toString(),g=f?`/issues?${f}`:"/issues";history.replaceState({view:"issues"},"",g),Zy((_=C())==null?void 0:_.id,f)}function Z_(e){var E;let t=new URLSearchParams(window.location.search);if(!["status","priority","label","exclude_label","assignee","sprint","issue_type","groupBy","sort","project"].some($=>t.has($))){const $=Qy((E=C())==null?void 0:E.id);if($){t=new URLSearchParams($);const w=`/issues?${t.toString()}`;history.replaceState({view:"issues"},"",w)}}const s=t.getAll("status"),o=document.getElementById("status-filter-dropdown");if(o&&(s.length>0||!o.dataset.statusApplied)){const $=s.length>0?s:Y_;o.querySelectorAll('input[type="checkbox"]').forEach(_=>{_.checked=$.includes(_.value)}),o.dataset.statusApplied="true",Wf()}const a=t.getAll("priority");if(a.length>0){const $=document.getElementById("priority-filter-dropdown");$&&($.querySelectorAll('input[type="checkbox"]').forEach(_=>{_.checked=a.includes(_.value)}),Yf())}const r=t.get("assignee");r&&E$(r);const l=t.get("project"),c=oe();l&&(!c.length||c.some($=>$.id===l))&&(e(!0),kt(l),e(!1));const d=t.get("sprint");if(d){const $=document.getElementById("sprint-filter");$&&($.value=d)}const p=t.get("issue_type");if(p){const $=document.getElementById("issue-type-filter");$&&($.value=p)}const f=t.getAll("label");if(f.length>0){const $=document.getElementById("label-filter-dropdown");$&&($.querySelectorAll('input[type="checkbox"]').forEach(_=>{_.checked=f.includes(_.value)}),er())}const g=t.getAll("exclude_label");if(g.length>0){const $=document.getElementById("exclude-label-filter-dropdown");$&&($.querySelectorAll('input[type="checkbox"]').forEach(_=>{_.checked=g.includes(_.value)}),tr())}const b=t.get("groupBy");if(b){const $=document.getElementById("group-by-select");$&&($.value=b)}const y=t.get("sort");if(y){const $=document.getElementById("sort-by-select");$&&($.value=y)}}function Wf(){const e=vn(),t=document.getElementById("status-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(!n)return;const i=Ci(e);i==="all"?n.textContent="All Statuses":i==="open"||i==="closed"?n.textContent=i==="open"?"Open":"Closed":e.length===1?n.textContent=ze(e[0]):n.innerHTML=`${e.length} statuses<span class="multi-select-badge">${e.length}</span>`}function Yf(){const e=Zn(),t=document.getElementById("priority-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");n&&(e.length===0?n.textContent="All Priorities":e.length===1?n.textContent=Me(e[0]):n.innerHTML=`${e.length} priorities<span class="multi-select-badge">${e.length}</span>`)}function er(){var i,s;const e=Xn(),t=document.getElementById("label-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(n)if(e.length===0)n.textContent="All Labels";else if(e.length===1){const o=t.querySelector(`input[value="${e[0]}"]`),a=((s=(i=o==null?void 0:o.closest("label"))==null?void 0:i.querySelector(".label-name"))==null?void 0:s.textContent)||"1 Label";n.textContent=a}else n.textContent=`${e.length} Labels`}function tr(){var i,s;const e=Jn(),t=document.getElementById("exclude-label-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(n)if(e.length===0)n.textContent="Exclude Labels";else if(e.length===1){const o=t.querySelector(`input[value="${e[0]}"]`),a=((s=(i=o==null?void 0:o.closest("label"))==null?void 0:i.querySelector(".label-name"))==null?void 0:s.textContent)||"1 Label";n.textContent=`Excl: ${a}`}else n.textContent=`Excl: ${e.length} Labels`}async function Qf(){if(!C())return;let e;try{e=await h.getLabels(C().id)}catch(t){console.error("Failed to load labels for filter:",t);return}Zf("label-filter-dropdown",e,"update-label-filter","clear-label-filter"),Zf("exclude-label-filter-dropdown",e,"update-exclude-label-filter","clear-exclude-label-filter")}function Zf(e,t,n,i){const s=document.getElementById(e);if(!s)return;const o=s.querySelector(".multi-select-options");o.innerHTML="",t.length===0?o.innerHTML='<div class="multi-select-empty">No labels available</div>':t.forEach(r=>{const l=document.createElement("label");l.className="multi-select-option",l.innerHTML=`
                <input type="checkbox" value="${r.id}" data-action="${n}">
                <span class="label-badge" style="background: ${ae(r.color)}; color: white; padding: 2px 6px; border-radius: 4px; font-size: 12px;">
                    <span class="label-name">${u(r.name)}</span>
                </span>
            `,o.appendChild(l)});const a=document.createElement("div");a.className="multi-select-actions",a.innerHTML=`<button type="button" class="btn btn-small" data-action="${i}">Clear</button>`,o.appendChild(a)}const Xf=Xl,X_=["task","bug","feature","chore","docs","tech_debt","refactor","epic"];let Ot=[],Jf=Promise.resolve();const J_={status:"status",priority:"priority",type:"issue_type",assignee:"assignee_id",sprint:"sprint_id"};let Bi=null;function eE(e){Bi=e}function nn(e){return Bi==null?void 0:Bi.get(e)}function nr(e){const t=document.querySelectorAll(`.issue-row[data-issue-id="${e}"]`);for(const n of t)if(!n.closest(".view.hidden"))return n;return t[0]||null}const tE={status:"status",priority:"priority",assignee_id:"assignee",estimate:"estimate",sprint_id:"sprint"};function eg(e,t){const n={ArrowDown:1,ArrowUp:-1,Home:"first",End:"last"}[e.key];if(n===void 0)return!1;const i=Array.from(t.querySelectorAll(".dropdown-option[data-action]"));if(i.length===0)return!1;e.preventDefault();const s=i.indexOf(document.activeElement);let o;return n==="first"?o=i[0]:n==="last"?o=i[i.length-1]:n===1?o=i[s<0?0:Math.min(i.length-1,s+1)]:o=i[s<0?i.length-1:Math.max(0,s-1)],o&&o.focus(),!0}function ei(){return!!document.querySelector(".inline-dropdown")}function tg(){return Ot}function ng(e){Ot=e}async function ed(e,t,n,i){var p,f,g,b;e.preventDefault(),Qt();const o=(i||e.currentTarget).getBoundingClientRect(),a=document.createElement("div");if(a.className="inline-dropdown",t==="status")a.innerHTML=`
            <div class="dropdown-header">Change status...</div>
            ${Xf.map((y,E)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="status" data-value="${y}">
                    ${ct(y)}
                    <span>${ze(y)}</span>
                    <span class="dropdown-shortcut">${E+1}</span>
                </button>
            `).join("")}
        `;else if(t==="priority")a.innerHTML=`
            <div class="dropdown-header">Change priority...</div>
            ${Jl.map((y,E)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="priority" data-value="${y}">
                    ${bt(y)}
                    <span>${Me(y)}</span>
                    <span class="dropdown-shortcut">${E}</span>
                </button>
            `).join("")}
        `;else if(t==="type")a.innerHTML=`
            <div class="dropdown-header">Change type...</div>
            ${X_.map(y=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="issue_type" data-value="${y}">
                    <span class="issue-type-badge type-${y}">${tt(y)}</span>
                </button>
            `).join("")}
        `;else if(t==="assignee"){const y=he(),E=ne().find(w=>w.id===n)||We().find(w=>w.id===n)||((y==null?void 0:y.id)===n?y:null)||nn(n),$=Vs({keepId:(E==null?void 0:E.assignee_id)||null});a.innerHTML=`
            <div class="dropdown-header">Assign to...</div>
            <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="assignee_id" data-value="__null__">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>
                <span>Unassigned</span>
                <span class="dropdown-shortcut">0</span>
            </button>
            ${$.length===0?`
                <div class="dropdown-empty">No team members or agents found</div>
            `:$.map(({assignee:w,indent:_},L)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="assignee_id" data-value="${m(w.id)}">
                    ${$t(w,"avatar-small")}
                    <span>${Ta(w,_)}</span>
                    ${L<9?`<span class="dropdown-shortcut">${L+1}</span>`:""}
                </button>
            `).join("")}
        `}else if(t==="estimate"){const y=document.querySelector(`.issue-row[data-issue-id="${n}"]`),E=(y==null?void 0:y.dataset.projectId)||((p=he())==null?void 0:p.project_id),$=yi(E);a.innerHTML=`
            <div class="dropdown-header">Set estimate...</div>
            ${$.map((w,_)=>`
                <button class="dropdown-option${w.value===0?" dropdown-option-zero-estimate":""}" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="estimate" data-value="${w.value}"${w.value===0?` title="${m(nc)}"`:""}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                    <span>${w.label}</span>
                    ${_<9&&w.value!==0?`<span class="dropdown-shortcut">${_}</span>`:""}
                </button>
            `).join("")}
        `}else if(t==="labels"){const y=ne(),E=We(),$=he(),w=y.find(x=>x.id===n)||E.find(x=>x.id===n)||nn(n)||$,_=new Set(((w==null?void 0:w.labels)||[]).map(x=>x.id));a.innerHTML='<div class="dropdown-header">Loading labels...</div>',a.classList.add("dropdown-positioning"),document.body.appendChild(a);const L=a.getBoundingClientRect();let q=o.bottom+4,H=o.left;H+L.width>window.innerWidth-8&&(H=o.right-L.width),q+L.height>window.innerHeight-8&&(q=o.top-L.height-4),a.style.top=`${q}px`,a.style.left=`${Math.max(8,H)}px`,Ms(a,{multiSelect:!0});let j=[];const J=C();if(J)try{j=await h.getLabels(J.id)}catch(x){console.error("Failed to load labels:",x)}if(!a.parentNode)return;sg(a,n,j,_);const Y=a.getBoundingClientRect();let A=o.bottom+4,U=o.left;U+Y.width>window.innerWidth-8&&(U=o.right-Y.width),A+Y.height>window.innerHeight-8&&(A=o.top-Y.height-4),a.style.top=`${A}px`,a.style.left=`${Math.max(8,U)}px`,a.classList.remove("dropdown-positioning");return}else if(t==="sprint"){const y=ne(),E=We(),$=he(),w=y.find(D=>D.id===n)||E.find(D=>D.id===n)||nn(n)||$,_=(w==null?void 0:w.project_id)||((f=document.querySelector(`.issue-row[data-issue-id="${n}"]`))==null?void 0:f.dataset.projectId);a.innerHTML='<div class="dropdown-header">Loading sprints...</div>',a.classList.add("dropdown-positioning"),document.body.appendChild(a);const L=a.getBoundingClientRect();let q=o.bottom+4,H=o.left;H+L.width>window.innerWidth-8&&(H=o.right-L.width),q+L.height>window.innerHeight-8&&(q=o.top-L.height-4),a.style.top=`${q}px`,a.style.left=`${Math.max(8,H)}px`,Ms(a);let j=[];if(_)try{j=await h.getSprints(_),__(_,j)}catch(D){console.error("Failed to load sprints:",D)}if(!a.parentNode)return;const J=j.filter(D=>D.status!=="completed"||D.id===(w==null?void 0:w.sprint_id));a.innerHTML=`
            <div class="dropdown-header">Assign to sprint...</div>
            <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="sprint_id" data-value="__null__">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                <span>No Sprint</span>
                <span class="dropdown-shortcut">0</span>
            </button>
            ${J.map((D,R)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="sprint_id" data-value="${m(D.id)}">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                    <span>${u(D.name)}${D.status==="active"?" (Active)":""}</span>
                    ${R<9?`<span class="dropdown-shortcut">${R+1}</span>`:""}
                </button>
            `).join("")}
        `;const Y=a.getBoundingClientRect();let A=o.bottom+4,U=o.left;U+Y.width>window.innerWidth-8&&(U=o.right-Y.width),A+Y.height>window.innerHeight-8&&(A=o.top-Y.height-4),a.style.top=`${A}px`,a.style.left=`${Math.max(8,U)}px`,a.classList.remove("dropdown-positioning");const x=D=>{const R=D.key;if(R==="Escape"||R==="Tab"){Qt(),document.removeEventListener("keydown",x),Ds(null);return}if(eg(D,a))return;const pe=parseInt(R);if(isNaN(pe))return;const Pe=a.querySelectorAll(".dropdown-option");let dt=!1;pe===0?(Di(n,"sprint_id",null),dt=!0):pe>=1&&pe<Pe.length&&(Pe[pe].click(),dt=!0),dt&&(document.removeEventListener("keydown",x),Ds(null))};Ds(x),document.addEventListener("keydown",x),(g=a.querySelector(".dropdown-option[data-action]"))==null||g.focus();return}a.classList.add("dropdown-positioning"),document.body.appendChild(a);const r=a.getBoundingClientRect();let l=o.bottom+4,c=o.left;c+r.width>window.innerWidth-8&&(c=o.right-r.width),l+r.height>window.innerHeight-8&&(l=o.top-r.height-4),a.style.top=`${l}px`,a.style.left=`${Math.max(8,c)}px`,a.classList.remove("dropdown-positioning");const d=y=>{var _;const E=y.key;if(E==="Escape"||E==="Tab"){Qt(),document.removeEventListener("keydown",d);return}if(eg(y,a))return;const $=parseInt(E);if(isNaN($))return;let w=!1;if(t==="status"&&$>=1&&$<=6)Di(n,"status",Xf[$-1]),w=!0;else if(t==="priority"&&$>=0&&$<=4)Di(n,"priority",Jl[$]),w=!0;else if(t==="estimate"){const L=document.querySelector(`.issue-row[data-issue-id="${n}"]`),q=yi((L==null?void 0:L.dataset.projectId)||((_=he())==null?void 0:_.project_id));$>=0&&$<q.length&&q[$].value!==0&&(Di(n,"estimate",q[$].value),w=!0)}w&&(document.removeEventListener("keydown",d),Ds(null))};Ds(d),document.addEventListener("keydown",d),(b=a.querySelector(".dropdown-option[data-action]"))==null||b.focus(),Ms(a)}function nE(e,t,n,i){ed(e,t,n,i)}function iE(e,t,n){Jf=Jf.then(()=>ig(e,t,n))}async function ig(e,t,n){const i=ne(),s=We(),o=he(),a=i.find(d=>d.id===e)||s.find(d=>d.id===e)||nn(e)||o;if(!a)return;const r=(a.labels||[]).map(d=>d.id),l=r.indexOf(t);let c;if(l>=0?c=r.filter(d=>d!==t):c=[...r,t],n){const d=l<0;n.classList.toggle("selected",d),n.querySelector(".label-check").textContent=d?"✓":""}try{const d=await h.updateIssue(e,{label_ids:c}),p=d.labels||[],f=w=>({...w,labels:p,updated_at:d.updated_at??w.updated_at}),g=ne();g.some(w=>w.id===e)&&nt(g.map(w=>w.id===e?f(w):w));const b=We();b.some(w=>w.id===e)&&Yn(b.map(w=>w.id===e?f(w):w));const y=he();(y==null?void 0:y.id)===e&&bi(f(y));const E=nr(e);if(E&&E.parentNode){const w=ne().find(_=>_.id===e)||We().find(_=>_.id===e);w&&(E.outerHTML=ti(w))}const $=document.querySelector(".property-labels-btn");$&&($.innerHTML=p.length>0?p.map(w=>`
                    <span class="issue-label" style="background: ${ae(w.color)}20; color: ${ae(w.color)}">${u(w.name)}</span>
                `).join(""):'<span class="text-muted">No Labels</span>')}catch(d){if(I("update labels",d),n){const p=l>=0;n.classList.toggle("selected",p),n.querySelector(".label-check").textContent=p?"✓":""}}}function sg(e,t,n,i){e.dataset.dropdownType="labels",e.dataset.issueId=t,e.innerHTML=`
        <div class="dropdown-header">Toggle labels...</div>
        <div class="label-create-row">
            <input type="text" class="label-create-input" placeholder="New label..." data-action="label-create-key" data-issue-id="${m(t)}">
            <button class="btn btn-small" data-action="create-label-from-dropdown" data-issue-id="${m(t)}">Add</button>
        </div>
        ${n.length===0?'<div class="dropdown-option" style="opacity: 0.5; pointer-events: none"><span>No labels available</span></div>':""}
        ${n.map(s=>{const o=i.has(s.id);return`
                <button class="dropdown-option label-toggle ${o?"selected":""}" data-action="toggle-issue-label" data-issue-id="${m(t)}" data-label-id="${m(s.id)}">
                    <span class="label-check">${o?"✓":""}</span>
                    <span class="issue-label" style="background: ${ae(s.color)}20; color: ${ae(s.color)}">${u(s.name)}</span>
                </button>
            `}).join("")}
    `}async function og(e){const t=document.querySelector(`.inline-dropdown[data-dropdown-type="labels"][data-issue-id="${e}"]`),n=t==null?void 0:t.querySelector(".label-create-input"),i=C();if(!n||!i)return;const s=n.value.trim();if(s){n.disabled=!0;try{const o=await h.createLabel(i.id,{name:s}),a=await h.getLabels(i.id);js(a),o!=null&&o.id&&await ig(e,o.id,null);const r=ne(),l=We(),c=he(),d=r.find(f=>f.id===e)||l.find(f=>f.id===e)||nn(e)||c,p=new Set(((d==null?void 0:d.labels)||[]).map(f=>f.id));t&&sg(t,e,a,p),n.value=""}catch(o){I("create label",o)}finally{n.disabled=!1,n.focus()}}}function ir(){const e=document.getElementById("create-issue-labels-label");e&&(Ot.length===0?e.textContent="Labels":e.textContent=`Labels (${Ot.length})`)}function td(e,{failed:t=!1}={}){const n=Ql();e.dataset.dropdownType="create-labels",e.innerHTML=`
        <div class="dropdown-header">Labels</div>
        <div class="label-create-row">
            <input type="text" class="label-create-input" placeholder="New label..." data-action="create-issue-label-key">
            <button class="btn btn-small" data-action="create-label-for-create-issue">Add</button>
        </div>
        ${n.length===0?t?`<div class="dropdown-option dropdown-option-error" style="pointer-events: none"><span>Couldn't load labels</span></div>`:'<div class="dropdown-option" style="opacity: 0.5; pointer-events: none"><span>No labels available</span></div>':""}
        ${n.map(i=>{const s=Ot.includes(i.id);return`
                <button class="dropdown-option label-toggle ${s?"selected":""}" data-action="toggle-create-issue-label" data-label-id="${m(i.id)}">
                    <span class="label-check">${s?"✓":""}</span>
                    <span class="issue-label" style="background: ${ae(i.color)}20; color: ${ae(i.color)}">${u(i.name)}</span>
                </button>
            `}).join("")}
    `}function sE(e){const t=Ot.indexOf(e);t>=0?Ot.splice(t,1):Ot.push(e),Wl(),ir();const n=document.querySelector('.inline-dropdown[data-dropdown-type="create-labels"]');n&&td(n)}async function ag(){const e=C();if(!e)return;const t=document.querySelector('.inline-dropdown[data-dropdown-type="create-labels"]'),n=t==null?void 0:t.querySelector(".label-create-input");if(!n)return;const i=n.value.trim();if(i){n.disabled=!0;try{const s=await h.createLabel(e.id,{name:i}),o=await h.getLabels(e.id);js(o),s!=null&&s.id&&!Ot.includes(s.id)&&(Ot.push(s.id),Wl()),ir(),t&&td(t),n.value=""}catch(s){I("create label",s)}finally{n.disabled=!1,n.focus()}}}async function Di(e,t,n){var r;Qt();const i=lE(e,t,n),s=uE(e,t),o=(r=gc(e))==null?void 0:r[t],a=lg(e,t,()=>n);a&&nd(e,t,{focus:!0});try{const l={};l[t]=n;const c=await h.updateIssue(e,l);if(!c||!c.id)throw new Error("Invalid response from server");if(ro(c),rg(e,t,i)){const d={...c,...dE(e,t)};pE(e,{issue:d,myIssue:d,detail:d}),Ca(d),nd(e,t,{focus:!a})}}catch(l){if(I("update issue",l),rg(e,t,i)){lg(e,t,(d,p)=>d[t]===n?s[p]:d[t]);const c=gc(e);c&&c[t]===n&&Ca({...c,[t]:o}),nd(e,t,{focus:!1})}return}finally{cE(e,t,i)}if(k("Issue updated","success"),t==="status")try{const l=Z();if(l){const d=(await h.getSprints(l)).find(p=>p.status==="active");id(d||null)}}catch{}}const oE=new Set(["sprint_id","status","priority","assignee_id","estimate","issue_type"]),bn=new Map;function aE(e){const t=e&&bn.get(e.id);if(!(t!=null&&t.size))return e;const n={...e};return t.forEach((i,s)=>{n[s]=i.value}),n}let rE=0;function lE(e,t,n){const i=++rE;return bn.has(e)||bn.set(e,new Map),bn.get(e).set(t,{seq:i,value:n}),i}function rg(e,t,n){var i,s;return((s=(i=bn.get(e))==null?void 0:i.get(t))==null?void 0:s.seq)===n}function cE(e,t,n){var s;const i=bn.get(e);((s=i==null?void 0:i.get(t))==null?void 0:s.seq)===n&&(i.delete(t),i.size===0&&bn.delete(e))}function dE(e,t){var i;const n={};return(i=bn.get(e))==null||i.forEach((s,o)=>{o!==t&&(n[o]=s.value)}),n}function uE(e,t){var i,s,o;const n=he();return{issue:(i=ne().find(a=>a.id===e))==null?void 0:i[t],myIssue:(s=We().find(a=>a.id===e))==null?void 0:s[t],detail:(n==null?void 0:n.id)===e?n[t]:void 0,extra:(o=nn(e))==null?void 0:o[t]}}function lg(e,t,n){const i=(c,d)=>({...c,[t]:n(c,d)});let s=!1;const o=ne();o.some(c=>c.id===e)&&(s=!0,nt(o.map(c=>c.id===e?i(c,"issue"):c)));const a=We();a.some(c=>c.id===e)&&(s=!0,Yn(a.map(c=>c.id===e?i(c,"myIssue"):c)));const r=he();(r==null?void 0:r.id)===e&&(s=!0,bi(i(r,"detail")));const l=nn(e);return l&&(s=!0,Bi.set(i(l,"extra"))),s}function pE(e,t){var s;const n=ne();t.issue&&n.some(o=>o.id===e)&&nt(n.map(o=>o.id===e?t.issue:o));const i=We();t.myIssue&&i.some(o=>o.id===e)&&Yn(i.map(o=>o.id===e?t.myIssue:o)),t.detail&&((s=he())==null?void 0:s.id)===e&&bi(t.detail),t.issue&&nn(e)&&Bi.set(t.issue)}function mE(e){return e==="estimate"||J_[Ja()]===e}function fE(e,t,n,{focus:i}){var d;const s=nr(e);if(!s||!s.parentNode||!n)return;const o=s.contains(document.activeElement);if(s.closest("#issues-list")&&!s.closest(".view.hidden")&&mE(t)&&ne().some(p=>p.id===e))vt();else if(t==="status"&&s.closest("#my-issues-list"))Qn();else{const p=s.classList.contains("keyboard-selected");s.outerHTML=ti(n),p&&((d=nr(e))==null||d.classList.add("keyboard-selected"))}if(!i&&!o)return;const r=nr(e),l=tE[t],c=l&&(r==null?void 0:r.querySelector(`[data-dropdown-type="${l}"]`));c&&c.focus({preventScroll:!0})}function nd(e,t,{focus:n}){const i=ne().find(o=>o.id===e)||We().find(o=>o.id===e)||nn(e);i&&Ca(i),fE(e,t,i,{focus:n});const s=he();(s==null?void 0:s.id)===e&&oE.has(t)&&gE(t,s)}function gE(e,t){const n=document.getElementById("issue-detail-view");if(!n||n.classList.contains("hidden"))return;let i=e;e==="assignee_id"&&(i="assignee"),e==="sprint_id"&&(i="sprint"),e==="issue_type"&&(i="type");const s=n.querySelector(`.property-row[data-field="${i}"]`);if(!s)return;const o=s.querySelector(".property-value");if(o){if(e==="status")o.innerHTML=`
            ${ct(t.status)}
            <span>${ze(t.status)}</span>
        `;else if(e==="priority")o.innerHTML=`
            ${bt(t.priority)}
            <span>${Me(t.priority)}</span>
        `;else if(e==="issue_type")o.innerHTML=`
            <span class="issue-type-badge type-${t.issue_type||"task"}">${tt(t.issue_type)}</span>
        `;else if(e==="assignee_id"){const a=t.assignee_id?Pt(t.assignee_id):null,r=a?_t(a):null;o.innerHTML=r?`${$t(a,"avatar-small")}<span>${u(r)}</span>`:'<span class="text-muted">Unassigned</span>'}else if(e==="sprint_id"){const a=qw(),r=t.sprint_id&&a?a.find(l=>l.id===t.sprint_id):null;o.innerHTML=`
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
            <span>${r?u(r.name):'<span class="text-muted">No Sprint</span>'}</span>
        `}else e==="estimate"&&(o.innerHTML=`
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            <span>${wi(t.estimate,t.project_id)}</span>
        `);o.classList.add("updated"),setTimeout(()=>o.classList.remove("updated"),500),o==null||o.focus()}}se({"update-issue-field":(e,t)=>{e.type==="keydown"&&e.preventDefault();const n=t.value==="__null__"?null:t.value,i=t.field;i==="estimate"?Di(t.issueId,i,n==="null"?null:Number(n)):Di(t.issueId,i,n)},"toggle-issue-label":(e,t,n)=>{e.type==="keydown"&&e.preventDefault(),iE(t.issueId,t.labelId,n)},"create-label-from-dropdown":(e,t)=>{og(t.issueId)},"toggle-create-issue-label":(e,t)=>{sE(t.labelId)},"create-label-for-create-issue":()=>{ag()},"label-create-key":(e,t)=>{e.key==="Enter"&&(e.preventDefault(),og(t.issueId))},"create-issue-label-key":e=>{e.key==="Enter"&&(e.preventDefault(),ag())}});function sr(e){const n=document.getElementById(e).querySelector(".multi-select-options"),i=!n.classList.contains("hidden");document.querySelectorAll(".multi-select-options").forEach(s=>{s.classList.add("hidden")}),i||(n.classList.remove("hidden"),setTimeout(()=>{document.addEventListener("click",cg)},0))}function cg(e){e.target.closest(".multi-select-dropdown")||(document.querySelectorAll(".multi-select-options").forEach(t=>{t.classList.add("hidden")}),document.removeEventListener("click",cg))}function hE(){const e=document.getElementById("filter-menu-dropdown"),t=document.getElementById("display-menu-dropdown");if(!e)return;t&&!t.classList.contains("hidden")&&t.classList.add("hidden"),!e.classList.contains("hidden")?(e.classList.add("hidden"),document.removeEventListener("click",Mi)):(e.classList.remove("hidden"),e.classList.remove("show-options"),Ye(),st(tm()),setTimeout(()=>{document.addEventListener("click",Mi)},0))}function vE(){const e=document.getElementById("display-menu-dropdown"),t=document.getElementById("filter-menu-dropdown");if(!e)return;t&&!t.classList.contains("hidden")&&t.classList.add("hidden"),!e.classList.contains("hidden")?(e.classList.add("hidden"),document.removeEventListener("click",Mi)):(e.classList.remove("hidden"),IE(),setTimeout(()=>{document.addEventListener("click",Mi)},0))}function Mi(e){const t=document.getElementById("filter-menu-dropdown"),n=document.getElementById("display-menu-dropdown"),i=e.composedPath(),s=document.querySelector(".filter-menu-container"),o=document.querySelector(".display-menu-container"),a=s&&i.includes(s),r=o&&i.includes(o);!a&&!r&&(t&&t.classList.add("hidden"),n&&n.classList.add("hidden"),document.removeEventListener("click",Mi))}function Ri(){const e=document.getElementById("filter-menu-dropdown"),t=document.getElementById("display-menu-dropdown");e&&e.classList.add("hidden"),t&&t.classList.add("hidden"),document.removeEventListener("click",Mi)}function Ye(){const e=document.getElementById("filter-menu-categories");if(!e)return;const t=Z();e.innerHTML=Gf.map(n=>{const i=Vf(n.key),s=tm()===n.key,o=n.key==="sprint"&&!t;return`
            <div class="filter-menu-category ${s?"active":""} ${o?"disabled":""}"
                 data-action="show-filter-category" data-category="${m(n.key)}" tabindex="-1">
                <span>${n.label}</span>
                ${i>0?`<span class="filter-menu-category-count">${i}</span>`:""}
                <span class="filter-menu-category-arrow">→</span>
            </div>
        `}).join("")}function st(e){Lw(e),Ye();const t=document.getElementById("filter-menu-options");if(!t)return;switch(e){case"status":yE(t);break;case"priority":wE(t);break;case"type":$E(t);break;case"assignee":kE(t);break;case"sprint":_E(t);break;case"labels":EE(t);break;case"exclude_labels":xE(t);break}const n=t.querySelector(".filter-options-header");if(n){const i=document.createElement("button");i.type="button",i.className="filter-options-back",i.dataset.action="filter-menu-back",i.setAttribute("aria-label","Back to filter categories"),i.textContent="←",n.prepend(i)}}function bE(){const e=document.getElementById("filter-menu-dropdown");e&&e.classList.remove("show-options"),Ye()}function yE(e){const t=vn(),n=[{value:"backlog",label:"Backlog",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-backlog"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>'},{value:"todo",label:"Todo",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-todo"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>'},{value:"in_progress",label:"In Progress",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-in-progress"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 0 12" fill="currentColor"/></svg>'},{value:"in_review",label:"In Review",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-in-review"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 6 6 6 6 0 0 1-6 6" fill="currentColor"/></svg>'},{value:"done",label:"Done",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-done"><circle cx="8" cy="8" r="6" fill="currentColor"/><path d="M5 8l2 2 4-4" stroke="var(--bg-primary)" stroke-width="1.5" fill="none"/></svg>'},{value:"canceled",label:"Canceled",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-canceled"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" stroke-width="1.5"/></svg>'}],i=Ci(t);let s=`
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
        `}),e.innerHTML=s}function wE(e){const t=Zn(),n=[{value:"urgent",label:"Urgent",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="priority-urgent"><rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor"/><text x="8" y="11.5" text-anchor="middle" fill="var(--bg-primary)" font-size="10" font-weight="bold">!</text></svg>'},{value:"high",label:"High",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-high"><rect x="1" y="3" width="3" height="12" rx="1"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"medium",label:"Medium",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-medium"><rect x="1" y="6" width="3" height="9" rx="1" opacity="0.3"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"low",label:"Low",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-low"><rect x="1" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="6" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"no_priority",label:"No Priority",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="priority-none"><line x1="3" y1="8" x2="13" y2="8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/><line x1="3" y1="11" x2="13" y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/></svg>'}];let i=`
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
        `}),e.innerHTML=i}function $E(e){const t=document.getElementById("issue-type-filter"),n=(t==null?void 0:t.value)||"",i=[{value:"",label:"All Types"},{value:"task",label:"Task"},{value:"bug",label:"Bug"},{value:"feature",label:"Feature"},{value:"chore",label:"Chore"},{value:"docs",label:"Docs"},{value:"tech_debt",label:"Tech Debt"},{value:"refactor",label:"Refactor"},{value:"epic",label:"Epic"}];let s=`
        <div class="filter-options-header">
            <span class="filter-options-title">Type</span>
            ${n?'<button class="filter-options-clear" data-action="set-type-filter" data-value="">Clear</button>':""}
        </div>
    `;i.forEach(o=>{s+=`
            <label class="filter-option" data-action="set-type-filter" data-value="${m(o.value)}">
                <input type="radio" name="type-filter-radio" value="${o.value}" ${n===o.value?"checked":""}>
                <span class="filter-option-label">${o.label}</span>
            </label>
        `}),e.innerHTML=s}function kE(e){const t=document.getElementById("assignee-filter"),n=(t==null?void 0:t.value)||"";let i=`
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
    `;Vs({keepId:n||null}).forEach(({assignee:s,indent:o})=>{i+=`
            <label class="filter-option" data-action="set-assignee-filter" data-value="${m(s.id)}">
                <input type="radio" name="assignee-filter-radio" value="${m(s.id)}" ${n===s.id?"checked":""}>
                <span class="filter-option-label">${Ta(s,o)}</span>
            </label>
        `}),e.innerHTML=i}function _E(e){if(!Z()){e.innerHTML=`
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
        `}),e.innerHTML=o}function EE(e){const t=Xn(),n=document.getElementById("label-filter-dropdown"),i=(n==null?void 0:n.querySelectorAll('.multi-select-option input[type="checkbox"]'))||[];let s=`
        <div class="filter-options-header">
            <span class="filter-options-title">Labels</span>
            ${t.length>0?'<button class="filter-options-clear" data-action="clear-label-filter-new">Clear</button>':""}
        </div>
    `;i.length===0?s+='<div class="filter-options-empty">No labels available</div>':i.forEach(o=>{const a=o.closest("label"),r=a==null?void 0:a.querySelector(".label-name"),l=a==null?void 0:a.querySelector(".label-badge"),c=(r==null?void 0:r.textContent)||"Label",d=(l==null?void 0:l.style.background)||"#6366f1";s+=`
                <label class="filter-option">
                    <input type="checkbox" value="${m(o.value)}" ${t.includes(o.value)?"checked":""} data-action="toggle-label-option" data-filter-value="${m(o.value)}">
                    <span class="filter-option-icon" style="width: 12px; height: 12px; border-radius: 3px; background: ${ae(d)};"></span>
                    <span class="filter-option-label">${u(c)}</span>
                </label>
            `}),e.innerHTML=s}function xE(e){const t=Jn(),n=document.getElementById("exclude-label-filter-dropdown"),i=(n==null?void 0:n.querySelectorAll('.multi-select-option input[type="checkbox"]'))||[];let s=`
        <div class="filter-options-header">
            <span class="filter-options-title">Exclude Labels</span>
            ${t.length>0?'<button class="filter-options-clear" data-action="clear-exclude-label-filter-new">Clear</button>':""}
        </div>
    `;i.length===0?s+='<div class="filter-options-empty">No labels available</div>':i.forEach(o=>{const a=o.closest("label"),r=a==null?void 0:a.querySelector(".label-name"),l=a==null?void 0:a.querySelector(".label-badge"),c=(r==null?void 0:r.textContent)||"Label",d=(l==null?void 0:l.style.background)||"#6366f1";s+=`
                <label class="filter-option">
                    <input type="checkbox" value="${m(o.value)}" ${t.includes(o.value)?"checked":""} data-action="toggle-exclude-label-option" data-filter-value="${m(o.value)}">
                    <span class="filter-option-icon" style="width: 12px; height: 12px; border-radius: 3px; background: ${ae(d)};"></span>
                    <span class="filter-option-label">${u(c)}</span>
                </label>
            `}),e.innerHTML=s}function IE(){const e=document.getElementById("display-menu-dropdown");if(!e)return;const t=document.getElementById("sort-by-select"),n=document.getElementById("group-by-select"),i=(t==null?void 0:t.value)||"created-desc",s=(n==null?void 0:n.value)||"",o=[{value:"created-desc",label:"Newest"},{value:"created-asc",label:"Oldest"},{value:"updated-desc",label:"Recently Updated"},{value:"updated-asc",label:"Least Recently Updated"},{value:"priority-asc",label:"Priority ↑"},{value:"priority-desc",label:"Priority ↓"},{value:"title-asc",label:"Title A-Z"},{value:"title-desc",label:"Title Z-A"},{value:"random",label:"Random"}],a=[{value:"",label:"No grouping"},{value:"status",label:"Status"},{value:"priority",label:"Priority"},{value:"type",label:"Type"},{value:"assignee",label:"Assignee"},{value:"sprint",label:"Sprint"}];let r=`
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
    `;e.innerHTML=r}function Qe(){const e=document.getElementById("filter-chips-row");if(!e)return;const t=[],n=vn();if(n.length>0){const d=Ci(n),p=d==="open"?"Open":d==="closed"?"Closed":n.map(f=>ze(f)).join(", ");t.push({category:"status",label:"Status",value:p,clearAction:"clear-status-filter-new"})}const i=Zn();if(i.length>0){const d=i.map(p=>Me(p)).join(", ");t.push({category:"priority",label:"Priority",value:d,clearAction:"clear-priority-filter-new"})}const s=document.getElementById("issue-type-filter");if(s!=null&&s.value){const d=s.options[s.selectedIndex];t.push({category:"type",label:"Type",value:d?d.text:s.value,clearAction:"clear-type-filter"})}const o=document.getElementById("assignee-filter");if(o!=null&&o.value){let d;o.value==="me"?d="Me":o.value==="unassigned"?d="Unassigned":d=_t(Pt(o.value))||"Unknown",t.push({category:"assignee",label:"Assignee",value:d,clearAction:"clear-assignee-filter"})}const a=document.getElementById("sprint-filter");if(a!=null&&a.value){const d=a.options[a.selectedIndex];t.push({category:"sprint",label:"Sprint",value:(d==null?void 0:d.text)||a.value,clearAction:"clear-sprint-filter"})}const r=Xn();if(r.length>0){const d=document.getElementById("label-filter-dropdown"),p=r.map(f=>{var y;const g=d==null?void 0:d.querySelector(`input[value="${f}"]`),b=(y=g==null?void 0:g.closest("label"))==null?void 0:y.querySelector(".label-name");return(b==null?void 0:b.textContent)||"Label"}).join(", ");t.push({category:"labels",label:"Labels",value:p,clearAction:"clear-label-filter-new"})}const l=Jn();if(l.length>0){const d=document.getElementById("exclude-label-filter-dropdown"),p=l.map(f=>{var y;const g=d==null?void 0:d.querySelector(`input[value="${f}"]`),b=(y=g==null?void 0:g.closest("label"))==null?void 0:y.querySelector(".label-name");return(b==null?void 0:b.textContent)||"Label"}).join(", ");t.push({category:"labels",label:"Excluded Labels",value:p,clearAction:"clear-exclude-label-filter-new"})}if(t.length===0){e.classList.add("hidden"),e.innerHTML="";return}e.classList.remove("hidden");let c=t.map(d=>`
        <span class="filter-chip" title="${m(d.label)}: ${m(d.value)}">
            <span class="filter-chip-label">${d.label}:</span>
            <span class="filter-chip-value">${u(d.value)}</span>
            <button class="filter-chip-remove" data-action="${d.clearAction}" title="Remove filter">×</button>
        </span>
    `).join("");t.length>1&&(c+='<button class="filter-chips-clear-all" data-action="clear-all-filters">Clear all</button>'),e.innerHTML=c}function Ze(){const e=document.getElementById("filter-count-badge");if(!e)return;const t=Jc();t===0?e.classList.add("hidden"):(e.textContent=t,e.classList.remove("hidden"))}async function dg(){const e=document.getElementById("sprint-filter");if(!e)return;const t=Z(),n=e.value;if(!t){e.innerHTML='<option value="">All Sprints</option>',e.value="",id(null);return}let i=`
        <option value="">All Sprints</option>
        <option value="no_sprint">No Sprint</option>
    `;try{const s=await h.getSprints(t),o=s.find(a=>a.status==="active");o&&(i+=`<option value="current">Current Sprint (${u(o.name)})</option>`),Sf(t,o==null?void 0:o.id),id(o||null),s.forEach(a=>{const r=a.status==="active"?" (Active)":a.status==="completed"?" (Done)":"";i+=`<option value="${a.id}">${u(a.name)}${r}</option>`})}catch(s){console.error("Failed to load sprints:",s)}e.innerHTML=i,n&&Array.from(e.options).some(o=>o.value===n)&&(e.value=n)}function id(e){const t=document.getElementById("sprint-budget-bar");if(!t)return;if(!e){t.classList.add("hidden");return}const n=e.points_spent||0,i=e.budget;if(i==null){t.classList.remove("hidden","arrears"),t.innerHTML=`
            <span class="budget-label">${u(e.name)}</span>
            <span class="budget-text">${n} points spent (no budget)</span>
        `;return}const s=i>0?Math.min(n/i*100,100):0,o=n>i,a=s>=80&&!o,r=o?"budget-over":a?"budget-warning":"";t.classList.remove("hidden"),t.classList.toggle("arrears",o),t.innerHTML=`
        <span class="budget-label">${u(e.name)}</span>
        <div class="budget-progress">
            <div class="budget-progress-fill ${r}" style="width: ${s}%"></div>
        </div>
        <span class="budget-text">${n} / ${i} points</span>
        ${o?'<span class="arrears-badge">In Arrears</span>':""}
    `}function SE(){const e=document.getElementById("issues-list");e.innerHTML=Array(5).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge"></div>
                </div>
            </div>
        </div>
    `).join("")}let ug=!1;mt(e=>{if(e!=="currentProject"||B()!=="issues"||ug)return;const t=document.getElementById("sprint-filter");t&&(t.value=""),Promise.all([dg(),Qf()]).then(()=>{const n=document.getElementById("label-filter-dropdown");n==null||n.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=!1});const i=document.getElementById("exclude-label-filter-dropdown");i==null||i.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=!1}),er(),tr(),lt(),Qe(),Ze()}).catch(n=>{console.error("Failed to update filters on project switch:",n),lt(),Qe(),Ze()})});function TE(){Z_(e=>{ug=e})}function or(){Wf(),lt(),Qe(),Ze()}function ar(){const e=document.getElementById("status-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),or()}function sd(){Yf(),lt(),Qe(),Ze()}function od(){const e=document.getElementById("priority-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),sd()}function ad(){er(),lt(),Qe(),Ze()}function rr(){const e=document.getElementById("label-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),ad()}function rd(){tr(),lt(),Qe(),Ze()}function lr(){const e=document.getElementById("exclude-label-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),rd()}function LE(e){return e.replace(/\\/g,"\\\\").replace(/"/g,'\\"')}function pg(e,t){if(e.length===0)return[];const n=document.getElementById(t);return e.map(i=>{var s,o,a;return(a=(o=(s=n==null?void 0:n.querySelector(`input[value="${LE(i)}"]`))==null?void 0:s.closest("label"))==null?void 0:o.querySelector(".label-name"))==null?void 0:a.textContent}).filter(Boolean)}let lo=0;function co(e){const t=document.getElementById("issues-hidden-closed-hint");if(t){if(!e){t.classList.add("hidden"),t.innerHTML="";return}t.innerHTML=`<span>${e} closed match${e===1?"":"es"} hidden by the Open filter</span> · <button type="button" class="btn-link" data-action="show-all-statuses">Show all statuses</button>`,t.classList.remove("hidden")}}function mg(){var t,n,i,s,o,a;const e=new URLSearchParams(window.location.search);return JSON.stringify({team:((t=C())==null?void 0:t.id)||"",project:Z()||"",status:[...vn()].sort(),priority:[...Zn()].sort(),assignee:((n=document.getElementById("assignee-filter"))==null?void 0:n.value)||"",type:((i=document.getElementById("issue-type-filter"))==null?void 0:i.value)||"",sort:((s=document.getElementById("sort-by-select"))==null?void 0:s.value)||"",sprint:e.get("sprint")||"",label:e.getAll("label").sort(),excludeLabel:e.getAll("exclude_label").sort(),search:((a=(o=document.getElementById("issue-search"))==null?void 0:o.value)==null?void 0:a.trim())||""})}let yn=null;function AE(){document.querySelectorAll("#issues-list .keyboard-selected").forEach(e=>e.classList.remove("keyboard-selected"))}function ji(e){var t;(t=document.getElementById("issues-list"))==null||t.classList.toggle("is-refreshing",!!e)}function fg(e,t){ji(!1),Ba(e),nt(t),B()==="issues"&&Mt(t),vt(),yn=e,co(P$(e).hiddenClosed||0)}function CE(e,t,{loading:n}){Ba(null),nt(t),B()==="issues"&&Mt(t),vt(),ji(n),yn=e,co(0)}function gg(){Ba(null),yn=null,ji(!1),SE(),co(0)}function BE(){const e=document.getElementById("issues-list");co(0),e!=null&&e.querySelector(".issue-row")?ji(!0):gg()}function DE(){const e=U$(mg()),t=e?Fm(e):null;return t?(On(-1),fg(e,t),!0):(gg(),!1)}function ME(e,t,n,i=()=>!0){if(!Array.isArray(t))return t;const s=new Map(e.map(c=>[c.id,c])),o=new Set(t.map(c=>c.id)),a=new Set(t.filter(c=>!n.has(c.id)).map(c=>c.title)),r=e.filter(c=>!n.has(c.id)&&!o.has(c.id)&&!(c._isOptimistic&&a.has(c.title))&&(c._isOptimistic||i(c))),l=[];for(const c of t){const d=s.get(c.id);if(!d&&n.has(c.id))continue;const p=d&&Um(d.updated_at,c.updated_at)?d:c;l.push(aE(p))}return r.length?[...r,...l]:l}async function Ht(){var E,$,w,_,L,q,H;On(-1),AE();const e=++lo;if(!C())return;const t=Z()||"",n=vn(),i=Zn(),s=(E=document.getElementById("assignee-filter"))==null?void 0:E.value,o=(w=($=document.getElementById("issue-search"))==null?void 0:$.value)==null?void 0:w.trim();if(!t&&oe().length===0){yn=null,document.getElementById("issues-list").innerHTML=Q({icon:W.projects,heading:"No projects yet",description:"Create a project first to add issues",cta:{label:"Create project",action:"showCreateProjectModal"}});return}const a=mg(),r={limit:1e3},l=((_=document.getElementById("sort-by-select"))==null?void 0:_.value)||"created-desc",[c,d]=l.includes("-")?l.split("-"):[l,null];r.sort_by=c,d&&(r.order=d),n.length>0&&(r.status=n),i.length>0&&(r.priority=i),s&&(s==="me"?r.assignee_id=(L=re())==null?void 0:L.id:r.assignee_id=s);const p=(q=document.getElementById("sprint-filter"))==null?void 0:q.value;if(p)if(p==="current"){if(t){const j=E_(t);if(j!==void 0)j&&(r.sprint_id=j);else try{const Y=(await h.getSprints(t)).find(A=>A.status==="active");Sf(t,Y==null?void 0:Y.id),Y&&(r.sprint_id=Y.id)}catch(J){console.error("Failed to resolve current sprint:",J)}}}else r.sprint_id=p;const f=(H=document.getElementById("issue-type-filter"))==null?void 0:H.value;f&&(r.issue_type=f),o&&o.length>=1?r.search=o:r.fields="list";let g=!1,b=!1,y=null;try{const j=pg(Xn(),"label-filter-dropdown");j.length>0&&(r.label=j,r.label_match="any");const J=pg(Jn(),"exclude-label-filter-dropdown");J.length>0&&(r.exclude_label=J),t&&(r.project_id=t);const Y=t||`team:${C().id}`;y=Om({...r,scope:Y});const A=Fm(y);if(A)g=!0,yn===y&&F$()===y&&Km(ne(),A)||fg(y,A);else{const G=Y$({...r,scope:Y});G&&(G.complete||G.rows.length>0)?(b=!0,CE(y,G.rows,{loading:!G.complete})):BE()}const U=G=>t?h.getIssues(G):oe().length>0?h.getTeamIssues(C().id,G):Promise.resolve(void 0),x=r.search&&Ci(n)==="open"?U({...r,status:Xc}).then(G=>Array.isArray(G)?G.length:0).catch(G=>(console.error("Failed to count closed search matches:",G),0)):Promise.resolve(0),D=new Set(ne().map(G=>G.id)),R=await U(r);if(Gm(y,R),e!==lo)return;zm(a,y);const pe=(g||b)&&yn===y,Pe=pe?ME(ne(),R,D,Qm(r)):R,dt=pe&&Km(ne(),Pe);Ba(y),nt(Pe),B()==="issues"&&Mt(Array.isArray(Pe)?Pe.filter(G=>!G._isOptimistic):Pe);const qe=[...new Set(Pe.map(G=>G.project_id).filter(Boolean))],Je=Object.keys(Wa()).length;if(await If(qe),e!==lo)return;const dn=Object.keys(Wa()).length!==Je;(!dt||dn)&&vt(),yn=y,ji(!1);const S=await x;if(N$(y,{hiddenClosed:S}),e!==lo)return;co(S)}catch(j){if(e!==lo)return;ji(!1);const J=(j==null?void 0:j.status)===403||(j==null?void 0:j.status)===404;if(g&&!J){I("refresh issues",j);return}J&&y&&O$(y),yn=null;const Y=document.getElementById("issues-list");Y&&(Y.innerHTML=Q({icon:W.issues,heading:"Failed to load issues",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-issues"},variant:"error"})),I("load issues",j)}}function RE(){clearTimeout(Mw()),Rw(setTimeout(()=>{Ht()},300))}function lt(){Kf(),Ht()}async function hg(){if(Kf(),Ja()==="sprint"){const e=ne(),t=[...new Set(e.map(n=>n.project_id))];await If(t)}vt()}function jE(){Qe(),Ze()}function PE(e){const t=e==="open"?Ns:e==="closed"?Xc:[],n=document.getElementById("status-filter-dropdown");if(!n)return;n.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=t.includes(s.value)}),or(),Ye(),st("status")}function qE(e,t){const n=document.getElementById("status-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,or()),Ye(),st("status")}function NE(){ar(),Ye(),st("status"),Qe(),Ze()}function OE(e,t){const n=document.getElementById("priority-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,sd()),Ye(),st("priority")}function HE(){od(),Ye(),st("priority"),Qe(),Ze()}function vg(e){const t=document.getElementById("issue-type-filter");t&&(t.value=e,lt()),Ye(),st("type"),Qe(),Ze(),Ri()}function FE(){vg("")}function bg(e){const t=document.getElementById("assignee-filter");t&&(t.value=e,lt()),Ye(),st("assignee"),Qe(),Ze(),Ri()}function UE(){bg("")}function yg(e){const t=document.getElementById("sprint-filter");t&&(t.value=e,lt()),Ye(),st("sprint"),Qe(),Ze(),Ri()}function GE(){yg("")}function zE(e,t){const n=document.getElementById("label-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,ad()),Ye(),st("labels")}function VE(){rr(),Ye(),st("labels"),Qe(),Ze()}function KE(e,t){const n=document.getElementById("exclude-label-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,rd()),Ye(),st("exclude_labels")}function WE(){lr(),Ye(),st("exclude_labels"),Qe(),Ze()}function YE(e){const t=document.getElementById("sort-by-select");t&&(t.value=e,Ht()),Ri()}function QE(e){const t=document.getElementById("group-by-select");t&&(t.value=e,hg()),Ri()}function ZE(){ar(),od();const e=document.getElementById("issue-type-filter");e&&(e.value="");const t=document.getElementById("assignee-filter");t&&(t.value="");const n=document.getElementById("sprint-filter");n&&(n.value="");const i=document.getElementById("issue-search");i&&(i.value=""),rr(),lr(),lt(),Qe(),Ze()}se({"update-label-filter":()=>ad(),"clear-label-filter":()=>rr(),"update-exclude-label-filter":()=>rd(),"clear-exclude-label-filter":()=>lr(),"show-filter-category":(e,t)=>{var n,i;st(t.category),(n=document.getElementById("filter-menu-dropdown"))==null||n.classList.add("show-options"),(i=document.querySelector("#filter-menu-options .filter-options-back"))==null||i.focus()},"filter-menu-back":()=>{bE();const e=document.getElementById("filter-menu-categories"),t=(e==null?void 0:e.querySelector(".filter-menu-category.active"))||(e==null?void 0:e.querySelector(".filter-menu-category"));t==null||t.focus()},"clear-status-filter-new":()=>NE(),"set-status-preset":(e,t)=>PE(t.value),"show-all-statuses":()=>ar(),"toggle-status-option":(e,t)=>qE(t.filterValue,e),"clear-priority-filter-new":()=>HE(),"toggle-priority-option":(e,t)=>OE(t.filterValue,e),"set-type-filter":(e,t)=>vg(t.value),"clear-type-filter":()=>FE(),"set-assignee-filter":(e,t)=>bg(t.value),"clear-assignee-filter":()=>UE(),"set-sprint-filter":(e,t)=>yg(t.value),"clear-sprint-filter":()=>GE(),"clear-label-filter-new":()=>VE(),"toggle-label-option":(e,t)=>zE(t.filterValue,e),"clear-exclude-label-filter-new":()=>WE(),"toggle-exclude-label-option":(e,t)=>KE(t.filterValue,e),"set-sort":(e,t)=>YE(t.value),"set-group-by":(e,t)=>QE(t.value),"clear-all-filters":()=>ZE(),"retry-load-issues":()=>Ht()});const wg=["task","bug","feature","chore","docs","tech_debt","refactor","epic"];function wn(e){return e.reduce((t,n)=>t+(n.estimate||0),0)}function Pi(e){const t=wn(e);return`<div class="issue-list-summary">${e.length} issues · ${t}pt</div>`}const XE=60,JE=150;let Xe=[],uo=1/0,$n=null,cr=null,po=null;const dr=new Map;let qi=null,ur=[],mo=null;const $g=e=>{var t;return`${((t=re())==null?void 0:t.id)??""}|${e}`},ex=24;function tx(){const e=typeof window.scrollY=="number"?window.scrollY:0,t=window.innerHeight||0;return Math.max(XE,Math.ceil((e+2*t)/ex))}function kn(e,t){if(e!==null&&(qi!=null&&qi.has(String(e))))return ur.push({groupKey:e,ids:t.map(i=>i.id)}),"";const n=t.slice(0,Math.max(0,uo));return uo-=n.length,n.length<t.length&&Xe.push({groupKey:e,ids:t.slice(n.length).map(i=>i.id)}),n.map(i=>ti(i)).join("")}function kg(e,t){if(t===null)return e;const n=Array.prototype.find.call(e.querySelectorAll(".issue-group"),i=>i.dataset.group===String(t));return(n==null?void 0:n.querySelector(".issue-group-content"))||null}function _g(){clearTimeout($n),$n=null,cd++,Xe=[],cr=null,mo=null,po=null}function ld(e=1/0){if(Xe.length===0)return;const t=document.getElementById("issues-list");if(!t||!(po!=null&&po.isConnected)){_g();return}const n=new Map(ne().map(s=>[s.id,s]));let i=e;for(;Xe.length>0&&i>0;){const s=Xe[0],o=s.ids.slice(0,i),a=kg(t,s.groupKey),r=o.map(l=>n.get(l)).filter(Boolean).map(l=>ti(l)).join("");a==null||a.insertAdjacentHTML("beforeend",r),i-=o.length,o.length===s.ids.length?Xe.shift():s.ids=s.ids.slice(o.length)}if(mo){const s=mo;pr(t,s.issueId)&&(mo=null,Tg(t,s))}if(Xe.length===0){clearTimeout($n),$n=null;const s=cr;cr=null,s&&!t.querySelector(".issue-row.keyboard-selected")&&Eg(s)}}const nx=e=>typeof requestAnimationFrame=="function"?requestAnimationFrame(()=>{$n=setTimeout(e,0)}):$n=setTimeout(e,16);let cd=0;function ix(){if(clearTimeout($n),Xe.length===0)return;const e=++cd;nx(function t(){e===cd&&(ld(JE),Xe.length>0&&($n=setTimeout(t,0)))})}function vt(){var d,p;const e=document.getElementById("issues-list");if(!e)return;const t=e.querySelector(".issue-row.keyboard-selected"),n=t==null?void 0:t.dataset.issueId,i=mx(e),s=f=>{var g;return((g=f==null?void 0:f.closest(".issue-group"))==null?void 0:g.dataset.group)??null},o=[[n,s(t)],[i==null?void 0:i.issueId,s(i==null?void 0:i.row)]];e.classList.add("issue-list-linear"),_g(),uo=tx();const a=ne();if(a.length===0){const f=(p=(d=document.getElementById("issue-search"))==null?void 0:d.value)==null?void 0:p.trim(),g=Jc()>0,b=f&&f.length>=2;if(g||b){const y=Jc(),E=[];b&&E.push(`search "${f}"`),g&&E.push(`${y} active filter${y>1?"s":""}`),e.innerHTML=Q({icon:W.issues,heading:"No matching issues",description:`No issues match your ${E.join(" and ")}`,cta:{label:"Clear all",action:"clear-all-filters"}})}else e.innerHTML=Q({icon:W.issues,heading:"No issues found",description:"Create your first issue to get started",cta:{label:"Create issue",action:"showCreateIssueModal"}});On(-1),uo=1/0;return}const r=Ja();qi=dr.get($g(r))||null,ur=[],r==="status"?sx(e,a):r==="priority"?ox(e,a):r==="type"?ax(e,a):r==="assignee"?rx(e,a):r==="sprint"?lx(e,a):e.innerHTML=Pi(a)+kn(null,a),uo=1/0,po=e.firstElementChild,Xe.push(...ur),ur=[];const l=qi;qi=null,l!=null&&l.size&&(e.querySelectorAll(".issue-group").forEach(f=>{l.has(f.dataset.group)&&Ig(f,!0)}),o.forEach(([f,g])=>{f&&px(f,e,g)})),i&&(pr(e,i.issueId)?Tg(e,i):Xe.length>0&&(mo=i));const c=!!n&&Array.prototype.some.call(e.querySelectorAll(".issue-row"),f=>f.dataset.issueId===n);n&&Xe.length>0&&!c?cr=n:Eg(n),ix()}function Eg(e){const t=nm();if(t<0)return;const n=document.querySelectorAll(ya);if(n.length===0){On(-1);return}let i=e?Array.prototype.findIndex.call(n,s=>s.dataset.issueId===e):-1;i<0&&(i=Math.min(t,n.length-1)),On(i),n[i].classList.add("keyboard-selected")}function sx(e,t){const n={};Xl.forEach(s=>n[s]=[]),t.forEach(s=>{n[s.status]&&n[s.status].push(s)});let i=Pi(t);Xl.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${ct(s)}</span>
                    <span class="group-title">${ze(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${wn(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${kn(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function ox(e,t){const n={};rm.forEach(s=>n[s]=[]),t.forEach(s=>{n[s.priority]&&n[s.priority].push(s)});let i=Pi(t);rm.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${bt(s)}</span>
                    <span class="group-title">${Me(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${wn(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${kn(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function ax(e,t){const n={};wg.forEach(s=>n[s]=[]),t.forEach(s=>{const o=s.issue_type||"task";n[o]&&n[o].push(s)});let i=Pi(t);wg.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon"><span class="issue-type-badge type-${s}">${tt(s)}</span></span>
                    <span class="group-title">${tt(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${wn(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${kn(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function rx(e,t){const n={},i="__unassigned__";n[i]=[];const s=Vs({includeIdle:!0});s.forEach(({assignee:a})=>{n[a.id]=[]}),t.forEach(a=>{a.assignee_id&&n[a.assignee_id]?n[a.assignee_id].push(a):n[i].push(a)});let o=Pi(t);n[i].length>0&&(o+=`
            <div class="issue-group" data-group="${i}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${i}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg></span>
                    <span class="group-title">Unassigned</span>
                    <span class="group-count">${n[i].length}</span>
                    <span class="group-points">${wn(n[i])}pt</span>
                </div>
                <div class="issue-group-content">
                    ${kn(i,n[i])}
                </div>
            </div>
        `),s.forEach(({assignee:a})=>{const r=n[a.id];if(!r||r.length===0)return;const l=_t(a)||"Unknown",c=a.is_agent?a.parent_user_name?` (${a.parent_user_name})`:" (agent)":"";o+=`
            <div class="issue-group" data-group="${m(a.id)}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${m(a.id)}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${$t(a,"avatar-small")}</span>
                    <span class="group-title">${u(l)}${u(c)}</span>
                    <span class="group-count">${r.length}</span>
                    <span class="group-points">${wn(r)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${kn(a.id,r)}
                </div>
            </div>
        `}),e.innerHTML=o}function lx(e,t){const n="__no_sprint__",i={};i[n]=[];const s=[];t.forEach(l=>{l.sprint_id?(i[l.sprint_id]||(i[l.sprint_id]=[],s.push(l.sprint_id)),i[l.sprint_id].push(l)):i[n].push(l)});const o={active:0,planned:1,completed:2},a=Wa();s.sort((l,c)=>{const d=a[l],p=a[c],f=d?o[d.status]??3:3,g=p?o[p.status]??3:3;return f-g});let r=Pi(t);s.forEach(l=>{const c=i[l];if(c.length===0)return;const d=a[l],p=d?d.name:l,f=d?d.status==="active"?" (Active)":d.status==="completed"?" (Done)":"":"",g=l.replace(/[^a-zA-Z0-9_-]/g,"_");r+=`
            <div class="issue-group" data-group="${g}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${g}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg></span>
                    <span class="group-title">${u(p)}${f}</span>
                    <span class="group-count">${c.length}</span>
                    <span class="group-points">${wn(c)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${kn(g,c)}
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
                    <span class="group-points">${wn(i[n])}pt</span>
                </div>
                <div class="issue-group-content">
                    ${kn(n,i[n])}
                </div>
            </div>
        `),e.innerHTML=r}function xg(e,t){return Array.prototype.find.call(e.querySelectorAll(".issue-group"),n=>n.dataset.group===String(t))||null}function pr(e,t){return Array.prototype.find.call(e.querySelectorAll(".issue-row"),n=>n.dataset.issueId===t)||null}function cx(e,t){const n=kg(e,t);if(!n)return;const i=new Map(ne().map(s=>[s.id,s]));Xe=Xe.filter(s=>{if(String(s.groupKey)!==String(t))return!0;const o=s.ids.map(a=>i.get(a)).filter(Boolean).map(a=>ti(a)).join("");return n.insertAdjacentHTML("beforeend",o),!1})}function Ig(e,t){var n;e.classList.toggle("collapsed",t),(n=e.querySelector(".issue-group-header"))==null||n.setAttribute("aria-expanded",String(!t))}function dx(e,t){const n=Array.from(document.querySelectorAll(ya)),i=e.querySelector(".issue-row.keyboard-selected");if(!i)return;let s=n.indexOf(i);s<0&&(i.classList.remove("keyboard-selected"),s=n.findIndex(o=>t.compareDocumentPosition(o)&Node.DOCUMENT_POSITION_FOLLOWING&&!t.contains(o)),s<0&&(s=n.length-1),s>=0&&n[s].classList.add("keyboard-selected")),On(s)}function Sg(e,t,n){Ig(t,n);const i=$g(Ja());dr.has(i)||dr.set(i,new Set);const s=dr.get(i);n?s.add(t.dataset.group):(s.delete(t.dataset.group),cx(e,t.dataset.group)),dx(e,t)}function ux(e){const t=document.getElementById("issues-list"),n=t&&xg(t,e);n&&Sg(t,n,!n.classList.contains("collapsed"))}function px(e,t=document.getElementById("issues-list"),n=void 0){var o;if(!e||!t)return;const i=Xe.find(a=>a.ids.includes(e)),s=i?i.groupKey===null?null:xg(t,i.groupKey):(o=pr(t,e))==null?void 0:o.closest(".issue-group");s!=null&&s.classList.contains("collapsed")&&(n!==void 0&&s.dataset.group===n||Sg(t,s,!1))}function mx(e){var i;const t=document.activeElement;if(!t||t===e||!e.contains(t))return null;const n=t.closest(".issue-row");return n!=null&&n.dataset.issueId?{issueId:n.dataset.issueId,row:n,dropdownType:((i=t.dataset)==null?void 0:i.dropdownType)||null,isTitle:t.classList.contains("issue-title")}:null}function Tg(e,{issueId:t,dropdownType:n,isTitle:i}){if(e.contains(document.activeElement))return;const s=pr(e,t);if(!s)return;const o=n?s.querySelector(`[data-dropdown-type="${n}"]`):i?s.querySelector(".issue-title"):s.querySelector("a[href], button");o==null||o.focus({preventScroll:!0})}function Lg(e,t){if(!e)return"";if(!t)return u(e);const n=e.toLowerCase().indexOf(t.toLowerCase());if(n===-1)return u(e);const i=e.slice(0,n),s=e.slice(n,n+t.length),o=e.slice(n+t.length);return`${u(i)}<mark class="search-match">${u(s)}</mark>${u(o)}`}function fx(e,t,n=40){if(!e||!t)return null;const i=e.toLowerCase().indexOf(t.toLowerCase());if(i===-1)return null;const s=Math.max(0,i-n),o=Math.min(e.length,i+t.length+n),a=e.slice(s,o),r=Lg(a,t);return`${s>0?"…":""}${r}${o<e.length?"…":""}`}const gx=new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric"});function ti(e){var f,g,b;const t=e.assignee_id?Pt(e.assignee_id):null,n=t?_t(t):null,i=new Date(e.created_at),s=Number.isNaN(i.getTime())?"":gx.format(i),o=e.estimate!=null?wi(e.estimate,e.project_id):"",a=xa(e.estimate,e.project_id),r=e.sprint_id?Wa()[e.sprint_id]:null,l=r?r.name:null,c=(g=(f=document.getElementById("issue-search"))==null?void 0:f.value)==null?void 0:g.trim(),d=!!c&&((b=e.title)==null?void 0:b.toLowerCase().includes(c.toLowerCase())),p=c&&!d?fx(e.description,c):null;return`
        <div class="issue-row" data-issue-id="${m(e.id)}" data-status="${e.status}" data-priority="${e.priority}" data-issue-type="${e.issue_type||"task"}" data-project-id="${m(e.project_id)}">
            <div class="issue-row-left">
                <button class="issue-icon-btn priority-btn" data-action="show-inline-dropdown" data-dropdown-type="priority" data-issue-id="${m(e.id)}" title="Priority: ${Me(e.priority)}">
                    ${bt(e.priority)}
                </button>
                <button class="issue-icon-btn status-btn" data-action="show-inline-dropdown" data-dropdown-type="status" data-issue-id="${m(e.id)}" title="Status: ${ze(e.status)}">
                    ${ct(e.status)}
                </button>
                <span class="issue-identifier">${e.identifier}</span>
                <span class="issue-type-badge type-${e.issue_type||"task"}">${tt(e.issue_type)}</span>
                <a class="issue-title" href="/issue/${encodeURIComponent(e.identifier)}" data-action="navigate-issue" data-issue-id="${m(e.id)}">${Lg(e.title,c)}${p?` <span class="issue-search-snippet" title="Matched in description">— ${p}</span>`:""}</a>
            </div>
            <div class="issue-row-right">
                ${e.labels&&e.labels.length>0?`
                    <div class="issue-labels">
                        ${e.labels.slice(0,2).map(y=>`
                            <span class="issue-label" style="background: ${ae(y.color)}20; color: ${ae(y.color)}">${u(y.name)}</span>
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
                    ${n?$t(t,"avatar-small"):'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>'}
                </button>
            </div>
        </div>
    `}function bt(e){const t={urgent:'<svg width="16" height="16" viewBox="0 0 16 16" class="priority-urgent"><rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor"/><text x="8" y="11.5" text-anchor="middle" fill="var(--bg-primary)" font-size="10" font-weight="bold">!</text></svg>',high:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-high"><rect x="1" y="3" width="3" height="12" rx="1"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',medium:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-medium"><rect x="1" y="6" width="3" height="9" rx="1" opacity="0.3"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',low:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-low"><rect x="1" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="6" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',no_priority:'<svg width="16" height="16" viewBox="0 0 16 16" class="priority-none"><line x1="3" y1="8" x2="13" y2="8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/><line x1="3" y1="11" x2="13" y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/></svg>'};return t[e]||t.no_priority}function ct(e){const t={backlog:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-backlog"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>',todo:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-todo"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',in_progress:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-progress"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 0 12" fill="currentColor"/></svg>',in_review:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-review"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 6 6 6 6 0 0 1-6 6" fill="currentColor"/></svg>',done:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-done"><circle cx="8" cy="8" r="6" fill="currentColor"/><path d="M5 8l2 2 4-4" stroke="var(--bg-primary)" stroke-width="1.5" fill="none"/></svg>',canceled:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-canceled"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" stroke-width="1.5"/></svg>'};return t[e]||t.backlog}se({"toggle-group":(e,t)=>{if((e==null?void 0:e.type)==="keydown"){if(e.repeat)return;e.preventDefault()}ux(t.group)},"show-inline-dropdown":(e,t,n)=>{ed(e,t.dropdownType,t.issueId,n)},"navigate-issue":(e,t)=>{e.metaKey||e.ctrlKey||e.shiftKey||e.button===1||(e.preventDefault(),de(t.issueId))}});const fo=new Set(["image/png","image/jpeg","image/gif","image/webp"]),dd={file:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',clip:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',remove:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>'},go=new Map,_n=new Map;function ud(e){for(const t of e||[])t&&As.test(t.id)&&go.set(t.id,t)}function ho(e){return String(e||"").split(";")[0].trim().toLowerCase()}function Ag(e){let t=_n.get(e);return t||(t={promise:null,url:null,type:null},_n.set(e,t),t.promise=h.fetchAttachmentContent(e).then(n=>(t.type=ho(n.type),_n.get(e)===t&&fo.has(t.type)&&(t.url=URL.createObjectURL(n)),t)),t.promise.catch(()=>{_n.get(e)===t&&_n.delete(e)})),t.promise}function hx(e){const t=_n.get(e);t!=null&&t.url&&URL.revokeObjectURL(t.url),_n.delete(e)}function Cg(){for(const e of[..._n.keys()])document.querySelector(`img[data-attachment-id="${e}"]`)||hx(e)}function vx(e){return`/api/attachments/${e}/content`}function Bg(e,t){const n=document.createElement("a");return n.className="attachment-link",n.href=vx(e),n.setAttribute("data-action","open-attachment"),n.setAttribute("data-attachment-ref",e),t&&n.setAttribute("data-filename",t),n.innerHTML=dd.clip,n.append(` ${t||"Download attachment"}`),n}function bx(e,t){const n=document.createElement("span");n.className="attachment-unavailable";const i=(e==null?void 0:e.status)===410?"file no longer stored":(e==null?void 0:e.status)===404?"not found":"could not be loaded";return n.textContent=`${t||"Attachment"}: ${i}`,n}function mr(e=document){var n;const t=e.querySelectorAll("img[data-attachment-id]:not([data-attachment-state])");for(const i of t){const s=i.getAttribute("data-attachment-id");if(!As.test(s)){i.setAttribute("data-attachment-state","invalid");continue}const o=i.getAttribute("alt")||((n=go.get(s))==null?void 0:n.filename)||"",a=go.get(s);if(a&&!fo.has(ho(a.content_type))){i.replaceWith(Bg(s,a.filename||o));continue}i.setAttribute("data-attachment-state","loading"),Ag(s).then(r=>{r.url?(i.src=r.url,i.setAttribute("data-attachment-state","loaded")):i.isConnected&&i.replaceWith(Bg(s,o))},r=>{i.setAttribute("data-attachment-state","failed"),i.isConnected&&!i.closest(".attachment-thumb")&&i.replaceWith(bx(r,o))}).finally(md)}}let pd=!1;function md(){pd||(pd=!0,queueMicrotask(()=>{pd=!1,!(typeof document>"u")&&(mr(document),Cg())}))}let fd=null;function yx(){fd||typeof MutationObserver>"u"||!document.body||(fd=new MutationObserver(md),fd.observe(document.body,{childList:!0,subtree:!0}),document.addEventListener("auxclick",Px),md())}async function Dg(e,t){try{const n=await h.fetchAttachmentContent(e),i=URL.createObjectURL(n),s=document.createElement("a");s.href=i,s.download=t||"attachment",s.rel="noopener",s.style.display="none",document.body.appendChild(s),s.click(),s.remove(),setTimeout(()=>URL.revokeObjectURL(i),1e4)}catch(n){I("download attachment",n)}}let En=null;function wx(){En==null||En.disconnect(),En=null;const e=document.getElementById("modal-overlay");!e||typeof MutationObserver>"u"||(En=new MutationObserver(()=>{var t;e.classList.contains("hidden")&&(En.disconnect(),En=null,(t=document.querySelector("#modal-content .attachment-viewer"))==null||t.remove(),Cg())}),En.observe(e,{attributes:!0,attributeFilter:["class"]}))}function $x(e,t){var n,i;document.getElementById("modal-title").textContent=t||"Attachment",document.getElementById("modal-content").innerHTML=`
        <figure class="attachment-viewer">
            <img data-attachment-id="${m(e)}" alt="${m(t||"")}">
            <figcaption class="attachment-viewer-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-action="download-attachment" data-attachment-id="${m(e)}" data-filename="${m(t||"")}">Download</button>
            </figcaption>
        </figure>`,(n=document.querySelector(".modal"))==null||n.classList.add("modal-wide"),z(),wx(),(i=document.querySelector("#modal-content .attachment-viewer-actions button"))==null||i.focus(),mr(document.getElementById("modal-content"))}async function kx(e,{filename:t="",contentType:n=""}={}){if(!As.test(e||""))return;const i=go.get(e),s=t||(i==null?void 0:i.filename)||"";let o=ho(n||(i==null?void 0:i.content_type));if(!o)try{o=(await Ag(e)).type}catch(a){I("open attachment",a);return}fo.has(o)?$x(e,s):Dg(e,s)}let te=null;function gd(e){const t=Number(e)||0;return t<1024?`${t} B`:t<1024*1024?`${(t/1024).toFixed(t<10*1024?1:0)} KB`:`${(t/(1024*1024)).toFixed(1)} MB`}function _x(e,{userId:t,isAdmin:n}){return n!==!1||!!t&&e.uploader_id===t}function Ex(e,t){const n=fo.has(ho(e.content_type)),i=e.filename||"attachment",s=[gd(e.size),e.uploader_name||"Unknown",Re(e.created_at)].filter(Boolean).map(u).join(" · ");return`
        <li class="attachment-item">
            <button type="button" class="attachment-open" data-action="open-attachment" data-attachment-id="${m(e.id)}" data-filename="${m(i)}" data-content-type="${m(e.content_type||"")}" title="${n?"View":"Download"} ${m(i)}">
                <span class="attachment-thumb">${n?`<img data-attachment-id="${m(e.id)}" alt="">`:dd.file}</span>
                <span class="attachment-name">${u(i)}</span>
                <span class="attachment-meta">${s}</span>
            </button>
            ${_x(e,t)?`<button type="button" class="attachment-delete" data-action="delete-attachment" data-attachment-id="${m(e.id)}" data-filename="${m(i)}" title="Delete" aria-label="Delete ${m(i)}">${dd.remove}</button>`:""}
        </li>`}const Mg=10*1024*1024,xx=/^(image\/|video\/|audio\/|font\/)|^application\/(zip|gzip|x-gzip|x-tar|x-7z-compressed|x-rar-compressed|vnd\.rar|x-bzip2|x-xz|java-archive|vnd\.android\.package-archive|x-msdownload|wasm)$/,Ix=2*1024*1024;function Sx(e){const t=(e==null?void 0:e.name)||"file",n=ho(e==null?void 0:e.type);return!e||e.size===0&&!n?`${t} is empty or a folder`:e.size>Mg?`${t} is ${gd(e.size)}; the limit is ${gd(Mg)}`:n&&!fo.has(n)&&xx.test(n)?`${t} can't be attached: only PNG, JPEG, GIF, WebP, PDF or plain text`:null}const Tx="Drop files here, or use Add. PNG, JPEG, GIF, WebP, PDF or text, up to 10 MB.";function Rg(e,t){return e===null?'<p class="attachments-hint">Attachments could not be loaded.</p>':e.length?`<ul class="attachment-grid">${e.map(n=>Ex(n,t)).join("")}</ul>`:`<p class="attachments-hint">${Tx}</p>`}function Lx(e,t,{userId:n=null,isAdmin:i=!1}={}){te={issueId:e,attachments:t?[...t]:null,userId:n,isAdmin:i},ud(t||[]);const s=(t==null?void 0:t.length)||0;return`
        <section class="attachments${Array.isArray(t)&&!s?" is-empty":""}" id="issue-attachments" aria-label="Attachments" data-issue-id="${m(e)}">
            <div class="related-head">
                <h3 id="attachments-heading" tabindex="-1">Attachments <span class="section-count">${s||""}</span></h3>
                <label class="ticket-gate-text-btn attachments-add">
                    + Add
                    <input type="file" multiple class="sr-only" data-action="pick-attachments" data-issue-id="${m(e)}" aria-label="Attach files">
                </label>
            </div>
            <div class="attachments-status" role="status" aria-live="polite"></div>
            <div class="attachments-body">${Rg(te.attachments,{userId:n,isAdmin:i})}</div>
        </section>`}function hd(e){const t=document.getElementById("issue-attachments");return t&&te&&te.issueId===e&&t.dataset.issueId===e?t:null}function vd(e,t){var i;const n=(i=hd(e))==null?void 0:i.querySelector(".attachments-status");n&&(n.textContent=t)}function jg(e){const t=hd(e);if(!t)return;const{attachments:n,userId:i,isAdmin:s}=te;t.querySelector(".section-count").textContent=n!=null&&n.length?String(n.length):"",t.classList.toggle("is-empty",Array.isArray(n)&&n.length===0);const o=t.querySelector(".attachments-body");o.innerHTML=Rg(n,{userId:i,isAdmin:s}),mr(o)}function Ax(){if(typeof crypto<"u"&&typeof crypto.randomUUID=="function")return crypto.randomUUID();const e=crypto.getRandomValues(new Uint8Array(16));e[6]=e[6]&15|64,e[8]=e[8]&63|128;const t=[...e].map(n=>n.toString(16).padStart(2,"0")).join("");return`${t.slice(0,8)}-${t.slice(8,12)}-${t.slice(12,16)}-${t.slice(16,20)}-${t.slice(20)}`}const Cx=e=>new Promise(t=>setTimeout(t,e)),Pg={inFlightRetryMs:1e3,inFlightTries:3},qg=e=>{var t;return((t=e==null?void 0:e.detail)==null?void 0:t.error_code)==="idempotency_in_flight"};async function Bx(e,t){const n=Ax(),i=()=>h.uploadAttachment(e,t,{idempotencyKey:n});try{return await i()}catch(s){if(!(s!=null&&s.isNetworkError)||t.size>Ix)throw s}for(let s=1;;s++)try{return await i()}catch(o){if(!qg(o)||s>=Pg.inFlightTries)throw o;await Cx(Pg.inFlightRetryMs)}}async function Dx(e){try{const t=await h.getAttachments(e);return ud(t),(te==null?void 0:te.issueId)===e&&(te.attachments=[...t]),t}catch{return null}}let Ng=Promise.resolve();function Og(e,t){const n=[...t||[]],i=Ng.then(()=>Mx(e,n));return Ng=i.catch(()=>0),i}async function Mx(e,t){if(!t.length)return 0;let n=0,i=!1;for(const[s,o]of t.entries()){const a=Sx(o);if(a){k(a,"error");continue}vd(e,t.length>1?`Uploading ${o.name} (${s+1} of ${t.length})…`:`Uploading ${o.name}…`);try{const r=await Bx(e,o);n+=1,ud([r]),(te==null?void 0:te.issueId)===e&&te.attachments&&(te.attachments=[...te.attachments.filter(l=>l.id!==r.id),r])}catch(r){r!=null&&r.isNetworkError||qg(r)?(i=!0,k(`${o.name} may not have been attached; the list shows what was`,"error")):I(`attach ${o.name}`,r)}}return(te==null?void 0:te.issueId)===e&&(i||n&&te.attachments===null)&&await Dx(e),jg(e),vd(e,n?n===1?"1 file attached":`${n} files attached`:""),n&&k(n===1?"File attached":`${n} files attached`,"success"),n}async function Rx(e,t){if(!As.test(e||"")||!confirm(`Delete ${t||"this attachment"}? Comments that show it will show it as missing.`))return!1;try{await h.deleteAttachment(e)}catch(a){return I("delete attachment",a),!1}go.delete(e);const n=te==null?void 0:te.issueId,i=(te==null?void 0:te.attachments)||[],s=i.findIndex(a=>a.id===e);te!=null&&te.attachments&&(te.attachments=i.filter(a=>a.id!==e)),jg(n);const o=hd(n);if(o){const a=te.attachments||[],r=a[Math.min(Math.max(s,0),a.length-1)],l=r?o.querySelector(`.attachment-open[data-attachment-id="${r.id}"]`):(o.classList.contains("is-empty")?document.querySelector('.sidebar-actions input[data-action="pick-attachments"]'):null)||o.querySelector("#attachments-heading");l==null||l.focus(),vd(n,`${t||"Attachment"} deleted`)}return k("Attachment deleted","success"),!0}function jx(e,t,n){if(!e)return;const i=r=>{var l;return Array.from(((l=r.dataTransfer)==null?void 0:l.types)||[]).includes("Files")},s=r=>{var l;return(l=document.getElementById("issue-attachments"))==null?void 0:l.classList.toggle("is-dragover",r)};e.addEventListener("dragover",r=>{i(r)&&(r.preventDefault(),r.dataTransfer&&(r.dataTransfer.dropEffect="copy"),s(!0))},{signal:n}),e.addEventListener("dragleave",r=>{r.relatedTarget&&e.contains(r.relatedTarget)||s(!1)},{signal:n}),e.addEventListener("drop",r=>{i(r)&&(r.preventDefault(),s(!1),Og(t,r.dataTransfer.files))},{signal:n});const o=new AbortController;n==null||n.addEventListener("abort",()=>o.abort(),{once:!0});const a=()=>e.isConnected&&!e.closest(".hidden");for(const r of["dragover","drop"])document.addEventListener(r,l=>{var c,d;if(!a()){o.abort();return}!i(l)||l.defaultPrevented||e.contains(l.target)||(d=(c=l.target)==null?void 0:c.closest)!=null&&d.call(c,'input[type="file"]')||(l.preventDefault(),l.dataTransfer&&(l.dataTransfer.dropEffect="none"),r==="drop"&&s(!1))},{signal:o.signal})}const bd=(e,t)=>e.type==="click"||e.type==="keydown"&&t.tagName!=="A"&&t.tagName!=="BUTTON";function Hg(e){kx(e.dataset.attachmentId||e.dataset.attachmentRef,{filename:e.dataset.filename||e.getAttribute("alt")||"",contentType:e.dataset.contentType||""})}function Px(e){var n,i;if(e.button!==1)return;const t=(i=(n=e.target)==null?void 0:n.closest)==null?void 0:i.call(n,'[data-action="open-attachment"]');t&&(e.preventDefault(),Hg(t))}se({"open-attachment":(e,t,n)=>{bd(e,n)&&(e.preventDefault(),Hg(n))},"download-attachment":(e,t,n)=>{bd(e,n)&&Dg(t.attachmentId,t.filename)},"delete-attachment":(e,t,n)=>{bd(e,n)&&Rx(t.attachmentId,t.filename)},"pick-attachments":(e,t,n)=>{if(e.type!=="change")return;const i=[...n.files||[]];n.value="",Og(t.issueId,i)}});const Ni={check:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>',ring:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="12" cy="12" r="8"/></svg>',link:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>'};function xn(e){return!!(e&&e.attestation&&!e.attestation.approved_at)}function vo(e){return!!(e&&e.approval_mode==="gate"&&!e.attestation)}function yd(e){const t=e&&e.last_rejection;return t&&!t.superseded_at?t:null}function fr(e){return vo(e)&&!!yd(e)}function gr(e,{canAct:t=!1}={}){const n=e&&e.pending_rituals||[],i=e&&e.completed_rituals||[],s=[],o=[];for(const a of n)((xn(a)||vo(a)&&!fr(a))&&t?s:o).push(a);return{needsYou:s,waiting:o,done:i,total:n.length+i.length}}function wd(e,t,n){return e===1?t:n}function bo(e){return xn(e)?"Review":fr(e)?"Ask again for":vo(e)?"Sign off on":yd(e)?"Re-attest":"Attest"}function $d(e,t){return xn(e)?"an admin":vo(e)&&!fr(e)?"a person":t||"the assignee"}function qx(e){return e&&e.trigger==="ticket_claim"?"needed to start":"needed to close"}function Fg(e,t){return`<div class="ticket-gate-kicker">Waiting on ${u(e)}<span class="ticket-gate-when"> · ${qx(t)}</span></div>`}function Ug(e){const t=e&&e.artifact_ref;if(!t||typeof t!="string")return"";if(/^https?:\/\//i.test(t))return`<a class="ticket-gate-artifact" href="${m(t)}" target="_blank" rel="noopener noreferrer">${Ni.link}${u(t.replace(/^https?:\/\//i,""))}</a>`;const n=`/document/${encodeURIComponent(t)}`;return`<a class="ticket-gate-artifact" href="${m(n)}" data-action="open-gate-document" data-document-id="${m(t)}">${Ni.link}Linked document</a>`}function Gg(e){const t=e.attestation;return t?`
        <div class="ticket-gate-attestation">
            <div class="ticket-gate-by">${u(t.attested_by_name||"Someone")} attested ${u(Re(t.attested_at))}</div>
            ${t.note?`<div class="ticket-gate-note markdown-body">${ft(t.note)}</div>`:""}
            ${Ug(t)}
        </div>`:""}function zg(e){const t=u(e.rejected_by_name||"Someone"),n=e.rejected_at?` ${u(Re(e.rejected_at))}`:"";return`${t} sent it back${n}: “${u(e.note||"")}”`}function kd(e){const t=e&&e.last_rejection;return!t||!t.superseded_at||!xn(e)?"":`<div class="ticket-gate-earlier">Sent back before: ${zg(t)}</div>`}const Oi=(e,t)=>`data-ritual-id="${m(e.id)}" data-issue-id="${m(t)}" data-ritual-name="${m(e.name)}"`;function Nx(e,t){const n=`<button type="button" class="ticket-gate-text-btn" data-action="reject-ticket-ritual" ${Oi(e,t)}>Send back…</button>`;return xn(e)?`
            <button type="button" class="btn btn-primary" data-action="approve-ticket-ritual" ${Oi(e,t)}>Approve</button>
            ${n}`:`
        <button type="button" class="btn btn-primary" data-action="complete-ticket-ritual" ${Oi(e,t)} data-ritual-artifact="${m(e.artifact||"")}">Sign off</button>
        ${n}`}function Ox(e,t,n){return fr(e)?n?`<button type="button" class="ticket-gate-text-btn" data-action="complete-ticket-ritual" ${Oi(e,t)} data-ritual-artifact="${m(e.artifact||"")}">Sign off anyway</button>`:"":xn(e)||vo(e)?"":e.note_required||e.artifact?`<button type="button" class="ticket-gate-text-btn" data-action="attest-ticket-ritual-modal" ${Oi(e,t)} data-ritual-prompt="${m(e.prompt||"")}" data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Attest it yourself…</button>`:`<button type="button" class="ticket-gate-text-btn" data-action="attest-ticket-ritual" ${Oi(e,t)}>Attest it yourself</button>`}function Vg(e,t){if(e.length===0)return"";const[n,...i]=e,s=i.length?`, and ${i.length} more`:"";return`<div class="ticket-gate-then">${t}: ${u(bo(n).toLowerCase())} <b>${u(n.name)}</b>${s}.</div>`}function _d(e,t){const{needsYou:n,waiting:i,done:s,total:o}=e,a=(l,c,d,p)=>`<li class="${c}"><span class="ticket-gate-li-ic">${l}</span><span class="ticket-gate-li-name">${u(d)}</span><span class="ticket-gate-li-who">${u(p)}</span></li>`,r=[...s.map(l=>{var c;return a(Ni.check,"done",l.name,(c=l.attestation)!=null&&c.attested_by_name?`by ${l.attestation.attested_by_name}`:"done")}),...n.map(l=>a(Ni.ring,"you",l.name,"waiting on you")),...i.map(l=>a(Ni.ring,"",l.name,`waiting on ${$d(l,t)}`))];return`
        <details class="ticket-gate-list">
            <summary>${s.length} of ${o} ${wd(o,"ritual","rituals")} done</summary>
            <ul>${r.join("")}</ul>
        </details>`}function Hx(e,{canAct:t=!1}={}){const{needsYou:n,waiting:i}=gr(e,{canAct:t});return n[0]||i[0]||null}function Fx(e,{canAct:t=!1,assigneeName:n=null}={}){const{needsYou:i,waiting:s,total:o}=gr(e,{canAct:t});if(o===0)return"";const a=i[0]||s[0];return a?`Waiting on ${i.length?"you":$d(a,n)}: ${bo(a).toLowerCase()} ${a.name}.`:`All ${o} ${wd(o,"ritual","rituals")} done.`}function Ux(e,t,{canAct:n=!1,assigneeName:i=null}={}){const s=gr(e,{canAct:n}),{needsYou:o,waiting:a,total:r}=s;if(r===0)return"";if(o.length===0&&a.length===0)return`
            <section class="ticket-gate clear" aria-label="Rituals" tabindex="-1">
                <span class="ticket-gate-clear-ic">${Ni.check}</span>
                ${_d(s,i).replace(/<summary>[^<]*<\/summary>/,`<summary>All ${r} ${wd(r,"ritual","rituals")} done</summary>`)}
            </section>`;if(o.length>0){const p=o[0];return`
            <section class="ticket-gate you" aria-label="Rituals" tabindex="-1" data-ritual-id="${m(p.id)}">
                ${Fg("you",p)}
                <h2 class="ticket-gate-step">${u(bo(p))} <b>${u(p.name)}</b></h2>
                ${p.prompt?`<div class="ticket-gate-asks markdown-body">${ft(p.prompt)}</div>`:""}
                ${Gg(p)}
                ${kd(p)}
                <div class="ticket-gate-actions">${Nx(p,t)}</div>
                ${Vg([...o.slice(1),...a],"Then")}
                ${_d(s,i)}
            </section>`}const l=a[0],c=l.attestation?null:yd(l),d=Ox(l,t,n);return`
        <section class="ticket-gate waiting" aria-label="Rituals" tabindex="-1" data-ritual-id="${m(l.id)}">
            ${Fg($d(l,i),l)}
            <h2 class="ticket-gate-step">${u(bo(l))} <b>${u(l.name)}</b></h2>
            ${c?`<div class="ticket-gate-asks">${zg(c)}</div>`:l.prompt?`<div class="ticket-gate-asks markdown-body">${ft(l.prompt)}</div>`:""}
            ${Gg(l)}
            ${kd(l)}
            ${d?`<div class="ticket-gate-actions">${d}</div>`:""}
            ${Vg(a.slice(1),"After that")}
            ${_d(s,i)}
        </section>`}function Gx(e,{canAct:t=!1}={}){const{needsYou:n}=gr(e,{canAct:t});if(n.length===0)return"";const i=n[0],s=n.length>1?`<span class="ticket-gate-sticky-more"> and ${n.length-1} more</span>`:"";return`
        <span class="ticket-gate-sticky-text">Waiting on you: ${u(bo(i).toLowerCase())} <b>${u(i.name)}</b>${s}</span>
        <button type="button" class="ticket-gate-text-btn accent" data-action="scroll-to-ticket-gate">Go to it ↑</button>`}const Kg={doc:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',remove:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'},Wg=(e,t,n)=>`<a href="/issue/${encodeURIComponent(t)}" class="related-link" data-action="navigate-issue" data-issue-id="${m(e)}" data-identifier="${m(t)}"><span class="related-id">${u(t)}</span><span class="related-title">${u(n)}</span></a>`;function zx(e){return e.relation_type==="blocked_by"||e.relation_type==="blocks"&&e.direction==="incoming"?"Blocked by":e.relation_type==="blocks"?"Blocks":e.relation_type==="duplicates"?e.direction==="incoming"?"Duplicated by":"Duplicates":"Related"}const Yg={"Blocked by":0,"Sub-issue":1,Blocks:2,Duplicates:3,"Duplicated by":3,Related:4,Document:5},Vx=e=>`<a href="/document/${encodeURIComponent(e.id)}" class="related-link" data-action="open-linked-document" data-document-id="${m(e.id)}"><span class="related-title">${u(e.title||"Untitled")}</span></a>`;function Kx(e,t=[],n=[],{formatEstimate:i=null,documents:s=[]}={}){const o=r=>r.estimate==null?"":` · ${u(i?i(r.estimate,r.project_id||e.project_id):`${r.estimate} pts`)}`,a=[...(t||[]).map(r=>({kind:"Sub-issue",html:`
                <li class="related-row">
                    <span class="related-status">${ct(r.status)}</span>
                    ${Wg(r.id,r.identifier,r.title)}
                    <span class="related-kind">Sub-issue${o(r)}</span>
                </li>`})),...(n||[]).map(r=>{const l=zx(r);return{kind:l,html:`
                <li class="related-row">
                    <span class="related-status">${ct(r.related_issue_status)}</span>
                    ${Wg(r.related_issue_id,r.related_issue_identifier,r.related_issue_title)}
                    <span class="related-kind${l==="Blocked by"?" blocked":""}">${l}</span>
                    <button type="button" class="related-remove" data-action="remove-relation" data-issue-id="${m(e.id)}" data-relation-id="${m(r.id)}" title="Remove link" aria-label="Remove link to ${m(r.related_issue_identifier)}">${Kg.remove}</button>
                </li>`}}),...(s||[]).map(r=>({kind:"Document",html:`
                <li class="related-row">
                    <span class="related-status">${Kg.doc}</span>
                    ${Vx(r)}
                    <span class="related-kind">Document</span>
                </li>`}))].sort((r,l)=>Yg[r.kind]-Yg[l.kind]);return`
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
        </section>`}const Wx=e=>e&&e.is_agent?` title="${m(e.owner_name?`AI agent of ${e.owner_name}`:"AI agent")}"`:"";function Yx(e){return`
        <li class="comment timeline-comment">
            <div class="comment-avatar">${u((e.author_name||"U").charAt(0).toUpperCase())}</div>
            <div class="comment-body">
                <div class="comment-header">
                    <span class="comment-author"${Wx(e.author)}>${u(e.author_name||"User")}</span>
                    <span class="comment-date">${u(Re(e.created_at))}</span>
                </div>
                <div class="comment-content markdown-body">${Qs(e.content).trim()}</div>
            </div>
        </li>`}const Qg=(e,t,n=!1)=>`<details class="timeline-note"${n?" open":""}><summary>${e}</summary><div class="markdown-body comment-content">${Qs(t).trim()}</div></details>`;function Qx(e,{formatText:t,formatActor:n,gateShowsIt:i,awaitingReview:s}){let o,a="",r="";return e.activity_type==="ritual_attested"?(o=`Attested <b>${u(e.field_name||"a ritual")}</b>`,i?a=' · <button type="button" class="ticket-gate-text-btn accent" data-action="scroll-to-ticket-gate">waiting for review ↑</button>':(s&&(a=" · waiting for review"),e.new_value&&(r=Qg("Note",e.new_value)))):e.activity_type==="ritual_rejected"?(o=`Sent back <b>${u(e.field_name||"a ritual")}</b>`,e.new_value&&(r=Qg("Reason",e.new_value,!0))):o=t(e),`
        <li class="timeline-event${e.activity_type==="ritual_rejected"?" sent-back":""}">
            <span class="timeline-dot" aria-hidden="true"></span>
            <div class="timeline-event-body">
                <span class="timeline-text">${o}</span>${a}
                <span class="timeline-meta">· ${u(n(e))} · ${u(Re(e.created_at))}</span>
                ${r}
            </div>
        </li>`}function Zx(e,t){const n=new Set((e||[]).filter(s=>s.activity_type==="ritual_attested").map(s=>s.field_name));return[...t&&t.pending_rituals||[],...t&&t.completed_rituals||[]].filter(s=>s.attestation&&!n.has(s.name)).map(s=>({activity_type:"ritual_attested",field_name:s.name,new_value:s.attestation.note||null,user_name:s.attestation.attested_by_name||null,user:s.attestation.attester||null,created_at:s.attestation.attested_at}))}function Xx(e){const t=[];let n=[];const i=()=>{n.length>1?t.push(`<li class="timeline-run"><details><summary>${n.length} updates</summary><ol class="timeline timeline-run-list">${n.join("")}</ol></details></li>`):t.push(...n),n=[]};for(const s of e)s.fold?n.push(s.html):(i(),t.push(s.html));return i(),t.join("")}function Jx({comments:e=[],activities:t=[],ritualStatus:n=null,gateRitualName:i=null,activitiesTruncated:s=!1,commentsLoadFailed:o=!1,issueId:a},r){const l=new Set((n&&n.pending_rituals||[]).filter(g=>g.attestation&&!g.attestation.approved_at).map(g=>g.name)),c=[...t||[],...Zx(t,n)],d=new Map;for(const g of c){if(g.activity_type!=="ritual_attested"||!l.has(g.field_name))continue;const b=d.get(g.field_name);(!b||new Date(g.created_at)>new Date(b.created_at))&&d.set(g.field_name,g)}const p=[...(e||[]).map(g=>({at:g.created_at,html:Yx(g),fold:!1})),...c.filter(g=>g.activity_type!=="commented").map(g=>{const b=d.get(g.field_name)===g;return{at:g.created_at,html:Qx(g,{...r,awaitingReview:b,gateShowsIt:b&&g.field_name===i}),fold:!b&&g.activity_type!=="ritual_rejected"}})].sort((g,b)=>new Date(g.at)-new Date(b.at)),f=(e||[]).length;return`
        <section class="issue-detail-section ticket-timeline" id="comments-section" aria-label="Comments and activity">
            <h3>Activity${f?` <span class="section-count">· ${f} ${f===1?"comment":"comments"}</span>`:""}</h3>
            ${o?`
                <div class="comments-error">
                    Comments failed to load.
                    <button type="button" class="btn btn-secondary btn-sm" data-action="retry-issue-comments" data-issue-id="${m(a)}">Retry</button>
                </div>`:""}
            ${s?'<div class="timeline-truncated">Older activity is not shown.</div>':""}
            ${p.length?`<ol class="timeline comments-list">${Xx(p)}</ol>`:o?"":'<div class="comments-empty">No comments yet</div>'}
        </section>`}async function Zg(e){try{const t=await h.getIssue(e),n=await h.getSprints(t.project_id),s=yi(t.project_id).map(a=>`
            <option value="${a.value===null?"":a.value}" ${t.estimate===a.value?"selected":""}${a.value===0?` title="${m(nc)}"`:""}>${u(a.label)}</option>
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
        `,z();const o=document.getElementById("edit-issue-description");if(o){const a=mi(e);let r=!1;const l=t.description||"";if(a&&a===l)fn(e,null),Sd(e);else if(a){const c=Pp(e),d=document.getElementById("edit-issue-description-draft-warning");c!==null&&c===l?(o.value=a,d&&(d.textContent="Restored your unsaved description draft.",d.classList.remove("hidden"))):(r=!0,o.readOnly=!0,o.classList.add("field-locked"),d&&(o.setAttribute("aria-describedby",d.id),d.textContent="You have an unsaved description draft that was not written against the current description. Review it in the description editor on the issue page; until then the description can't be edited here. Other fields can.",d.classList.remove("hidden")))}r||Kl("the description"),o.addEventListener("input",()=>{if(r)return;const c=o.value;c!==(t.description||"")?fn(e,c,t.description||""):fn(e,null),Sd(e)})}}catch(t){I("load issue",t)}}async function eI(e,t){try{const n=document.getElementById("edit-issue-title"),i=document.getElementById("edit-issue-description"),s=document.getElementById("edit-issue-status"),o=document.getElementById("edit-issue-priority"),a=document.getElementById("edit-issue-type"),r=document.getElementById("edit-issue-estimate"),l=document.getElementById("edit-issue-sprint");if(!n||!s||!o||!a)throw new Error("Required form fields not found");const c={title:n.value,description:i?i.value:"",priority:o.value,issue_type:a.value,estimate:r&&r.value?parseInt(r.value):null,sprint_id:l&&l.value?l.value:null};(!s.dataset.original||s.value!==s.dataset.original)&&(c.status=s.value);const d=await h.updateIssue(t,c);mi(t)===c.description&&fn(t,null),F(),await de(t),k("Issue updated!","success"),ro(d)}catch(n){I("update issue",n)}}async function tI(e){if(confirm("Are you sure you want to delete this issue?"))try{await h.deleteIssue(e),await Ht(),await gt(),O("issues"),k("Issue deleted!","success")}catch(t){I("delete issue",t)}}se({"update-issue":(e,t)=>{eI(e,t.issueId)}});const nI=1,iI={bold:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/></svg>',italic:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="19" y1="5" x2="10" y2="5"/><line x1="14" y1="19" x2="5" y2="19"/><line x1="15" y1="5" x2="9" y2="19"/></svg>',code:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',link:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',bulletList:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg>',blockquote:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="5" y1="5" x2="5" y2="19"/><line x1="10" y1="8" x2="19" y2="8"/><line x1="10" y1="12" x2="19" y2="12"/><line x1="10" y1="16" x2="16" y2="16"/></svg>'},sI=[["bold","Bold"],["italic","Italic"],["code","Code"],["link","Link"],["bulletList","Bulleted list"],["blockquote","Quote"]],oI="This comment uses markdown the editor would change, so it stays as markdown.";let Hi=null;function aI(){const e=document.querySelector('meta[name="chaotic-version"]'),t=e?e.getAttribute("data-editor"):"";return`/static/js/editor.bundle.js${!!t&&/^[0-9a-f]{8}$/.test(t)?`?v=${t}`:""}`}function hr(e){return e&&e.API_VERSION===nI?e:null}function rI(){const e=hr(window.ChaoticEditor);return e?Promise.resolve(e):Hi||(Hi=new Promise((t,n)=>{const i=document.createElement("script");i.src=aI(),i.async=!0,i.onload=()=>{const s=hr(window.ChaoticEditor);s?t(s):n(new Error("editor bundle is a different version"))},i.onerror=()=>{i.remove(),n(new Error("editor bundle failed to load"))},document.head.appendChild(i)}).then(t=>(Hi=null,t),t=>{throw Hi=null,t}),Hi)}const Fi=new Map;function lI(e,{signal:t,mentionContext:n={},placeholder:i="",restore:s=null}={}){const o=document.getElementById(e);if(!o||o.dataset.richComposer==="true")return null;o.dataset.richComposer="true";const a=o.closest("form"),r={textarea:o,form:a,editor:null,api:null,wrapper:null,toolbar:null,note:null,mode:"markdown",syncing:!1,composing:!1,pendingApi:null,destroyed:!1,mentionContext:n,placeholder:i||o.getAttribute("placeholder")||"",start:null};return Fi.set(e,r),cI(r,t),o.addEventListener("compositionstart",()=>{r.composing=!0},{signal:t}),o.addEventListener("compositionend",()=>{if(r.composing=!1,r.pendingApi){const l=r.pendingApi;r.pendingApi=null,Ed(r,l,{focus:document.activeElement===o})}},{signal:t}),r.start=({focus:l=!1,restoreTo:c=null}={})=>{if(r.editor||r.destroyed||iw()==="markdown")return;const d=hr(window.ChaoticEditor);if(d){Ed(r,d,{focus:l,restore:c});return}rI().then(p=>{if(!(r.destroyed||r.editor||!p)){if(r.composing){r.pendingApi=p;return}Ed(r,p,{focus:l||document.activeElement===o})}}).catch(()=>{})},o.addEventListener("focus",()=>r.start(),{signal:t}),Id(r,"markdown",{}),hr(window.ChaoticEditor)&&r.start({restoreTo:s}),a==null||a.addEventListener("focusin",()=>a.classList.add("composer-active"),{signal:t}),a==null||a.addEventListener("focusout",l=>{!a.contains(l.relatedTarget)&&!o.value&&a.classList.remove("composer-active")},{signal:t}),s&&(a==null||a.classList.add("composer-active")),o.addEventListener("input",()=>{var l,c;if(!(r.syncing||r.mode!=="rich"||!r.editor)){if(!r.api.roundTripsCleanly(r.editor,o.value,Qs)){xd(r,{focus:!0,refused:!0});return}r.editor.commands.setContent(o.value,{contentType:"markdown",emitUpdate:!1}),r.editor.commands.focus("end"),(c=(l=r.wrapper).scrollIntoView)==null||c.call(l,{behavior:"smooth",block:"nearest"})}},{signal:t}),t==null||t.addEventListener("abort",()=>pI(e,r)),r}function cI(e,t){const{textarea:n,form:i}=e,s=document.createElement("div");s.className="toolbar rich-composer-toolbar",s.setAttribute("role","toolbar"),s.setAttribute("aria-label","Formatting"),s.innerHTML=`${sI.map(([r,l])=>`<button type="button" class="icon-btn" data-tool="${r}" title="${l}" aria-label="${l}" aria-pressed="false" tabindex="-1">${iI[r]}</button>`).join("")}
        <span class="toolbar-spacer"></span>
        <button type="button" class="btn-link rich-mode-toggle" data-tool="mode" aria-pressed="false" tabindex="0">Markdown</button>`;const o=document.createElement("div");o.className="rich-composer-note",o.setAttribute("role","status"),o.hidden=!0,s.addEventListener("mousedown",r=>{r.target.closest("button")&&r.preventDefault()},{signal:t}),s.addEventListener("click",r=>{const l=r.target.closest("button[data-tool]");if(l){if(l.dataset.tool==="mode"){e.mode==="rich"?xd(e,{focus:!0,remember:!0}):Xg(e,{focus:!0});return}if(!(!e.editor||e.mode!=="rich")){if(l.dataset.tool==="link"){const c=e.editor.getAttributes("link").href||"",d=window.prompt("Link URL (leave empty to remove the link)",c);if(d===null){e.editor.commands.focus();return}e.api.COMMANDS.link(e.editor,d)||k("That link can’t be added. Use an http, https or mailto address.","error")}else e.api.COMMANDS[l.dataset.tool](e.editor);vr(e)}}},{signal:t}),s.addEventListener("keydown",r=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(r.key))return;const l=[...s.querySelectorAll("button")].filter(p=>!p.disabled&&!p.hidden),c=l.indexOf(document.activeElement);if(c<0||!l.length)return;r.preventDefault();const d=r.key==="Home"?0:r.key==="End"?l.length-1:(c+(r.key==="ArrowRight"?1:-1)+l.length)%l.length;l.forEach(p=>{p.tabIndex=-1}),l[d].tabIndex=0,l[d].focus()},{signal:t});const a=i==null?void 0:i.querySelector(".comment-box-foot");a?(a.prepend(s),i.append(o),i.classList.add("has-rich-composer")):i?(i.append(s,o),i.classList.add("has-rich-composer")):(n.insertAdjacentElement("afterend",s),s.insertAdjacentElement("afterend",o)),e.toolbar=s,e.note=o}function Ed(e,t,{focus:n=!1,restore:i=null}={}){dI(e,t)&&(Xg(e,{focus:n||!!i,remember:!1}),i&&e.mode==="rich"&&uI(e,i))}function dI(e,t){const{textarea:n,form:i}=e,s=document.createElement("div");s.className="rich-composer",s.hidden=!0,n.insertAdjacentElement("beforebegin",s);try{e.editor=t.createEditor({element:s,markdown:"",placeholder:e.placeholder,getMentionItems:o=>rf(o,e.mentionContext),getDocumentItems:async o=>(await of(o)).map(a=>({...a,href:nf(a.id)})),onUpdate:o=>{e.syncing=!0,n.value=o,n.dispatchEvent(new Event("input",{bubbles:!0})),e.syncing=!1,vr(e)},onSubmit:()=>i==null?void 0:i.requestSubmit(),onEscape:()=>e.editor.commands.blur()})}catch{return s.remove(),e.editor=null,!1}return e.wrapper=s,e.api=t,e.editor.on("selectionUpdate",()=>vr(e)),!0}function Xg(e,{focus:t=!1,remember:n=!0}={}){if(n&&Hp("rich"),!e.editor){e.start({focus:t});return}if(!e.api.roundTripsCleanly(e.editor,e.textarea.value,Qs)){xd(e,{focus:t,refused:!0});return}e.editor.commands.setContent(e.textarea.value||"",{contentType:"markdown",emitUpdate:!1}),Id(e,"rich",{focus:t})}function xd(e,{focus:t=!1,remember:n=!1,refused:i=!1}={}){n&&Hp("markdown"),Id(e,"markdown",{focus:t,refused:i})}function Id(e,t,{focus:n=!1,refused:i=!1}={}){const{textarea:s,editor:o,wrapper:a,toolbar:r,note:l}=e,c=t==="rich"&&!!o;e.mode=c?"rich":"markdown",s.hidden=c,a&&(a.hidden=!c),r.classList.toggle("markdown-mode",!c);const d=r.querySelector(".rich-mode-toggle");d.setAttribute("aria-pressed",String(!c)),d.title=c?"Write raw markdown":"Back to the formatted editor",l.hidden=!i,l.textContent=i?oI:"",n&&(c?o.commands.focus("end"):(s.focus(),s.setSelectionRange(s.value.length,s.value.length))),vr(e)}function vr(e){if(!e.toolbar)return;const t=!!e.editor&&e.mode==="rich",n=t?e.api.activeMarks(e.editor):{};e.toolbar.querySelectorAll(".icon-btn[data-tool]").forEach(o=>{const a=!!n[o.dataset.tool];o.setAttribute("aria-pressed",String(a)),o.classList.toggle("is-active",a),o.disabled=!t,o.hidden=!t});const i=[...e.toolbar.querySelectorAll("button")],s=i.filter(o=>!o.disabled&&!o.hidden);s.some(o=>o.tabIndex===0)||(i.forEach(o=>{o.tabIndex=-1}),(s[0]||i.at(-1)).tabIndex=0)}function uI(e,{from:t,to:n}){const i=e.editor.state.doc.content.size,s=o=>Math.max(1,Math.min(o,i));try{e.editor.chain().focus().setTextSelection({from:s(t),to:s(n)}).run()}catch{e.editor.commands.focus("end")}}function pI(e,t){t.destroyed=!0,t.editor&&t.editor.destroy(),t.editor=null,document.querySelectorAll(".rich-mention-suggestions").forEach(n=>n.remove()),Fi.get(e)===t&&Fi.delete(e)}function mI(e){var i,s,o;const t=Fi.get(e);if(t&&t.editor&&t.mode==="rich")return t.editor.commands.focus("end"),(s=(i=t.wrapper).scrollIntoView)==null||s.call(i,{behavior:"smooth",block:"nearest"}),!0;const n=document.getElementById(e);return n?(n.focus(),(o=n.scrollIntoView)==null||o.call(n,{behavior:"smooth",block:"nearest"}),!0):!1}function fI(e){const t=Fi.get(e);if(!t||!t.editor||t.mode!=="rich"||!t.editor.isFocused)return null;const{from:n,to:i}=t.editor.state.selection;return{from:n,to:i}}function gI(){for(const e of Fi.values())if(e.editor&&(e.editor.view.composing||e.editor.isFocused&&document.querySelector(".rich-mention-suggestions:not([hidden])")))return!0;return!1}function Jg(e){return e?'<span class="draft-indicator" title="Unsaved draft">Draft</span><span class="sr-only">: edit description (unsaved draft)</span>':'Edit<span class="sr-only"> description</span>'}function Sd(e){const t=!!mi(e);document.querySelectorAll(".description-edit-btn[data-issue-id]").forEach(n=>{n.dataset.issueId===e&&n.classList.contains("has-draft")!==t&&(n.classList.toggle("has-draft",t),n.innerHTML=Jg(t))})}let Td=!1,Ld=!1,br=null,yo=null,wo=null,yr=null,Ad=!1,wr=null;function Cd(e=null){Ad=!0,e&&(wr=e)}function eh(e){return{created:"✨",updated:"✏️",status_changed:"🔄",priority_changed:"⚡",assigned:"👤",unassigned:"👤",commented:"💬",labeled:"🏷️",unlabeled:"🏷️",moved_to_sprint:"🏃",removed_from_sprint:"🏃",doc_created:"📄",doc_updated:"📝",doc_deleted:"🗑️",doc_commented:"💬",ritual_attested:"✅",ritual_rejected:"⛔",ritual_approved:"✅",intent_opened:"🚦",intent_cleared:"🔓",intent_canceled:"✖️",lease_expired:"⌛",email_delivery_failed:"⚠️",moved:"📦"}[e]||"•"}function Bd(e){return e.user_name||e.user_email||"Unknown"}const Dd=e=>String(e||"").toLowerCase()==="claim"?"start":"close";function Md(e){const t={status:"status",priority:"priority",assignee_id:"assignee",sprint_id:"sprint",title:"title",description:"description",estimate:"estimate"};switch(e.activity_type){case"created":return"Created issue";case"commented":{const n=e.new_value?u(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"",i=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return n?`<a href="#comments-section" class="activity-comment-link" title="${i}" data-action="scroll-to-comments">Added a comment</a>`:"Added a comment"}case"status_changed":return`Changed status from <strong>${u(ze(e.old_value))}</strong> to <strong>${u(ze(e.new_value))}</strong>`;case"priority_changed":return`Changed priority from <strong>${u(Me(e.old_value))}</strong> to <strong>${u(Me(e.new_value))}</strong>`;case"assigned":return"Assigned to someone";case"unassigned":return"Removed assignee";case"moved_to_sprint":return e.sprint_name?`Moved to sprint <strong>${u(e.sprint_name)}</strong>`:"Moved to sprint";case"moved":return e.old_value?`Moved from <strong>${u(e.old_value)}</strong> to <strong>${u(e.new_value||"")}</strong>`:"Moved to another project";case"removed_from_sprint":return e.sprint_name?`Removed from sprint <strong>${u(e.sprint_name)}</strong>`:"Removed from sprint";case"doc_created":return"Created document";case"doc_updated":return"Updated document";case"doc_deleted":return"Deleted document";case"doc_commented":return"Commented on document";case"ritual_attested":{const n=u(e.field_name||"ritual"),i=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return i?`<span class="activity-attestation-link" title="${i}">Attested to <strong>${n}</strong></span>`:`Attested to <strong>${n}</strong>`}case"ritual_rejected":{const n=u(e.field_name||"ritual"),i=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return i?`<span class="activity-attestation-link" title="${i}">Rejected <strong>${n}</strong></span>`:`Rejected <strong>${n}</strong>`}case"ritual_approved":return`Approved <strong>${u(e.new_value||"a ritual")}</strong>`;case"intent_opened":return`Tried to ${Dd(e.new_value)} it; waiting on rituals`;case"intent_cleared":return`No longer waiting on rituals to ${Dd(e.new_value)}`;case"intent_canceled":return`Canceled the pending ${Dd(e.new_value)}`;case"lease_expired":return"Claim expired; moved back to <strong>Todo</strong>";case"email_delivery_failed":return u(e.new_value||"An email could not be delivered");case"updated":return e.field_name==="issue_type"&&e.new_value?e.old_value?`Changed type from <strong>${u(tt(e.old_value))}</strong> to <strong>${u(tt(e.new_value))}</strong>`:`Changed type to <strong>${u(tt(e.new_value))}</strong>`:e.field_name?`Updated ${t[e.field_name]||u(e.field_name)}`:"Updated issue";default:{const n=String(e.activity_type||"").replace(/_/g," ").trim().toLowerCase();return n?u(n.charAt(0).toUpperCase()+n.slice(1)):"Activity"}}}async function $o(e){const t=()=>{var i;const n=(i=he())==null?void 0:i.id;return!n||n===e};try{const n=await h.getTicketRitualsStatus(e);if(!t())return;br=n,qd(e)}catch(n){if(console.error("Failed to load ticket rituals:",n),!t())return;br=null,qd(e)}}function th(){const e=re();if(!e||e.is_agent)return!1;const t=It();if(!t||t.length===0)return!0;const n=t.find(i=>i.user_id===e.id);return!!n&&(n.role==="admin"||n.role==="owner")}function hI(e){const t=re(),n=oe().find(a=>a.id===(e==null?void 0:e.project_id)),i=C(),s=It()||[];if(!n||!i||n.team_id!==i.id||s.length===0)return{userId:(t==null?void 0:t.id)||null,isAdmin:null};const o=s.find(a=>a.user_id===(t==null?void 0:t.id));return{userId:(t==null?void 0:t.id)||null,isAdmin:!!o&&(o.role==="admin"||o.role==="owner")}}let ko=null,Rd=!0;function jd(){var o;const e=document.getElementById("ticket-gate-sticky");if(!e)return;const n=e.innerHTML.trim()!==""&&!Rd;e.classList.toggle("hidden",!n);const i=document.getElementById("issue-detail-view"),s=n&&((o=e.firstElementChild)==null?void 0:o.offsetHeight)||0;i&&i.style.setProperty("--gate-bar-h",`${s}px`)}function nh(){ko&&(ko.disconnect(),ko=null),Rd=!0,jd()}const vI=()=>typeof CSS>"u"||typeof CSS.supports!="function"||CSS.supports("selector(:has(*))");function bI(){nh();const e=document.getElementById("ticket-gate");!e||typeof IntersectionObserver>"u"||!vI()||(ko=new IntersectionObserver(t=>{Rd=t[t.length-1].isIntersecting,jd()}),ko.observe(e))}function yI(){var n,i;const e=document.getElementById("ticket-gate");if(!e||e.classList.contains("hidden"))return;(n=e.scrollIntoView)==null||n.call(e,{behavior:"smooth",block:"start"});const t=e.querySelector(".ticket-gate-actions .btn-primary");(i=t==null?void 0:t.focus)==null||i.call(t,{preventScroll:!0})}let Pd=null;function qd(e){var g;const t=document.getElementById("ticket-gate"),n=document.getElementById("ticket-gate-sticky"),i=!!t&&t.dataset.issueId===e&&Pd===e,s=document.activeElement,o=!!t&&!!s&&(t.contains(s)||s===document.body),a=br,r=th(),l=he(),c=l&&l.id===e?l:null,d=c!=null&&c.assignee_id?Pt(c.assignee_id):null,p=d?_t(d):(c==null?void 0:c.assignee_name)||null;if(((b,y)=>{b&&(b.innerHTML=y,b.classList.toggle("hidden",y.trim()===""))})(t,a?Ux(a,e,{canAct:r,assigneeName:p}):""),t&&(t.dataset.issueId=e),Pd=e,n){const b=a?Gx(a,{canAct:r}):"";n.innerHTML=b?`<div class="ticket-gate-sticky-bar">${b}</div>`:"",jd()}if(i){const b=document.getElementById("ticket-gate-live");if(b&&(b.textContent=a?Fx(a,{canAct:r,assigneeName:p}):""),o&&t&&!t.classList.contains("hidden")){const y=t.querySelector(".ticket-gate-actions .btn-primary")||t.querySelector(".ticket-gate");(g=y==null?void 0:y.focus)==null||g.call(y,{preventScroll:!0})}}}function $r({focus:e=!1}={}){var n;const t=document.querySelector("#issue-detail-view details.related-add[open]");return t?(t.open=!1,e&&((n=t.querySelector("summary"))==null||n.focus()),!0):!1}function wI(e){document.addEventListener("keydown",t=>{t.key==="Escape"&&$r({focus:!0})&&(t.stopPropagation(),t.preventDefault())},{capture:!0,signal:e}),document.addEventListener("click",t=>{var n,i;(i=(n=t.target).closest)!=null&&i.call(n,"details.related-add")||$r()},{signal:e})}async function kr(e){try{let t;return e.includes("-")?t=await h.getIssueByIdentifier(e):t=await h.getIssue(e),t?(await de(t.id,!1),!0):(O("my-issues",!1),!1)}catch{return O("my-issues",!1),!1}}let _o={issueId:null,prev:null,next:null},Ui=null;function Nd(e){return Od=!0,de(e)}let Od=!1;function Gi(e){const t=Rs(),n=Ui===e?-1:t.findIndex(i=>i.id===e);if(n<0){const i=_o.issueId===e;return{issueList:t,currentIndex:n,inList:!1,byNumber:!0,prevIssue:i?_o.prev:null,nextIssue:i?_o.next:null}}return{issueList:t,currentIndex:n,prevIssue:n>0?t[n-1]:null,nextIssue:n>=0&&n<t.length-1?t[n+1]:null,inList:n>=0,byNumber:!1}}const $I=50;async function kI(e){var r;if(!(e!=null&&e.id)||!e.project_id||typeof e.identifier!="string"||_o.issueId===e.id||!Gi(e.id).byNumber)return;const t=e.identifier.lastIndexOf("-"),n=e.identifier.slice(0,t),i=Number(e.identifier.slice(t+1));if(t<1||!Number.isInteger(i)||i<1)return;const s=(l,c)=>{const d=[];for(let p=l;p>=1&&d.length<$I;p+=c)d.push(`${n}-${p}`);return d},o=(l,c)=>l.length?h.queryIssues({projectId:e.project_id,where:`identifier=${l.join(",")}`,order:c,limit:1}):null,a=l=>{var d;const c=(d=l==null?void 0:l.issues)==null?void 0:d[0];return c?{id:c.id,identifier:c.identifier,title:c.title}:null};try{const[l,c]=await Promise.all([o(s(i-1,-1),"-identifier"),o(s(i+1,1),"identifier")]);if(((r=he())==null?void 0:r.id)!==e.id)return;_o={issueId:e.id,prev:a(l),next:a(c)},ih()}catch(l){console.error("Failed to load adjacent issues:",l)}}function Hd({issueList:e,currentIndex:t,prevIssue:n,nextIssue:i,inList:s,byNumber:o}){if(!s&&!o)return"";const a=(l,c)=>o&&c?`${l} issue (${c.identifier})`:`${l} issue`,r=o?'<span class="issue-nav-counter" title="Not opened from a list: the arrows step through this project by issue number">by number</span>':`<span class="issue-nav-counter">${t+1} / ${e.length}</span>`;return`
                        <div class="issue-nav-arrows">
                            <button class="issue-nav-btn" ${n?`data-action="${o?"navigate-issue-by-number":"navigate-issue"}" data-issue-id="${m(n.id)}" data-identifier="${m(n.identifier)}"`:"disabled"} title="${m(a("Previous",n))}" aria-label="${m(a("Previous",n))}">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg>
                            </button>
                            ${r}
                            <button class="issue-nav-btn" ${i?`data-action="${o?"navigate-issue-by-number":"navigate-issue"}" data-issue-id="${m(i.id)}" data-identifier="${m(i.identifier)}"`:"disabled"} title="${m(a("Next",i))}" aria-label="${m(a("Next",i))}">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                            </button>
                        </div>`}function ih(){var a;const e=document.getElementById("issue-detail-view");if(!e||e.classList.contains("hidden"))return;const t=he();if(!t)return;const n=Gi(t.id);yo=n.prevIssue?n.prevIssue.id:null,wo=n.nextIssue?n.nextIssue.id:null;const i=e.querySelector(".issue-detail-nav");if(!i)return;const s=i.querySelector(".issue-nav-arrows"),o=Hd(n);s?o?s.outerHTML=o:s.remove():o&&((a=i.querySelector(".back-link"))==null||a.insertAdjacentHTML("afterend",o))}mt(e=>{e==="detailNavContext"&&ih()});let Eo=0;const sh=500;function _I(){Eo++}let oh=0,Fd={seq:0,issueId:null},_r=!1;function ah(){if(document.querySelector(".description-inline-editor"))return"editor";if(ei())return"transient";const e=document.getElementById("issue-detail-view");if(e!=null&&e.querySelector("details.related-add[open]")||e!=null&&e.querySelector(".timeline-run details[open]"))return"transient";const t=document.getElementById("mention-suggestions");return t&&!t.classList.contains("hidden")||_r||gI()?"transient":null}function rh(e){return Cd(),e==="editor"?"deferred":"retry"}function EI(e){var n;const t=document.getElementById("issue-detail-view");return!!t&&!t.classList.contains("hidden")&&((n=he())==null?void 0:n.id)===e}function xI(e){return ne().find(t=>t.id===e)||gc(e)||Rs().find(t=>t.id===e)||null}function II(e){const t=document.getElementById("issue-detail-view"),n=t==null?void 0:t.querySelector("#issue-detail-content");if(!n)return;nh(),Pd=null,bi(e);const i=Gi(e.id);yo=i.prevIssue?i.prevIssue.id:null,wo=i.nextIssue?i.nextIssue.id:null;const s=oe().find(r=>r.id===e.project_id),o=e.assignee_id?Pt(e.assignee_id):null,a=B()||"my-issues";document.querySelectorAll(".view").forEach(r=>r.classList.add("hidden")),t.classList.remove("hidden"),n.innerHTML=`
            <div class="detail-layout detail-from-row" aria-busy="true">
                <div class="detail-main">
                    <div class="issue-detail-nav">
                        <button class="back-link" data-action="navigate-to" data-view="${m(a)}" title="Back" aria-label="Back">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        </button>
                        ${Hd(i)}
                        <span class="issue-detail-breadcrumb">${s?u(s.name):"Project"} › ${u(e.identifier)}</span>
                    </div>
                    <h1 class="issue-detail-title">${u(e.title)}</h1>
                    <div class="issue-detail-description">
                        <div class="skeleton skeleton-title"></div>
                        <div class="skeleton skeleton-title" style="width: 70%"></div>
                    </div>
                </div>
                <aside class="detail-sidebar">
                    <div class="sidebar-section">
                        <h4>Properties</h4>
                        <div class="property-row"><span class="property-label">Status</span><span class="property-value">${ct(e.status)}<span>${ze(e.status)}</span></span></div>
                        <div class="property-row"><span class="property-label">Priority</span><span class="property-value">${bt(e.priority)}<span>${Me(e.priority)}</span></span></div>
                        <div class="property-row"><span class="property-label">Assignee</span><span class="property-value">${o?u(_t(o)):"Unassigned"}</span></div>
                    </div>
                </aside>
            </div>`}async function de(e,t=!0,{refresh:n=!1}={}){var o,a,r;const i=n?Eo:++Eo,s=++oh;if(n){const l=ah();if(l)return rh(l)}try{t&&Zt();let l=!1;if(!n){const S=!t&&((o=history.state)==null?void 0:o.byNumber)&&history.state.issueId===e;Ui=Od||S?e:null,Od=!1}if(!n){const S=xI(e);S&&(II(S),t&&(history.pushState({issueId:e,view:B(),...Ui===e?{byNumber:!0}:{}},"",`/issue/${S.identifier}`),l=!0))}let c=!1;const[d,p,f,g,b,y,E,$]=await Promise.all([h.getIssue(e),h.getComments(e).catch(S=>(console.error("Failed to load comments:",S),c=!0,[])),h.getActivities(e,0,sh),h.getSubIssues(e),h.getRelations(e),h.getTicketRitualsStatus(e).catch(()=>({pending_rituals:[],completed_rituals:[]})),h.getAttachments(e).catch(S=>(console.error("Failed to load attachments:",S),null)),h.getIssueDocuments(e).catch(S=>(console.error("Failed to load linked documents:",S),null))]),w=[...p].sort((S,G)=>new Date(S.created_at)-new Date(G.created_at)),_=[d.parent_id?h.getIssue(d.parent_id):Promise.resolve(null),h.getSprints(d.project_id).catch(S=>(console.error("Failed to load sprints:",S),[]))],[L,q]=await Promise.all(_);if(i!==Eo)return"dropped";if(!n&&Fd.issueId===e&&Fd.seq>s){if(t&&!l){const S=((a=he())==null?void 0:a.identifier)||d.identifier;history.pushState({issueId:e,view:B(),...Ui===e?{byNumber:!0}:{}},"",`/issue/${S}`)}return"dropped"}let H=null,j=null,J=null;if(n){if(s!==oh||!EI(e))return"dropped";const S=ah();if(S)return rh(S);J=window.scrollY;const G=document.activeElement;j=fI("new-comment"),G!=null&&G.id&&document.getElementById("issue-detail-view").contains(G)&&(H={id:G.id,start:G.selectionStart,end:G.selectionEnd})}br=y,t&&!l&&history.pushState({issueId:e,view:B(),...Ui===e?{byNumber:!0}:{}},"",`/issue/${d.identifier}`),bi(d),am(q),Ad=!1,wr=null,document.querySelectorAll(".view").forEach(S=>S.classList.add("hidden"));const Y=document.getElementById("issue-detail-view");Y.classList.remove("hidden");const A=B()||"my-issues",U=oe().find(S=>S.id===d.project_id),x=d.assignee_id?Pt(d.assignee_id):null,D=x?_t(x):null,R=d.sprint_id?q.find(S=>S.id===d.sprint_id):null,pe=Gi(d.id),{prevIssue:Pe,nextIssue:dt}=pe;Y.querySelector("#issue-detail-content").innerHTML=`
            <div class="detail-layout">
                <div class="detail-main">
                    <div id="ticket-gate-sticky" class="ticket-gate-sticky hidden" role="region" aria-label="Rituals waiting on you"></div>
                    <div class="issue-detail-nav">
                        <button class="back-link" data-action="navigate-to" data-view="${m(A)}" title="Back" aria-label="Back">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        </button>
                        ${Hd(pe)}
                        <span class="issue-detail-breadcrumb">${U?u(U.name):"Project"} › ${u(d.identifier)}</span>
                    </div>

                    <h1 class="issue-detail-title">${u(d.title)}</h1>
                    <div class="issue-state" role="group" aria-label="Status, assignee and priority">
                    <div class="property-row" data-field="status" data-action="show-detail-dropdown" data-dropdown-type="status" data-issue-id="${m(d.id)}">
                        <span class="property-label sr-only" id="issue-state-status-label">Status</span>
                        <button class="property-value" id="issue-state-status" aria-labelledby="issue-state-status-label issue-state-status">
                            ${ct(d.status)}
                            <span>${ze(d.status)}</span>
                        </button>
                    </div>
                    <div class="property-row" data-field="assignee" data-action="show-detail-dropdown" data-dropdown-type="assignee" data-issue-id="${m(d.id)}">
                        <span class="property-label sr-only" id="issue-state-assignee-label">Assignee</span>
                        <button class="property-value" id="issue-state-assignee" aria-labelledby="issue-state-assignee-label issue-state-assignee">
                            ${D?`${$t(x,"avatar-small")}<span>${u(D)}</span>`:'<span class="text-muted">Unassigned</span>'}
                        </button>
                    </div>
                    <div class="property-row" data-field="priority" data-action="show-detail-dropdown" data-dropdown-type="priority" data-issue-id="${m(d.id)}">
                        <span class="property-label sr-only" id="issue-state-priority-label">Priority</span>
                        <button class="property-value" id="issue-state-priority" aria-labelledby="issue-state-priority-label issue-state-priority">
                            ${bt(d.priority)}
                            <span>${Me(d.priority)}</span>
                        </button>
                    </div>
                    </div>

                    ${L?`
                    <div class="parent-issue-link">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                        Sub-issue of <a href="/issue/${encodeURIComponent(L.identifier)}" data-action="navigate-issue" data-issue-id="${m(L.id)}" data-identifier="${m(L.identifier)}">${L.identifier}: ${u(L.title)}</a>
                    </div>
                    `:""}

                    <div id="ticket-gate" class="ticket-gate-slot hidden"></div>
                    <div id="ticket-gate-live" class="sr-only" role="status" aria-live="polite"></div>

                    <div class="issue-detail-description">
                        <div class="section-header description-edit-row">
                            <button type="button" class="description-edit-btn${mi(d.id)?" has-draft":""}" data-action="edit-description" data-issue-id="${m(d.id)}">
                                ${Jg(!!mi(d.id))}
                            </button>
                        </div>
                        <div class="description-content markdown-body ${d.description?"":"empty"}" data-action="edit-description" data-issue-id="${m(d.id)}">
                            ${d.description?zn(d.description):'<span class="add-description-link">Add description...</span>'}
                        </div>
                    </div>

                    ${Lx(d.id,E,hI(d))}

                    ${Kx(d,g,b,{formatEstimate:wi,documents:$})}

                    ${Jx({comments:w,activities:f,ritualStatus:y,commentsLoadFailed:c,issueId:d.id,gateRitualName:((r=Hx(y,{canAct:th()}))==null?void 0:r.name)||null,activitiesTruncated:f.length>=sh},{formatText:Md,formatActor:Bd})}

                    <form class="comment-form comment-form-sticky" data-action="save-comment" data-issue-id="${m(d.id)}">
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

                        <div class="property-row" data-field="type" data-action="show-detail-dropdown" data-dropdown-type="type" data-issue-id="${m(d.id)}">
                            <span class="property-label">Type</span>
                            <button class="property-value">
                                <span class="issue-type-badge type-${d.issue_type||"task"}">${tt(d.issue_type)}</span>
                            </button>
                        </div>

                        <div class="property-row" data-field="sprint" data-action="show-detail-dropdown" data-dropdown-type="sprint" data-issue-id="${m(d.id)}">
                            <span class="property-label">Sprint</span>
                            <button class="property-value">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                                <span>${R?u(R.name):'<span class="text-muted">No Sprint</span>'}</span>
                            </button>
                        </div>

                        <div class="property-row" data-field="labels" data-action="show-detail-dropdown" data-dropdown-type="labels" data-issue-id="${m(d.id)}">
                            <span class="property-label">Labels</span>
                            <button class="property-value property-labels-btn">
                                ${d.labels&&d.labels.length>0?d.labels.map(S=>`
                                        <span class="issue-label" style="background: ${ae(S.color)}20; color: ${ae(S.color)}">${u(S.name)}</span>
                                    `).join(""):'<span class="text-muted">No Labels</span>'}
                            </button>
                        </div>

                        ${U?`
                        <div class="property-row">
                            <span class="property-label">Project</span>
                            <span class="property-value-static">${u(U.name)}</span>
                        </div>
                        `:""}

                        <div class="property-row" data-field="estimate" data-action="show-detail-dropdown" data-dropdown-type="estimate" data-issue-id="${m(d.id)}">
                            <span class="property-label">Estimate</span>
                            <button class="property-value${xa(d.estimate,d.project_id)?" out-of-scale":""}" ${xa(d.estimate,d.project_id)?'title="Estimate outside current scale"':""}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                                <span>${wi(d.estimate,d.project_id)}</span>
                            </button>
                        </div>

                        ${d.due_date?`
                        <div class="property-row">
                            <span class="property-label">Due date</span>
                            <span class="property-value-static">${new Date(d.due_date).toLocaleDateString()}</span>
                        </div>
                        `:""}

                        <div class="property-row">
                            <span class="property-label">Created by</span>
                            <span class="property-value-static">${d.creator?$t(d.creator,"avatar-small"):""}<span>${u(d.creator_name||"Unknown")}</span> ${ga(d.creator)}</span>
                        </div>

                        <div class="property-row">
                            <span class="property-label">Created</span>
                            <span class="property-value-static">${new Date(d.created_at).toLocaleDateString()}</span>
                        </div>
                    </div>

                    <div class="sidebar-section sidebar-actions toolbar" aria-label="Issue actions">
                        <button class="icon-btn" data-action="edit" data-issue-id="${m(d.id)}" title="Edit all fields" aria-label="Edit all fields">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                        <label class="icon-btn" title="Attach files">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
                            <input type="file" multiple class="sr-only" data-action="pick-attachments" data-issue-id="${m(d.id)}" aria-label="Attach files">
                        </label>
                        <button class="icon-btn" data-action="show-issue-description-revisions" data-issue-id="${m(d.id)}" title="Description history" aria-label="Description history">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                        </button>
                        <button class="icon-btn icon-btn-danger" data-action="delete" data-issue-id="${m(d.id)}" title="Delete issue" aria-label="Delete issue">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                        </button>
                    </div>
                    </div>
                </aside>
            </div>
        `,yr&&yr.abort(),yr=new AbortController;const{signal:qe}=yr;bI(),qd(d.id),xc("new-comment","mention-suggestions",{projectId:d.project_id}),pf({signal:qe}),wI(qe),jx(Y.querySelector(".detail-main"),d.id,qe),mr(Y);const Je=document.getElementById("new-comment");if(_r=!1,Je){Je.addEventListener("compositionstart",()=>{_r=!0},{signal:qe}),Je.addEventListener("compositionend",()=>{_r=!1},{signal:qe});const S=Rp(d.id);S&&(Je.value=S),Je.addEventListener("input",()=>{ma(d.id,Je.value)}),Je.addEventListener("keydown",G=>{var ve;G.key==="Enter"&&(G.metaKey||G.ctrlKey)&&(G.preventDefault(),(ve=Je.closest("form"))==null||ve.requestSubmit())}),lI("new-comment",{signal:qe,mentionContext:{projectId:d.project_id},placeholder:"Add a comment…",restore:j})}yo=Pe?Pe.id:null,wo=dt?dt.id:null,kI(d);const dn=S=>{var me,Rn;if((S.metaKey||S.ctrlKey)&&S.shiftKey&&(S.key===">"||S.key==="."||S.code==="Period")&&Na()){S.preventDefault();return}if(S.metaKey||S.ctrlKey||S.altKey||document.getElementById("issue-detail-view").classList.contains("hidden")||S.target.tagName==="INPUT"||S.target.tagName==="TEXTAREA"||S.target.tagName==="SELECT"||S.target.isContentEditable||document.querySelector(".modal-overlay:not(.hidden)")||document.querySelector(".description-inline-editor")||ei())return;const G=Gi((me=he())==null?void 0:me.id).byNumber?Nd:de;S.key==="ArrowLeft"&&yo?(S.preventDefault(),G(yo)):S.key==="ArrowRight"&&wo?(S.preventDefault(),G(wo)):S.key==="c"?(S.preventDefault(),S.stopImmediatePropagation(),mI("new-comment")):S.key==="j"?(S.preventDefault(),S.stopImmediatePropagation(),Er(1)):S.key==="k"?(S.preventDefault(),S.stopImmediatePropagation(),Er(-1)):S.key==="d"&&(S.preventDefault(),(Rn=document.querySelector('[data-action="edit-description"]'))==null||Rn.click());const Jo={s:"status",p:"priority",a:"assignee",l:"labels",e:"estimate",t:"type"}[S.key];if(Jo){const ms=document.querySelector(`.property-row[data-field="${Jo}"]`);ms&&(S.preventDefault(),ms.click())}};if(document.addEventListener("keydown",dn,{signal:qe}),H){const S=document.getElementById(H.id);if(S&&(S.focus({preventScroll:!0}),typeof H.start=="number"&&typeof S.setSelectionRange=="function"))try{S.setSelectionRange(H.start,H.end)}catch{}}return J!==null&&window.scrollTo(0,J),n&&(Fd={seq:s,issueId:e}),"rendered"}catch(l){if(n)console.error("Failed to refresh issue detail:",l);else{if(i!==Eo)return"dropped";I("load issue",l);const c=document.querySelector("#issue-detail-content .detail-from-row .issue-detail-description");if(c){const d=(l==null?void 0:l.status)===403||(l==null?void 0:l.status)===404;c.innerHTML=Q(d?{icon:W.issues,heading:"Issue not found",description:"It may have been deleted, or you no longer have access to it",variant:"error"}:{icon:W.issues,heading:"Failed to load issue",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-issue-comments",data:{"issue-id":e}},variant:"error"})}}return"failed"}}async function SI(e,t){if(e.preventDefault(),Td)return!1;const n=document.getElementById("new-comment").value;ma(t,null),Td=!0;try{const i=await h.createComment(t,n);k("Comment added!","success"),Bs(i),await de(t)}catch(i){ma(t,n),I("add comment",i)}finally{Td=!1}return!1}async function TI(e){const t=he()||await h.getIssue(e),n=document.querySelector(".issue-detail-description");if(!n||n.querySelector(".description-inline-editor"))return;const i=n.querySelector(".section-header");i&&(i.style.display="none");const s=n.querySelector(".description-content");if(!s)return;s.innerHTML=`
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
    `,s.classList.remove("empty");const o=document.getElementById("edit-description"),a=mi(e),r=document.getElementById("description-draft-warning");if(a){o.value=a;const c=Pp(e);r&&(c===null||c!==(t.description||""))&&(r.textContent="This description has changed since your draft — review before saving. If you overwrite it, the current version stays recoverable via Description history.",r.classList.remove("hidden"))}xc("edit-description","edit-description-mention-suggestions",{projectId:t.project_id}),o.addEventListener("input",()=>{const c=o.value;c!==(t.description||"")?fn(e,c,t.description||""):fn(e,null);const d=document.getElementById("edit-description-preview");d&&d.style.display!=="none"&&lh()}),o.addEventListener("keydown",c=>{var d,p;c.key==="Enter"&&(c.metaKey||c.ctrlKey)&&(c.preventDefault(),(d=document.getElementById("save-description-edit"))==null||d.click()),c.key==="Escape"&&(c.preventDefault(),c.stopPropagation(),(p=document.getElementById("cancel-description-edit"))==null||p.click())}),o.focus(),document.getElementById("cancel-description-edit").addEventListener("click",()=>{var p,f;if(!((((p=document.getElementById("edit-description"))==null?void 0:p.value)??"")!==(t.description||"")&&!confirm("Discard your unsaved description changes?"))){if(fn(e,null),Ad){de(e,!1);return}i&&(i.style.display=""),Sd(e),s.className=`description-content markdown-body ${t.description?"":"empty"}`,s.setAttribute("data-action","edit-description"),s.setAttribute("data-issue-id",t.id),s.innerHTML=t.description?zn(t.description):'<span class="add-description-link">Add description...</span>',(f=n.querySelector('[data-action="edit-description"]'))==null||f.focus()}});let l=null;document.getElementById("save-description-edit").addEventListener("click",async()=>{var g,b,y;if(Ld)return;const c=(g=document.getElementById("edit-description"))==null?void 0:g.value;if(c===void 0)return;const d=wr?wr.description||"":null;if(d!==null&&d!==(t.description||"")&&d!==c&&d!==l){const E=l!==null;l=d;const $=document.getElementById("description-draft-warning");$&&($.textContent=E?"This description was changed AGAIN by someone else since the last warning, so nothing was saved. Review your text, then Save again to overwrite their newer version. It will stay recoverable via Description history.":"This description was changed by someone else while you were editing, so nothing was saved. Review your text, then Save again to overwrite their version. It will stay recoverable via Description history.",(b=$.scrollIntoView)==null||b.call($,{block:"nearest"}),$.classList.remove("hidden"));return}const p=document.getElementById("save-description-edit");Ld=!0,p&&(p.disabled=!0);const f=window.scrollY;try{await h.updateIssue(e,{description:c}),fn(e,null),k("Description updated","success"),await de(e,!1),window.scrollTo(0,f),(y=document.querySelector('.issue-detail-description [data-action="edit-description"]'))==null||y.focus()}catch(E){I("update description",E)}finally{Ld=!1,p&&(p.disabled=!1)}})}function lh(){const e=document.getElementById("edit-description"),t=document.getElementById("edit-description-preview");if(!e||!t)return;const n=e.value.trim();t.innerHTML=n?zn(n):'<span class="text-muted">Nothing to preview.</span>'}function LI(e){const t=document.getElementById("edit-description-tab-write"),n=document.getElementById("edit-description-tab-preview"),i=document.getElementById("edit-description"),s=document.getElementById("edit-description-preview");if(!t||!n||!i||!s)return;const o=e==="preview";t.classList.toggle("active",!o),n.classList.toggle("active",o),i.style.display=o?"none":"block",s.style.display=o?"block":"none",o?lh():i.focus()}function AI(e){document.getElementById("modal-title").textContent="Add Relation",document.getElementById("modal-content").innerHTML=`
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
    `,z(),document.getElementById("relation-issue-search").focus()}async function CI(e,t){var i;const n=document.getElementById("relation-search-results");if(!e||e.length<2){n.innerHTML='<p class="empty-state-small">Enter a search term to find issues</p>';return}try{const s=(i=C())==null?void 0:i.id,a=(await h.searchIssues(s,e)).filter(r=>r.id!==t);if(a.length===0){n.innerHTML='<p class="empty-state-small">No issues found</p>';return}n.innerHTML=a.map(r=>`
            <div class="link-result-item" data-action="select-issue-for-relation" data-issue-id="${m(r.id)}" data-identifier="${m(r.identifier)}" data-title="${m(r.title)}">
                <span class="link-result-id">${u(r.identifier)}</span>
                <span class="link-result-title">${u(r.title)}</span>
            </div>
        `).join("")}catch{n.innerHTML='<p class="empty-state-small error">Error searching issues</p>'}}function BI(e,t,n){document.getElementById("selected-related-issue-id").value=e,document.getElementById("selected-issue-info").textContent=`${t}: ${n}`,document.getElementById("selected-issue-display").style.display="flex",document.getElementById("relation-search-results").style.display="none",document.getElementById("relation-issue-search").value=t,document.getElementById("add-relation-btn").disabled=!1}function DI(){document.getElementById("selected-related-issue-id").value="",document.getElementById("selected-issue-display").style.display="none",document.getElementById("relation-search-results").style.display="block",document.getElementById("relation-issue-search").value="",document.getElementById("add-relation-btn").disabled=!0,document.getElementById("relation-issue-search").focus()}async function MI(e,t){e.preventDefault();const n=document.getElementById("relation-type").value,i=document.getElementById("selected-related-issue-id").value;if(!i)return k("Please select an issue","error"),!1;try{n==="blocked_by"?await h.createRelation(i,t,"blocks"):await h.createRelation(t,i,n),F(),k("Relation added","success"),de(t)}catch(s){I("add relation",s)}return!1}async function RI(e,t){try{await h.deleteRelation(e,t),k("Relation removed","success"),de(e)}catch(n){I("remove relation",n)}}function Er(e){const t=he();if(!t)return;const n=Rs()||[],i=Ui===t.id?-1:n.findIndex(o=>o.id===t.id);if(i===-1){const o=Gi(t.id),a=e>0?o.nextIssue:o.prevIssue;o.byNumber&&a&&Nd(a.id);return}const s=i+e;s<0||s>=n.length||de(n[s].id)}function ch(e,t){e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button===1||(e.preventDefault(),_e(t))}se({"navigate-issue-by-number":(e,t)=>{e.metaKey||e.ctrlKey||e.shiftKey||e.button===1||(e.preventDefault(),Nd(t.issueId))},"retry-issue-comments":(e,t)=>{de(t.issueId,!1)},"show-detail-dropdown":(e,t,n)=>{nE(e,t.dropdownType,t.issueId,n)},"edit-description":(e,t)=>{if(e.target.closest("a"))return;const n=window.getSelection();n&&!n.isCollapsed&&n.toString().trim()||TI(t.issueId)},"open-gate-document":(e,t)=>ch(e,t.documentId),"open-linked-document":(e,t)=>ch(e,t.documentId),"scroll-to-ticket-gate":()=>{yI()},"save-comment":(e,t)=>{SI(e,t.issueId)},"show-add-relation-modal":(e,t)=>{$r(),AI(t.issueId)},"remove-relation":(e,t)=>{RI(t.issueId,t.relationId)},"show-create-sub-issue-modal":(e,t)=>{$r(),Ff(t.issueId,t.projectId)},"handle-add-relation":(e,t)=>{MI(e,t.issueId)},"search-issues-to-relate":(e,t,n)=>{CI(n.value,t.issueId)},"select-issue-for-relation":(e,t)=>{BI(t.issueId,t.identifier,t.title)},"clear-selected-relation":()=>{DI()},"set-description-editor-mode":(e,t)=>{LI(t.mode)},"scroll-to-comments":e=>{var t;e.preventDefault(),(t=document.getElementById("comments-section"))==null||t.scrollIntoView({behavior:"smooth"})},"navigate-prev-issue":()=>Er(-1),"navigate-next-issue":()=>Er(1),edit:(e,t)=>Zg(t.issueId),delete:(e,t)=>tI(t.issueId)});function jI(e){return e==="gate"?"Sign off":"Approve"}function PI(e){return Object.entries(e||{}).filter(([,t])=>t!=null).map(([t,n])=>`data-${t.replace(/[A-Z]/g,i=>`-${i.toLowerCase()}`)}="${m(String(n))}"`).join(" ")}function dh(e,{approveAction:t,sendBackAction:n=null,data:i={},busy:s=!1,size:o="",sendBackClass:a="ticket-gate-text-btn"}={}){const r=PI(i),l=s?' aria-disabled="true" aria-busy="true"':"",d=[`<button type="button" class="${o==="sm"?"btn btn-primary btn-sm":"btn btn-primary"}" data-action="${m(t)}" ${r}${l}>${jI(e)}</button>`];return n&&d.push(`<button type="button" class="${m(a)}" data-action="${m(n)}" ${r}${l}>Send back…</button>`),d}const qI={gate_pending:"Gate pending",mention:"Mention",assignment:"Assignment",review_requested:"Review requested",agent_status:"Agent",gate_rejected:"Rejected",push_device_added:"New device",children_closed:"Nothing left open",sprint_ritual:"Sprint"};let zi=0,Ft=!1,$e=null,In=null;const Vi=new Set,xo=new Map,uh=new Set(["review_requested","gate_pending","sprint_ritual"]),Ud={all:null,approvals:["review_requested","gate_pending","sprint_ritual"],mentions:["mention"],assigned:["assignment"]};let ot="all";const xt=new Map,sn=new Set,Ki=new Map,xr=new Set,Ut=new Map,yt=new Map;function ph(e){Ut.get(e)===null&&Ut.set(e,zi)}function Gd(e){const t=yt.get(e);t&&t.confirmedAfter===null&&(t.confirmedAfter=zi)}const Ir="inbox-list";let Ae={id:Ir};function NI(e,t,{empty:n="",reload:i=null}={}){Ae={id:e,empty:n,reload:i},$e=null,Rt(mh(t||[])),Qi()}function mh(e){return e.filter(t=>!Ut.has(t.id)).map(t=>{const n=yt.get(t.id);return n&&!t.read_at?{...t,read_at:n.readAt}:t}).filter(t=>!(Ft&&yt.has(t.id)&&t.id!==$e))}function OI(e){for(const[t,n]of Ut)n!==null&&e>n&&Ut.delete(t);for(const[t,n]of yt)n.confirmedAfter!==null&&e>n.confirmedAfter&&yt.delete(t)}function HI(e,t){t!=null&&t.id&&(e==="archived"?(Ut.has(t.id)||Ut.set(t.id,null),ph(t.id)):e==="read"&&Gd(t.id))}async function Wi(){const e=C();if(e){try{const t=await h.getInboxUnreadCount(e.id);qs(t.unread_count||0)}catch(t){console.error("Failed to refresh inbox unread count:",t)}Yi()}}function Yi(){const e=document.getElementById("inbox-unread-badge");if(!e)return;const t=ba();e.textContent=t>99?"99+":String(t),e.classList.toggle("hidden",t===0);const n=document.getElementById("inbox-header-count");n&&(n.textContent=t>0&&ot==="all"?`${t} unread`:"")}async function ni({focusFirst:e=!1,background:t=!1}={}){var o;const n=C();if(!n)return;if(Ae.id!==Ir){const a=document.getElementById(Ae.id);if(a&&!a.closest(".view.hidden")&&B()!=="inbox"){t&&((o=Ae.reload)==null||o.call(Ae));return}Ae={id:Ir}}const i=document.getElementById("inbox-list");if(!i)return;const s=++zi;t||(In={focusFirst:e||!!(In!=null&&In.focusFirst)},$e=null,FI(i));try{const a=await h.getInbox(n.id,{unread:Ft,kinds:Ud[ot],limit:100,includeArchived:ot==="approvals"});if(s!==zi)return;const r=new Set(Ut.keys());OI(s);const l=kh(mh(a||[])),c=In;In=null,c?(Rt(l),Qi(),c.focusFirst&&!Ve()&&zI()):UI(l,r)}catch(a){if(s!==zi)return;In?(In=null,i.innerHTML=Q({icon:W.inbox,heading:"Failed to load inbox",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-inbox"},variant:"error"}),I("load inbox",a)):console.error("Failed to refresh inbox:",a)}Wi()}function FI(e){e.innerHTML=Array(3).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge" style="width: 100px"></div>
                </div>
            </div>
        </div>
    `).join("")}function Sr(e){return e&&[...document.querySelectorAll(`#${Ae.id} .inbox-row`)].find(t=>t.dataset.entryId===e)||null}function fh(e){return(e==null?void 0:e.querySelector(".inbox-row-toggle"))||e||null}function gh(){var n,i;const e=document.activeElement,t=(n=e==null?void 0:e.closest)==null?void 0:n.call(e,`#${Ae.id} .inbox-row`);return t?{entryId:t.dataset.entryId,inPanel:!!e.closest(".inbox-row-expanded-panel"),action:((i=e.dataset)==null?void 0:i.action)||null}:null}function hh(e,t){if(!e)return;const n=Sr(e.entryId);let i=null;n&&e.action&&(i=[...n.querySelectorAll(`[data-action="${e.action}"]`)].find(s=>!!s.closest(".inbox-row-expanded-panel")===e.inPanel)||null),i||(i=fh(n||t)),i==null||i.focus({preventScroll:!0})}function UI(e,t){const n=document.getElementById(Ae.id);if(!n)return;const i=ie(),s=[...n.querySelectorAll(".inbox-row")],o=n.querySelector(".inbox-row.keyboard-selected"),a=(o==null?void 0:o.dataset.entryId)||null,r=o?s.indexOf(o):-1,l=gh(),c=window.scrollY,d=n.scrollTop;let p=e,f=null;if($e&&!e.some(y=>y.id===$e)){const y=i.find(E=>E.id===$e);if(y&&Ft&&!t.has($e)){p=[...e];const E=p.findIndex($=>$.created_at<y.created_at);p.splice(E===-1?p.length:E,0,y),p=kh(p),uh.has(y.kind)&&(f=y)}else $e=null}Rt(p),Qi(),f&&Tr(f);let g=-1;a&&(g=p.findIndex(y=>y.id===a),g===-1&&p.length&&(g=Math.min(r,p.length-1))),g>=0?Io(g,{focus:!1}):va(-1);const b=g>=0?n.querySelectorAll(".inbox-row")[g]:null;hh(l,b),n.scrollTop!==d&&(n.scrollTop=d),window.scrollY!==c&&window.scrollTo(0,c)}function GI(e,t){if(!(t!=null&&t.id))return!1;const n=ie().find(i=>i.id===t.id);return e==="read"?!n||!!n.read_at:e==="archived"?!n:!1}function Sn(e){const t=ie();for(const n of new Set(e)){const i=Sr(n),s=t.find(l=>l.id===n);if(!i||!s)continue;const o=i.contains(document.activeElement)?gh():null,a=document.createElement("template");a.innerHTML=Ar(s).trim();const r=a.content.firstElementChild;i.classList.contains("keyboard-selected")&&r.classList.add("keyboard-selected"),i.replaceWith(r),hh(o,r)}}function Io(e,{focus:t=!0}={}){const n=document.querySelectorAll(`#${Ae.id} .inbox-row`);if(n.forEach(s=>s.classList.remove("keyboard-selected")),n.length===0){va(-1);return}const i=Math.max(0,Math.min(e,n.length-1));n[i].classList.add("keyboard-selected"),va(i),t&&fh(n[i]).focus({preventScroll:!0})}function zI(){Io(0)}async function ii(e){const t=ie(),n=t.findIndex(a=>a.id===e);if(n===-1)return;const i=t[n],s=!i.read_at,o=!!i.archived_at;if($e===e&&($e=null),xo.delete(e),xt.delete(e),xr.delete(e),Ki.delete(e),Ut.set(e,null),Rt(t.filter(a=>a.id!==e)),s&&qs(Math.max(0,ba()-1)),Qi(),Yi(),Io(n,{focus:!Ve()}),!o)try{await h.archiveInbox(e),ph(e)}catch(a){Ut.delete(e),console.error("Failed to archive inbox entry:",a)}}function vh(e){var s,o;const t=ie(),n=t.findIndex(a=>a.id===e);if(n===-1)return;const i=$e;$e=i===e?null:e,$e===e&&(bh(e),Tr(t[n])),Sn([i,e]),Io(n),$e===e&&((o=(s=Sr(e))==null?void 0:s.scrollIntoView)==null||o.call(s,{block:"nearest"}))}function bh(e){const t=ie(),n=t.find(s=>s.id===e);if(!n||n.read_at)return;const i=new Date().toISOString();n.read_at=i,yt.set(e,{readAt:i,confirmedAfter:null}),Rt([...t]),qs(Math.max(0,ba()-1)),Yi(),h.markInboxRead(e).then(()=>Gd(e),s=>{var a;((a=yt.get(e))==null?void 0:a.readAt)===i&&yt.delete(e);const o=ie().find(r=>r.id===e);o&&o.read_at===i&&(o.read_at=null,Rt([...ie()]),Sn([e])),Wi(),I("mark inbox entry read",s)})}function VI(e){var i;const n=ie().findIndex(s=>s.id===e);if(n!==-1){if(bh(e),Ft)$e===e&&($e=null),Rt(ie().filter(s=>s.id!==e)),Qi(),Io(n);else if(Sn([e]),!document.activeElement||document.activeElement===document.body){const s=Sr(e);(i=s==null?void 0:s.querySelector(".inbox-row-toggle"))==null||i.focus({preventScroll:!0})}}}function KI(){if($e===null)return!1;const e=$e;return $e=null,Sn([e]),!0}function yh(e,t){document.querySelectorAll(`#${Ae.id} [data-action="reassign-inbox-entry"]`).forEach(n=>{n.dataset.entryId===e&&(t?(n.setAttribute("aria-disabled","true"),n.setAttribute("aria-busy","true")):(n.removeAttribute("aria-disabled"),n.removeAttribute("aria-busy")))})}function WI(e){if(Vi.has(e))return;const t=ie().find(d=>d.id===e);if(!t||!t.issue_id||!t.source_user_id)return;const n=t.source_user_name||"sender",i=t.issue_identifier||"this ticket",s=xo.get(e)||"",o=s?`Already posted on ${u(i)}. Submitting reassigns it to ${u(n)} without posting it again, unless you change it.`:`Posted on ${u(i)} before it is reassigned, so ${u(n)} knows why.`;document.getElementById("modal-title").textContent=`Reassign ${i} back to ${n}`,document.getElementById("modal-content").innerHTML=`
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
    `;const a=document.getElementById("inbox-reassign-form"),r=document.getElementById("inbox-reassign-comment"),l=document.getElementById("inbox-reassign-error");r.addEventListener("input",()=>{r.value.trim()&&l.classList.add("hidden")}),r.addEventListener("keydown",d=>{d.key==="Enter"&&(d.metaKey||d.ctrlKey)&&(d.preventDefault(),a.requestSubmit?a.requestSubmit():a.dispatchEvent(new Event("submit",{cancelable:!0})))});let c=!1;a.addEventListener("submit",async d=>{var y;if(d.preventDefault(),c)return;if(!ie().some(E=>E.id===e)){k(`That inbox item is gone, so ${i} was not reassigned.`,"warning"),a.isConnected&&F();return}const p=r.value.trim();if(!p){l.classList.remove("hidden"),r.focus();return}const f=document.getElementById("inbox-reassign-submit");c=!0,f&&(f.disabled=!0);const g=await YI(e,p);c=!1;const b=a.isConnected&&Ve();if(g){if(b&&(F(),!document.activeElement||document.activeElement===document.body)){const E=document.querySelector(`#${Ae.id} .inbox-row.keyboard-selected`);(y=E==null?void 0:E.querySelector(".inbox-row-toggle"))==null||y.focus({preventScroll:!0})}}else f&&f.isConnected&&(f.disabled=!1)}),z()}async function YI(e,t){if(Vi.has(e))return!1;const n=ie().find(r=>r.id===e);if(!n||!n.issue_id||!n.source_user_id)return!1;const i=typeof t=="string"?t.trim():"";if(!i)return!1;const s=n.source_user_name||"sender",o=n.issue_identifier||"issue";Vi.add(e),yh(e,!0);const a=(r,l)=>(Vi.delete(e),yh(e,!1),I(r,l),!1);if(xo.get(e)!==i){let r;try{r=await h.createComment(n.issue_id,i)}catch(l){return a(`comment on ${o}`,l)}xo.set(e,i),Bs(r)}try{await h.updateIssue(n.issue_id,{assignee_id:n.source_user_id})}catch(r){return a(`reassign ${o} back to ${s}`,r)}return Vi.delete(e),xo.delete(e),ii(e),!0}function QI(){wh(!Ft)}function wh(e){e!==Ft&&(Ft=e,document.querySelectorAll('[data-action="set-inbox-filter"]').forEach(t=>{const n=t.dataset.filter==="unread"===Ft;t.classList.toggle("active",n),t.setAttribute("aria-pressed",n?"true":"false")}),ni({focusFirst:!0}))}function ZI(e){!(e in Ud)||e===ot||(ot=e,$h(),ni({focusFirst:!0}))}function XI(){const e=new URLSearchParams(window.location.search).get("kind");!e||!(e in Ud)||e===ot||(ot=e,$h())}function $h(){document.querySelectorAll('[data-action="mark-all-inbox-read"]').forEach(e=>{e.disabled=ot!=="all",e.title=ot==="all"?"":"Only on Everything: it marks every kind read"}),Yi(),document.querySelectorAll('[data-action="set-inbox-kind"]').forEach(e=>{const t=e.dataset.kind===ot;e.classList.toggle("active",t),e.setAttribute("aria-pressed",t?"true":"false")})}async function Tr(e,{force:t=!1}={}){var o;if(!e||!zd(e)||e.state==="resolved")return;const n=xt.get(e.id),i={};xt.set(e.id,(n==null?void 0:n.state)==="ready"&&!t?{...n,token:i}:{state:"loading",token:i}),t&&Sn([e.id]);let s;try{if(e.kind==="sprint_ritual"){const a=await h.getLimboStatus(e.project_id);s={state:"ready",ritual:a!=null&&a.in_limbo&&(a.pending_rituals||[]).find(l=>l.id===e.ritual_id)||null,decided:null,sprintClosed:!(a!=null&&a.in_limbo)}}else{const a=await h.getTicketRitualsStatus(e.issue_id),r=((a==null?void 0:a.pending_rituals)||[]).find(c=>c.id===e.ritual_id)||null,l=r?null:((a==null?void 0:a.completed_rituals)||[]).find(c=>c.id===e.ritual_id)||null;s={state:"ready",ritual:r,decided:l}}}catch(a){console.error("Failed to load ritual for inbox entry:",a),s=(n==null?void 0:n.state)==="ready"&&!t?n:{state:"error"}}((o=xt.get(e.id))==null?void 0:o.token)===i&&(xt.set(e.id,s),Sn([e.id]))}function kh(e){if(ot!=="approvals")return e;const t=e.filter(n=>n.kind==="sprint_ritual");return t.length?[...t,...e.filter(n=>n.kind!=="sprint_ritual")]:e}function JI(e){e&&Z()===e&&io()}function zd(e){return!uh.has(e.kind)||!e.ritual_id?!1:e.kind==="sprint_ritual"?!!e.project_id:!!e.issue_id}function Vd(e,t){return e.kind==="sprint_ritual"?(t==null?void 0:t.approval_mode)==="gate"?"gate":"review":e.kind==="review_requested"?"review":"gate"}function eS(e){return(e.actions||[]).some(t=>t.kind==="approve")}function tS(e){return(e.actions||[]).length>0}function nS(e){var c;const t=d=>({meta:"",body:`<div class="inbox-decision-status">${d}</div>`});if(e.state==="resolved")return t("Already decided. Nothing is waiting on you here.");const n=xt.get(e.id);if(!n||n.state==="loading")return{meta:"",body:'<div class="inbox-decision-status" role="status">Loading the attestation…</div>'};if(n.state==="error")return t(`Couldn’t load the attestation.
            <button type="button" class="ticket-gate-text-btn accent" data-action="retry-inbox-decision"
                data-entry-id="${m(e.id)}">Try again</button>`);const i=n.ritual;if(!i){if(n.sprintClosed)return t("The sprint has closed. Nothing is waiting on you here.");if(e.kind==="sprint_ritual")return t("Already done. Nothing is waiting on you here.");if(n.decided){const d=(c=n.decided.attestation)==null?void 0:c.approved_by_name;return t(`Already decided${d?` by ${u(d)}`:""}. Nothing is waiting on you here.`)}return t("This ritual no longer applies to the ticket. Open it to see where it stands.")}const s=Vd(e,i)==="review",o=i.last_rejection&&!i.last_rejection.superseded_at?i.last_rejection:null,a=i.prompt?`<details class="inbox-decision-asks" data-entry-id="${m(e.id)}"${xr.has(e.id)?" open":""}><summary>What ${u(i.name)} asks</summary>
               <div class="inbox-decision-asks-text markdown-body">${ft(i.prompt)}</div></details>`:"";let r="";e.kind==="sprint_ritual"&&s&&!i.attestation?r='<div class="inbox-decision-status">Waiting on an attestation.</div>':s&&!xn(i)?r=o?`<div class="inbox-decision-status">Sent back by ${u(o.rejected_by_name||"someone")}: “${u(o.note||"")}”. Waiting on a new attestation.</div>`:'<div class="inbox-decision-status">Not attested any more. Waiting on a new attestation.</div>':!s&&o&&(r=`<div class="inbox-decision-status">Sent back by ${u(o.rejected_by_name||"someone")}: “${u(o.note||"")}”.</div>`);const l=i.attestation;return s?l?{meta:_h(l.attested_by_name||"Someone","attested"),body:`<div class="inbox-expanded-body inbox-expanded-markdown">
                ${l.note?`<div class="markdown-body">${ft(l.note)}</div>`:'<div class="text-muted">No note.</div>'}
                ${Ug(l)}
            </div>`,after:kd(i)+a+r}:{meta:"",body:"",after:a+r}:{meta:"Waiting on a sign-off",body:i.prompt?`<div class="inbox-expanded-body inbox-expanded-markdown"><div class="markdown-body">${ft(i.prompt)}</div></div>`:"",after:r}}function _h(e,t){return`${u(e)} ${u(t)}`}const iS={assignment:"assigned you this",mention:"mentioned you",review_requested:"attested",gate_rejected:"sent it back",agent_status:"changed your agent"};function Lr(e){const t=xt.get(e.id),n=(t==null?void 0:t.state)==="ready"?t.ritual:null;if(!n||!eS(e))return null;if(e.kind==="sprint_ritual")return n.approval_mode==="gate"?n.attestation?null:n:n.attestation&&!n.attestation.approved_at?n:null;if(e.kind==="review_requested")return xn(n)?n:null;const i=n.last_rejection&&!n.last_rejection.superseded_at;return!n.attestation&&!i?n:null}function sS(e){if(!zd(e))return[];const t=Lr(e);if(e.kind==="sprint_ritual"){if(!t)return[];const a=Vd(e,t);return dh(a,{approveAction:a==="review"?"approve-inbox-entry":"sign-off-inbox-entry",size:"sm",busy:sn.has(e.id),data:{entryId:e.id,ritualId:t.id,projectId:e.project_id,ritualName:t.name,...a==="gate"?{ritualArtifact:t.artifact||""}:{}}})}const n=tS(e)?`<button type="button" class="inbox-action-btn" data-action="comment-inbox-entry"
        data-entry-id="${m(e.id)}">Comment…</button>`:"";if(!t)return n?[n]:[];const i=e.kind==="review_requested",[s,o]=dh(i?"review":"gate",{approveAction:i?"approve-inbox-entry":"sign-off-inbox-entry",sendBackAction:"send-back-inbox-entry",size:"sm",sendBackClass:"inbox-action-btn",busy:sn.has(e.id),data:{entryId:e.id,ritualId:t.id,issueId:e.issue_id,ritualName:t.name,...i?{}:{ritualArtifact:t.artifact||""}}});return[s,o,n].filter(Boolean)}const oS=()=>["approve-inbox-entry","sign-off-inbox-entry","send-back-inbox-entry","comment-inbox-entry"].map(e=>`#${Ae.id} [data-action="${e}"]`).join(", ");function Eh(e,t){document.querySelectorAll(oS()).forEach(n=>{n.dataset.entryId===e&&(t?(n.setAttribute("aria-disabled","true"),n.setAttribute("aria-busy","true")):(n.removeAttribute("aria-disabled"),n.removeAttribute("aria-busy")))})}async function Kd(e,{comment:t=null}={}){if(sn.has(e))return!1;const n=ie().find(l=>l.id===e),i=n?Lr(n):null;if(!i)return n&&k("This is no longer waiting on a decision from you.","error"),!1;const s=Vd(n,i)==="review",o=n.kind==="sprint_ritual";sn.add(e),Eh(e,!0);const a=`${s?"approve":"sign off on"} ${i.name}`;try{t&&s&&Ki.get(e)!==t&&(Bs(await h.createComment(n.issue_id,t)),Ki.set(e,t)),o?s?await h.approveAttestation(i.id,n.project_id):await h.completeGateRitual(i.id,n.project_id,t||null):s?await h.approveTicketRitual(i.id,n.issue_id):await h.completeTicketGateRitual(i.id,n.issue_id,t||null)}catch(l){return sn.delete(e),Eh(e,!1),I(a,l),Tr(n,{force:!0}),!1}sn.delete(e),xt.delete(e),Ki.delete(e);const r=n.issue_identifier?` on ${n.issue_identifier}`:"";return o&&JI(n.project_id),k(`${s?"Approved":"Signed off on"} ${i.name}${r}.`,"success"),ii(e),!0}function aS(e){if(sn.has(e.entryId))return;const t=ie().find(n=>n.id===e.entryId);if((t==null?void 0:t.kind)==="sprint_ritual"){const n=e.entryId;Jm(e.ritualId,e.projectId,e.ritualName,e.ritualArtifact||"",()=>{xt.delete(n),ii(n)});return}if(e.ritualArtifact){const n=e.entryId;tf(e.ritualId,e.issueId,e.ritualName,e.ritualArtifact,()=>{xt.delete(n),ii(n)});return}Kd(e.entryId)}function rS(e){const t=e.entryId;sn.has(t)||ef(e.ritualId,e.issueId,e.ritualName,()=>{xt.delete(t),ii(t)})}function lS(e){const t=ie().find(c=>c.id===e);if(!t||!t.issue_id||sn.has(e))return;const n=Lr(t),i=!!n&&!(t.kind==="gate_pending"&&n.artifact),s=t.kind==="review_requested"?"Comment and approve":"Comment and sign off",o=t.issue_identifier||"the ticket";document.getElementById("modal-title").textContent=`Comment on ${o}`,document.getElementById("modal-content").innerHTML=`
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
    `;const a=document.getElementById("inbox-comment-form"),r=document.getElementById("inbox-comment-text"),l=document.getElementById("inbox-comment-error");r.addEventListener("input",()=>{r.value.trim()&&l.classList.add("hidden")}),r.addEventListener("keydown",c=>{if(c.key==="Enter"&&(c.metaKey||c.ctrlKey)){c.preventDefault();const d=a.querySelector('button.btn-primary[type="submit"]');a.requestSubmit?a.requestSubmit(d||void 0):d==null||d.click()}}),a.addEventListener("submit",async c=>{var b,y;if(c.preventDefault(),!r.value.trim()){l.classList.remove("hidden"),r.focus();return}const d=[...a.querySelectorAll('button[type="submit"]')];d.forEach(E=>{E.disabled=!0});const p=((b=c.submitter)==null?void 0:b.value)==="decide";if(await cS(e,r.value,{decide:p})){F();return}d.forEach(E=>{document.contains(E)&&(E.disabled=!1)});const g=ie().find(E=>E.id===e);(!g||!Lr(g))&&((y=a.querySelector('button[value="decide"]'))==null||y.remove())}),z(),r.focus()}async function cS(e,t,{decide:n=!1}={}){const i=(t||"").trim(),s=ie().find(a=>a.id===e);if(!i||!s||!s.issue_id)return!1;if(n)return Kd(e,{comment:i});if(Ki.get(e)===i)return Ki.delete(e),k(`Comment posted on ${s.issue_identifier||"the ticket"}.`,"success"),!0;let o;try{o=await h.createComment(s.issue_id,i)}catch(a){return I(`comment on ${s.issue_identifier||"the ticket"}`,a),!1}return Bs(o),k(`Comment posted on ${s.issue_identifier||"the ticket"}.`,"success"),!0}const dS='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>',uS='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="12" height="3" rx="1"/><path d="M3 6v6.5a1 1 0 001 1h8a1 1 0 001-1V6M6.5 9h3"/></svg>';function pS(e){const t=[...(e||"").trim()][0];return t?t.toUpperCase():"•"}function Ar(e){const t=!e.read_at,n=e.id===$e,i=qI[e.kind]||e.kind,s=`badge badge-inbox-${e.kind}`,o=e.kind==="sprint_ritual"&&e.project_id?oe().find(c=>c.id===e.project_id):null,a=e.issue_identifier||e.document_title||(o==null?void 0:o.name)||"",r=[`data-entry-id="${m(e.id)}"`,e.issue_id?`data-issue-id="${m(e.issue_id)}"`:"",e.document_id?`data-document-id="${m(e.document_id)}"`:""].filter(Boolean).join(" "),l=`inbox-panel-${e.id}`;return`
        <div class="inbox-row${t?" inbox-row-unread":""}${n?" inbox-row-expanded":""}"
             ${r}>
            <div class="inbox-row-main">
                <button type="button" class="inbox-row-toggle" data-action="toggle-inbox-expand"
                        data-entry-id="${m(e.id)}"
                        aria-expanded="${n?"true":"false"}"${n?` aria-controls="${m(l)}"`:""}>
                    ${t?'<span class="inbox-row-unread-dot" title="Unread"></span>':'<span class="inbox-row-dot-spacer" aria-hidden="true"></span>'}
                    <span class="inbox-row-avatar" aria-hidden="true">${u(pS(e.source_user_name))}</span>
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
                ${n?mS(e,a,l):""}
            </div>
            <div class="inbox-row-meta">
                <span class="inbox-row-hover-actions">
                    ${t?`<button type="button" class="inbox-row-action" data-action="mark-inbox-read"
                        data-entry-id="${m(e.id)}" title="Mark read" aria-label="Mark read">${dS}</button>`:""}
                    ${e.archived_at?"":`<button type="button" class="inbox-row-archive inbox-row-action" data-action="archive-inbox-entry"
                        data-entry-id="${m(e.id)}" title="Archive (e)" aria-label="Archive">${uS}</button>`}
                </span>
                <span class="inbox-row-time">${u(Uw(e.created_at))}</span>
            </div>
        </div>
    `}function mS(e,t,n){const i=e.kind==="assignment"&&e.source_user_id&&e.issue_id,s=e.issue_id||e.document_id,o=e.source_user_name,a=t?`Open ${u(t)}`:"Open",r=zd(e),l=[...r?sS(e):[],i?`<button type="button" class="inbox-action-btn" data-action="reassign-inbox-entry"
                    data-entry-id="${m(e.id)}"${Vi.has(e.id)?' aria-disabled="true" aria-busy="true"':""}>Reassign back${o?` to ${u(o)}`:""}</button>`:"",s?`<button type="button" class="inbox-action-btn" data-action="open-inbox-full"
                    data-entry-id="${m(e.id)}"
                    ${e.issue_id?`data-issue-id="${m(e.issue_id)}"`:""}
                    ${e.document_id?`data-document-id="${m(e.document_id)}"`:""}>${a}</button>`:"",e.archived_at?"":`<button type="button" class="inbox-action-btn" data-action="archive-inbox-entry"
                data-entry-id="${m(e.id)}">Archive</button>`].filter(Boolean).join(""),c=r?nS(e):null,d=iS[e.kind],p=o&&e.source_user_id!==e.recipient_user_id,f=c?c.meta:p&&d?_h(o,d):"",g=c?c.body:e.body?`<div class="inbox-expanded-body">${u(e.body)}</div>`:"";return`
        <div class="inbox-row-expanded-panel" id="${m(n)}" role="region"
             aria-label="${m(e.title)}">
            ${f?`<div class="inbox-expanded-source">${f}</div>`:""}
            ${g||""}
            ${(c==null?void 0:c.after)||""}
            <div class="inbox-action-bar">${l}</div>
        </div>
    `}const xh={all:{noun:"items",heading:"Inbox zero",description:"Approvals, mentions, assignments, and more will show up here."},approvals:{noun:"approvals",heading:"Nothing to approve",description:"Reviews, gates and sprint rituals waiting on you show up here. Rituals are the checks a project runs when tickets are claimed or closed and when a sprint closes."},mentions:{noun:"mentions",heading:"No mentions",description:"Comments that @mention you will show up here."},assigned:{noun:"assignments",heading:"Nothing newly assigned",description:"Tickets someone assigns to you will show up here."}};function Qi(){const e=document.getElementById(Ae.id);if(!e)return;const t=ie();if(Ae.id!==Ir){e.innerHTML=t.length?t.map(Ar).join(""):Ae.empty||"";return}if(t.length===0){const n=xh[ot]||xh.all;e.innerHTML=Q({icon:W.inbox,heading:Ft?`No unread ${n.noun}`:n.heading,description:Ft?"Nothing unread right now.":n.description});return}e.innerHTML=gS(t)}function fS(e,t=new Date){const n=new Date(e);if(Number.isNaN(n.getTime()))return"Older";const i=o=>new Date(o.getFullYear(),o.getMonth(),o.getDate()).getTime(),s=Math.round((i(t)-i(n))/864e5);return s<=0?"Today":s===1?"Yesterday":s<7?"Last 7 days":"Older"}function gS(e){let t="";if(ot==="approvals"){const i=[];for(;e.length&&e[0].kind==="sprint_ritual";)i.push(e[0]),e=e.slice(1);i.length&&(t=`
        <section class="inbox-group inbox-sprint-close" aria-labelledby="inbox-group-sprint">
            <h3 class="inbox-group-header" id="inbox-group-sprint">Sprint close <span class="section-count">${i.length}</span></h3>
            <p class="inbox-group-note text-muted">The sprint closes when these are done.</p>
            ${i.map(s=>Ar(s)).join("")}
        </section>`)}const n=[];for(const i of e){const s=fS(i.created_at),o=n[n.length-1];o&&o.label===s?o.entries.push(i):n.push({label:s,entries:[i]})}return t+n.map((i,s)=>`
        <section class="inbox-group" aria-labelledby="inbox-group-${s}">
            <h3 class="inbox-group-header" id="inbox-group-${s}">${u(i.label)}</h3>
            ${i.entries.map(o=>Ar(o)).join("")}
        </section>
    `).join("")}async function hS(e){var s;const t=ie().find(o=>o.id===e);if(!t||t.read_at)return;const n=new Date().toISOString();yt.set(e,{readAt:n,confirmedAfter:null});try{await h.markInboxRead(e)}catch(o){((s=yt.get(e))==null?void 0:s.readAt)===n&&yt.delete(e);const a=ie().find(r=>r.id===e);a&&a.read_at===n&&(a.read_at=null,Rt([...ie()]),Sn([e])),console.error("Failed to mark inbox entry read:",o);return}Gd(e);const i=ie().find(o=>o.id===e);i&&!i.read_at?(i.read_at=n,Rt([...ie()]),qs(Math.max(0,ba()-1)),Yi(),Sn([e])):Wi()}async function vS(){const e=C();if(!(!e||ot!=="all"))try{await h.markAllInboxRead(e.id);const t=new Date().toISOString();for(const n of ie())n.read_at||yt.set(n.id,{readAt:t,confirmedAfter:zi});Rt(ie().map(n=>({...n,read_at:n.read_at||t}))),qs(0),Yi(),Qi(),B()==="inbox"&&ni({background:!0})}catch(t){I("mark all inbox entries read",t)}}function bS(e){e.entryId&&hS(e.entryId),e.issueId?de(e.issueId):e.documentId&&_e(e.documentId)}function yS(e){var n,i;const t=(n=e==null?void 0:e.dataset)==null?void 0:n.entryId;t&&((i=ie().find(s=>s.id===t))!=null&&i.archived_at||ii(t))}function wS(e){var t;(t=e==null?void 0:e.dataset)!=null&&t.entryId&&vh(e.dataset.entryId)}const $S='a[href], button, input, textarea, select, label, summary, [contenteditable]:not([contenteditable="false"])';function kS(e,t){if(!e||e===t||!e.closest)return!1;const n=e.closest($S);return n&&n!==t&&(t!=null&&t.contains(n))?!0:!!e.closest(".inbox-row-expanded-panel")}function _S(e){var n;const t=typeof window<"u"?(n=window.getSelection)==null?void 0:n.call(window):null;return!t||t.isCollapsed||t.toString()===""||!e?!1:e.contains(t.anchorNode)||e.contains(t.focusNode)}typeof document<"u"&&document.addEventListener("toggle",e=>{var n;const t=e.target;!((n=t==null?void 0:t.classList)!=null&&n.contains("inbox-decision-asks"))||!t.dataset.entryId||(t.open?xr.add(t.dataset.entryId):xr.delete(t.dataset.entryId))},!0),se({"toggle-inbox-expand":(e,t,n)=>{var i;e.type==="keydown"&&e.defaultPrevented||e.type==="click"&&_S((i=n==null?void 0:n.closest)==null?void 0:i.call(n,".inbox-row"))||kS(e.target,n)||(e.preventDefault(),t.entryId&&vh(t.entryId))},"open-inbox-full":(e,t)=>{e.preventDefault(),bS(t)},"reassign-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&WI(t.entryId)},"close-inbox-reassign":e=>{e.preventDefault(),F()},"archive-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&ii(t.entryId)},"toggle-inbox-unread-filter":()=>QI(),"set-inbox-filter":(e,t)=>wh(t.filter==="unread"),"mark-inbox-read":(e,t)=>{e.preventDefault(),t.entryId&&VI(t.entryId)},"mark-all-inbox-read":()=>vS(),"set-inbox-kind":(e,t)=>ZI(t.kind),"approve-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&Kd(t.entryId)},"sign-off-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&aS(t)},"send-back-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&rS(t)},"close-inbox-comment":e=>{e.preventDefault(),F()},"comment-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&lS(t.entryId)},"retry-inbox-decision":(e,t)=>{e.preventDefault();const n=ie().find(i=>i.id===t.entryId);n&&Tr(n,{force:!0})},"retry-load-inbox":()=>ni({focusFirst:!0})});let So=[],Zi=[],si=[];function Wd(){return So}function Ih(e){So=Array.isArray(e)?e:[],Sh()}function It(){return Zi}async function Cr(e=null){try{So=await(e||h.getMyTeams()),Sh()}catch(t){I("load teams",t)}}function Sh(){const e=document.getElementById("team-list");So.length===0?e.innerHTML='<div class="dropdown-item" style="color: var(--text-secondary)">No teams yet</div>':e.innerHTML=So.map(t=>`
            <button class="dropdown-item" data-action="select-team" data-team-json="${m(JSON.stringify(t))}">${u(t.name)}</button>
        `).join("")}async function Br(e,t=!1,{seed:n=null}={}){oi=null,vi(e),Ch(),document.getElementById("current-team-name").textContent=e.name;const i=document.getElementById("mobile-team-name");i&&(i.textContent=e.name);const s=document.getElementById("team-description-text");if(s&&(s.textContent=e.description||""),document.getElementById("team-dropdown").classList.add("hidden"),Zm(e.id),n&&xS(n)){let o=!1;try{IS(n),oi=e.id,t?pc():O(B()||"my-issues"),o=!0}catch(a){console.error("Failed to paint from the boot cache:",a),oi=null}if(o){Th(e).catch(a=>console.error("Failed to refresh team data:",a));return}}await Th(e),t?pc():O(B()||"my-issues")}let oi=null;function ES(){var e;return oi&&oi===((e=C())==null?void 0:e.id)?oi:null}async function Th(e){var t;await Promise.all([gt(),GS(),TS(),S$(),Wi()]),((t=C())==null?void 0:t.id)===e.id&&(oi=e.id)}function xS(e){const t=new URLSearchParams(window.location.search).get("project");return!t||Array.isArray(e.projects)&&e.projects.some(n=>n.id===t)}function IS(e){Yw(Array.isArray(e.projects)?e.projects:[]),bm(),vm(),js(Array.isArray(e.labels)?e.labels:[]),Zi=Array.isArray(e.members)?e.members:[],x$(e.agents),zs(It,ht),$i(),z$(e.issues)}function Lh(){document.getElementById("team-dropdown").classList.toggle("hidden")}function SS(){document.getElementById("user-dropdown").classList.toggle("hidden")}async function TS(){var t,n;const e=(t=C())==null?void 0:t.id;if(e)try{const i=await h.getTeamMembers(e);if(((n=C())==null?void 0:n.id)!==e)return;Zi=i,zs(It,ht),$i()}catch(i){console.error("Failed to load team members:",i),I("load team members",i)}}function LS(){return Array(3).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
            </div>
        </div>
    `).join("")}let Yd=0;async function Ah(){var n,i;const e=(n=C())==null?void 0:n.id;if(!e)return;const t=++Yd;try{const s=await h.getTeamMembers(e);if(t!==Yd||((i=C())==null?void 0:i.id)!==e)return;Zi=s,zs(It,ht),$i()}catch(s){if(t!==Yd)return;Zi=[],I("load team members",s)}AS()}function Xi(){var n;const e=(n=re())==null?void 0:n.id,t=Zi.find(i=>i.user_id===e);return(t==null?void 0:t.role)==="admin"||(t==null?void 0:t.role)==="owner"}function AS(){var t;const e=Xi();for(const n of["invite-member-btn","edit-team-btn"])(t=document.getElementById(n))==null||t.classList.toggle("hidden",!e)}let Dr=0;async function Mr(){var i;if(!C())return;const e=++Dr,t=C().id,n=document.getElementById("team-invitations-list");n&&(n.innerHTML=LS());try{const s=await h.getTeamInvitations(t);if(e!==Dr||((i=C())==null?void 0:i.id)!==t)return;si=s,Qd()}catch(s){if(e!==Dr)return;if((s==null?void 0:s.status)===403){si=[],Qd();return}console.error("Failed to load team invitations:",s),Bh(!0),document.getElementById("team-invitations-list").innerHTML=`
      <div class="empty-state empty-state-error" style="padding: 1rem">
        <h3>Couldn't load invitations</h3>
        <button class="btn btn-secondary btn-small" data-action="retry-load-team-invitations">Retry</button>
      </div>
    `}}function Ch(){Dr++,si=[],Qd()}function Bh(e){var t;(t=document.getElementById("people-invitations"))==null||t.classList.toggle("hidden",!e)}function Qd(){const e=document.getElementById("team-invitations-list");if(!e)return;const t=document.getElementById("people-invitations-count");if(t&&(t.textContent=String(si.length)),Bh(si.length>0),si.length===0){e.innerHTML="";return}const n=Xi();e.innerHTML=si.map(i=>`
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
    `).join("")}function Dh(){document.getElementById("modal-title").textContent="Invite Team Member",document.getElementById("modal-content").innerHTML=`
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
    `,z()}async function CS(e){e.preventDefault();const t=document.getElementById("invite-email").value,n=document.getElementById("invite-role").value;try{const i=await h.createInvitation(C().id,t,n);if(await Mr(),i&&i.accept_url)return MS(t,DS(i.accept_url),i.email_queued===!0),!1;F(),k("Invitation created. An email was queued; delivery isn't confirmed.","info")}catch(i){BS(i)?k(`${i.message} Its Cancel button is under Pending Invitations.`,"error"):I("send invitation",i)}return!1}function BS(e){if((e==null?void 0:e.status)!==409)return!1;const t=e.detail;return t&&typeof t=="object"?t.error_code==="invitation_pending":typeof t=="string"&&t.includes("pending invitation")}function Mh(e){let t=String(e??"").trim();if(!t||/[/?#@\\\s%]/.test(t))return!1;t.includes(":")&&!t.startsWith("[")&&(t=`[${t}]`);let n;try{n=new URL(`http://${t}/`).hostname}catch{return!1}return n=n.replace(/\.$/,""),n==="localhost"||n.endsWith(".localhost")||/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(n)||n==="0.0.0.0"?!0:/^\[::(1|ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}|ffff:0:0)?\]$/.test(n)}function DS(e,t=window.location.origin){let n,i;try{n=new URL(e),i=new URL(t)}catch{return e}return!Mh(n.hostname)||Mh(i.hostname)?e:i.origin+n.pathname}function MS(e,t,n=!1){var o;const i=u(e),s=n?`An email was queued to ${i}; delivery isn't confirmed, so you can also pass on this link. You won't be able to see it again.`:`This server does not send email: send this link to ${i} yourself. You won't be able to see it again.`;document.getElementById("modal-title").textContent="Invitation Created",document.getElementById("modal-content").innerHTML=`
        <div class="api-key-created">
            <p class="warning-text">${s}</p>
            <div class="api-key-display">
                <code id="invite-link">${u(t)}</code>
                <button type="button" class="btn btn-secondary" data-action="copy-invite-link">Copy link</button>
            </div>
            <button type="button" class="btn btn-secondary" data-action="dismiss-invite-link">Done</button>
        </div>
    `,Ve()||z(),(o=document.querySelector('[data-action="copy-invite-link"]'))==null||o.focus(),Rh()}function Rh(e="invite-link"){const t=document.getElementById("modal-overlay");if(!t||typeof MutationObserver>"u")return;const n=new MutationObserver(()=>{if(!t.classList.contains("hidden"))return;n.disconnect(),document.getElementById(e)&&(document.getElementById("modal-content").innerHTML="")});n.observe(t,{attributes:!0,attributeFilter:["class"]})}async function RS(){const e=document.getElementById("invite-link");if(e)try{await navigator.clipboard.writeText(e.textContent),k("Invitation link copied","success")}catch{const t=document.createRange();t.selectNodeContents(e);const n=window.getSelection();n.removeAllRanges(),n.addRange(t),k("Could not copy: the link is selected, copy it by hand","error")}}async function jS(e){let t;try{t=await h.issueInvitationVerificationCode(C().id,e)}catch(n){I("get a verification code",n);return}qS(t)}function PS(e,t){const n=new Date(e).getTime(),i=new Date(t).getTime();if(Number.isNaN(n)||Number.isNaN(i))return"invitation time unknown";const s=Math.abs(n-i)/1e3;let o;return s<3600?o=`${Math.max(1,Math.round(s/60))} min`:s<2*86400?o=`${Math.round(s/3600)} h`:o=`${Math.round(s/86400)} days`,`${o} ${n>=i?"after":"before"} the invitation was created`}function qS(e){const t=(e==null?void 0:e.account)||{},n=t.created_at?new Date(t.created_at).toLocaleString():"",i=PS(t.created_at,e==null?void 0:e.invitation_created_at),s=e!=null&&e.expires_at?new Date(e.expires_at).toLocaleTimeString():"";document.getElementById("modal-title").textContent="Invitation Code",document.getElementById("modal-content").innerHTML=`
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
    `,Ve()||z(),Rh("invitation-code")}async function NS(e){if(confirm("Are you sure you want to remove this member?"))try{await h.removeMember(C().id,e),await Ah(),k("Member removed!","success"),window.dispatchEvent(new CustomEvent("chaotic:member-removed",{detail:{userId:e}}))}catch(t){I("remove member",t)}}async function OS(e){try{await h.deleteInvitation(C().id,e),await Mr(),k("Invitation canceled!","success")}catch(t){I("cancel invitation",t)}}function jh(){Lh(),document.getElementById("modal-title").textContent="Create Team",document.getElementById("modal-content").innerHTML=`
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
    `,z()}function HS(){C()&&(document.getElementById("modal-title").textContent="Edit Team",document.getElementById("modal-content").innerHTML=`
        <form data-action="update-team">
            <div class="form-group">
                <label for="team-name">Team Name</label>
                <input type="text" id="team-name" value="${m(C().name)}" required>
            </div>
            <div class="form-group">
                <label for="team-key">Team Key</label>
                <input type="text" id="team-key" value="${m(C().key)}" disabled class="input-disabled">
                <small class="form-hint">Team key cannot be changed</small>
            </div>
            <div class="form-group">
                <label for="team-description">Description</label>
                <textarea id="team-description">${u(C().description||"")}</textarea>
            </div>
            <div class="form-actions">
                <button type="submit" class="btn btn-primary">Save Changes</button>
            </div>
        </form>
    `,z())}async function FS(e){e.preventDefault();const t={name:document.getElementById("team-name").value,key:document.getElementById("team-key").value.toUpperCase(),description:document.getElementById("team-description").value};try{const n=await h.createTeam(t);await Cr(),await Br(n),F(),k("Team created!","success")}catch(n){I("create team",n)}return!1}async function US(e){if(e.preventDefault(),!C())return!1;const t={name:document.getElementById("team-name").value,description:document.getElementById("team-description").value};try{const n=await h.updateTeam(C().id,t);vi(n),document.getElementById("current-team-name").textContent=n.name;const i=document.getElementById("team-description-text");i&&(i.textContent=n.description||""),await Cr(),F(),k("Team updated!","success")}catch(n){I("update team",n)}return!1}async function GS(){var t,n;const e=(t=C())==null?void 0:t.id;if(e)try{const i=await h.getLabels(e);if(((n=C())==null?void 0:n.id)!==e)return;js(i)}catch(i){console.error("Failed to load labels:",i),I("load labels",i)}}document.addEventListener("click",e=>{if(!e.target.closest(".team-selector")&&!e.target.closest("#team-dropdown")){const t=document.getElementById("team-dropdown");t&&t.classList.add("hidden")}if(!e.target.closest(".user-menu")&&!e.target.closest("#user-dropdown")){const t=document.getElementById("user-dropdown");t&&t.classList.add("hidden")}}),se({"select-team":(e,t)=>{Br(JSON.parse(t.teamJson))},"remove-member":(e,t)=>{e!=null&&e.type&&e.type!=="click"||NS(t.userId)},"delete-invitation":(e,t)=>{e!=null&&e.type&&e.type!=="click"||OS(t.invitationId)},"issue-invitation-code":(e,t)=>{e!=null&&e.type&&e.type!=="click"||jS(t.invitationId)},"retry-load-team-invitations":()=>{Mr()},"invite-member":e=>{CS(e)},"copy-invite-link":()=>{RS()},"dismiss-invite-link":()=>{F()},"create-team":e=>{FS(e)},"update-team":e=>{US(e)}});let Gt=null,on=0,Ji=null,es=null,To=null,Zd=!1;function zS(){return Ky()}function Ph(){Wy()}function qh(e){const t=e.trim().toUpperCase().split(/\s+/).filter(Boolean);return t.length===0?"":t.length===1?t[0].substring(0,4):t.slice(0,4).map(n=>n[0]).join("")}function VS(){Gt||(Gt=document.createElement("div"),Gt.id="onboarding-overlay",Gt.className="onboarding-overlay",document.getElementById("app").appendChild(Gt))}function Lo(){if(!Gt)return;const e=Zd?Oh():Nh(),t=e[on],n=e.map((i,s)=>`<span class="onboarding-dot${s===on?" active":""}${s<on?" completed":""}"></span>`).join("");Gt.innerHTML=`
        <div class="onboarding-container">
            <div class="onboarding-progress">${n}</div>
            <div class="onboarding-step">
                ${t.html}
            </div>
        </div>
    `,t.onMount&&t.onMount()}function Nh(){return[{html:`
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
            `,onMount(){const e=document.getElementById("onboarding-team-name"),t=document.getElementById("onboarding-team-key");e.addEventListener("input",()=>{t.dataset.manual||(t.value=qh(e.value))}),t.addEventListener("input",()=>{t.dataset.manual="true"}),e.focus()}},{html:`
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
            `,onMount(){const e=document.getElementById("onboarding-project-name"),t=document.getElementById("onboarding-project-key");e.addEventListener("input",()=>{t.dataset.manual||(t.value=qh(e.value))}),t.addEventListener("input",()=>{t.dataset.manual="true"}),e.focus()}},{html:`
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
            `,onMount(){const e=document.getElementById("onboarding-done-team"),t=document.getElementById("onboarding-done-project"),n=document.getElementById("onboarding-done-issue");e&&Ji&&(e.textContent=`${Ji.name} (${Ji.key})`),t&&es&&(t.textContent=`${es.name} (${es.key})`),n&&To&&(n.textContent=`${To.identifier} - ${To.title}`)}}]}function Oh(){const e='<div class="onboarding-skip"><a href="#" data-action="onboarding-finish">Close tour</a></div>';return[{html:`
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
            `}]}function Xd(e,t){const n=document.getElementById(e);n&&(n.textContent=t,n.classList.remove("hidden"))}function Jd(e){const t=document.getElementById(e);t&&(t.textContent="",t.classList.add("hidden"))}function ts(e,t){const n=document.getElementById(e);n&&(n.disabled=t,t?(n.dataset.originalText=n.textContent,n.textContent="Creating..."):n.dataset.originalText&&(n.textContent=n.dataset.originalText))}function KS(){const e=Zd?Oh():Nh();on<e.length-1&&(on++,Lo())}function WS(){Ph(),Fh(),ai()}function YS(){Ph(),Fh(),ai()}async function QS(e){e.preventDefault(),Jd("onboarding-team-error"),ts("onboarding-team-submit",!0);const t=document.getElementById("onboarding-team-name").value.trim(),n=document.getElementById("onboarding-team-key").value.toUpperCase().trim();try{Ji=await h.createTeam({name:t,key:n}),on++,Lo()}catch(i){Xd("onboarding-team-error",i.message||"Failed to create team"),ts("onboarding-team-submit",!1)}}async function ZS(e){e.preventDefault(),Jd("onboarding-project-error"),ts("onboarding-project-submit",!0);const t=document.getElementById("onboarding-project-name").value.trim(),n=document.getElementById("onboarding-project-key").value.toUpperCase().trim();try{es=await h.createProject(Ji.id,{name:t,key:n}),on++,Lo()}catch(i){Xd("onboarding-project-error",i.message||"Failed to create project"),ts("onboarding-project-submit",!1)}}async function XS(e){e.preventDefault(),Jd("onboarding-issue-error"),ts("onboarding-issue-submit",!0);const t=document.getElementById("onboarding-issue-title").value.trim();try{To=await h.createIssue(es.id,{title:t}),on++,Lo()}catch(n){Xd("onboarding-issue-error",n.message||"Failed to create issue"),ts("onboarding-issue-submit",!1)}}function Hh(e=!1){Zd=e,on=0,Ji=null,es=null,To=null,VS(),Lo()}function Fh(){Gt&&(Gt.remove(),Gt=null)}function Uh(){Yy(),Hh(!0)}se({"onboarding-next":e=>{e.preventDefault(),KS()},"onboarding-skip":e=>{e.preventDefault(),WS()},"onboarding-finish":e=>{e.preventDefault(),YS()},"onboarding-create-team":e=>{QS(e)},"onboarding-create-project":e=>{ZS(e)},"onboarding-create-issue":e=>{XS(e)}});const Gh="/oauth/consent/";function JS(e){if(!e||!e.startsWith(Gh))return null;const t=e.slice(Gh.length);return/^[A-Za-z0-9_-]{16,64}$/.test(t)?t:null}function e0(e){let t;try{t=new URL(e).protocol}catch{return!1}return e.startsWith(t)?t==="https:"||t==="http:"?!0:/^[a-z][a-z0-9+-]*(\.[a-z0-9+-]+)+:$/.test(t):!1}function t0(){let e=document.getElementById("oauth-consent-screen");return e||(e=document.createElement("div"),e.id="oauth-consent-screen",e.className="screen",(document.getElementById("app")||document.body).appendChild(e)),e}function n0(e){document.querySelectorAll(".screen").forEach(t=>t.classList.add("hidden")),e.classList.remove("hidden")}const zh={builtin:"Built-in sign-in",recognized:"Recognized app",cimd:"Identified by its website",unverified:"Unverified app (registered itself)"};function Rr(e){const t=zh[e.trust]||zh.unverified,n=e.host?` · ${u(e.host)}`:"";return`<span class="oauth-badge oauth-badge-${m(e.trust)}">${u(t)}${n}</span>`}function i0(e,t){return e.teams.map(n=>`<option value="${m(n.id)}"${n.id===t?" selected":""}>${u(n.name)}</option>`).join("")}function s0(e,t){const n=e&&t?e.agents.find(o=>o.id===t):null;if(!n)return"";const i=n.owned_by_viewer?"Your agent":`${u(n.owner_name||"Another member")}'s agent`,s=n.active_api_keys?` It also has ${n.active_api_keys} active API key${n.active_api_keys===1?"":"s"}:
             disconnecting this app won't revoke them, and revoking them won't disconnect the app.`:"";return`${i}.${s}`}function Vh(e,t){const n=['<option value="">Create a new agent</option>'];for(const i of e?e.agents:[]){const s=i.id===t?" selected":"",o=i.owned_by_viewer||!i.owner_name?"":` (${i.owner_name}'s)`;n.push(`<option value="${m(i.id)}"${s}>${u(i.name+o)}</option>`)}return n.join("")}function Kh(e){return!e||e.projects.length===0?'<p class="oauth-muted">This team has no projects yet.</p>':e.projects.map(t=>`
        <label class="oauth-check">
            <input type="checkbox" name="oauth-project" value="${m(t.id)}">
            <span>${u(t.name)} <span class="oauth-muted">${u(t.key)}</span></span>
        </label>`).join("")}function o0(e){return e.policies.map(t=>{const n=t.available&&t.requested,i=t.available?t.requested?"":" (not requested by the app)":" (coming soon)";return`
        <label class="oauth-check${n?"":" oauth-disabled"}">
            <input type="radio" name="oauth-policy" value="${m(t.name)}"
                ${n?"":"disabled"} ${t.name==="write"&&n?"checked":""}>
            <span>${u(t.name)}${u(i)}</span>
        </label>`}).join("")}function a0(e,t){const n=u(t.client.name),i=t.offline_access?`<p class="oauth-note">You stay signed in on this device while you use the app at least once every
             ${t.refresh_idle_days} days, for at most ${t.refresh_absolute_days} days. You can sign
             the device out at any time from Connected apps.</p>`:"";e.innerHTML=`
        <div class="oauth-consent oauth-app-sign-in">
            <h1>Sign in to <span class="oauth-app">${n}</span> as you?</h1>
            <p>${Rr(t.client)}</p>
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
        </div>`}function r0(e,t){if(t.acts_as==="person"){a0(e,t);return}const n=t.suggested_team_id||t.teams[0]&&t.teams[0].id||"",i=t.teams.find(l=>l.id===n),s=u(t.client.name),o=t.offline_access?`<p class="oauth-note">The app asked to stay connected while you're away. It stays connected while it
             is used at least once every ${t.refresh_idle_days} days, for at most
             ${t.refresh_absolute_days} days. You can disconnect it at any time.</p>`:"",a=t.loopback_redirect?`<p class="oauth-warning">The approval goes to a program on <strong>this computer</strong>
             (${u(t.redirect_host)}). Approve only if you just started connecting an app here.</p>`:"",r=t.teams.length===0;e.innerHTML=`
        <div class="oauth-consent">
            <h1>Connect <span class="oauth-app">${s}</span> to Chaotic?</h1>
            <p>${Rr(t.client)}</p>
            <p class="oauth-redirect">Approving sends access to
                <strong class="oauth-redirect-host">${u(t.redirect_host)}</strong></p>
            ${a}
            <form id="oauth-consent-form">
                <fieldset>
                    <legend>Team</legend>
                    <select id="oauth-team" ${r?"disabled":""}>${i0(t,n)}</select>
                    ${r?'<p class="oauth-warning">You need to belong to a team first.</p>':""}
                </fieldset>
                <fieldset>
                    <legend>Acts as</legend>
                    <select id="oauth-agent">${Vh(i,t.suggested_agent_id)}</select>
                    <input id="oauth-agent-name" type="text" maxlength="255"
                        value="${m(t.default_agent_name)}" aria-label="New agent name">
                    <p id="oauth-agent-info" class="oauth-note hidden"></p>
                    <p class="oauth-muted">The app works as this agent, not as you. A new agent is yours
                        and can be disconnected on its own.</p>
                </fieldset>
                <fieldset>
                    <legend>Projects</legend>
                    <p class="oauth-muted">Leave all unchecked to allow every project in the team.</p>
                    <div id="oauth-projects">${Kh(i)}</div>
                </fieldset>
                <fieldset>
                    <legend>Access</legend>
                    ${o0(t)}
                </fieldset>
                ${o}
                <p id="oauth-error" class="oauth-warning hidden" role="alert"></p>
                <div class="oauth-actions">
                    <button type="button" id="oauth-deny" class="btn btn-secondary">Deny</button>
                    <button type="submit" id="oauth-approve" class="btn btn-primary" ${r?"disabled":""}>
                        Approve</button>
                </div>
            </form>
        </div>`,eu(e,t)}function eu(e,t){var o;const n=e.querySelector("#oauth-agent"),i=e.querySelector("#oauth-agent-name");n&&i&&i.classList.toggle("hidden",n.value!=="");const s=e.querySelector("#oauth-agent-info");if(s&&n&&t){const a=(o=e.querySelector("#oauth-team"))==null?void 0:o.value,r=s0(t.teams.find(l=>l.id===a),n.value);s.innerHTML=r,s.classList.toggle("hidden",r==="")}}function l0(e){if(e.querySelector(".oauth-app-sign-in-form"))return{policy:"write"};const n=e.querySelector("#oauth-agent").value||null,i=[...e.querySelectorAll('input[name="oauth-project"]:checked')].map(a=>a.value),s=e.querySelector('input[name="oauth-policy"]:checked'),o={team_id:e.querySelector("#oauth-team").value,agent_id:n,project_ids:i.length?i:null,policy:s?s.value:"write"};if(!n){const a=e.querySelector("#oauth-agent-name").value.trim();a&&(o.agent_name=a)}return o}function c0(e,t){const n=e.querySelector("#oauth-error");n&&(n.textContent=t,n.classList.remove("hidden"))}function Ao(e,t){e.innerHTML=`
        <div class="oauth-consent">
            <h1>This connection request can't be used</h1>
            <p>${u(t)}</p>
            <p>Start connecting the app again from the app itself.</p>
        </div>`}function d0(e,t){e.innerHTML=`
        <div class="oauth-consent">
            <h1>Sign in again to continue</h1>
            <p>To approve an app, sign in to Chaotic in this browser. A login made by the command-line tool
                can't approve apps.</p>
            <div class="oauth-actions">
                <button type="button" id="oauth-sign-in-again" class="btn btn-primary">Sign in again</button>
            </div>
        </div>`,e.querySelector("#oauth-sign-in-again").addEventListener("click",()=>{h.logout(),t()})}function u0(e,t,n,i){var r,l,c;const s=e.querySelector("#oauth-team");s==null||s.addEventListener("change",()=>{const d=n.teams.find(p=>p.id===s.value);e.querySelector("#oauth-agent").innerHTML=Vh(d,null),e.querySelector("#oauth-projects").innerHTML=Kh(d),eu(e,n)}),(r=e.querySelector("#oauth-agent"))==null||r.addEventListener("change",()=>eu(e,n));let o=!1;const a=async d=>{if(!o){o=!0;try{const p=d?await h.approveOAuthRequest(t,l0(e)):await h.denyOAuthRequest(t);if(!e0(p.redirect)){Ao(e,"The app's return address isn't one a browser should be sent to.");return}i(p.redirect)}catch(p){if(o=!1,p&&p.status===404){Ao(e,"It has expired, was already answered, or belongs to someone else.");return}c0(e,p&&p.message||"Something went wrong")}}};(l=e.querySelector("#oauth-consent-form"))==null||l.addEventListener("submit",d=>{d.preventDefault(),a(!0)}),(c=e.querySelector("#oauth-deny"))==null||c.addEventListener("click",()=>a(!1))}async function p0(e,t=i=>window.location.assign(i),n=()=>window.location.reload()){const i=t0();n0(i),i.innerHTML='<div class="oauth-consent"><p>Loading…</p></div>';let s;try{s=await h.getOAuthRequest(e)}catch(o){o&&o.status===404?Ao(i,"It has expired, was already answered, or belongs to someone else."):o&&o.status===403&&o.detail&&o.detail.error_code==="web_login_required"?d0(i,n):o&&o.status===403?Ao(i,"Only a person signed in to Chaotic can approve an app."):Ao(i,o&&o.message||"Something went wrong");return}r0(i,s),u0(i,e,s,t)}const tu="/invite/",Co="/invite",nu="chaotic.inviteToken",Wh="invite-auth-notice";let iu=null;const m0="This invitation is no longer valid.",f0={owner:"an owner",admin:"an admin",member:"a member"};function g0(e){if(!e||!e.startsWith(tu))return null;const t=e.slice(tu.length).replace(/\/$/,"");return/^[A-Za-z0-9_-]{16,128}$/.test(t)?t:null}function Yh(){const{pathname:e}=window.location,t=g0(e);if(t){iu=t;try{sessionStorage.setItem(nu,t)}catch{}return history.replaceState(null,"",Co),t}if(!Qh(e))return null;let n=null;try{n=sessionStorage.getItem(nu)}catch{}const i=n||iu;return i&&/^[A-Za-z0-9_-]{16,128}$/.test(i)?i:null}function Qh(e){return e===Co||e===`${Co}/`}function Zh(e){return Qh(e)||!!(e&&e.startsWith(tu))}function su(){iu=null;try{sessionStorage.removeItem(nu)}catch{}}function h0(e){const t=e||"",n=t.indexOf("@"),i=n===-1?"":t.slice(0,n),s=n===-1?"":t.slice(n+1);return!i||!s?"***":i.length===1?`***@${s}`:`${i[0]}***@${s}`}function v0(){let e=document.getElementById("invite-screen");return e||(e=document.createElement("div"),e.id="invite-screen",e.className="screen",(document.getElementById("app")||document.body).appendChild(e)),e}function ou(e){document.querySelectorAll(".screen").forEach(t=>t.classList.add("hidden")),e.classList.remove("hidden")}function Xh(){const e=v0();return jr(),ou(e),e}function b0(){var e;(e=document.getElementById("invite-screen"))==null||e.classList.add("hidden"),jr()}function jr(){var e;(e=document.getElementById(Wh))==null||e.remove()}function au(e){const t=e.invited_by_name?`<strong>${u(e.invited_by_name)}</strong> invited you to join`:"You have been invited to join",n=f0[e.role]||`a ${u(e.role)}`;return`
        <p class="invite-lead">${t}</p>
        <h1 class="invite-team">${u(e.team_name)}</h1>
        <p>on Chaotic, as ${n}.</p>
        <p class="invite-muted">Sent to <strong>${u(e.email_hint)}</strong>${y0(e)}</p>`}function y0(e){const t=new Date(e.expires_at);if(Number.isNaN(t.getTime()))return"";const n=t.toLocaleDateString(void 0,{year:"numeric",month:"long",day:"numeric"});return` · expires ${u(n)}`}const w0="Ask whoever invited you to send a new invitation.",$0="Reload the page to try again.";function ru(e,t=m0,n=w0){e.innerHTML=`
        <div class="invite-page">
            <h1>${u(t)}</h1>
            <p class="invite-muted">${u(n)}</p>
            <div class="invite-actions">
                <a class="btn btn-secondary" href="/">Go to Chaotic</a>
            </div>
        </div>`}function k0(e){e.innerHTML=`
        <div class="invite-page">
            <h1>Open your invitation link again</h1>
            <p>This page doesn't have an invitation to show. Open the link in your
                invitation email again, all of it if it was split across lines.</p>
            <p class="invite-muted">If this happens each time you reload, your browser may be blocking
                site storage for Chaotic; open the link and accept without reloading.</p>
            <div class="invite-actions">
                <a class="btn btn-secondary" href="/">Go to Chaotic</a>
            </div>
        </div>`}function Jh(){window.location.pathname!==Co&&history.replaceState(null,"",Co),k0(Xh())}function _0(e,t){e.innerHTML=`
        <div class="invite-page">
            ${au(t)}
            <p>Sign in with that address to accept, or create an account with it.</p>
            <div class="invite-actions">
                <button type="button" id="invite-sign-up" class="btn btn-secondary">Create an account</button>
                <button type="button" id="invite-sign-in" class="btn btn-primary">Sign in to accept</button>
            </div>
        </div>`}function E0(e,t,n){const i=h0(n.email).toLowerCase()!==String(t.email_hint||"").toLowerCase(),s=`<p class="invite-muted">Signed in as <strong>${u(n.email)}</strong></p>`;if(i){e.innerHTML=`
            <div class="invite-page">
                ${au(t)}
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
            ${au(t)}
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
        </div>`}function x0(e){const t=new Date(e);return Number.isNaN(t.getTime())?"":t.toLocaleTimeString(void 0,{hour:"2-digit",minute:"2-digit"})}function I0(e,{onVerified:t,signOut:n}){const i=e.querySelector("#invite-verify"),s=e.querySelector("#invite-send-code"),o=e.querySelector("#invite-code-form"),a=e.querySelector("#invite-code"),r=e.querySelector("#invite-confirm-code"),l=e.querySelector("#invite-verify-status"),c=p=>{l.textContent=p,l.classList.remove("hidden")},d=()=>{var p;o.classList.remove("hidden"),(p=a.focus)==null||p.call(a)};s.addEventListener("click",async()=>{if(!s.disabled){s.disabled=!0;try{const p=await h.requestEmailVerification(),f=x0(p.expires_at);c(`We sent a code to ${p.email}${f?`; it works until ${f}`:""}.`),s.textContent="Send a new code",d()}catch(p){const f=p&&p.detail&&p.detail.error_code;if(p&&p.status===401){n();return}if(f==="email_already_verified"){t();return}c(p&&p.message||"Something went wrong"),p&&p.status===429&&d()}finally{s.disabled=!1}}}),o.addEventListener("submit",async p=>{var g;if(p.preventDefault(),r.disabled)return;const f=a.value.trim();if(f){r.disabled=!0;try{await h.confirmEmailVerification(f)}catch(b){r.disabled=!1;const y=b&&b.detail&&b.detail.error_code;b&&b.status===401?n():y==="email_already_verified"?t():(c(b&&b.message||"Something went wrong"),(g=a.select)==null||g.call(a));return}r.disabled=!1,i.classList.add("hidden"),t()}})}function S0(e,t){jr();const n=document.querySelector("#auth-screen .auth-container");if(!n)return;const i=document.createElement("div");i.id=Wh,i.className="invite-auth-notice",i.innerHTML=`
        <p>Sign in or create an account to join <strong>${u(e.team_name)}</strong>.
            Use the address the invitation was sent to: <strong>${u(e.email_hint)}</strong>.</p>
        <p><a href="#" id="invite-back">Back to the invitation</a></p>`,n.insertBefore(i,n.firstChild),i.querySelector("#invite-back").addEventListener("click",s=>{s.preventDefault(),jr(),t()})}function Pr(e,t){const n=e.querySelector("#invite-error");n&&(n.textContent=t,n.classList.remove("hidden"))}async function T0(e,{user:t=null,showAuth:n,enterTeam:i,signOut:s}={}){var d,p;const o=Xh();o.innerHTML='<div class="invite-page"><p>Loading invitation…</p></div>';let a;try{a=await h.getInvitation(e)}catch(f){f&&f.status===404?(su(),ru(o)):ru(o,f&&f.message||"Something went wrong.",$0);return}if(!t){_0(o,a);const f=g=>{S0(a,()=>ou(o)),n(g)};o.querySelector("#invite-sign-in").addEventListener("click",()=>f("login")),o.querySelector("#invite-sign-up").addEventListener("click",()=>f("signup"));return}E0(o,a,t),(d=o.querySelector("#invite-sign-out"))==null||d.addEventListener("click",()=>s());const r=o.querySelector("#invite-accept");if(!r)return;let l=!1;const c=async f=>{var b,y;if(l)return;l=!0,r.disabled=!0;let g;try{g=f===void 0?await h.acceptInvitation(e):await h.acceptInvitation(e,f)}catch(E){l=!1,r.disabled=!1;const $=E&&E.detail&&E.detail.error_code;if(f!==void 0&&($==="invalid_verification_code"||$==="invitation_code_expired"||E&&E.status===429)){Pr(o,E&&E.message||"That code did not work."),(y=(b=o.querySelector("#invite-admin-code"))==null?void 0:b.select)==null||y.call(b);return}E&&E.status===401?s():E&&(E.status===404||E.status===400)?(su(),ru(o)):E&&E.status===403&&E.detail&&E.detail.error_code==="email_unverified"?(Pr(o,"Verify your email address to continue."),o.querySelector("#invite-accept-actions").classList.add("hidden"),o.querySelector("#invite-verify").classList.remove("hidden")):E&&E.status===403?Pr(o,`This invitation is for a different email address. Only ${a.email_hint} can accept it.`):Pr(o,E&&E.message||"Something went wrong");return}su(),ev(o,a);try{await i(g.team_id,a.team_name)}catch(E){console.error("Joined the team but could not open it:",E),ou(o),ev(o,a)}};r.addEventListener("click",()=>c()),(p=o.querySelector("#invite-admin-code-form"))==null||p.addEventListener("submit",f=>{f.preventDefault();const g=o.querySelector("#invite-admin-code").value.trim();g&&c(g)}),I0(o,{onVerified:()=>{o.querySelector("#invite-verify").classList.add("hidden"),o.querySelector("#invite-error").classList.add("hidden"),o.querySelector("#invite-accept-actions").classList.remove("hidden"),c()},signOut:s})}function ev(e,t){e.innerHTML=`
        <div class="invite-page">
            <h1>You joined <span class="invite-team">${u(t.team_name)}</span></h1>
            <div class="invite-actions">
                <a class="btn btn-primary" href="/">Go to ${u(t.team_name)}</a>
            </div>
        </div>`}function lu(e){return T0(e,{user:re(),showAuth:t=>{Mo(),t==="signup"?ov():sv()},enterTeam:async(t,n)=>{history.replaceState(null,"","/"),b0(),await ai({teamId:t}),k(`You joined ${n}`,"success")},signOut:()=>{h.logout(),Dt(null),vi(null),lu(e)}})}async function tv(){const e=Yh();if(e){await lu(e);return}if(Zh(window.location.pathname)){Jh();return}Mo()}async function ai({teamId:e,teamsRequest:t=null,snapshot:n=null}={}){var r,l;const i=JS(window.location.pathname);if(i){await p0(i);return}const s=Yh();if(s){await lu(s);return}if(Zh(window.location.pathname)){Jh();return}j0(),Mm(),qr(),D0();const o=!e&&((l=(r=n==null?void 0:n.teams)==null?void 0:r.find)==null?void 0:l.call(r,c=>c.id===n.teamId));if(o){await L0(n,o,t);return}await Cr(t);const a=Wd();if(a.length===0&&!zS()){Hh();return}a.length===0&&Nn("my-issues");try{if(a.length>0){const c=e&&a.find(d=>d.id===e)||a[0];await Br(c,!0)}}finally{Pm()}}async function L0(e,t,n){Ih(e.teams);try{await Br(t,!0,{seed:e})}finally{Pm()}Promise.resolve(n||Cr().then(Wd)).then(async i=>{var o;if(!Array.isArray(i))return;Ih(i);const s=i.find(a=>a.id===t.id);if(!s){await C0(),window.location.reload();return}if(((o=C())==null?void 0:o.id)===s.id&&s.name!==C().name){vi(s);const a=document.getElementById("current-team-name");a&&(a.textContent=s.name)}},i=>console.error("Failed to refresh teams:",i))}const A0=2e3;let ns=null,nv=!1,iv=!1;function C0(){return iv=!0,clearTimeout(ns),ns=null,Hl()}function cu(){if(clearTimeout(ns),ns=null,iv)return Promise.resolve();const e=re(),t=C();return!(e!=null&&e.id)||!(t!=null&&t.id)||Up(jl())!==e.id||ES()!==t.id?Promise.resolve():cw(e.id,{user:e,teams:Wd(),teamId:t.id,projects:oe(),labels:Ql(),members:It(),agents:ht(),issues:G$({maxQueries:3})})}function B0(){clearTimeout(ns),ns=setTimeout(cu,A0)}function D0(){nv||(nv=!0,q$(B0),document.addEventListener("visibilitychange",M0),window.addEventListener("pagehide",R0))}function M0(){document.visibilityState==="hidden"&&cu()}function R0(){cu()}let is=null,Bo=null,St=null,Tt=null;function Do(){is||(is=document.getElementById("auth-screen"),Bo=document.getElementById("main-screen"),St=document.getElementById("login-form"),Tt=document.getElementById("signup-form"))}function Mo(){Do(),is&&is.classList.remove("hidden"),Bo&&Bo.classList.add("hidden")}function j0(){Do(),is&&is.classList.add("hidden"),Bo&&Bo.classList.remove("hidden")}function sv(){Do(),St&&St.classList.remove("hidden"),Tt&&Tt.classList.add("hidden")}function ov(){Do(),St&&St.classList.add("hidden"),Tt&&Tt.classList.remove("hidden")}async function P0(e){e.preventDefault();const t=document.getElementById("login-email").value,n=document.getElementById("login-password").value;try{await h.login(t,n),Dt(await h.getMe()),await ai(),k("Welcome back!","success")}catch(i){I("log in",i)}return!1}async function q0(e){e.preventDefault();const t=document.getElementById("signup-name").value,n=document.getElementById("signup-email").value,i=document.getElementById("signup-password").value;try{await h.signup(t,n,i),await h.login(n,i),Dt(await h.getMe()),await ai(),k("Account created successfully!","success")}catch(s){I("sign up",s)}return!1}function av(){h.logout(),Dt(null),vi(null),Mo(),k("Signed out","success")}function rv(e){return typeof e=="string"&&(e.startsWith("https://")||/^data:image\/(?:png|jpeg|webp|gif);base64,/.test(e)||/^\/api\/avatars\/[0-9a-f]{64}$/.test(e))}function qr(){var i;const e=re();if(!e)return;const t=document.getElementById("user-name");if(t){t.textContent=e.name;const s=(i=t.parentElement)==null?void 0:i.querySelector(".badge-agent");s&&s.remove(),e.is_agent&&t.insertAdjacentHTML("afterend",Kp(!0))}const n=document.getElementById("user-avatar");if(n){const s=e.avatar_url,o=s&&!rv(s)&&(/^[a-z][a-z0-9+.-]*:[\\/]{2}/i.test(s)||/^data:/i.test(s)||/^[\\/]/.test(s))?null:s;o?rv(o)?(n.className="avatar-small",n.innerHTML=`<img class="avatar-img" src="${m(o)}" alt="${m(e.name)}">`):(n.className="avatar-small avatar-emoji",n.textContent=o):(n.className="avatar-small",n.textContent=e.name.charAt(0).toUpperCase())}}function N0(){Do();const e=St==null?void 0:St.querySelector("form");e&&e.addEventListener("submit",s=>P0(s));const t=Tt==null?void 0:Tt.querySelector("form");t&&t.addEventListener("submit",s=>q0(s));const n=St==null?void 0:St.querySelector(".auth-switch a");n&&n.addEventListener("click",s=>{s.preventDefault(),ov()});const i=Tt==null?void 0:Tt.querySelector(".auth-switch a");i&&i.addEventListener("click",s=>{s.preventDefault(),sv()})}let du=[];async function uu(){try{du=await h.getApiKeys(),O0()}catch(e){I("load API keys",e)}}function O0(){const e=document.getElementById("api-keys-list");if(e){if(du.length===0){e.innerHTML=Q({icon:W.dashboard,heading:"No API keys yet",description:"Create one to get started"});return}e.innerHTML=du.map(t=>`
        <div class="api-key-item ${t.is_active?"":"revoked"}">
            <div class="api-key-info">
                <div class="api-key-name">${u(t.name)}</div>
                <div class="api-key-meta">
                    <code class="api-key-prefix">${u(t.key_prefix)}...</code>
                    <span class="api-key-date">Created ${xe(t.created_at)}</span>
                    ${t.last_used_at?`<span class="api-key-date">Last used ${xe(t.last_used_at)}</span>`:""}
                    ${t.is_active?"":'<span class="api-key-revoked">Revoked</span>'}
                </div>
            </div>
            ${t.is_active?`
                <button class="btn btn-danger-outline" data-action="revoke-api-key" data-key-id="${m(t.id)}" data-key-name="${m(t.name)}">Revoke</button>
            `:""}
        </div>
    `).join("")}}function H0(){document.getElementById("modal-title").textContent="Create API Key",document.getElementById("modal-content").innerHTML=`
        <form data-action="create-api-key">
            <div class="form-group">
                <label for="api-key-name">Key Name</label>
                <input type="text" id="api-key-name" placeholder="e.g., CLI, CI/CD, Personal" required>
                <p class="form-help">A descriptive name to identify this key.</p>
            </div>
            <button type="submit" class="btn btn-primary">Create Key</button>
        </form>
    `,z()}async function F0(e){e.preventDefault();const t=document.getElementById("api-key-name").value.trim();try{const n=await h.createApiKey(t);F(),document.getElementById("modal-title").textContent="API Key Created",document.getElementById("modal-content").innerHTML=`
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
        `,z()}catch(n){I("create API key",n)}return!1}async function U0(){const e=document.getElementById("new-api-key").textContent;try{await navigator.clipboard.writeText(e),k("API key copied to clipboard","success")}catch{k("Failed to copy","error")}}async function G0(e,t){if(confirm(`Revoke API key "${t}"? This cannot be undone.`))try{await h.revokeApiKey(e),k("API key revoked","success"),await uu()}catch(n){I("revoke API key",n)}}se({"create-api-key":e=>{F0(e)},"copy-api-key":()=>{U0()},"dismiss-api-key-modal":()=>{F(),uu()},"revoke-api-key":(e,t)=>{G0(t.keyId,t.keyName)}});async function z0(e){const t=e.querySelector("#current-password").value,n=e.querySelector("#new-password").value,i=e.querySelector("#confirm-new-password").value;if(n!==i)return k("The new passwords do not match","error"),!1;const s=e.querySelector('button[type="submit"]');s&&(s.disabled=!0);try{return await h.changePassword(t,n),e.reset(),k("Password changed","success"),!0}catch(o){return I("change password",o),!1}finally{s&&(s.disabled=!1)}}se({"change-password":(e,t,n)=>{z0(n)}});let pu=[];async function lv(){try{pu=await h.getConnections(),K0()}catch(e){I("load connected apps",e)}}function mu(e){const t=e.client||{};return t.name||t.client_id||"Unknown app"}function V0(e){const t=e.team_name||"a team";if(e.project_ids===null||e.project_ids===void 0)return`all of ${t}`;const n=e.project_ids.length;return`${n} project${n===1?"":"s"} in ${t}`}function K0(){const e=document.getElementById("connected-apps-list");if(e){if(pu.length===0){e.innerHTML=Q({icon:W.dashboard,heading:"No connected apps",description:"Apps you approve over OAuth, such as an MCP connector or Chaotic for Android, appear here."});return}e.innerHTML=pu.map(t=>t.acts_as==="person"?W0(t):`
        <div class="api-key-item connected-app-item">
            <div class="api-key-info">
                <div class="api-key-name">${u(mu(t))} ${Rr(t.client||{trust:"unverified"})}</div>
                <div class="api-key-meta">
                    <span>as ${u(t.agent?t.agent.name:"an agent")}</span>
                    <span>${u(V0(t))}</span>
                    <span>policy ${u(t.policy)}</span>
                    <span class="api-key-date">Connected ${xe(t.created_at)}</span>
                    ${t.last_used_at?`<span class="api-key-date">Last used ${xe(t.last_used_at)}</span>`:""}
                </div>
                ${t.client&&t.client.client_id!==t.client.name?`<div class="api-key-meta"><code>${u(t.client.client_id)}</code></div>`:""}
            </div>
            <button class="btn btn-danger-outline" data-action="revoke-connection" data-connection-id="${m(t.id)}" data-connection-name="${m(mu(t))}">Disconnect</button>
        </div>
    `).join("")}}function W0(e){const n=`${e.device_name||"A device"} · ${mu(e)}`;return`
        <div class="api-key-item connected-app-item connected-app-device">
            <div class="api-key-info">
                <div class="api-key-name">${u(n)} ${Rr(e.client||{trust:"unverified"})}</div>
                <div class="api-key-meta">
                    <span>as you</span>
                    <span>every team you belong to</span>
                    <span class="api-key-date">Signed in ${xe(e.created_at)}</span>
                    ${e.last_used_at?`<span class="api-key-date">Last used ${xe(e.last_used_at)}</span>`:""}
                </div>
            </div>
            <button class="btn btn-danger-outline" data-action="revoke-connection" data-connection-id="${m(e.id)}" data-connection-name="${m(n)}">Sign out</button>
        </div>
    `}async function cv(e,t){if(confirm(`Disconnect "${t}"? It stops working on its next request and has to be approved again to reconnect.`))try{await h.revokeConnection(e),k("App disconnected","success"),await lv()}catch(n){I("disconnect app",n)}}se({"revoke-connection":(e,t)=>{cv(t.connectionId,t.connectionName)}});let fu=[];async function dv(){try{fu=await h.getPushDevices(),Y0()}catch(e){I("load push devices",e)}}const uv={expired:"Paused: its sign-in expired. Open the app to resume.",needs_reregistration:"Paused: the server key changed. Open the app to resume."};function pv(e){return e.label||e.platform||"Unnamed device"}function Y0(){const e=document.getElementById("push-devices-list");if(e){if(fu.length===0){e.innerHTML=Q({icon:W.dashboard,heading:"No devices",description:"Phones you turn on notifications for in the Chaotic app appear here."});return}e.innerHTML=fu.map(t=>`
        <div class="api-key-item push-device-item">
            <div class="api-key-info">
                <div class="api-key-name">${u(pv(t))}</div>
                <div class="api-key-meta">
                    ${t.platform&&t.label?`<span>${u(t.platform)}</span>`:""}
                    <span>via ${u(t.endpoint_host)}</span>
                    <span class="api-key-date">Added ${xe(t.created_at)}</span>
                    ${t.last_success_at?`<span class="api-key-date">Last notified ${xe(t.last_success_at)}</span>`:""}
                    ${t.failure_count?`<span>${u(String(t.failure_count))} failed deliveries</span>`:""}
                    ${uv[t.status]?`<span class="push-device-status">${u(uv[t.status])}</span>`:""}
                </div>
            </div>
            <button class="btn btn-danger-outline" data-action="remove-push-device" data-installation-id="${m(t.installation_id)}" data-device-name="${m(pv(t))}">Remove</button>
        </div>
    `).join("")}}async function Q0(e,t){if(confirm(`Stop sending notifications to "${t}"? The app registers again the next time it starts while signed in.`))try{await h.deletePushDevice(e),k("Device removed","success"),await dv()}catch(n){I("remove push device",n)}}se({"remove-push-device":(e,t)=>{Q0(t.installationId,t.deviceName)}});let Nr=!1,an=0,Tn=[],Or=[];function Z0(e){Or=e,Tn=[...e]}function Ln(){return Nr}function X0(){if(Nr)return;Nr=!0,an=0,Tn=[...Or];const e=document.createElement("div");e.id="command-palette-overlay",e.className="command-palette-overlay",e.onclick=n=>{n.target===e&&Hr()},e.innerHTML=`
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
    `,document.body.appendChild(e);const t=e.querySelector(".command-input");t.addEventListener("input",n=>J0(n.target.value)),t.addEventListener("keydown",t1),e.addEventListener("mouseover",n=>{const i=n.target.closest('[data-action="execute-command"]');i&&e1(Number(i.dataset.commandIndex))}),Ro(),requestAnimationFrame(()=>t.focus())}function Hr(){Nr=!1;const e=document.getElementById("command-palette-overlay");e&&e.remove()}function J0(e){const t=e.toLowerCase().trim();t?Tn=Or.filter(n=>n.title.toLowerCase().includes(t)||n.subtitle.toLowerCase().includes(t)||n.category.toLowerCase().includes(t)):Tn=[...Or],an=0,Ro()}function Ro(){const e=document.getElementById("command-results");if(!e)return;if(Tn.length===0){e.innerHTML='<div class="command-empty">No commands found</div>';return}const t={};Tn.forEach(o=>{t[o.category]||(t[o.category]=[]),t[o.category].push(o)});let n="",i=0;for(const[o,a]of Object.entries(t)){n+=`<div class="command-group">
            <div class="command-group-title">${o}</div>`;for(const r of a)n+=`
                <div class="command-item ${i===an?"selected":""}"
                     data-index="${i}"
                     data-action="execute-command" data-command-index="${i}"
>
                    <div class="command-item-icon">${r.icon}</div>
                    <div class="command-item-content">
                        <div class="command-item-title">${r.title}</div>
                        <div class="command-item-subtitle">${r.subtitle}</div>
                    </div>
                    ${r.shortcut?`<div class="command-item-shortcut"><kbd>${r.shortcut}</kbd></div>`:""}
                </div>
            `,i++;n+="</div>"}e.innerHTML=n;const s=e.querySelector(".command-item.selected");s&&s.scrollIntoView&&s.scrollIntoView({block:"nearest"})}function e1(e){an=e,Ro()}function mv(e){const t=Tn[e];t&&(Hr(),t.action())}function t1(e){switch(e.key){case"ArrowDown":e.preventDefault(),an=Math.min(an+1,Tn.length-1),Ro();break;case"ArrowUp":e.preventDefault(),an=Math.max(an-1,0),Ro();break;case"Enter":e.preventDefault(),mv(an);break;case"Escape":e.preventDefault(),Hr();break}}se({"execute-command":(e,t)=>{mv(Number(t.commandIndex))}});const gu=new Map;function n1(e,t){gu.set(e,t)}function i1(e){var n;const t=gu.has(e)&&document.getElementById(gu.get(e));return t?(t.focus(),(n=t.select)==null||n.call(t),!0):!1}const s1=[{title:"Navigation",shortcuts:[{key:"m",description:"Home"},{key:"i",description:"Issues"},{key:"b",description:"Issues as a board"},{key:"p",description:"Switch project"},{key:"g p",description:"Projects"},{key:"g s",description:"Sprints"},{key:"g d",description:"Documents"},{key:"g e",description:"Epics"},{key:"g r",description:"Rituals (in Project settings)"},{key:"g a",description:"Approvals"},{key:"g w",description:"Inbox"},{key:"g t",description:"People"},{key:"g ,",description:"Settings"}]},{title:"Actions",shortcuts:[{key:"⌘K",description:"Command palette"},{key:"/",description:"Filter this screen, or search issues"},{key:"c",description:"Create new item"},{key:"?",description:"Show shortcuts"},{key:"Esc",description:"Close modal / dropdown"}]},{title:"Issue List",shortcuts:[{key:"j / k",description:"Navigate list"},{key:"Enter",description:"Open selected issue"},{key:"e",description:"Edit selected issue"},{key:"s",description:"Change status"},{key:"p",description:"Change priority"},{key:"a",description:"Change assignee"}]},{title:"Issue Detail",shortcuts:[{key:"c",description:"Focus comment box"},{key:"d",description:"Edit description"},{key:"j / k",description:"Next / previous issue"},{key:"← / →",description:"Previous / next issue"},{key:"s",description:"Status"},{key:"p",description:"Priority"},{key:"a",description:"Assignee"},{key:"l",description:"Labels"},{key:"e",description:"Estimate"},{key:"t",description:"Type"},{key:"⌘⇧.",description:"Quote selection into comment"}]},{title:"Documents",shortcuts:[{key:"j / k",description:"Navigate list"},{key:"Enter",description:"Open selected document"},{key:"e",description:"Edit selected document"}]},{title:"Document Detail",shortcuts:[{key:"← / →",description:"Previous / next document"},{key:"⌘⇧.",description:"Quote selection into comment"}]},{title:"Board",shortcuts:[{key:"j / k",description:"Navigate cards"},{key:"Enter",description:"Open selected card"}]},{title:"Inbox",shortcuts:[{key:"j / k",description:"Navigate entries"},{key:"Enter",description:"Open selected entry (marks it read)"}]},{title:"General",shortcuts:[{key:"⌘Enter",description:"Submit form / comment"}]}];function o1(e){return`<div class="shortcut-row">
        <span class="shortcut-description">${u(e.description)}</span>
        <span class="shortcut-keys">${e.key.split(" / ").map(t=>`<kbd class="kbd-hint">${u(t.trim())}</kbd>`).join('<span class="shortcut-separator">/</span>')}</span>
    </div>`}function a1(e){return`<div class="shortcut-group">
        <h4 class="shortcut-group-title">${u(e.title)}</h4>
        ${e.shortcuts.map(o1).join("")}
    </div>`}function fv(){document.getElementById("modal-title").textContent="Keyboard Shortcuts",document.getElementById("modal-content").innerHTML=`
        <div class="shortcuts-help">
            ${s1.map(a1).join("")}
        </div>
    `,z()}const Fr=100,hu="status!=done,canceled",r1=["created","updated","priority","status","title","estimate"];function Ie(e){return e==null?"":u(String(e))}function gv(e,t,n){return`<a href="/issue/${encodeURIComponent(e)}" data-action="navigate-issue" data-issue-id="${m(t)}">${Ie(n)}</a>`}function hv(e,t){var n;return e[`${t}_name`]||((n=e[t])==null?void 0:n.name)||""}const vu=[{id:"identifier",label:"ID",fixed:!0,render:e=>gv(e.identifier,e.id,e.identifier)},{id:"title",label:"Title",fixed:!0,render:e=>gv(e.identifier,e.id,e.title)},{id:"status",label:"Status",render:e=>Ie(ze(e.status))},{id:"priority",label:"Priority",render:e=>Ie(Me(e.priority))},{id:"type",label:"Type",render:e=>Ie(tt(e.issue_type))},{id:"assignee",label:"Assignee",render:e=>Ie(hv(e,"assignee"))},{id:"creator",label:"Creator",render:e=>Ie(hv(e,"creator"))},{id:"project",label:"Project",render:e=>Ie(e.project_key)},{id:"sprint",label:"Sprint",render:e=>Ie(e.sprint_name)},{id:"labels",label:"Labels",render:e=>(e.labels||[]).map(t=>{const n=ae(t.color);return`<span class="issue-label" style="background: ${n}20; color: ${n}">${Ie(t.name)}</span>`}).join(" ")},{id:"estimate",label:"Estimate",render:e=>Ie(e.estimate)},{id:"parent",label:"Parent",render:e=>e.parent_identifier?`<a href="/issue/${encodeURIComponent(e.parent_identifier)}" data-action="navigate-issue" data-issue-id="${m(e.parent_id)}">${Ie(e.parent_identifier)}</a>`:""},{id:"created",label:"Created",render:e=>Ie(xe(e.created_at))},{id:"updated",label:"Updated",render:e=>Ie(xe(e.updated_at))},{id:"completed",label:"Completed",render:e=>Ie(xe(e.completed_at))},{id:"due",label:"Due",render:e=>Ie(xe(e.due_date))}],Ur=Object.fromEntries(vu.map(e=>[e.id,e])),l1=vu.filter(e=>e.fixed).map(e=>e.id),bu=["identifier","title","status","priority","assignee","updated"];function yu(e){const t=new Set,n=[];for(const s of e||[]){const o=String(s).trim();!Ur[o]||t.has(o)||(t.add(o),n.push(o))}return n.length===0?[...bu]:[...l1.filter(s=>!t.has(s)),...n]}function c1(e,t){return e.length===t.length&&e.every((n,i)=>n===t[i])}function d1(e){const t=new URLSearchParams(e||""),n=parseInt(t.get("page")||"1",10);return{projectId:t.get("project")||null,teamScope:t.get("scope")==="team",where:t.has("where")?t.get("where"):null,order:t.get("order")||null,cols:t.has("cols")?yu(t.get("cols").split(",")):[...bu],group:t.get("group")||null,view:t.get("view")||null,page:Number.isSafeInteger(n)&&n>=1?n:1}}function u1(e){const t=new URLSearchParams;e.teamScope?t.set("scope","team"):e.projectId&&t.set("project",e.projectId),e.where!==null&&e.where!==void 0&&t.set("where",e.where),e.order&&t.set("order",e.order),e.cols&&!c1(e.cols,bu)&&t.set("cols",e.cols.join(",")),e.group&&t.set("group",e.group),e.view&&t.set("view",e.view),e.page&&e.page>1&&t.set("page",String(e.page));const n=t.toString();return n?`/query?${n}`:"/query"}function p1(e){return`'${String(e).replace(/'/g,"'\\''")}'`}function m1({where:e,order:t,teamScope:n,projectKey:i=null,limit:s=Fr,skip:o=0}){const a=["chaotic","issue","list"];let r=e||"",l=null;n||i?(a.push("--all-projects"),n||(r=r?`project=${i} (${r})`:`project=${i}`)):l="Runs in your CLI's current project.",a.push("--where",p1(r));const c=(t||"").split(",").map(d=>d.trim()).filter(Boolean);if(c.length>0){const d=c[0],p=d.startsWith("-"),f=d.replace(/^[-+]/,"");let g=null;r1.includes(f)?(a.push("--sort",f,"--order",p?"desc":"asc"),c.length>1&&(g=`The CLI sorts by one field; only "${d}" was copied.`)):g=`The CLI cannot sort by "${f}"; the order was not copied.`,g&&(l=l?`${l} ${g}`:g)}return a.push("--limit",String(s)),o>0&&a.push("--skip",String(o)),{command:a.join(" "),warning:l}}function f1(e){if(!e)return"The query failed.";if(Array.isArray(e.detail)){const t=e.detail.map(n=>n&&typeof n.msg=="string"?n.msg:"").filter(Boolean);if(t.length)return t.join("; ")}return e.message||"The query failed."}function g1(e,t){const n=yu(t).map(o=>Ur[o]),i=n.map(o=>`<th data-col="${m(o.id)}">${Ie(o.label)}</th>`).join(""),s=e.map(o=>`<tr class="query-row" data-issue-id="${m(o.id)}">${n.map(a=>`<td class="query-col-${m(a.id)}">${a.render(o)}</td>`).join("")}</tr>`).join("");return`<table class="query-table"><thead><tr>${i}</tr></thead><tbody>${s}</tbody></table>`}function h1(e,t,n){const i=e===1?"issue":"issues";if(e===0)return'<span class="query-total">0 issues</span>';const s=t>0,o=t+n<e;return`<span class="query-total">${n===0?`${e} ${i}`:`${t+1}–${t+n} of ${e} ${i}`}</span>
        <button type="button" class="btn btn-secondary btn-small" data-query-page="-1"${s?"":" disabled"}>Previous</button>
        <button type="button" class="btn btn-secondary btn-small" data-query-page="1"${o?"":" disabled"}>Next</button>`}let N=null,wu=null,at=null,$u=0,ss=!1,vv=!1;function ge(e){return document.getElementById(e)}function bv(e){return{projectId:e.projectId,teamScope:e.teamScope,where:e.where,order:e.order,page:e.page}}function yv(e){const t=u1({...wu,cols:N.cols,group:N.group,view:N.view}),n=window.location.pathname+window.location.search;e==="push"&&t!==n?history.pushState({view:"query"},"",t):history.replaceState({view:"query"},"",t)}function ku(){N&&Hs(N.teamScope?null:N.projectId)}function v1(){N&&(!N.teamScope&&N.projectId!==Z()?kt(N.projectId):ku())}function b1(){const e=ge("query-columns-menu");e&&(e.innerHTML=vu.map(t=>`
        <label class="query-column-option">
            <input type="checkbox" value="${m(t.id)}"${N.cols.includes(t.id)?" checked":""}${t.fixed?" disabled":""}>
            ${Ie(t.label)}
        </label>`).join(""))}function Gr(e){const t=ge("query-error");t&&(e?(t.innerHTML=`<strong>Query error:</strong> ${Ie(e)}`,t.classList.remove("hidden")):(t.innerHTML="",t.classList.add("hidden")))}function wv(e){const t=ge("query-notice");t&&(t.textContent=e||"",t.classList.toggle("hidden",!e))}function _u(e){var t;(t=ge("query-pager"))==null||t.querySelectorAll("button[data-query-page]").forEach(n=>{e?n.disabled=!0:n.dataset.enabled==="true"&&(n.disabled=!1)})}function jo(){const e=ge("query-results"),t=ge("query-pager");if(!e)return;if(!at){e.innerHTML="",t&&(t.innerHTML="");return}const{issues:n,total:i,skip:s}=at;n.length===0?e.innerHTML=`<div class="empty-state">${i>0?"No issues on this page.":"No issues match this query."}</div>`:e.innerHTML=g1(n,N.cols),t&&(t.innerHTML=h1(i,s,n.length),t.querySelectorAll("button[data-query-page]").forEach(o=>{o.dataset.enabled=String(!o.disabled)}),ss&&_u(!0))}async function zr(e="replace",{onSuccess:t=null,onFailure:n=null}={}){if(!N)return;const i=C(),s=N.teamScope?{teamId:i==null?void 0:i.id}:{projectId:N.projectId};if(!s.teamId&&!s.projectId){at=null,jo(),Gr(N.teamScope?"Select a team first.":"Select a project.");return}const o=++$u,a=N.where===null?hu:N.where,r=ge("query-results");ss=!0,r&&r.classList.add("loading"),_u(!0);const l=()=>o===$u&&B()==="query";try{const c=await h.queryIssues({...s,where:a,order:N.order,skip:(N.page-1)*Fr,limit:Fr});if(!l())return;N.where=c.where,N.order=c.order||null,wu=bv(N),at={issues:c.issues||[],total:c.total,skip:c.skip};const d=ge("query-where");d&&d.value.trim()===a.trim()&&(d.value=c.where),Gr(null),ss=!1,jo(),yv(e),t&&t()}catch(c){if(!l())return;ss=!1,n?n():at=null,jo(),Gr(f1(c))}finally{o===$u&&(ss=!1,r&&r.classList.remove("loading"),_u(!1))}}function $v(){if(!N)return;const e=ge("query-where");return N.where=e?e.value.trim():"",N.page=1,zr("push")}function y1(e){if(!N)return;const t={teamScope:N.teamScope,projectId:N.projectId,page:N.page};return N.teamScope=!e,e&&(N.projectId=e),N.page=1,wv(null),zr("push",{onSuccess:()=>{e?kt(e):hm(),ku()},onFailure:()=>{Object.assign(N,t),ku()}})}function w1(e,t){if(!N||!Ur[e]||Ur[e].fixed)return;const n=N.cols.filter(i=>i!==e);N.cols=yu(t?[...n,e]:n),jo(),yv("replace")}function $1(e){if(!N||!at||ss)return;const t=N.page+e;if(t<1||e>0&&at.skip+at.issues.length>=at.total)return;const n={page:N.page,result:at};return N.page=t,zr("push",{onFailure:()=>{N.page=n.page,at=n.result}})}async function k1(){if(!N)return null;const e=ge("query-where"),t=e?e.value.trim():N.where??hu,n=N.teamScope?null:oe().find(a=>a.id===N.projectId),{command:i,warning:s}=m1({where:t,order:N.order,teamScope:N.teamScope,projectKey:(n==null?void 0:n.key)||null,limit:Fr,skip:at?at.skip:0}),o=ge("query-cli-preview");try{await navigator.clipboard.writeText(i),k(s?`Copied. ${s}`:"Copied CLI command",s?"warning":"success"),o&&o.classList.add("hidden")}catch{o&&(o.textContent=i,o.classList.remove("hidden")),k("Could not copy; the command is shown below the box","warning")}return i}function _1(){var e,t,n,i,s,o;vv||(vv=!0,(e=ge("query-where"))==null||e.addEventListener("keydown",a=>{a.key==="Enter"&&!a.shiftKey&&!a.isComposing&&(a.preventDefault(),$v())}),(t=ge("query-run-btn"))==null||t.addEventListener("click",()=>$v()),(n=ge("query-copy-cli-btn"))==null||n.addEventListener("click",()=>k1()),(i=ge("query-columns-btn"))==null||i.addEventListener("click",a=>{a.stopPropagation();const r=ge("query-columns-menu");if(!r)return;const l=r.classList.toggle("hidden")===!1;a.currentTarget.setAttribute("aria-expanded",String(l))}),(s=ge("query-columns-menu"))==null||s.addEventListener("change",a=>{a.target.matches('input[type="checkbox"]')&&w1(a.target.value,a.target.checked)}),(o=ge("query-pager"))==null||o.addEventListener("click",a=>{const r=a.target.closest("button[data-query-page]");!r||r.disabled||$1(Number(r.dataset.queryPage))}),document.addEventListener("click",a=>{var l;const r=ge("query-columns-menu");r&&!r.classList.contains("hidden")&&!a.target.closest("#query-columns-picker")&&(r.classList.add("hidden"),(l=ge("query-columns-btn"))==null||l.setAttribute("aria-expanded","false"))}))}function E1(){var s,o;_1();const e=d1(window.location.search),t=oe();let n=null;if(!e.teamScope){const a=r=>r&&t.some(l=>l.id===r);if(!a(e.projectId)){const r=e.projectId;e.projectId=a(Z())?Z():null,r&&(n=e.projectId?"The project in this link is not available to you; showing your current project.":"The project in this link is not available to you; showing all projects.")}e.projectId||(e.teamScope=!0)}N=e,wu=bv(N),at=null;const i=ge("query-where");return i&&(i.value=N.where===null?hu:N.where),(s=ge("query-cli-preview"))==null||s.classList.add("hidden"),(o=ge("query-columns-menu"))==null||o.classList.add("hidden"),v1(),b1(),Gr(null),wv(n),jo(),zr("replace")}let os=[];function x1(){return os}mt(e=>{e==="currentProject"&&B()==="epics"&&An()});let Eu=0;const as=new Set(["done","canceled"]),xu={open:"Open",in_progress:"In progress",all_done:"All sub-issues done",needs_you:"Approvals",shipped:"Closed",all:"All"};let rn="open",Po="",qo=new Set;n1("epics","epics-filter");function kv(e,t){var i;return t?[e.title,e.identifier,(i=e.owner)==null?void 0:i.name,...(e.in_flight||[]).map(s=>s.title)].filter(Boolean).join(`
`).toLowerCase().includes(t):!0}async function An({fromMemory:e=!1}={}){var o;Ps(-1);const t=document.getElementById("epics-list");if(!t)return;const n=++Eu;t._epicProgress=null,Av(t);const i=_c(),s=e?Pa("epics",i):void 0;s?_v(s,t):t.innerHTML=Array(4).fill(0).map(()=>`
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
        `).join("");try{if(!((o=C())!=null&&o.id)){os=[],t.innerHTML=Q({icon:W.projects,heading:"Select a team",description:"Choose a team to view its epics"});return}const a=Z(),r=a?await h.getProjectEpicProgress(a):await h.getTeamEpicProgress(C().id);if(n!==Eu||(Ei("epics",i,r),s&&qa(s,r)))return;_v(r,t)}catch(a){if(n!==Eu)return;os=[],t.innerHTML=Q({icon:W.epics,heading:"Failed to load epics",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-epics"},variant:"error"}),I("load epics",a)}}function _v(e,t){var n;if(!((n=e==null?void 0:e.epics)!=null&&n.length)){os=[],t.innerHTML=Q({icon:W.epics,heading:"No epics found",description:"Epics help you organize related issues into larger goals",cta:{label:"Create epic",action:"showCreateEpicModal"}});return}Kr(e,t)}function No(e,t){return`${e} ${t}${e===1?"":"s"}`}function I1(e,t){return t<=0?"-":e>=t?"100%":`${Math.floor(e/t*100)}%`}function Iu(e){const t=e?new Date(e).getTime():NaN;return Number.isNaN(t)?0:t}function S1(e){const t=Re(e);return t?/ago$|^just now$|future/.test(t)?t:`on ${t}`:""}function Ev(e){if(!e||e.length===0)return'<span class="epic-sprint-strip" aria-hidden="true"></span>';const t=Math.max(1,...e.map(i=>i.points||0));return`<span class="epic-sprint-strip" aria-label="Points closed per sprint, oldest first">${e.map(i=>{const s=i.points?Math.max(15,Math.round(i.points/t*100)):0,o=`${i.name}${i.status==="active"?" (current)":""}: ${No(i.closed||0,"issue")} closed, ${i.points||0} pts`;return`<span class="epic-sprint-tick${i.status==="active"?" epic-sprint-current":""}" title="${m(o)}"><span class="epic-sprint-fill" style="height: ${s}%"></span></span>`}).join("")}</span>`}const xv=[["in_progress","in progress"],["in_review","in review"],["todo","todo"],["backlog","backlog"]];function Iv(e){const n={...e.epic.children||{}};let i=Iu(e.epic.last_activity_at),s=(e.epic.awaiting_human||[]).length;for(const o of e.subs){const a=Iv(o),r=o.epic.status;Vr(a.children)>0&&n[r]>0&&(n[r]-=1,n.total=(n.total||0)-1);for(const l of["total","backlog","todo","in_progress","in_review","done","canceled"])n[l]=(n[l]||0)+(a.children[l]||0);i=Math.max(i,a.last),s+=a.asks}return e.rolled={children:n,last:i,asks:s},e.rolled}function Vr(e){return(e.total||0)-(e.canceled||0)}function Sv(e){return(e.backlog||0)+(e.todo||0)+(e.in_progress||0)+(e.in_review||0)}function Tv(e){const t=e.rolled.children;return!as.has(e.epic.status)&&Vr(t)>0&&Sv(t)===0&&e.subs.every(n=>as.has(n.epic.status))}const Su={open:e=>!as.has(e.epic.status),in_progress:e=>!as.has(e.epic.status)&&(e.rolled.children.in_progress||0)+(e.rolled.children.in_review||0)>0,all_done:Tv,needs_you:e=>e.rolled.asks>0,shipped:e=>as.has(e.epic.status),all:()=>!0};function Lv(e,t=xv.slice(0,2)){const n=t.filter(([i])=>e[i]>0).map(([i,s])=>`${e[i]} ${s}`);return n.length?n.join(" · "):""}function T1(e){return(e.in_flight||[]).map(t=>`${t.assignee?t.assignee.name:"Unassigned"}: ${t.title}`).join(`
`)}function L1(e){const t=Vr(e);if(t<=0)return'<span class="meter-label">No sub-issues</span>';const n=e.done||0,i=`${I1(n,t)} done: ${n} of ${t}`+(e.canceled?`, ${e.canceled} canceled`:"")+(Sv(e)?`
${Lv(e,xv)}`:"");return`
        <div class="meter" title="${m(i)}"><div class="meter-fill" style="width: ${Math.round(n/t*100)}%"></div></div>
        <span class="meter-label">${n} of ${t}</span>`}function A1(e,{grouped:t,depth:n,shownSubs:i}){const s=e.epic,{children:o,last:a,asks:r}=e.rolled,l=as.has(s.status),c=s.status_pinned&&!l?' <span class="epic-status-pinned-mark" title="Status set by hand, so it no longer follows its sub-issues">✎<span class="sr-only"> (status set by hand)</span></span>':"",d=s.status==="canceled"?' <span class="epic-canceled-tag">Canceled</span>':"",p=t?`<span class="epic-project-key">${u(s.project_key)}</span> `:"",f=s.owner?Pt(s.owner.id)||s.owner:null,g=`<span class="epic-assignee" title="${m(f?_t(f):"Unassigned")}">${f?$t(f,"avatar-small"):'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>'}</span>`,b=Vr(o)<=0,y=[];if(l)y.push(s.completed_at?`Closed ${u(S1(s.completed_at))}`:"Closed");else if(!Tv(e)){const _=Lv(o),L=T1(s);_?y.push(L?`<span title="${m(L)}">${_}</span>`:_):b&&y.push("No sub-issues yet")}r&&y.push(`<span class="epic-needs-you">${No(r,"approval")}</span>`);const E=qo.has(s.id),$=i?`<button type="button" class="epic-subs-toggle" data-epic-toggle-subs="${m(s.id)}" aria-expanded="${E}" aria-label="${E?"Hide":"Show"} ${m(No(i,"sub-epic"))}" title="${m(No(i,"sub-epic"))}">${E?"▾":"▸"}</button> `:"",w=a?`${s.identifier} · updated ${Re(new Date(a).toISOString())}`:s.identifier;return`
        <div class="list-row-2line epic-row${l?" epic-row-closed":""}${b?" epic-row-empty":""}${n?" epic-row-sub":""}" data-identifier="${m(s.identifier)}" title="${m(w)}" style="--epic-depth: ${n}">
            <span class="epic-spark">${Ev(s.sprints)}</span>
            <span class="list-row-title">${$}${p}${u(s.title)}${c}${d}</span>
            <span class="list-row-sub">${y.join(" · ")}</span>
            <span class="list-row-right">${L1(o)}${g}</span>
        </div>`}function Kr(e,t){const n=(e==null?void 0:e.epics)||[],i=(e==null?void 0:e.untracked)||[],s=new Set([...n.map(w=>w.project_key),...i.map(w=>w.project_key)]).size>1,o=new Map(n.map(w=>[w.id,{epic:w,subs:[],parent:null}]));for(const w of o.values()){const _=w.epic.parent_epic_id&&o.get(w.epic.parent_epic_id);_&&_!==w&&(w.parent=_,_.subs.push(w))}for(const w of o.values())w.parent&&!C1(w)&&(w.parent=null);for(const w of o.values())w.subs=[];for(const w of o.values())w.parent&&w.parent.subs.push(w);[...o.values()].filter(w=>!w.parent).forEach(Iv);const a=Su[rn]||Su.open,r=w=>a(w)&&kv(w.epic,Po),l=rn==="shipped"?(w,_)=>Iu(_.epic.completed_at||_.epic.last_activity_at)-Iu(w.epic.completed_at||w.epic.last_activity_at):(w,_)=>_.rolled.last-w.rolled.last,c=w=>{for(let _=w.parent;_;_=_.parent)if(r(_))return _;return null},d=[...o.values()].filter(r),p=new Map,f=[];for(const w of d){const _=c(w);_?(p.has(_)||p.set(_,[]),p.get(_).push(w)):f.push(w)}const g=[],b=(w,_)=>{const L=(p.get(w)||[]).sort(l);g.push(A1(w,{grouped:s,depth:_,shownSubs:L.length})),os.push(w.epic),L.length&&qo.has(w.epic.id)&&L.forEach(q=>b(q,_+1))};os=[],f.sort(l).forEach(w=>b(w,0));const y=Object.entries(xu).map(([w,_])=>{const L=[...o.values()].filter(q=>Su[w](q)&&kv(q.epic,Po)).length;return`<button type="button" class="segmented-btn${w===rn?" active":""}" data-epics-filter="${w}" aria-pressed="${w===rn}">${_} <span class="segmented-count">${L}</span></button>`}).join(""),E=i.filter(w=>w.open),$=E.length&&rn!=="shipped"?`<p class="epic-untracked-note">${E.map(w=>`${s?`${u(w.project_key)}: `:""}${No(w.open,"open issue")}`).join(", ")} in no epic.</p>`:"";t.innerHTML=`
        <div class="epic-sections">
            <div class="segmented epic-filter" role="group" aria-label="Show">${y}</div>
            <section class="epic-section epic-section-list">
                ${g.length?`<div class="epic-section-rows">${g.join("")}</div>`:`<p class="epic-filter-empty">${Po?`No epics in ${u(xu[rn])} match “${u(Po)}”.`:`No epics in ${u(xu[rn])}.`}</p>`}
            </section>
            ${$}
        </div>
    `,t._epicProgress=e,Av(t),t._epicClickHandler||(t._epicClickHandler=w=>{const _=w.target.closest("[data-epics-filter]");if(_){if(_.dataset.epicsFilter===rn)return;rn=_.dataset.epicsFilter,Ps(-1),Kr(t._epicProgress,t);return}const L=w.target.closest("[data-epic-toggle-subs]");if(L){const H=L.dataset.epicToggleSubs;qo.has(H)?qo.delete(H):qo.add(H),Ps(-1),Kr(t._epicProgress,t);return}const q=w.target.closest(".epic-row");q&&q.dataset.identifier&&Rm(q.dataset.identifier)},t.addEventListener("click",t._epicClickHandler))}function Av(e){const t=document.getElementById("epics-filter");t&&!t._epicFilterHandler&&(t._epicFilterHandler=()=>{Po=t.value.trim().toLowerCase(),e._epicProgress&&(Ps(-1),Kr(e._epicProgress,e))},t.addEventListener("input",t._epicFilterHandler),t.addEventListener("keydown",n=>{n.key==="Enter"&&(n.preventDefault(),t.blur())}))}function C1(e){const t=new Set;for(let n=e;n;n=n.parent){if(t.has(n))return!1;t.add(n)}return!0}function B1(){const e=Z(),t=oe().map(n=>`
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
    `,z(),document.getElementById("create-epic-form").addEventListener("submit",D1),document.getElementById("create-epic-title").focus()}async function D1(e){e.preventDefault();const t=document.getElementById("create-epic-project").value,n=document.getElementById("create-epic-title").value.trim(),i=document.getElementById("create-epic-description").value.trim();if(!t){k("Please select a project","error");return}if(!n){k("Please enter a title","error");return}try{const s=await h.createIssue(t,{title:n,description:i||null,issue_type:"epic"});F(),k(`Created epic ${s.identifier}`,"success"),An()}catch(s){I("create epic",s)}}async function Cv(e){try{let t;if(e.includes("-")?t=await h.getIssueByIdentifier(e):t=await h.getIssue(e),t){if(t.issue_type!=="epic"){de(t.id,!1);return}await Oo(t.id,!1)}else O("epics",!1)}catch{O("epics",!1)}}async function Oo(e,t=!0,{focus:n=null}={}){var i;try{t&&Zt();const s=await h.getIssue(e);if(s.issue_type!=="epic"){de(e,t);return}const{overview:o,progress:a,inbox:r}=await Bv(s);t&&history.pushState({epicId:e,view:B()},"",`/epic/${s.identifier}`),document.querySelectorAll(".view").forEach(d=>d.classList.add("hidden"));const l=document.getElementById("epic-detail-view");l.classList.remove("hidden");const c={epic:s,overview:o,progress:a,inbox:r||[]};l._epicState=c,Wr(l),Mv(l,c),H1(l),n&&((i=document.getElementById(n))==null||i.scrollIntoView({block:"start"}))}catch(s){I("load epic",s)}}async function Bv(e){var o;const t=(o=C())==null?void 0:o.id,[n,i,s]=await Promise.all([h.getEpicOverview(e.id),h.getProjectEpicProgress(e.project_id).catch(()=>null),t?h.getInbox(t,{kinds:Pv,includeArchived:!0,limit:200}).catch(()=>[]):Promise.resolve([])]);return{overview:n,progress:i,inbox:s}}function ri(){const e=document.getElementById("epic-detail-view"),t=e==null?void 0:e._epicState;if(!e||e.classList.contains("hidden")||!t)return null;const n=new Set([t.epic.id]);for(const s of t.overview.tickets||[])n.add(s.id);for(const s of t.overview.issues||[])n.add(s.id);const i=new Set((t.overview.documents||[]).map(s=>s.id));return{epicId:t.epic.id,ids:n,documentIds:i}}function Dv(e){if(ei()||e.querySelector(".inbox-row-expanded, [data-epic-more-activity]:disabled"))return!0;const t=document.activeElement;return!!t&&e.contains(t)&&t.matches('input, textarea, select, [contenteditable="true"]')}async function M1(e){var r,l;const t=document.getElementById("epic-detail-view");if(((r=ri())==null?void 0:r.epicId)!==e)return"dropped";if(Dv(t))return"retry";const n=t._epicState;let i,s;try{if(i=await h.getIssue(e),i.issue_type!=="epic")return"dropped";s=await Bv(i)}catch(c){return console.error("Failed to refresh epic:",c),"failed"}if(((l=ri())==null?void 0:l.epicId)!==e||t._epicState!==n)return"dropped";if(Dv(t))return"retry";const o=window.scrollY,a={epic:i,...s,inbox:s.inbox||[]};return t._epicState=a,Wr(t),Mv(t,a),window.scrollY!==o&&window.scrollTo(window.scrollX,o),"rendered"}function Wr(e){const t=e._epicState,n=e.querySelector("#epic-detail-content"),i=n.dataset.epicId===t.epic.id,s=r=>r.id||(r.closest(".epic-page-goal")?"goal":null),o=()=>[...n.querySelectorAll("details.epic-page-section, .epic-page-goal details")],a=i?new Map(o().map(r=>[s(r),r.open])):null;if(n.innerHTML=O1(t),n.dataset.epicId=t.epic.id,a)for(const r of o()){const l=s(r);a.has(l)&&(r.open=a.get(l))}q1(t)}function Mv(e,t){const n=()=>e._epicState===t&&!e.classList.contains("hidden")&&e.querySelector("#epic-subissues");eE({get:i=>n()?(t.overview.issues||[]).find(s=>s.id===i):void 0,set:i=>{t.overview.issues=(t.overview.issues||[]).map(s=>s.id===i.id?i:s),t.overview.tickets=t.overview.tickets.map(s=>s.id===i.id?{...s,status:i.status,estimate:i.estimate,updated_at:i.updated_at||s.updated_at,completed_at:i.completed_at??null}:s),Wr(e)}})}const Rv={open:"Open",in_progress:"In progress",in_review:"In review",todo:"Todo",backlog:"Backlog",done:"Done",all:"All"};let li="open";const jv=e=>e==="all"?()=>!0:e==="open"?t=>!qv.has(t.status):t=>t.status===e;function R1(e){const t=Object.entries(Rv).map(([s,o])=>{const a=e.filter(jv(s)).length;return`<button type="button" class="segmented-btn${s===li?" active":""}" data-epic-sub-filter="${s}" aria-pressed="${s===li}">${o} <span class="segmented-count">${a}</span></button>`}).join(""),n=li==="done",i=e.filter(jv(li)).sort((s,o)=>n?rs(o.completed_at)-rs(s.completed_at):rs(o.updated_at)-rs(s.updated_at));return`
        <div class="segmented epic-filter" role="group" aria-label="Show">${t}</div>
        ${i.length?`<div class="issues-list epic-page-issues">${i.map(ti).join("")}</div>`:`<p class="epic-page-empty">No sub-issues in ${u(Rv[li])}.</p>`}`}const Pv=["review_requested","gate_pending"],qv=new Set(["done","canceled"]);function rs(e){const t=e?new Date(e).getTime():NaN;return Number.isNaN(t)?0:t}function j1(e){return new Set([e.epic.id,...e.overview.tickets.map(t=>t.id)])}function Tu(e){const t=j1(e);return e.inbox.filter(n=>n.issue_id&&t.has(n.issue_id)&&n.state!=="resolved")}const P1='<p class="epic-page-empty">No approvals waiting.</p>';function q1(e){if(!Tu(e).length)return;const t=()=>NI("epic-needs-you-rows",Tu(e),{empty:P1,reload:()=>{var i;const n=(i=C())==null?void 0:i.id;n&&h.getInbox(n,{kinds:Pv,includeArchived:!0,limit:200}).then(s=>{e.inbox=s||[],document.getElementById("epic-needs-you-rows")&&t()}).catch(()=>{})}});t()}function Lu(e,t,n,i,{open:s=!0,collapsible:o=!1}={}){const a=`${u(t)}${n==null?"":` <span class="section-count">${n}</span>`}`;return o?`
            <details class="issue-detail-section epic-page-section" id="${e}"${s?" open":""}>
                <summary><h3>${a}</h3></summary>
                ${i}
            </details>`:`
        <section class="issue-detail-section epic-page-section" id="${e}">
            <h3>${a}</h3>
            ${i}
        </section>`}function N1(e){return`<div class="epic-page-docs">${e.map(t=>`
        <div class="epic-page-doc" data-document-id="${m(t.id)}" role="link" tabindex="0">
            <span class="epic-page-doc-icon" aria-hidden="true">${u(t.icon||"📄")}</span>
            <span class="epic-page-doc-title">${u(t.title)}</span>
            <span class="epic-page-doc-links">${(t.linked_to||[]).map(n=>`<span class="epic-page-tag">${u(n)}</span>`).join("")}</span>
            ${t.updated_at?`<span class="epic-page-when">${u(Re(t.updated_at))}</span>`:""}
        </div>`).join("")}</div>`}function Nv(e,t){return e.map(n=>`
        <div class="activity-item">
            <div class="activity-icon" aria-hidden="true">${eh(n.activity_type)}</div>
            <div class="activity-content">
                ${t.get(n.issue_id)?`<span class="epic-page-tag">${u(t.get(n.issue_id))}</span>`:""}
                <span class="activity-text">${Md(n)}</span>
                <span class="activity-actor">by ${u(Bd(n))}</span>
                <span class="activity-time">${Re(n.created_at)}</span>
            </div>
        </div>`).join("")}function O1(e){var Y;const{epic:t,overview:n,progress:i}=e,s=B()||"epics",o=oe().find(A=>A.id===t.project_id),a=t.assignee_id?Pt(t.assignee_id):null,r=a?_t(a):null,l=(i==null?void 0:i.epics)||[],d=new Map(l.map(A=>[A.id,A])).get(t.id),p=n.tickets.filter(A=>A.issue_type!=="epic"),f=p.filter(A=>A.status==="done"),g=p.filter(A=>A.status!=="canceled"),b=A=>A.reduce((U,x)=>U+(x.estimate??1),0),y=g.length?Math.round(f.length/g.length*100):0,E=Math.max(rs(t.updated_at),...n.tickets.map(A=>rs(A.updated_at))),$=x1(),w=$.findIndex(A=>A.id===t.id),_=w>0?$[w-1]:null,L=w>=0&&w<$.length-1?$[w+1]:null,q=w>=0,H=new Map([[t.id,t.identifier],...n.tickets.map(A=>[A.id,A.identifier])]),j=Tu(e),J=[`${ct(t.status)} ${u(ze(t.status))}`,r?u(r):'<span class="text-muted">Unassigned</span>',E?`Updated ${u(Re(new Date(E).toISOString()))}`:""].filter(Boolean).join(' <span class="epic-page-dot">·</span> ');return`
        <div class="detail-layout epic-page">
            <div class="detail-main">
                <div class="issue-detail-nav">
                    <button class="back-link" data-action="navigate-to" data-view="${m(s)}">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        Back
                    </button>
                    ${q?`
                    <div class="issue-nav-arrows">
                        <button class="issue-nav-btn" ${_?`data-action="navigate-epic" data-epic-id="${m(_.id)}"`:"disabled"} title="Previous epic">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg>
                        </button>
                        <span class="issue-nav-counter">${w+1} / ${$.length}</span>
                        <button class="issue-nav-btn" ${L?`data-action="navigate-epic" data-epic-id="${m(L.id)}"`:"disabled"} title="Next epic">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                        </button>
                    </div>
                    `:""}
                    <span class="issue-detail-breadcrumb">${o?u(o.name):"Project"} › ${u(t.identifier)}</span>
                    <button class="btn btn-secondary btn-small epic-page-open-ticket" data-action="epic-open-as-ticket" data-epic-id="${m(t.id)}">Edit issue</button>
                </div>

                <h1 class="issue-detail-title">${u(t.title)}</h1>
                <div class="epic-page-facts">${J}</div>
                ${t.status_pinned&&!qv.has(t.status)?`
                <div class="epic-page-pinned text-muted">Status set by hand, so it no longer follows its sub-issues.
                    <button class="btn btn-secondary btn-small" data-action="epic-follow-children" data-epic-id="${m(t.id)}">Follow sub-issues</button>
                </div>`:""}

                <div class="epic-page-progress">
                    <div class="epic-detail-progress">
                        <div class="epic-detail-progress-bar">
                            <div class="epic-detail-progress-fill${y===100?" epic-progress-complete":""}" style="width: ${y}%"></div>
                        </div>
                        <div class="epic-detail-progress-label">
                            <span>${f.length} of ${g.length} sub-issues done · ${b(f)} of ${b(g)} points</span>
                            <span>${g.length?`${y}%`:"No sub-issues yet"}</span>
                        </div>
                    </div>
                </div>

                ${j.length?`
                <section class="issue-detail-section epic-page-section" id="epic-approvals" aria-label="Approvals">
                    <div id="epic-needs-you-rows" class="inbox-list epic-page-inbox"></div>
                </section>`:""}

                ${n.documents.length?Lu("epic-documents","Documents",n.documents.length,N1(n.documents)):""}

                ${n.tickets.length?Lu("epic-subissues","Sub-issues",n.tickets.length,R1(n.issues||[])):""}

                ${n.tickets.length?"":Q({icon:W.issues,heading:"No sub-issues yet",description:"Break this epic down by creating sub-issues"})}

                ${Lu("epic-activity","Activity",null,`
                    <div class="activity-list" id="epic-activity-rows">
                        ${n.activities.length?Nv(n.activities,H):'<p class="epic-page-empty">No activity yet.</p>'}
                    </div>
                    ${n.more_activity?`<button class="btn btn-secondary btn-small" data-epic-more-activity data-epic-id="${m(t.id)}" data-skip="${n.activities.length}">Show older activity</button>`:""}`)}
            </div>

            <aside class="detail-sidebar">
                <div class="sidebar-section epic-page-goal">
                    <details open>
                        <summary><h4>Description</h4></summary>
                        ${t.description?`<div class="description-content markdown-body">${zn(t.description)}</div>`:'<p class="text-muted">No description.</p>'}
                    </details>
                </div>
                <div class="sidebar-section">
                    <h4>Properties</h4>
                    <div class="property-row">
                        <span class="property-label">Priority</span>
                        <span class="property-value-static">${bt(t.priority)} ${Me(t.priority)}</span>
                    </div>
                    <div class="property-row">
                        <span class="property-label">Estimate</span>
                        <span class="property-value-static">${wi(t.estimate,t.project_id)}</span>
                    </div>
                    ${t.labels&&t.labels.length>0?`
                    <div class="property-row">
                        <span class="property-label">Labels</span>
                        <span class="property-value-static property-labels-btn">
                            ${t.labels.map(A=>`
                                <span class="issue-label" style="background: ${ae(A.color)}20; color: ${ae(A.color)}">${u(A.name)}</span>
                            `).join("")}
                        </span>
                    </div>`:""}
                    ${o?`
                    <div class="property-row">
                        <span class="property-label">Project</span>
                        <span class="property-value-static">${u(o.name)}</span>
                    </div>`:""}
                    ${(Y=d==null?void 0:d.sprints)!=null&&Y.length?`
                    <div class="property-row">
                        <span class="property-label">Points per sprint</span>
                        <span class="property-value-static epic-page-sprints" title="Points closed toward this goal in each recent sprint, oldest first">${Ev(d.sprints)}</span>
                    </div>`:""}
                    <div class="property-row">
                        <span class="property-label">Created</span>
                        <span class="property-value-static">${new Date(t.created_at).toLocaleDateString()}</span>
                    </div>
                </div>
            </aside>
        </div>
    `}function H1(e){e._epicPageHandler||(e._epicPageHandler=async t=>{var r;const n=e._epicState,i=t.target.closest("[data-epic-more-activity]");if(i&&n){i.disabled=!0;try{const l=await h.getEpicOverview(n.epic.id,{activitySkip:Number(i.dataset.skip)||0}),c=new Map([[n.epic.id,n.epic.identifier],...n.overview.tickets.map(d=>[d.id,d.identifier])]);(r=e.querySelector("#epic-activity-rows"))==null||r.insertAdjacentHTML("beforeend",Nv(l.activities,c)),l.more_activity?(i.dataset.skip=String((Number(i.dataset.skip)||0)+l.activities.length),i.disabled=!1):i.remove()}catch(l){i.disabled=!1,I("load activity",l)}return}const s=t.target.closest("[data-epic-sub-filter]");if(s){s.dataset.epicSubFilter!==li&&(li=s.dataset.epicSubFilter,Wr(e));return}const o=t.target.closest('.issue-row[data-issue-type="epic"] .issue-title');if(o&&!(t.metaKey||t.ctrlKey||t.shiftKey||t.button===1)){t.preventDefault(),t.stopPropagation(),Oo(o.dataset.issueId);return}if(t.target.closest("#epic-needs-you-rows"))return;const a=t.target.closest(".epic-page-doc");if(a){_e(a.dataset.documentId);return}},e.addEventListener("click",e._epicPageHandler),e.addEventListener("keydown",t=>{var i,s;if(t.key!=="Enter")return;const n=(s=(i=t.target).closest)==null?void 0:s.call(i,".epic-page-doc");n&&_e(n.dataset.documentId)}))}se({"navigate-epic":(e,t)=>{Oo(t.epicId)},"epic-open-as-ticket":(e,t)=>{de(t.epicId)},"epic-follow-children":async(e,t)=>{try{await h.updateIssue(t.epicId,{status_follows_children:!0}),k("Status now follows its sub-issues"),await Oo(t.epicId,!1)}catch(n){I("update epic",n)}}});function F1(e){let t=!1,n=null;return function(s){var a,r,l,c,d,p,f,g,b;if(s.metaKey||s.ctrlKey||s.altKey||s.isComposing)return;if(s.key==="Escape"&&((a=e.isInlineDropdownOpen)!=null&&a.call(e))){s.preventDefault(),e.closeInlineDropdowns();return}if(Hn(s.target)){s.key==="Escape"&&!s.defaultPrevented&&(e.isModalOpen()&&e.isModalDirty&&!e.isModalDirty()?(s.preventDefault(),e.closeModal()):s.target.blur());return}const o=e.isModalOpen();if(s.key==="Escape"){if(s.preventDefault(),o)if((r=e.isModalDirty)!=null&&r.call(e)){if(s.repeat)return;(l=e.confirmDiscardModal)!=null&&l.call(e)?e.closeModal():(c=e.focusModalField)==null||c.call(e)}else e.closeModal();else document.body.classList.contains("sidebar-open")&&e.closeSidebar?e.closeSidebar():e.leaveDetailView&&((d=e.isDetailViewActive)!=null&&d.call(e))&&e.isMenuOpen&&!e.isMenuOpen()?e.leaveDetailView():e.closeDropdowns();return}if(!o){if(s.key==="g"){t=!0,clearTimeout(n),n=setTimeout(()=>{t=!1},1e3);return}if(t){if(t=!1,clearTimeout(n),(p=e.isDetailViewActive)!=null&&p.call(e)&&["p","s","t","e","a","d"].includes(s.key))return;switch(s.key){case"i":e.navigateTo("issues");break;case"p":e.navigateTo("projects");break;case"s":e.navigateTo("sprints");break;case"d":e.navigateTo("documents");break;case"t":e.navigateTo("people");break;case"e":e.navigateTo("epics");break;case"r":e.navigateTo("rituals");break;case"w":e.navigateTo("inbox");break;case",":e.navigateTo("settings");break}return}switch(s.key){case"c":if((f=e.isDetailViewActive)!=null&&f.call(e))break;s.preventDefault(),e.showCreateIssueModal();break;case"m":s.preventDefault(),e.navigateTo("my-issues");break;case"i":s.preventDefault(),e.navigateTo("issues");break;case"b":s.preventDefault(),e.navigateTo("board");break;case"p":if((g=e.isDetailViewActive)!=null&&g.call(e))break;s.preventDefault(),(b=e.openProjectSwitcher)!=null&&b.call(e)||e.navigateTo("projects");break;case"?":s.preventDefault(),e.showKeyboardShortcutsHelp();break;case"/":s.preventDefault(),e.focusSearch();break}}}}function U1(e){return function(n){var i;if(n.metaKey||n.ctrlKey){if(n.key==="Enter"){if(e.isModalOpen()){const s=e.getModalForm();if(s)n.preventDefault(),s.dispatchEvent(new Event("submit",{cancelable:!0}));else{const o=e.getModalPrimaryBtn();o&&!o.disabled&&(n.preventDefault(),o.click())}}else{const s=(i=document.activeElement)==null?void 0:i.closest("form");s&&(n.preventDefault(),s.dispatchEvent(new Event("submit",{bubbles:!0,cancelable:!0})))}return}n.key==="k"&&(n.preventDefault(),e.isCommandPaletteOpen()?e.closeCommandPalette():e.isModalOpen()||e.openCommandPalette())}}}function ln(e,t,n=ya){const i=document.querySelectorAll(n);i.length!==0&&(e=Math.max(0,Math.min(i.length-1,e)),i.forEach(s=>s.classList.remove("keyboard-selected")),t(e),i[e].classList.add("keyboard-selected"),i[e].scrollIntoView({block:"nearest",behavior:"smooth"}))}function Ov(){const e=document.querySelector(".main-content");e&&(e.hasAttribute("tabindex")||e.setAttribute("tabindex","-1"),e.focus({preventScroll:!0}))}function Ho(e){var n,i;return(i=(n=e.target).closest)!=null&&i.call(n,".sidebar-nav")?!e.metaKey&&!e.ctrlKey&&!e.altKey&&(e.key==="j"||e.key==="k")?(Ov(),!1):!0:!1}function G1(e){const t=ya;function n(s){return s<0?null:document.querySelectorAll(t)[s]||null}function i(s,o,a,r){const l=n(o);if(!l)return;const c=l.dataset.issueId;if(!c||c.startsWith("temp-"))return;s.preventDefault(),s.stopImmediatePropagation();const d=l.querySelector(`.${r}`);d&&e.showInlineDropdown&&e.showInlineDropdown(s,a,c,d)}return function(o){var l,c,d,p,f;if(e.getCurrentView()!=="issues"||(l=e.isDetailViewActive)!=null&&l.call(e)||Hn(o.target)||Ho(o)||(o.key==="Enter"||o.key===" ")&&((d=(c=o.target).closest)!=null&&d.call(c,".issue-group-header"))||e.isModalOpen()||e.isCommandPaletteOpen()||(p=e.isInlineDropdownOpen)!=null&&p.call(e))return;["j","k","ArrowDown","ArrowUp"].includes(o.key)&&((f=e.beforeNavigate)==null||f.call(e));const a=document.querySelectorAll(t);if(a.length===0)return;const r=e.getSelectedIndex();switch(o.key){case"j":case"ArrowDown":o.preventDefault(),ln(r+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":o.preventDefault(),ln(r-1,e.setSelectedIndex,t);break;case"Enter":if(r>=0&&a[r]){o.preventDefault();const g=a[r].dataset.issueId;g&&!g.startsWith("temp-")&&e.viewIssue(g)}break;case"e":if(r>=0&&a[r]){o.preventDefault();const g=a[r].dataset.issueId;g&&!g.startsWith("temp-")&&e.showEditIssueModal(g)}break;case"s":i(o,r,"status","status-btn");break;case"p":i(o,r,"priority","priority-btn");break;case"a":i(o,r,"assignee","assignee-btn");break;case"Escape":r>=0&&(o.preventDefault(),a.forEach(g=>g.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function z1(e){const t="#documents-list .list-item, #documents-list .grid-item";return function(i){var a;if(e.getCurrentView()!=="documents"||(a=e.isDetailViewActive)!=null&&a.call(e)||Hn(i.target)||Ho(i)||e.isModalOpen()||e.isCommandPaletteOpen())return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex();switch(i.key){case"j":case"ArrowDown":i.preventDefault(),ln(o+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":i.preventDefault(),ln(o-1,e.setSelectedIndex,t);break;case"Enter":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.documentId;r&&e.viewDocument(r)}break;case"e":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.documentId;r&&e.showEditDocumentModal&&e.showEditDocumentModal(r)}break;case"Escape":o>=0&&(i.preventDefault(),s.forEach(r=>r.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function Cn(){return["issue-detail-view","epic-detail-view","document-detail-view","sprint-detail-view"].some(e=>{const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")})}function V1(e){const t="#inbox-list .inbox-row";return function(i){var r,l,c,d,p,f;if(e.getCurrentView()!=="inbox"||(r=e.isDetailViewActive)!=null&&r.call(e)||Hn(i.target)||Ho(i)||e.isModalOpen()||e.isCommandPaletteOpen()||i.isComposing||(l=e.isInlineDropdownOpen)!=null&&l.call(e))return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex(),a=g=>{var y,E,$,w;const b=!!((E=(y=document.activeElement)==null?void 0:y.closest)!=null&&E.call(y,"#inbox-list"));if(($=e.collapseInboxExpand)==null||$.call(e),ln(o+g,e.setSelectedIndex,t),b){const _=document.querySelector(`${t}.keyboard-selected`);(w=(_==null?void 0:_.querySelector(".inbox-row-toggle"))||_)==null||w.focus({preventScroll:!0})}};switch(i.key){case"j":case"ArrowDown":i.preventDefault(),a(1);break;case"k":case"ArrowUp":i.preventDefault(),a(-1);break;case"Enter":if((d=(c=i.target).closest)!=null&&d.call(c,"#inbox-list")&&i.target.closest('a[href], button, summary, [contenteditable]:not([contenteditable="false"])'))break;o>=0&&s[o]&&(i.preventDefault(),e.toggleInboxExpand(s[o]));break;case"e":o>=0&&s[o]&&e.archiveInboxEntry&&(i.preventDefault(),e.archiveInboxEntry(s[o]));break;case"Escape":if((p=e.isEscapeLayerAbove)!=null&&p.call(e))break;if((f=e.collapseInboxExpand)!=null&&f.call(e)){i.preventDefault(),i.stopImmediatePropagation();break}o>=0&&(i.preventDefault(),i.stopImmediatePropagation(),s.forEach(g=>g.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function K1(e){const t="#kanban-board .kanban-card";return function(i){var a;if(e.getCurrentView()!=="board"||(a=e.isDetailViewActive)!=null&&a.call(e)||Hn(i.target)||Ho(i)||e.isModalOpen()||e.isCommandPaletteOpen())return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex();switch(i.key){case"j":case"ArrowDown":i.preventDefault(),ln(o+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":i.preventDefault(),ln(o-1,e.setSelectedIndex,t);break;case"Enter":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.id;r&&e.viewIssue(r)}break;case"Escape":o>=0&&(i.preventDefault(),s.forEach(r=>r.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function W1(){const e=".sidebar-nav .nav-item";return function(n){const i=document.activeElement;if(!i||!i.classList.contains("nav-item"))return;const s=Array.from(document.querySelectorAll(e)),o=s.indexOf(i);if(o===-1)return;let a;switch(n.key){case"ArrowDown":a=s[Math.min(s.length-1,o+1)];break;case"ArrowUp":a=s[Math.max(0,o-1)];break;case"Home":a=s[0];break;case"End":a=s[s.length-1];break;default:return}a&&(n.preventDefault(),a.focus())}}function Au(e){const{view:t,selector:n,open:i}=e;return function(o){var l,c,d,p;if(e.getCurrentView()!==t||(l=e.isDetailViewActive)!=null&&l.call(e)||Hn(o.target)||Ho(o)||e.isModalOpen()||e.isCommandPaletteOpen()||(c=e.isInlineDropdownOpen)!=null&&c.call(e))return;const a=document.querySelectorAll(n);if(a.length===0)return;const r=e.getSelectedIndex();switch(o.key){case"j":case"ArrowDown":o.preventDefault(),ln(r+1,e.setSelectedIndex,n);break;case"k":case"ArrowUp":o.preventDefault(),ln(r-1,e.setSelectedIndex,n);break;case"Enter":if((p=(d=o.target).closest)!=null&&p.call(d,'button, a[href], [role="button"]'))break;r>=0&&a[r]&&(o.preventDefault(),i(a[r]));break;case"Escape":r>=0&&(o.preventDefault(),a.forEach(f=>f.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}const Y1={document:{listLabel:"Document history",bodyField:"content",fetchList:e=>h.getDocumentRevisions(e),fetchOne:(e,t)=>h.getDocumentRevision(e,t)},issue:{listLabel:"Description history",bodyField:"description",fetchList:e=>h.getIssueDescriptionRevisions(e),fetchOne:(e,t)=>h.getIssueDescriptionRevision(e,t)}};let K=null,Bn=0;async function Hv(e,t){var o,a;const n=Y1[e];if(!n){I("open revision history",new Error(`Unknown entity type: ${e}`));return}const i=++Bn;K=null;let s;try{s=await n.fetchList(t)}catch(r){I("load revision history",r);return}if(i===Bn){if(K={token:i,entityType:e,entityId:t,adapter:n,revisions:s,cache:new Map,mode:"view",viewVersion:((o=s[0])==null?void 0:o.version)??null,compareFromVersion:null,compareToVersion:null},K.viewVersion!=null)try{const r=await n.fetchOne(t,K.viewVersion);if(i!==Bn)return;K.cache.set(K.viewVersion,r)}catch(r){i===Bn&&I("load revision",r)}document.getElementById("modal-title").textContent=n.listLabel,(a=document.querySelector(".modal"))==null||a.classList.add("modal-wide"),Yr(),z()}}function Yr(){const e=document.getElementById("modal-content");if(!e||!K)return;if(K.revisions.length===0){e.innerHTML='<p class="text-muted">No revisions yet.</p>';return}const t=Q1(),n=K.mode==="compare"?X1():Z1();e.innerHTML=`
    <div class="revision-viewer">
      <aside class="revision-list">${t}</aside>
      <div class="revision-panel">${n}</div>
    </div>
  `}function Q1(){const e=K.revisions.map(n=>{const i=K.mode==="view"?n.version===K.viewVersion:n.version===K.compareFromVersion||n.version===K.compareToVersion,s=K.mode==="compare"?n.version===K.compareFromVersion?' <span class="rev-tag">from</span>':n.version===K.compareToVersion?' <span class="rev-tag">to</span>':"":"";return`
      <button
        class="revision-list-item${i?" is-selected":""}"
        data-action="select-revision-version"
        data-version="${n.version}"
      >
        <div class="revision-version">v${n.version}${s}</div>
        <div class="revision-meta">
          <span class="revision-author">${u(n.author_name||"Unknown")} ${ga(n.author)}</span>
          <span class="revision-time">${Re(n.created_at)}</span>
        </div>
      </button>
    `}).join("");return`
    <div class="revision-list-header">
      <button class="btn btn-secondary btn-tiny" data-action="toggle-revision-compare">
        ${K.mode==="compare"?"Exit compare":"Compare versions"}
      </button>
    </div>
    <div class="revision-list-items">${e}</div>
  `}function Z1(){const e=K.viewVersion;if(e==null)return'<p class="text-muted">Pick a version.</p>';const t=K.cache.get(e);if(!t)return'<p class="text-muted">Loading…</p>';const n=t.title?`<h3 class="revision-snapshot-title">${u(t.title)}</h3>`:"",i=t[K.adapter.bodyField]||"",s=i?`<div class="markdown-body">${ft(i)}</div>`:'<p class="text-muted">(empty)</p>';return`
    <div class="revision-panel-header">
      <div>
        <strong>v${t.version}</strong>
        <span class="text-muted"> &middot; ${u(t.author_name||"Unknown")} &middot; ${Re(t.created_at)}</span>
      </div>
    </div>
    ${n}
    ${s}
  `}function X1(){const e=K.compareFromVersion,t=K.compareToVersion;if(e==null||t==null)return`
      <p class="text-muted">
        Pick two versions in the sidebar to compare.
        ${e!=null?`<br>From: v${e}`:""}
        ${t!=null?`<br>To: v${t}`:""}
      </p>
    `;const n=K.cache.get(e),i=K.cache.get(t);if(!n||!i)return'<p class="text-muted">Loading…</p>';const s=n[K.adapter.bodyField]||"",o=i[K.adapter.bodyField]||"",a=J1(s,o);let r="";return"title"in n&&n.title!==i.title&&(r=`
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
  `}function J1(e,t){const n=e.split(`
`),i=t.split(`
`),s=eT(n,i);return s.every(a=>a.type==="equal")?'<p class="text-muted">No changes.</p>':`<div class="revision-diff">${s.map(a=>a.type==="equal"?a.lines.map(r=>`<div class="diff-line diff-context">${u(r)||"&nbsp;"}</div>`).join(""):a.type==="add"?a.lines.map(r=>`<div class="diff-line diff-add">+ ${u(r)||"&nbsp;"}</div>`).join(""):a.type==="del"?a.lines.map(r=>`<div class="diff-line diff-del">- ${u(r)||"&nbsp;"}</div>`).join(""):"").join("")}</div>`}function eT(e,t){const n=e.length,i=t.length,s=Array(n+1).fill(null).map(()=>new Int32Array(i+1));for(let l=n-1;l>=0;l--)for(let c=i-1;c>=0;c--)e[l]===t[c]?s[l][c]=s[l+1][c+1]+1:s[l][c]=Math.max(s[l+1][c],s[l][c+1]);const o=[];let a=0,r=0;for(;a<n&&r<i;)e[a]===t[r]?(Fo(o,"equal",e[a]),a++,r++):s[a+1][r]>=s[a][r+1]?(Fo(o,"del",e[a]),a++):(Fo(o,"add",t[r]),r++);for(;a<n;)Fo(o,"del",e[a++]);for(;r<i;)Fo(o,"add",t[r++]);return o}function Fo(e,t,n){const i=e[e.length-1];i&&i.type===t?i.lines.push(n):e.push({type:t,lines:[n]})}async function tT(e){if(!K)return;const t=K.token,n=K;if(!n.cache.has(e))try{const i=await n.adapter.fetchOne(n.entityId,e);if(K!==n||Bn!==t)return;n.cache.set(e,i)}catch(i){K===n&&Bn===t&&I("load revision",i);return}n.mode==="view"?n.viewVersion=e:n.compareFromVersion==null?n.compareFromVersion=e:n.compareToVersion==null&&e!==n.compareFromVersion?e<n.compareFromVersion?(n.compareToVersion=n.compareFromVersion,n.compareFromVersion=e):n.compareToVersion=e:e<n.compareFromVersion?(n.compareToVersion=n.compareFromVersion,n.compareFromVersion=e):e!==n.compareFromVersion&&(n.compareToVersion=e),Yr()}function nT(){if(!K)return;const e=K.token,t=K;if(t.mode==="view"){t.mode="compare";const n=t.viewVersion,i=t.revisions.findIndex(a=>a.version===n);if(i>=0&&i+1<t.revisions.length){const a=t.revisions[i+1].version;t.compareFromVersion=a,t.compareToVersion=n}else t.compareFromVersion=n,t.compareToVersion=null;let s=null;const o=[t.compareFromVersion,t.compareToVersion].filter(a=>a!=null&&!t.cache.has(a));Promise.all(o.map(a=>t.adapter.fetchOne(t.entityId,a).then(r=>{K===t&&Bn===e&&t.cache.set(a,r)}).catch(r=>{s||(s=r)}))).then(()=>{K!==t||Bn!==e||(s&&I("load revisions to compare",s),Yr())})}else t.mode="view",t.compareFromVersion=null,t.compareToVersion=null;Yr()}se({"show-document-revisions":(e,t)=>{Hv("document",t.documentId)},"show-issue-description-revisions":(e,t)=>{Hv("issue",t.issueId)},"select-revision-version":(e,t)=>{tT(Number(t.version))},"toggle-revision-compare":()=>{nT()},"close-revision-viewer":()=>{K=null,F()}});function Qr(e){return ht().find(t=>t.id===(e==null?void 0:e.user_id))||null}function Fv(e){if(!e)return"Team-wide";const t=oe().find(n=>n.id===e);return t?`Project ${t.key}`:"One project"}function Uv(e,t=re()){return!(e!=null&&e.is_agent)||!t||!Qr(e)?!1:e.owner_id===t.id||Xi()}function Gv(e){const t=Qr(e);return t?!!t.can_register:(e==null?void 0:e.kind)==="service"}function iT(e,t){var n,i;return((n=ht().find(s=>s.id===e))==null?void 0:n.name)||((i=t.find(s=>s.user_id===e))==null?void 0:i.name)}function cn(e,t){return`<dt>${u(e)}</dt><dd>${t}</dd>`}function Zr(e,t){return e?`<a href="/people/${m(e)}" data-action="view-person" data-user-id="${m(e)}">${u(t||"Unknown")}</a>`:u(t||"Unknown")}function sT(e,t=[]){if(!(e!=null&&e.is_agent))return"";const n=Qr(e);if(!n)return`
        <section class="agent-profile-section">
            <div class="section-header"><h3>Access</h3></div>
            <dl class="agent-access">
                ${cn("Scope","A guest from another team, with a membership here")}
                ${cn("Owner",Zr(e.owner_id,e.owner_name))}
            </dl>
        </section>`;const i=(n.kind||e.kind)==="session",s=Gv(e),o=[cn("Scope",u(Fv(n.agent_project_id??e.project_id))),cn("Owner",Zr(e.owner_id||n.parent_user_id,e.owner_name||n.parent_user_name))];if(n.is_active===!1&&o.push(cn("Status","Deactivated: its keys no longer sign in")),i){const f=n.registered_by_id;o.push(cn("Registered by",f?Zr(f,iT(f,t)):"A registrar")),o.push(cn("Last used",n.last_used_at?u(xe(n.last_used_at)):"Never"))}else o.push(cn("Registrar",s?"Yes: registers one identity per session and cannot write as itself":"No"));if(s){const f=ht().filter(g=>g.registered_by_id===e.user_id&&g.is_active!==!1);o.push(cn("Sessions registered",f.length?f.map(g=>Zr(g.id,g.name)).join(", "):"None active"))}const a=Uv(e),r=m(e.user_id),l=m(e.name||"Agent"),c=n.is_active!==!1,d=a?`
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
    `}let zv=0;async function Xr(e){var r;if(((r=document.getElementById("agent-credentials"))==null?void 0:r.dataset.agentId)!==e)return;const t=++zv;let n,i;try{[n,i]=await Promise.all([h.getAgentKeys(e),h.getConnections().catch(()=>[])])}catch(l){n=null,console.error("Failed to load agent credentials:",l)}if(t!==zv)return;const s=document.getElementById("agent-credentials");if(!s||s.dataset.agentId!==e)return;if(s.removeAttribute("aria-busy"),n===null){s.innerHTML='<p class="person-bio-empty">Couldn’t load its keys.</p>';return}const o=(i||[]).filter(l=>{var c;return l.acts_as!=="person"&&((c=l.agent)==null?void 0:c.id)===e}),a=n.filter(l=>l.is_active);if(!a.length&&!o.length){s.innerHTML='<p class="person-bio-empty">No active keys or connected apps.</p>';return}s.innerHTML=[...a.map(l=>`
            <div class="list-row-2line">
                <div class="list-row-main">
                    <div class="list-row-title">API key <code>${u(l.key_prefix||"")}…</code>${l.name?` · ${u(l.name)}`:""}</div>
                    <div class="list-row-sub">Created ${u(xe(l.created_at))}${l.owner_name?` by ${u(l.owner_name)}`:""} · ${l.last_used_at?`last used ${u(xe(l.last_used_at))}`:"never used"}</div>
                </div>
                <div class="list-row-right">
                    <button class="btn btn-danger-outline btn-small" data-action="revoke-agent-key" data-key-id="${m(l.id)}" data-agent-id="${m(e)}">Revoke</button>
                </div>
            </div>`),...o.map(l=>{var d;const c=((d=l.client)==null?void 0:d.name)||"An app";return`
            <div class="list-row-2line">
                <div class="list-row-main">
                    <div class="list-row-title">Connected app: ${u(c)}</div>
                    <div class="list-row-sub">Acts as this agent · connected ${u(xe(l.created_at))}${l.last_used_at?` · last used ${u(xe(l.last_used_at))}`:""}</div>
                </div>
                <div class="list-row-right">
                    <button class="btn btn-danger-outline btn-small" data-action="revoke-agent-connection" data-connection-id="${m(l.id)}" data-connection-name="${m(c)}" data-agent-id="${m(e)}">Disconnect</button>
                </div>
            </div>`})].join("")}async function oT(e,t){if(confirm("Revoke this key? Anything signing in with it stops working at once."))try{await h.revokeApiKey(e),Xr(t)}catch(n){I("revoke the key",n)}}const Jr={bio:4e3,pronouns:40,tagline:120,name:255};let Ce=[],Uo=null,Vv=new Map,Cu=!1,el=0,Go=null,ls=null,zo=null,tl=!1,Bu=0,Du={teamId:null,role:null};async function Kv(e,t){const n=await h.getTeamRoster(e,{includeIdle:t}),i=re(),s=Array.isArray(n)?n.find(o=>o.user_id===(i==null?void 0:i.id)):null;return Du={teamId:e,role:(s==null?void 0:s.role)??null},n}function aT(e,t){!t||Uo!==e||(Ce=Ce.map(n=>n.user_id===t.user_id?t:n))}function rT(){return Array(4).fill(0).map(()=>`
        <div class="list-row-2line person-row-skeleton">
            <div class="skeleton skeleton-title"></div>
        </div>
    `).join("")}async function lT(e){try{const t=await h.getTeamIssues(e,{status:["in_progress"],sort_by:"updated",order:"desc",limit:200}),n=new Map;for(const i of t||[])i.assignee_id&&(n.has(i.assignee_id)||n.set(i.assignee_id,[]),n.get(i.assignee_id).push(i));return n}catch(t){return console.error("Failed to load what the team is working on:",t),new Map}}async function nl(){const e=C();if(!e)return;const t=++el,n=Cu,i=document.getElementById("people-list");i&&(i.innerHTML=rT(),i.setAttribute("aria-busy","true"));const s=document.getElementById("people-show-idle");s&&(s.checked=Cu),Ah().then(()=>{t===el&&(Xi()?Mr():Ch(),Uo===e.id&&cs())});try{const[o,a]=await Promise.all([Kv(e.id,n),lT(e.id)]);if(t!==el)return;Ce=o,Uo=e.id,Vv=a,cs()}catch(o){if(t!==el)return;i==null||i.removeAttribute("aria-busy"),i&&(i.innerHTML=Q({icon:W.team,heading:"Couldn't load the roster",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-people"},variant:"error"})),I("load the roster",o)}}function il(e){if(!e.is_agent){const i=e.role||"member";return i.charAt(0).toUpperCase()+i.slice(1)}const n=[e.kind==="session"?"Session":e.kind==="service"?"Registrar":"Agent"];return e.owner_name&&n.push(`of ${e.owner_name}`),e.idle&&n.push("· idle"),n.join(" ")}function cT(e){const t=Vv.get(e.user_id)||[];if(t.length){const[n]=t,i=t.length>1?` and ${t.length-1} more`:"";return`<span class="status-dot status-dot-in_progress" aria-hidden="true"></span>Working on ${u(n.identifier)} ${u(n.title)}${i}`}return e.is_agent?`${e.owner_name?`Agent of ${u(e.owner_name)}`:"Agent"}${e.idle?" · idle":""}`:e.tagline?u(e.tagline):u(il(e))}function dT(e){const t=m(e.user_id),n=e.mention_handle?` <span class="person-row-handle">@${u(e.mention_handle)}</span>`:"",i=[];return e.is_agent?(i.push(`<span class="badge badge-neutral">${u(Fv(e.project_id))}</span>`),Gv(e)?i.push('<span class="badge badge-accent">Registrar</span>'):e.kind==="session"&&i.push('<span class="badge badge-neutral">Session</span>')):e.role&&e.role!=="member"&&i.push(`<span class="badge badge-neutral">${u(il(e))}</span>`),`
        <a class="list-row-2line person-row${e.idle?" person-row-idle":""}"
           href="/people/${t}" data-action="view-person" data-user-id="${t}">
            <span class="person-row-avatar" aria-hidden="true">${$t(e,`avatar person-avatar${e.is_agent?" person-avatar-agent":""}`)}</span>
            <span class="list-row-main">
                <span class="list-row-title">${u(e.name)}${n}</span>
                <span class="list-row-sub">${cT(e)}</span>
            </span>
            <span class="list-row-right">${i.join("")}</span>
        </a>
    `}function Wv(e,t,n,i=""){return`
        <div class="section-header people-section-header">
            <h3>${e} <span class="section-count">${t.length}</span></h3>${i}
        </div>
        <div class="people-rows">${t.map(dT).join("")||`<p class="people-empty">${n}</p>`}</div>
    `}function cs(){const e=document.getElementById("people-list");if(!e)return;e.removeAttribute("aria-busy");const t=Ce.filter(o=>!o.is_agent),n=Ce.filter(o=>o.is_agent),i=re(),s=i?`<button class="btn btn-secondary btn-small" data-action="edit-profile" data-user-id="${m(i.id)}">Edit your profile</button>`:"";e.innerHTML=Wv("Humans",t,"No one yet.",s)+Wv("Agents",n,"No agents yet.")+uT()}function uT(){var s;if(!Xi())return"";const e=new Set(Ce.map(o=>o.user_id)),t=new Set(ht().map(o=>o.id)),n=(s=re())==null?void 0:s.id,i=It().filter(o=>!e.has(o.user_id)&&!t.has(o.user_id));return i.length?`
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
    `:""}function pT(e){return{user_id:e.id,name:e.name,avatar_url:e.avatar_url,pronouns:e.pronouns,tagline:e.tagline,bio:e.bio,mention_handle:null,is_agent:!0,role:null,kind:e.kind,owner_id:e.parent_user_id,owner_name:e.parent_user_name,project_id:e.agent_project_id,idle:!!e.idle,joined_at:e.created_at}}function mT(e){var i,s,o;const t=(i=C())==null?void 0:i.id;if(!t||!e)return!1;let n=null;return e.id===((s=re())==null?void 0:s.id)&&Du.teamId===t?n=Du.role:Uo===t&&(n=((o=Ce.find(a=>a.user_id===e.id))==null?void 0:o.role)??null),n==="admin"||n==="owner"}function Yv(e,t=re()){return!e||!t?!1:e.user_id===t.id?!0:!!e.is_agent&&(e.owner_id===t.id||mT(t))}async function Qv(e,t,{fresh:n=!1}={}){if(!n&&Uo===e){const o=Ce.find(a=>a.user_id===t);if(o)return o}const s=(await Kv(e,!0)).find(o=>o.user_id===t)||null;return aT(e,s),s}let Zv=0,Vo=null;async function sl(e,t=!0){var r;t&&Zt(),Dm();const n=++Zv,i=C();if(!i)return;const s=window.location.pathname,o=()=>{var l;return n!==Zv||((l=C())==null?void 0:l.id)!==i.id||window.location.pathname!==s};let a;try{a=await Qv(i.id,e)}catch(l){if(o())return;I("load this profile",l),t||history.replaceState({view:"people"},"","/people"),O("people",t);return}if(!o()){if(!a){const l=ht().find(c=>c.id===e);l&&(a=pT(l))}if(!a){k("Not on this team’s roster","error"),t||history.replaceState({view:"people"},"","/people"),O("people",t);return}t&&history.pushState({personId:e,view:"people"},"",`/people/${encodeURIComponent(e)}`),Nn("people"),Us("people"),Mu(a),window.scrollTo(0,0),(r=document.querySelector("#person-detail-view .person-profile-name"))==null||r.focus({preventScroll:!0})}}function fT(){let e=document.getElementById("person-detail-view");return e||(e=document.createElement("div"),e.id="person-detail-view",e.className="view",document.querySelector(".main-content").appendChild(e)),e}function Mu(e,{withIssues:t=!0}={}){var l;document.querySelectorAll(".view").forEach(c=>c.classList.add("hidden"));const n=fT();n.classList.remove("hidden"),n.dataset.userId=e.user_id,Vo=e;const i=m(e.user_id),s=Yv(e),o=e.user_id===((l=re())==null?void 0:l.id),a=e.bio?`<div class="person-bio markdown-body">${zn(e.bio)}</div>`:`<p class="person-bio-empty">${o?"You haven’t written a bio yet.":"No bio yet."}</p>`,r=e.joined_at?`<span>Joined ${u(new Date(e.joined_at).toLocaleDateString())}</span>`:"";n.innerHTML=`
        <div class="view-header">
            <a href="/people" class="person-back" data-action="back-to-roster">← Roster</a>
            <div class="view-actions">
                ${s?`<button class="btn btn-primary" data-action="edit-profile" data-user-id="${i}">${o?"Edit your profile":"Edit profile"}</button>`:""}
            </div>
        </div>
        <div class="person-profile">
            ${$t(e,"avatar person-avatar-large")}
            <div class="person-profile-body">
                <h2 class="person-profile-name" tabindex="-1">${u(e.name)}${e.pronouns?`<span class="person-pronouns">${u(e.pronouns)}</span>`:""}</h2>
                ${e.mention_handle?`<div class="person-handle">@${u(e.mention_handle)}</div>`:""}
                ${e.tagline?`<div class="person-tagline">${u(e.tagline)}</div>`:""}
                <div class="person-role">${u(il(e))}${r?" · ":""}${r}</div>
            </div>
        </div>
        ${a}
        <div class="person-sections">
            <section class="person-work">
                <div class="section-header"><h3>Working on</h3></div>
                <div id="person-issues" class="person-issues"><div class="skeleton skeleton-title"></div></div>
            </section>
            ${e.is_agent?sT(e,Ce):""}
            ${!e.is_agent||!Qr(e)?gT(e):""}
        </div>
    `,t&&bT(e.user_id),Uv(e)&&Xr(e.user_id)}function gT(e){var i;if(!Xi())return"";const t=It().find(s=>s.user_id===e.user_id);if(!t)return"";const n=e.user_id!==((i=re())==null?void 0:i.id)&&t.role!=="owner";return`
        <section class="agent-profile-section">
            <div class="section-header"><h3>Membership</h3></div>
            <dl class="agent-access">
                <dt>Role</dt><dd>${u(il(e))}</dd>
                ${t.user_email?`<dt>Email</dt><dd>${u(t.user_email)}</dd>`:""}
            </dl>
            ${n?`<div class="agent-profile-actions"><button class="btn btn-danger-outline" data-action="remove-member" data-user-id="${m(e.user_id)}">Remove from team</button></div>`:""}
        </section>
    `}function ol(){const e=document.getElementById("people-view");return!!e&&!e.classList.contains("hidden")}function hT(e){const{agentId:t,deleted:n,created:i,credentials:s}=e.detail||{};if(s){Xr(t);return}if(n){Ce=Ce.filter(o=>o.user_id!==t),Ko(t)?O("people"):ol()&&cs();return}if(i){ol()&&nl();return}Ko(t)&&Vo?Mu(Vo):ol()&&cs()}function vT(e){const{userId:t}=e.detail||{};Ce=Ce.filter(n=>n.user_id!==t),Ko(t)?O("people"):ol()&&cs()}typeof window<"u"&&(window.addEventListener("chaotic:agent-changed",hT),window.addEventListener("chaotic:member-removed",vT));const Xv=["in_progress","in_review","todo"];let Jv=0;async function bT(e){const t=C();if(!t)return;const n=++Jv;let i;try{i=await h.getTeamIssues(t.id,{assignee_id:e,status:Xv,sort_by:"status",order:"asc",limit:20})}catch(a){i=null,console.error("Failed to load their issues:",a)}if(n!==Jv)return;const s=document.getElementById("person-issues");if(!s)return;if(i===null){s.innerHTML='<p class="person-bio-empty">Couldn’t load their issues.</p>';return}if(!i.length){s.innerHTML='<p class="person-bio-empty">Nothing open assigned.</p>';return}const o=a=>Xv.indexOf(a.status);s.innerHTML=[...i].sort((a,r)=>o(a)-o(r)).map(a=>`
        <a class="person-issue" href="/issue/${encodeURIComponent(a.identifier)}" data-action="person-open-issue" data-identifier="${m(a.identifier)}">
            <span class="person-issue-id">${u(a.identifier)}</span>
            <span class="person-issue-title">${u(a.title)}</span>
            <span class="person-issue-status">${u(String(a.status).replace("_"," "))}</span>
        </a>
    `).join("")}const Ru=["name","avatar_url","pronouns","tagline","bio"];function yT(e){const t=(n,i)=>{const s=String(i??"").replace(/\r\n?/g,`
`);return n==="bio"&&s.startsWith(`
`)?s.slice(1):s};return Object.fromEntries(Ru.map(n=>[n,t(n,e==null?void 0:e[n])]))}let ju=0;async function wT(e){var l;const t=re(),n=C();if(!t||!n)return;const i=++ju,s=window.location.pathname;let o;try{o=await Qv(n.id,e,{fresh:!0})}catch(c){i===ju&&I("load this profile",c);return}if(i!==ju||window.location.pathname!==s||((l=C())==null?void 0:l.id)!==n.id||(!o&&e===t.id&&(o={...t,user_id:t.id}),!o||!Yv(o,t)))return;Go=e,zo=o,ls=yT(o),Bu++;const a=e===t.id,r=c=>m(c||"");document.getElementById("modal-title").textContent=a?"Edit your profile":`Edit ${o.name}`,document.getElementById("modal-content").innerHTML=`
        <form data-action="save-profile">
            <div class="form-group">
                <label for="profile-name">Name</label>
                <input type="text" id="profile-name" value="${r(o.name)}" maxlength="${Jr.name}" required>
            </div>
            <div class="form-group">
                <label for="profile-avatar">Avatar</label>
                <input type="text" id="profile-avatar" value="${r(o.avatar_url)}" placeholder="An emoji, or an https image URL">
            </div>
            <div class="form-group">
                <label for="profile-photo">Photo</label>
                <div class="profile-photo-row">
                    <input type="file" id="profile-photo" accept="image/png,image/jpeg,image/webp,image/gif" data-action="pick-profile-photo"${Wo?" disabled":""}>
                    <button type="button" class="btn btn-secondary btn-small${Fl.test(o.avatar_url||"")?"":" hidden"}" id="profile-photo-remove" data-action="remove-profile-photo"${Wo?" disabled":""}>Remove photo</button>
                </div>
                <p class="form-help">Uploads at once, cropped square and resized to ${nb}px.</p>
            </div>
            <div class="form-group">
                <label for="profile-pronouns">Pronouns</label>
                <input type="text" id="profile-pronouns" value="${r(o.pronouns)}" maxlength="${Jr.pronouns}" placeholder="e.g. they/them">
            </div>
            <div class="form-group">
                <label for="profile-tagline">Tagline</label>
                <input type="text" id="profile-tagline" value="${r(o.tagline)}" maxlength="${Jr.tagline}" placeholder="One line under your name">
            </div>
            <div class="form-group">
                <label for="profile-bio">Bio</label>
                <textarea id="profile-bio" rows="8" maxlength="${Jr.bio}" placeholder="Markdown: who you are, what you work on, how to work with you">${u(o.bio||"")}</textarea>
                <p class="form-help">Leave a field blank to clear it.</p>
            </div>
            <button type="submit" class="btn btn-primary"${tl?" disabled":""}>Save</button>
        </form>
    `,z()}function $T(e,t=null){const n=o=>{var a;return((a=e.querySelector(`#${o}`))==null?void 0:a.value)??""},i={name:n("profile-name"),avatar_url:n("profile-avatar").trim(),pronouns:n("profile-pronouns"),tagline:n("profile-tagline"),bio:n("profile-bio")},s={};for(const o of Ru){const a=t?String(t[o]??""):null;(o==="avatar_url"?i[o]===(a==null?void 0:a.trim()):i[o]===a)||(s[o]=o==="avatar_url"?i[o]||null:i[o])}return s}function eb(e){var i;const t=window.scrollY,n=document.getElementById("person-issues");Mu(e,{withIssues:!1}),n&&((i=document.getElementById("person-issues"))==null||i.replaceWith(n)),window.scrollTo(0,t)}function Ko(e){const t=document.getElementById("person-detail-view");return!!t&&!t.classList.contains("hidden")&&t.dataset.userId===e}function tb(){Go=null,ls=null,zo=null,F()}async function kT(e){e.preventDefault();const t=Go;if(!t||tl)return;const n=e.target.closest("form")||e.target,i=$T(n,ls);if(!Object.keys(i).length){tb();return}const s=re(),o=t===(s==null?void 0:s.id),a=zo,r=Bu,l=n.querySelector('button[type="submit"]');tl=!0,l&&(l.disabled=!0);try{const c=o?await h.updateMe(i):await h.updateAgent(t,i),d=Object.fromEntries(Ru.map(p=>[p,(c==null?void 0:c[p])??null]));Ce=Ce.map(p=>p.user_id===t?{...p,...d}:p),o&&(Dt({...s,...d}),qr()),r===Bu&&tb(),k("Profile saved","success"),Ko(t)?eb({...a,...d}):cs()}catch(c){I("save the profile",c)}finally{tl=!1,l&&(l.disabled=!1);const c=document.querySelector('#modal-content form[data-action="save-profile"] button[type="submit"]');c&&(c.disabled=!1)}}const nb=256;async function _T(e,t=nb){var l;const n=await createImageBitmap(e),i=Math.min(n.width,n.height),s=document.createElement("canvas");s.width=t,s.height=t,s.getContext("2d").drawImage(n,(n.width-i)/2,(n.height-i)/2,i,i,0,0,t,t),(l=n.close)==null||l.call(n);const o=c=>new Promise(d=>s.toBlob(d,c,.9)),a=await o("image/webp");let r=a&&a.type==="image/webp"?a:null;if(!r){const c=s.getContext("2d");c.globalCompositeOperation="destination-over",c.fillStyle="#fff",c.fillRect(0,0,t,t),r=await o("image/jpeg")}if(!r)throw new Error("This browser could not convert the picture. Try a PNG or JPEG file.");return r}let Wo=!1;function ib(e){for(const t of["profile-photo","profile-photo-remove"]){const n=document.getElementById(t);n&&(n.disabled=e)}}function ET(e,t){var s;if(!e||!t||t.id&&t.id!==e)return;const n=t.avatar_url??null;Ce=Ce.map(o=>o.user_id===e?{...o,avatar_url:n}:o);const i=re();if(i&&i.id===e&&(Dt({...i,avatar_url:n}),qr()),Go===e&&ls){const o=document.getElementById("profile-avatar");o&&(o.value=n||""),ls={...ls,avatar_url:n||""},zo={...zo,avatar_url:n},(s=document.getElementById("profile-photo-remove"))==null||s.classList.toggle("hidden",!Fl.test(n||""))}Vo&&Ko(e)&&eb({...Vo,avatar_url:n})}function sb(){const e=re(),t=Go||(e==null?void 0:e.id);return t?{userId:t,self:t===(e==null?void 0:e.id)}:null}async function ob(e,t,n,i){if(!(Wo||!e)){Wo=!0,ib(!0);try{ET(e.userId,await t()),k(n,"success")}catch(s){I(i,s)}finally{Wo=!1,ib(!1)}}}async function xT(e,t=_T){var s;const n=(s=e.files)==null?void 0:s[0];if(!n)return;const i=sb();try{await ob(i,async()=>{const o=await t(n);return i.self?h.uploadAvatar(o):h.uploadAgentAvatar(i.userId,o)},"Photo uploaded","upload the photo")}finally{e.value=""}}function IT(){const e=sb();return ob(e,()=>e.self?h.deleteAvatar():h.deleteAgentAvatar(e.userId),"Photo removed","remove the photo")}function Pu(e){return e.metaKey||e.ctrlKey||e.shiftKey||e.button===1}se({"view-person":(e,t)=>{e.type!=="click"||Pu(e)||(e.preventDefault(),sl(t.userId))},"edit-profile":(e,t)=>{e.type==="click"&&(e.preventDefault(),wT(t.userId))},"view-my-profile":e=>{var n;if(e.type!=="click")return;e.preventDefault(),(n=document.getElementById("user-dropdown"))==null||n.classList.add("hidden");const t=re();t&&sl(t.id)},"pick-profile-photo":(e,t,n)=>{e.type==="change"&&xT(n)},"remove-profile-photo":e=>{e.type==="click"&&IT()},"save-profile":e=>{kT(e)},"retry-load-people":e=>{e.type==="click"&&nl()},"person-open-issue":(e,t)=>{e.type!=="click"||Pu(e)||(e.preventDefault(),mc(t.identifier))},"revoke-agent-key":(e,t)=>{e.type==="click"&&oT(t.keyId,t.agentId)},"revoke-agent-connection":async(e,t)=>{e.type==="click"&&(await cv(t.connectionId,t.connectionName),Xr(t.agentId))},"back-to-roster":e=>{e.type!=="click"||Pu(e)||(e.preventDefault(),O("people"))},"toggle-people-idle":(e,t,n)=>{e.type==="change"&&(Cu=!!n.checked,nl())}});const ST=[{key:"backlog",label:"Backlog"},{key:"todo",label:"Todo"},{key:"in_progress",label:"In Progress"},{key:"in_review",label:"In Review"},{key:"done",label:"Done"}];let Lt=[],al=null,rl=null,qu=0;mt(e=>{e==="currentProject"&&B()==="board"&&Yo()});async function Yo({fromMemory:e=!1}={}){ha(-1);const t=++qu,n=Z();if(!n){const a=document.getElementById("kanban-board");a&&(a.innerHTML=oe().length===0?Q({icon:W.projects,heading:"No projects yet",description:"Create a project first to add a board",cta:{label:"Create project",action:"showCreateProjectModal"}}):Q({icon:W.board,heading:"Select a project",description:"Board shows one project at a time. Pick one in the sidebar switcher, or press P."}));return}const i=document.getElementById("kanban-board"),s=_c(),o=e?Pa("board",s):void 0;o?(Lt=o,al=s,B()==="board"&&Mt(Lt),ds()):i&&(i.innerHTML=Array(4).fill(0).map(()=>`
            <div class="kanban-column" style="opacity: 0.5;">
                <div class="kanban-column-header">
                    <div class="skeleton skeleton-title" style="width: 80px;"></div>
                </div>
                <div class="skeleton" style="height: 60px; border-radius: 6px; margin-bottom: 8px;"></div>
                <div class="skeleton" style="height: 60px; border-radius: 6px;"></div>
            </div>
        `).join(""));try{const a=await h.getIssues({project_id:n});if(t!==qu)return;const r=o&&qa(Lt,a);Lt=a,al=s,Ei("board",s,a),B()==="board"&&Mt(Lt),r||ds()}catch(a){if(t!==qu)return;i&&(i.innerHTML=Q({icon:W.issues,heading:"Failed to load board",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-board"},variant:"error"})),I("load board",a)}}const Nu=mw(()=>Yo(),200);function ds(){var n;const e=document.getElementById("kanban-board");if(!e)return;const t=(n=e.querySelector(".kanban-card.keyboard-selected"))==null?void 0:n.dataset.id;al&&Ei("board",al,Lt),e.innerHTML=ST.map(i=>{const s=Lt.filter(o=>o.status===i.key);return`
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
                    `:s.map(TT).join("")}
                </div>
            </div>
        `}).join(""),LT(t)}function TT(e){const t=e.assignee_id?Pt(e.assignee_id):null,n=t?_t(t):null,i=e.estimate!=null?wi(e.estimate,e.project_id):"",s=xa(e.estimate,e.project_id),o=(e.labels||[]).slice(0,2);return`
        <div class="kanban-card" draggable="true" data-action="board-card" data-id="${m(e.id)}" data-identifier="${m(e.identifier)}">
            <div class="kanban-card-top">
                <span class="kanban-card-identifier">${u(e.identifier)}</span>
                ${n?`<span class="kanban-card-assignee" title="${m(n)}">${$t(t,"avatar-small")}</span>`:""}
            </div>
            <div class="kanban-card-title">${u(e.title)}</div>
            <div class="kanban-card-meta">
                <span class="kanban-card-priority" title="Priority: ${m(Me(e.priority))}">${bt(e.priority)}</span>
                ${i?`<span class="estimate-badge${s?" out-of-scale":""}"${s?' title="Estimate outside current scale"':""}>${u(i)}</span>`:""}
                ${o.map(a=>`<span class="issue-label" title="${m(a.name)}" style="background: ${ae(a.color)}20; color: ${ae(a.color)}">${u(a.name)}</span>`).join("")}
            </div>
        </div>
    `}function LT(e){const t=sm();if(t<0)return;const n=document.querySelectorAll("#kanban-board .kanban-card");if(n.length===0){ha(-1);return}let i=e?Array.prototype.findIndex.call(n,s=>s.dataset.id===e):-1;i<0&&(i=Math.min(t,n.length-1)),ha(i),n[i].classList.add("keyboard-selected")}function AT(e,t){e.dataTransfer.setData("text/plain",t.dataset.id),rl=t.dataset.id,t.classList.add("dragging")}function CT(e,t){t.classList.remove("dragging"),rl=null}function ab(e){const t=Lt.find(n=>n.id===rl);return!!t&&t.status===e}function BT(e,t){e.preventDefault(),!ab(t.dataset.status)&&t.classList.add("drag-over")}function DT(e,t){t.classList.remove("drag-over")}function MT(e,t){e.preventDefault();const n=Lt.find(i=>i.id===t.dataset.id);n&&ab(n.status)||t.classList.add("drag-over")}function RT(e,t){t.classList.remove("drag-over")}async function jT(e,t){e.preventDefault(),t.classList.remove("drag-over");const n=e.dataTransfer.getData("text/plain"),i=t.dataset.status,s=Lt.find(a=>a.id===n);if(!s)return;const o=s.status;if(o!==i){s.status=i,ds();try{const a=await h.updateIssue(n,{status:i});k("Status updated","success"),ro(a)}catch(a){s.status=o,ds(),I("update status",a)}}}async function PT(e,t){e.preventDefault(),t.classList.remove("drag-over");const n=rl||e.dataTransfer.getData("text/plain"),i=t.dataset.id;if(!n||!i||n===i)return;const s=t.closest(".kanban-column"),o=s==null?void 0:s.dataset.status;if(!o)return;const a=Lt.find(l=>l.id===n);if(!a)return;const r=a.status;if(r!==o){a.status=o,ds();try{const l=await h.updateIssue(n,{status:o});k("Status updated","success"),ro(l)}catch(l){a.status=r,ds(),I("update status",l)}}}se({"board-card":(e,t,n)=>{e.type==="click"?e.metaKey||e.ctrlKey||e.shiftKey||e.button===1?window.open(`/issue/${encodeURIComponent(t.identifier)}`,"_blank"):(e.preventDefault(),de(t.id)):e.type==="dragstart"?AT(e,n):e.type==="dragend"?CT(e,n):e.type==="dragover"?MT(e,n):e.type==="dragleave"?RT(e,n):e.type==="drop"&&PT(e,n)},"board-column":(e,t,n)=>{e.type==="dragover"?BT(e,n):e.type==="dragleave"?DT(e,n):e.type==="drop"&&jT(e,n)},"retry-load-board":()=>Yo()});const Dn=new Map,rb=6e4,Ou=100;let je=null,ll=null,cl=null,Qo=null,lb=!1;const cb={backlog:"var(--status-backlog)",todo:"var(--status-todo)",in_progress:"var(--status-in-progress)",in_review:"var(--status-in-review)",done:"var(--status-done)",canceled:"var(--status-canceled)"},db={urgent:"var(--priority-urgent)",high:"var(--priority-high)",medium:"var(--priority-medium)",low:"var(--priority-low)",no_priority:"var(--priority-none)"},ub={api:null};let Hu={...ub};function qT(e={}){Hu={...ub,...e},je||(je=document.createElement("div"),je.className="issue-tooltip",je.style.display="none",document.body.appendChild(je),je.addEventListener("mouseenter",()=>{clearTimeout(ll)}),je.addEventListener("mouseleave",()=>{Fu()})),lb||(document.addEventListener("mouseover",NT),document.addEventListener("mouseout",OT),lb=!0)}function NT(e){const t=e.target.closest(".issue-link, .activity-issue-link");if(!t)return;const n=HT(t);if(n){if(n===Qo&&je.style.display!=="none"){clearTimeout(ll);return}clearTimeout(cl),cl=setTimeout(()=>{FT(t,n)},200)}}function OT(e){e.target.closest(".issue-link, .activity-issue-link")&&(clearTimeout(cl),ll=setTimeout(()=>{Fu()},150))}function HT(e){const n=(e.getAttribute("href")||"").match(/\/issue\/([A-Z]{2,10}-\d+)/);if(n)return n[1];const s=e.textContent.trim().match(/^([A-Z]{2,10}-\d+)$/);return s?s[1]:null}async function FT(e,t){Qo=t;const n=e.getBoundingClientRect();je.style.left=`${n.left+window.scrollX}px`,je.style.top=`${n.bottom+window.scrollY+8}px`,je.innerHTML='<div class="issue-tooltip-loading">Loading...</div>',je.style.display="block";try{const i=await GT(t);if(Qo!==t)return;zT(i)}catch{if(Qo!==t)return;je.innerHTML='<div class="issue-tooltip-error">Could not load issue</div>'}}function Fu(){clearTimeout(cl),clearTimeout(ll),je&&(je.style.display="none"),Qo=null}function UT(){const e=Date.now();for(const[t,n]of Dn.entries())e-n.timestamp>=rb&&Dn.delete(t)}async function GT(e){Dn.size>Ou/2&&UT();const t=Dn.get(e);if(t&&Date.now()-t.timestamp<rb)return t.issue;if(!Hu.api)throw new Error("API not initialized");const n=await Hu.api.getIssueByIdentifier(e);if(Dn.size>=Ou){const i=Array.from(Dn.entries());i.sort((o,a)=>o[1].timestamp-a[1].timestamp);const s=i.slice(0,Ou/2);for(const[o]of s)Dn.delete(o)}return Dn.set(e,{issue:n,timestamp:Date.now()}),n}function zT(e){const t=cb[e.status]||cb.backlog,n=db[e.priority]||db.no_priority,i=(e.issue_type||"task").replace(/_/g," "),s=e.estimate!=null?`${e.estimate}pt`:"";je.innerHTML=`
        <div class="issue-tooltip-header">
            <span class="issue-tooltip-id">${u(e.identifier)}</span>
            <span class="issue-tooltip-type">${u(i)}</span>
            ${s?`<span class="issue-tooltip-estimate">${s}</span>`:""}
        </div>
        <div class="issue-tooltip-title">${u(e.title)}</div>
        <div class="issue-tooltip-meta">
            <span class="issue-tooltip-status" style="color: ${t}">${VT(e.status)}</span>
            <span class="issue-tooltip-priority" style="color: ${n}">${KT(e.priority)}</span>
        </div>
    `}function VT(e){return(e||"backlog").replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase())}function KT(e){return(e||"no_priority").replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase())}function pb(){return!!document.querySelector(".description-inline-editor")}function Uu(e){const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")}function Gu(){var e;return Uu("issue-detail-view")?((e=he())==null?void 0:e.id)??null:null}function ci(e){return!!e&&Gu()===e}function WT(){Ke("issue:created",eL),Ke("issue:updated",tL),Ke("issue:deleted",nL),Ke("comment",sL),Ke("relation",aL),Ke("attestation",rL),Ke("activity",cL),Ke("project",uL),Ke("sprint",pL),Ke("document",oL),Ke("inbox",lL),Ke("connection:reconnected",mL),Ke("connection:unauthorized",QT),Ke("connection:forbidden",ZT),Ke("connection:superseded",YT)}function YT(){k("Live updates stopped: you signed in again in another tab. Reload this tab to continue.","warning")}function QT(){h.logout(),Dt(null),vi(null),Mo(),k("Your session has ended. Please sign in again.","warning")}function ZT(){k("Live updates stopped: you no longer have access to this team.","error")}function mb(e,t){var n;return e&&e===((n=re())==null?void 0:n.id)?"You":t||"Someone"}function XT(e){var s;const t=mb(e.creator_id,e.creator_name),n=e.title?`${t} created ${e.identifier}: ${e.title}`:`${t} created ${e.identifier}`,i=[];return e.issue_type&&i.push(tt(e.issue_type)),e.priority&&e.priority!=="no_priority"&&i.push(`${Me(e.priority)} priority`),e.estimate!=null&&i.push(`${e.estimate} pt${e.estimate===1?"":"s"}`),e.assignee_id&&i.push(e.assignee_id===((s=re())==null?void 0:s.id)?"assigned to you":`assigned to ${e.assignee_name||"someone"}`),e.parent_identifier&&i.push(`under ${e.parent_identifier}`),i.length?[n,i.join(" · ")]:[n]}function JT(e,t){const n=t?`${e.identifier}: ${t}`:e.identifier;return e.deleted_by_id||e.deleted_by_name?[`${mb(e.deleted_by_id,e.deleted_by_name)} deleted ${n}`]:[`Issue ${n} was deleted`]}function fb(e,t,n){const i=k(t.join(`
`),n);if(i&&(t.length>1&&i.classList.add("toast-multiline"),e!=null&&e.id)){const s=i.querySelector(".toast-message");if(s){i.classList.add("toast-clickable"),s.title=`Open ${e.identifier}`,s.setAttribute("role","button"),s.tabIndex=0;const o=()=>{var a;(a=i.querySelector(".toast-close"))==null||a.click(),Promise.resolve(de(e.id)).catch(r=>console.error("Failed to open issue:",r))};s.addEventListener("click",o),s.addEventListener("keydown",a=>{(a.key==="Enter"||a.key===" ")&&(a.preventDefault(),o())})}}}function eL(e){var s;Zs(B(),"board","sprints","epics");const t=ne(),n=t.findIndex(o=>o.id===e.id),i=t.findIndex(o=>o._isOptimistic&&o.title===e.title);if(!(n>=0))if(i>=0){const o=[...t];o[i]=e,nt(o),B()==="issues"&&vt()}else nt([e,...t]),B()==="issues"&&vt(),fb(e,XT(e),"info");if(e.assignee_id===((s=re())==null?void 0:s.id)){const o=We(),a=o.findIndex(l=>l.id===e.id),r=o.findIndex(l=>l._isOptimistic&&l.title===e.title);if(a===-1&&r===-1)Yn([e,...o]),B()==="my-issues"&&Qn();else if(r>=0){const l=[...o];l[r]=e,Yn(l),B()==="my-issues"&&Qn()}}B()==="board"?Nu():B()==="sprints"?Zo():B()==="epics"&&An(),ci(e.parent_id)&&di(e.parent_id),Mn(e.id,e.parent_id)}function tL(e){Zs(B(),"board","sprints","epics"),Ca(e);const t=ne();t.some(s=>s.id===e.id)&&nt(t.map(s=>s.id===e.id?e:s));const n=We();n.some(s=>s.id===e.id)&&Yn(n.map(s=>s.id===e.id?e:s));const i=Rs();i.some(s=>s.id===e.id)&&Mt(i.map(s=>s.id===e.id?e:s)),B()==="issues"?vt():B()==="my-issues"?Qn():B()==="board"?Nu():B()==="sprints"?Zo():B()==="epics"&&An(),ci(e.id)&&(pb()?Cd(e):di(e.id)),Mn(e.id,e.parent_id)}function nL(e){var o,a,r;const t=e.title??((o=ne().find(l=>l.id===e.id))==null?void 0:o.title)??((a=We().find(l=>l.id===e.id))==null?void 0:a.title);Zs(B(),"board","sprints","epics"),H$(e.id),nt(ne().filter(l=>l.id!==e.id)),Yn(We().filter(l=>l.id!==e.id));const n=Rs();n.some(l=>l.id===e.id)&&Mt(n.filter(l=>l.id!==e.id)),B()==="issues"?vt():B()==="my-issues"?(Qn(),Ai({showLoading:!1})):B()==="board"?Nu():B()==="sprints"?Zo():B()==="epics"&&An();const i=((r=ri())==null?void 0:r.epicId)===e.id,s=ci(e.id)||i;fb(null,JT(e,t),s?"warning":"info"),i?O("epics"):s?O("my-issues"):Mn(e.id,e.parent_id)}const zu=250,gb=1e3,us=new Map;function di(e){pb()?Cd():Vu(e,zu)}function Vu(e,t){let n=us.get(e);if(n||(n={timer:null,inFlight:!1,again:!1},us.set(e,n)),n.inFlight){n.again=!0;return}n.timer||(n.timer=setTimeout(()=>iL(e),t))}async function iL(e){const t=us.get(e);if(!t)return;if(t.timer=null,!ci(e)){us.delete(e);return}t.inFlight=!0;let n;try{n=await de(e,!1,{refresh:!0})}finally{t.inFlight=!1}us.get(e)===t&&(t.again?(t.again=!1,Vu(e,zu)):n==="retry"?Vu(e,gb):us.delete(e))}function sL(e){B()==="my-issues"&&Ai({showLoading:!1}),ci(e.issue_id)&&di(e.issue_id),e.document_id&&Dc(e.document_id),Mn(e.issue_id)}function oL(e,{type:t}={}){var n;Zs(B(),"documents"),bf(),t==="deleted"?yf(e.id,e.title):Dc(e.id),e.id&&((n=ri())!=null&&n.documentIds.has(e.id))&&ps(ri().epicId)}function aL(e){const t=Gu();t&&(e.source_issue_id===t||e.target_issue_id===t)&&di(t),Mn(e.source_issue_id,e.target_issue_id)}function rL(e){ci(e.issue_id)&&di(e.issue_id),Mn(e.issue_id)}function lL(e,t){var n;e.recipient_user_id===((n=re())==null?void 0:n.id)&&(Mn(e.issue_id),Wi(),HI(t==null?void 0:t.type,e),B()==="inbox"&&!GI(t==null?void 0:t.type,e)&&ni({background:!0}))}function cL(e){B()==="my-issues"&&Ai({showLoading:!1}),ci(e.issue_id)&&di(e.issue_id),Mn(e.issue_id)}const Be={epicId:null,timer:null,inFlight:!1,again:!1};function Mn(...e){const t=ri();t&&e.some(n=>n&&t.ids.has(n))&&ps(t.epicId)}function ps(e,t=zu){if(Be.epicId!==e&&(Be.timer&&clearTimeout(Be.timer),Object.assign(Be,{epicId:e,timer:null,again:!1})),Be.inFlight){Be.again=!0;return}Be.timer||(Be.timer=setTimeout(()=>dL(e),t))}async function dL(e){Be.timer=null,Be.inFlight=!0;let t;try{t=await M1(e)}finally{Be.inFlight=!1}if(Be.epicId!==e){Be.again&&(Be.again=!1,ps(Be.epicId));return}Be.again?(Be.again=!1,ps(e)):t==="retry"&&ps(e,gb)}function uL(e,{type:t}){gt().then(()=>{B()==="projects"&&Fn()}).catch(n=>console.error("Failed to reload projects:",n)),t==="created"?k(`New project: ${e.name}`,"info"):t==="deleted"&&k(`Project ${e.name} deleted`,"info")}function Zo(){const e=o_();e&&Uu("sprint-detail-view")?Ti(e.id,!1).catch(t=>console.error("Failed to refresh sprint detail:",t)):Uu("sprints-view")&&hn().catch(t=>console.error("Failed to reload sprints:",t))}function pL(e,{type:t}={}){if(Zs(B(),"sprints"),Tf(),B()==="sprints"?Zo():B()==="my-issues"&&so(),t==="created")k(`New sprint: ${e.name}`,"info");else if(t==="closed"){const n=/^sprint\b/i.test(e.name||"")?e.name:`Sprint ${e.name}`,i=e.budget!=null&&e.points_spent!=null?` at ${e.points_spent}/${e.budget} points`:"";k(e.limbo?`${n} is closing${i}: rituals pending`:`${n} closed${i}`,"info")}}function mL(){const e=B();Ec(),Wi(),e==="issues"?Ht().catch(s=>console.error("Failed to resync issues:",s)):e==="my-issues"?(Li().catch(s=>console.error("Failed to resync my issues:",s)),so().catch(s=>console.error("Failed to resync sprint status:",s)),Ai({showLoading:!1})):e==="board"?Yo():e==="sprints"?Zo():e==="epics"?An().catch(s=>console.error("Failed to resync epics:",s)):e==="projects"?gt().then(()=>{B()==="projects"&&Fn()}).catch(s=>console.error("Failed to resync projects:",s)):e==="documents"?bf():e==="inbox"&&ni({background:!0});const t=Gu();t&&di(t);const n=ri();n&&ps(n.epicId);const i=Bk();i&&Dc(i)}const fL='a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';function hb(e){return Array.from(e.querySelectorAll(fL)).filter(t=>!t.closest(".hidden, [hidden]"))}function vb(){const e=document.body.classList.contains("sidebar-open"),t=document.getElementById("hamburger-btn");t&&t.setAttribute("aria-expanded",String(e));const n=document.querySelector(".sidebar");n&&(e?(n.setAttribute("role","dialog"),n.setAttribute("aria-modal","true")):(n.removeAttribute("role"),n.removeAttribute("aria-modal")));const i=document.querySelector(".main-content");i&&(e?i.setAttribute("inert",""):i.removeAttribute("inert"))}function gL(){const e=document.body.classList.contains("sidebar-open");if(document.body.classList.toggle("sidebar-open"),vb(),e){const t=document.getElementById("hamburger-btn");t&&t.focus()}else{const t=document.querySelector(".sidebar");if(t){const[n]=hb(t);n&&n.focus()}}}function Xo(){const e=document.body.classList.contains("sidebar-open");if(document.body.classList.remove("sidebar-open"),vb(),e){const t=document.getElementById("hamburger-btn");t&&t.focus()}}document.addEventListener("keydown",e=>{if(!document.body.classList.contains("sidebar-open")||e.key!=="Tab")return;const t=document.getElementById("modal-overlay");if(t&&!t.classList.contains("hidden"))return;const n=document.querySelector(".sidebar");if(!n)return;const i=hb(n);if(i.length===0)return;const s=i[0],o=i[i.length-1];if(!n.contains(document.activeElement)){e.preventDefault(),s.focus();return}e.shiftKey&&document.activeElement===s?(e.preventDefault(),o.focus()):!e.shiftKey&&document.activeElement===o&&(e.preventDefault(),s.focus())}),window.addEventListener("resize",()=>{window.innerWidth>768&&document.body.classList.contains("sidebar-open")&&Xo()});async function hL(e){if(e.key!=="Enter")return;const t=e.target,n=t.value.trim();if(!n)return;const i=Z();if(!i){k("Please select a project first","error");return}t.disabled=!0;const s=t.placeholder;t.placeholder="Creating...";const o="temp-"+Date.now(),a=oe().find(c=>c.id===i),r={id:o,title:n,identifier:`${(a==null?void 0:a.key)||"NEW"}-?`,status:"backlog",priority:"no_priority",issue_type:"task",estimate:null,_isOptimistic:!0};nt([r,...ne()]),vt();const l=document.querySelector(`[data-id="${o}"]`);l&&l.classList.add("new");try{const c=await h.createIssue(i,{title:n,status:"backlog",priority:"no_priority"});t.value="";const d=ne();d.some(p=>p.id===c.id)?nt(d.filter(p=>p.id!==o)):d.some(p=>p.id===o)&&nt(d.map(p=>p.id===o?c:p)),vt(),gt(),k("Issue created!","success")}catch(c){nt(ne().filter(d=>d.id!==o)),vt(),I("create issue",c)}finally{t.disabled=!1,t.placeholder=s,t.focus()}}h$({beforeScrollRestore:ld,beforeNavigate:()=>{_I(),n$(),bi(null),am(null),Xo(),Fu(),Hs()},detailRoute:e=>{if(e[0]==="epic"&&e[1])return Cv(e[1]),!0;if(e[0]==="issue"&&e[1])return kr(e[1]),!0;if(e[0]==="issues"&&e[1]){const t=e[1],n=window.location.search;return Promise.resolve(kr(t)).then(i=>{i&&history.replaceState({view:"issue",identifier:t},"",`/issue/${t}${n}`)}),!0}if(e[0]==="document"&&e[1])return SL(e[1]),!0;if(e[0]==="sprint"&&e[1])return l_(e[1]),!0;if(e[0]==="people"&&e[1])return sl(decodeURIComponent(e[1]),!1),!0;if(e[0]==="projects"&&e[1]&&e[2]==="settings"){const t=new URLSearchParams(window.location.search).get("tab")||void 0;return Ia(decodeURIComponent(e[1]),{tab:t,replace:!0}),!0}return!1},detailPopstate:e=>e.epicId?(Oo(e.epicId,!1),!0):e.issueId?(de(e.issueId,!1),!0):e.identifier?(kr(e.identifier),!0):e.documentId?(_e(e.documentId,!1),!0):e.sprintId?(Ti(e.sprintId,!1),!0):e.personId?(sl(e.personId,!1),!0):e.settingsProjectId?(Ia(e.settingsProjectId,{tab:e.tab,replace:!0}),!0):!1,restoreProject:({fromHistory:e=!1}={})=>{const t=Sm();t!==Z()&&t&&oe().some(n=>n.id===t)&&(e?Kw(t):kt(t))},issueNavigate:e=>kr(e),epicNavigate:e=>Cv(e)}),g$({"my-issues":()=>{so(),Li(),Ai()},inbox:()=>{XI(),ni({focusFirst:!0})},issues:()=>{var r;TE(),DE(),jE();const e=new URLSearchParams(window.location.search),t=e.getAll("label"),n=e.getAll("exclude_label"),i=e.get("sprint"),s=t.length>0||n.length>0||!!i||!!((r=document.getElementById("sprint-filter"))!=null&&r.value)||Xn().length>0||Jn().length>0;s||Ht();const o=Qf().then(()=>{if(t.length>0){const l=document.getElementById("label-filter-dropdown");l&&(l.querySelectorAll('input[type="checkbox"]').forEach(d=>{d.checked=t.includes(d.value)}),er())}if(n.length>0){const l=document.getElementById("exclude-label-filter-dropdown");l&&(l.querySelectorAll('input[type="checkbox"]').forEach(d=>{d.checked=n.includes(d.value)}),tr())}}),a=dg().then(()=>{if(i){const l=document.getElementById("sprint-filter");l&&(l.value=i)}});s?Promise.allSettled([o,a]).then(()=>Ht()):(o.catch(l=>console.error("Failed to populate label filter:",l)),a.catch(l=>console.error("Failed to update sprint filter:",l)))},query:()=>{E1()},epics:()=>{An({fromMemory:!0})},board:()=>{Yo({fromMemory:!0})},projects:()=>{Fn(),gt().then(Fn)},sprints:()=>{hn({fromMemory:!0})},rituals:()=>{Xm()},documents:()=>{Wn(null,null,{fromMemory:!0})},people:nl,settings:()=>{uu(),lv(),dv(),Ks()}});function vL(){const e=document.getElementById("modal-overlay");e&&e.addEventListener("click",n=>{n.target.closest(".modal")||F()});const t=document.querySelector(".modal-close");t&&t.addEventListener("click",()=>F())}function bL(){const e=document.getElementById("project-settings-view");if(!e)return;e.querySelectorAll(".settings-tab[data-tab]").forEach(s=>{s.addEventListener("click",()=>xm(s.dataset.tab))});const t=e.querySelector("#project-settings-tab-general .btn-primary");t&&t.addEventListener("click",()=>i$());const n=e.querySelector("#project-settings-tab-rules .btn-primary");n&&n.addEventListener("click",()=>s$()),Object.entries({"project-settings-tab-sprint-rituals":"every_sprint","project-settings-tab-close-rituals":"ticket_close","project-settings-tab-claim-rituals":"ticket_claim"}).forEach(([s,o])=>{const a=e.querySelector(`#${s} .btn-primary`);a&&a.addEventListener("click",()=>a$(o))})}function yL(){const e=document.getElementById("doc-view-list");e&&e.addEventListener("click",()=>gf("list"));const t=document.getElementById("doc-view-grid");t&&t.addEventListener("click",()=>gf("grid"));const n=document.getElementById("doc-select-btn");n&&n.addEventListener("click",()=>hf());const i=document.getElementById("doc-search");i&&i.addEventListener("input",()=>Sk());const s=document.getElementById("doc-sort");s&&s.addEventListener("change",()=>en())}function wL(){const e=document.getElementById("my-issues-status-filter");e&&e.addEventListener("change",()=>Df())}function $L(){const e=document.getElementById("issue-search");e&&e.addEventListener("input",()=>RE());const t=document.getElementById("filter-menu-btn");t&&t.addEventListener("click",()=>hE());const n=document.getElementById("display-menu-btn");n&&n.addEventListener("click",()=>vE()),document.querySelectorAll(".multi-select-btn").forEach(g=>{const b=g.parentElement;b!=null&&b.querySelector("#status-filter-dropdown")?g.addEventListener("click",()=>sr("status-filter-dropdown")):b!=null&&b.querySelector("#priority-filter-dropdown")?g.addEventListener("click",()=>sr("priority-filter-dropdown")):b!=null&&b.querySelector("#label-filter-dropdown")?g.addEventListener("click",()=>sr("label-filter-dropdown")):b!=null&&b.querySelector("#exclude-label-filter-dropdown")&&g.addEventListener("click",()=>sr("exclude-label-filter-dropdown"))});const i=document.getElementById("status-filter-dropdown");if(i){i.querySelectorAll('input[type="checkbox"]').forEach(b=>{b.addEventListener("change",()=>or())});const g=i.querySelector(".btn-small");g&&g.addEventListener("click",()=>ar())}const s=document.getElementById("priority-filter-dropdown");if(s){s.querySelectorAll('input[type="checkbox"]').forEach(b=>{b.addEventListener("change",()=>sd())});const g=s.querySelector(".btn-small");g&&g.addEventListener("click",()=>od())}const o=document.getElementById("label-filter-dropdown");if(o){const g=o.querySelector(".btn-small");g&&g.addEventListener("click",()=>rr())}const a=document.getElementById("exclude-label-filter-dropdown");if(a){const g=a.querySelector(".btn-small");g&&g.addEventListener("click",()=>lr())}const r=document.getElementById("issue-type-filter");r&&r.addEventListener("change",()=>lt());const l=document.getElementById("assignee-filter");l&&l.addEventListener("change",()=>lt());const c=document.getElementById("sprint-filter");c&&c.addEventListener("change",()=>lt());const d=document.getElementById("sort-by-select");d&&d.addEventListener("change",()=>Ht());const p=document.getElementById("group-by-select");p&&p.addEventListener("change",()=>hg());const f=document.querySelector(".quick-create-input");f&&f.addEventListener("keydown",g=>hL(g))}function bb(e){uc(e);for(const t of["mouseenter","focus","pointerdown","contextmenu"])e.addEventListener(t,()=>uc(e),{passive:!0})}function kL(){mt(a=>{a==="currentProject"&&y$()});const e=document.querySelector(".team-selector");e&&e.addEventListener("click",()=>Lh());const t=document.querySelector(".sidebar-create-btn");t&&t.addEventListener("click",()=>ao()),document.querySelectorAll(".sidebar-nav .nav-item[data-view]").forEach(a=>{bb(a),a.addEventListener("click",r=>{r.metaKey||r.ctrlKey||r.shiftKey||r.altKey||r.button!==0||(r.preventDefault(),O(a.dataset.view),r.detail>0&&Ov())})}),document.querySelectorAll(".issues-layout-toggle a[data-view]").forEach(a=>{bb(a),a.addEventListener("click",r=>{var c;if(r.metaKey||r.ctrlKey||r.shiftKey||r.altKey||r.button!==0)return;r.preventDefault();const l=a.dataset.view;B()!==l&&O(l),(c=document.querySelector(`#${l}-view .issues-layout-toggle a[data-view="${l}"]`))==null||c.focus()})});const n=document.querySelector(".user-menu");n&&n.addEventListener("click",()=>SS());const i=document.querySelector(".sidebar-backdrop");i&&i.addEventListener("click",()=>Xo());const s=document.getElementById("hamburger-btn");s&&s.addEventListener("click",()=>gL());const o=document.querySelector(".mobile-fab");o&&o.addEventListener("click",()=>ao())}function _L(e){Xo(),Cn()&&O(B()),B()==="query"?y1(e):e?kt(e):hm()}function yb(){return ww(document.getElementById(_a),{returnFocus:!0})}se({"navigate-to":(e,t)=>{O(t.view)},"switch-project":(e,t,n)=>{e.type==="change"&&_L(n.value)},showCreateIssueModal:()=>ao(),showCreateEpicModal:()=>B1(),"retry-load-epics":()=>An(),showCreateProjectModal:()=>wm(),showCreateDocumentModal:()=>$f(),showCreateTeamModal:()=>jh(),showEditTeamModal:()=>HS(),showInviteModal:()=>Dh(),showCreateApiKeyModal:()=>H0(),showCreateAgentModal:()=>L$(),resetOnboarding:()=>Uh(),logout:()=>av(),navigateToProjects:()=>O("projects")});async function EL(){if(!h.getToken()){await tv();return}Mm();const e=h.getMyTeams();e.catch(()=>{});const t=h.getMe(),n=await lw(Up(h.getToken()));if(n){t.then(i=>{Dt(i),qr()},async i=>{if((i==null?void 0:i.status)===401||(i==null?void 0:i.status)===403){h.logout(),await Hl(),window.location.reload();return}console.error("Failed to confirm the session on boot:",i),k("Showing saved data — check your connection and reload","error")}),Dt(n.user),await ai({teamsRequest:e,snapshot:n});return}try{const i=await t;Dt(i),await ai({teamsRequest:e})}catch(i){if((i==null?void 0:i.status)===401||(i==null?void 0:i.status)===403){h.logout(),await tv();return}console.error("Failed to load current user on boot:",i),Mo(),k("Failed to load your session — check your connection and retry","error")}}document.addEventListener("DOMContentLoaded",async()=>{var e;Ow(),yx(),N0(),kL(),vL(),wL(),$L(),bL(),yL(),xL(),$w(),(e=document.querySelector(`[data-picker-for="${_a}"]`))==null||e.setAttribute("aria-keyshortcuts","P"),IL(),qT({api:h}),WT(),await EL()});function xL(){const e=document.getElementById("theme-toggle");if(!e)return;const t=zy()==="light";document.body.classList.toggle("theme-light",t),e.checked=t,e.addEventListener("change",()=>{const n=e.checked;document.body.classList.toggle("theme-light",n),Vy(n?"light":"dark")})}function IL(){document.addEventListener("click",e=>{const t=e.target.closest("a.issue-link");if(!t||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;const i=(t.getAttribute("href")||"").match(/^(?:#)?\/issue\/([^/?#]+)$/);if(!i)return;let s;try{s=decodeURIComponent(i[1])}catch{return}e.preventDefault(),mc(s)})}async function SL(e){try{await _e(e,!1)}catch{O("documents",!1)}}document.addEventListener("keydown",G1({getCurrentView:B,getSelectedIndex:nm,setSelectedIndex:On,viewIssue:de,showEditIssueModal:Zg,showInlineDropdown:ed,isInlineDropdownOpen:ei,isModalOpen:Ve,isCommandPaletteOpen:Ln,isDetailViewActive:Cn,beforeNavigate:ld})),document.addEventListener("keydown",z1({getCurrentView:B,getSelectedIndex:Aw,setSelectedIndex:im,viewDocument:_e,showEditDocumentModal:kf,isModalOpen:Ve,isCommandPaletteOpen:Ln,isDetailViewActive:Cn})),document.addEventListener("keydown",K1({getCurrentView:B,getSelectedIndex:sm,setSelectedIndex:ha,viewIssue:de,isModalOpen:Ve,isCommandPaletteOpen:Ln,isDetailViewActive:Cn})),document.addEventListener("keydown",V1({getCurrentView:B,getSelectedIndex:Cw,setSelectedIndex:va,toggleInboxExpand:wS,collapseInboxExpand:KI,archiveInboxEntry:yS,isInlineDropdownOpen:ei,isEscapeLayerAbove:()=>document.body.classList.contains("sidebar-open")||["team-dropdown","user-dropdown"].some(e=>{const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")}),isModalOpen:Ve,isCommandPaletteOpen:Ln,isDetailViewActive:Cn})),document.addEventListener("keydown",W1()),document.addEventListener("keydown",Au({view:"sprints",selector:"#sprints-list .sprint-card",open:e=>{e.dataset.sprintId&&Ti(e.dataset.sprintId)},getCurrentView:B,getSelectedIndex:Bw,setSelectedIndex:om,isModalOpen:Ve,isCommandPaletteOpen:Ln,isDetailViewActive:Cn})),document.addEventListener("keydown",Au({view:"epics",selector:"#epics-list .epic-row",open:e=>{e.dataset.identifier&&Rm(e.dataset.identifier)},getCurrentView:B,getSelectedIndex:Dw,setSelectedIndex:Ps,isModalOpen:Ve,isCommandPaletteOpen:Ln,isDetailViewActive:Cn})),document.addEventListener("keydown",Au({view:"my-issues",selector:"#my-issues-list .issue-row",open:e=>{var t;return(t=e.querySelector(".issue-title"))==null?void 0:t.click()},getCurrentView:B,getSelectedIndex:S_,setSelectedIndex:T_,isInlineDropdownOpen:ei,isModalOpen:Ve,isCommandPaletteOpen:Ln,isDetailViewActive:Cn}));function wb(){var e;i1(B())||(O("issues",!0,{transition:!1}),(e=document.getElementById("issue-search"))==null||e.focus())}function TL(){const e=t=>{const n=document.getElementById(t);return!!n&&!n.classList.contains("hidden")};return e("team-dropdown")||e("user-dropdown")||e("filter-menu-dropdown")||e("display-menu-dropdown")||!!document.querySelector("#issue-detail-view details.related-add[open]")||_k()}document.addEventListener("keydown",F1({closeModal:F,closeSidebar:Xo,navigateTo:O,openProjectSwitcher:yb,showCreateIssueModal:ao,showKeyboardShortcutsHelp:fv,isModalOpen:Ve,focusSearch:wb,isInlineDropdownOpen:ei,closeInlineDropdowns:Tw,isModalDirty:Iw,focusModalField:Jp,confirmDiscardModal:()=>window.confirm(Ew()),closeDropdowns:()=>{document.getElementById("team-dropdown").classList.add("hidden"),document.getElementById("user-dropdown").classList.add("hidden"),Ri()},isDetailViewActive:()=>{var e;return!((e=document.getElementById("issue-detail-view"))!=null&&e.classList.contains("hidden"))},isMenuOpen:TL,leaveDetailView:()=>{var e;return(e=document.querySelector("#issue-detail-view .back-link"))==null?void 0:e.click()}})),Z0([{id:"nav-my-issues",title:"Home",subtitle:"View issues assigned to you",icon:"👤",shortcut:"M",action:()=>O("my-issues"),category:"Navigation"},{id:"nav-issues",title:"Issues",subtitle:"View all issues",icon:"📋",shortcut:"I",action:()=>O("issues"),category:"Navigation"},{id:"nav-board",title:"Board",subtitle:"Issues laid out by status",icon:"📊",shortcut:"B",action:()=>O("board"),category:"Navigation"},{id:"switch-project",title:"Switch project",subtitle:"Change the project every view shows",icon:"🔀",shortcut:"P",action:()=>yb(),category:"Navigation"},{id:"nav-projects",title:"Go to Projects",subtitle:"View all projects",icon:"📁",shortcut:"G P",action:()=>O("projects"),category:"Navigation"},{id:"nav-sprints",title:"Go to Sprints",subtitle:"View all sprints",icon:"🏃",shortcut:"G S",action:()=>O("sprints"),category:"Navigation"},{id:"nav-documents",title:"Go to Documents",subtitle:"View all documents",icon:"📄",shortcut:"G D",action:()=>O("documents"),category:"Navigation"},{id:"nav-epics",title:"Go to Epics",subtitle:"View all epics",icon:"🎯",shortcut:"G E",action:()=>O("epics"),category:"Navigation"},{id:"nav-rituals",title:"Go to Rituals",subtitle:"The rituals tabs in Project settings",icon:"🔮",shortcut:"G R",action:()=>O("rituals"),category:"Navigation"},{id:"nav-inbox",title:"Go to Inbox",subtitle:"Approvals, mentions and assignments awaiting you",icon:"📥",shortcut:"G W",action:()=>O("inbox"),category:"Navigation"},{id:"nav-team",title:"Go to People",subtitle:"Everyone on the team, people and agents",icon:"👥",shortcut:"G T",action:()=>O("people"),category:"Navigation"},{id:"nav-settings",title:"Go to Settings",subtitle:"Project and team settings",icon:"⚙️",shortcut:"G ,",action:()=>O("settings"),category:"Navigation"},{id:"create-issue",title:"Create Issue",subtitle:"Add a new issue",icon:"➕",shortcut:"C",action:()=>{O("issues"),setTimeout(ao,100)},category:"Create"},{id:"create-project",title:"Create Project",subtitle:"Start a new project",icon:"📁",action:()=>{O("projects"),setTimeout(wm,100)},category:"Create"},{id:"create-document",title:"Create Document",subtitle:"Write a new document",icon:"📝",action:()=>{O("documents"),setTimeout($f,100)},category:"Create"},{id:"create-team",title:"Create Team",subtitle:"Start a new team",icon:"👥",action:()=>jh(),category:"Create"},{id:"search-issues",title:"Search Issues",subtitle:"Find issues by title or ID",icon:"🔍",shortcut:"/",action:wb,category:"Actions"},{id:"invite-member",title:"Invite Team Member",subtitle:"Send an invitation",icon:"✉️",action:()=>{O("people"),setTimeout(Dh,100)},category:"Actions"},{id:"show-shortcuts",title:"Keyboard Shortcuts",subtitle:"View all shortcuts",icon:"⌨️",shortcut:"?",action:()=>fv(),category:"Help"},{id:"show-me-around",title:"Show Me Around",subtitle:"Replay the onboarding tour",icon:"🎓",action:()=>Uh(),category:"Help"},{id:"logout",title:"Sign Out",subtitle:"Log out of your account",icon:"🚪",action:()=>av(),category:"Account"}]),document.addEventListener("keydown",U1({isModalOpen:Ve,getModalForm:()=>document.querySelector("#modal-content form"),getModalPrimaryBtn:()=>document.querySelector("#modal-content .btn-primary"),isCommandPaletteOpen:Ln,openCommandPalette:X0,closeCommandPalette:Hr})),window.marked=X,window.DOMPurify=pa,console.log("Chaotic frontend loaded via Vite")})();
