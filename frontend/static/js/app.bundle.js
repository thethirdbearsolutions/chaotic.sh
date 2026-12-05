var xL=Object.defineProperty;var IL=(Wt,Fe,Rn)=>Fe in Wt?xL(Wt,Fe,{enumerable:!0,configurable:!0,writable:!0,value:Rn}):Wt[Fe]=Rn;var ce=(Wt,Fe,Rn)=>IL(Wt,typeof Fe!="symbol"?Fe+"":Fe,Rn);(function(){"use strict";var Pu;function Wt(){return{async:!1,breaks:!1,extensions:null,gfm:!0,hooks:null,pedantic:!1,renderer:null,silent:!1,tokenizer:null,walkTokens:null}}var Fe=Wt();function Rn(e){Fe=e}var hs={exec:()=>null};function X(e,t=""){let n=typeof e=="string"?e:e.source;const i={replace:(s,o)=>{let a=typeof o=="string"?o:o.source;return a=a.replace(Ue.caret,"$1"),n=n.replace(s,a),i},getRegex:()=>new RegExp(n,t)};return i}var Ue={codeRemoveIndent:/^(?: {1,4}| {0,3}\t)/gm,outputLinkReplace:/\\([\[\]])/g,indentCodeCompensation:/^(\s+)(?:```)/,beginningSpace:/^\s+/,endingHash:/#$/,startingSpaceChar:/^ /,endingSpaceChar:/ $/,nonSpaceChar:/[^ ]/,newLineCharGlobal:/\n/g,tabCharGlobal:/\t/g,multipleSpaceGlobal:/\s+/g,blankLine:/^[ \t]*$/,doubleBlankLine:/\n[ \t]*\n[ \t]*$/,blockquoteStart:/^ {0,3}>/,blockquoteSetextReplace:/\n {0,3}((?:=+|-+) *)(?=\n|$)/g,blockquoteSetextReplace2:/^ {0,3}>[ \t]?/gm,listReplaceTabs:/^\t+/,listReplaceNesting:/^ {1,4}(?=( {4})*[^ ])/g,listIsTask:/^\[[ xX]\] /,listReplaceTask:/^\[[ xX]\] +/,anyLine:/\n.*\n/,hrefBrackets:/^<(.*)>$/,tableDelimiter:/[:|]/,tableAlignChars:/^\||\| *$/g,tableRowBlankLine:/\n[ \t]*$/,tableAlignRight:/^ *-+: *$/,tableAlignCenter:/^ *:-+: *$/,tableAlignLeft:/^ *:-+ *$/,startATag:/^<a /i,endATag:/^<\/a>/i,startPreScriptTag:/^<(pre|code|kbd|script)(\s|>)/i,endPreScriptTag:/^<\/(pre|code|kbd|script)(\s|>)/i,startAngleBracket:/^</,endAngleBracket:/>$/,pedanticHrefTitle:/^([^'"]*[^\s])\s+(['"])(.*)\2/,unicodeAlphaNumeric:/[\p{L}\p{N}]/u,escapeTest:/[&<>"']/,escapeReplace:/[&<>"']/g,escapeTestNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/,escapeReplaceNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,unescapeTest:/&(#(?:\d+)|(?:#x[0-9A-Fa-f]+)|(?:\w+));?/ig,caret:/(^|[^\[])\^/g,percentDecode:/%25/g,findPipe:/\|/g,splitPipe:/ \|/,slashPipe:/\\\|/g,carriageReturn:/\r\n|\r/g,spaceLine:/^ +$/gm,notSpaceStart:/^\S*/,endingNewline:/\n$/,listItemRegex:e=>new RegExp(`^( {0,3}${e})((?:[	 ][^\\n]*)?(?:\\n|$))`),nextBulletRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`),hrRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}((?:- *){3,}|(?:_ *){3,}|(?:\\* *){3,})(?:\\n+|$)`),fencesBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}(?:\`\`\`|~~~)`),headingBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}#`),htmlBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}<(?:[a-z].*>|!--)`,"i")},Bb=/^(?:[ \t]*(?:\n|$))+/,Db=/^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/,Mb=/^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}\1[~`]* *(?=\n|$)|$)/,vs=/^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/,Rb=/^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/,ul=/(?:[*+-]|\d{1,9}[.)])/,Xu=/^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?!\s*?\n|bull |blockCode|fences|blockquote|heading|html|table))+?)\n {0,3}(=+|-+) *(?:\n+|$)/,Ju=X(Xu).replace(/bull/g,ul).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}/).replace(/html/g,/ {0,3}<[^\n>]+>\n/).replace(/\|table/g,"").getRegex(),jb=X(Xu).replace(/bull/g,ul).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}/).replace(/html/g,/ {0,3}<[^\n>]+>\n/).replace(/table/g,/ {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).getRegex(),pl=/^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table| +\n)[^\n]+)*)/,Pb=/^[^\n]+/,ml=/(?!\s*\])(?:\\.|[^\[\]\\])+/,qb=X(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<.*?>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label",ml).replace("title",/(?:"(?:\\"?|[^"\\])*"|'[^'\n]*(?:\n[^'\n]+)*\n?'|\([^()]*\))/).getRegex(),Nb=X(/^( {0,3}bull)([ \t][^\n]+?)?(?:\n|$)/).replace(/bull/g,ul).getRegex(),Qo="address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul",fl=/<!--(?:-?>|[\s\S]*?(?:-->|$))/,Ob=X("^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n+|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>\\n*|$)|<![A-Z][\\s\\S]*?(?:>\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>\\n*|$)|</?(tag)(?: +|\\n|/?>)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!script|pre|style|textarea)([a-z][\\w-]*)(?:attribute)*? */?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</(?!script|pre|style|textarea)[a-z][\\w-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))","i").replace("comment",fl).replace("tag",Qo).replace("attribute",/ +[a-zA-Z:_][\w.:-]*(?: *= *"[^"\n]*"| *= *'[^'\n]*'| *= *[^\s"'=<>`]+)?/).getRegex(),ep=X(pl).replace("hr",vs).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("|lheading","").replace("|table","").replace("blockquote"," {0,3}>").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",Qo).getRegex(),Hb=X(/^( {0,3}> ?(paragraph|[^\n]*)(?:\n|$))+/).replace("paragraph",ep).getRegex(),gl={blockquote:Hb,code:Db,def:qb,fences:Mb,heading:Rb,hr:vs,html:Ob,lheading:Ju,list:Nb,newline:Bb,paragraph:ep,table:hs,text:Pb},tp=X("^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr",vs).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("blockquote"," {0,3}>").replace("code","(?: {4}| {0,3}	)[^\\n]").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",Qo).getRegex(),Fb={...gl,lheading:jb,table:tp,paragraph:X(pl).replace("hr",vs).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("|lheading","").replace("table",tp).replace("blockquote"," {0,3}>").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",Qo).getRegex()},Ub={...gl,html:X(`^ *(?:comment *(?:\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1> *(?:\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?> *(?:\\n{2,}|\\s*$))`).replace("comment",fl).replace(/tag/g,"(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(),def:/^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/,heading:/^(#{1,6})(.*)(?:\n+|$)/,fences:hs,lheading:/^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/,paragraph:X(pl).replace("hr",vs).replace("heading",` *#{1,6} *[^
]`).replace("lheading",Ju).replace("|table","").replace("blockquote"," {0,3}>").replace("|fences","").replace("|list","").replace("|html","").replace("|tag","").getRegex()},Gb=/^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/,zb=/^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/,np=/^( {2,}|\\)\n(?!\s*$)/,Vb=/^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/,Zo=/[\p{P}\p{S}]/u,hl=/[\s\p{P}\p{S}]/u,ip=/[^\s\p{P}\p{S}]/u,Kb=X(/^((?![*_])punctSpace)/,"u").replace(/punctSpace/g,hl).getRegex(),sp=/(?!~)[\p{P}\p{S}]/u,Wb=/(?!~)[\s\p{P}\p{S}]/u,Yb=/(?:[^\s\p{P}\p{S}]|~)/u,Qb=/\[[^[\]]*?\]\((?:\\.|[^\\\(\)]|\((?:\\.|[^\\\(\)])*\))*\)|`[^`]*?`|<[^<>]*?>/g,op=/^(?:\*+(?:((?!\*)punct)|[^\s*]))|^_+(?:((?!_)punct)|([^\s_]))/,Zb=X(op,"u").replace(/punct/g,Zo).getRegex(),Xb=X(op,"u").replace(/punct/g,sp).getRegex(),ap="^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)",Jb=X(ap,"gu").replace(/notPunctSpace/g,ip).replace(/punctSpace/g,hl).replace(/punct/g,Zo).getRegex(),ey=X(ap,"gu").replace(/notPunctSpace/g,Yb).replace(/punctSpace/g,Wb).replace(/punct/g,sp).getRegex(),ty=X("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)","gu").replace(/notPunctSpace/g,ip).replace(/punctSpace/g,hl).replace(/punct/g,Zo).getRegex(),ny=X(/\\(punct)/,"gu").replace(/punct/g,Zo).getRegex(),iy=X(/^<(scheme:[^\s\x00-\x1f<>]*|email)>/).replace("scheme",/[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email",/[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex(),sy=X(fl).replace("(?:-->|$)","-->").getRegex(),oy=X("^comment|^</[a-zA-Z][\\w:-]*\\s*>|^<[a-zA-Z][\\w-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment",sy).replace("attribute",/\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex(),Xo=/(?:\[(?:\\.|[^\[\]\\])*\]|\\.|`[^`]*`|[^\[\]\\`])*?/,ay=X(/^!?\[(label)\]\(\s*(href)(?:(?:[ \t]*(?:\n[ \t]*)?)(title))?\s*\)/).replace("label",Xo).replace("href",/<(?:\\.|[^\n<>\\])+>|[^ \t\n\x00-\x1f]*/).replace("title",/"(?:\\"?|[^"\\])*"|'(?:\\'?|[^'\\])*'|\((?:\\\)?|[^)\\])*\)/).getRegex(),rp=X(/^!?\[(label)\]\[(ref)\]/).replace("label",Xo).replace("ref",ml).getRegex(),lp=X(/^!?\[(ref)\](?:\[\])?/).replace("ref",ml).getRegex(),ry=X("reflink|nolink(?!\\()","g").replace("reflink",rp).replace("nolink",lp).getRegex(),vl={_backpedal:hs,anyPunctuation:ny,autolink:iy,blockSkip:Qb,br:np,code:zb,del:hs,emStrongLDelim:Zb,emStrongRDelimAst:Jb,emStrongRDelimUnd:ty,escape:Gb,link:ay,nolink:lp,punctuation:Kb,reflink:rp,reflinkSearch:ry,tag:oy,text:Vb,url:hs},ly={...vl,link:X(/^!?\[(label)\]\((.*?)\)/).replace("label",Xo).getRegex(),reflink:X(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label",Xo).getRegex()},bl={...vl,emStrongRDelimAst:ey,emStrongLDelim:Xb,url:X(/^((?:ftp|https?):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/,"i").replace("email",/[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![-_])/).getRegex(),_backpedal:/(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/,del:/^(~~?)(?=[^\s~])((?:\\.|[^\\])*?(?:\\.|[^\s~\\]))\1(?=[^~]|$)/,text:/^([`~]+|[^`~])(?:(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|https?:\/\/|ftp:\/\/|www\.|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)))/},cy={...bl,br:X(np).replace("{2,}","*").getRegex(),text:X(bl.text).replace("\\b_","\\b_| {2,}\\n").replace(/\{2,\}/g,"*").getRegex()},Jo={normal:gl,gfm:Fb,pedantic:Ub},bs={normal:vl,gfm:bl,breaks:cy,pedantic:ly},dy={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"},cp=e=>dy[e];function At(e,t){if(t){if(Ue.escapeTest.test(e))return e.replace(Ue.escapeReplace,cp)}else if(Ue.escapeTestNoEncode.test(e))return e.replace(Ue.escapeReplaceNoEncode,cp);return e}function dp(e){try{e=encodeURI(e).replace(Ue.percentDecode,"%")}catch{return null}return e}function up(e,t){var o;const n=e.replace(Ue.findPipe,(a,r,l)=>{let c=!1,d=r;for(;--d>=0&&l[d]==="\\";)c=!c;return c?"|":" |"}),i=n.split(Ue.splitPipe);let s=0;if(i[0].trim()||i.shift(),i.length>0&&!((o=i.at(-1))!=null&&o.trim())&&i.pop(),t)if(i.length>t)i.splice(t);else for(;i.length<t;)i.push("");for(;s<i.length;s++)i[s]=i[s].trim().replace(Ue.slashPipe,"|");return i}function ys(e,t,n){const i=e.length;if(i===0)return"";let s=0;for(;s<i&&e.charAt(i-s-1)===t;)s++;return e.slice(0,i-s)}function uy(e,t){if(e.indexOf(t[1])===-1)return-1;let n=0;for(let i=0;i<e.length;i++)if(e[i]==="\\")i++;else if(e[i]===t[0])n++;else if(e[i]===t[1]&&(n--,n<0))return i;return n>0?-2:-1}function pp(e,t,n,i,s){const o=t.href,a=t.title||null,r=e[1].replace(s.other.outputLinkReplace,"$1");i.state.inLink=!0;const l={type:e[0].charAt(0)==="!"?"image":"link",raw:n,href:o,title:a,text:r,tokens:i.inlineTokens(r)};return i.state.inLink=!1,l}function py(e,t,n){const i=e.match(n.other.indentCodeCompensation);if(i===null)return t;const s=i[1];return t.split(`
`).map(o=>{const a=o.match(n.other.beginningSpace);if(a===null)return o;const[r]=a;return r.length>=s.length?o.slice(s.length):o}).join(`
`)}var ea=class{constructor(e){ce(this,"options");ce(this,"rules");ce(this,"lexer");this.options=e||Fe}space(e){const t=this.rules.block.newline.exec(e);if(t&&t[0].length>0)return{type:"space",raw:t[0]}}code(e){const t=this.rules.block.code.exec(e);if(t){const n=t[0].replace(this.rules.other.codeRemoveIndent,"");return{type:"code",raw:t[0],codeBlockStyle:"indented",text:this.options.pedantic?n:ys(n,`
`)}}}fences(e){const t=this.rules.block.fences.exec(e);if(t){const n=t[0],i=py(n,t[3]||"",this.rules);return{type:"code",raw:n,lang:t[2]?t[2].trim().replace(this.rules.inline.anyPunctuation,"$1"):t[2],text:i}}}heading(e){const t=this.rules.block.heading.exec(e);if(t){let n=t[2].trim();if(this.rules.other.endingHash.test(n)){const i=ys(n,"#");(this.options.pedantic||!i||this.rules.other.endingSpaceChar.test(i))&&(n=i.trim())}return{type:"heading",raw:t[0],depth:t[1].length,text:n,tokens:this.lexer.inline(n)}}}hr(e){const t=this.rules.block.hr.exec(e);if(t)return{type:"hr",raw:ys(t[0],`
`)}}blockquote(e){const t=this.rules.block.blockquote.exec(e);if(t){let n=ys(t[0],`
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
`,e=e.substring(f.length+1),l=!0),!l){const k=this.rules.other.nextBulletRegex(b),y=this.rules.other.hrRegex(b),_=this.rules.other.fencesBeginRegex(b),L=this.rules.other.headingBeginRegex(b),O=this.rules.other.htmlBeginRegex(b);for(;e;){const F=e.split(`
`,1)[0];let R;if(f=F,this.options.pedantic?(f=f.replace(this.rules.other.listReplaceNesting,"  "),R=f):R=f.replace(this.rules.other.tabCharGlobal,"    "),_.test(f)||L.test(f)||O.test(f)||k.test(f)||y.test(f))break;if(R.search(this.rules.other.nonSpaceChar)>=b||!f.trim())d+=`
`+R.slice(b);else{if(g||p.replace(this.rules.other.tabCharGlobal,"    ").search(this.rules.other.nonSpaceChar)>=4||_.test(p)||L.test(p)||y.test(p))break;d+=`
`+f}!g&&!f.trim()&&(g=!0),c+=F+`
`,e=e.substring(F.length+1),p=R.slice(b)}}s.loose||(a?s.loose=!0:this.rules.other.doubleBlankLine.test(c)&&(a=!0));let w=null,E;this.options.gfm&&(w=this.rules.other.listIsTask.exec(d),w&&(E=w[0]!=="[ ] ",d=d.replace(this.rules.other.listReplaceTask,""))),s.items.push({type:"list_item",raw:c,task:!!w,checked:E,loose:!1,text:d,tokens:[]}),s.raw+=c}const r=s.items.at(-1);if(r)r.raw=r.raw.trimEnd(),r.text=r.text.trimEnd();else return;s.raw=s.raw.trimEnd();for(let l=0;l<s.items.length;l++)if(this.lexer.state.top=!1,s.items[l].tokens=this.lexer.blockTokens(s.items[l].text,[]),!s.loose){const c=s.items[l].tokens.filter(p=>p.type==="space"),d=c.length>0&&c.some(p=>this.rules.other.anyLine.test(p.raw));s.loose=d}if(s.loose)for(let l=0;l<s.items.length;l++)s.items[l].loose=!0;return s}}html(e){const t=this.rules.block.html.exec(e);if(t)return{type:"html",block:!0,raw:t[0],pre:t[1]==="pre"||t[1]==="script"||t[1]==="style",text:t[0]}}def(e){const t=this.rules.block.def.exec(e);if(t){const n=t[1].toLowerCase().replace(this.rules.other.multipleSpaceGlobal," "),i=t[2]?t[2].replace(this.rules.other.hrefBrackets,"$1").replace(this.rules.inline.anyPunctuation,"$1"):"",s=t[3]?t[3].substring(1,t[3].length-1).replace(this.rules.inline.anyPunctuation,"$1"):t[3];return{type:"def",tag:n,raw:t[0],href:i,title:s}}}table(e){var a;const t=this.rules.block.table.exec(e);if(!t||!this.rules.other.tableDelimiter.test(t[2]))return;const n=up(t[1]),i=t[2].replace(this.rules.other.tableAlignChars,"").split("|"),s=(a=t[3])!=null&&a.trim()?t[3].replace(this.rules.other.tableRowBlankLine,"").split(`
`):[],o={type:"table",raw:t[0],header:[],align:[],rows:[]};if(n.length===i.length){for(const r of i)this.rules.other.tableAlignRight.test(r)?o.align.push("right"):this.rules.other.tableAlignCenter.test(r)?o.align.push("center"):this.rules.other.tableAlignLeft.test(r)?o.align.push("left"):o.align.push(null);for(let r=0;r<n.length;r++)o.header.push({text:n[r],tokens:this.lexer.inline(n[r]),header:!0,align:o.align[r]});for(const r of s)o.rows.push(up(r,o.header.length).map((l,c)=>({text:l,tokens:this.lexer.inline(l),header:!1,align:o.align[c]})));return o}}lheading(e){const t=this.rules.block.lheading.exec(e);if(t)return{type:"heading",raw:t[0],depth:t[2].charAt(0)==="="?1:2,text:t[1],tokens:this.lexer.inline(t[1])}}paragraph(e){const t=this.rules.block.paragraph.exec(e);if(t){const n=t[1].charAt(t[1].length-1)===`
`?t[1].slice(0,-1):t[1];return{type:"paragraph",raw:t[0],text:n,tokens:this.lexer.inline(n)}}}text(e){const t=this.rules.block.text.exec(e);if(t)return{type:"text",raw:t[0],text:t[0],tokens:this.lexer.inline(t[0])}}escape(e){const t=this.rules.inline.escape.exec(e);if(t)return{type:"escape",raw:t[0],text:t[1]}}tag(e){const t=this.rules.inline.tag.exec(e);if(t)return!this.lexer.state.inLink&&this.rules.other.startATag.test(t[0])?this.lexer.state.inLink=!0:this.lexer.state.inLink&&this.rules.other.endATag.test(t[0])&&(this.lexer.state.inLink=!1),!this.lexer.state.inRawBlock&&this.rules.other.startPreScriptTag.test(t[0])?this.lexer.state.inRawBlock=!0:this.lexer.state.inRawBlock&&this.rules.other.endPreScriptTag.test(t[0])&&(this.lexer.state.inRawBlock=!1),{type:"html",raw:t[0],inLink:this.lexer.state.inLink,inRawBlock:this.lexer.state.inRawBlock,block:!1,text:t[0]}}link(e){const t=this.rules.inline.link.exec(e);if(t){const n=t[2].trim();if(!this.options.pedantic&&this.rules.other.startAngleBracket.test(n)){if(!this.rules.other.endAngleBracket.test(n))return;const o=ys(n.slice(0,-1),"\\");if((n.length-o.length)%2===0)return}else{const o=uy(t[2],"()");if(o===-2)return;if(o>-1){const r=(t[0].indexOf("!")===0?5:4)+t[1].length+o;t[2]=t[2].substring(0,o),t[0]=t[0].substring(0,r).trim(),t[3]=""}}let i=t[2],s="";if(this.options.pedantic){const o=this.rules.other.pedanticHrefTitle.exec(i);o&&(i=o[1],s=o[3])}else s=t[3]?t[3].slice(1,-1):"";return i=i.trim(),this.rules.other.startAngleBracket.test(i)&&(this.options.pedantic&&!this.rules.other.endAngleBracket.test(n)?i=i.slice(1):i=i.slice(1,-1)),pp(t,{href:i&&i.replace(this.rules.inline.anyPunctuation,"$1"),title:s&&s.replace(this.rules.inline.anyPunctuation,"$1")},t[0],this.lexer,this.rules)}}reflink(e,t){let n;if((n=this.rules.inline.reflink.exec(e))||(n=this.rules.inline.nolink.exec(e))){const i=(n[2]||n[1]).replace(this.rules.other.multipleSpaceGlobal," "),s=t[i.toLowerCase()];if(!s){const o=n[0].charAt(0);return{type:"text",raw:o,text:o}}return pp(n,s,n[0],this.lexer,this.rules)}}emStrong(e,t,n=""){let i=this.rules.inline.emStrongLDelim.exec(e);if(!i||i[3]&&n.match(this.rules.other.unicodeAlphaNumeric))return;if(!(i[1]||i[2]||"")||!n||this.rules.inline.punctuation.exec(n)){const o=[...i[0]].length-1;let a,r,l=o,c=0;const d=i[0][0]==="*"?this.rules.inline.emStrongRDelimAst:this.rules.inline.emStrongRDelimUnd;for(d.lastIndex=0,t=t.slice(-1*e.length+o);(i=d.exec(t))!=null;){if(a=i[1]||i[2]||i[3]||i[4]||i[5]||i[6],!a)continue;if(r=[...a].length,i[3]||i[4]){l+=r;continue}else if((i[5]||i[6])&&o%3&&!((o+r)%3)){c+=r;continue}if(l-=r,l>0)continue;r=Math.min(r,r+l+c);const p=[...i[0]][0].length,f=e.slice(0,o+i.index+p+r);if(Math.min(o,r)%2){const b=f.slice(1,-1);return{type:"em",raw:f,text:b,tokens:this.lexer.inlineTokens(b)}}const g=f.slice(2,-2);return{type:"strong",raw:f,text:g,tokens:this.lexer.inlineTokens(g)}}}}codespan(e){const t=this.rules.inline.code.exec(e);if(t){let n=t[2].replace(this.rules.other.newLineCharGlobal," ");const i=this.rules.other.nonSpaceChar.test(n),s=this.rules.other.startingSpaceChar.test(n)&&this.rules.other.endingSpaceChar.test(n);return i&&s&&(n=n.substring(1,n.length-1)),{type:"codespan",raw:t[0],text:n}}}br(e){const t=this.rules.inline.br.exec(e);if(t)return{type:"br",raw:t[0]}}del(e){const t=this.rules.inline.del.exec(e);if(t)return{type:"del",raw:t[0],text:t[2],tokens:this.lexer.inlineTokens(t[2])}}autolink(e){const t=this.rules.inline.autolink.exec(e);if(t){let n,i;return t[2]==="@"?(n=t[1],i="mailto:"+n):(n=t[1],i=n),{type:"link",raw:t[0],text:n,href:i,tokens:[{type:"text",raw:n,text:n}]}}}url(e){var n;let t;if(t=this.rules.inline.url.exec(e)){let i,s;if(t[2]==="@")i=t[0],s="mailto:"+i;else{let o;do o=t[0],t[0]=((n=this.rules.inline._backpedal.exec(t[0]))==null?void 0:n[0])??"";while(o!==t[0]);i=t[0],t[1]==="www."?s="http://"+t[0]:s=t[0]}return{type:"link",raw:t[0],text:i,href:s,tokens:[{type:"text",raw:i,text:i}]}}}inlineText(e){const t=this.rules.inline.text.exec(e);if(t){const n=this.lexer.state.inRawBlock;return{type:"text",raw:t[0],text:t[0],escaped:n}}}},Yt=class Qu{constructor(t){ce(this,"tokens");ce(this,"options");ce(this,"state");ce(this,"tokenizer");ce(this,"inlineQueue");this.tokens=[],this.tokens.links=Object.create(null),this.options=t||Fe,this.options.tokenizer=this.options.tokenizer||new ea,this.tokenizer=this.options.tokenizer,this.tokenizer.options=this.options,this.tokenizer.lexer=this,this.inlineQueue=[],this.state={inLink:!1,inRawBlock:!1,top:!0};const n={other:Ue,block:Jo.normal,inline:bs.normal};this.options.pedantic?(n.block=Jo.pedantic,n.inline=bs.pedantic):this.options.gfm&&(n.block=Jo.gfm,this.options.breaks?n.inline=bs.breaks:n.inline=bs.gfm),this.tokenizer.rules=n}static get rules(){return{block:Jo,inline:bs}}static lex(t,n){return new Qu(n).lex(t)}static lexInline(t,n){return new Qu(n).inlineTokens(t)}lex(t){t=t.replace(Ue.carriageReturn,`
`),this.blockTokens(t,this.tokens);for(let n=0;n<this.inlineQueue.length;n++){const i=this.inlineQueue[n];this.inlineTokens(i.src,i.tokens)}return this.inlineQueue=[],this.tokens}blockTokens(t,n=[],i=!1){var s,o,a;for(this.options.pedantic&&(t=t.replace(Ue.tabCharGlobal,"    ").replace(Ue.spaceLine,""));t;){let r;if((o=(s=this.options.extensions)==null?void 0:s.block)!=null&&o.some(c=>(r=c.call({lexer:this},t,n))?(t=t.substring(r.raw.length),n.push(r),!0):!1))continue;if(r=this.tokenizer.space(t)){t=t.substring(r.raw.length);const c=n.at(-1);r.raw.length===1&&c!==void 0?c.raw+=`
`:n.push(r);continue}if(r=this.tokenizer.code(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="paragraph"||(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.at(-1).src=c.text):n.push(r);continue}if(r=this.tokenizer.fences(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.heading(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.hr(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.blockquote(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.list(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.html(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.def(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="paragraph"||(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.raw,this.inlineQueue.at(-1).src=c.text):this.tokens.links[r.tag]||(this.tokens.links[r.tag]={href:r.href,title:r.title});continue}if(r=this.tokenizer.table(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.lheading(t)){t=t.substring(r.raw.length),n.push(r);continue}let l=t;if((a=this.options.extensions)!=null&&a.startBlock){let c=1/0;const d=t.slice(1);let p;this.options.extensions.startBlock.forEach(f=>{p=f.call({lexer:this},d),typeof p=="number"&&p>=0&&(c=Math.min(c,p))}),c<1/0&&c>=0&&(l=t.substring(0,c+1))}if(this.state.top&&(r=this.tokenizer.paragraph(l))){const c=n.at(-1);i&&(c==null?void 0:c.type)==="paragraph"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=c.text):n.push(r),i=l.length!==t.length,t=t.substring(r.raw.length);continue}if(r=this.tokenizer.text(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=c.text):n.push(r);continue}if(t){const c="Infinite loop on byte: "+t.charCodeAt(0);if(this.options.silent){console.error(c);break}else throw new Error(c)}}return this.state.top=!0,n}inline(t,n=[]){return this.inlineQueue.push({src:t,tokens:n}),n}inlineTokens(t,n=[]){var r,l,c;let i=t,s=null;if(this.tokens.links){const d=Object.keys(this.tokens.links);if(d.length>0)for(;(s=this.tokenizer.rules.inline.reflinkSearch.exec(i))!=null;)d.includes(s[0].slice(s[0].lastIndexOf("[")+1,-1))&&(i=i.slice(0,s.index)+"["+"a".repeat(s[0].length-2)+"]"+i.slice(this.tokenizer.rules.inline.reflinkSearch.lastIndex))}for(;(s=this.tokenizer.rules.inline.anyPunctuation.exec(i))!=null;)i=i.slice(0,s.index)+"++"+i.slice(this.tokenizer.rules.inline.anyPunctuation.lastIndex);for(;(s=this.tokenizer.rules.inline.blockSkip.exec(i))!=null;)i=i.slice(0,s.index)+"["+"a".repeat(s[0].length-2)+"]"+i.slice(this.tokenizer.rules.inline.blockSkip.lastIndex);let o=!1,a="";for(;t;){o||(a=""),o=!1;let d;if((l=(r=this.options.extensions)==null?void 0:r.inline)!=null&&l.some(f=>(d=f.call({lexer:this},t,n))?(t=t.substring(d.raw.length),n.push(d),!0):!1))continue;if(d=this.tokenizer.escape(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.tag(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.link(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.reflink(t,this.tokens.links)){t=t.substring(d.raw.length);const f=n.at(-1);d.type==="text"&&(f==null?void 0:f.type)==="text"?(f.raw+=d.raw,f.text+=d.text):n.push(d);continue}if(d=this.tokenizer.emStrong(t,i,a)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.codespan(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.br(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.del(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.autolink(t)){t=t.substring(d.raw.length),n.push(d);continue}if(!this.state.inLink&&(d=this.tokenizer.url(t))){t=t.substring(d.raw.length),n.push(d);continue}let p=t;if((c=this.options.extensions)!=null&&c.startInline){let f=1/0;const g=t.slice(1);let b;this.options.extensions.startInline.forEach(w=>{b=w.call({lexer:this},g),typeof b=="number"&&b>=0&&(f=Math.min(f,b))}),f<1/0&&f>=0&&(p=t.substring(0,f+1))}if(d=this.tokenizer.inlineText(p)){t=t.substring(d.raw.length),d.raw.slice(-1)!=="_"&&(a=d.raw.slice(-1)),o=!0;const f=n.at(-1);(f==null?void 0:f.type)==="text"?(f.raw+=d.raw,f.text+=d.text):n.push(d);continue}if(t){const f="Infinite loop on byte: "+t.charCodeAt(0);if(this.options.silent){console.error(f);break}else throw new Error(f)}}return n}},ta=class{constructor(e){ce(this,"options");ce(this,"parser");this.options=e||Fe}space(e){return""}code({text:e,lang:t,escaped:n}){var o;const i=(o=(t||"").match(Ue.notSpaceStart))==null?void 0:o[0],s=e.replace(Ue.endingNewline,"")+`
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
`}strong({tokens:e}){return`<strong>${this.parser.parseInline(e)}</strong>`}em({tokens:e}){return`<em>${this.parser.parseInline(e)}</em>`}codespan({text:e}){return`<code>${At(e,!0)}</code>`}br(e){return"<br>"}del({tokens:e}){return`<del>${this.parser.parseInline(e)}</del>`}link({href:e,title:t,tokens:n}){const i=this.parser.parseInline(n),s=dp(e);if(s===null)return i;e=s;let o='<a href="'+e+'"';return t&&(o+=' title="'+At(t)+'"'),o+=">"+i+"</a>",o}image({href:e,title:t,text:n,tokens:i}){i&&(n=this.parser.parseInline(i,this.parser.textRenderer));const s=dp(e);if(s===null)return At(n);e=s;let o=`<img src="${e}" alt="${n}"`;return t&&(o+=` title="${At(t)}"`),o+=">",o}text(e){return"tokens"in e&&e.tokens?this.parser.parseInline(e.tokens):"escaped"in e&&e.escaped?e.text:At(e.text)}},yl=class{strong({text:e}){return e}em({text:e}){return e}codespan({text:e}){return e}del({text:e}){return e}html({text:e}){return e}text({text:e}){return e}link({text:e}){return""+e}image({text:e}){return""+e}br(){return""}},Qt=class Zu{constructor(t){ce(this,"options");ce(this,"renderer");ce(this,"textRenderer");this.options=t||Fe,this.options.renderer=this.options.renderer||new ta,this.renderer=this.options.renderer,this.renderer.options=this.options,this.renderer.parser=this,this.textRenderer=new yl}static parse(t,n){return new Zu(n).parse(t)}static parseInline(t,n){return new Zu(n).parseInline(t)}parse(t,n=!0){var s,o;let i="";for(let a=0;a<t.length;a++){const r=t[a];if((o=(s=this.options.extensions)==null?void 0:s.renderers)!=null&&o[r.type]){const c=r,d=this.options.extensions.renderers[c.type].call({parser:this},c);if(d!==!1||!["space","hr","heading","code","table","blockquote","list","html","paragraph","text"].includes(c.type)){i+=d||"";continue}}const l=r;switch(l.type){case"space":{i+=this.renderer.space(l);continue}case"hr":{i+=this.renderer.hr(l);continue}case"heading":{i+=this.renderer.heading(l);continue}case"code":{i+=this.renderer.code(l);continue}case"table":{i+=this.renderer.table(l);continue}case"blockquote":{i+=this.renderer.blockquote(l);continue}case"list":{i+=this.renderer.list(l);continue}case"html":{i+=this.renderer.html(l);continue}case"paragraph":{i+=this.renderer.paragraph(l);continue}case"text":{let c=l,d=this.renderer.text(c);for(;a+1<t.length&&t[a+1].type==="text";)c=t[++a],d+=`
`+this.renderer.text(c);n?i+=this.renderer.paragraph({type:"paragraph",raw:d,text:d,tokens:[{type:"text",raw:d,text:d,escaped:!0}]}):i+=d;continue}default:{const c='Token with "'+l.type+'" type was not found.';if(this.options.silent)return console.error(c),"";throw new Error(c)}}}return i}parseInline(t,n=this.renderer){var s,o;let i="";for(let a=0;a<t.length;a++){const r=t[a];if((o=(s=this.options.extensions)==null?void 0:s.renderers)!=null&&o[r.type]){const c=this.options.extensions.renderers[r.type].call({parser:this},r);if(c!==!1||!["escape","html","link","image","strong","em","codespan","br","del","text"].includes(r.type)){i+=c||"";continue}}const l=r;switch(l.type){case"escape":{i+=n.text(l);break}case"html":{i+=n.html(l);break}case"link":{i+=n.link(l);break}case"image":{i+=n.image(l);break}case"strong":{i+=n.strong(l);break}case"em":{i+=n.em(l);break}case"codespan":{i+=n.codespan(l);break}case"br":{i+=n.br(l);break}case"del":{i+=n.del(l);break}case"text":{i+=n.text(l);break}default:{const c='Token with "'+l.type+'" type was not found.';if(this.options.silent)return console.error(c),"";throw new Error(c)}}}return i}},na=(Pu=class{constructor(e){ce(this,"options");ce(this,"block");this.options=e||Fe}preprocess(e){return e}postprocess(e){return e}processAllTokens(e){return e}provideLexer(){return this.block?Yt.lex:Yt.lexInline}provideParser(){return this.block?Qt.parse:Qt.parseInline}},ce(Pu,"passThroughHooks",new Set(["preprocess","postprocess","processAllTokens"])),Pu),my=class{constructor(...e){ce(this,"defaults",Wt());ce(this,"options",this.setOptions);ce(this,"parse",this.parseMarkdown(!0));ce(this,"parseInline",this.parseMarkdown(!1));ce(this,"Parser",Qt);ce(this,"Renderer",ta);ce(this,"TextRenderer",yl);ce(this,"Lexer",Yt);ce(this,"Tokenizer",ea);ce(this,"Hooks",na);this.use(...e)}walkTokens(e,t){var i,s;let n=[];for(const o of e)switch(n=n.concat(t.call(this,o)),o.type){case"table":{const a=o;for(const r of a.header)n=n.concat(this.walkTokens(r.tokens,t));for(const r of a.rows)for(const l of r)n=n.concat(this.walkTokens(l.tokens,t));break}case"list":{const a=o;n=n.concat(this.walkTokens(a.items,t));break}default:{const a=o;(s=(i=this.defaults.extensions)==null?void 0:i.childTokens)!=null&&s[a.type]?this.defaults.extensions.childTokens[a.type].forEach(r=>{const l=a[r].flat(1/0);n=n.concat(this.walkTokens(l,t))}):a.tokens&&(n=n.concat(this.walkTokens(a.tokens,t)))}}return n}use(...e){const t=this.defaults.extensions||{renderers:{},childTokens:{}};return e.forEach(n=>{const i={...n};if(i.async=this.defaults.async||i.async||!1,n.extensions&&(n.extensions.forEach(s=>{if(!s.name)throw new Error("extension name required");if("renderer"in s){const o=t.renderers[s.name];o?t.renderers[s.name]=function(...a){let r=s.renderer.apply(this,a);return r===!1&&(r=o.apply(this,a)),r}:t.renderers[s.name]=s.renderer}if("tokenizer"in s){if(!s.level||s.level!=="block"&&s.level!=="inline")throw new Error("extension level must be 'block' or 'inline'");const o=t[s.level];o?o.unshift(s.tokenizer):t[s.level]=[s.tokenizer],s.start&&(s.level==="block"?t.startBlock?t.startBlock.push(s.start):t.startBlock=[s.start]:s.level==="inline"&&(t.startInline?t.startInline.push(s.start):t.startInline=[s.start]))}"childTokens"in s&&s.childTokens&&(t.childTokens[s.name]=s.childTokens)}),i.extensions=t),n.renderer){const s=this.defaults.renderer||new ta(this.defaults);for(const o in n.renderer){if(!(o in s))throw new Error(`renderer '${o}' does not exist`);if(["options","parser"].includes(o))continue;const a=o,r=n.renderer[a],l=s[a];s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d||""}}i.renderer=s}if(n.tokenizer){const s=this.defaults.tokenizer||new ea(this.defaults);for(const o in n.tokenizer){if(!(o in s))throw new Error(`tokenizer '${o}' does not exist`);if(["options","rules","lexer"].includes(o))continue;const a=o,r=n.tokenizer[a],l=s[a];s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d}}i.tokenizer=s}if(n.hooks){const s=this.defaults.hooks||new na;for(const o in n.hooks){if(!(o in s))throw new Error(`hook '${o}' does not exist`);if(["options","block"].includes(o))continue;const a=o,r=n.hooks[a],l=s[a];na.passThroughHooks.has(o)?s[a]=c=>{if(this.defaults.async)return Promise.resolve(r.call(s,c)).then(p=>l.call(s,p));const d=r.call(s,c);return l.call(s,d)}:s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d}}i.hooks=s}if(n.walkTokens){const s=this.defaults.walkTokens,o=n.walkTokens;i.walkTokens=function(a){let r=[];return r.push(o.call(this,a)),s&&(r=r.concat(s.call(this,a))),r}}this.defaults={...this.defaults,...i}}),this}setOptions(e){return this.defaults={...this.defaults,...e},this}lexer(e,t){return Yt.lex(e,t??this.defaults)}parser(e,t){return Qt.parse(e,t??this.defaults)}parseMarkdown(e){return(n,i)=>{const s={...i},o={...this.defaults,...s},a=this.onError(!!o.silent,!!o.async);if(this.defaults.async===!0&&s.async===!1)return a(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));if(typeof n>"u"||n===null)return a(new Error("marked(): input parameter is undefined or null"));if(typeof n!="string")return a(new Error("marked(): input parameter is of type "+Object.prototype.toString.call(n)+", string expected"));o.hooks&&(o.hooks.options=o,o.hooks.block=e);const r=o.hooks?o.hooks.provideLexer():e?Yt.lex:Yt.lexInline,l=o.hooks?o.hooks.provideParser():e?Qt.parse:Qt.parseInline;if(o.async)return Promise.resolve(o.hooks?o.hooks.preprocess(n):n).then(c=>r(c,o)).then(c=>o.hooks?o.hooks.processAllTokens(c):c).then(c=>o.walkTokens?Promise.all(this.walkTokens(c,o.walkTokens)).then(()=>c):c).then(c=>l(c,o)).then(c=>o.hooks?o.hooks.postprocess(c):c).catch(a);try{o.hooks&&(n=o.hooks.preprocess(n));let c=r(n,o);o.hooks&&(c=o.hooks.processAllTokens(c)),o.walkTokens&&this.walkTokens(c,o.walkTokens);let d=l(c,o);return o.hooks&&(d=o.hooks.postprocess(d)),d}catch(c){return a(c)}}}onError(e,t){return n=>{if(n.message+=`
Please report this to https://github.com/markedjs/marked.`,e){const i="<p>An error occurred:</p><pre>"+At(n.message+"",!0)+"</pre>";return t?Promise.resolve(i):i}if(t)return Promise.reject(n);throw n}}},jn=new my;function Z(e,t){return jn.parse(e,t)}Z.options=Z.setOptions=function(e){return jn.setOptions(e),Z.defaults=jn.defaults,Rn(Z.defaults),Z},Z.getDefaults=Wt,Z.defaults=Fe,Z.use=function(...e){return jn.use(...e),Z.defaults=jn.defaults,Rn(Z.defaults),Z},Z.walkTokens=function(e,t){return jn.walkTokens(e,t)},Z.parseInline=jn.parseInline,Z.Parser=Qt,Z.parser=Qt.parse,Z.Renderer=ta,Z.TextRenderer=yl,Z.Lexer=Yt,Z.lexer=Yt.lex,Z.Tokenizer=ea,Z.Hooks=na,Z.parse=Z,Z.options,Z.setOptions,Z.use,Z.walkTokens,Z.parseInline,Qt.parse,Yt.lex;/*! @license DOMPurify 3.3.1 | (c) Cure53 and other contributors | Released under the Apache license 2.0 and Mozilla Public License 2.0 | github.com/cure53/DOMPurify/blob/3.3.1/LICENSE */const{entries:mp,setPrototypeOf:fp,isFrozen:fy,getPrototypeOf:gy,getOwnPropertyDescriptor:hy}=Object;let{freeze:Ge,seal:ut,create:wl}=Object,{apply:kl,construct:$l}=typeof Reflect<"u"&&Reflect;Ge||(Ge=function(t){return t}),ut||(ut=function(t){return t}),kl||(kl=function(t,n){for(var i=arguments.length,s=new Array(i>2?i-2:0),o=2;o<i;o++)s[o-2]=arguments[o];return t.apply(n,s)}),$l||($l=function(t){for(var n=arguments.length,i=new Array(n>1?n-1:0),s=1;s<n;s++)i[s-1]=arguments[s];return new t(...i)});const ia=Ve(Array.prototype.forEach),vy=Ve(Array.prototype.lastIndexOf),gp=Ve(Array.prototype.pop),ws=Ve(Array.prototype.push),by=Ve(Array.prototype.splice),sa=Ve(String.prototype.toLowerCase),_l=Ve(String.prototype.toString),El=Ve(String.prototype.match),ks=Ve(String.prototype.replace),yy=Ve(String.prototype.indexOf),wy=Ve(String.prototype.trim),wt=Ve(Object.prototype.hasOwnProperty),ze=Ve(RegExp.prototype.test),$s=ky(TypeError);function Ve(e){return function(t){t instanceof RegExp&&(t.lastIndex=0);for(var n=arguments.length,i=new Array(n>1?n-1:0),s=1;s<n;s++)i[s-1]=arguments[s];return kl(e,t,i)}}function ky(e){return function(){for(var t=arguments.length,n=new Array(t),i=0;i<t;i++)n[i]=arguments[i];return $l(e,n)}}function z(e,t){let n=arguments.length>2&&arguments[2]!==void 0?arguments[2]:sa;fp&&fp(e,null);let i=t.length;for(;i--;){let s=t[i];if(typeof s=="string"){const o=n(s);o!==s&&(fy(t)||(t[i]=o),s=o)}e[s]=!0}return e}function $y(e){for(let t=0;t<e.length;t++)wt(e,t)||(e[t]=null);return e}function Ct(e){const t=wl(null);for(const[n,i]of mp(e))wt(e,n)&&(Array.isArray(i)?t[n]=$y(i):i&&typeof i=="object"&&i.constructor===Object?t[n]=Ct(i):t[n]=i);return t}function _s(e,t){for(;e!==null;){const i=hy(e,t);if(i){if(i.get)return Ve(i.get);if(typeof i.value=="function")return Ve(i.value)}e=gy(e)}function n(){return null}return n}const hp=Ge(["a","abbr","acronym","address","area","article","aside","audio","b","bdi","bdo","big","blink","blockquote","body","br","button","canvas","caption","center","cite","code","col","colgroup","content","data","datalist","dd","decorator","del","details","dfn","dialog","dir","div","dl","dt","element","em","fieldset","figcaption","figure","font","footer","form","h1","h2","h3","h4","h5","h6","head","header","hgroup","hr","html","i","img","input","ins","kbd","label","legend","li","main","map","mark","marquee","menu","menuitem","meter","nav","nobr","ol","optgroup","option","output","p","picture","pre","progress","q","rp","rt","ruby","s","samp","search","section","select","shadow","slot","small","source","spacer","span","strike","strong","style","sub","summary","sup","table","tbody","td","template","textarea","tfoot","th","thead","time","tr","track","tt","u","ul","var","video","wbr"]),xl=Ge(["svg","a","altglyph","altglyphdef","altglyphitem","animatecolor","animatemotion","animatetransform","circle","clippath","defs","desc","ellipse","enterkeyhint","exportparts","filter","font","g","glyph","glyphref","hkern","image","inputmode","line","lineargradient","marker","mask","metadata","mpath","part","path","pattern","polygon","polyline","radialgradient","rect","stop","style","switch","symbol","text","textpath","title","tref","tspan","view","vkern"]),Il=Ge(["feBlend","feColorMatrix","feComponentTransfer","feComposite","feConvolveMatrix","feDiffuseLighting","feDisplacementMap","feDistantLight","feDropShadow","feFlood","feFuncA","feFuncB","feFuncG","feFuncR","feGaussianBlur","feImage","feMerge","feMergeNode","feMorphology","feOffset","fePointLight","feSpecularLighting","feSpotLight","feTile","feTurbulence"]),_y=Ge(["animate","color-profile","cursor","discard","font-face","font-face-format","font-face-name","font-face-src","font-face-uri","foreignobject","hatch","hatchpath","mesh","meshgradient","meshpatch","meshrow","missing-glyph","script","set","solidcolor","unknown","use"]),Sl=Ge(["math","menclose","merror","mfenced","mfrac","mglyph","mi","mlabeledtr","mmultiscripts","mn","mo","mover","mpadded","mphantom","mroot","mrow","ms","mspace","msqrt","mstyle","msub","msup","msubsup","mtable","mtd","mtext","mtr","munder","munderover","mprescripts"]),Ey=Ge(["maction","maligngroup","malignmark","mlongdiv","mscarries","mscarry","msgroup","mstack","msline","msrow","semantics","annotation","annotation-xml","mprescripts","none"]),vp=Ge(["#text"]),bp=Ge(["accept","action","align","alt","autocapitalize","autocomplete","autopictureinpicture","autoplay","background","bgcolor","border","capture","cellpadding","cellspacing","checked","cite","class","clear","color","cols","colspan","controls","controlslist","coords","crossorigin","datetime","decoding","default","dir","disabled","disablepictureinpicture","disableremoteplayback","download","draggable","enctype","enterkeyhint","exportparts","face","for","headers","height","hidden","high","href","hreflang","id","inert","inputmode","integrity","ismap","kind","label","lang","list","loading","loop","low","max","maxlength","media","method","min","minlength","multiple","muted","name","nonce","noshade","novalidate","nowrap","open","optimum","part","pattern","placeholder","playsinline","popover","popovertarget","popovertargetaction","poster","preload","pubdate","radiogroup","readonly","rel","required","rev","reversed","role","rows","rowspan","spellcheck","scope","selected","shape","size","sizes","slot","span","srclang","start","src","srcset","step","style","summary","tabindex","title","translate","type","usemap","valign","value","width","wrap","xmlns","slot"]),Tl=Ge(["accent-height","accumulate","additive","alignment-baseline","amplitude","ascent","attributename","attributetype","azimuth","basefrequency","baseline-shift","begin","bias","by","class","clip","clippathunits","clip-path","clip-rule","color","color-interpolation","color-interpolation-filters","color-profile","color-rendering","cx","cy","d","dx","dy","diffuseconstant","direction","display","divisor","dur","edgemode","elevation","end","exponent","fill","fill-opacity","fill-rule","filter","filterunits","flood-color","flood-opacity","font-family","font-size","font-size-adjust","font-stretch","font-style","font-variant","font-weight","fx","fy","g1","g2","glyph-name","glyphref","gradientunits","gradienttransform","height","href","id","image-rendering","in","in2","intercept","k","k1","k2","k3","k4","kerning","keypoints","keysplines","keytimes","lang","lengthadjust","letter-spacing","kernelmatrix","kernelunitlength","lighting-color","local","marker-end","marker-mid","marker-start","markerheight","markerunits","markerwidth","maskcontentunits","maskunits","max","mask","mask-type","media","method","mode","min","name","numoctaves","offset","operator","opacity","order","orient","orientation","origin","overflow","paint-order","path","pathlength","patterncontentunits","patterntransform","patternunits","points","preservealpha","preserveaspectratio","primitiveunits","r","rx","ry","radius","refx","refy","repeatcount","repeatdur","restart","result","rotate","scale","seed","shape-rendering","slope","specularconstant","specularexponent","spreadmethod","startoffset","stddeviation","stitchtiles","stop-color","stop-opacity","stroke-dasharray","stroke-dashoffset","stroke-linecap","stroke-linejoin","stroke-miterlimit","stroke-opacity","stroke","stroke-width","style","surfacescale","systemlanguage","tabindex","tablevalues","targetx","targety","transform","transform-origin","text-anchor","text-decoration","text-rendering","textlength","type","u1","u2","unicode","values","viewbox","visibility","version","vert-adv-y","vert-origin-x","vert-origin-y","width","word-spacing","wrap","writing-mode","xchannelselector","ychannelselector","x","x1","x2","xmlns","y","y1","y2","z","zoomandpan"]),yp=Ge(["accent","accentunder","align","bevelled","close","columnsalign","columnlines","columnspan","denomalign","depth","dir","display","displaystyle","encoding","fence","frame","height","href","id","largeop","length","linethickness","lspace","lquote","mathbackground","mathcolor","mathsize","mathvariant","maxsize","minsize","movablelimits","notation","numalign","open","rowalign","rowlines","rowspacing","rowspan","rspace","rquote","scriptlevel","scriptminsize","scriptsizemultiplier","selection","separator","separators","stretchy","subscriptshift","supscriptshift","symmetric","voffset","width","xmlns"]),oa=Ge(["xlink:href","xml:id","xlink:title","xml:space","xmlns:xlink"]),xy=ut(/\{\{[\w\W]*|[\w\W]*\}\}/gm),Iy=ut(/<%[\w\W]*|[\w\W]*%>/gm),Sy=ut(/\$\{[\w\W]*/gm),Ty=ut(/^data-[\-\w.\u00B7-\uFFFF]+$/),Ly=ut(/^aria-[\-\w]+$/),wp=ut(/^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i),Ay=ut(/^(?:\w+script|data):/i),Cy=ut(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g),kp=ut(/^html$/i),By=ut(/^[a-z][.\w]*(-[.\w]+)+$/i);var $p=Object.freeze({__proto__:null,ARIA_ATTR:Ly,ATTR_WHITESPACE:Cy,CUSTOM_ELEMENT:By,DATA_ATTR:Ty,DOCTYPE_NAME:kp,ERB_EXPR:Iy,IS_ALLOWED_URI:wp,IS_SCRIPT_OR_DATA:Ay,MUSTACHE_EXPR:xy,TMPLIT_EXPR:Sy});const Es={element:1,text:3,progressingInstruction:7,comment:8,document:9},Dy=function(){return typeof window>"u"?null:window},My=function(t,n){if(typeof t!="object"||typeof t.createPolicy!="function")return null;let i=null;const s="data-tt-policy-suffix";n&&n.hasAttribute(s)&&(i=n.getAttribute(s));const o="dompurify"+(i?"#"+i:"");try{return t.createPolicy(o,{createHTML(a){return a},createScriptURL(a){return a}})}catch{return console.warn("TrustedTypes policy "+o+" could not be created."),null}},_p=function(){return{afterSanitizeAttributes:[],afterSanitizeElements:[],afterSanitizeShadowDOM:[],beforeSanitizeAttributes:[],beforeSanitizeElements:[],beforeSanitizeShadowDOM:[],uponSanitizeAttribute:[],uponSanitizeElement:[],uponSanitizeShadowNode:[]}};function Ep(){let e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:Dy();const t=P=>Ep(P);if(t.version="3.3.1",t.removed=[],!e||!e.document||e.document.nodeType!==Es.document||!e.Element)return t.isSupported=!1,t;let{document:n}=e;const i=n,s=i.currentScript,{DocumentFragment:o,HTMLTemplateElement:a,Node:r,Element:l,NodeFilter:c,NamedNodeMap:d=e.NamedNodeMap||e.MozNamedAttrMap,HTMLFormElement:p,DOMParser:f,trustedTypes:g}=e,b=l.prototype,w=_s(b,"cloneNode"),E=_s(b,"remove"),k=_s(b,"nextSibling"),y=_s(b,"childNodes"),_=_s(b,"parentNode");if(typeof a=="function"){const P=n.createElement("template");P.content&&P.content.ownerDocument&&(n=P.content.ownerDocument)}let L,O="";const{implementation:F,createNodeIterator:R,createDocumentFragment:ee,getElementsByTagName:W}=n,{importNode:S}=i;let U=_p();t.isSupported=typeof mp=="function"&&typeof _=="function"&&F&&F.createHTMLDocument!==void 0;const{MUSTACHE_EXPR:x,ERB_EXPR:D,TMPLIT_EXPR:j,DATA_ATTR:me,ARIA_ATTR:ve,IS_SCRIPT_OR_DATA:Se,ATTR_WHITESPACE:zt,CUSTOM_ELEMENT:B}=$p;let{IS_ALLOWED_URI:he}=$p,te=null;const ae=z({},[...hp,...xl,...Il,...Sl,...vp]);let _e=null;const ub=z({},[...bp,...Tl,...yp,...oa]);let be=Object.seal(wl(null,{tagNameCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},attributeNameCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},allowCustomizedBuiltInElements:{writable:!0,configurable:!1,enumerable:!0,value:!1}})),Ko=null,qu=null;const cs=Object.seal(wl(null,{tagCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},attributeCheck:{writable:!0,configurable:!1,enumerable:!0,value:null}}));let pb=!0,Nu=!0,mb=!1,fb=!0,ds=!1,sl=!0,ci=!1,Ou=!1,Hu=!1,us=!1,ol=!1,al=!1,gb=!0,hb=!1;const vL="user-content-";let Fu=!0,Wo=!1,ps={},Vt=null;const Uu=z({},["annotation-xml","audio","colgroup","desc","foreignobject","head","iframe","math","mi","mn","mo","ms","mtext","noembed","noframes","noscript","plaintext","script","style","svg","template","thead","title","video","xmp"]);let vb=null;const bb=z({},["audio","video","img","source","image","track"]);let Gu=null;const yb=z({},["alt","class","for","id","label","name","pattern","placeholder","role","summary","title","value","style","xmlns"]),rl="http://www.w3.org/1998/Math/MathML",ll="http://www.w3.org/2000/svg",un="http://www.w3.org/1999/xhtml";let ms=un,zu=!1,Vu=null;const bL=z({},[rl,ll,un],_l);let cl=z({},["mi","mo","mn","ms","mtext"]),dl=z({},["annotation-xml"]);const yL=z({},["title","style","font","a","script"]);let Yo=null;const wL=["application/xhtml+xml","text/html"],kL="text/html";let Te=null,fs=null;const $L=n.createElement("form"),wb=function(v){return v instanceof RegExp||v instanceof Function},Ku=function(){let v=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};if(!(fs&&fs===v)){if((!v||typeof v!="object")&&(v={}),v=Ct(v),Yo=wL.indexOf(v.PARSER_MEDIA_TYPE)===-1?kL:v.PARSER_MEDIA_TYPE,Te=Yo==="application/xhtml+xml"?_l:sa,te=wt(v,"ALLOWED_TAGS")?z({},v.ALLOWED_TAGS,Te):ae,_e=wt(v,"ALLOWED_ATTR")?z({},v.ALLOWED_ATTR,Te):ub,Vu=wt(v,"ALLOWED_NAMESPACES")?z({},v.ALLOWED_NAMESPACES,_l):bL,Gu=wt(v,"ADD_URI_SAFE_ATTR")?z(Ct(yb),v.ADD_URI_SAFE_ATTR,Te):yb,vb=wt(v,"ADD_DATA_URI_TAGS")?z(Ct(bb),v.ADD_DATA_URI_TAGS,Te):bb,Vt=wt(v,"FORBID_CONTENTS")?z({},v.FORBID_CONTENTS,Te):Uu,Ko=wt(v,"FORBID_TAGS")?z({},v.FORBID_TAGS,Te):Ct({}),qu=wt(v,"FORBID_ATTR")?z({},v.FORBID_ATTR,Te):Ct({}),ps=wt(v,"USE_PROFILES")?v.USE_PROFILES:!1,pb=v.ALLOW_ARIA_ATTR!==!1,Nu=v.ALLOW_DATA_ATTR!==!1,mb=v.ALLOW_UNKNOWN_PROTOCOLS||!1,fb=v.ALLOW_SELF_CLOSE_IN_ATTR!==!1,ds=v.SAFE_FOR_TEMPLATES||!1,sl=v.SAFE_FOR_XML!==!1,ci=v.WHOLE_DOCUMENT||!1,us=v.RETURN_DOM||!1,ol=v.RETURN_DOM_FRAGMENT||!1,al=v.RETURN_TRUSTED_TYPE||!1,Hu=v.FORCE_BODY||!1,gb=v.SANITIZE_DOM!==!1,hb=v.SANITIZE_NAMED_PROPS||!1,Fu=v.KEEP_CONTENT!==!1,Wo=v.IN_PLACE||!1,he=v.ALLOWED_URI_REGEXP||wp,ms=v.NAMESPACE||un,cl=v.MATHML_TEXT_INTEGRATION_POINTS||cl,dl=v.HTML_INTEGRATION_POINTS||dl,be=v.CUSTOM_ELEMENT_HANDLING||{},v.CUSTOM_ELEMENT_HANDLING&&wb(v.CUSTOM_ELEMENT_HANDLING.tagNameCheck)&&(be.tagNameCheck=v.CUSTOM_ELEMENT_HANDLING.tagNameCheck),v.CUSTOM_ELEMENT_HANDLING&&wb(v.CUSTOM_ELEMENT_HANDLING.attributeNameCheck)&&(be.attributeNameCheck=v.CUSTOM_ELEMENT_HANDLING.attributeNameCheck),v.CUSTOM_ELEMENT_HANDLING&&typeof v.CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements=="boolean"&&(be.allowCustomizedBuiltInElements=v.CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements),ds&&(Nu=!1),ol&&(us=!0),ps&&(te=z({},vp),_e=[],ps.html===!0&&(z(te,hp),z(_e,bp)),ps.svg===!0&&(z(te,xl),z(_e,Tl),z(_e,oa)),ps.svgFilters===!0&&(z(te,Il),z(_e,Tl),z(_e,oa)),ps.mathMl===!0&&(z(te,Sl),z(_e,yp),z(_e,oa))),v.ADD_TAGS&&(typeof v.ADD_TAGS=="function"?cs.tagCheck=v.ADD_TAGS:(te===ae&&(te=Ct(te)),z(te,v.ADD_TAGS,Te))),v.ADD_ATTR&&(typeof v.ADD_ATTR=="function"?cs.attributeCheck=v.ADD_ATTR:(_e===ub&&(_e=Ct(_e)),z(_e,v.ADD_ATTR,Te))),v.ADD_URI_SAFE_ATTR&&z(Gu,v.ADD_URI_SAFE_ATTR,Te),v.FORBID_CONTENTS&&(Vt===Uu&&(Vt=Ct(Vt)),z(Vt,v.FORBID_CONTENTS,Te)),v.ADD_FORBID_CONTENTS&&(Vt===Uu&&(Vt=Ct(Vt)),z(Vt,v.ADD_FORBID_CONTENTS,Te)),Fu&&(te["#text"]=!0),ci&&z(te,["html","head","body"]),te.table&&(z(te,["tbody"]),delete Ko.tbody),v.TRUSTED_TYPES_POLICY){if(typeof v.TRUSTED_TYPES_POLICY.createHTML!="function")throw $s('TRUSTED_TYPES_POLICY configuration option must provide a "createHTML" hook.');if(typeof v.TRUSTED_TYPES_POLICY.createScriptURL!="function")throw $s('TRUSTED_TYPES_POLICY configuration option must provide a "createScriptURL" hook.');L=v.TRUSTED_TYPES_POLICY,O=L.createHTML("")}else L===void 0&&(L=My(g,s)),L!==null&&typeof O=="string"&&(O=L.createHTML(""));Ge&&Ge(v),fs=v}},kb=z({},[...xl,...Il,..._y]),$b=z({},[...Sl,...Ey]),_L=function(v){let T=_(v);(!T||!T.tagName)&&(T={namespaceURI:ms,tagName:"template"});const M=sa(v.tagName),fe=sa(T.tagName);return Vu[v.namespaceURI]?v.namespaceURI===ll?T.namespaceURI===un?M==="svg":T.namespaceURI===rl?M==="svg"&&(fe==="annotation-xml"||cl[fe]):!!kb[M]:v.namespaceURI===rl?T.namespaceURI===un?M==="math":T.namespaceURI===ll?M==="math"&&dl[fe]:!!$b[M]:v.namespaceURI===un?T.namespaceURI===ll&&!dl[fe]||T.namespaceURI===rl&&!cl[fe]?!1:!$b[M]&&(yL[M]||!kb[M]):!!(Yo==="application/xhtml+xml"&&Vu[v.namespaceURI]):!1},Kt=function(v){ws(t.removed,{element:v});try{_(v).removeChild(v)}catch{E(v)}},di=function(v,T){try{ws(t.removed,{attribute:T.getAttributeNode(v),from:T})}catch{ws(t.removed,{attribute:null,from:T})}if(T.removeAttribute(v),v==="is")if(us||ol)try{Kt(T)}catch{}else try{T.setAttribute(v,"")}catch{}},_b=function(v){let T=null,M=null;if(Hu)v="<remove></remove>"+v;else{const Ee=El(v,/^[\r\n\t ]+/);M=Ee&&Ee[0]}Yo==="application/xhtml+xml"&&ms===un&&(v='<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>'+v+"</body></html>");const fe=L?L.createHTML(v):v;if(ms===un)try{T=new f().parseFromString(fe,Yo)}catch{}if(!T||!T.documentElement){T=F.createDocument(ms,"template",null);try{T.documentElement.innerHTML=zu?O:fe}catch{}}const He=T.body||T.documentElement;return v&&M&&He.insertBefore(n.createTextNode(M),He.childNodes[0]||null),ms===un?W.call(T,ci?"html":"body")[0]:ci?T.documentElement:He},Eb=function(v){return R.call(v.ownerDocument||v,v,c.SHOW_ELEMENT|c.SHOW_COMMENT|c.SHOW_TEXT|c.SHOW_PROCESSING_INSTRUCTION|c.SHOW_CDATA_SECTION,null)},Wu=function(v){return v instanceof p&&(typeof v.nodeName!="string"||typeof v.textContent!="string"||typeof v.removeChild!="function"||!(v.attributes instanceof d)||typeof v.removeAttribute!="function"||typeof v.setAttribute!="function"||typeof v.namespaceURI!="string"||typeof v.insertBefore!="function"||typeof v.hasChildNodes!="function")},xb=function(v){return typeof r=="function"&&v instanceof r};function pn(P,v,T){ia(P,M=>{M.call(t,v,T,fs)})}const Ib=function(v){let T=null;if(pn(U.beforeSanitizeElements,v,null),Wu(v))return Kt(v),!0;const M=Te(v.nodeName);if(pn(U.uponSanitizeElement,v,{tagName:M,allowedTags:te}),sl&&v.hasChildNodes()&&!xb(v.firstElementChild)&&ze(/<[/\w!]/g,v.innerHTML)&&ze(/<[/\w!]/g,v.textContent)||v.nodeType===Es.progressingInstruction||sl&&v.nodeType===Es.comment&&ze(/<[/\w]/g,v.data))return Kt(v),!0;if(!(cs.tagCheck instanceof Function&&cs.tagCheck(M))&&(!te[M]||Ko[M])){if(!Ko[M]&&Tb(M)&&(be.tagNameCheck instanceof RegExp&&ze(be.tagNameCheck,M)||be.tagNameCheck instanceof Function&&be.tagNameCheck(M)))return!1;if(Fu&&!Vt[M]){const fe=_(v)||v.parentNode,He=y(v)||v.childNodes;if(He&&fe){const Ee=He.length;for(let lt=Ee-1;lt>=0;--lt){const mn=w(He[lt],!0);mn.__removalCount=(v.__removalCount||0)+1,fe.insertBefore(mn,k(v))}}}return Kt(v),!0}return v instanceof l&&!_L(v)||(M==="noscript"||M==="noembed"||M==="noframes")&&ze(/<\/no(script|embed|frames)/i,v.innerHTML)?(Kt(v),!0):(ds&&v.nodeType===Es.text&&(T=v.textContent,ia([x,D,j],fe=>{T=ks(T,fe," ")}),v.textContent!==T&&(ws(t.removed,{element:v.cloneNode()}),v.textContent=T)),pn(U.afterSanitizeElements,v,null),!1)},Sb=function(v,T,M){if(gb&&(T==="id"||T==="name")&&(M in n||M in $L))return!1;if(!(Nu&&!qu[T]&&ze(me,T))){if(!(pb&&ze(ve,T))){if(!(cs.attributeCheck instanceof Function&&cs.attributeCheck(T,v))){if(!_e[T]||qu[T]){if(!(Tb(v)&&(be.tagNameCheck instanceof RegExp&&ze(be.tagNameCheck,v)||be.tagNameCheck instanceof Function&&be.tagNameCheck(v))&&(be.attributeNameCheck instanceof RegExp&&ze(be.attributeNameCheck,T)||be.attributeNameCheck instanceof Function&&be.attributeNameCheck(T,v))||T==="is"&&be.allowCustomizedBuiltInElements&&(be.tagNameCheck instanceof RegExp&&ze(be.tagNameCheck,M)||be.tagNameCheck instanceof Function&&be.tagNameCheck(M))))return!1}else if(!Gu[T]){if(!ze(he,ks(M,zt,""))){if(!((T==="src"||T==="xlink:href"||T==="href")&&v!=="script"&&yy(M,"data:")===0&&vb[v])){if(!(mb&&!ze(Se,ks(M,zt,"")))){if(M)return!1}}}}}}}return!0},Tb=function(v){return v!=="annotation-xml"&&El(v,B)},Lb=function(v){pn(U.beforeSanitizeAttributes,v,null);const{attributes:T}=v;if(!T||Wu(v))return;const M={attrName:"",attrValue:"",keepAttr:!0,allowedAttributes:_e,forceKeepAttr:void 0};let fe=T.length;for(;fe--;){const He=T[fe],{name:Ee,namespaceURI:lt,value:mn}=He,gs=Te(Ee),Yu=mn;let Pe=Ee==="value"?Yu:wy(Yu);if(M.attrName=gs,M.attrValue=Pe,M.keepAttr=!0,M.forceKeepAttr=void 0,pn(U.uponSanitizeAttribute,v,M),Pe=M.attrValue,hb&&(gs==="id"||gs==="name")&&(di(Ee,v),Pe=vL+Pe),sl&&ze(/((--!?|])>)|<\/(style|title|textarea)/i,Pe)){di(Ee,v);continue}if(gs==="attributename"&&El(Pe,"href")){di(Ee,v);continue}if(M.forceKeepAttr)continue;if(!M.keepAttr){di(Ee,v);continue}if(!fb&&ze(/\/>/i,Pe)){di(Ee,v);continue}ds&&ia([x,D,j],Cb=>{Pe=ks(Pe,Cb," ")});const Ab=Te(v.nodeName);if(!Sb(Ab,gs,Pe)){di(Ee,v);continue}if(L&&typeof g=="object"&&typeof g.getAttributeType=="function"&&!lt)switch(g.getAttributeType(Ab,gs)){case"TrustedHTML":{Pe=L.createHTML(Pe);break}case"TrustedScriptURL":{Pe=L.createScriptURL(Pe);break}}if(Pe!==Yu)try{lt?v.setAttributeNS(lt,Ee,Pe):v.setAttribute(Ee,Pe),Wu(v)?Kt(v):gp(t.removed)}catch{di(Ee,v)}}pn(U.afterSanitizeAttributes,v,null)},EL=function P(v){let T=null;const M=Eb(v);for(pn(U.beforeSanitizeShadowDOM,v,null);T=M.nextNode();)pn(U.uponSanitizeShadowNode,T,null),Ib(T),Lb(T),T.content instanceof o&&P(T.content);pn(U.afterSanitizeShadowDOM,v,null)};return t.sanitize=function(P){let v=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},T=null,M=null,fe=null,He=null;if(zu=!P,zu&&(P="<!-->"),typeof P!="string"&&!xb(P))if(typeof P.toString=="function"){if(P=P.toString(),typeof P!="string")throw $s("dirty is not a string, aborting")}else throw $s("toString is not a function");if(!t.isSupported)return P;if(Ou||Ku(v),t.removed=[],typeof P=="string"&&(Wo=!1),Wo){if(P.nodeName){const mn=Te(P.nodeName);if(!te[mn]||Ko[mn])throw $s("root node is forbidden and cannot be sanitized in-place")}}else if(P instanceof r)T=_b("<!---->"),M=T.ownerDocument.importNode(P,!0),M.nodeType===Es.element&&M.nodeName==="BODY"||M.nodeName==="HTML"?T=M:T.appendChild(M);else{if(!us&&!ds&&!ci&&P.indexOf("<")===-1)return L&&al?L.createHTML(P):P;if(T=_b(P),!T)return us?null:al?O:""}T&&Hu&&Kt(T.firstChild);const Ee=Eb(Wo?P:T);for(;fe=Ee.nextNode();)Ib(fe),Lb(fe),fe.content instanceof o&&EL(fe.content);if(Wo)return P;if(us){if(ol)for(He=ee.call(T.ownerDocument);T.firstChild;)He.appendChild(T.firstChild);else He=T;return(_e.shadowroot||_e.shadowrootmode)&&(He=S.call(i,He,!0)),He}let lt=ci?T.outerHTML:T.innerHTML;return ci&&te["!doctype"]&&T.ownerDocument&&T.ownerDocument.doctype&&T.ownerDocument.doctype.name&&ze(kp,T.ownerDocument.doctype.name)&&(lt="<!DOCTYPE "+T.ownerDocument.doctype.name+`>
`+lt),ds&&ia([x,D,j],mn=>{lt=ks(lt,mn," ")}),L&&al?L.createHTML(lt):lt},t.setConfig=function(){let P=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};Ku(P),Ou=!0},t.clearConfig=function(){fs=null,Ou=!1},t.isValidAttribute=function(P,v,T){fs||Ku({});const M=Te(P),fe=Te(v);return Sb(M,fe,T)},t.addHook=function(P,v){typeof v=="function"&&ws(U[P],v)},t.removeHook=function(P,v){if(v!==void 0){const T=vy(U[P],v);return T===-1?void 0:by(U[P],T,1)[0]}return gp(U[P])},t.removeHooks=function(P){U[P]=[]},t.removeAllHooks=function(){U=_p()},t}var aa=Ep();const Ll="chaotic_";function tt(e){try{return localStorage.getItem(Ll+e)}catch{return null}}function pt(e,t){try{localStorage.setItem(Ll+e,t)}catch{}}function Bt(e){try{localStorage.removeItem(Ll+e)}catch{}}function Al(){return tt("token")}function Ry(e){e?pt("token",e):Bt("token")}function jy(){return tt("theme")}function Py(e){pt("theme",e)}function xp(){return tt("last_project")}function Cl(e){pt("last_project",e)}function qy(){return tt("onboarding_complete")==="true"}function Ny(){pt("onboarding_complete","true")}function Oy(){Bt("onboarding_complete")}function Hy(e){return e?tt(`issues_filters_${e}`):null}function Fy(e,t){e&&(t?pt(`issues_filters_${e}`,t):Bt(`issues_filters_${e}`))}function Ip(e){return tt(`comment_draft_${e}`)}function ra(e,t){t?pt(`comment_draft_${e}`,t):Bt(`comment_draft_${e}`)}function Sp(e){try{const t=JSON.parse(e);return t&&typeof t=="object"&&typeof t.draft=="string"?t:null}catch{return null}}function ui(e){const t=tt(`description_draft_${e}`);if(!t)return null;const n=Sp(t);return n?n.draft:t}function Tp(e){const t=tt(`description_draft_${e}`);if(!t)return null;const n=Sp(t);return n&&typeof n.basedOn=="string"?n.basedOn:null}function fn(e,t,n=""){t?pt(`description_draft_${e}`,JSON.stringify({draft:t,basedOn:n})):Bt(`description_draft_${e}`)}function Lp(e){try{const t=JSON.parse(e);return t&&typeof t=="object"&&t.draft&&typeof t.draft=="object"?t:null}catch{return null}}function Ap(e){var n;const t=tt(`document_draft_${e}`);return t?((n=Lp(t))==null?void 0:n.draft)??null:null}function Uy(e){const t=tt(`document_draft_${e}`);if(!t)return null;const n=Lp(t);return n&&n.basedOn&&typeof n.basedOn=="object"?n.basedOn:null}function la(e,t,n=null){t&&(t.title||t.content||t.icon)?pt(`document_draft_${e}`,JSON.stringify({draft:t,basedOn:n})):Bt(`document_draft_${e}`)}function Gy(){return{title:tt("create_issue_title"),description:tt("create_issue_description")}}function Cp(e,t){e?pt("create_issue_title",e):Bt("create_issue_title"),t?pt("create_issue_description",t):Bt("create_issue_description")}function zy(){Bt("create_issue_title"),Bt("create_issue_description")}function Vy(){return tt("doc_view_mode")}function Ky(e){pt("doc_view_mode",e)}function Wy(){return tt("composer_mode")==="markdown"?"markdown":"rich"}function Bp(e){pt("composer_mode",e==="markdown"?"markdown":"rich")}const Yy="chaotic-boot-cache",Bl="snapshot",Dl="last",Dp=1,Qy=336*60*60*1e3,Zy=250;let Pn=null;function Xy(){return Pn||(Pn=new Promise((e,t)=>{var i;let n;try{n=(i=globalThis.indexedDB)==null?void 0:i.open(Yy,1)}catch(s){t(s);return}if(!n){t(new Error("IndexedDB unavailable"));return}n.onupgradeneeded=()=>n.result.createObjectStore(Bl),n.onsuccess=()=>{const s=n.result;s.onversionchange=()=>{s.close(),Pn=null},e(s)},n.onerror=()=>t(n.error),n.onblocked=()=>t(new Error("IndexedDB blocked"))}),Pn.catch(()=>{Pn=null}),Pn)}function Ml(e,t){return Xy().then(n=>new Promise((i,s)=>{const o=n.transaction(Bl,e),a=t(o.objectStore(Bl));o.oncomplete=()=>i(a==null?void 0:a.result),o.onerror=()=>s(o.error),o.onabort=()=>s(o.error)}))}function Mp(e){var t;try{const n=String(e).split(".")[1];if(!n)return null;const i=atob(n.replace(/-/g,"+").replace(/_/g,"/")),s=(t=JSON.parse(i))==null?void 0:t.sub;return typeof s=="string"&&s?s:null}catch{return null}}function Jy(e){if(!e)return Promise.resolve(null);const t=Ml("readonly",i=>i.get(Dl)).then(i=>!i||i.version!==Dp||i.userId!==e||!(Date.now()-i.savedAt<Qy)?null:i).catch(()=>null),n=new Promise(i=>setTimeout(()=>i(null),Zy));return Promise.race([t,n])}function ew(e,t){if(!e)return Promise.resolve();const n={...t,version:Dp,userId:e,savedAt:Date.now()};return Ml("readwrite",i=>i.put(n,Dl)).then(()=>{},()=>{})}function Rl(){return Ml("readwrite",e=>e.delete(Dl)).then(()=>{},()=>{})}const xs=/^[0-9a-f-]{36}$/,tw=/^\/api\/attachments\/([0-9a-f-]{36})\/content$/;function Rp(e){if(typeof e!="string"||e==="")return null;const t=window.location.origin;let n;try{n=new URL(e,t)}catch{return null}if(n.origin!==t||n.search!==""||n.hash!==""||n.username||n.password)return null;const i=tw.exec(n.pathname);return i?i[1]:null}function nw(e){for(const t of e.querySelectorAll("img[src]")){const n=Rp(t.getAttribute("src"));n&&(t.removeAttribute("src"),t.removeAttribute("srcset"),t.setAttribute("data-attachment-id",n),t.classList.add("attachment-inline"),!t.closest("a[href]")&&(t.setAttribute("data-action","open-attachment"),t.setAttribute("tabindex","0"),t.setAttribute("role","button"),t.setAttribute("aria-label",`View ${t.getAttribute("alt")||"image"}`)))}for(const t of e.querySelectorAll("a[href]")){const n=Rp(t.getAttribute("href"));n&&(t.setAttribute("data-attachment-ref",n),t.setAttribute("data-action","open-attachment"),t.classList.add("attachment-link"))}}const jp="/api";class iw{constructor(){this.token=Al()}setToken(t){this.token=t,Ry(t)}getToken(){return this.token}async request(t,n,i=null,{headers:s=null}={}){const o={"Content-Type":"application/json","X-Chaotic-Interactive":"1"};this.token&&(o.Authorization=`Bearer ${this.token}`),s&&Object.assign(o,s);const a={method:t,headers:o},r=typeof Blob<"u"&&i instanceof Blob;r&&(o["Content-Type"]=i.type||"application/octet-stream"),i&&(t==="POST"||t==="PATCH"||t==="PUT")&&(a.body=r?i:JSON.stringify(i));let l;try{l=await fetch(`${jp}${n}`,a)}catch(d){const p=new Error("Network error - check your connection");throw p.isNetworkError=!0,p.cause=d,p}if(l.status===204)return null;let c;try{c=await l.json()}catch{const d=l.headers.get("content-type")||"unknown";throw l.ok?new Error(`Invalid response from server (expected JSON, got ${d})`):new Error(`Request failed (${l.status})`)}if(!l.ok){let d;typeof c.detail=="string"?d=c.detail:c.detail&&typeof c.detail=="object"&&c.detail.message?d=c.detail.message:d="An error occurred";const p=new Error(d);throw p.status=l.status,p.detail=c.detail,p}return c}async signup(t,n,i){return this.request("POST","/auth/signup",{name:t,email:n,password:i})}async login(t,n){const i=await this.request("POST","/auth/login",{email:t,password:n,client:"web"});return this.setToken(i.access_token),i}async getMe(){return this.request("GET","/auth/me")}async requestEmailVerification(){return this.request("POST","/auth/email-verification")}async confirmEmailVerification(t){return this.request("POST","/auth/email-verification/confirm",{code:t})}async changePassword(t,n){return this.request("POST","/auth/password",{current_password:t,new_password:n})}async getOAuthRequest(t){return this.request("GET",`/oauth/requests/${encodeURIComponent(t)}`)}async approveOAuthRequest(t,n){return this.request("POST",`/oauth/requests/${encodeURIComponent(t)}/approve`,n)}async denyOAuthRequest(t){return this.request("POST",`/oauth/requests/${encodeURIComponent(t)}/deny`,{})}logout(){this.setToken(null),Rl()}async getUser(t){return this.request("GET",`/users/${t}`)}async updateMe(t){return this.request("PATCH","/users/me",t)}async uploadAvatar(t){return this.request("PUT","/users/me/avatar",t)}async deleteAvatar(){return this.request("DELETE","/users/me/avatar")}async uploadAgentAvatar(t,n){return this.request("PUT",`/agents/${t}/avatar`,n)}async deleteAgentAvatar(t){return this.request("DELETE",`/agents/${t}/avatar`)}async createTeam(t){return this.request("POST","/teams",t)}async getMyTeams(){return this.request("GET","/teams")}async getTeam(t){return this.request("GET",`/teams/${t}`)}async updateTeam(t,n){return this.request("PATCH",`/teams/${t}`,n)}async deleteTeam(t){return this.request("DELETE",`/teams/${t}`)}async getTeamMembers(t){return this.request("GET",`/teams/${t}/members`)}async updateMemberRole(t,n,i){return this.request("PATCH",`/teams/${t}/members/${n}`,{role:i})}async removeMember(t,n){return this.request("DELETE",`/teams/${t}/members/${n}`)}async createInvitation(t,n,i="member"){return this.request("POST",`/teams/${t}/invitations`,{email:n,role:i})}async getTeamInvitations(t){return this.request("GET",`/teams/${t}/invitations`)}async getInvitation(t){return this.request("GET",`/teams/invitations/${encodeURIComponent(t)}`)}async acceptInvitation(t,n){const i=`/teams/invitations/${encodeURIComponent(t)}/accept`;return n===void 0?this.request("POST",i):this.request("POST",i,{code:n})}async deleteInvitation(t,n){return this.request("DELETE",`/teams/${t}/invitations/${n}`)}async issueInvitationVerificationCode(t,n){return this.request("POST",`/teams/${t}/invitations/${encodeURIComponent(n)}/verification-code`)}async createProject(t,n){return this.request("POST",`/teams/${t}/projects`,n)}async getProjects(t){return this.request("GET",`/teams/${t}/projects`)}async getProject(t){return this.request("GET",`/projects/${t}`)}async updateProject(t,n){return this.request("PATCH",`/projects/${t}`,n)}async deleteProject(t){return this.request("DELETE",`/projects/${t}`)}async createIssue(t,n){return this.request("POST",`/projects/${t}/issues`,n)}async getIssues(t={}){const n=new URLSearchParams;return Object.entries(t).forEach(([i,s])=>{s==null||s===""||(Array.isArray(s)?s.forEach(o=>n.append(i,o)):n.append(i,s))}),this.request("GET",`/issues?${n.toString()}`)}async queryIssues({projectId:t=null,teamId:n=null,where:i=null,filter:s=null,order:o=null,skip:a=0,limit:r=100}={}){let l;if(t)l=`/projects/${encodeURIComponent(t)}/issues/query`;else if(n)l=`/teams/${encodeURIComponent(n)}/issues/query`;else throw new Error("queryIssues needs a projectId or a teamId");const c=new URLSearchParams;return i!=null&&i!==""&&c.set("where",i),s&&c.set("filter",typeof s=="string"?s:JSON.stringify(s)),o&&c.set("order",o),c.set("skip",String(a)),c.set("limit",String(r)),this.request("GET",`${l}?${c.toString()}`)}async searchIssues(t,n,i=null,s=0,o=50){let a=`/issues/search?team_id=${t}&q=${encodeURIComponent(n)}&skip=${s}&limit=${o}`;return i&&(a+=`&project_id=${i}`),this.request("GET",a)}async getTeamIssues(t,n={}){const i=new URLSearchParams({team_id:t});return Object.entries(n).forEach(([s,o])=>{o==null||o===""||(Array.isArray(o)?o.forEach(a=>i.append(s,a)):i.append(s,o))}),this.request("GET",`/issues?${i.toString()}`)}async getIssue(t){return this.request("GET",`/issues/${t}`)}async getIssueByIdentifier(t){return this.request("GET",`/issues/identifier/${t}`)}async updateIssue(t,n){return this.request("PATCH",`/issues/${t}`,n)}async deleteIssue(t){return this.request("DELETE",`/issues/${t}`)}async getIssueDescriptionRevisions(t){return this.request("GET",`/issues/${t}/description-revisions`)}async getIssueDescriptionRevision(t,n){return this.request("GET",`/issues/${t}/description-revisions/${n}`)}async createComment(t,n){return this.request("POST",`/issues/${t}/comments`,{content:n})}async getComments(t){return this.request("GET",`/issues/${t}/comments`)}async updateComment(t,n,i){return this.request("PATCH",`/issues/${t}/comments/${n}`,{content:i})}async deleteComment(t,n){return this.request("DELETE",`/issues/${t}/comments/${n}`)}async getActivities(t,n=0,i=50){return this.request("GET",`/issues/${t}/activities?skip=${n}&limit=${i}`)}async getTeamActivities(t,n=0,i=20,{projectId:s}={}){let o=`/issues/activities?team_id=${t}&skip=${n}&limit=${i}`;return s&&(o+=`&project_id=${s}`),this.request("GET",o)}async getProjectEpicProgress(t){return this.request("GET",`/projects/${t}/epics`)}async getEpicOverview(t,{activitySkip:n=0,activityLimit:i=50}={}){const s=new URLSearchParams({activity_skip:n,activity_limit:i});return this.request("GET",`/issues/${t}/epic-overview?${s.toString()}`)}async getTeamEpicProgress(t){return this.request("GET",`/teams/${t}/epics`)}async getSubIssues(t){return this.request("GET",`/issues/${t}/sub-issues`)}async getRelations(t){return this.request("GET",`/issues/${t}/relations`)}async createRelation(t,n,i="blocks"){return this.request("POST",`/issues/${t}/relations`,{related_issue_id:n,relation_type:i})}async deleteRelation(t,n){return this.request("DELETE",`/issues/${t}/relations/${n}`)}async getAttachments(t){return this.request("GET",`/issues/${t}/attachments`)}async uploadAttachment(t,n,{idempotencyKey:i}={}){const s=encodeURIComponent(n.name||"file"),o=i?{"Idempotency-Key":i}:null;return this.request("POST",`/issues/${t}/attachments?filename=${s}`,n,{headers:o})}async deleteAttachment(t){return this.request("DELETE",`/attachments/${encodeURIComponent(t)}`)}async fetchAttachmentContent(t){if(!xs.test(t))throw new Error("Not an attachment id");const n={};this.token&&(n.Authorization=`Bearer ${this.token}`);let i;try{i=await fetch(`${jp}/attachments/${t}/content`,{headers:n,credentials:"same-origin",redirect:"error"})}catch(s){const o=new Error("Network error - check your connection");throw o.isNetworkError=!0,o.cause=s,o}if(!i.ok){let s=null;try{s=(await i.json()).detail}catch{}const o=typeof s=="string"?s:(s==null?void 0:s.message)||`Request failed (${i.status})`,a=new Error(o);throw a.status=i.status,a.detail=s,a}return i.blob()}async getSprints(t,n=null){let i=`/projects/${t}/sprints`;return n&&(i+=`?sprint_status=${n}`),this.request("GET",i)}async getSprint(t){return this.request("GET",`/sprints/${t}`)}async updateSprint(t,n){return this.request("PATCH",`/sprints/${t}`,n)}async closeSprint(t){return this.request("POST",`/sprints/${t}/close`)}async getCurrentSprint(t){return this.request("GET",`/sprints/current?project_id=${t}`)}async getSprintTransactions(t){return this.request("GET",`/sprints/${t}/transactions`)}async createRitual(t,n){return this.request("POST",`/projects/${t}/rituals`,n)}async getRituals(t){return this.request("GET",`/projects/${t}/rituals`)}async getRitual(t){return this.request("GET",`/rituals/${t}`)}async updateRitual(t,n){return this.request("PATCH",`/rituals/${t}`,n)}async deleteRitual(t){return this.request("DELETE",`/rituals/${t}`)}async getLimboStatus(t){return this.request("GET",`/rituals/limbo?project_id=${t}`)}attestationBody(t,n){const i={};return t&&(i.note=t),n&&n.document_id&&(i.document_id=n.document_id),n&&n.url&&(i.url=n.url),i}async attestRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/attest?project_id=${n}`,this.attestationBody(i,s))}async approveAttestation(t,n){return this.request("POST",`/rituals/${t}/approve?project_id=${n}`,{})}async completeGateRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/complete?project_id=${n}`,this.attestationBody(i,s))}async getRitualGroups(t){return this.request("GET",`/rituals/groups?project_id=${t}`)}async createRitualGroup(t,n){return this.request("POST",`/rituals/groups?project_id=${t}`,n)}async updateRitualGroup(t,n){return this.request("PATCH",`/rituals/groups/${t}`,n)}async deleteRitualGroup(t){return this.request("DELETE",`/rituals/groups/${t}`)}async getTicketRitualsStatus(t){return this.request("GET",`/rituals/issue/${t}/pending`)}async attestTicketRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/attest-issue/${n}`,this.attestationBody(i,s))}async completeTicketGateRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/complete-issue/${n}`,this.attestationBody(i,s))}async approveTicketRitual(t,n){return this.request("POST",`/rituals/${t}/approve-issue/${n}`,{})}async rejectTicketRitual(t,n,i){return this.request("POST",`/rituals/${t}/reject-issue/${n}`,{note:i})}async createDocument(t,n){return this.request("POST",`/teams/${t}/documents`,n)}async getDocuments(t,n=null,i=null,s=null,o=null){let a=`/teams/${t}/documents`;const r=[];return n&&r.push(`project_id=${n}`),s&&r.push(`sprint_id=${s}`),i&&r.push(`search=${encodeURIComponent(i)}`),o&&r.push(`limit=${encodeURIComponent(o)}`),r.length&&(a+=`?${r.join("&")}`),this.request("GET",a)}async getDocument(t){return this.request("GET",`/documents/${encodeURIComponent(t)}`)}async updateDocument(t,n){return this.request("PATCH",`/documents/${encodeURIComponent(t)}`,n)}async deleteDocument(t){return this.request("DELETE",`/documents/${encodeURIComponent(t)}`)}async getDocumentRevisions(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/revisions`)}async getDocumentRevision(t,n){return this.request("GET",`/documents/${encodeURIComponent(t)}/revisions/${n}`)}async getDocumentIssues(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/issues`)}async linkDocumentToIssue(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/issues/${n}`)}async unlinkDocumentFromIssue(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/issues/${n}`)}async getIssueDocuments(t){return this.request("GET",`/issues/${t}/documents`)}async getDocumentComments(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/comments`)}async createDocumentComment(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/comments`,{content:n})}async updateDocumentComment(t,n,i){return this.request("PATCH",`/documents/${encodeURIComponent(t)}/comments/${n}`,{content:i})}async deleteDocumentComment(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/comments/${n}`)}async getDocumentLabels(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/labels`)}async addLabelToDocument(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/labels/${n}`)}async removeLabelFromDocument(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/labels/${n}`)}async createLabel(t,n){return this.request("POST",`/teams/${t}/labels`,n)}async getLabels(t){return this.request("GET",`/teams/${t}/labels`)}async getLabel(t){return this.request("GET",`/labels/${t}`)}async updateLabel(t,n){return this.request("PATCH",`/labels/${t}`,n)}async deleteLabel(t){return this.request("DELETE",`/labels/${t}`)}async createApiKey(t){return this.request("POST","/api-keys",{name:t})}async getApiKeys(){return this.request("GET","/api-keys")}async revokeApiKey(t){return this.request("DELETE",`/api-keys/${t}`)}async getConnections(){return this.request("GET","/oauth/connections")}async revokeConnection(t){return this.request("DELETE",`/oauth/connections/${encodeURIComponent(t)}`)}async getPushDevices(){return this.request("GET","/push/devices")}async deletePushDevice(t){return this.request("DELETE",`/push/devices/${encodeURIComponent(t)}`)}async createTeamAgent(t,n,i=null,s=!1){const o={name:n,avatar_url:i};return s&&(o.can_register=!0),this.request("POST",`/teams/${t}/agents`,o)}async createProjectAgent(t,n,i=null,s=!1){const o={name:n,avatar_url:i};return s&&(o.can_register=!0),this.request("POST",`/projects/${t}/agents`,o)}async getTeamRoster(t,{includeIdle:n=!1}={}){const i=n?"?include_idle=true":"";return this.request("GET",`/teams/${t}/roster${i}`)}async getTeamAgents(t){return this.request("GET",`/teams/${t}/agents`)}async getAgent(t){return this.request("GET",`/agents/${t}`)}async updateAgent(t,n){return this.request("PATCH",`/agents/${t}`,n)}async deleteAgent(t){return this.request("DELETE",`/agents/${t}`)}async createAgentKey(t){return this.request("POST",`/agents/${t}/keys`)}async getAgentKeys(t){return this.request("GET",`/agents/${encodeURIComponent(t)}/keys`)}async getInbox(t,{unread:n=!1,kinds:i=null,includeArchived:s=!1,skip:o=0,limit:a=50}={}){const r=new URLSearchParams({team_id:t,skip:o,limit:a});n&&r.set("unread","true"),s&&r.set("include_archived","true");for(const l of i||[])r.append("kind",l);return this.request("GET",`/inbox?${r.toString()}`)}async getInboxUnreadCount(t){return this.request("GET",`/inbox/unread-count?team_id=${t}`)}async markInboxRead(t){return this.request("POST",`/inbox/${t}/read`,{})}async archiveInbox(t){return this.request("POST",`/inbox/${t}/archive`,{})}async markAllInboxRead(t){return this.request("POST",`/inbox/mark-all-read?team_id=${t}`,{})}}const h=new iw;function Ke(e){return e?e.replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase()):""}function qe(e){return e?e==="no_priority"?"No Priority":e.replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase()):""}function Le(e){if(!e)return"";const t=new Date(e);return isNaN(t.getTime())?"":t.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}function re(e){if(typeof e!="string"||!/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(e))return"#888888";if(e.length===4){const[,t,n,i]=e;return`#${t}${t}${n}${n}${i}${i}`}return e}function u(e){if(!e)return"";const t={"&":"&amp;","<":"&lt;",">":"&gt;"};return String(e).replace(/[&<>]/g,n=>t[n])}function m(e){return u(e).replace(/'/g,"&#39;").replace(/"/g,"&quot;")}function sw(e,t=300){let n;const i=function(...s){clearTimeout(n),n=setTimeout(()=>e.apply(this,s),t)};return i.cancel=function(){clearTimeout(n)},i}function Ne(e){if(!e)return"";const t=new Date(e);if(isNaN(t.getTime()))return"";const i=new Date-t;if(i<0)return"in the future";const s=Math.floor(i/6e4),o=Math.floor(i/36e5),a=Math.floor(i/864e5);return s<1?"just now":s<60?`${s}m ago`:o<24?`${o}h ago`:a<7?`${a}d ago`:t.toLocaleDateString()}function nt(e){return{task:"Task",bug:"Bug",feature:"Feature",chore:"Chore",docs:"Docs",tech_debt:"Tech Debt",refactor:"Refactor",epic:"Epic"}[e]||"Task"}const jl=/^\/api\/avatars\/[0-9a-f]{64}$/,ow=/^data:image\/(?:png|jpeg|webp|gif);base64,/;function Pl(e){return typeof e=="string"&&(e.startsWith("https://")||ow.test(e)||jl.test(e))}function Pp(e){return typeof e!="string"||!e?null:Pl(e)?e:/^[a-z][a-z0-9+.-]*:[\\/]{2}/i.test(e)||/^data:/i.test(e)||/^[\\/]/.test(e)?null:e}function kt(e,t="avatar-small"){const n=(e==null?void 0:e.name)||(e==null?void 0:e.email)||"User",i=Pp(e==null?void 0:e.avatar_url);return i?Pl(i)?`<img class="${t} avatar-img" src="${m(i)}" alt="${m(n)}">`:`<div class="${t} avatar-emoji">${u(i)}</div>`:`<div class="${t}">${n.charAt(0).toUpperCase()}</div>`}function qp(e,t=null){if(!e)return"";const n=t?`AI agent of ${t}`:"AI agent";return`<span class="badge badge-agent" title="${m(n)}">agent</span>`}function ca(e){if(e!=null&&e.is_agent&&(e==null?void 0:e.kind)==="session"){const t=e.registered_by_name,n=t?`session · via ${t}`:"session",i=e.owner_name?`AI session identity of ${e.owner_name}`:"AI session identity";return`<span class="badge badge-agent" title="${m(i)}">${u(n)}</span>`}return qp(e==null?void 0:e.is_agent,e==null?void 0:e.owner_name)}const aw=7,ql=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value"),Np=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"selectedIndex"),rw='<svg class="picker-chevron" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>',lw='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';let Op=!1;function cw(){Op||(Op=!0,Object.defineProperty(HTMLSelectElement.prototype,"value",{...ql,set(e){var t;ql.set.call(this,e),(t=this._picker)==null||t.sync()}}),Object.defineProperty(HTMLSelectElement.prototype,"selectedIndex",{...Np,set(e){var t;Np.set.call(this,e),(t=this._picker)==null||t.sync()}}))}let ye=null,dw=0;function Nl({restoreFocus:e=!0}={}){return ye?(ye.close(e),!0):!1}function uw(e,{returnFocus:t=!1}={}){var i;const n=(i=e==null?void 0:e._picker)==null?void 0:i.button;if(!n||n.disabled||!n.isConnected||typeof n.checkVisibility=="function"&&!n.checkVisibility({visibilityProperty:!0}))return!1;if((ye==null?void 0:ye.select)!==e){const s=document.activeElement;Ol(e,n,t?s&&s!==document.body?s:null:void 0)}return!0}function pw(e=document){e.querySelectorAll("select[data-picker]").forEach(Hp)}function Hp(e){var i;if(!e||e._picker)return((i=e==null?void 0:e._picker)==null?void 0:i.button)||null;const t=document.createElement("button");t.type="button",t.className="picker-btn",t.setAttribute("aria-haspopup","listbox"),t.setAttribute("aria-expanded","false"),e.id&&(t.dataset.pickerFor=e.id),t.innerHTML=`<span class="picker-label"></span>${rw}`,e.classList.add("picker-native"),e.setAttribute("aria-hidden","true"),e.tabIndex=-1,e.insertAdjacentElement("afterend",t);const n=()=>{Fp(e,t),(ye==null?void 0:ye.select)===e&&ye.refresh()};return e._picker={button:t,sync:n},cw(),e.addEventListener("change",n),typeof MutationObserver<"u"&&new MutationObserver(n).observe(e,{childList:!0,subtree:!0,characterData:!0,attributes:!0,attributeFilter:["disabled","selected","hidden"]}),t.addEventListener("click",s=>{s.preventDefault(),(ye==null?void 0:ye.select)===e?Nl():Ol(e,t)}),t.addEventListener("keydown",s=>{s.metaKey||s.ctrlKey||s.altKey||(["ArrowDown","ArrowUp","Enter"," "].includes(s.key)?(s.preventDefault(),s.stopPropagation(),(ye==null?void 0:ye.select)!==e&&Ol(e,t)):s.key.length===1&&e.dataset.pickerKeys!=="pass"&&s.stopPropagation())}),n(),t}function Fp(e,t){const n=e.options[e.selectedIndex],i=n?n.textContent.trim():"",s=(n==null?void 0:n.dataset.hint)||"",o=t.querySelector(".picker-label");o.textContent=i,s&&o.insertAdjacentHTML("afterbegin",`<span class="picker-label-hint">${u(s)}</span>`),t.disabled=e.disabled,t.title=i;const a=e.getAttribute("aria-label");a&&t.setAttribute("aria-label",i?`${a}: ${i}`:a)}function Up(e){return[...e.options].filter(t=>!t.hidden).map(t=>({value:t.value,text:t.textContent.trim(),hint:t.dataset.hint||"",disabled:t.disabled}))}function mw(){const e=t=>{t.preventDefault(),t.stopPropagation()};document.addEventListener("click",e,{capture:!0,once:!0}),setTimeout(()=>document.removeEventListener("click",e,!0),1e3)}function Ol(e,t,n){Nl({restoreFocus:!1});const i=Up(e),s=`picker-list-${++dw}`,o=i.length>=aw,a=e.getAttribute("aria-label")||"Options",r=document.createElement("div");r.className="picker-popover",r.tabIndex=-1,r.innerHTML=`
        ${o?`<input type="text" class="picker-search" placeholder="Filter…" aria-label="Filter ${m(a)}"
            role="combobox" aria-expanded="true" aria-controls="${s}" aria-autocomplete="list" autocomplete="off" spellcheck="false">`:""}
        <ul class="picker-list" role="listbox" id="${s}" tabindex="-1" aria-label="${m(a)}"></ul>
    `,document.body.appendChild(r);const l=r.querySelector(".picker-list"),c=r.querySelector(".picker-search"),d=x=>Math.max(0,x.findIndex(D=>!D.disabled));let p=i.findIndex(x=>x.value===e.value&&!x.disabled);p===-1&&(p=d(i));let f=i;const g=()=>{var D;l.innerHTML=f.length?f.map((j,me)=>`
                <li role="option" id="${s}-${me}" class="picker-option${me===p?" active":""}${j.disabled?" disabled":""}"
                    data-index="${me}" data-value="${m(j.value)}"
                    aria-selected="${j.value===e.value?"true":"false"}"${j.disabled?' aria-disabled="true"':""}>
                    <span class="picker-option-text">${u(j.text)}</span>
                    ${j.hint?`<span class="picker-option-hint">${u(j.hint)}</span>`:""}
                    ${j.value===e.value?`<span class="picker-check">${lw}</span>`:""}
                </li>`).join(""):'<li class="picker-empty" role="presentation">No matches</li>';const x=l.querySelector(".picker-option.active");x?(c||l).setAttribute("aria-activedescendant",x.id):(c||l).removeAttribute("aria-activedescendant"),(D=x==null?void 0:x.scrollIntoView)==null||D.call(x,{block:"nearest"})},b=()=>{var he,te;const x=l.scrollTop,D=t.getBoundingClientRect(),j=((he=window.visualViewport)==null?void 0:he.width)||window.innerWidth,me=((te=window.visualViewport)==null?void 0:te.height)||window.innerHeight;r.style.minWidth=`${Math.min(Math.max(D.width,220),j-16)}px`,r.style.maxHeight="",r.style.top="0px";const ve=r.offsetWidth||Math.max(D.width,220),Se=r.offsetHeight;r.style.left=`${Math.max(8,Math.min(D.left,j-ve-8))}px`;const zt=me-D.bottom-12,B=D.top-12;if(Se>zt&&B>zt){const ae=Math.max(120,B);r.style.maxHeight=`${ae}px`,r.style.top=`${Math.max(8,D.top-4-Math.min(Se,ae))}px`}else r.style.maxHeight=`${Math.max(120,zt)}px`,r.style.top=`${D.bottom+4}px`;l.scrollTop=x},w=x=>{if(!x||x.disabled||e.disabled)return;if(![...e.options].some(j=>j.value===x.value&&!j.disabled)){S(!0);return}const D=x.value!==e.value;ql.set.call(e,x.value),Fp(e,t),S(!0),D&&e.dispatchEvent(new Event("change",{bubbles:!0}))},E=x=>{let D=p+x;for(;D>=0&&D<f.length&&f[D].disabled;)D+=x;D<0||D>=f.length||(p=D,g())},k=(x,D)=>{let j=x;for(;j>=0&&j<f.length&&f[j].disabled;)j+=D;j>=0&&j<f.length&&(p=j,g())},y=x=>{if(!(x.metaKey||x.ctrlKey))switch(x.stopPropagation(),x.key){case"ArrowDown":x.preventDefault(),E(1);break;case"ArrowUp":x.preventDefault(),E(-1);break;case"Home":c||(x.preventDefault(),k(0,1));break;case"End":c||(x.preventDefault(),k(f.length-1,-1));break;case"PageDown":x.preventDefault(),k(Math.min(f.length-1,p+8),-1);break;case"PageUp":x.preventDefault(),k(Math.max(0,p-8),1);break;case"Enter":x.preventDefault(),w(f[p]);break;case"Escape":x.preventDefault(),S(!0);break;case"Tab":S(!0);break;case" ":c||(x.preventDefault(),w(f[p]));break;default:if(!c&&x.key.length===1&&!x.metaKey&&!x.ctrlKey&&!x.altKey){_=(Date.now()-L<700?_:"")+x.key.toLowerCase(),L=Date.now();const D=f.findIndex(j=>!j.disabled&&j.text.toLowerCase().startsWith(_));D!==-1&&(p=D,g())}}};let _="",L=0;const O=()=>{const x=c.value.trim().toLowerCase();f=x?i.filter(j=>j.text.toLowerCase().includes(x)||j.hint.toLowerCase().includes(x)):i;const D=f.findIndex(j=>j.value===e.value&&!j.disabled);p=!x&&D!==-1?D:d(f),g()},F=x=>{if(r.contains(x.target)||t.contains(x.target))return;const D=t.closest("#modal-overlay");D&&D.contains(x.target)&&!x.target.closest(".modal")&&mw(),S(!1)},R=x=>{(x==null?void 0:x.type)==="scroll"&&x.target instanceof Node&&r.contains(x.target)||b()},ee=x=>{x.key!=="Escape"||r.contains(x.target)||(x.preventDefault(),x.stopPropagation(),S(!0))},W=()=>S(!1);function S(x){var D,j;(ye==null?void 0:ye.popover)===r&&(ye=null,r.remove(),t.setAttribute("aria-expanded","false"),t.classList.remove("open"),t.removeAttribute("aria-controls"),document.removeEventListener("pointerdown",F,!0),document.removeEventListener("keydown",ee,!0),window.removeEventListener("popstate",W),window.removeEventListener("resize",R),window.removeEventListener("scroll",R,!0),x&&(n===void 0?t.focus({preventScroll:!0}):n!=null&&n.isConnected?n.focus({preventScroll:!0}):(j=(D=document.activeElement)==null?void 0:D.blur)==null||j.call(D)))}l.addEventListener("click",x=>{const D=x.target.closest(".picker-option");D&&w(f[Number(D.dataset.index)])}),l.addEventListener("mousemove",x=>{const D=x.target.closest(".picker-option");if(!D)return;const j=Number(D.dataset.index);j!==p&&(p=j,g())}),r.addEventListener("keydown",y),c&&c.addEventListener("input",O),document.addEventListener("pointerdown",F,!0),document.addEventListener("keydown",ee,!0),window.addEventListener("popstate",W),window.addEventListener("resize",R),window.addEventListener("scroll",R,!0),ye={select:e,button:t,popover:r,close:S,refresh:()=>{const x=Up(e);!(x.length===i.length&&x.every((j,me)=>j.value===i[me].value&&j.text===i[me].text&&j.hint===i[me].hint&&j.disabled===i[me].disabled))||e.disabled?S(!1):g()}},t.setAttribute("aria-expanded","true"),t.setAttribute("aria-controls",s),t.classList.add("open"),g(),b(),(c||l).focus({preventScroll:!0})}let pi=null;const fw='a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';let mi=null,Is=!1;function Hl(){Is=!0}function gw(){Is=!1}function Gp(){var e;(e=document.querySelector('#modal-content input:not([type="hidden"]), #modal-content textarea'))==null||e.focus()}function hw(){if(Is)return!0;const e=document.getElementById("modal-content");if(!e)return!1;for(const t of e.querySelectorAll("input, textarea, select"))if(t.tagName==="SELECT"){const n=Array.from(t.options);if(t.multiple){if(n.some(i=>i.selected!==i.defaultSelected))return!0}else{const i=Math.max(0,n.findIndex(s=>s.defaultSelected));if(n.length&&t.selectedIndex!==i)return!0}}else{if(t.type==="hidden")continue;if(t.type==="checkbox"||t.type==="radio"){if(t.checked!==t.defaultChecked)return!0}else if(t.value!==t.defaultValue)return!0}return!1}function G(){mi=document.activeElement,Is=!1,document.getElementById("modal-overlay").classList.remove("hidden"),setTimeout(()=>{try{const e=document.querySelector("#modal-content input, #modal-content textarea");e&&e.focus()}catch{}},50)}function H(){var e;Zt(),Nl({restoreFocus:!1}),Is=!1,document.getElementById("modal-overlay").classList.add("hidden"),(e=document.querySelector(".modal"))==null||e.classList.remove("modal-wide"),mi&&document.contains(mi)&&typeof mi.focus=="function"&&mi.focus(),mi=null}document.addEventListener("keydown",e=>{if(e.key!=="Tab")return;const t=document.getElementById("modal-overlay");if(!t||t.classList.contains("hidden"))return;const n=t.querySelector(".modal")||t,i=n.querySelectorAll(fw);if(i.length===0)return;const s=i[0],o=i[i.length-1];if(!n.contains(document.activeElement)){e.preventDefault(),s.focus();return}e.shiftKey&&document.activeElement===s?(e.preventDefault(),o.focus()):!e.shiftKey&&document.activeElement===o&&(e.preventDefault(),s.focus())});function We(){const e=document.getElementById("modal-overlay");return e?!e.classList.contains("hidden"):!1}function $(e,t="success"){const n=document.getElementById("toast-container"),i=document.createElement("div");i.className=`toast toast-${t}`,t==="error"&&i.setAttribute("role","alert");const s=document.createElement("span");s.className="toast-message",s.textContent=e,i.appendChild(s);const o=document.createElement("button");o.type="button",o.className="toast-close",o.setAttribute("aria-label","Dismiss"),o.textContent="×",i.appendChild(o),n.appendChild(i);const a=()=>{i.classList.add("toast-exit"),i.addEventListener("animationend",()=>i.remove(),{once:!0}),setTimeout(()=>{i.parentNode&&i.remove()},500)},l=Math.min(1e4,Math.max(t==="error"||t==="warning"?5e3:3e3,e.length*50));let c=l,d=Date.now(),p=setTimeout(a,l);return o.addEventListener("click",()=>{clearTimeout(p),a()}),i.addEventListener("mouseenter",()=>{clearTimeout(p),c-=Date.now()-d}),i.addEventListener("mouseleave",()=>{d=Date.now(),p=setTimeout(a,Math.max(c,500))}),i}function Ss(e){const n=(Array.isArray(e==null?void 0:e.warnings)?e.warnings:[]).filter(s=>typeof s=="string"&&s);if(n.length===0)return 0;const i=$(n.join(`
`),"warning");return i==null||i.classList.add("toast-multiline"),n.length}function vw(e){if(!e)return"An unknown error occurred";if(Array.isArray(e.detail)){const n=e.detail.map(i=>i&&typeof i.msg=="string"?i.msg.replace(/^Value error, /,""):"").filter(Boolean);if(n.length)return n.join("; ")}if(typeof e.message=="string"&&e.message)return e.message;const t=e.detail;if(t){if(typeof t=="string")return t;if(typeof t=="object"&&t.message)return t.message}return"An unknown error occurred"}function I(e,t){const n=vw(t),i=t!=null&&t.isNetworkError?" (network)":(t==null?void 0:t.status)>=500?" (server)":"";$(`Failed to ${e}: ${n}${i}`,"error")}function Zt(){document.querySelectorAll(".inline-dropdown").forEach(e=>e.remove()),pi&&(document.removeEventListener("keydown",pi),pi=null)}function bw(){var n;const e=document.activeElement,t=!!((n=e==null?void 0:e.closest)!=null&&n.call(e,".inline-dropdown"));Zt(),t&&We()&&Gp()}function Ts(e){pi&&document.removeEventListener("keydown",pi),pi=e,e&&document.addEventListener("keydown",e)}function Ls(e,t={}){const{multiSelect:n=!1}=t,i=s=>{n&&e.contains(s.target)||(Zt(),document.removeEventListener("click",i,!0))};return setTimeout(()=>document.addEventListener("click",i,!0),0),()=>document.removeEventListener("click",i,!0)}let de={...{currentUser:null,currentView:"my-issues",issues:[],detailNavContext:[],assignees:[],labels:[],activeFilterCategory:"status",selectedIssueIndex:-1,selectedDocIndex:-1,selectedBoardIndex:-1,selectedInboxIndex:-1,selectedSprintIndex:-1,selectedEpicIndex:-1,inboxEntries:[],inboxUnreadCount:0,searchDebounceTimer:null,websocket:null,currentTeam:null,currentProject:null,currentDetailIssue:null,currentDetailSprints:null}};const Fl=new Set;function we(e,t){if(typeof e=="string"){const n=de[e];de[e]=t,zp(e,t,n)}else if(typeof e=="object"){const n=[];for(const[i,s]of Object.entries(e)){const o=de[i];de[i]=s,n.push({key:i,value:s,oldValue:o})}n.forEach(({key:i,value:s,oldValue:o})=>{zp(i,s,o)})}}function mt(e){return Fl.add(e),()=>Fl.delete(e)}function zp(e,t,n){t!==n&&Fl.forEach(i=>{try{i(e,t,n)}catch(s){console.error("State subscriber error:",s)}})}const le=()=>de.currentUser,Dt=e=>we("currentUser",e),C=()=>de.currentView,qn=e=>we("currentView",e),ne=()=>de.issues,it=e=>we("issues",e),As=()=>de.detailNavContext,Mt=e=>we("detailNavContext",e),Ul=()=>de.labels,Cs=e=>we("labels",e),Vp=()=>de.activeFilterCategory,yw=e=>we("activeFilterCategory",e),Kp=()=>de.selectedIssueIndex,Nn=e=>we("selectedIssueIndex",e),ww=()=>de.selectedDocIndex,Wp=e=>we("selectedDocIndex",e),Yp=()=>de.selectedBoardIndex,da=e=>we("selectedBoardIndex",e),kw=()=>de.selectedInboxIndex,ua=e=>we("selectedInboxIndex",e),$w=()=>de.selectedSprintIndex,Qp=e=>we("selectedSprintIndex",e),_w=()=>de.selectedEpicIndex,Bs=e=>we("selectedEpicIndex",e),ie=()=>de.inboxEntries,Rt=e=>we("inboxEntries",e),pa=()=>de.inboxUnreadCount,Ds=e=>we("inboxUnreadCount",e),Ew=()=>de.searchDebounceTimer,xw=e=>we("searchDebounceTimer",e),Iw=()=>de.websocket,Gl=e=>we("websocket",e),A=()=>de.currentTeam,fi=e=>we("currentTeam",e),Q=()=>de.currentProject,$t=e=>we("currentProject",e||null),Sw=e=>{de.currentProject=e||null},xe=()=>de.currentDetailIssue,gi=e=>we("currentDetailIssue",e),Tw=()=>de.currentDetailSprints,Zp=e=>we("currentDetailSprints",e),zl=["backlog","todo","in_progress","in_review","done","canceled"],Ms=["backlog","todo","in_progress","in_review"],Xp=["urgent","high","medium","low","no_priority"],Vl=["no_priority","urgent","high","medium","low"],Jp=["backlog","todo","in_progress","in_review","done"],ma="#issues-list > .issue-row, #issues-list .issue-group:not(.collapsed) .issue-row";function On(e){if(!e)return!1;const t=e.tagName;return t==="INPUT"||t==="TEXTAREA"||t==="SELECT"||!!e.isContentEditable}const Kl={};function se(e){Object.assign(Kl,e)}function Lw(e){var o;const t=e.target.closest("[data-action]");if(!t||t.tagName==="FORM")return;const n=e.type;if((n==="keydown"||n==="input")&&t!==e.target&&On(e.target)||n==="keydown"&&e.key!=="Enter"&&e.key!==" ")return;const i=t.dataset.action,s=Kl[i];if(!s){typeof process<"u"&&((o=process.env)==null?void 0:o.NODE_ENV)!=="production"&&console.warn(`[event-delegation] No handler registered for action "${i}"`);return}s(e,t.dataset,t)}let em=!1;function Aw(){if(!em){em=!0;for(const e of["click","change","input","keydown","dragstart","dragend","dragover","dragleave","drop"])document.addEventListener(e,Lw);document.addEventListener("submit",e=>{const t=e.target;if(!t.dataset||!t.dataset.action)return;const n=Kl[t.dataset.action];n&&(e.preventDefault(),n(e,t.dataset,t))})}}function Cw(e){const t=document.createElement("template");return t.innerHTML=e,nw(t.content),t.innerHTML}const Bw=["for","form","formaction","list","headers","usemap","popovertarget","popovertargetaction","commandfor","command","anchor","itemref"];function tm(e,t){t.tagName==="input"&&((e.getAttribute("type")||"").toLowerCase()!=="checkbox"?e.remove():e.setAttribute("disabled",""))}function ft(e){if(!e)return"";try{Z.setOptions({breaks:!0,gfm:!0});const n=Z.parse(e).replace(/<(\/?)(?:title|style|textarea|xmp)\b[^>]*>/gi,s=>s.replace(/</g,"&lt;").replace(/>/g,"&gt;"));aa.addHook("uponSanitizeElement",tm);let i;try{i=aa.sanitize(n,{FORCE_BODY:!0,ALLOW_DATA_ATTR:!1,SANITIZE_NAMED_PROPS:!0,FORBID_TAGS:["form","button","select","option","optgroup","datalist","fieldset","output"],FORBID_ATTR:Bw,ALLOW_ARIA_ATTR:!1})}finally{aa.removeHook("uponSanitizeElement",tm)}return i.includes("/api/attachments/")?Cw(i):i}catch(t){return console.error("Markdown parsing error:",t),e.replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\n/g,"<br>")}}function Dw(e){if(!e)return"";const t=new Date(e);if(isNaN(t.getTime()))return"";const i=new Date-t;if(i<0)return"just now";const s=Math.floor(i/1e3),o=Math.floor(s/60),a=Math.floor(o/60),r=Math.floor(a/24);return s<60?"just now":o<60?`${o}m ago`:a<24?`${a}h ago`:r===1?"yesterday":r<7?`${r}d ago`:t.toLocaleDateString()}function Y({icon:e,heading:t,description:n,cta:i,variant:s}){const o=i?`
        <button class="btn btn-primary empty-state-cta" data-action="${m(i.action)}"${i.data?Object.entries(i.data).map(([r,l])=>` data-${m(r)}="${m(l)}"`).join(""):""}>${u(i.label)}</button>
    `:"";return`
        <div class="empty-state${s==="error"?" empty-state-error":""}">
            <div class="empty-state-icon">${e}</div>
            <h3>${u(t)}</h3>
            <p>${u(n)}</p>
            ${o}
        </div>
    `}const K={issues:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',board:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>',sprints:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>',documents:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>',projects:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',dashboard:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>',epics:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',activity:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',search:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',rituals:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2v4"/><path d="m6.4 6.4 2.8 2.8"/><path d="M2 12h4"/><path d="m6.4 17.6 2.8-2.8"/><path d="M12 18v4"/><path d="m14.8 14.8 2.8 2.8"/><path d="M18 12h4"/><path d="m14.8 9.2 2.8-2.8"/></svg>',team:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',inbox:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>'},fa={estimate:["gte","lte","eq","isnull"],priority:["eq","in","isnull"],issue_type:["eq","in","isnull"],status:["eq","in","isnull"],labels:["contains","isnull"]},ga={eq:"equals",in:"in (comma-separated)",gte:">=",lte:"<=",contains:"contains",isnull:"is empty"};let nm=0;function im(e){nm=0;let t="";if(e&&typeof e=="object")for(const[n,i]of Object.entries(e)){const[s,o]=n.split("__");t+=sm(s,o,i)}return`
        <div class="form-group">
            <label>Conditions (optional)</label>
            <div id="condition-rows">
                ${t}
            </div>
            <button type="button" class="btn btn-secondary btn-small" data-action="add-condition-row">+ Add Condition</button>
            <p class="form-help">Filter which tickets this ritual applies to.</p>
            <p id="condition-error" class="form-error" style="display: none; color: #e53e3e;"></p>
        </div>
    `}function sm(e="",t="",n=""){const i=nm++,s=Object.keys(fa).map(c=>`<option value="${c}" ${c===e?"selected":""}>${c}</option>`).join(""),a=(e?fa[e]:fa.estimate).map(c=>`<option value="${c}" ${c===t?"selected":""}>${ga[c]}</option>`).join(""),r=n===!0?"":Array.isArray(n)?n.join(","):n??"",l=t==="isnull";return`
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
    `}function Mw(){const e=document.getElementById("condition-rows");e&&e.insertAdjacentHTML("beforeend",sm()),ha()}function Rw(e){const t=document.getElementById(`condition-row-${e}`);t&&t.remove(),ha()}function jw(e){const t=document.getElementById(`condition-row-${e}`);if(!t)return;const n=t.querySelector(".condition-field"),i=t.querySelector(".condition-operator"),s=n.value;if(!s)return;const o=fa[s]||[];i.innerHTML=o.map(a=>`<option value="${a}">${ga[a]}</option>`).join(""),om(e),ha()}function om(e){const t=document.getElementById(`condition-operator-${e}`),n=document.getElementById(`condition-value-${e}`);t&&n&&(n.style.display=t.value==="isnull"?"none":"")}function Rs(e){const t=document.getElementById("condition-error");t&&(t.textContent=e,t.style.display="block")}function ha(){const e=document.getElementById("condition-error");e&&(e.style.display="none")}function am(){var i,s,o;const e=document.querySelectorAll(".condition-row"),t={},n=new Set;for(const a of e){const r=(i=a.querySelector(".condition-field"))==null?void 0:i.value,l=(s=a.querySelector(".condition-operator"))==null?void 0:s.value,c=a.querySelector(".condition-value");let d=(o=c==null?void 0:c.value)==null?void 0:o.trim();if(!r&&!l)continue;if(!r)throw Rs("Please select a field for all condition rows, or remove empty rows."),new Error("Incomplete condition row: missing field");if(!l)throw Rs("Please select an operator for all condition rows."),new Error("Incomplete condition row: missing operator");const p=`${r}__${l}`;if(n.has(p))throw Rs(`Duplicate condition: ${r} ${ga[l]}. Each field+operator combination can only be used once.`),new Error(`Duplicate condition key: ${p}`);if(n.add(p),l==="isnull")t[p]=!0;else if(l==="in"||l==="contains")t[p]=d?d.split(",").map(f=>f.trim()).filter(f=>f):[];else if(l==="gte"||l==="lte"||r==="estimate"){if(!d)throw Rs(`Please enter a numeric value for ${r} ${ga[l]}.`),new Error(`Missing numeric value for ${p}`);const f=parseInt(d,10);if(isNaN(f))throw Rs(`Invalid number "${d}" for ${r}. Please enter a valid integer.`),new Error(`Invalid numeric value for ${p}: ${d}`);t[p]=f}else t[p]=d}return ha(),Object.keys(t).length>0?t:null}se({"add-condition-row":()=>{Mw()},"remove-condition-row":(e,t)=>{Rw(Number(t.rowId))},"update-operator-options":(e,t)=>{jw(Number(t.rowId))},"toggle-value-input":(e,t)=>{om(Number(t.rowId))}});let Ce=[];const va="project-switcher",Wl="all";function js(e=Q()){const t=document.getElementById(va);t&&(t.value=e||"")}function Pw(e){Sw(e),e&&Cl(e),js(e)}mt((e,t)=>{e==="currentProject"&&(t&&Cl(t),js(t),ik(t||""))});function rm(){Cl(Wl),$t(null)}const ba={fibonacci:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:3,label:"3 points"},{value:5,label:"5 points"},{value:8,label:"8 points"},{value:13,label:"13 points"},{value:21,label:"21 points"}],linear:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:3,label:"3 points"},{value:4,label:"4 points"},{value:5,label:"5 points"},{value:6,label:"6 points"},{value:7,label:"7 points"},{value:8,label:"8 points"},{value:9,label:"9 points"},{value:10,label:"10 points"}],powers_of_2:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:4,label:"4 points"},{value:8,label:"8 points"},{value:16,label:"16 points"},{value:32,label:"32 points"},{value:64,label:"64 points"}],tshirt:[{value:null,label:"No estimate"},{value:1,label:"XS"},{value:2,label:"S"},{value:3,label:"M"},{value:5,label:"L"},{value:8,label:"XL"}]};function oe(){return Ce}function qw(e){Ce=e}function hi(e){const t=Ce.find(i=>i.id===e),n=(t==null?void 0:t.estimate_scale)||"fibonacci";return ba[n]||ba.fibonacci}function vi(e,t){if(e==null)return"No estimate";const i=hi(t).find(s=>s.value===e);return i?i.label:`${e} points`}function ya(e,t){return e==null||e===0?!1:!hi(t).some(i=>i.value===e)}function Nw(e){const t=Ce.find(a=>a.id===e),n=(t==null?void 0:t.estimate_scale)||"fibonacci",i=(ba[n]||ba.fibonacci).filter(a=>a.value!==null);if(n==="tshirt")return`This project uses t-shirt estimates (${i.map(r=>`${r.label}=${r.value}pt`).join(", ")}). Budget is in points.`;const s=i.map(a=>a.value).join(", ");return`${{fibonacci:"Fibonacci",linear:"Linear",powers_of_2:"Powers of 2"}[n]||n} scale: ${s}`}async function gt(){var t,n;const e=(t=A())==null?void 0:t.id;if(e)try{const i=await h.getProjects(e);if(((n=A())==null?void 0:n.id)!==e)return;Ce=i,cm(),lm()}catch(i){I("load projects",i)}}function lm(){const e=Q();if(e&&Ce.some(s=>s.id===e))return;const n=new URLSearchParams(window.location.search).get("project");if(n&&Ce.some(s=>s.id===n)){$t(n);return}const i=xp();if(i===Wl){e&&$t(null);return}if(i&&Ce.some(s=>s.id===i)){$t(i);return}Ce.length>0&&$t(Ce[0].id)}function cm(){const e=document.getElementById(va);e&&(e.innerHTML='<option value="">All projects</option>'+Ce.map(t=>`<option value="${m(t.id)}" data-hint="${m(t.key||"")}">${u(t.name)}</option>`).join(""),js())}function dm(){const e=xp();return e===Wl?null:e}function Hn(){const e=document.getElementById("projects-list");if(Ce.length===0){e.innerHTML=Y({icon:K.projects,heading:"No projects yet",description:"Create your first project to get started",cta:{label:"Create project",action:"showCreateProjectModal"}});return}e.innerHTML=Ce.map(t=>`
        <div class="grid-item" data-action="view-project" data-project-id="${m(t.id)}">
            <div class="grid-item-header">
                <div class="grid-item-icon" style="background: ${re(t.color)}20; color: ${re(t.color)}">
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
    `).join("")}function Ow(e){$t(e),N("issues")}function um(){document.getElementById("modal-title").textContent="Create Project",document.getElementById("modal-content").innerHTML=`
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
    `,G()}async function Hw(e){e.preventDefault();const t=A();if(!t){$("Create a team first before creating a project.","error");return}const n={name:document.getElementById("project-name").value,key:document.getElementById("project-key").value.toUpperCase(),description:document.getElementById("project-description").value,color:document.getElementById("project-color").value,estimate_scale:document.getElementById("project-estimate-scale").value,human_rituals_required:document.getElementById("project-human-rituals-required").checked};try{await h.createProject(t.id,n),await gt(),Hn(),H(),$("Project created!","success")}catch(i){I("create project",i)}return!1}async function Fw(e,t){e.preventDefault();const n={name:document.getElementById("project-name").value,description:document.getElementById("project-description").value,color:document.getElementById("project-color").value,estimate_scale:document.getElementById("project-estimate-scale").value,human_rituals_required:document.getElementById("project-human-rituals-required").checked};try{await h.updateProject(t,n),await gt(),Hn(),H(),$("Project updated!","success")}catch(i){I("update project",i)}return!1}async function Uw(e){const t=Ce.find(n=>n.id===e);if(t&&confirm(`Are you sure you want to delete "${t.name}"? This will delete all issues in this project.`))try{await h.deleteProject(e),await gt(),Hn(),H(),$("Project deleted","success")}catch(n){I("delete project",n)}}let Be=null;function pm(e,t){const n=document.getElementById(e);n&&(n.checked=t)}async function Gw(e){const t=document.getElementById("ps-default-epic");if(!t)return;t.disabled=!0,t.innerHTML='<option value="">None</option>';let n;try{n=await h.getIssues({project_id:e.id,issue_type:"epic",limit:500})||[]}catch{return}if(Be!==e.id)return;const i=n.filter(o=>o.id===e.default_epic_id||o.status!=="done"&&o.status!=="canceled"),s=e.default_epic_id&&!i.some(o=>o.id===e.default_epic_id)?`<option value="${m(e.default_epic_id)}">Current default (not an open epic)</option>`:"";t.innerHTML='<option value="">None</option>'+s+i.map(o=>`<option value="${m(o.id)}">${u(o.identifier)} ${u(o.title)}</option>`).join(""),t.value=e.default_epic_id||"",t.disabled=!1}async function wa(e,{tab:t="general",replace:n=!1,onlyIfView:i}={}){if(n||Xt(),Ce.length===0&&(await gt(),i&&C()!==i))return;e!==Be&&(jt=[]),Be=e,qn("projects");const s=Ce.find(r=>r.id===e);if(!s){$("Project not found","error"),N("projects");return}document.getElementById("project-settings-title").textContent=`${s.name} Settings`,document.getElementById("ps-name").value=s.name||"",document.getElementById("ps-key").value=s.key||"",document.getElementById("ps-description").value=s.description||"",document.getElementById("ps-color").value=s.color||"#6366f1",document.getElementById("ps-estimate-scale").value=s.estimate_scale||"fibonacci",document.getElementById("ps-default-sprint-budget").value=s.default_sprint_budget||"",document.getElementById("ps-unestimated-handling").value=s.unestimated_handling||"default_one_point",document.getElementById("ps-human-rituals-required").checked=s.human_rituals_required===!0,document.getElementById("ps-require-estimate-on-claim").checked=s.require_estimate_on_claim===!0,pm("ps-require-assignee-on-claim",s.require_assignee_on_claim===!0),pm("ps-require-epic-on-close",s.require_epic_on_close===!0),Gw(s),document.querySelectorAll(".view").forEach(r=>r.classList.add("hidden")),document.getElementById("project-settings-view").classList.remove("hidden");const o=fm(e,t),a=gm(e,o.tab);n?window.history.replaceState(o,"",a):window.history.pushState(o,"",a),hm(t)}const mm=["general","rules","sprint-rituals","close-rituals","claim-rituals"];function fm(e,t){return{view:"project-settings",settingsProjectId:e,tab:mm.includes(t)?t:"general"}}function gm(e,t){const n=`/projects/${encodeURIComponent(e)}/settings`;return t==="general"?n:`${n}?tab=${t}`}function hm(e){mm.includes(e)||(e="general");const t=Be;t&&window.location.pathname===`/projects/${encodeURIComponent(t)}/settings`&&window.history.replaceState(fm(t,e),"",gm(t,e)),document.querySelectorAll(".settings-tab").forEach(i=>{i.classList.toggle("active",i.dataset.tab===e)}),document.querySelectorAll(".settings-tab-content").forEach(i=>{i.classList.add("hidden")});const n=document.getElementById(`project-settings-tab-${e}`);n&&n.classList.remove("hidden"),e.endsWith("-rituals")&&(!jt||jt.length===0)&&ka()}function zw(){Be=null,jt=[]}async function Vw(){if(!Be)return;const e=document.getElementById("ps-name").value.trim();if(!e){$("Project name is required","error");return}const t={name:e,description:document.getElementById("ps-description").value,color:document.getElementById("ps-color").value};try{await h.updateProject(Be,t),await gt(),$("Settings saved","success");const n=Ce.find(i=>i.id===Be);n&&(document.getElementById("project-settings-title").textContent=`${n.name} Settings`)}catch(n){I("save project settings",n)}}async function Kw(){if(!Be)return;const e=document.getElementById("ps-default-sprint-budget").value,t=e?parseInt(e):null,n={estimate_scale:document.getElementById("ps-estimate-scale").value,default_sprint_budget:t,unestimated_handling:document.getElementById("ps-unestimated-handling").value,human_rituals_required:document.getElementById("ps-human-rituals-required").checked,require_estimate_on_claim:document.getElementById("ps-require-estimate-on-claim").checked},i=document.getElementById("ps-require-assignee-on-claim");i&&(n.require_assignee_on_claim=i.checked);const s=document.getElementById("ps-require-epic-on-close");s&&(n.require_epic_on_close=s.checked);const o=document.getElementById("ps-default-epic");o&&!o.disabled&&(n.default_epic_id=o.value||null);try{await h.updateProject(Be,n),await gt(),$("Settings saved","success")}catch(a){I("save settings",a)}}let jt=[];async function ka(){const e=Be;if(!e)return!1;try{const t=await h.getRituals(e);return e!==Be?!1:(jt=t,Ww(),!0)}catch(t){return I("load rituals",t),!1}}function Ww(){if(!document.getElementById("ps-sprint-rituals-list"))return;const e=jt.filter(i=>!i.trigger||i.trigger==="every_sprint"),t=jt.filter(i=>i.trigger==="ticket_close"),n=jt.filter(i=>i.trigger==="ticket_claim");Yl("ps-sprint-rituals-list",e,"sprint"),Yl("ps-close-rituals-list",t,"close"),Yl("ps-claim-rituals-list",n,"claim")}function Yl(e,t,n){const i=document.getElementById(e);if(!i)return;if(t.length===0){const o={sprint:"sprint close",close:"ticket close",claim:"ticket claim"};i.innerHTML=`<p class="empty-state">No ${o[n]} rituals configured.</p>`;return}const s=o=>m(o||"auto");i.innerHTML=t.map(o=>{let a="";if(o.group_name){const r=o.weight!=null&&o.weight!==1?` w:${o.weight}`:o.percentage!=null?` ${o.percentage}%`:"";a=`<span class="badge badge-ritual-group">${u(o.group_name)}${r}</span>`}return`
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
  `}).join("")}async function Yw(e){if(!Be)return;let t=[];try{t=await h.getRitualGroups(Be)}catch{}document.getElementById("modal-title").textContent="Create Ritual",document.getElementById("modal-content").innerHTML=`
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
        ${im(null)}
      </div>
      <button type="submit" class="btn btn-primary">Create Ritual</button>
    </form>
  `,G()}function Qw(){var n;const e=(n=document.getElementById("ritual-trigger"))==null?void 0:n.value,t=document.getElementById("ritual-conditions-section");t&&(t.style.display=e==="every_sprint"?"none":"")}function Zw(){const e=document.getElementById("ritual-group"),t=document.getElementById("ritual-group-create-inline"),n=document.getElementById("ritual-weight-group"),i=document.getElementById("ritual-percentage-group");if(e.value==="__create__")t.classList.remove("hidden"),n.classList.add("hidden"),i.classList.add("hidden");else if(t.classList.add("hidden"),e.value){const o=e.options[e.selectedIndex].dataset.mode;n.classList.toggle("hidden",o!=="random_one"),i.classList.toggle("hidden",o!=="percentage")}else n.classList.add("hidden"),i.classList.add("hidden")}async function vm(){const e=document.getElementById("ritual-group");if(e.value==="__create__"){const t=document.getElementById("ritual-new-group-name").value.trim();if(!t)throw $("Group name is required","error"),new Error("Group name required");const n=document.getElementById("ritual-new-group-mode").value;return(await h.createRitualGroup(Be,{name:t,selection_mode:n})).id}return e.value||null}async function Xw(e){var s;e.preventDefault();let t;try{t=am()}catch{return!1}let n;try{n=await vm()}catch{return!1}const i={name:document.getElementById("ritual-name").value,prompt:document.getElementById("ritual-prompt").value,trigger:document.getElementById("ritual-trigger").value,approval_mode:document.getElementById("ritual-mode").value,note_required:document.getElementById("ritual-note-required").checked,artifact:((s=document.getElementById("ritual-artifact"))==null?void 0:s.value)||null,conditions:t};if(n){i.group_id=n;const o=document.getElementById("ritual-weight"),a=document.getElementById("ritual-percentage");!document.getElementById("ritual-weight-group").classList.contains("hidden")&&o.value&&(i.weight=parseFloat(o.value)),!document.getElementById("ritual-percentage-group").classList.contains("hidden")&&a.value&&(i.percentage=parseFloat(a.value))}try{await h.createRitual(Be,i),await ka(),H(),$("Ritual created!","success")}catch(o){I("create ritual",o)}return!1}async function Jw(e){const t=jt.find(a=>a.id===e);if(!t)return;let n=[];try{n=await h.getRitualGroups(Be)}catch{}const i=n.find(a=>a.id===t.group_id),s=i&&i.selection_mode==="random_one",o=i&&i.selection_mode==="percentage";document.getElementById("modal-title").textContent="Edit Ritual",document.getElementById("modal-content").innerHTML=`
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
        ${im(t.conditions)}
      </div>
      <button type="submit" class="btn btn-primary">Save Changes</button>
    </form>
  `,G()}function ek(e,t){const n=i=>i&&Object.keys(i).length?JSON.stringify(Object.keys(i).sort().map(s=>[s,i[s]])):"";return n(e)===n(t)}async function tk(e,t){var a,r;e.preventDefault();let n;try{n=am()}catch{return!1}let i;try{i=await vm()}catch{return!1}const s={name:document.getElementById("ritual-name").value,prompt:document.getElementById("ritual-prompt").value,trigger:document.getElementById("ritual-trigger").value,approval_mode:document.getElementById("ritual-mode").value,note_required:document.getElementById("ritual-note-required").checked,artifact:((a=document.getElementById("ritual-artifact"))==null?void 0:a.value)||null,conditions:n,group_id:i||""},o=((r=jt.find(l=>l.id===t))==null?void 0:r.conditions)??null;if(ek(o,n)&&delete s.conditions,i){const l=document.getElementById("ritual-weight"),c=document.getElementById("ritual-percentage");!document.getElementById("ritual-weight-group").classList.contains("hidden")&&l.value&&(s.weight=parseFloat(l.value)),!document.getElementById("ritual-percentage-group").classList.contains("hidden")&&c.value&&(s.percentage=parseFloat(c.value))}try{await h.updateRitual(t,s),await ka(),H(),$("Ritual updated!","success")}catch(l){I("update ritual",l)}return!1}async function nk(e,t){if(confirm(`Delete ritual "${t}"? This cannot be undone.`))try{await h.deleteRitual(e),await ka(),$("Ritual deleted","success")}catch(n){I("delete ritual",n)}}se({"view-project":(e,t)=>{Ow(t.projectId)},"view-project-settings":(e,t)=>{wa(t.projectId)},"create-project":e=>{Hw(e)},"update-project":(e,t)=>{Fw(e,t.projectId)},"confirm-delete-project":(e,t)=>{Uw(t.projectId)},"edit-project-ritual":(e,t)=>{Jw(t.ritualId)},"delete-project-ritual":(e,t)=>{nk(t.ritualId,t.ritualName)},"create-project-ritual":e=>{Xw(e)},"update-project-ritual":(e,t)=>{tk(e,t.ritualId)},"toggle-ritual-conditions":()=>{Qw()},"ritual-group-change":()=>{Zw()}});function bm(){const t=new URLSearchParams(window.location.search).get("project");return t||dm()}function ik(e){const t=new URLSearchParams(window.location.search);e?t.set("project",e):t.delete("project");const n=t.toString(),i=n?`${window.location.pathname}?${n}`:window.location.pathname;history.replaceState(history.state,"",i)}const Ql={},ym=new Map;let Zl=null,Xl=null,Jl=null,Ps=null,ec=null,tc=null,nc=null,wm=!1;function sk(e){Object.assign(Ql,e)}function ok({beforeNavigate:e,detailRoute:t,detailPopstate:n,restoreProject:i,issueNavigate:s,epicNavigate:o,beforeScrollRestore:a}={}){e&&(Zl=e),t&&(Xl=t),n&&(Jl=n),i&&(Ps=i),s&&(ec=s),o&&(tc=o),a&&(nc=a)}function km(){return Object.keys(Ql)}const $m=["issues","query","board","sprints","epics","documents","rituals","my-issues"],_m={issue:"issues",issues:"issues",epic:"epics",sprint:"sprints",document:"documents",projects:"projects",people:"people"},ak={board:"issues",rituals:"projects"};function rk(e){const t=e==="my-issues"?"/":`/${e}`,n=$m.includes(e)?Q():null;return n?`${t}?project=${encodeURIComponent(n)}`:t}function lk(){document.querySelectorAll(".sidebar-nav .nav-item[data-view], .issues-layout-toggle a[data-view]").forEach(ic)}function ic(e){var i;const t=(i=e==null?void 0:e.dataset)==null?void 0:i.view;if(!t)return;const n=rk(t);e.getAttribute("href")!==n&&e.setAttribute("href",n)}function qs(e){const t=ak[e]||e;document.querySelectorAll(".nav-item").forEach(n=>{n.classList.toggle("active",n.dataset.view===t)})}function Em(){Zl&&Zl()}function N(e,t=!0,{transition:n=!1}={}){if(t&&Xt(),qn(e),t){let o;const a=bm();e==="my-issues"?o=a?`/?project=${a}`:"/":e==="issues"&&window.location.search?o=`/issues${window.location.search}`:$m.includes(e)&&a?o=`/${e}?project=${a}`:o=`/${e}`,history.pushState({view:e},"",o)}qs(e),Em();const i=()=>{document.querySelectorAll(".view").forEach(a=>a.classList.add("hidden"));const o=document.getElementById(`${e}-view`);o&&o.classList.remove("hidden")};n&&document.startViewTransition?document.startViewTransition(i):i();const s=Ql[e];s&&s(),t&&window.scrollTo(0,0)}const Ns={"gate-approvals":"inbox",approvals:"inbox",team:"people"},ck=new Set(["team","approvals","gate-approvals"]),dk={approvals:"kind=approvals","gate-approvals":"kind=approvals"};function xm(){var i;qn(null);const e=window.location.pathname.split("/").filter(Boolean),t=e.length===0?"my-issues":Ns[e[0]]||e[0],n=e.length<=1&&km().includes(t);document.querySelectorAll(".view").forEach(s=>s.classList.add("hidden")),n?((i=document.getElementById(`${t}-view`))==null||i.classList.remove("hidden"),qs(t)):qs(_m[e[0]]||null)}function sc(){var i;const t=window.location.pathname.split("/").filter(Boolean);Ps&&Ps(),C()||qn("my-issues");let n="my-issues";if(t.length===0||t[0]==="")N("my-issues",!1);else if(Xl&&Xl(t)){const s=_m[t[0]];s&&qs(s);return}else{if(n=t[0],Ns[n]){if(t.length===1&&ck.has(n)){const o=dk[n]||window.location.search.slice(1);history.replaceState({view:Ns[n]},"",`/${Ns[n]}${o?`?${o}`:""}`)}n=Ns[n]}km().includes(n)?N(n,!1):(n="my-issues",N("my-issues",!1))}(i=history.state)!=null&&i.view||history.replaceState({view:n},"",window.location.href)}function Xt(){ym.set(window.location.href,window.scrollY)}function oc(e){Xt(),history.pushState({view:"issue",identifier:e},"",`/issue/${e}`),ec&&ec(e)}function Im(e){Xt(),history.pushState({view:"epic",identifier:e},"",`/epic/${e}`),tc&&tc(e)}function Sm(){const e=ym.get(window.location.href);e!==void 0&&requestAnimationFrame(()=>{nc&&nc(),window.scrollTo(0,e)})}function Tm(){wm||(wm=!0,window.addEventListener("popstate",e=>{var t;if(Ps&&Ps({fromHistory:!0}),e.state&&Jl&&Jl(e.state)){Sm();return}(t=e.state)!=null&&t.view?N(e.state.view,!1):sc(),Sm()}))}let ac=[];function uk(e){const t=e.user_name||e.name||e.user_email||e.email||"Unknown";return{id:e.user_id||e.id,name:t,email:e.user_email||e.email||null,is_agent:!1,parent_user_id:null,parent_user_name:null}}function pk(e){return{id:e.id,name:e.name,email:null,is_agent:!0,parent_user_id:e.parent_user_id||null,parent_user_name:e.parent_user_name||null,avatar_url:e.avatar_url||null,kind:e.kind||null,registered_by_id:e.registered_by_id||null,idle:e.idle===!0}}function Os(e,t){const n=e().map(uk),i=t().map(pk);ac=[...n,...i]}function Pt(e){return e&&ac.find(t=>t.id===e)||null}function _t(e){return e?e.is_agent?e.name||"Agent":e.name||e.email||"User":null}function $a(e,t=!1){const n=u(e.name||e.email||"Unknown");if(!e.is_agent)return n;const i=e.parent_user_name?` (${u(e.parent_user_name)})`:" (agent)",s=t===!0?1:Number(t)||0;return`${s?`${"&nbsp;&nbsp;".repeat(s)}- `:""}${n}${i}`}function Hs({includeIdle:e=!1,keepId:t=null}={}){const n=ac.filter(b=>e||!b.idle||b.id===t),i=n.filter(b=>!b.is_agent),s=new Set(i.map(b=>b.id)),o=n.filter(b=>b.is_agent),a=new Set(o.map(b=>b.id)),r=(b,w)=>b.name.localeCompare(w.name),l=b=>b.registered_by_id&&a.has(b.registered_by_id),c=new Map,d=new Map;o.forEach(b=>{const[w,E]=l(b)?[c,b.registered_by_id]:[d,b.parent_user_id];w.has(E)||w.set(E,[]),w.get(E).push(b)});const p=[],f=(b,w)=>{p.push({assignee:b,indent:w}),(c.get(b.id)||[]).sort(r).forEach(k=>p.push({assignee:k,indent:2}))};return i.forEach(b=>{p.push({assignee:b,indent:!1}),(d.get(b.id)||[]).sort(r).forEach(w=>f(w,!0))}),o.filter(b=>!l(b)&&!s.has(b.parent_user_id)).sort(r).forEach(b=>f(b,!1)),p}function bi({keepId:e=null}={}){const t=document.getElementById("assignee-filter");if(!t)return;const n=e||t.value;let i=`
        <option value="">All Assignees</option>
        <option value="me">Assigned to me</option>
        <option value="unassigned">Unassigned</option>
    `;Hs({keepId:n}).forEach(({assignee:s,indent:o})=>{i+=`<option value="${m(s.id)}">${$a(s,o)}</option>`}),t.innerHTML=i,n&&(t.value=n)}function mk(e){const t=document.getElementById("assignee-filter");if(!t||!e)return;!Array.from(t.options).some(i=>i.value===e)&&Pt(e)&&bi({keepId:e}),t.value=e}let yi=[];function ht(){return yi}function fk(e){yi=Array.isArray(e)?e:[]}function gk(e){const t=Pp(e==null?void 0:e.avatar_url),n=m((e==null?void 0:e.name)||"Agent");return t?Pl(t)?`
        <div class="agent-avatar agent-avatar-purple">
          <img class="avatar-img" src="${m(t)}" alt="${n}">
        </div>
      `:`<div class="agent-avatar agent-avatar-purple avatar-emoji">${u(t)}</div>`:`
    <div class="agent-avatar agent-avatar-purple">
      <span class="agent-emoji">🤖</span>
      <span class="agent-initial">${n.charAt(0).toUpperCase()}</span>
    </div>
  `}async function hk(e){var t,n;if(e||(e=(t=A())==null?void 0:t.id),!!e)try{const i=await h.getTeamAgents(e);if(((n=A())==null?void 0:n.id)!==e)return;yi=i,Os(It,ht),bi()}catch(i){console.error("Failed to load team agents:",i),I("load team agents",i)}}async function Fs(e){var t;if(e||(e=(t=A())==null?void 0:t.id),!!e)try{yi=await h.getTeamAgents(e),Os(It,ht),bi(),vk()}catch(n){I("load agents",n)}}function vk(){var o;const e=document.getElementById("agents-list");if(!e)return;const t=(o=le())==null?void 0:o.id,n=yi.filter(a=>a.parent_user_id===t&&a.kind!=="session");if(n.length===0){e.innerHTML=Y({icon:K.dashboard,heading:"No agents yet",description:"Create an agent to give CLI automation its own identity"});return}const i=oe(),s=a=>{if(!a)return"Team-wide";const r=i.find(l=>l.id===a);return r?`Project ${r.key}`:"One project"};e.innerHTML=n.map(a=>{const r=m(a.id),l=yi.filter(d=>d.registered_by_id===a.id).length,c=[s(a.agent_project_id),a.can_register?`Registrar · ${l} session${l===1?"":"s"}`:null,`Created ${Le(a.created_at)}`].filter(Boolean).join(" · ");return`
      <a class="list-row-2line agent-link-row" href="/people/${r}" data-action="view-person" data-user-id="${r}">
        <div class="agent-link-avatar" aria-hidden="true">${gk(a)}</div>
        <div class="list-row-main">
          <div class="list-row-title">${u(a.name)}${a.is_active===!1?' <span class="badge badge-neutral">Deactivated</span>':""}</div>
          <div class="list-row-sub">${u(c)}</div>
        </div>
        <span class="list-row-right list-row-sub">Open profile</span>
      </a>`}).join("")}function bk(){const e=oe();document.getElementById("modal-title").textContent="Create Agent",document.getElementById("modal-content").innerHTML=`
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
  `;const t=document.getElementById("agent-project-scoped");t&&t.addEventListener("change",function(){document.getElementById("agent-project-select").style.display=this.checked?"block":"none"}),G()}function Lm(e,t,n=!1){const i=u(t),s=n?`<p>Then give each Claude Code session its own identity:</p>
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
  `,G()}async function yk(e){var r,l,c,d;e.preventDefault();const t=(r=A())==null?void 0:r.id;if(!t)return $("No team selected","error"),!1;const n=document.getElementById("agent-name").value.trim(),i=((l=document.getElementById("agent-avatar"))==null?void 0:l.value.trim())||null,s=document.getElementById("agent-project-scoped").checked,o=(c=document.getElementById("agent-project"))==null?void 0:c.value,a=!!((d=document.getElementById("agent-registrar"))!=null&&d.checked);try{let p;s&&o?p=await h.createProjectAgent(o,n,i,a):p=await h.createTeamAgent(t,n,i,a),H(),Lm("Agent Created",p.api_key,!!p.can_register),await Fs(),_a(p.id,{created:!0})}catch(p){I("create agent",p)}return!1}async function wk(e,t){if(confirm(`Generate a new API key for "${t}"? Existing keys will keep working.`))try{const n=await h.createAgentKey(e);Lm("New Agent Key",n.key),_a(e,{credentials:!0})}catch(n){I("generate agent key",n)}}async function kk(e,t,n){const i=n?`Make "${t}" a registrar? Its keys will only be able to register session identities and read; it will no longer be able to write as itself.`:`Stop "${t}" being a registrar? It will write as itself again; the session identities it registered keep working until their keys expire, and cannot be renewed.`;if(confirm(i))try{await h.updateAgent(e,{can_register:n}),$(n?"Agent is now a registrar":"Agent is no longer a registrar","success"),await Fs(),_a(e)}catch(s){I("change registrar",s)}}function _a(e,{deleted:t=!1,created:n=!1,credentials:i=!1}={}){window.dispatchEvent(new CustomEvent("chaotic:agent-changed",{detail:{agentId:e,deleted:t,created:n,credentials:i}}))}function $k(){const e=document.getElementById("new-agent-key").textContent;navigator.clipboard.writeText(e).then(()=>{$("Agent API key copied to clipboard","success")}).catch(()=>{$("Failed to copy","error")})}async function _k(e,t){if(confirm(`Delete agent "${t}"? This will revoke all its API keys and cannot be undone.`))try{await h.deleteAgent(e),$("Agent deleted","success"),await Fs(),_a(e,{deleted:!0})}catch(n){I("delete agent",n)}}se({"create-agent":e=>{yk(e)},"copy-agent-key":()=>{$k()},"dismiss-agent-modal":()=>{H(),Fs()},"delete-agent":(e,t)=>{e!=null&&e.type&&e.type!=="click"||_k(t.agentId,t.agentName)},"generate-agent-key":(e,t)=>{e!=null&&e.type&&e.type!=="click"||wk(t.agentId,t.agentName)},"toggle-agent-registrar":(e,t)=>{e!=null&&e.type&&e.type!=="click"||kk(t.agentId,t.agentName,t.canRegister!=="true")}});const Am=24,st=new Map,ke=new Map,Et=new Map;let Jt=null;function Ek(e){return Array.isArray(e)?[...e].map(String).sort():e}function Cm(e){const t=Object.entries(e||{}).filter(([,n])=>n!=null&&n!==""&&!(Array.isArray(n)&&n.length===0)).map(([n,i])=>[n,Ek(i)]).sort(([n],[i])=>n<i?-1:n>i?1:0);return JSON.stringify(t)}function Ea(e,t){for(ke.delete(e),ke.set(e,t);ke.size>Am;){const n=ke.keys().next().value;ke.delete(n)}Bm()}function Bm(){if(st.size===0)return;const e=new Set;ke.forEach(t=>t.ids.forEach(n=>e.add(n))),st.forEach((t,n)=>{e.has(n)||st.delete(n)})}function xk(e){return(e||[]).filter(t=>t&&t.id&&!t._isOptimistic)}function Dm(e){const t=ke.get(e);return t?(Ea(e,t),t.ids.map(n=>st.get(n)).filter(Boolean)):null}function rc(e){return st.get(e)}function Ik(e){var t;return((t=ke.get(e))==null?void 0:t.meta)||{}}function Mm(e,t){if(!e||!t)return!1;const n=Date.parse(e),i=Date.parse(t);return Number.isNaN(n)||Number.isNaN(i)?e>t:n>i}function lc(e){const t=st.get(e.id);if(!Mm(t==null?void 0:t.updated_at,e.updated_at)){if(e.description==null&&(t==null?void 0:t.description)!=null&&t.updated_at===e.updated_at){st.set(e.id,{...e,description:t.description});return}st.set(e.id,e)}}const cc=new Set;function Sk(e){return cc.add(e),()=>cc.delete(e)}function Rm(e,t,n){if(!Array.isArray(t))return;const i=xk(t);i.forEach(lc);const s=ke.get(e);Ea(e,{ids:i.map(o=>o.id),meta:n??(s==null?void 0:s.meta)??{}}),cc.forEach(o=>{try{o(e)}catch(a){console.error(a)}})}function Tk(e,t){const n=ke.get(e);n&&(n.meta=t)}function xa(e){e!=null&&e.id&&st.has(e.id)&&lc(e)}function Lk(e){ke.delete(e),Et.forEach((t,n)=>{t===e&&Et.delete(n)}),Jt===e&&(Jt=null),Bm()}function Ak(e){st.delete(e),ke.forEach(t=>{t.ids.includes(e)&&(t.ids=t.ids.filter(n=>n!==e))})}function Ia(e){Jt=e}function Ck(){return Jt}function jm(e,t){for(Et.delete(e),Et.set(e,t);Et.size>Am;)Et.delete(Et.keys().next().value)}function Bk(e){const t=Et.get(e);return t&&ke.has(t)?t:null}function Dk({maxQueries:e=3}={}){const t=[...ke.entries()].slice(-e),n=new Set(t.map(([s])=>s)),i=new Set;return t.forEach(([,s])=>s.ids.forEach(o=>i.add(o))),{queries:t.map(([s,o])=>[s,{ids:[...o.ids],meta:o.meta||{}}]),entities:[...i].map(s=>st.get(s)).filter(Boolean),views:[...Et.entries()].filter(([,s])=>n.has(s))}}function Mk(e){if(!e||!Array.isArray(e.queries))return;const t=new Map((e.entities||[]).filter(n=>n==null?void 0:n.id).map(n=>[n.id,n]));e.queries.forEach(([n,i])=>{ke.has(n)||!Array.isArray(i==null?void 0:i.ids)||(i.ids.forEach(s=>{t.has(s)&&lc(t.get(s))}),Ea(n,{ids:i.ids.filter(s=>st.has(s)),meta:i.meta||{}}))}),(e.views||[]).forEach(([n,i])=>{!Et.has(n)&&ke.has(i)&&jm(n,i)})}function Pm(e){const t=(e.labels||[]).map(i=>`${i.id}:${i.name}:${i.color}`).join(","),n=[e.status,e.priority,e.estimate,e.assignee_id,e.issue_type,e.title].map(i=>i??"").join("|");return`${e.id}|${e.updated_at}|${e.sprint_id??""}|${t}|${e.description==null?0:1}|${n}`}function qm(e,t){if(!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length)return!1;for(let n=0;n<e.length;n++)if(Pm(e[n])!==Pm(t[n]))return!1;return!0}const Nm=["status","priority"],Om=["assignee_id","sprint_id","issue_type"],Rk={assignee_id:"unassigned",sprint_id:"no_sprint"},jk=["scope","project_id","sort_by","order","limit"],Fn=e=>(e||[]).map(t=>String(t).toLowerCase());function Pk(e,t){if(e.search||t.search||t.sort_by==="random"||jk.some(n=>(e[n]??null)!==(t[n]??null))||t.label!==void 0&&t.label_match!=="any")return!1;for(const n of Nm)if(e[n]!==void 0&&(t[n]===void 0||!t[n].every(i=>e[n].includes(i))))return!1;for(const n of Om)if(e[n]!==void 0&&e[n]!==t[n])return!1;if(e.label!==void 0){if(t.label===void 0||e.label_match!==t.label_match)return!1;const n=Fn(e.label);if(!Fn(t.label).every(i=>n.includes(i)))return!1}if(e.exclude_label!==void 0){const n=Fn(t.exclude_label);if(!Fn(e.exclude_label).every(i=>n.includes(i)))return!1}return!0}function Hm(e){const t=e.label===void 0?null:Fn(e.label),n=e.exclude_label===void 0?null:Fn(e.exclude_label);return i=>{for(const s of Nm)if(e[s]!==void 0&&!e[s].includes(i[s]))return!1;for(const s of Om){if(e[s]===void 0)continue;const o=e[s]===Rk[s]?null:e[s];if((i[s]??null)!==o)return!1}if(t||n){const s=Fn((i.labels||[]).map(o=>o.name));if(t&&!t.some(o=>s.includes(o))||n&&n.some(o=>s.includes(o)))return!1}return!0}}function qk(e){if(e!=null&&e.search)return null;const t=Object.fromEntries(JSON.parse(Cm(e)));let n=null,i=null;if(ke.forEach((r,l)=>{if(n&&r.ids.length>=n.ids.length)return;let c;try{c=Object.fromEntries(JSON.parse(l))}catch{return}Pk(c,t)&&(n=r,i=l)}),!n)return null;Ea(i,n);const s=Hm(t),o=n.ids.map(r=>st.get(r)).filter(r=>r&&s(r)),a=t.limit;return{rows:o,complete:!(typeof a=="number"&&n.ids.length>=a)}}function Nk(){st.clear(),ke.clear(),Et.clear(),Jt=null}mt((e,t,n)=>{if(e==="currentTeam"){((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&Nk();return}if(e!=="issues"||Jt===null||!ke.has(Jt)||C()!=="issues")return;const i=ke.get(Jt);Rm(Jt,ne(),i.meta)});let en=0,wi=!1,Us=null,Sa=null,Gs=0;const Un=new Map;function Ta(){const e=document.getElementById("ws-status-badge");e&&(e.classList.toggle("hidden",en===0&&!wi),e.textContent=wi?"Stopped":"Offline",e.title=wi?"Live updates stopped — reload to try again":"Live updates disconnected — reconnecting")}function Ye(e,t){return Un.has(e)||Un.set(e,new Set),Un.get(e).add(t),()=>{var n;return(n=Un.get(e))==null?void 0:n.delete(t)}}function Ok(e){const t=Math.min(1e3*Math.pow(2,e),3e4),n=t*.25*(Math.random()*2-1);return Math.max(500,Math.round(t+n))}const Hk=1e3;function La(){Sa&&(clearTimeout(Sa),Sa=null)}const Fk="chaotic",dc=4001,Uk=4003,Gk="chaotic.bearer.";function zk(e){return[Fk,Gk+e]}function Fm(e,{isReconnect:t=!1}={}){Us&&(clearTimeout(Us),Us=null),La();const n=Iw();n&&(n.onopen=null,n.onmessage=null,n.onclose=null,n.onerror=null,n.close(),Gl(null)),!t&&(en>0||wi)&&(en=0,wi=!1,Ta());const i=h.getToken();if(!i)return;const s=++Gs,a=`${window.location.protocol==="https:"?"wss:":"ws:"}//${window.location.host}/ws?team_id=${encodeURIComponent(e)}`;try{const r=new WebSocket(a,zk(i));Gl(r);let l=!1;const c=()=>{if(l||s!==Gs)return;l=!0,La();const d=en>0;d&&$("Live updates reconnected","success"),en=0,Ta(),d&&uc({type:"reconnected",entity:"connection",data:{}})};r.onopen=()=>{s===Gs&&(console.log("WebSocket connected"),La(),Sa=setTimeout(c,Hk))},r.onmessage=d=>{if(s!==Gs)return;c();let p;try{p=JSON.parse(d.data)}catch(f){console.error("WebSocket: malformed message",f);return}uc(p)},r.onclose=d=>{if(s!==Gs)return;console.log("WebSocket disconnected"),La();const p=d==null?void 0:d.code;if(p===dc||p===Uk){Gl(null),en=0;const g=p===dc&&Al()===i;wi=!g,Ta();let b="forbidden";p===dc&&(b=g?"unauthorized":"superseded"),uc({type:b,entity:"connection",data:{code:p,teamId:e}});return}en++,en===1&&$("Live updates disconnected. Reconnecting...","warning"),Ta();const f=Ok(en-1);Us=setTimeout(()=>{Us=null,A()&&A().id===e&&Fm(e,{isReconnect:!0})},f)},r.onerror=d=>{console.error("WebSocket error:",d)}}catch(r){console.error("Failed to connect WebSocket:",r)}}function uc(e){const{type:t,entity:n,data:i}=e;if(!t||!n){console.warn("WebSocket: ignoring message with missing type/entity",e);return}const s={type:t,entity:n},o=Un.get(`${n}:${t}`);if(o)for(const l of o)try{l(i,s)}catch(c){console.error(`WebSocket handler error (${n}:${t}):`,c)}const a=Un.get(n);if(a)for(const l of a)try{l(i,s)}catch(c){console.error(`WebSocket handler error (${n}):`,c)}const r=Un.get("*");if(r)for(const l of r)try{l(i,s)}catch(c){console.error("WebSocket handler error (*):",c)}}mt(e=>{e==="currentProject"&&C()==="rituals"&&queueMicrotask(()=>Um())});async function Um(){const e=Q();if(e){qn("projects"),await wa(e,{tab:"sprint-rituals",replace:!0,onlyIfView:"projects"});return}const t=document.getElementById("rituals-content");t&&(t.innerHTML=Y({icon:K.projects,heading:"Select a project",description:"Rituals live in each project's settings. Pick a project in the sidebar switcher, or press P."}))}async function Vk(e,t){try{await h.approveAttestation(e,t),$("Ritual approved!","success"),await Xs(),Pc()}catch(n){I("approve ritual",n)}}function pc(e){return e==="document"?`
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
        `:""}function mc(e){var t,n;if(e==="document"){const i=(((t=document.getElementById("ritual-artifact-document"))==null?void 0:t.value)||"").trim();if(!i){$("This ritual requires the document you wrote for it.","error");return}return{document_id:i}}if(e==="url"){const i=(((n=document.getElementById("ritual-artifact-url"))==null?void 0:n.value)||"").trim();if(!i){$("This ritual requires a link to the artifact.","error");return}return{url:i}}return null}async function Gm(e,t,n,i="",s=null){document.getElementById("modal-title").textContent=`Sign off: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="complete-gate-ritual-form">
            <div class="form-group">
                <label for="gate-note">Note</label>
                <textarea id="gate-note" placeholder="Describe what was done..."></textarea>
            </div>
            ${pc(i)}
            <button type="submit" class="btn btn-primary">Sign off</button>
        </form>
    `,document.getElementById("complete-gate-ritual-form").addEventListener("submit",o=>{Kk(o,e,t,i,s,n)}),G()}async function Kk(e,t,n,i="",s=null,o=""){e.preventDefault();const a=document.getElementById("gate-note").value,r=mc(i);if(r===void 0)return!1;try{if(await h.completeGateRitual(t,n,a||null,r),$(o?`Signed off on ${o}.`:"Signed off.","success"),await Xs(),s)return H(),await s(),!1;const l=Y$();l&&!l.in_limbo?(H(),$("Limbo cleared! Next sprint is now active.","success")):Pc()}catch(l){I("complete gate ritual",l)}return!1}function Wk(e,t,n,i,s="",o=!0){document.getElementById("modal-title").textContent=`Attest: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="attest-ticket-ritual-form">
            ${i?`<p class="ritual-prompt-hint">${u(i)}</p>`:""}
            <div class="form-group">
                <label for="attest-ritual-note">Note (${o?"required":"optional"})</label>
                <textarea id="attest-ritual-note" placeholder="Describe what was done..." ${o?"required":""}></textarea>
            </div>
            ${pc(s)}
            <button type="submit" class="btn btn-primary">Attest</button>
        </form>
    `,document.getElementById("attest-ticket-ritual-form").addEventListener("submit",a=>{Yk(a,e,t,s,o)}),G()}async function Yk(e,t,n,i="",s=!0){e.preventDefault();const o=document.getElementById("attest-ritual-note").value.trim();if(s&&!o)return $("A note is required for this attestation.","error"),!1;const a=mc(i);if(a===void 0)return!1;try{await h.attestTicketRitual(t,n,o||null,a),$("Ritual attested!","success"),H(),await ho(n)}catch(r){I("attest ticket ritual",r)}return!1}async function Qk(e,t){try{await h.attestTicketRitual(e,t),$("Ritual attested!","success"),await ho(t)}catch(n){I("attest ticket ritual",n)}}async function Zk(e,t){try{await h.approveTicketRitual(e,t),$("Ritual approved!","success"),await ho(t)}catch(n){I("approve ticket ritual",n)}}function zm(e,t,n,i=null){document.getElementById("modal-title").textContent=`Reject: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="reject-ticket-ritual-form">
            <p class="ritual-prompt-hint">The gate stays pending and the ticket does not move. The attester is told why and can try again.</p>
            <div class="form-group">
                <label for="reject-ritual-note">Reason (required)</label>
                <textarea id="reject-ritual-note" placeholder="What has to change before this can pass?" required></textarea>
            </div>
            <button type="submit" class="btn btn-danger">Reject</button>
        </form>
    `,document.getElementById("reject-ticket-ritual-form").addEventListener("submit",s=>{Xk(s,e,t,n,i)}),G()}async function Xk(e,t,n,i,s=null){e.preventDefault();const o=document.getElementById("reject-ritual-note").value.trim();if(!o)return $("A rejection needs a reason.","error"),!1;try{await h.rejectTicketRitual(t,n,o),$(`"${i}" rejected. The attester has been told why.`,"success"),H(),s&&await s()}catch(a){I("reject ritual",a)}return!1}function Vm(e,t,n,i="",s=null){document.getElementById("modal-title").textContent=`Sign off: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="complete-ticket-ritual-form">
            <div class="form-group">
                <label for="ticket-ritual-note">Note</label>
                <textarea id="ticket-ritual-note" placeholder="Describe what was done..."></textarea>
            </div>
            ${pc(i)}
            <button type="submit" class="btn btn-primary">Sign off</button>
        </form>
    `,document.getElementById("complete-ticket-ritual-form").addEventListener("submit",o=>{Jk(o,e,t,i,s)}),G()}async function Jk(e,t,n,i="",s=null){e.preventDefault();const o=document.getElementById("ticket-ritual-note").value,a=mc(i);if(a===void 0)return!1;try{await h.completeTicketGateRitual(t,n,o||null,a),$("Signed off.","success"),H(),s?await s():await ho(n)}catch(r){I("complete ticket ritual",r)}return!1}se({"approve-ticket-ritual":(e,t)=>{Zk(t.ritualId,t.issueId)},"reject-ticket-ritual":(e,t)=>{zm(t.ritualId,t.issueId,t.ritualName,()=>ho(t.issueId))},"complete-ticket-ritual":(e,t)=>{Vm(t.ritualId,t.issueId,t.ritualName,t.ritualArtifact||"")},"attest-ticket-ritual-modal":(e,t)=>{Wk(t.ritualId,t.issueId,t.ritualName,t.ritualPrompt,t.ritualArtifact||"",t.ritualNoteRequired!=="")},"attest-ticket-ritual":(e,t)=>{Qk(t.ritualId,t.issueId)}});const fc=/\[\[([^[\]\n]{0,80})$/;function e$(e){return String(e||"").replace(/\s+/g," ").trim().replace(/[\\[\]`*_~<>&!|]/g,"\\$&")}function Km(e){return`/document/${encodeURIComponent(e)}`}function t$(e){return`[${e$(e.title)||"Untitled"}](${Km(e.id)})`}function n$(e,t=(n=>(n=globalThis.location)==null?void 0:n.origin)()){if(!e||typeof e!="string")return null;let i;try{i=new URL(e,t||"http://localhost")}catch{return null}if(t&&i.origin!==t||!/^(\/|https?:\/\/)/i.test(e)||e.startsWith("//"))return null;const s=i.pathname.match(/^\/document\/([^/]+)\/?$/);if(!s)return null;let o;try{o=decodeURIComponent(s[1])}catch{return null}return i$.test(o)?o:null}const i$=/^[A-Za-z0-9_-]{1,64}$/;function s$(e){for(const t of e.querySelectorAll("a")){const n=n$(t.getAttribute("href"));if(!n){t.classList.remove("doc-link"),t.classList.length||t.removeAttribute("class");continue}t.classList.add("doc-link"),t.dataset.action="open-linked-document",t.dataset.documentId=n}}const Wm=6;async function Ym(e){const t=A();if(!t)return[];const n=(e||"").trim();try{const i=await h.getDocuments(t.id,null,n||null,null,Wm);return(Array.isArray(i)?i:[]).slice(0,Wm).map(s=>({id:s.id,title:String(s.title||"").replace(/\s+/g," ").trim()||"Untitled",icon:s.icon||null}))}catch{return[]}}function Qm(e){const t=ft(e),n=document.createElement("template");return n.innerHTML=t,a$(n.content,r$),s$(n.content),n.innerHTML}function o$(e){return`/issue/${encodeURIComponent(e)}`}function a$(e,t){const n=document.createTreeWalker(e,NodeFilter.SHOW_TEXT,{acceptNode:function(o){let a=o.parentElement;for(;a&&a!==e;){if(a.tagName==="CODE"||a.tagName==="PRE"||a.tagName==="A")return NodeFilter.FILTER_REJECT;a=a.parentElement}return NodeFilter.FILTER_ACCEPT}},!1),i=[];let s;for(;s=n.nextNode();)i.push(s);i.forEach(o=>{t(o)})}function r$(e){const t=e.textContent;if(!t)return;const n=/\b([A-Z]{2,10}-\d+)\b/g,i=/(^|\s)@([a-zA-Z0-9._-]+)/g,s=n.test(t),o=i.test(t);if(!s&&!o)return;const a=document.createDocumentFragment();let r=0,l=!1;const c=/\b([A-Z]{2,10}-\d+)\b|(^|\s)@([a-zA-Z0-9._-]+)/g;let d;for(;(d=c.exec(t))!==null;)if(l=!0,d.index>r&&a.appendChild(document.createTextNode(t.slice(r,d.index))),d[1]){const p=d[1],f=document.createElement("a");f.href=o$(p),f.className="issue-link",f.textContent=p,a.appendChild(f),r=d.index+d[0].length}else if(d[3]){d[2]&&a.appendChild(document.createTextNode(d[2]));const p=document.createElement("span");p.className="mention",p.textContent="@"+d[3],a.appendChild(p),r=d.index+d[0].length}l&&(r<t.length&&a.appendChild(document.createTextNode(t.slice(r))),e.parentNode.replaceChild(a,e))}function zs(e){return e?Qm(e):""}function Gn(e){return e?Qm(e):""}const Aa=new Map;function gc(){var e;return`${((e=A())==null?void 0:e.id)??""}|${Q()??""}`}function ki(e,t,n){Aa.set(e,{key:t,value:n})}function Ca(e,t){const n=Aa.get(e);return n&&n.key===t?n.value:void 0}function Vs(e,...t){for(const n of t)n!==e&&Aa.delete(n)}function hc(){Aa.clear()}function Ba(e,t){if(e===t)return!0;try{return JSON.stringify(e)===JSON.stringify(t)}catch{return!1}}mt((e,t,n)=>{e==="currentTeam"&&((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&hc(),e==="currentUser"&&((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&hc()});function l$(e){if(e.mention_handle)return e.mention_handle;const t=e.user_name||e.name,n=e.user_email||e.email;return t?t.split(" ")[0].toLowerCase():n?n.split("@")[0].toLowerCase():"user"}function c$(e=[],t=[],{projectId:n}={}){const i=new Set,s=[];for(const o of e){const a=o.user_id||o.id;i.has(a)||(i.add(a),s.push({id:a,name:o.user_name||o.name||o.user_email||o.email||"User",email:o.user_email||o.email||"",handle:l$(o),isAgent:!1}))}for(const o of t)!o.mention_handle||o.is_active===!1||o.idle||i.has(o.id)||n!==void 0&&o.agent_project_id&&o.agent_project_id!==n||(i.add(o.id),s.push({id:o.id,name:o.name||"Agent",email:"",handle:o.mention_handle,isAgent:!0}));return s}function Zm(e,t={},n=6){const i=(e||"").toLowerCase();return c$(It(),ht(),t).filter(s=>!i||s.handle.includes(i)||s.name.toLowerCase().includes(i)||s.email.toLowerCase().includes(i)).slice(0,n)}function d$(e,t){return!(e.slice(0,t)+"\0"+e.slice(t)).replace(/(`{3,})[\s\S]*?(?:\1|$)/g,"").replace(/(`{1,2})[\s\S]*?\1/g,"").includes("\0")}function vc(e="new-comment",t="mention-suggestions",n={}){const i=document.getElementById(e),s=document.getElementById(t);if(!i||!s||(i.mentionContext=n,i.dataset.mentionsBound==="true"))return;i.dataset.mentionsBound="true";let o=-1,a=null,r=0,l=null,c=null;const d=()=>{s.classList.add("hidden"),s.innerHTML="",o=-1,a=null,c=null,r++,clearTimeout(l)},p=k=>{var _,L;const y=s.querySelectorAll(".mention-suggestion");y.length!==0&&(o=(k%y.length+y.length)%y.length,y.forEach((O,F)=>O.classList.toggle("highlighted",F===o)),(L=(_=y[o]).scrollIntoView)==null||L.call(_,{block:"nearest"}))},f=k=>{const y=i.selectionStart||0,_=i.value.slice(0,y).replace(/@([a-zA-Z0-9._-]*)$/,`@${k} `),L=i.value.slice(y);i.value=_+L,i.focus(),d()},g=k=>{const y=i.selectionStart||0,_=i.value.slice(0,y),L=_.match(fc);if(!L){d();return}const O=_.slice(0,L.index)+t$(k);i.value=O+i.value.slice(y),i.focus(),i.setSelectionRange(O.length,O.length),d(),i.dispatchEvent(new Event("input",{bubbles:!0}))},b=(k,y)=>{if(!k.length){d();return}c=y,s.innerHTML=k.map(_=>`
            <button type="button" class="mention-suggestion doc-ref-suggestion">
                <span class="mention-name">${_.icon?`${u(_.icon)} `:""}${u(_.title)}</span>
                <span class="mention-handle">document</span>
            </button>
        `).join(""),s.classList.remove("hidden"),a=_=>g(k[_]),s.querySelectorAll(".mention-suggestion").forEach((_,L)=>{_.addEventListener("click",()=>g(k[L])),_.addEventListener("mouseenter",()=>p(L))}),p(0)},w=k=>{const y=++r;clearTimeout(l),l=setTimeout(async()=>{const _=await Ym(k);if(y!==r)return;const L=i.selectionStart||0,O=i.value.slice(0,L).match(fc);!O||O[1]!==k||i.hidden||document.activeElement===i&&b(_,k)},150)},E=()=>{if(r++,clearTimeout(l),i.hidden){d();return}const k=i.selectionStart||0;if(d$(i.value,k)){d();return}const y=i.value.slice(0,k),_=y.match(fc);if(_){c!==_[1]&&d(),c===null&&w(_[1]);return}const L=y.match(/(^|\s)@([a-zA-Z0-9._-]*)$/);if(!L){d();return}const O=L[2].toLowerCase(),F=Zm(O,i.mentionContext||{});if(!F.length){d();return}s.innerHTML=F.map(R=>`
            <button type="button" class="mention-suggestion" data-handle="${m(R.handle)}">
                <span class="mention-name">${u(R.name)}${R.isAgent?' <span class="mention-kind">agent</span>':""}</span>
                <span class="mention-handle">@${u(R.handle)}</span>
            </button>
        `).join(""),s.classList.remove("hidden"),a=R=>f(F[R].handle),s.querySelectorAll(".mention-suggestion").forEach((R,ee)=>{R.addEventListener("click",()=>f(R.dataset.handle)),R.addEventListener("mouseenter",()=>p(ee))}),p(0)};i.addEventListener("input",E),i.addEventListener("click",E),i.addEventListener("keydown",k=>{const y=!s.classList.contains("hidden");if(k.key==="Escape"&&y){k.preventDefault(),k.stopPropagation(),d();return}y&&(k.key==="ArrowDown"?(k.preventDefault(),p(o+1)):k.key==="ArrowUp"?(k.preventDefault(),p(o-1)):(k.key==="Enter"||k.key==="Tab")&&s.querySelectorAll(".mention-suggestion")[o]&&a&&(k.preventDefault(),a(o)))}),i.addEventListener("blur",()=>{setTimeout(d,150)})}let De=null,Xm=!1,zn=!1,Jm="new-comment";function u$(){return De||(De=document.createElement("div"),De.className="quote-tooltip",De.setAttribute("role","button"),De.setAttribute("tabindex","0"),De.setAttribute("aria-label","Quote selection in comment"),De.textContent="Quote",De.addEventListener("keydown",e=>{(e.key==="Enter"||e.key===" ")&&(e.preventDefault(),e.stopPropagation(),Da())}),De.addEventListener("mousedown",e=>{e.preventDefault(),e.stopPropagation()}),De.addEventListener("click",e=>{e.preventDefault(),e.stopPropagation(),Da()}),document.body.appendChild(De),De)}function ef(e,t){const n=u$();n.style.display="flex",zn=!0,n.style.left=`${e}px`,n.style.top=`${t-8}px`,n.style.transform="translate(-50%, -100%)",requestAnimationFrame(()=>{if(!zn)return;const i=n.getBoundingClientRect();i.left<4&&(n.style.left=`${4+i.width/2}px`),i.right>window.innerWidth-4&&(n.style.left=`${window.innerWidth-4-i.width/2}px`),i.top<4&&(n.style.top=`${t+8}px`,n.style.transform="translate(-50%, 0)")})}function Ks(){De&&(De.style.display="none"),zn=!1}function p$(){return zn}function tf(e){if(!e)return null;const t=e.nodeType===Node.TEXT_NODE?e.parentElement:e;return t&&(t.closest(".description-content")||t.closest(".comment-content")||t.closest(".document-content"))||null}function bc(){const e=window.getSelection();if(!e||e.isCollapsed||!e.rangeCount)return null;const t=e.getRangeAt(0),n=tf(t.startContainer),i=tf(t.endContainer);return!n||!i||n!==i?null:e.toString().trim()||null}function m$(e){return e.split(`
`).map(t=>`> ${t}`).join(`
`)}function Da(e=Jm){const t=bc();if(!t)return!1;const n=document.getElementById(e);if(!n)return!1;const i=m$(t),s=n.value,o=s&&!s.endsWith(`

`)?s.endsWith(`
`)?`
`:`

`:"";return n.value=s+o+i+`

`,n.dispatchEvent(new Event("input",{bubbles:!0})),window.getSelection().removeAllRanges(),Ks(),n.focus(),n.setSelectionRange(n.value.length,n.value.length),n.scrollIntoView&&n.scrollIntoView({behavior:"smooth",block:"nearest"}),!0}function f$(){var i;if(!bc())return!1;const t=window.getSelection().getRangeAt(0),n=((i=t.getBoundingClientRect)==null?void 0:i.call(t))??{left:0,width:0,top:0};return ef(n.left+n.width/2,n.top),!0}function g$(e){const t=e.clientX,n=e.clientY;setTimeout(()=>{if(!bc()){Ks();return}ef(t,n)},10)}function nf({containerId:e="issue-detail-content",textareaId:t="new-comment",signal:n}={}){const i=document.getElementById(e);i&&(Jm=t,i.addEventListener("mouseup",g$,n?{signal:n}:void 0),Xm||(Xm=!0,document.addEventListener("mousedown",s=>{zn&&De&&!De.contains(s.target)&&Ks()}),document.addEventListener("selectionchange",()=>{zn&&setTimeout(()=>{const s=window.getSelection();(!s||s.isCollapsed)&&Ks()},50)}),document.addEventListener("keydown",s=>{s.key==="Escape"&&zn&&(s.stopImmediatePropagation(),Ks())}),document.addEventListener("keyup",s=>{s.key!=="Escape"&&f$()})))}function sf(e){return e?e.replace(/^#{1,6}\s+/gm,"").replace(/\*\*([^*]+)\*\*/g,"$1").replace(/\*([^*]+)\*/g,"$1").replace(/__([^_]+)__/g,"$1").replace(/_([^_]+)_/g,"$1").replace(/`([^`]+)`/g,"$1").replace(/\[([^\]]+)\]\([^)]+\)/g,"$1").replace(/^[-*+]\s+/gm,"").replace(/^\d+\.\s+/gm,"").replace(/^>\s+/gm,"").replace(/\n+/g," ").trim():""}let gn=[],Ws=[],Ma=null,pe=new Set,$i="list",Vn=!1,yc=null,Ra=null,wc=null,kc=null,Ys=null,$c=0,of=0;function ja(e){if(Ys!==e)return!1;const t=document.getElementById("document-detail-view");return!!t&&!t.classList.contains("hidden")}const _c=Vy();(_c==="list"||_c==="grid")&&($i=_c);function af(e){if(e!=="list"&&e!=="grid")return;$i=e,e==="grid"&&Vn&&Ec(),Ky(e);const t=document.getElementById("doc-view-list"),n=document.getElementById("doc-view-grid");t&&n&&(t.classList.toggle("active",e==="list"),n.classList.toggle("active",e==="grid"));const i=document.getElementById("doc-select-btn");i&&i.classList.toggle("hidden",e==="grid"),tn()}function rf(){if($i!=="list")return;Vn=!0,pe.clear();const e=document.getElementById("doc-select-btn");e&&(e.textContent="Cancel",e.dataset.action="exit-selection-mode"),tn(),Ei()}function Ec(){Vn=!1,pe.clear();const e=document.getElementById("doc-select-btn");e&&(e.textContent="Select",e.dataset.action="enter-selection-mode"),tn(),Ei()}function h$(){yc&&clearTimeout(yc),yc=setTimeout(()=>{tn()},300)}function lf(){const e=document.getElementById("doc-search");e&&(e.value=""),tn()}async function v$(){lf()}function b$(){var i;const e=document.getElementById("doc-filter-chips");if(!e)return;const t=((i=document.getElementById("doc-search"))==null?void 0:i.value)||"",n=[];if(t&&n.push(`<span class="filter-chip">Search: "${u(t)}" <button class="chip-clear" data-action="clear-doc-search">×</button></span>`),n.length>0){let s=n.join(" ");n.length>1&&(s+=' <button class="btn btn-secondary btn-tiny" data-action="clear-all-doc-filters">Clear all</button>'),e.innerHTML=s,e.classList.remove("hidden")}else e.innerHTML="",e.classList.add("hidden")}function y$(){return gn}function tn(){var n,i,s;const e=((i=(n=document.getElementById("doc-search"))==null?void 0:n.value)==null?void 0:i.toLowerCase())||"",t=((s=document.getElementById("doc-sort"))==null?void 0:s.value)||"updated_desc";b$(),Ws=gn.filter(o=>{var a,r;if(e){const l=(a=o.title)==null?void 0:a.toLowerCase().includes(e),c=(r=o.content)==null?void 0:r.toLowerCase().includes(e);if(!l&&!c)return!1}return!0}),Ws.sort((o,a)=>{switch(t){case"title_asc":return(o.title||"").localeCompare(a.title||"");case"title_desc":return(a.title||"").localeCompare(o.title||"");case"updated_asc":return new Date(o.updated_at)-new Date(a.updated_at);case"updated_desc":default:return new Date(a.updated_at)-new Date(o.updated_at)}}),x$("",$i)}let _i=0;async function w$(){var i;const e=Ma||((i=A())==null?void 0:i.id);if(!e)return;const t=++_i,n=Q()||null;try{const s=await h.getDocuments(e,n);if(t!==_i)return;ki("documents",`${e}|${n??""}`,s),gn=s,tn()}catch(s){if(t!==_i)return;const o=document.getElementById("documents-list");o&&(o.innerHTML=Y({icon:K.documents,heading:"Failed to load documents",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-documents"},variant:"error"})),I("load documents",s)}}mt(e=>{e==="currentProject"&&C()==="documents"&&w$()});async function Kn(e,t=null,{fromMemory:n=!1}={}){var r;if(e||(e=(r=A())==null?void 0:r.id),!e)return;Ma=e,Wp(-1);const i=++_i;t===null&&(t=Q()||null);const s=`${e}|${t??""}`,o=n?Ca("documents",s):void 0,a=document.getElementById("documents-list");o?(gn=o,tn()):a&&(a.innerHTML=Array(4).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="width: 24px"><div class="skeleton" style="width: 24px; height: 24px; border-radius: 4px;"></div></div>
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div class="skeleton skeleton-meta" style="margin-top: 6px;"></div>
            </div>
        </div>
    `).join(""));try{const l=await h.getDocuments(e,t);if(i!==_i)return;ki("documents",s,l);const c=o&&Ba(gn,l);gn=l;const d=document.getElementById("doc-view-list"),p=document.getElementById("doc-view-grid");d&&p&&(d.classList.toggle("active",$i==="list"),p.classList.toggle("active",$i==="grid")),c||tn()}catch(l){if(i!==_i)return;const c=document.getElementById("documents-list");c&&(c.innerHTML=Y({icon:K.documents,heading:"Failed to load documents",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-documents"},variant:"error"})),I("load documents",l)}}function cf(){var t,n;if(C()!=="documents"||!((t=document.getElementById("document-detail-view"))!=null&&t.classList.contains("hidden")))return;const e=Ma||((n=A())==null?void 0:n.id);e&&Kn(e).catch(i=>console.error("Failed to refresh documents list:",i))}function k$(){return Ys&&ja(Ys)?Ys:null}function xc(e){ja(e)&&Ie(e,!1,{refresh:!0})}function df(e,t){ja(e)&&($(t?`Document "${t}" was deleted`:"This document was deleted, or you can no longer see it","warning"),N("documents"))}function $$(e){return!e||e.length===0?"":e.slice(0,2).map(t=>`<span class="issue-label" style="background: ${re(t.color)}20; color: ${re(t.color)}">${u(t.name)}</span>`).join(" ")+(e.length>2?` <span class="text-muted">+${e.length-2}</span>`:"")}function _$(e){const t=e.labels&&e.labels.length>0?`<div class="grid-item-labels">${$$(e.labels)}</div>`:"";return`
    <div class="grid-item" data-doc-id="${m(e.id)}" data-action="view-document" data-document-id="${m(e.id)}">
      <div class="grid-item-header">
        <div class="grid-item-icon" style="background: var(--bg-tertiary)">
          ${u(e.icon)||"📄"}
        </div>
        <div class="grid-item-title">${u(e.title)}</div>
      </div>
      ${t}
      <div class="grid-item-description">${e.content?u(sf(e.content).substring(0,100))+"...":"No content"}</div>
      <div class="grid-item-footer">
        <span>${e.project_id?"":'<span class="badge badge-secondary" title="Team-wide document">Global</span> '}${e.sprint_id?'<span class="badge badge-info" title="Sprint document">Sprint</span> ':""}${e.author_name?`By ${u(e.author_name)} · `:""}Updated ${new Date(e.updated_at).toLocaleDateString()}</span>
      </div>
    </div>
  `}function E$(e){const t=e.labels&&e.labels.length>0?e.labels.slice(0,2).map(r=>`<span class="issue-label" style="background: ${re(r.color)}20; color: ${re(r.color)}">${u(r.name)}</span>`).join(" ")+(e.labels.length>2?` <span class="text-muted">+${e.labels.length-2}</span>`:""):"",n=[];e.project_id||n.push('<span class="badge badge-secondary badge-small">Global</span>'),e.sprint_id&&n.push('<span class="badge badge-info badge-small">Sprint</span>');const i=e.content?sf(e.content).substring(0,80):"No content",s=Vn?`<div class="document-list-checkbox" data-action="toggle-doc-selection" data-doc-id="${m(e.id)}">
         <input type="checkbox" id="doc-check-${e.id}" ${pe.has(e.id)?"checked":""}>
       </div>`:"";return`
    <div class="list-item document-list-item${Vn&&pe.has(e.id)?" selected":""}" data-action="${Vn?"toggle-doc-selection":"view-document"}" data-document-id="${m(e.id)}" data-doc-id="${m(e.id)}">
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
  `}function x$(e="",t="list"){var c;const n=document.getElementById("documents-list");if(!n)return;pe.clear(),Ei();const i=Ws;if(i.length===0){const d=(c=document.getElementById("doc-search"))==null?void 0:c.value,p=Q(),f=d||p;n.innerHTML=Y({icon:f?K.search:K.documents,heading:f?"No documents match your filters":"No documents yet",description:f?"Try different search terms or filters":"Create your first document to get started",...!f&&{cta:{label:"Create document",action:"showCreateDocumentModal"}}});return}const s=t==="grid"?_$:E$,o=t==="grid"?"documents-grid":"documents-list-view";if(!e){n.innerHTML=`<div class="${o}">${i.map(s).join("")}</div>`;return}const a={},r=oe();i.forEach(d=>{let p,f;if(e==="project")if(p=d.project_id||"__global__",p==="__global__")f="Global (Team-wide)";else{const g=r.find(b=>b.id===d.project_id);f=g?g.name:"Unknown Project"}else e==="sprint"&&(p=d.sprint_id||"__no_sprint__",f=d.sprint_id?"Sprint":"No Sprint");a[p]||(a[p]={label:f,docs:[]}),a[p].docs.push(d)});let l="";for(const[d,p]of Object.entries(a)){const f=t==="grid"?"doc-group-content grid":"doc-group-content";l+=`
      <div class="doc-group">
        <div class="doc-group-header">
          <span class="doc-group-title">${u(p.label)}</span>
          <span class="doc-group-count">${p.docs.length}</span>
        </div>
        <div class="${f}">
          ${p.docs.map(s).join("")}
        </div>
      </div>
    `}n.innerHTML=l}function I$(e){pe.has(e)?pe.delete(e):pe.add(e);const t=document.getElementById(`doc-check-${e}`);t&&(t.checked=pe.has(e));const n=document.querySelector(`.grid-item[data-doc-id="${e}"]`);n&&n.classList.toggle("selected",pe.has(e)),Ei()}function S$(){Ws.forEach(e=>pe.add(e.id)),Ws.forEach(e=>{const t=document.getElementById(`doc-check-${e.id}`);t&&(t.checked=!0);const n=document.querySelector(`.grid-item[data-doc-id="${e.id}"]`);n&&n.classList.add("selected")}),Ei()}function uf(){pe.forEach(e=>{const t=document.getElementById(`doc-check-${e}`);t&&(t.checked=!1);const n=document.querySelector(`.grid-item[data-doc-id="${e}"]`);n&&n.classList.remove("selected")}),pe.clear(),Ei()}function Ei(){const e=document.getElementById("doc-bulk-actions");e&&(Vn?(e.classList.remove("hidden"),pe.size>0?e.innerHTML=`
        <span class="bulk-count">${pe.size} selected</span>
        <button class="btn btn-secondary btn-small" data-action="show-bulk-move-modal">Move to Project</button>
        <button class="btn btn-danger btn-small" data-action="bulk-delete-documents">Delete</button>
        <button class="btn btn-secondary btn-small" data-action="select-all-docs">Select All</button>
        <button class="btn btn-secondary btn-small" data-action="clear-doc-selection">Clear</button>
        <button class="btn btn-secondary btn-small" data-action="exit-selection-mode">Done</button>
      `:e.innerHTML=`
        <span class="bulk-count">Select documents</span>
        <button class="btn btn-secondary btn-small" data-action="select-all-docs">Select All</button>
        <button class="btn btn-secondary btn-small" data-action="exit-selection-mode">Done</button>
      `):(e.classList.add("hidden"),e.innerHTML=""))}async function T$(){if(pe.size===0){$("No documents selected","error");return}const t=oe().map(n=>`<option value="${n.id}">${u(n.name)}</option>`).join("");document.getElementById("modal-title").textContent=`Move ${pe.size} Document${pe.size>1?"s":""}`,document.getElementById("modal-content").innerHTML=`
    <form data-action="handle-bulk-move">
      <div class="form-group">
        <label for="bulk-move-project">Move to Project</label>
        <select id="bulk-move-project" required>
          <option value="">Global (Team-wide)</option>
          ${t}
        </select>
      </div>
      <p class="text-muted">This will move ${pe.size} selected document${pe.size>1?"s":""} to the chosen project.</p>
      <button type="submit" class="btn btn-primary">Move Documents</button>
    </form>
  `,G()}async function L$(e){var a,r;e.preventDefault();const t=document.getElementById("bulk-move-project").value||null,n=Array.from(pe);let i=0;const s=[];for(const l of n)try{await h.updateDocument(l,{project_id:t}),i++}catch(c){console.error(`Failed to move document ${l}:`,c),s.push(((a=gn.find(d=>d.id===l))==null?void 0:a.title)||l)}H(),uf(),s.length===0?$(`Moved ${i} document${i>1?"s":""}!`,"success"):$(`Moved ${i}, failed to move: ${s.join(", ")}`,"warning");const o=(r=A())==null?void 0:r.id;return await Kn(o),!1}async function A$(){var o,a;if(pe.size===0){$("No documents selected","error");return}const e=pe.size;if(!confirm(`Are you sure you want to delete ${e} document${e>1?"s":""}? This cannot be undone.`))return;const t=Array.from(pe);let n=0;const i=[];for(const r of t)try{await h.deleteDocument(r),n++}catch(l){console.error(`Failed to delete document ${r}:`,l),i.push(((o=gn.find(c=>c.id===r))==null?void 0:o.title)||r)}Ec(),i.length===0?$(`Deleted ${n} document${n>1?"s":""}!`,"success"):$(`Deleted ${n}, failed to delete: ${i.join(", ")}`,"warning");const s=(a=A())==null?void 0:a.id;await Kn(s)}async function C$(e){const t=/Mac|iPhone|iPad/.test(navigator.userAgent)?"⌘":"Ctrl";try{const n=await h.getDocumentComments(e.id);return`
      <div class="comments-section" id="doc-comments-section">
        <h3>Comments</h3>
        <div class="comments-list">${n.length===0?'<div class="comments-empty">No comments yet</div>':n.map(s=>{var o,a;return`
          <div class="comment" data-comment-id="${m(s.id)}">
            <div class="comment-avatar">${((a=(o=s.author_name)==null?void 0:o.charAt(0))==null?void 0:a.toUpperCase())||"U"}</div>
            <div class="comment-body">
              <div class="comment-header">
                <span class="comment-author">${u(s.author_name||"Unknown")}</span>
                ${ca(s.author)}
                <span class="comment-date">${Ne(s.created_at)}</span>
              </div>
              <div class="comment-content markdown-body">${zs(s.content)}</div>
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
    `}}function B$(e,t,n=null){const i=document.getElementById("new-doc-comment");if(!i)return;const s=Ip(e);s&&(i.value=s),i.addEventListener("input",()=>{ra(e,i.value)},{signal:t}),i.addEventListener("keydown",o=>{var a;o.key==="Enter"&&(o.metaKey||o.ctrlKey)&&(o.preventDefault(),(a=i.closest("form"))==null||a.requestSubmit())},{signal:t}),vc("new-doc-comment","doc-mention-suggestions",{projectId:n})}async function Ie(e,t=!0,{refresh:n=!1}={}){const i=n?$c:++$c,s=++of,o=()=>i!==$c||n&&(s!==of||!ja(e));try{t&&Xt();const a=await h.getDocument(e);if(o())return;Ys=a.id,t&&history.pushState({documentId:e},"",`/document/${e}`);const r=document.getElementById("document-detail-view");n||(document.querySelectorAll(".view").forEach(S=>S.classList.add("hidden")),r.classList.remove("hidden"));const l=await C$(a);let c=null,d=null,p=!1;if(a.project_id){const U=oe().find(x=>x.id===a.project_id);if(c=U?U.name:null,a.sprint_id)try{const x=await h.getSprint(a.sprint_id);d=x?x.name:null}catch(x){console.error("Failed to load sprint name:",x),p=!0}}let f=a.content||"";const g=Z.lexer(f);a.title&&g.length>0&&g[0].type==="heading"&&g[0].depth===1&&g[0].text.trim()===a.title.trim()&&(f=f.slice(g[0].raw.length).trimStart());const b=y$(),w=b.findIndex(S=>S.id===a.id),E=w>0?b[w-1]:null,k=w>=0&&w<b.length-1?b[w+1]:null,y=w>=0,_=C()||"documents",L=a.labels&&a.labels.length>0?a.labels.map(S=>`
          <span class="issue-label" style="background: ${re(S.color)}20; color: ${re(S.color)}">
            ${u(S.name)}
            <button class="btn-remove-label" data-action="remove-label-from-doc" data-document-id="${m(a.id)}" data-label-id="${m(S.id)}" title="Remove label">&times;</button>
          </span>
        `).join(""):'<span class="text-muted">No Labels</span>';let O='<span class="text-muted">None</span>';try{const S=await h.getDocumentIssues(a.id);S.length>0&&(O=S.map(U=>`
          <div class="linked-item">
            <span class="linked-item-id">${u(U.identifier)}</span>
            <span class="linked-item-title">${u(U.title)}</span>
            <button class="btn btn-danger btn-tiny" data-action="unlink-document-issue" data-document-id="${m(a.id)}" data-issue-id="${m(U.id)}" title="Unlink">&times;</button>
          </div>
        `).join(""))}catch(S){console.error("Failed to load linked issues:",S),O=`<span class="sidebar-load-error">Couldn't load linked issues</span>`}if(o())return;r.querySelector("#document-detail-content").innerHTML=`
      <div class="detail-layout">
        <div class="detail-main">
          <div class="issue-detail-nav">
            <button class="back-link" data-action="navigate-to" data-view="${m(_)}">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
              Back
            </button>
            ${y?`
            <div class="issue-nav-arrows">
              <button class="issue-nav-btn" ${E?`data-action="view-document" data-document-id="${m(E.id)}"`:"disabled"} title="Previous document">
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

          <div class="document-content markdown-body">${f?Gn(f):'<p class="text-muted">No content</p>'}</div>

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
              <span class="property-value-static">${u(a.author_name||"Unknown")} ${ca(a.author)}</span>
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
              ${O}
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
    `,Ra&&Ra.abort(),Ra=new AbortController;const{signal:F}=Ra,R=r.querySelector(".sidebar-overflow-trigger"),ee=r.querySelector(".overflow-menu-dropdown");if(R&&ee){const S=()=>{ee.classList.add("hidden"),R.setAttribute("aria-expanded","false")},U=()=>{const x=ee.classList.toggle("hidden");R.setAttribute("aria-expanded",String(!x))};R.addEventListener("click",U,{signal:F}),document.addEventListener("click",x=>{!R.contains(x.target)&&!ee.contains(x.target)&&S()},{signal:F}),ee.addEventListener("keydown",x=>{x.key==="Escape"&&(S(),R.focus())},{signal:F})}B$(a.id,F,a.project_id||null),nf({containerId:"document-detail-content",textareaId:"new-doc-comment",signal:F}),wc=E?E.id:null,kc=k?k.id:null;const W=S=>{if((S.metaKey||S.ctrlKey)&&S.shiftKey&&(S.key===">"||S.key==="."||S.code==="Period")&&Da("new-doc-comment")){S.preventDefault();return}S.metaKey||S.ctrlKey||S.altKey||document.getElementById("document-detail-view").classList.contains("hidden")||S.target.tagName==="INPUT"||S.target.tagName==="TEXTAREA"||S.target.tagName==="SELECT"||S.target.isContentEditable||document.querySelector(".modal-overlay:not(.hidden)")||(S.key==="ArrowLeft"&&wc?(S.preventDefault(),Ie(wc)):S.key==="ArrowRight"&&kc&&(S.preventDefault(),Ie(kc)))};document.addEventListener("keydown",W,{signal:F})}catch(a){o()||(n?(a==null?void 0:a.status)===404?df(e):console.error("Failed to refresh document detail:",a):I("load document",a))}}async function Pa(e,t,n=null,i=!1){const s=document.getElementById(e);if(s){if(!t){s.innerHTML='<option value="">Select project first</option>',s.disabled=!0;return}try{const o=await h.getSprints(t);let a=n;if(i&&!n){const l=o.find(c=>c.status==="active");l&&(a=l.id)}const r=o.map(l=>`<option value="${l.id}" ${l.id===a?"selected":""}>${u(l.name)}</option>`).join("");s.innerHTML=`<option value="">None</option>${r}`,s.disabled=!1}catch{s.innerHTML='<option value="">Error loading sprints</option>',s.disabled=!0}}}function Ic(e,t=""){return`
    <div class="form-group">
      <label for="${e}">Content</label>
      <div class="editor-tabs">
        <button type="button" class="editor-tab active" id="${e}-tab-write" data-action="set-doc-editor-mode" data-target="${e}" data-mode="write">Write</button>
        <button type="button" class="editor-tab" id="${e}-tab-preview" data-action="set-doc-editor-mode" data-target="${e}" data-mode="preview">Preview</button>
      </div>
      <textarea id="${e}" style="min-height: 200px">${u(t)}</textarea>
      <div id="${e}-preview" class="markdown-body editor-preview" style="display: none;"></div>
    </div>
  `}function D$(e,t){const n=document.getElementById(`${e}-tab-write`),i=document.getElementById(`${e}-tab-preview`),s=document.getElementById(e),o=document.getElementById(`${e}-preview`);if(!n||!i||!s||!o)return;const a=t==="preview";if(n.classList.toggle("active",!a),i.classList.toggle("active",a),s.style.display=a?"none":"block",o.style.display=a?"block":"none",a){const r=s.value.trim();o.innerHTML=r?Gn(r):'<span class="text-muted">Nothing to preview.</span>'}}function Sc(e,t={title:"doc-title",content:"doc-content",icon:"doc-icon"},n=null){const i=document.getElementById(t.title),s=document.getElementById(t.content),o=document.getElementById(t.icon),a=Ap(e);if(a){const l=Uy(e),c=n!==null&&l!==null&&l.title===n.title&&l.content===n.content&&l.icon===n.icon,d=document.getElementById(`${t.content}-draft-warning`);n===null?(a.title&&i&&(i.value=a.title),a.content&&s&&(s.value=a.content),a.icon&&o&&(o.value=a.icon)):c?(i&&(i.value=a.title||""),s&&(s.value=a.content||""),o&&(o.value=a.icon||""),d&&(d.textContent="Restored your unsaved draft.",d.classList.remove("hidden"))):d&&(d.textContent="You have an unsaved draft from an older version of this document — it was not loaded here, to avoid overwriting newer changes.",d.classList.remove("hidden"))}const r=()=>{const l={title:(i==null?void 0:i.value)||"",content:(s==null?void 0:s.value)||"",icon:(o==null?void 0:o.value)||""};if(n!==null&&l.title===n.title&&l.content===n.content&&l.icon===n.icon){la(e,null);return}la(e,l,n)};[i,s,o].forEach(l=>l==null?void 0:l.addEventListener("input",r))}async function pf(){Qs=null;const e=oe(),t=dm()||"",n=e.map(i=>`<option value="${i.id}" ${i.id===t?"selected":""}>${u(i.name)}</option>`).join("");document.getElementById("modal-title").textContent="Create Document",document.getElementById("modal-content").innerHTML=`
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
      ${Ic("doc-content")}
      <div class="form-group">
        <label for="doc-icon">Icon (emoji)</label>
        <input type="text" id="doc-icon" placeholder="📄" maxlength="2">
      </div>
      <button type="submit" class="btn btn-primary">Create Document</button>
    </form>
  `,G(),Sc("new"),t&&await Pa("doc-sprint",t,null,!0)}let Qs=null;async function M$(e,t,n){Qs=n||null;const s=oe().map(o=>`<option value="${m(o.id)}" ${o.id===t?"selected":""}>${u(o.name)}</option>`).join("");document.getElementById("modal-title").textContent="Create Sprint Document",document.getElementById("modal-content").innerHTML=`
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
      ${Ic("doc-content")}
      <div class="form-group">
        <label for="doc-icon">Icon (emoji)</label>
        <input type="text" id="doc-icon" placeholder="📄" maxlength="2">
      </div>
      <button type="submit" class="btn btn-primary">Create Document</button>
    </form>
  `,G(),Sc("new"),t&&await Pa("doc-sprint",t,e)}async function R$(e){var o;e.preventDefault();const t=(o=A())==null?void 0:o.id;if(!t)return $("No team selected","error"),!1;const n=document.getElementById("doc-project").value||null,i=document.getElementById("doc-sprint").value||null,s={title:document.getElementById("doc-title").value,content:document.getElementById("doc-content").value,icon:document.getElementById("doc-icon").value||null,project_id:n,sprint_id:i};try{if(await h.createDocument(t,s),la("new",null),await Kn(t),H(),$("Document created!","success"),Qs){const a=Qs;Qs=null,a()}}catch(a){I("create document",a)}return!1}let qa=null,Tc=null,Lc=null,Ac=!1;async function mf(e){try{const t=await h.getDocument(e);qa=e,Tc={title:t.title||"",content:t.content||""},Lc=null;const i=oe().map(s=>`<option value="${s.id}" ${s.id===t.project_id?"selected":""}>${u(s.name)}</option>`).join("");document.getElementById("modal-title").textContent="Edit Document",document.getElementById("modal-content").innerHTML=`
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
        ${Ic("edit-doc-content",t.content||"")}
        <div class="form-group">
          <label for="edit-doc-icon">Icon (emoji)</label>
          <input type="text" id="edit-doc-icon" value="${m(t.icon||"")}" maxlength="2">
        </div>
        <button type="submit" class="btn btn-primary">Update Document</button>
      </form>
    `,G(),Sc(e,{title:"edit-doc-title",content:"edit-doc-content",icon:"edit-doc-icon"},{title:t.title||"",content:t.content||"",icon:t.icon||""}),t.project_id&&await Pa("edit-doc-sprint",t.project_id,t.sprint_id)}catch(t){I("load document",t)}}async function j$(e,t){var a,r;e.preventDefault();const n=document.getElementById("edit-doc-project").value||null,i=document.getElementById("edit-doc-sprint").value||null,s={title:document.getElementById("edit-doc-title").value,content:document.getElementById("edit-doc-content").value,icon:document.getElementById("edit-doc-icon").value||null,project_id:n,sprint_id:i};if(Ac)return!1;Ac=!0;const o=(r=(a=e==null?void 0:e.target)==null?void 0:a.querySelector)==null?void 0:r.call(a,'button[type="submit"]');o&&(o.disabled=!0);try{return await P$(t,s)}finally{Ac=!1,o&&(o.disabled=!1)}}async function P$(e,t){var o;const n=document.getElementById("edit-doc-content-draft-warning"),i=qa===e?Tc:null,s=Lc;if(n&&i){let a=null;try{a=await h.getDocument(e)}catch{}const r=a&&{title:a.title||"",content:a.content||""},l=(d,p)=>d.title!==p.title||d.content!==p.content,c={title:t.title||"",content:t.content||""};if(qa!==e)return!1;if(r&&l(r,i)&&l(r,c)&&(!s||l(r,s))){const d=s!==null;return Lc=r,n.textContent=d?'This document was changed AGAIN by someone else since the last warning, so nothing was saved. Review your title and text, then save again to overwrite their newer version. It will stay recoverable via "View history".':'This document was changed by someone else while you were editing, so nothing was saved. Review your title and text, then save again to overwrite their version. It will stay recoverable via "View history".',(o=n.scrollIntoView)==null||o.call(n,{block:"nearest"}),n.classList.remove("hidden"),!1}}try{await h.updateDocument(e,t),qa=null,Tc=null;const a=Ap(e);a&&a.title===t.title&&a.content===t.content&&(a.icon||"")===(t.icon||"")&&la(e,null),H(),await Ie(e),$("Document updated!","success")}catch(a){I("update document",a)}return!1}async function q$(e){var t;if(confirm("Are you sure you want to delete this document?"))try{await h.deleteDocument(e);const n=(t=A())==null?void 0:t.id;await Kn(n),N("documents"),$("Document deleted!","success")}catch(n){I("delete document",n)}}function N$(e,t){Pa(e,t)}async function O$(e){document.getElementById("modal-title").textContent="Link Issue",document.getElementById("modal-content").innerHTML=`
    <form>
      <div class="form-group">
        <label for="link-issue-search">Search Issues</label>
        <input type="text" id="link-issue-search" placeholder="Search by title or ID..." data-action="search-issues-to-link" data-document-id="${m(e)}">
      </div>
      <div id="link-issue-results" class="link-results">
        <p class="empty-state-small">Enter a search term to find issues</p>
      </div>
    </form>
  `,G()}async function H$(e,t){var i;const n=document.getElementById("link-issue-results");if(!e||e.length<2){n.innerHTML='<p class="empty-state-small">Enter a search term to find issues</p>';return}try{const s=(i=A())==null?void 0:i.id,o=await h.searchIssues(s,e);if(o.length===0){n.innerHTML='<p class="empty-state-small">No issues found</p>';return}n.innerHTML=o.map(a=>`
      <div class="link-result-item" data-action="link-to-issue" data-document-id="${m(t)}" data-issue-id="${m(a.id)}">
        <span class="link-result-id">${u(a.identifier)}</span>
        <span class="link-result-title">${u(a.title)}</span>
      </div>
    `).join("")}catch{n.innerHTML='<p class="empty-state-small error">Error searching issues</p>'}}async function F$(e,t){try{await h.linkDocumentToIssue(e,t),H(),$("Issue linked!","success"),await Ie(e,!1)}catch(n){I("link issue",n)}}async function U$(e,t){if(confirm("Unlink this issue from the document?"))try{await h.unlinkDocumentFromIssue(e,t),$("Issue unlinked!","success"),await Ie(e,!1)}catch(n){I("unlink issue",n)}}let Cc=!1;async function G$(e,t){if(e.preventDefault(),Cc)return!1;const n=document.getElementById("new-doc-comment"),i=n.value.trim();if(!i)return $("Please enter a comment","error"),!1;Cc=!0;try{const s=await h.createDocumentComment(t,i);n.value="",$("Comment added!","success"),Ss(s),await Ie(t,!1)}catch(s){I("add comment",s)}finally{Cc=!1}return!1}async function z$(e){var n;const t=(n=A())==null?void 0:n.id;if(!t){$("No team selected","error");return}try{const i=await h.getLabels(t);if(i.length===0){document.getElementById("modal-title").textContent="Add Label",document.getElementById("modal-content").innerHTML=`
        <p class="empty-state-small">No labels available. Create labels in Settings.</p>
      `,G();return}const s=i.map(o=>`
      <div class="label-select-item" data-action="add-label-to-doc" data-document-id="${m(e)}" data-label-id="${m(o.id)}" style="cursor: pointer; padding: 0.5rem; border-radius: 4px; margin-bottom: 0.5rem; display: flex; align-items: center; gap: 0.5rem;">
        <span class="badge" style="background-color: ${re(o.color)}; color: white;">${u(o.name)}</span>
        ${o.description?`<span class="text-muted">${u(o.description)}</span>`:""}
      </div>
    `).join("");document.getElementById("modal-title").textContent="Add Label",document.getElementById("modal-content").innerHTML=`
      <div class="label-select-list">${s}</div>
    `,G()}catch(i){I("load labels",i)}}async function V$(e,t){try{await h.addLabelToDocument(e,t),H(),$("Label added!","success"),await Ie(e,!1)}catch(n){I("add label",n)}}async function K$(e,t){try{await h.removeLabelFromDocument(e,t),$("Label removed!","success"),await Ie(e,!1)}catch(n){I("remove label",n)}}se({"view-document":(e,t)=>{e.preventDefault(),Ie(t.documentId)},"set-doc-editor-mode":(e,t)=>{D$(t.target,t.mode)},"retry-load-documents":()=>{Kn(Ma)},"retry-document-comments":(e,t)=>{Ie(t.documentId,!1)},"toggle-doc-selection":(e,t)=>{I$(t.docId)},"clear-doc-search":()=>{lf()},"clear-all-doc-filters":()=>{v$()},"show-bulk-move-modal":()=>{T$()},"bulk-delete-documents":()=>{A$()},"select-all-docs":()=>{S$()},"clear-doc-selection":()=>{uf()},"exit-selection-mode":()=>{Ec()},"enter-selection-mode":()=>{rf()},"handle-bulk-move":e=>{L$(e)},"unlink-document-issue":(e,t)=>{U$(t.documentId,t.issueId)},"show-link-issue-modal":(e,t)=>{O$(t.documentId)},"add-document-comment":(e,t)=>{G$(e,t.documentId)},"remove-label-from-doc":(e,t)=>{K$(t.documentId,t.labelId)},"show-add-label-to-doc-modal":(e,t)=>{z$(t.documentId)},"show-edit-document-modal":(e,t)=>{mf(t.documentId)},"delete-document":(e,t)=>{q$(t.documentId)},"create-document":e=>{R$(e)},"update-doc-sprint-dropdown":(e,t,n)=>{N$(t.sprintSelect,n.value)},"update-document":(e,t)=>{j$(e,t.documentId)},"search-issues-to-link":(e,t,n)=>{H$(n.value,t.documentId)},"link-to-issue":(e,t)=>{F$(t.documentId,t.issueId)},"add-label-to-doc":(e,t)=>{V$(t.documentId,t.labelId)}});let qt=[],Na={},Oa=new Set,nn=null,Bc=null,Ha=[],Zs=[],Dc=[];function Fa(){return Na}function W$(){return Bc}function Y$(){return nn}mt(e=>{e==="currentProject"&&C()==="sprints"&&hn()});let Mc=0;async function hn({fromMemory:e=!1}={}){Qp(-1);const t=Q();if(!t){const a=document.getElementById("sprints-list");a&&(a.innerHTML=`
                <div class="empty-state">
                    <h3>Select a project</h3>
                    <p>Sprints belong to one project. Pick one in the sidebar switcher, or press P.</p>
                </div>
            `);return}const n=++Mc;u_();const i=document.getElementById("sprints-list"),s=gc(),o=e?Ca("sprints",s):void 0;o?(qt=o,ff()):i&&(i.innerHTML=Array(3).fill(0).map(()=>`
            <div class="skeleton-list-item">
                <div style="flex: 1">
                    <div class="skeleton skeleton-title"></div>
                    <div class="skeleton skeleton-meta" style="margin-top: 6px;"></div>
                </div>
            </div>
        `).join(""));try{const[,a]=await Promise.all([h.getCurrentSprint(t),h.getSprints(t)]),r=a.some(c=>c.status==="active")?a:await h.getSprints(t);if(n!==Mc)return;const l=o&&Ba(qt,r);qt=r,ki("sprints",s,r),l||ff(),await Xs()}catch(a){return n!==Mc?void 0:(i&&(i.innerHTML=Y({icon:K.sprints,heading:"Failed to load sprints",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-sprints"},variant:"error"})),I("load sprints",a),!1)}return!0}function ff(){const e=document.getElementById("sprints-list");if(!e)return;const t=qt.find(o=>o.status==="active"),n=qt.find(o=>o.status==="planned"),i=qt.filter(o=>o.status==="completed");let s="";if(t){const o=t.budget?`${t.points_spent||0} / ${t.budget} points`:"No budget set",a=t.budget&&(t.points_spent||0)>t.budget;s+=`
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
        `,s+=Q$(t)}if(n){const o=n.budget_explicit===!0?"set by hand":n.budget_explicit===!1?"follows project default":"",a=(n.budget?`${n.budget} point budget`:"No budget set")+(o?` <span class="text-muted">· ${o}</span>`:"");s+=`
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
        `),e.innerHTML=s||Y({icon:K.sprints,heading:"No sprints yet",description:"Sprints are created automatically when you close the current one, or you can create one from the project settings."})}function gf(e){if(!e.activated_at)return"";const t=new Date(e.activated_at),n=e.closed_at?new Date(e.closed_at):new Date,i=Math.max(1,Math.round((n-t)/864e5));return e.closed_at?`activated ${Nc(e.activated_at)}, closed ${Nc(e.closed_at)} (${i} day${i===1?"":"s"})`:`activated ${Nc(e.activated_at)}, ${i} day${i===1?"":"s"} so far`}function Q$(e){if(!(e.budget!==null&&e.budget!==void 0))return`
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
                    <span>${u(gf(e))||"not yet activated"}</span>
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
    `}let Rc=0;async function xi(e,t=!0){var n;try{t&&Xt();const i=++Rc,s=C(),o=await h.getSprint(e);if(i!==Rc)return;if(!o){$("Sprint not found","error"),N("sprints");return}Bc=o;const a=(n=A())==null?void 0:n.id,[r,l,c]=await Promise.all([h.getIssues({sprint_id:e,limit:500}),h.getSprintTransactions(e).catch(d=>(console.error("Failed to load sprint transactions:",d),[])),a?h.getDocuments(a,o.project_id,null,e).catch(d=>(console.error("Failed to load sprint documents:",d),[])):[]]);if(i!==Rc)return;Ha=r,Dc=l,Zs=c,C()===s&&Mt(Ha),t&&history.pushState({sprintId:e,view:"sprint"},"",`/sprint/${e}`),X$()}catch(i){console.error("Failed to load sprint:",i),$("Failed to load sprint","error"),N("sprints")}}async function Z$(e){if(!e||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(e)){$("Invalid sprint ID","error"),N("sprints",!1);return}try{await xi(e,!1)}catch{N("sprints",!1)}}function X$(){const e=Bc,t=Ha;document.querySelectorAll(".view").forEach(g=>g.classList.add("hidden"));let n=document.getElementById("sprint-detail-view");n||(n=document.createElement("div"),n.id="sprint-detail-view",n.className="view",document.querySelector(".main-content").appendChild(n)),n.classList.remove("hidden");const i=C()||"sprints",s=t.filter(g=>Ms.includes(g.status)),o=t.filter(g=>g.status==="done"),a=t.filter(g=>g.status==="canceled"),r=g=>g.reduce((b,w)=>b+(w.estimate||0),0),l=r(t.filter(g=>g.status!=="canceled")),c=r(o),d=a.length>0?`<div class="stat-note">${a.length} canceled not counted</div>`:"";let p="";e.status==="active"?p='<span class="badge badge-status-active">Active</span>':e.status==="planned"?p='<span class="badge badge-status-planned">Planned</span>':e.status==="completed"&&(p='<span class="badge badge-status-completed">Completed</span>');const f=e.budget?`${e.points_spent||0} / ${e.budget} points`:`${e.points_spent||0} points spent`;n.innerHTML=`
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
                    ${u(gf(e))}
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
                ${s.length===0?Y({icon:K.issues,heading:"No open issues",description:"All issues in this sprint are completed"}):`
                    <div class="sprint-issues-list">
                        ${s.map(g=>jc(g)).join("")}
                    </div>
                `}
            </div>

            <details class="sprint-detail-section" ${o.length>0?"open":""}>
                <summary><h3>Completed Issues (${o.length})</h3></summary>
                ${o.length===0?Y({icon:K.issues,heading:"No completed issues",description:"Issues will appear here once marked done"}):`
                    <div class="sprint-issues-list">
                        ${o.map(g=>jc(g)).join("")}
                    </div>
                `}
            </details>

            ${a.length>0?`
                <details class="sprint-detail-section">
                    <summary><h3>Canceled Issues (${a.length})</h3></summary>
                    <div class="sprint-issues-list">
                        ${a.map(g=>jc(g)).join("")}
                    </div>
                </details>
            `:""}

            <div class="sprint-detail-section sprint-budget-section" id="sprint-budget-ledger">
                <h3>Budget Ledger</h3>
                ${e_()}
            </div>

            <div class="sprint-detail-section">
                <div class="sprint-section-header">
                    <h3>Documents (${Zs.length})</h3>
                    <button class="btn btn-secondary btn-small" data-action="create-sprint-document"
                        data-sprint-id="${m(e.id)}"
                        data-project-id="${m(e.project_id)}">
                        + New Document
                    </button>
                </div>
                ${Zs.length>0?`
                    <div class="sprint-issues-list">
                        ${Zs.map(g=>J$(g)).join("")}
                    </div>
                `:Y({icon:K.documents,heading:"No documents yet",description:"Create a sprint document to get started"})}
            </div>
        </div>
    `}function jc(e){const n=["urgent","high","medium","low"].includes(e.priority)?e.priority:"",i=[...Jp,"canceled"].includes(e.status)?e.status:"backlog",s=n?`badge-priority-${n}`:"",o=`status-dot-${i}`;return`
        <div class="sprint-issue-row" data-action="navigate-sprint-issue" data-issue-id="${m(e.id)}" data-issue-url="/issue/${encodeURIComponent(e.identifier)}">
            <span class="status-dot ${o}"></span>
            <span class="sprint-issue-identifier">${u(e.identifier)}</span>
            <span class="sprint-issue-title">${u(e.title)}</span>
            <span class="sprint-issue-meta">
                ${n?`<span class="badge ${s}">${f_(n)}</span>`:""}
                ${e.estimate!=null?`<span class="badge badge-estimate">${e.estimate}pt</span>`:""}
            </span>
        </div>
    `}function J$(e){const t=u(e.icon)||"📄";return`
        <div class="sprint-issue-row" data-action="navigate-sprint-document" data-document-id="${m(e.id)}" data-document-url="/document/${m(encodeURIComponent(e.id))}">
            <span class="sprint-issue-identifier">${t}</span>
            <span class="sprint-issue-title">${u(e.title||"Untitled")}</span>
            <span class="sprint-issue-meta">
                <span class="text-muted">${Ne(e.created_at)}</span>
            </span>
        </div>
    `}function e_(){const e=Dc;if(!e||e.length===0)return`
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
                            <span class="ledger-item-date">${t_(n.created_at)}</span>
                        </div>
                    </div>
                `).join("")}
            </div>
        </div>
    `}function t_(e){return e?new Date(e).toLocaleDateString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}):""}function n_(e,t,n,i){const s=i?Nw(i):"";document.getElementById("modal-title").textContent=`Edit Sprint: ${t}`,document.getElementById("modal-content").innerHTML=`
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
    `,G()}async function i_(e,t,n){var p,f,g,b;e.preventDefault();const i=(f=(p=document.getElementById("sprint-name"))==null?void 0:p.value)==null?void 0:f.trim(),s=document.getElementById("sprint-budget").value,o=s?parseInt(s):null,a=((g=document.querySelector('input[name="budget-scope"]:checked'))==null?void 0:g.value)||"this",r=(b=document.querySelector('form[data-action="handle-update-budget"]'))==null?void 0:b.dataset.currentBudget,l=r?parseInt(r):null,c=o!==l,d=qt.find(w=>w.id===t);try{const w={};i&&(w.name=i);const E=a==="default"&&(d==null?void 0:d.status)==="planned"&&(d==null?void 0:d.budget_explicit)===!1;if(c&&!E&&(w.budget=o),Object.keys(w).length&&await h.updateSprint(t,w),a==="planned"){const y=qt.filter(_=>_.status==="planned"&&_.id!==t);for(const _ of y)await h.updateSprint(_.id,{budget:o})}a==="default"&&n&&await h.updateProject(n,{default_sprint_budget:o}),await hn(),H(),$(`Budget updated${a==="planned"?" (and planned sprints)":a==="default"?" (and set as project default)":""}!`,"success")}catch(w){I("update budget",w)}return!1}const hf="The project has no default sprint budget, so this sprint (and later sprints that follow the default) will have no budget and arrears will not apply. Set a default in the project settings.";async function s_(e,t=null){const n=qt.find(c=>c.id===e),i=n?oe().find(c=>c.id===n.project_id):null;if(i&&i.default_sprint_budget===null&&!confirm(`${hf}

Follow the project default anyway?`))return;const s=c=>c==null?"unlimited":`${c} points`;t&&(t.disabled=!0);let o;try{o=await h.updateSprint(e,{budget_follows_default:!0})}catch(c){I("reset budget to project default",c),t&&(t.disabled=!1);try{await hn()}catch{}return}const a=(o==null?void 0:o.name)||(n==null?void 0:n.name)||"Sprint",r=n&&"budget"in n?` (was ${s(n.budget)})`:"";let l;try{l=await hn()!==!1}catch{l=!1}$(`'${a}' follows the project default budget again: ${s(o==null?void 0:o.budget)}${r}.`+(l?"":" Refresh to see it."),"success"),((o==null?void 0:o.budget)===null||(o==null?void 0:o.budget)===void 0)&&$(hf,"warning")}async function o_(e){const t=qt.find(l=>l.id===e);if(!t)return;document.getElementById("modal-title").textContent="Close Sprint",document.getElementById("modal-content").innerHTML=`
        <div style="text-align: center; padding: 12px 0;">
            <p style="color: var(--text-secondary); margin-bottom: 16px;">Loading sprint details...</p>
        </div>
    `,G();const n=Ms;let i=0,s=!1,o=!1;try{const[l,c]=await Promise.all([h.getIssues({sprint_id:e,limit:500}),h.getRituals(t.project_id)]);i=l.filter(d=>n.includes(d.status)).length,s=c.some(d=>d.is_active&&d.trigger==="every_sprint")}catch(l){console.error("Failed to load sprint details:",l),o=!0}const a=t.points_spent||0,r=t.budget!==null&&t.budget!==void 0?`<strong>${a}</strong> / <strong>${t.budget}</strong> points spent`:`<strong>${a}</strong> points spent (no budget)`;document.getElementById("modal-content").innerHTML=`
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
    `}async function a_(e){try{const t=await h.closeSprint(e);await hn(),yf(),t.limbo?l_(t):$("Sprint completed!","success")}catch(t){I("complete sprint",t)}}async function Xs(){const e=Q();if(e)try{nn=await h.getLimboStatus(e),r_()}catch(t){console.error("Failed to load limbo status:",t)}}function r_(){const e=document.getElementById("limbo-banner");if(e&&e.remove(),!nn||!nn.in_limbo)return;const t=document.createElement("div");t.id="limbo-banner",t.className="limbo-banner",t.innerHTML=`
        <div class="limbo-banner-content">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
            <span><strong>Sprint in Limbo</strong> - ${nn.pending_rituals.length} ritual(s) pending</span>
            <button class="btn btn-small" data-action="show-limbo-details-modal">View Details</button>
        </div>
    `;const n=document.querySelector(".main-content");n&&n.insertBefore(t,n.firstChild)}function l_(e){const t=Q();document.getElementById("modal-title").textContent="Sprint In Limbo",document.getElementById("modal-content").innerHTML=`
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
    `,G(),c_(t)}async function c_(e){try{const t=await h.getLimboStatus(e),n=document.getElementById("limbo-rituals-list");if(!n)return;if(t.pending_rituals.length===0){n.innerHTML="<p>No pending rituals.</p>";return}n.innerHTML=t.pending_rituals.map(i=>`
            <div class="limbo-ritual-item">
                <div class="ritual-status">
                    ${i.attestation?i.attestation.approved_at?'<span class="ritual-done">✓</span>':'<span class="ritual-pending">⏳</span>':'<span class="ritual-todo">○</span>'}
                </div>
                <div class="ritual-info">
                    <div class="ritual-name">${u(i.name)} <span class="ritual-mode">(${u(i.approval_mode)})</span></div>
                    <div class="ritual-prompt markdown-body">${ft(i.prompt)}</div>
                    ${qc(i.attestation)}
                </div>
            </div>
        `).join("")}catch(t){console.error("Failed to load limbo rituals:",t)}}function Pc(){var t,n;if(!nn)return;const e=Q();document.getElementById("modal-title").textContent="Limbo Status",(t=document.querySelector(".modal"))==null||t.classList.add("modal-wide"),document.getElementById("modal-content").innerHTML=`
        <div class="limbo-details">
            <p>Complete all pending rituals to exit limbo and activate the next sprint.</p>
            <div class="limbo-rituals-detail">
                ${nn.pending_rituals.map(i=>`
                    <div class="limbo-ritual-detail-item">
                        <div class="ritual-header">
                            <span class="ritual-status-icon">
                                ${i.attestation?i.attestation.approved_at?"✓":"⏳":"○"}
                            </span>
                            <strong>${u(i.name)}</strong>
                            <span class="badge badge-ritual-${m(i.approval_mode)}">${u(i.approval_mode)}</span>
                        </div>
                        <div class="ritual-prompt markdown-body">${ft(i.prompt)}</div>
                        ${qc(i.attestation)}
                        ${d_(i,e)}
                    </div>
                `).join("")}
            </div>
            ${((n=nn.completed_rituals)==null?void 0:n.length)>0?`
                <h4>Completed</h4>
                <div class="completed-rituals">
                    ${nn.completed_rituals.map(i=>`
                        <div class="completed-ritual">
                            <div class="completed-ritual-header">✓ ${u(i.name)}</div>
                            ${qc(i.attestation)}
                        </div>
                    `).join("")}
                </div>
            `:""}
        </div>
    `,G()}function qc(e){return!e||!e.note?"":`
        <div class="ritual-attestation-note">
            <div class="attestation-note-header">
                <span class="attestation-by">${u(e.attested_by_name||"Unknown")}</span>
                ${e.attested_at?`<span class="attestation-time">${u(Ne(e.attested_at))}</span>`:""}
            </div>
            <div class="attestation-note-content markdown-body">${ft(e.note)}</div>
        </div>
    `}function d_(e,t){return e.attestation&&e.attestation.approved_at?'<div class="ritual-actions"><span class="text-success">Completed</span></div>':e.attestation&&!e.attestation.approved_at?`
            <div class="ritual-actions">
                <span class="text-warning">Pending approval</span>
                <button class="btn btn-small btn-primary" data-action="approve-ritual" data-ritual-id="${m(e.id)}" data-project-id="${m(t)}">Approve</button>
            </div>
        `:e.approval_mode==="gate"?`
            <div class="ritual-actions">
                <button class="btn btn-small btn-primary" data-action="complete-gate-ritual" data-ritual-id="${m(e.id)}" data-project-id="${m(t)}" data-ritual-name="${m(e.name)}" data-ritual-artifact="${m(e.artifact||"")}">Complete</button>
            </div>
        `:'<div class="ritual-actions"><span class="text-muted">Awaiting agent attestation</span></div>'}async function vf(e){for(const t of e)if(!Oa.has(t))try{(await h.getSprints(t)).forEach(i=>{Na[i.id]=i}),Oa.add(t)}catch(n){console.error("Failed to load sprints for project",t,n)}}function u_(){Na={},Oa=new Set,Ha=[],Dc=[],Zs=[],Ua={}}function p_(e,t){t.forEach(n=>{Na[n.id]=n}),Oa.add(e)}let Ua={};function m_(e){return Ua[e]}function bf(e,t){Ua[e]=t??null}function yf(){Ua={}}se({"retry-load-sprints":()=>hn(),"view-sprint":(e,t,n)=>{if(!(e.type==="keydown"&&(n==null?void 0:n.tagName)==="BUTTON")){if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.sprintUrl,"_blank");return}xi(t.sprintId)}},"stop-propagation":()=>{},"show-edit-budget-modal":(e,t)=>{const n=t.budget?parseFloat(t.budget):null;n_(t.sprintId,t.sprintName,n,t.projectId)},"follow-default-budget":(e,t,n)=>{s_(t.sprintId,n)},"show-limbo-details-modal":()=>{Pc()},"show-close-sprint-confirmation":(e,t)=>{o_(t.sprintId)},"handle-update-budget":(e,t)=>{i_(e,t.sprintId,t.projectId)},"close-modal":()=>{H()},"confirm-close-sprint":(e,t,n)=>{n.disabled=!0,H(),a_(t.sprintId)},"dismiss-limbo-modal":()=>{H(),Xs()},"approve-ritual":(e,t)=>{Vk(t.ritualId,t.projectId)},"complete-gate-ritual":(e,t)=>{Gm(t.ritualId,t.projectId,t.ritualName,t.ritualArtifact||"")},"scroll-to-budget-ledger":()=>{var e;(e=document.getElementById("sprint-budget-ledger"))==null||e.scrollIntoView({behavior:"smooth",block:"start"})},"navigate-sprint-issue":(e,t)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.issueUrl,"_blank");return}ue(t.issueId)},"create-sprint-document":async(e,t)=>{await M$(t.sprintId,t.projectId,()=>{xi(t.sprintId,!1)})},"navigate-sprint-document":(e,t)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.documentUrl,"_blank");return}Ie(t.documentId)}});function Nc(e){return e?new Date(e).toLocaleDateString("en-US",{month:"short",day:"numeric"}):""}function f_(e){return{urgent:"Urgent",high:"High",medium:"Medium",low:"Low"}[e]||e}let Nt=[],Oc=[],Ga=-1,Hc=null;const wf=5,g_=new Set(["done","canceled"]),kf=new Set;function h_(){return Ga}function v_(e){Ga=e;const t=e>=0?document.querySelectorAll("#my-issues-list .issue-row")[e]:null;Hc=(t==null?void 0:t.dataset.issueId)??null}const $f=[{status:"in_progress",label:"In progress"},{status:"in_review",label:"In review"},{status:"todo",label:"Todo"},{status:"backlog",label:"Backlog"},{status:"done",label:"Done"},{status:"canceled",label:"Canceled"}];function _f(e){const t=new Set($f.map(s=>s.status)),n=$f.map(s=>({...s,issues:e.filter(o=>o.status===s.status)})),i=e.filter(s=>!t.has(s.status));return i.length&&n.push({status:"other",label:"Other",issues:i}),n.filter(s=>s.issues.length)}mt(e=>{e==="currentProject"&&C()==="my-issues"&&(Ii(),Js(),Si())});function Qe(){return Nt}function Wn(e){Nt=e}let Fc=0;async function Ii(){var o;const e=A(),t=le();if(!e||!t)return;const n=++Fc,i=(o=document.getElementById("my-issues-status-filter"))==null?void 0:o.value,s=Q();y_();try{const a={assignee_id:t.id,status:i||void 0,limit:1e3};let r;if(s?r=await h.getIssues({...a,project_id:s}):r=await h.getTeamIssues(e.id,a),n!==Fc)return;Nt=_f(r).flatMap(l=>l.issues),C()==="my-issues"&&Mt(Nt),Yn()}catch(a){if(n!==Fc)return;const r=document.getElementById("my-issues-list");r&&(r.innerHTML=Y({icon:K.dashboard,heading:"Failed to load issues",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-my-issues"},variant:"error"})),I("load issues",a)}}async function Si({showLoading:e=!0}={}){const t=A();if(!t)return;const n=document.getElementById("dashboard-activity-list");e&&n&&(n.innerHTML=`
            <div class="activity-item">
                <div class="activity-icon">⏳</div>
                <div class="activity-content">
                    <span class="activity-text">Loading activity...</span>
                </div>
            </div>
        `);try{const i=Q();Oc=await h.getTeamActivities(t.id,0,10,{projectId:i}),b_()}catch{n&&(n.innerHTML=Y({icon:K.activity,heading:"Failed to load activity",description:"Check your connection and try again",variant:"error"}))}}function b_(){const e=document.getElementById("dashboard-activity-list");if(e){if(!Oc.length){e.innerHTML=Y({icon:K.activity,heading:"No recent activity",description:"Create or update issues to see activity here"});return}e.innerHTML=Oc.map(t=>{let n="";if(t.issue_identifier)n=` on <a href="#" class="activity-issue-link" data-action="navigate-to-issue-by-identifier" data-identifier="${m(t.issue_identifier)}"><strong>${u(t.issue_identifier)}</strong></a>`;else if(t.document_id&&t.document_title){const s=t.document_icon||"📄";n=` <a href="#" class="activity-doc-link" data-action="view-document" data-document-id="${m(t.document_id)}"><strong>${s} ${u(t.document_title)}</strong></a>`}else t.document_title&&(n=` <strong>${t.document_icon||"📄"} ${u(t.document_title)}</strong>`);const i=Ed(t);return`
        <div class="activity-item">
            <div class="activity-icon" aria-hidden="true">${zg(t.activity_type)}</div>
            <div class="activity-content">
                <span class="activity-text">${Id(t)}${n}</span>
                <span class="activity-actor">by ${u(i)}</span>
                <time class="activity-time" datetime="${m(t.created_at||"")}">${Ne(t.created_at)}</time>
            </div>
        </div>
    `}).join("")}}function y_(){const e=document.getElementById("my-issues-list");e&&(e.innerHTML=Array(5).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge"></div>
                </div>
            </div>
        </div>
    `).join(""))}function Ef(){Ii()}function Yn(){var a,r;const e=document.getElementById("my-issues-list");if(!e)return;e.classList.add("issue-list-linear");const t=_f(Nt);Nt=t.flatMap(l=>l.issues),C()==="my-issues"&&Mt(Nt),Ga=-1;const n=document.getElementById("my-issues-count");if(n&&(n.textContent=Nt.length?String(Nt.length):""),Nt.length===0){e.innerHTML=Y({icon:K.dashboard,heading:"No issues assigned to you",description:"Issues assigned to you will appear here"});return}const i=document.activeElement,s=e.contains(i)?(a=i.closest(".issue-row"))==null?void 0:a.dataset.issueId:null,o=s?(r=i.dataset)==null?void 0:r.dropdownType:null;if(e.innerHTML=t.map(l=>{const c=g_.has(l.status)&&!kf.has(l.status)&&l.issues.length>wf,d=c?l.issues.slice(0,wf):l.issues;return`
        <div class="dash-group" role="group" aria-labelledby="dash-group-${l.status}">
            <h4 class="dash-group-header" id="dash-group-${l.status}">
                <span class="dash-group-dot status-${l.status}" aria-hidden="true"></span>
                ${u(l.label)} <span class="dash-group-count">${l.issues.length}</span>
            </h4>
            ${d.map(p=>ei(p)).join("")}
            ${c?`<button type="button" class="dash-group-more" data-action="dash-show-all" data-status="${l.status}">Show all ${l.issues.length}</button>`:""}
        </div>`}).join(""),s){const l=[...e.querySelectorAll(".issue-row")].find(d=>d.dataset.issueId===s),c=l&&(o?l.querySelector(`[data-dropdown-type="${o}"]`):l.querySelector(".issue-title"));c==null||c.focus({preventScroll:!0})}if(Hc){const l=[...e.querySelectorAll(".issue-row")],c=l.findIndex(d=>d.dataset.issueId===Hc);c!==-1&&(l[c].classList.add("keyboard-selected"),Ga=c)}}let Uc=0,za=[],xf=null;async function Js(){var a;const e=document.getElementById("dashboard-sprint-status");if(!e)return;const t=++Uc,n=Q(),i=`${((a=A())==null?void 0:a.id)??""}:${n??""}`;i!==xf&&(xf=i,eo=!1),za=[];const s=oe(),o=n?s.filter(r=>r.id===n):s;if(!o.length){e.innerHTML="";return}try{const r=o.map(async c=>{try{const d=await h.getCurrentSprint(c.id);if(!d)return null;let p={},f=!1;if(!n)return{project:c,sprint:d,statusCounts:p};try{const g=await h.getIssues({sprint_id:d.id,project_id:c.id,limit:500});for(const b of g)p[b.status]=(p[b.status]||0)+1}catch(g){console.error(`Failed to load issue counts for sprint ${d.id}:`,g),f=!0}return{project:c,sprint:d,statusCounts:p,countsFailed:f}}catch(d){return console.error(`Failed to load current sprint for project ${c.id}:`,d),null}}),l=(await Promise.all(r)).filter(Boolean);if(t!==Uc)return;za=l,Cf(l,{single:!!n})}catch(r){if(t!==Uc)return;console.error("Failed to load sprint status:",r),e.innerHTML=Y({icon:K.dashboard,heading:"Couldn't load sprint status",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-sprint-status"},variant:"error"})}}const If=5;let eo=!1;const Sf=["done","in_review","in_progress","todo","backlog"];function Va(e){const t=e.points_spent||0,n=e.budget!==null&&e.budget!==void 0,i=n?e.budget:null,s=n&&t>i,o=n?i>0?Math.min(100,Math.round(t/i*100)):t>0?100:0:null,a=e.limbo?"limbo":s?"arrears":n&&o>=80?"near":"";return{spent:t,budget:i,hasBudget:n,overBudget:s,pct:o,state:a}}function w_(e){const t=({sprint:n})=>{const i=Va(n);return n.limbo?[0,0]:i.overBudget?[1,-(i.spent-i.budget)]:i.hasBudget?[2,-i.pct]:[3,-i.spent]};return e.map((n,i)=>({d:n,r:t(n),i})).sort((n,i)=>n.r[0]-i.r[0]||n.r[1]-i.r[1]||n.i-i.i).map(n=>n.d)}function k_(e){if(!e.activated_at)return null;const t=Date.now()-new Date(e.activated_at);return Number.isFinite(t)?Math.max(0,Math.floor(t/864e5))+1:null}function $_(e){return e.hasBudget?e.overBudget?`<strong>${e.spent-e.budget}</strong> pts over budget <span class="sprint-focus-muted">· ${e.spent}/${e.budget}</span>`:`<strong>${e.budget-e.spent}</strong> pts left <span class="sprint-focus-muted">· ${e.spent}/${e.budget}</span>`:`<strong>${e.spent}</strong> pts spent <span class="sprint-focus-muted">· no budget</span>`}function __(e,t){return e.limbo?'<span class="badge badge-warning" title="Closed, waiting on sprint rituals">Limbo</span>':t.overBudget?'<span class="badge badge-danger" title="Over budget: close the sprint to keep working">Arrears</span>':""}const E_={near:"is-near",arrears:"is-over",limbo:"is-limbo"};function Tf(e){return E_[e.state]||""}function Lf(e){return`<span class="meter ${Tf(e)}" aria-hidden="true"><span class="meter-fill" style="width: ${e.pct}%"></span></span>`}function x_(e,t){return e.limbo?"in limbo":t.overBudget?"in arrears":t.state==="near"?"nearly spent":""}function Af(e){return`data-action="view-sprint" data-sprint-id="${m(e.id)}" data-sprint-url="/sprint/${m(e.id)}"`}function I_({sprint:e,statusCounts:t,countsFailed:n}){const i=Va(e),s=t||{},o=Object.values(s).reduce((d,p)=>d+p,0),a=k_(e),r=n?"Issue counts unavailable":o?`${o} issue${o===1?"":"s"}`:"No issues planned",l=[a?`Day ${a}`:"",r].filter(Boolean).join(" · ");let c="";return e.limbo?c="Closed and waiting on sprint rituals before the next sprint starts.":i.overBudget&&(c="Over budget. Close the sprint to keep moving tickets."),`
        <button type="button" class="sprint-focus ${i.state}" ${Af(e)}>
            <span class="sprint-focus-top">
                <span class="sprint-focus-name">${u(e.name)}</span>
                ${__(e,i)}
                <span class="sprint-focus-meta">${u(l)}</span>
            </span>
            <span class="sprint-focus-headline">${$_(i)}</span>
            ${i.hasBudget?Lf(i):""}
            ${o?`
                <span class="sprint-issue-breakdown">
                    <span class="sprint-stacked-bar" aria-hidden="true">
                        ${Sf.filter(d=>s[d]).map(d=>`<span class="sprint-stacked-segment status-${d}" style="width: ${s[d]/o*100}%"></span>`).join("")}
                    </span>
                    <span class="sprint-status-counts">
                        ${Sf.filter(d=>s[d]).map(d=>`<span class="sprint-count-label status-${d}">${s[d]} ${Ke(d)}</span>`).join("")}
                    </span>
                </span>
            `:""}
            ${c?`<span class="sprint-focus-note ${i.state}">${c}</span>`:""}
        </button>
    `}function S_({project:e,sprint:t}){const n=Va(t),i=n.hasBudget?`${n.spent}/${n.budget}`:`${n.spent}`,s=x_(t,n),o=`${e.name}: ${t.name}, ${n.hasBudget?`${n.spent} of ${n.budget} pts`:`${n.spent} pts, no budget`}${s?`, ${s}`:""}`;return`
        <li>
            <button type="button" class="sprint-row ${n.state}" ${Af(t)} title="${m(o)}">
                <span class="state-dot ${Tf(n)}" aria-hidden="true"></span>
                <span class="sprint-row-project">${u(e.name)}</span>
                <span class="sprint-row-sprint">${u(t.name)}</span>
                ${n.hasBudget?Lf(n):'<span class="sprint-row-nometer" aria-hidden="true"></span>'}
                <span class="meter-label">${i}<span class="sprint-row-unit"> pts</span>${n.hasBudget?"":'<span class="sr-only">, no budget</span>'}</span>
                ${s?`<span class="sr-only">, ${s}</span>`:""}
            </button>
        </li>
    `}function Cf(e,{single:t=e.length===1&&!!Q()}={}){const n=document.getElementById("dashboard-sprint-status");if(!n)return;if(!e.length){n.innerHTML="";return}if(t){n.innerHTML=`
            <div class="section-header">
                <h3>Current sprint</h3>
            </div>
            ${I_(e[0])}
        `;return}const i=w_(e),s=i.filter(({sprint:d})=>d.limbo).length,o=i.filter(({sprint:d})=>!d.limbo&&Va(d).overBudget).length,a=[o?`${o} in arrears`:"",s?`${s} in limbo`:""].filter(Boolean).join(" · "),r=i.length>If,l=eo?i:i.slice(0,If),c=i.length-l.length;n.innerHTML=`
        <div class="section-header">
            <h3>Active sprints</h3>
            <span class="section-count">${i.length}</span>
            ${a?`<span class="sprint-attention">${a}</span>`:""}
        </div>
        <ul class="sprint-rows" id="dashboard-sprint-rows">
            ${l.map(S_).join("")}
        </ul>
        ${r?`<button type="button" class="dash-group-more sprint-rows-more" data-action="dash-sprints-toggle" aria-expanded="${eo}" aria-controls="dashboard-sprint-rows">${c>0?`Show all ${i.length}`:"Show fewer"}</button>`:""}
    `}se({"filter-my-issues":()=>Ef(),"navigate-to-issue-by-identifier":(e,t)=>{e.preventDefault(),oc(t.identifier)},"retry-load-my-issues":()=>Ii(),"dash-show-all":(e,t)=>{kf.add(t.status),Yn()},"retry-load-sprint-status":()=>Js(),"dash-sprints-toggle":()=>{var e;za.length&&(eo=!eo,Cf(za,{single:!1}),(e=document.querySelector('#dashboard-sprint-status [data-action="dash-sprints-toggle"]'))==null||e.focus())}});const Bf=[{id:"none",label:"No template",title:"",description:""},{id:"bug",label:"Bug report",title:"Bug: ",description:`## Summary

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
`}];function to(e=null){const t=e||Q()||"";Kf([]);const n=oe().map(a=>`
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
                                ${Bf.map(a=>`<option value="${a.id}">${a.label}</option>`).join("")}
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
    `,Hp(document.getElementById("create-issue-project")),G(),Za();const i=document.getElementById("create-issue-title"),s=document.getElementById("create-issue-description"),o=Gy();o.title&&(i.value=o.title),o.description&&(s.value=o.description),i.addEventListener("input",()=>{Cp(i.value,s.value)}),s.addEventListener("input",()=>{Cp(i.value,s.value)}),i.focus()}function T_(){const e=document.getElementById("create-issue-options-panel"),t=document.getElementById("more-options-toggle");if(e&&t){const n=e.classList.toggle("collapsed");t.classList.toggle("expanded"),e.toggleAttribute("inert",n),t.setAttribute("aria-expanded",String(!n))}}function L_(e){const t=Bf.find(s=>s.id===e);if(!t)return;const n=document.getElementById("create-issue-title"),i=document.getElementById("create-issue-description");n&&t.title!==void 0&&(n.value=t.title),i&&t.description!==void 0&&(i.value=t.description)}function Df(e,t){const n=oe().find(i=>i.id===t);Kf([]),document.getElementById("modal-title").textContent="",document.getElementById("modal-content").innerHTML=`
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
    `,G(),Za(),document.getElementById("create-issue-title").focus()}async function A_(e,t){const n=document.getElementById("create-issue-title").value.trim(),i=document.getElementById("create-issue-description").value.trim(),s=document.getElementById("create-issue-status").value,o=document.getElementById("create-issue-priority").value,a=document.getElementById("create-issue-type").value||"task",r=document.getElementById("create-issue-assignee").value||null,l=document.getElementById("create-issue-estimate").value,c=l?parseInt(l):null;if(!n){$("Please enter a title","error");return}try{const d=await h.createIssue(t,{title:n,description:i||null,status:s,priority:o,issue_type:a,assignee_id:r,estimate:c,label_ids:Vf(),parent_id:e});H(),$(`Created sub-issue ${d.identifier}`,"success"),ue(e)}catch(d){I("create sub-issue",d)}}async function C_(e,t,n){var a,r;Zt();const s=(n||t.currentTarget).getBoundingClientRect(),o=document.createElement("div");if(o.className="inline-dropdown dropdown-positioning",o.style.top=`${s.top-8}px`,o.style.left=`${s.left}px`,o.style.transform="translateY(-100%)",o.style.animation="none",e==="status"){const l=document.getElementById("create-issue-status").value;o.innerHTML=`
            <div class="dropdown-header">Status</div>
            ${Jp.map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="status" data-value="${c}" data-label="${m(Ke(c))}">
                    ${dt(c)}
                    <span>${Ke(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="priority"){const l=document.getElementById("create-issue-priority").value;o.innerHTML=`
            <div class="dropdown-header">Priority</div>
            ${Vl.map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="priority" data-value="${c}" data-label="${m(qe(c))}">
                    ${bt(c)}
                    <span>${qe(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="type"){const l=document.getElementById("create-issue-type").value;o.innerHTML=`
            <div class="dropdown-header">Type</div>
            ${["task","bug","feature","chore","docs","tech_debt","refactor","epic"].map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="type" data-value="${c}" data-label="${m(nt(c))}">
                    <span class="issue-type-badge type-${c}">${nt(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="labels")if(!A())o.innerHTML='<div class="dropdown-header">Select a team first</div>';else{let l=Ul(),c=!1;if(l.length===0)try{l=await h.getLabels(A().id),Cs(l)}catch(d){console.error("Failed to load labels:",d),c=!0}Kc(o,{failed:c}),document.body.appendChild(o),requestAnimationFrame(()=>{requestAnimationFrame(()=>{o.classList.remove("dropdown-positioning")})}),Ls(o,{multiSelect:!0});return}else if(e==="assignee"){const l=document.getElementById("create-issue-assignee").value,c=Hs({keepId:l});o.innerHTML=`
            <div class="dropdown-header">Assignee</div>
            <button class="dropdown-option ${l?"":"selected"}" data-action="set-create-field" data-field="assignee" data-value="" data-label="Assignee">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>
                <span>Unassigned</span>
            </button>
            ${c.length===0?`
                <div class="dropdown-empty">No team members or agents found</div>
            `:c.map(({assignee:d,indent:p})=>{const f=_t(d)||"User";return`
                <button class="dropdown-option ${d.id===l?"selected":""}" data-action="set-create-field" data-field="assignee" data-value="${m(d.id)}" data-label="${m(f)}">
                    ${kt(d,"avatar-small")}
                    <span>${$a(d,p)}</span>
                </button>
            `}).join("")}
        `}else if(e==="estimate"){const l=document.getElementById("create-issue-estimate").value,c=(a=document.getElementById("create-issue-project"))==null?void 0:a.value,d=hi(c);o.innerHTML=`
            <div class="dropdown-header">Estimate</div>
            ${d.map(p=>{const f=p.value===null?"":String(p.value);return`
                <button class="dropdown-option ${f===l?"selected":""}" data-action="set-create-field" data-field="estimate" data-value="${m(f)}" data-label="${m(p.value?p.label:"Estimate")}">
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
                `}catch{o.innerHTML='<div class="dropdown-header">Failed to load sprints</div>'}}document.body.appendChild(o),requestAnimationFrame(()=>{requestAnimationFrame(()=>{o.classList.remove("dropdown-positioning")})}),Ls(o)}function B_(){const e=document.getElementById("create-issue-sprint"),t=document.getElementById("create-issue-sprint-label");e&&(e.value=""),t&&(t.textContent="Sprint")}function D_(e,t,n){document.getElementById(`create-issue-${e}`).value=t,document.getElementById(`create-issue-${e}-label`).textContent=n,Hl();const i=u(n),s=document.querySelector(`.create-issue-modal .toolbar-btn[data-action="toggle-create-dropdown"][data-dropdown-type="${e}"]`);if(e==="status")s&&(s.innerHTML=`${dt(t)}<span id="create-issue-status-label">${i}</span>`);else if(e==="priority")s&&(s.innerHTML=`${bt(t)}<span id="create-issue-priority-label">${i}</span>`);else if(e==="type"){const o=document.getElementById("create-issue-type-btn");o&&(o.innerHTML=`<span class="issue-type-badge type-${t}">${nt(t)}</span><span id="create-issue-type-label">${i}</span>`)}Zt(),s==null||s.focus()}async function Mf({keepOpen:e=!1}={}){var w,E;const t=document.getElementById("create-issue-project").value,n=document.getElementById("create-issue-title").value.trim(),i=document.getElementById("create-issue-description").value.trim(),s=document.getElementById("create-issue-status").value,o=document.getElementById("create-issue-priority").value,a=document.getElementById("create-issue-type").value||"task",r=document.getElementById("create-issue-assignee").value||null,l=document.getElementById("create-issue-estimate").value,c=l?parseInt(l):null,d=((w=document.getElementById("create-issue-sprint"))==null?void 0:w.value)||null,p=(E=document.getElementById("create-issue-due-date"))==null?void 0:E.value,f=p?new Date(`${p}T00:00:00Z`).toISOString():null;if(!t){$("Please select a project","error");return}if(!n){$("Please enter a title","error");return}const g=document.getElementById("btn-create-issue"),b=document.getElementById("btn-create-and-new");g&&(g.disabled=!0),b&&(b.disabled=!0);try{const k=await h.createIssue(t,{title:n,description:i||null,status:s,priority:o,issue_type:a,assignee_id:r,estimate:c,sprint_id:d,label_ids:Vf(),due_date:f});$(`Created ${k.identifier}`,"success"),zy(),C()==="issues"?Ht():C()==="my-issues"&&Ii(),e?(document.getElementById("create-issue-title").value="",document.getElementById("create-issue-description").value="",gw(),document.getElementById("create-issue-title").focus()):(H(),ue(k.id))}catch(k){I("create issue",k)}finally{g&&(g.disabled=!1),b&&(b.disabled=!1)}}async function M_(){await Mf({keepOpen:!1})}async function R_(){await Mf({keepOpen:!0})}se({"toggle-create-dropdown":(e,t,n)=>{C_(t.dropdownType,e,n)},"set-create-field":(e,t)=>{D_(t.field,t.value,t.label)},"create-issue-submit":()=>{M_()},"create-issue-and-new":()=>{R_()},"update-create-project":()=>{B_()},"apply-template":e=>{L_(e.target.value)},"toggle-create-options":()=>{T_()},"create-sub-issue-submit":(e,t)=>{A_(t.parentId,t.projectId)}});function no(e){if(!e||typeof e!="object")return!1;let t=!1;e.open_children&&e.open_children.message&&($(e.open_children.message,"warning"),t=!0);const n=e.parent_prompt;return n&&n.id&&(j_(n,e.project_id),t=!0),t}function j_(e,t){const n=document.getElementById("modal-title"),i=document.getElementById("modal-content");!n||!i||(n.textContent=`Close ${e.identifier}?`,i.innerHTML=`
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
    `,G())}async function P_(e,t){try{const n=await h.updateIssue(e,{status:"done"});H(),$(`${t} closed`,"success"),no(n)}catch(n){I(`close ${t}`,n)}}se({"parent-prompt-dismiss":()=>H(),"parent-prompt-close":(e,t)=>P_(t.parentId,t.identifier),"parent-prompt-add":(e,t)=>{H(),Df(t.parentId,t.projectId)}});function vn(){const e=document.getElementById("status-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function Qn(){const e=document.getElementById("priority-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function Zn(){const e=document.getElementById("label-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function Xn(){const e=document.getElementById("exclude-label-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function Ka(){const e=document.getElementById("group-by-select");return e?e.value:""}const Rf=[{key:"status",label:"Status"},{key:"priority",label:"Priority"},{key:"type",label:"Type"},{key:"assignee",label:"Assignee"},{key:"sprint",label:"Sprint"},{key:"labels",label:"Labels"},{key:"exclude_labels",label:"Exclude Labels"}],Gc=["done","canceled"],q_=Ms,N_="all";function jf(e,t){return e.length===t.length&&t.every(n=>e.includes(n))}function Ti(e=vn()){return e.length===0?"all":jf(e,Ms)?"open":jf(e,Gc)?"closed":null}function Pf(e){var t,n,i;switch(e){case"status":{const s=Ti();return s==="all"?0:s?1:vn().length}case"priority":return Qn().length;case"type":return(t=document.getElementById("issue-type-filter"))!=null&&t.value?1:0;case"assignee":return(n=document.getElementById("assignee-filter"))!=null&&n.value?1:0;case"sprint":return(i=document.getElementById("sprint-filter"))!=null&&i.value?1:0;case"labels":return Zn().length;case"exclude_labels":return Xn().length;default:return 0}}function zc(){let e=0;return Rf.forEach(t=>{e+=Pf(t.key)}),e}function qf(){var b,w,E,k,y,_;const e=new URLSearchParams,t=vn(),n=Qn(),i=Zn(),s=Xn(),o=(b=document.getElementById("assignee-filter"))==null?void 0:b.value,a=Q()||"",r=(w=document.getElementById("sprint-filter"))==null?void 0:w.value,l=(E=document.getElementById("issue-type-filter"))==null?void 0:E.value,c=(k=document.getElementById("group-by-select"))==null?void 0:k.value,d=(y=document.getElementById("sort-by-select"))==null?void 0:y.value,p=Ti(t);p==="all"?e.append("status",N_):p!=="open"&&t.forEach(L=>e.append("status",L)),n.forEach(L=>e.append("priority",L)),i.forEach(L=>e.append("label",L)),s.forEach(L=>e.append("exclude_label",L)),o&&e.set("assignee",o),a&&e.set("project",a),r&&e.set("sprint",r),l&&e.set("issue_type",l),c&&e.set("groupBy",c),d&&d!=="created-desc"&&e.set("sort",d);const f=e.toString(),g=f?`/issues?${f}`:"/issues";history.replaceState({view:"issues"},"",g),Fy((_=A())==null?void 0:_.id,f)}function O_(e){var E;let t=new URLSearchParams(window.location.search);if(!["status","priority","label","exclude_label","assignee","sprint","issue_type","groupBy","sort","project"].some(k=>t.has(k))){const k=Hy((E=A())==null?void 0:E.id);if(k){t=new URLSearchParams(k);const y=`/issues?${t.toString()}`;history.replaceState({view:"issues"},"",y)}}const s=t.getAll("status"),o=document.getElementById("status-filter-dropdown");if(o&&(s.length>0||!o.dataset.statusApplied)){const k=s.length>0?s:q_;o.querySelectorAll('input[type="checkbox"]').forEach(_=>{_.checked=k.includes(_.value)}),o.dataset.statusApplied="true",Nf()}const a=t.getAll("priority");if(a.length>0){const k=document.getElementById("priority-filter-dropdown");k&&(k.querySelectorAll('input[type="checkbox"]').forEach(_=>{_.checked=a.includes(_.value)}),Of())}const r=t.get("assignee");r&&mk(r);const l=t.get("project"),c=oe();l&&(!c.length||c.some(k=>k.id===l))&&(e(!0),$t(l),e(!1));const d=t.get("sprint");if(d){const k=document.getElementById("sprint-filter");k&&(k.value=d)}const p=t.get("issue_type");if(p){const k=document.getElementById("issue-type-filter");k&&(k.value=p)}const f=t.getAll("label");if(f.length>0){const k=document.getElementById("label-filter-dropdown");k&&(k.querySelectorAll('input[type="checkbox"]').forEach(_=>{_.checked=f.includes(_.value)}),Wa())}const g=t.getAll("exclude_label");if(g.length>0){const k=document.getElementById("exclude-label-filter-dropdown");k&&(k.querySelectorAll('input[type="checkbox"]').forEach(_=>{_.checked=g.includes(_.value)}),Ya())}const b=t.get("groupBy");if(b){const k=document.getElementById("group-by-select");k&&(k.value=b)}const w=t.get("sort");if(w){const k=document.getElementById("sort-by-select");k&&(k.value=w)}}function Nf(){const e=vn(),t=document.getElementById("status-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(!n)return;const i=Ti(e);i==="all"?n.textContent="All Statuses":i==="open"||i==="closed"?n.textContent=i==="open"?"Open":"Closed":e.length===1?n.textContent=Ke(e[0]):n.innerHTML=`${e.length} statuses<span class="multi-select-badge">${e.length}</span>`}function Of(){const e=Qn(),t=document.getElementById("priority-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");n&&(e.length===0?n.textContent="All Priorities":e.length===1?n.textContent=qe(e[0]):n.innerHTML=`${e.length} priorities<span class="multi-select-badge">${e.length}</span>`)}function Wa(){var i,s;const e=Zn(),t=document.getElementById("label-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(n)if(e.length===0)n.textContent="All Labels";else if(e.length===1){const o=t.querySelector(`input[value="${e[0]}"]`),a=((s=(i=o==null?void 0:o.closest("label"))==null?void 0:i.querySelector(".label-name"))==null?void 0:s.textContent)||"1 Label";n.textContent=a}else n.textContent=`${e.length} Labels`}function Ya(){var i,s;const e=Xn(),t=document.getElementById("exclude-label-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(n)if(e.length===0)n.textContent="Exclude Labels";else if(e.length===1){const o=t.querySelector(`input[value="${e[0]}"]`),a=((s=(i=o==null?void 0:o.closest("label"))==null?void 0:i.querySelector(".label-name"))==null?void 0:s.textContent)||"1 Label";n.textContent=`Excl: ${a}`}else n.textContent=`Excl: ${e.length} Labels`}async function Hf(){if(!A())return;let e;try{e=await h.getLabels(A().id)}catch(t){console.error("Failed to load labels for filter:",t);return}Ff("label-filter-dropdown",e,"update-label-filter","clear-label-filter"),Ff("exclude-label-filter-dropdown",e,"update-exclude-label-filter","clear-exclude-label-filter")}function Ff(e,t,n,i){const s=document.getElementById(e);if(!s)return;const o=s.querySelector(".multi-select-options");o.innerHTML="",t.length===0?o.innerHTML='<div class="multi-select-empty">No labels available</div>':t.forEach(r=>{const l=document.createElement("label");l.className="multi-select-option",l.innerHTML=`
                <input type="checkbox" value="${r.id}" data-action="${n}">
                <span class="label-badge" style="background: ${re(r.color)}; color: white; padding: 2px 6px; border-radius: 4px; font-size: 12px;">
                    <span class="label-name">${u(r.name)}</span>
                </span>
            `,o.appendChild(l)});const a=document.createElement("div");a.className="multi-select-actions",a.innerHTML=`<button type="button" class="btn btn-small" data-action="${i}">Clear</button>`,o.appendChild(a)}const Uf=zl,H_=["task","bug","feature","chore","docs","tech_debt","refactor","epic"];let Ot=[],Gf=Promise.resolve();const F_={status:"status",priority:"priority",type:"issue_type",assignee:"assignee_id",sprint:"sprint_id"};let Li=null;function U_(e){Li=e}function sn(e){return Li==null?void 0:Li.get(e)}function Qa(e){const t=document.querySelectorAll(`.issue-row[data-issue-id="${e}"]`);for(const n of t)if(!n.closest(".view.hidden"))return n;return t[0]||null}const G_={status:"status",priority:"priority",assignee_id:"assignee",estimate:"estimate",sprint_id:"sprint"};function zf(e,t){const n={ArrowDown:1,ArrowUp:-1,Home:"first",End:"last"}[e.key];if(n===void 0)return!1;const i=Array.from(t.querySelectorAll(".dropdown-option[data-action]"));if(i.length===0)return!1;e.preventDefault();const s=i.indexOf(document.activeElement);let o;return n==="first"?o=i[0]:n==="last"?o=i[i.length-1]:n===1?o=i[s<0?0:Math.min(i.length-1,s+1)]:o=i[s<0?i.length-1:Math.max(0,s-1)],o&&o.focus(),!0}function Jn(){return!!document.querySelector(".inline-dropdown")}function Vf(){return Ot}function Kf(e){Ot=e}async function Vc(e,t,n,i){var p,f,g,b;e.preventDefault(),Zt();const o=(i||e.currentTarget).getBoundingClientRect(),a=document.createElement("div");if(a.className="inline-dropdown",t==="status")a.innerHTML=`
            <div class="dropdown-header">Change status...</div>
            ${Uf.map((w,E)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="status" data-value="${w}">
                    ${dt(w)}
                    <span>${Ke(w)}</span>
                    <span class="dropdown-shortcut">${E+1}</span>
                </button>
            `).join("")}
        `;else if(t==="priority")a.innerHTML=`
            <div class="dropdown-header">Change priority...</div>
            ${Vl.map((w,E)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="priority" data-value="${w}">
                    ${bt(w)}
                    <span>${qe(w)}</span>
                    <span class="dropdown-shortcut">${E}</span>
                </button>
            `).join("")}
        `;else if(t==="type")a.innerHTML=`
            <div class="dropdown-header">Change type...</div>
            ${H_.map(w=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="issue_type" data-value="${w}">
                    <span class="issue-type-badge type-${w}">${nt(w)}</span>
                </button>
            `).join("")}
        `;else if(t==="assignee"){const w=xe(),E=ne().find(y=>y.id===n)||Qe().find(y=>y.id===n)||((w==null?void 0:w.id)===n?w:null)||sn(n),k=Hs({keepId:(E==null?void 0:E.assignee_id)||null});a.innerHTML=`
            <div class="dropdown-header">Assign to...</div>
            <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="assignee_id" data-value="__null__">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>
                <span>Unassigned</span>
                <span class="dropdown-shortcut">0</span>
            </button>
            ${k.length===0?`
                <div class="dropdown-empty">No team members or agents found</div>
            `:k.map(({assignee:y,indent:_},L)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="assignee_id" data-value="${m(y.id)}">
                    ${kt(y,"avatar-small")}
                    <span>${$a(y,_)}</span>
                    ${L<9?`<span class="dropdown-shortcut">${L+1}</span>`:""}
                </button>
            `).join("")}
        `}else if(t==="estimate"){const w=document.querySelector(`.issue-row[data-issue-id="${n}"]`),E=(w==null?void 0:w.dataset.projectId)||((p=xe())==null?void 0:p.project_id),k=hi(E);a.innerHTML=`
            <div class="dropdown-header">Set estimate...</div>
            ${k.map((y,_)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="estimate" data-value="${y.value}">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                    <span>${y.label}</span>
                    ${_<9?`<span class="dropdown-shortcut">${_}</span>`:""}
                </button>
            `).join("")}
        `}else if(t==="labels"){const w=ne(),E=Qe(),k=xe(),y=w.find(x=>x.id===n)||E.find(x=>x.id===n)||sn(n)||k,_=new Set(((y==null?void 0:y.labels)||[]).map(x=>x.id));a.innerHTML='<div class="dropdown-header">Loading labels...</div>',a.classList.add("dropdown-positioning"),document.body.appendChild(a);const L=a.getBoundingClientRect();let O=o.bottom+4,F=o.left;F+L.width>window.innerWidth-8&&(F=o.right-L.width),O+L.height>window.innerHeight-8&&(O=o.top-L.height-4),a.style.top=`${O}px`,a.style.left=`${Math.max(8,F)}px`,Ls(a,{multiSelect:!0});let R=[];const ee=A();if(ee)try{R=await h.getLabels(ee.id)}catch(x){console.error("Failed to load labels:",x)}if(!a.parentNode)return;Yf(a,n,R,_);const W=a.getBoundingClientRect();let S=o.bottom+4,U=o.left;U+W.width>window.innerWidth-8&&(U=o.right-W.width),S+W.height>window.innerHeight-8&&(S=o.top-W.height-4),a.style.top=`${S}px`,a.style.left=`${Math.max(8,U)}px`,a.classList.remove("dropdown-positioning");return}else if(t==="sprint"){const w=ne(),E=Qe(),k=xe(),y=w.find(D=>D.id===n)||E.find(D=>D.id===n)||sn(n)||k,_=(y==null?void 0:y.project_id)||((f=document.querySelector(`.issue-row[data-issue-id="${n}"]`))==null?void 0:f.dataset.projectId);a.innerHTML='<div class="dropdown-header">Loading sprints...</div>',a.classList.add("dropdown-positioning"),document.body.appendChild(a);const L=a.getBoundingClientRect();let O=o.bottom+4,F=o.left;F+L.width>window.innerWidth-8&&(F=o.right-L.width),O+L.height>window.innerHeight-8&&(O=o.top-L.height-4),a.style.top=`${O}px`,a.style.left=`${Math.max(8,F)}px`,Ls(a);let R=[];if(_)try{R=await h.getSprints(_),p_(_,R)}catch(D){console.error("Failed to load sprints:",D)}if(!a.parentNode)return;const ee=R.filter(D=>D.status!=="completed"||D.id===(y==null?void 0:y.sprint_id));a.innerHTML=`
            <div class="dropdown-header">Assign to sprint...</div>
            <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="sprint_id" data-value="__null__">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                <span>No Sprint</span>
                <span class="dropdown-shortcut">0</span>
            </button>
            ${ee.map((D,j)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="sprint_id" data-value="${m(D.id)}">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                    <span>${u(D.name)}${D.status==="active"?" (Active)":""}</span>
                    ${j<9?`<span class="dropdown-shortcut">${j+1}</span>`:""}
                </button>
            `).join("")}
        `;const W=a.getBoundingClientRect();let S=o.bottom+4,U=o.left;U+W.width>window.innerWidth-8&&(U=o.right-W.width),S+W.height>window.innerHeight-8&&(S=o.top-W.height-4),a.style.top=`${S}px`,a.style.left=`${Math.max(8,U)}px`,a.classList.remove("dropdown-positioning");const x=D=>{const j=D.key;if(j==="Escape"||j==="Tab"){Zt(),document.removeEventListener("keydown",x),Ts(null);return}if(zf(D,a))return;const me=parseInt(j);if(isNaN(me))return;const ve=a.querySelectorAll(".dropdown-option");let Se=!1;me===0?(Ai(n,"sprint_id",null),Se=!0):me>=1&&me<ve.length&&(ve[me].click(),Se=!0),Se&&(document.removeEventListener("keydown",x),Ts(null))};Ts(x),document.addEventListener("keydown",x),(g=a.querySelector(".dropdown-option[data-action]"))==null||g.focus();return}a.classList.add("dropdown-positioning"),document.body.appendChild(a);const r=a.getBoundingClientRect();let l=o.bottom+4,c=o.left;c+r.width>window.innerWidth-8&&(c=o.right-r.width),l+r.height>window.innerHeight-8&&(l=o.top-r.height-4),a.style.top=`${l}px`,a.style.left=`${Math.max(8,c)}px`,a.classList.remove("dropdown-positioning");const d=w=>{const E=w.key;if(E==="Escape"||E==="Tab"){Zt(),document.removeEventListener("keydown",d);return}if(zf(w,a))return;const k=parseInt(E);if(isNaN(k))return;let y=!1;if(t==="status"&&k>=1&&k<=6)Ai(n,"status",Uf[k-1]),y=!0;else if(t==="priority"&&k>=0&&k<=4)Ai(n,"priority",Vl[k]),y=!0;else if(t==="estimate"){const _=xe(),L=hi(_==null?void 0:_.project_id);k>=0&&k<L.length&&(Ai(n,"estimate",L[k].value),y=!0)}y&&(document.removeEventListener("keydown",d),Ts(null))};Ts(d),document.addEventListener("keydown",d),(b=a.querySelector(".dropdown-option[data-action]"))==null||b.focus(),Ls(a)}function z_(e,t,n,i){Vc(e,t,n,i)}function V_(e,t,n){Gf=Gf.then(()=>Wf(e,t,n))}async function Wf(e,t,n){const i=ne(),s=Qe(),o=xe(),a=i.find(d=>d.id===e)||s.find(d=>d.id===e)||sn(e)||o;if(!a)return;const r=(a.labels||[]).map(d=>d.id),l=r.indexOf(t);let c;if(l>=0?c=r.filter(d=>d!==t):c=[...r,t],n){const d=l<0;n.classList.toggle("selected",d),n.querySelector(".label-check").textContent=d?"✓":""}try{const d=await h.updateIssue(e,{label_ids:c}),p=d.labels||[],f=y=>({...y,labels:p,updated_at:d.updated_at??y.updated_at}),g=ne();g.some(y=>y.id===e)&&it(g.map(y=>y.id===e?f(y):y));const b=Qe();b.some(y=>y.id===e)&&Wn(b.map(y=>y.id===e?f(y):y));const w=xe();(w==null?void 0:w.id)===e&&gi(f(w));const E=Qa(e);if(E&&E.parentNode){const y=ne().find(_=>_.id===e)||Qe().find(_=>_.id===e);y&&(E.outerHTML=ei(y))}const k=document.querySelector(".property-labels-btn");k&&(k.innerHTML=p.length>0?p.map(y=>`
                    <span class="issue-label" style="background: ${re(y.color)}20; color: ${re(y.color)}">${u(y.name)}</span>
                `).join(""):'<span class="text-muted">No Labels</span>')}catch(d){if(I("update labels",d),n){const p=l>=0;n.classList.toggle("selected",p),n.querySelector(".label-check").textContent=p?"✓":""}}}function Yf(e,t,n,i){e.dataset.dropdownType="labels",e.dataset.issueId=t,e.innerHTML=`
        <div class="dropdown-header">Toggle labels...</div>
        <div class="label-create-row">
            <input type="text" class="label-create-input" placeholder="New label..." data-action="label-create-key" data-issue-id="${m(t)}">
            <button class="btn btn-small" data-action="create-label-from-dropdown" data-issue-id="${m(t)}">Add</button>
        </div>
        ${n.length===0?'<div class="dropdown-option" style="opacity: 0.5; pointer-events: none"><span>No labels available</span></div>':""}
        ${n.map(s=>{const o=i.has(s.id);return`
                <button class="dropdown-option label-toggle ${o?"selected":""}" data-action="toggle-issue-label" data-issue-id="${m(t)}" data-label-id="${m(s.id)}">
                    <span class="label-check">${o?"✓":""}</span>
                    <span class="issue-label" style="background: ${re(s.color)}20; color: ${re(s.color)}">${u(s.name)}</span>
                </button>
            `}).join("")}
    `}async function Qf(e){const t=document.querySelector(`.inline-dropdown[data-dropdown-type="labels"][data-issue-id="${e}"]`),n=t==null?void 0:t.querySelector(".label-create-input"),i=A();if(!n||!i)return;const s=n.value.trim();if(s){n.disabled=!0;try{const o=await h.createLabel(i.id,{name:s}),a=await h.getLabels(i.id);Cs(a),o!=null&&o.id&&await Wf(e,o.id,null);const r=ne(),l=Qe(),c=xe(),d=r.find(f=>f.id===e)||l.find(f=>f.id===e)||sn(e)||c,p=new Set(((d==null?void 0:d.labels)||[]).map(f=>f.id));t&&Yf(t,e,a,p),n.value=""}catch(o){I("create label",o)}finally{n.disabled=!1,n.focus()}}}function Za(){const e=document.getElementById("create-issue-labels-label");e&&(Ot.length===0?e.textContent="Labels":e.textContent=`Labels (${Ot.length})`)}function Kc(e,{failed:t=!1}={}){const n=Ul();e.dataset.dropdownType="create-labels",e.innerHTML=`
        <div class="dropdown-header">Labels</div>
        <div class="label-create-row">
            <input type="text" class="label-create-input" placeholder="New label..." data-action="create-issue-label-key">
            <button class="btn btn-small" data-action="create-label-for-create-issue">Add</button>
        </div>
        ${n.length===0?t?`<div class="dropdown-option dropdown-option-error" style="pointer-events: none"><span>Couldn't load labels</span></div>`:'<div class="dropdown-option" style="opacity: 0.5; pointer-events: none"><span>No labels available</span></div>':""}
        ${n.map(i=>{const s=Ot.includes(i.id);return`
                <button class="dropdown-option label-toggle ${s?"selected":""}" data-action="toggle-create-issue-label" data-label-id="${m(i.id)}">
                    <span class="label-check">${s?"✓":""}</span>
                    <span class="issue-label" style="background: ${re(i.color)}20; color: ${re(i.color)}">${u(i.name)}</span>
                </button>
            `}).join("")}
    `}function K_(e){const t=Ot.indexOf(e);t>=0?Ot.splice(t,1):Ot.push(e),Hl(),Za();const n=document.querySelector('.inline-dropdown[data-dropdown-type="create-labels"]');n&&Kc(n)}async function Zf(){const e=A();if(!e)return;const t=document.querySelector('.inline-dropdown[data-dropdown-type="create-labels"]'),n=t==null?void 0:t.querySelector(".label-create-input");if(!n)return;const i=n.value.trim();if(i){n.disabled=!0;try{const s=await h.createLabel(e.id,{name:i}),o=await h.getLabels(e.id);Cs(o),s!=null&&s.id&&!Ot.includes(s.id)&&(Ot.push(s.id),Hl()),Za(),t&&Kc(t),n.value=""}catch(s){I("create label",s)}finally{n.disabled=!1,n.focus()}}}async function Ai(e,t,n){var r;Zt();const i=Z_(e,t,n),s=eE(e,t),o=(r=rc(e))==null?void 0:r[t],a=Jf(e,t,()=>n);a&&Wc(e,t,{focus:!0});try{const l={};l[t]=n;const c=await h.updateIssue(e,l);if(!c||!c.id)throw new Error("Invalid response from server");if(no(c),Xf(e,t,i)){const d={...c,...J_(e,t)};tE(e,{issue:d,myIssue:d,detail:d}),xa(d),Wc(e,t,{focus:!a})}}catch(l){if(I("update issue",l),Xf(e,t,i)){Jf(e,t,(d,p)=>d[t]===n?s[p]:d[t]);const c=rc(e);c&&c[t]===n&&xa({...c,[t]:o}),Wc(e,t,{focus:!1})}return}finally{X_(e,t,i)}if($("Issue updated","success"),t==="status")try{const l=Q();if(l){const d=(await h.getSprints(l)).find(p=>p.status==="active");Yc(d||null)}}catch{}}const W_=new Set(["sprint_id","status","priority","assignee_id","estimate","issue_type"]),bn=new Map;function Y_(e){const t=e&&bn.get(e.id);if(!(t!=null&&t.size))return e;const n={...e};return t.forEach((i,s)=>{n[s]=i.value}),n}let Q_=0;function Z_(e,t,n){const i=++Q_;return bn.has(e)||bn.set(e,new Map),bn.get(e).set(t,{seq:i,value:n}),i}function Xf(e,t,n){var i,s;return((s=(i=bn.get(e))==null?void 0:i.get(t))==null?void 0:s.seq)===n}function X_(e,t,n){var s;const i=bn.get(e);((s=i==null?void 0:i.get(t))==null?void 0:s.seq)===n&&(i.delete(t),i.size===0&&bn.delete(e))}function J_(e,t){var i;const n={};return(i=bn.get(e))==null||i.forEach((s,o)=>{o!==t&&(n[o]=s.value)}),n}function eE(e,t){var i,s,o;const n=xe();return{issue:(i=ne().find(a=>a.id===e))==null?void 0:i[t],myIssue:(s=Qe().find(a=>a.id===e))==null?void 0:s[t],detail:(n==null?void 0:n.id)===e?n[t]:void 0,extra:(o=sn(e))==null?void 0:o[t]}}function Jf(e,t,n){const i=(c,d)=>({...c,[t]:n(c,d)});let s=!1;const o=ne();o.some(c=>c.id===e)&&(s=!0,it(o.map(c=>c.id===e?i(c,"issue"):c)));const a=Qe();a.some(c=>c.id===e)&&(s=!0,Wn(a.map(c=>c.id===e?i(c,"myIssue"):c)));const r=xe();(r==null?void 0:r.id)===e&&(s=!0,gi(i(r,"detail")));const l=sn(e);return l&&(s=!0,Li.set(i(l,"extra"))),s}function tE(e,t){var s;const n=ne();t.issue&&n.some(o=>o.id===e)&&it(n.map(o=>o.id===e?t.issue:o));const i=Qe();t.myIssue&&i.some(o=>o.id===e)&&Wn(i.map(o=>o.id===e?t.myIssue:o)),t.detail&&((s=xe())==null?void 0:s.id)===e&&gi(t.detail),t.issue&&sn(e)&&Li.set(t.issue)}function nE(e){return e==="estimate"||F_[Ka()]===e}function iE(e,t,n,{focus:i}){var d;const s=Qa(e);if(!s||!s.parentNode||!n)return;const o=s.contains(document.activeElement);if(s.closest("#issues-list")&&!s.closest(".view.hidden")&&nE(t)&&ne().some(p=>p.id===e))vt();else if(t==="status"&&s.closest("#my-issues-list"))Yn();else{const p=s.classList.contains("keyboard-selected");s.outerHTML=ei(n),p&&((d=Qa(e))==null||d.classList.add("keyboard-selected"))}if(!i&&!o)return;const r=Qa(e),l=G_[t],c=l&&(r==null?void 0:r.querySelector(`[data-dropdown-type="${l}"]`));c&&c.focus({preventScroll:!0})}function Wc(e,t,{focus:n}){const i=ne().find(o=>o.id===e)||Qe().find(o=>o.id===e)||sn(e);i&&xa(i),iE(e,t,i,{focus:n});const s=xe();(s==null?void 0:s.id)===e&&W_.has(t)&&sE(t,s)}function sE(e,t){const n=document.getElementById("issue-detail-view");if(!n||n.classList.contains("hidden"))return;let i=e;e==="assignee_id"&&(i="assignee"),e==="sprint_id"&&(i="sprint"),e==="issue_type"&&(i="type");const s=n.querySelector(`.property-row[data-field="${i}"]`);if(!s)return;const o=s.querySelector(".property-value");if(o){if(e==="status")o.innerHTML=`
            ${dt(t.status)}
            <span>${Ke(t.status)}</span>
        `;else if(e==="priority")o.innerHTML=`
            ${bt(t.priority)}
            <span>${qe(t.priority)}</span>
        `;else if(e==="issue_type")o.innerHTML=`
            <span class="issue-type-badge type-${t.issue_type||"task"}">${nt(t.issue_type)}</span>
        `;else if(e==="assignee_id"){const a=t.assignee_id?Pt(t.assignee_id):null,r=a?_t(a):null;o.innerHTML=r?`${kt(a,"avatar-small")}<span>${u(r)}</span>`:'<span class="text-muted">Unassigned</span>'}else if(e==="sprint_id"){const a=Tw(),r=t.sprint_id&&a?a.find(l=>l.id===t.sprint_id):null;o.innerHTML=`
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
            <span>${r?u(r.name):'<span class="text-muted">No Sprint</span>'}</span>
        `}else e==="estimate"&&(o.innerHTML=`
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            <span>${vi(t.estimate,t.project_id)}</span>
        `);o.classList.add("updated"),setTimeout(()=>o.classList.remove("updated"),500),o==null||o.focus()}}se({"update-issue-field":(e,t)=>{e.type==="keydown"&&e.preventDefault();const n=t.value==="__null__"?null:t.value,i=t.field;i==="estimate"?Ai(t.issueId,i,n==="null"?null:Number(n)):Ai(t.issueId,i,n)},"toggle-issue-label":(e,t,n)=>{e.type==="keydown"&&e.preventDefault(),V_(t.issueId,t.labelId,n)},"create-label-from-dropdown":(e,t)=>{Qf(t.issueId)},"toggle-create-issue-label":(e,t)=>{K_(t.labelId)},"create-label-for-create-issue":()=>{Zf()},"label-create-key":(e,t)=>{e.key==="Enter"&&(e.preventDefault(),Qf(t.issueId))},"create-issue-label-key":e=>{e.key==="Enter"&&(e.preventDefault(),Zf())}});function Xa(e){const n=document.getElementById(e).querySelector(".multi-select-options"),i=!n.classList.contains("hidden");document.querySelectorAll(".multi-select-options").forEach(s=>{s.classList.add("hidden")}),i||(n.classList.remove("hidden"),setTimeout(()=>{document.addEventListener("click",eg)},0))}function eg(e){e.target.closest(".multi-select-dropdown")||(document.querySelectorAll(".multi-select-options").forEach(t=>{t.classList.add("hidden")}),document.removeEventListener("click",eg))}function oE(){const e=document.getElementById("filter-menu-dropdown"),t=document.getElementById("display-menu-dropdown");if(!e)return;t&&!t.classList.contains("hidden")&&t.classList.add("hidden"),!e.classList.contains("hidden")?(e.classList.add("hidden"),document.removeEventListener("click",Ci)):(e.classList.remove("hidden"),e.classList.remove("show-options"),Ze(),ot(Vp()),setTimeout(()=>{document.addEventListener("click",Ci)},0))}function aE(){const e=document.getElementById("display-menu-dropdown"),t=document.getElementById("filter-menu-dropdown");if(!e)return;t&&!t.classList.contains("hidden")&&t.classList.add("hidden"),!e.classList.contains("hidden")?(e.classList.add("hidden"),document.removeEventListener("click",Ci)):(e.classList.remove("hidden"),gE(),setTimeout(()=>{document.addEventListener("click",Ci)},0))}function Ci(e){const t=document.getElementById("filter-menu-dropdown"),n=document.getElementById("display-menu-dropdown"),i=e.composedPath(),s=document.querySelector(".filter-menu-container"),o=document.querySelector(".display-menu-container"),a=s&&i.includes(s),r=o&&i.includes(o);!a&&!r&&(t&&t.classList.add("hidden"),n&&n.classList.add("hidden"),document.removeEventListener("click",Ci))}function Bi(){const e=document.getElementById("filter-menu-dropdown"),t=document.getElementById("display-menu-dropdown");e&&e.classList.add("hidden"),t&&t.classList.add("hidden"),document.removeEventListener("click",Ci)}function Ze(){const e=document.getElementById("filter-menu-categories");if(!e)return;const t=Q();e.innerHTML=Rf.map(n=>{const i=Pf(n.key),s=Vp()===n.key,o=n.key==="sprint"&&!t;return`
            <div class="filter-menu-category ${s?"active":""} ${o?"disabled":""}"
                 data-action="show-filter-category" data-category="${m(n.key)}" tabindex="-1">
                <span>${n.label}</span>
                ${i>0?`<span class="filter-menu-category-count">${i}</span>`:""}
                <span class="filter-menu-category-arrow">→</span>
            </div>
        `}).join("")}function ot(e){yw(e),Ze();const t=document.getElementById("filter-menu-options");if(!t)return;switch(e){case"status":lE(t);break;case"priority":cE(t);break;case"type":dE(t);break;case"assignee":uE(t);break;case"sprint":pE(t);break;case"labels":mE(t);break;case"exclude_labels":fE(t);break}const n=t.querySelector(".filter-options-header");if(n){const i=document.createElement("button");i.type="button",i.className="filter-options-back",i.dataset.action="filter-menu-back",i.setAttribute("aria-label","Back to filter categories"),i.textContent="←",n.prepend(i)}}function rE(){const e=document.getElementById("filter-menu-dropdown");e&&e.classList.remove("show-options"),Ze()}function lE(e){const t=vn(),n=[{value:"backlog",label:"Backlog",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-backlog"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>'},{value:"todo",label:"Todo",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-todo"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>'},{value:"in_progress",label:"In Progress",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-in-progress"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 0 12" fill="currentColor"/></svg>'},{value:"in_review",label:"In Review",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-in-review"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 6 6 6 6 0 0 1-6 6" fill="currentColor"/></svg>'},{value:"done",label:"Done",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-done"><circle cx="8" cy="8" r="6" fill="currentColor"/><path d="M5 8l2 2 4-4" stroke="var(--bg-primary)" stroke-width="1.5" fill="none"/></svg>'},{value:"canceled",label:"Canceled",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-canceled"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" stroke-width="1.5"/></svg>'}],i=Ti(t);let s=`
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
        `}),e.innerHTML=s}function cE(e){const t=Qn(),n=[{value:"urgent",label:"Urgent",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="priority-urgent"><rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor"/><text x="8" y="11.5" text-anchor="middle" fill="var(--bg-primary)" font-size="10" font-weight="bold">!</text></svg>'},{value:"high",label:"High",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-high"><rect x="1" y="3" width="3" height="12" rx="1"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"medium",label:"Medium",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-medium"><rect x="1" y="6" width="3" height="9" rx="1" opacity="0.3"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"low",label:"Low",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-low"><rect x="1" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="6" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"no_priority",label:"No Priority",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="priority-none"><line x1="3" y1="8" x2="13" y2="8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/><line x1="3" y1="11" x2="13" y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/></svg>'}];let i=`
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
        `}),e.innerHTML=i}function dE(e){const t=document.getElementById("issue-type-filter"),n=(t==null?void 0:t.value)||"",i=[{value:"",label:"All Types"},{value:"task",label:"Task"},{value:"bug",label:"Bug"},{value:"feature",label:"Feature"},{value:"chore",label:"Chore"},{value:"docs",label:"Docs"},{value:"tech_debt",label:"Tech Debt"},{value:"refactor",label:"Refactor"},{value:"epic",label:"Epic"}];let s=`
        <div class="filter-options-header">
            <span class="filter-options-title">Type</span>
            ${n?'<button class="filter-options-clear" data-action="set-type-filter" data-value="">Clear</button>':""}
        </div>
    `;i.forEach(o=>{s+=`
            <label class="filter-option" data-action="set-type-filter" data-value="${m(o.value)}">
                <input type="radio" name="type-filter-radio" value="${o.value}" ${n===o.value?"checked":""}>
                <span class="filter-option-label">${o.label}</span>
            </label>
        `}),e.innerHTML=s}function uE(e){const t=document.getElementById("assignee-filter"),n=(t==null?void 0:t.value)||"";let i=`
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
    `;Hs({keepId:n||null}).forEach(({assignee:s,indent:o})=>{i+=`
            <label class="filter-option" data-action="set-assignee-filter" data-value="${m(s.id)}">
                <input type="radio" name="assignee-filter-radio" value="${m(s.id)}" ${n===s.id?"checked":""}>
                <span class="filter-option-label">${$a(s,o)}</span>
            </label>
        `}),e.innerHTML=i}function pE(e){if(!Q()){e.innerHTML=`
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
        `}),e.innerHTML=o}function mE(e){const t=Zn(),n=document.getElementById("label-filter-dropdown"),i=(n==null?void 0:n.querySelectorAll('.multi-select-option input[type="checkbox"]'))||[];let s=`
        <div class="filter-options-header">
            <span class="filter-options-title">Labels</span>
            ${t.length>0?'<button class="filter-options-clear" data-action="clear-label-filter-new">Clear</button>':""}
        </div>
    `;i.length===0?s+='<div class="filter-options-empty">No labels available</div>':i.forEach(o=>{const a=o.closest("label"),r=a==null?void 0:a.querySelector(".label-name"),l=a==null?void 0:a.querySelector(".label-badge"),c=(r==null?void 0:r.textContent)||"Label",d=(l==null?void 0:l.style.background)||"#6366f1";s+=`
                <label class="filter-option">
                    <input type="checkbox" value="${m(o.value)}" ${t.includes(o.value)?"checked":""} data-action="toggle-label-option" data-filter-value="${m(o.value)}">
                    <span class="filter-option-icon" style="width: 12px; height: 12px; border-radius: 3px; background: ${re(d)};"></span>
                    <span class="filter-option-label">${u(c)}</span>
                </label>
            `}),e.innerHTML=s}function fE(e){const t=Xn(),n=document.getElementById("exclude-label-filter-dropdown"),i=(n==null?void 0:n.querySelectorAll('.multi-select-option input[type="checkbox"]'))||[];let s=`
        <div class="filter-options-header">
            <span class="filter-options-title">Exclude Labels</span>
            ${t.length>0?'<button class="filter-options-clear" data-action="clear-exclude-label-filter-new">Clear</button>':""}
        </div>
    `;i.length===0?s+='<div class="filter-options-empty">No labels available</div>':i.forEach(o=>{const a=o.closest("label"),r=a==null?void 0:a.querySelector(".label-name"),l=a==null?void 0:a.querySelector(".label-badge"),c=(r==null?void 0:r.textContent)||"Label",d=(l==null?void 0:l.style.background)||"#6366f1";s+=`
                <label class="filter-option">
                    <input type="checkbox" value="${m(o.value)}" ${t.includes(o.value)?"checked":""} data-action="toggle-exclude-label-option" data-filter-value="${m(o.value)}">
                    <span class="filter-option-icon" style="width: 12px; height: 12px; border-radius: 3px; background: ${re(d)};"></span>
                    <span class="filter-option-label">${u(c)}</span>
                </label>
            `}),e.innerHTML=s}function gE(){const e=document.getElementById("display-menu-dropdown");if(!e)return;const t=document.getElementById("sort-by-select"),n=document.getElementById("group-by-select"),i=(t==null?void 0:t.value)||"created-desc",s=(n==null?void 0:n.value)||"",o=[{value:"created-desc",label:"Newest"},{value:"created-asc",label:"Oldest"},{value:"updated-desc",label:"Recently Updated"},{value:"updated-asc",label:"Least Recently Updated"},{value:"priority-asc",label:"Priority ↑"},{value:"priority-desc",label:"Priority ↓"},{value:"title-asc",label:"Title A-Z"},{value:"title-desc",label:"Title Z-A"},{value:"random",label:"Random"}],a=[{value:"",label:"No grouping"},{value:"status",label:"Status"},{value:"priority",label:"Priority"},{value:"type",label:"Type"},{value:"assignee",label:"Assignee"},{value:"sprint",label:"Sprint"}];let r=`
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
    `;e.innerHTML=r}function Xe(){const e=document.getElementById("filter-chips-row");if(!e)return;const t=[],n=vn();if(n.length>0){const d=Ti(n),p=d==="open"?"Open":d==="closed"?"Closed":n.map(f=>Ke(f)).join(", ");t.push({category:"status",label:"Status",value:p,clearAction:"clear-status-filter-new"})}const i=Qn();if(i.length>0){const d=i.map(p=>qe(p)).join(", ");t.push({category:"priority",label:"Priority",value:d,clearAction:"clear-priority-filter-new"})}const s=document.getElementById("issue-type-filter");if(s!=null&&s.value){const d=s.options[s.selectedIndex];t.push({category:"type",label:"Type",value:d?d.text:s.value,clearAction:"clear-type-filter"})}const o=document.getElementById("assignee-filter");if(o!=null&&o.value){let d;o.value==="me"?d="Me":o.value==="unassigned"?d="Unassigned":d=_t(Pt(o.value))||"Unknown",t.push({category:"assignee",label:"Assignee",value:d,clearAction:"clear-assignee-filter"})}const a=document.getElementById("sprint-filter");if(a!=null&&a.value){const d=a.options[a.selectedIndex];t.push({category:"sprint",label:"Sprint",value:(d==null?void 0:d.text)||a.value,clearAction:"clear-sprint-filter"})}const r=Zn();if(r.length>0){const d=document.getElementById("label-filter-dropdown"),p=r.map(f=>{var w;const g=d==null?void 0:d.querySelector(`input[value="${f}"]`),b=(w=g==null?void 0:g.closest("label"))==null?void 0:w.querySelector(".label-name");return(b==null?void 0:b.textContent)||"Label"}).join(", ");t.push({category:"labels",label:"Labels",value:p,clearAction:"clear-label-filter-new"})}const l=Xn();if(l.length>0){const d=document.getElementById("exclude-label-filter-dropdown"),p=l.map(f=>{var w;const g=d==null?void 0:d.querySelector(`input[value="${f}"]`),b=(w=g==null?void 0:g.closest("label"))==null?void 0:w.querySelector(".label-name");return(b==null?void 0:b.textContent)||"Label"}).join(", ");t.push({category:"labels",label:"Excluded Labels",value:p,clearAction:"clear-exclude-label-filter-new"})}if(t.length===0){e.classList.add("hidden"),e.innerHTML="";return}e.classList.remove("hidden");let c=t.map(d=>`
        <span class="filter-chip" title="${m(d.label)}: ${m(d.value)}">
            <span class="filter-chip-label">${d.label}:</span>
            <span class="filter-chip-value">${u(d.value)}</span>
            <button class="filter-chip-remove" data-action="${d.clearAction}" title="Remove filter">×</button>
        </span>
    `).join("");t.length>1&&(c+='<button class="filter-chips-clear-all" data-action="clear-all-filters">Clear all</button>'),e.innerHTML=c}function Je(){const e=document.getElementById("filter-count-badge");if(!e)return;const t=zc();t===0?e.classList.add("hidden"):(e.textContent=t,e.classList.remove("hidden"))}async function tg(){const e=document.getElementById("sprint-filter");if(!e)return;const t=Q(),n=e.value;if(!t){e.innerHTML='<option value="">All Sprints</option>',e.value="",Yc(null);return}let i=`
        <option value="">All Sprints</option>
        <option value="no_sprint">No Sprint</option>
    `;try{const s=await h.getSprints(t),o=s.find(a=>a.status==="active");o&&(i+=`<option value="current">Current Sprint (${u(o.name)})</option>`),bf(t,o==null?void 0:o.id),Yc(o||null),s.forEach(a=>{const r=a.status==="active"?" (Active)":a.status==="completed"?" (Done)":"";i+=`<option value="${a.id}">${u(a.name)}${r}</option>`})}catch(s){console.error("Failed to load sprints:",s)}e.innerHTML=i,n&&Array.from(e.options).some(o=>o.value===n)&&(e.value=n)}function Yc(e){const t=document.getElementById("sprint-budget-bar");if(!t)return;if(!e){t.classList.add("hidden");return}const n=e.points_spent||0,i=e.budget;if(i==null){t.classList.remove("hidden","arrears"),t.innerHTML=`
            <span class="budget-label">${u(e.name)}</span>
            <span class="budget-text">${n} points spent (no budget)</span>
        `;return}const s=i>0?Math.min(n/i*100,100):0,o=n>i,a=s>=80&&!o,r=o?"budget-over":a?"budget-warning":"";t.classList.remove("hidden"),t.classList.toggle("arrears",o),t.innerHTML=`
        <span class="budget-label">${u(e.name)}</span>
        <div class="budget-progress">
            <div class="budget-progress-fill ${r}" style="width: ${s}%"></div>
        </div>
        <span class="budget-text">${n} / ${i} points</span>
        ${o?'<span class="arrears-badge">In Arrears</span>':""}
    `}function hE(){const e=document.getElementById("issues-list");e.innerHTML=Array(5).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge"></div>
                </div>
            </div>
        </div>
    `).join("")}let ng=!1;mt(e=>{if(e!=="currentProject"||C()!=="issues"||ng)return;const t=document.getElementById("sprint-filter");t&&(t.value=""),Promise.all([tg(),Hf()]).then(()=>{const n=document.getElementById("label-filter-dropdown");n==null||n.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=!1});const i=document.getElementById("exclude-label-filter-dropdown");i==null||i.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=!1}),Wa(),Ya(),ct(),Xe(),Je()}).catch(n=>{console.error("Failed to update filters on project switch:",n),ct(),Xe(),Je()})});function vE(){O_(e=>{ng=e})}function Ja(){Nf(),ct(),Xe(),Je()}function er(){const e=document.getElementById("status-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),Ja()}function Qc(){Of(),ct(),Xe(),Je()}function Zc(){const e=document.getElementById("priority-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),Qc()}function Xc(){Wa(),ct(),Xe(),Je()}function tr(){const e=document.getElementById("label-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),Xc()}function Jc(){Ya(),ct(),Xe(),Je()}function nr(){const e=document.getElementById("exclude-label-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),Jc()}function bE(e){return e.replace(/\\/g,"\\\\").replace(/"/g,'\\"')}function ig(e,t){if(e.length===0)return[];const n=document.getElementById(t);return e.map(i=>{var s,o,a;return(a=(o=(s=n==null?void 0:n.querySelector(`input[value="${bE(i)}"]`))==null?void 0:s.closest("label"))==null?void 0:o.querySelector(".label-name"))==null?void 0:a.textContent}).filter(Boolean)}let io=0;function so(e){const t=document.getElementById("issues-hidden-closed-hint");if(t){if(!e){t.classList.add("hidden"),t.innerHTML="";return}t.innerHTML=`<span>${e} closed match${e===1?"":"es"} hidden by the Open filter</span> · <button type="button" class="btn-link" data-action="show-all-statuses">Show all statuses</button>`,t.classList.remove("hidden")}}function sg(){var t,n,i,s,o,a;const e=new URLSearchParams(window.location.search);return JSON.stringify({team:((t=A())==null?void 0:t.id)||"",project:Q()||"",status:[...vn()].sort(),priority:[...Qn()].sort(),assignee:((n=document.getElementById("assignee-filter"))==null?void 0:n.value)||"",type:((i=document.getElementById("issue-type-filter"))==null?void 0:i.value)||"",sort:((s=document.getElementById("sort-by-select"))==null?void 0:s.value)||"",sprint:e.get("sprint")||"",label:e.getAll("label").sort(),excludeLabel:e.getAll("exclude_label").sort(),search:((a=(o=document.getElementById("issue-search"))==null?void 0:o.value)==null?void 0:a.trim())||""})}let yn=null;function yE(){document.querySelectorAll("#issues-list .keyboard-selected").forEach(e=>e.classList.remove("keyboard-selected"))}function Di(e){var t;(t=document.getElementById("issues-list"))==null||t.classList.toggle("is-refreshing",!!e)}function og(e,t){Di(!1),Ia(e),it(t),C()==="issues"&&Mt(t),vt(),yn=e,so(Ik(e).hiddenClosed||0)}function wE(e,t,{loading:n}){Ia(null),it(t),C()==="issues"&&Mt(t),vt(),Di(n),yn=e,so(0)}function ag(){Ia(null),yn=null,Di(!1),hE(),so(0)}function kE(){const e=document.getElementById("issues-list");so(0),e!=null&&e.querySelector(".issue-row")?Di(!0):ag()}function $E(){const e=Bk(sg()),t=e?Dm(e):null;return t?(Nn(-1),og(e,t),!0):(ag(),!1)}function _E(e,t,n,i=()=>!0){if(!Array.isArray(t))return t;const s=new Map(e.map(c=>[c.id,c])),o=new Set(t.map(c=>c.id)),a=new Set(t.filter(c=>!n.has(c.id)).map(c=>c.title)),r=e.filter(c=>!n.has(c.id)&&!o.has(c.id)&&!(c._isOptimistic&&a.has(c.title))&&(c._isOptimistic||i(c))),l=[];for(const c of t){const d=s.get(c.id);if(!d&&n.has(c.id))continue;const p=d&&Mm(d.updated_at,c.updated_at)?d:c;l.push(Y_(p))}return r.length?[...r,...l]:l}async function Ht(){var E,k,y,_,L,O,F;Nn(-1),yE();const e=++io;if(!A())return;const t=Q()||"",n=vn(),i=Qn(),s=(E=document.getElementById("assignee-filter"))==null?void 0:E.value,o=(y=(k=document.getElementById("issue-search"))==null?void 0:k.value)==null?void 0:y.trim();if(!t&&oe().length===0){yn=null,document.getElementById("issues-list").innerHTML=Y({icon:K.projects,heading:"No projects yet",description:"Create a project first to add issues",cta:{label:"Create project",action:"showCreateProjectModal"}});return}const a=sg(),r={limit:1e3},l=((_=document.getElementById("sort-by-select"))==null?void 0:_.value)||"created-desc",[c,d]=l.includes("-")?l.split("-"):[l,null];r.sort_by=c,d&&(r.order=d),n.length>0&&(r.status=n),i.length>0&&(r.priority=i),s&&(s==="me"?r.assignee_id=(L=le())==null?void 0:L.id:r.assignee_id=s);const p=(O=document.getElementById("sprint-filter"))==null?void 0:O.value;if(p)if(p==="current"){if(t){const R=m_(t);if(R!==void 0)R&&(r.sprint_id=R);else try{const W=(await h.getSprints(t)).find(S=>S.status==="active");bf(t,W==null?void 0:W.id),W&&(r.sprint_id=W.id)}catch(ee){console.error("Failed to resolve current sprint:",ee)}}}else r.sprint_id=p;const f=(F=document.getElementById("issue-type-filter"))==null?void 0:F.value;f&&(r.issue_type=f),o&&o.length>=1?r.search=o:r.fields="list";let g=!1,b=!1,w=null;try{const R=ig(Zn(),"label-filter-dropdown");R.length>0&&(r.label=R,r.label_match="any");const ee=ig(Xn(),"exclude-label-filter-dropdown");ee.length>0&&(r.exclude_label=ee),t&&(r.project_id=t);const W=t||`team:${A().id}`;w=Cm({...r,scope:W});const S=Dm(w);if(S)g=!0,yn===w&&Ck()===w&&qm(ne(),S)||og(w,S);else{const ae=qk({...r,scope:W});ae&&(ae.complete||ae.rows.length>0)?(b=!0,wE(w,ae.rows,{loading:!ae.complete})):kE()}const U=ae=>t?h.getIssues(ae):oe().length>0?h.getTeamIssues(A().id,ae):Promise.resolve(void 0),x=r.search&&Ti(n)==="open"?U({...r,status:Gc}).then(ae=>Array.isArray(ae)?ae.length:0).catch(ae=>(console.error("Failed to count closed search matches:",ae),0)):Promise.resolve(0),D=new Set(ne().map(ae=>ae.id)),j=await U(r);if(Rm(w,j),e!==io)return;jm(a,w);const me=(g||b)&&yn===w,ve=me?_E(ne(),j,D,Hm(r)):j,Se=me&&qm(ne(),ve);Ia(w),it(ve),C()==="issues"&&Mt(Array.isArray(ve)?ve.filter(ae=>!ae._isOptimistic):ve);const zt=[...new Set(ve.map(ae=>ae.project_id).filter(Boolean))],B=Object.keys(Fa()).length;if(await vf(zt),e!==io)return;const he=Object.keys(Fa()).length!==B;(!Se||he)&&vt(),yn=w,Di(!1);const te=await x;if(Tk(w,{hiddenClosed:te}),e!==io)return;so(te)}catch(R){if(e!==io)return;Di(!1);const ee=(R==null?void 0:R.status)===403||(R==null?void 0:R.status)===404;if(g&&!ee){I("refresh issues",R);return}ee&&w&&Lk(w),yn=null;const W=document.getElementById("issues-list");W&&(W.innerHTML=Y({icon:K.issues,heading:"Failed to load issues",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-issues"},variant:"error"})),I("load issues",R)}}function EE(){clearTimeout(Ew()),xw(setTimeout(()=>{Ht()},300))}function ct(){qf(),Ht()}async function rg(){if(qf(),Ka()==="sprint"){const e=ne(),t=[...new Set(e.map(n=>n.project_id))];await vf(t)}vt()}function xE(){Xe(),Je()}function IE(e){const t=e==="open"?Ms:e==="closed"?Gc:[],n=document.getElementById("status-filter-dropdown");if(!n)return;n.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=t.includes(s.value)}),Ja(),Ze(),ot("status")}function SE(e,t){const n=document.getElementById("status-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,Ja()),Ze(),ot("status")}function TE(){er(),Ze(),ot("status"),Xe(),Je()}function LE(e,t){const n=document.getElementById("priority-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,Qc()),Ze(),ot("priority")}function AE(){Zc(),Ze(),ot("priority"),Xe(),Je()}function lg(e){const t=document.getElementById("issue-type-filter");t&&(t.value=e,ct()),Ze(),ot("type"),Xe(),Je(),Bi()}function CE(){lg("")}function cg(e){const t=document.getElementById("assignee-filter");t&&(t.value=e,ct()),Ze(),ot("assignee"),Xe(),Je(),Bi()}function BE(){cg("")}function dg(e){const t=document.getElementById("sprint-filter");t&&(t.value=e,ct()),Ze(),ot("sprint"),Xe(),Je(),Bi()}function DE(){dg("")}function ME(e,t){const n=document.getElementById("label-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,Xc()),Ze(),ot("labels")}function RE(){tr(),Ze(),ot("labels"),Xe(),Je()}function jE(e,t){const n=document.getElementById("exclude-label-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,Jc()),Ze(),ot("exclude_labels")}function PE(){nr(),Ze(),ot("exclude_labels"),Xe(),Je()}function qE(e){const t=document.getElementById("sort-by-select");t&&(t.value=e,Ht()),Bi()}function NE(e){const t=document.getElementById("group-by-select");t&&(t.value=e,rg()),Bi()}function OE(){er(),Zc();const e=document.getElementById("issue-type-filter");e&&(e.value="");const t=document.getElementById("assignee-filter");t&&(t.value="");const n=document.getElementById("sprint-filter");n&&(n.value="");const i=document.getElementById("issue-search");i&&(i.value=""),tr(),nr(),ct(),Xe(),Je()}se({"update-label-filter":()=>Xc(),"clear-label-filter":()=>tr(),"update-exclude-label-filter":()=>Jc(),"clear-exclude-label-filter":()=>nr(),"show-filter-category":(e,t)=>{var n,i;ot(t.category),(n=document.getElementById("filter-menu-dropdown"))==null||n.classList.add("show-options"),(i=document.querySelector("#filter-menu-options .filter-options-back"))==null||i.focus()},"filter-menu-back":()=>{rE();const e=document.getElementById("filter-menu-categories"),t=(e==null?void 0:e.querySelector(".filter-menu-category.active"))||(e==null?void 0:e.querySelector(".filter-menu-category"));t==null||t.focus()},"clear-status-filter-new":()=>TE(),"set-status-preset":(e,t)=>IE(t.value),"show-all-statuses":()=>er(),"toggle-status-option":(e,t)=>SE(t.filterValue,e),"clear-priority-filter-new":()=>AE(),"toggle-priority-option":(e,t)=>LE(t.filterValue,e),"set-type-filter":(e,t)=>lg(t.value),"clear-type-filter":()=>CE(),"set-assignee-filter":(e,t)=>cg(t.value),"clear-assignee-filter":()=>BE(),"set-sprint-filter":(e,t)=>dg(t.value),"clear-sprint-filter":()=>DE(),"clear-label-filter-new":()=>RE(),"toggle-label-option":(e,t)=>ME(t.filterValue,e),"clear-exclude-label-filter-new":()=>PE(),"toggle-exclude-label-option":(e,t)=>jE(t.filterValue,e),"set-sort":(e,t)=>qE(t.value),"set-group-by":(e,t)=>NE(t.value),"clear-all-filters":()=>OE(),"retry-load-issues":()=>Ht()});const ug=["task","bug","feature","chore","docs","tech_debt","refactor","epic"];function wn(e){return e.reduce((t,n)=>t+(n.estimate||0),0)}function Mi(e){const t=wn(e);return`<div class="issue-list-summary">${e.length} issues · ${t}pt</div>`}const HE=60,FE=150;let et=[],oo=1/0,kn=null,ir=null,ao=null;const sr=new Map;let Ri=null,or=[],ro=null;const pg=e=>{var t;return`${((t=le())==null?void 0:t.id)??""}|${e}`},UE=24;function GE(){const e=typeof window.scrollY=="number"?window.scrollY:0,t=window.innerHeight||0;return Math.max(HE,Math.ceil((e+2*t)/UE))}function $n(e,t){if(e!==null&&(Ri!=null&&Ri.has(String(e))))return or.push({groupKey:e,ids:t.map(i=>i.id)}),"";const n=t.slice(0,Math.max(0,oo));return oo-=n.length,n.length<t.length&&et.push({groupKey:e,ids:t.slice(n.length).map(i=>i.id)}),n.map(i=>ei(i)).join("")}function mg(e,t){if(t===null)return e;const n=Array.prototype.find.call(e.querySelectorAll(".issue-group"),i=>i.dataset.group===String(t));return(n==null?void 0:n.querySelector(".issue-group-content"))||null}function fg(){clearTimeout(kn),kn=null,td++,et=[],ir=null,ro=null,ao=null}function ed(e=1/0){if(et.length===0)return;const t=document.getElementById("issues-list");if(!t||!(ao!=null&&ao.isConnected)){fg();return}const n=new Map(ne().map(s=>[s.id,s]));let i=e;for(;et.length>0&&i>0;){const s=et[0],o=s.ids.slice(0,i),a=mg(t,s.groupKey),r=o.map(l=>n.get(l)).filter(Boolean).map(l=>ei(l)).join("");a==null||a.insertAdjacentHTML("beforeend",r),i-=o.length,o.length===s.ids.length?et.shift():s.ids=s.ids.slice(o.length)}if(ro){const s=ro;ar(t,s.issueId)&&(ro=null,yg(t,s))}if(et.length===0){clearTimeout(kn),kn=null;const s=ir;ir=null,s&&!t.querySelector(".issue-row.keyboard-selected")&&gg(s)}}const zE=e=>typeof requestAnimationFrame=="function"?requestAnimationFrame(()=>{kn=setTimeout(e,0)}):kn=setTimeout(e,16);let td=0;function VE(){if(clearTimeout(kn),et.length===0)return;const e=++td;zE(function t(){e===td&&(ed(FE),et.length>0&&(kn=setTimeout(t,0)))})}function vt(){var d,p;const e=document.getElementById("issues-list");if(!e)return;const t=e.querySelector(".issue-row.keyboard-selected"),n=t==null?void 0:t.dataset.issueId,i=nx(e),s=f=>{var g;return((g=f==null?void 0:f.closest(".issue-group"))==null?void 0:g.dataset.group)??null},o=[[n,s(t)],[i==null?void 0:i.issueId,s(i==null?void 0:i.row)]];e.classList.add("issue-list-linear"),fg(),oo=GE();const a=ne();if(a.length===0){const f=(p=(d=document.getElementById("issue-search"))==null?void 0:d.value)==null?void 0:p.trim(),g=zc()>0,b=f&&f.length>=2;if(g||b){const w=zc(),E=[];b&&E.push(`search "${f}"`),g&&E.push(`${w} active filter${w>1?"s":""}`),e.innerHTML=Y({icon:K.issues,heading:"No matching issues",description:`No issues match your ${E.join(" and ")}`,cta:{label:"Clear all",action:"clear-all-filters"}})}else e.innerHTML=Y({icon:K.issues,heading:"No issues found",description:"Create your first issue to get started",cta:{label:"Create issue",action:"showCreateIssueModal"}});Nn(-1),oo=1/0;return}const r=Ka();Ri=sr.get(pg(r))||null,or=[],r==="status"?KE(e,a):r==="priority"?WE(e,a):r==="type"?YE(e,a):r==="assignee"?QE(e,a):r==="sprint"?ZE(e,a):e.innerHTML=Mi(a)+$n(null,a),oo=1/0,ao=e.firstElementChild,et.push(...or),or=[];const l=Ri;Ri=null,l!=null&&l.size&&(e.querySelectorAll(".issue-group").forEach(f=>{l.has(f.dataset.group)&&vg(f,!0)}),o.forEach(([f,g])=>{f&&tx(f,e,g)})),i&&(ar(e,i.issueId)?yg(e,i):et.length>0&&(ro=i));const c=!!n&&Array.prototype.some.call(e.querySelectorAll(".issue-row"),f=>f.dataset.issueId===n);n&&et.length>0&&!c?ir=n:gg(n),VE()}function gg(e){const t=Kp();if(t<0)return;const n=document.querySelectorAll(ma);if(n.length===0){Nn(-1);return}let i=e?Array.prototype.findIndex.call(n,s=>s.dataset.issueId===e):-1;i<0&&(i=Math.min(t,n.length-1)),Nn(i),n[i].classList.add("keyboard-selected")}function KE(e,t){const n={};zl.forEach(s=>n[s]=[]),t.forEach(s=>{n[s.status]&&n[s.status].push(s)});let i=Mi(t);zl.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${dt(s)}</span>
                    <span class="group-title">${Ke(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${wn(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${$n(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function WE(e,t){const n={};Xp.forEach(s=>n[s]=[]),t.forEach(s=>{n[s.priority]&&n[s.priority].push(s)});let i=Mi(t);Xp.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${bt(s)}</span>
                    <span class="group-title">${qe(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${wn(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${$n(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function YE(e,t){const n={};ug.forEach(s=>n[s]=[]),t.forEach(s=>{const o=s.issue_type||"task";n[o]&&n[o].push(s)});let i=Mi(t);ug.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon"><span class="issue-type-badge type-${s}">${nt(s)}</span></span>
                    <span class="group-title">${nt(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${wn(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${$n(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function QE(e,t){const n={},i="__unassigned__";n[i]=[];const s=Hs({includeIdle:!0});s.forEach(({assignee:a})=>{n[a.id]=[]}),t.forEach(a=>{a.assignee_id&&n[a.assignee_id]?n[a.assignee_id].push(a):n[i].push(a)});let o=Mi(t);n[i].length>0&&(o+=`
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
                    ${$n(i,n[i])}
                </div>
            </div>
        `),s.forEach(({assignee:a})=>{const r=n[a.id];if(!r||r.length===0)return;const l=_t(a)||"Unknown",c=a.is_agent?a.parent_user_name?` (${a.parent_user_name})`:" (agent)":"";o+=`
            <div class="issue-group" data-group="${m(a.id)}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${m(a.id)}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${kt(a,"avatar-small")}</span>
                    <span class="group-title">${u(l)}${u(c)}</span>
                    <span class="group-count">${r.length}</span>
                    <span class="group-points">${wn(r)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${$n(a.id,r)}
                </div>
            </div>
        `}),e.innerHTML=o}function ZE(e,t){const n="__no_sprint__",i={};i[n]=[];const s=[];t.forEach(l=>{l.sprint_id?(i[l.sprint_id]||(i[l.sprint_id]=[],s.push(l.sprint_id)),i[l.sprint_id].push(l)):i[n].push(l)});const o={active:0,planned:1,completed:2},a=Fa();s.sort((l,c)=>{const d=a[l],p=a[c],f=d?o[d.status]??3:3,g=p?o[p.status]??3:3;return f-g});let r=Mi(t);s.forEach(l=>{const c=i[l];if(c.length===0)return;const d=a[l],p=d?d.name:l,f=d?d.status==="active"?" (Active)":d.status==="completed"?" (Done)":"":"",g=l.replace(/[^a-zA-Z0-9_-]/g,"_");r+=`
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
                    ${$n(g,c)}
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
                    ${$n(n,i[n])}
                </div>
            </div>
        `),e.innerHTML=r}function hg(e,t){return Array.prototype.find.call(e.querySelectorAll(".issue-group"),n=>n.dataset.group===String(t))||null}function ar(e,t){return Array.prototype.find.call(e.querySelectorAll(".issue-row"),n=>n.dataset.issueId===t)||null}function XE(e,t){const n=mg(e,t);if(!n)return;const i=new Map(ne().map(s=>[s.id,s]));et=et.filter(s=>{if(String(s.groupKey)!==String(t))return!0;const o=s.ids.map(a=>i.get(a)).filter(Boolean).map(a=>ei(a)).join("");return n.insertAdjacentHTML("beforeend",o),!1})}function vg(e,t){var n;e.classList.toggle("collapsed",t),(n=e.querySelector(".issue-group-header"))==null||n.setAttribute("aria-expanded",String(!t))}function JE(e,t){const n=Array.from(document.querySelectorAll(ma)),i=e.querySelector(".issue-row.keyboard-selected");if(!i)return;let s=n.indexOf(i);s<0&&(i.classList.remove("keyboard-selected"),s=n.findIndex(o=>t.compareDocumentPosition(o)&Node.DOCUMENT_POSITION_FOLLOWING&&!t.contains(o)),s<0&&(s=n.length-1),s>=0&&n[s].classList.add("keyboard-selected")),Nn(s)}function bg(e,t,n){vg(t,n);const i=pg(Ka());sr.has(i)||sr.set(i,new Set);const s=sr.get(i);n?s.add(t.dataset.group):(s.delete(t.dataset.group),XE(e,t.dataset.group)),JE(e,t)}function ex(e){const t=document.getElementById("issues-list"),n=t&&hg(t,e);n&&bg(t,n,!n.classList.contains("collapsed"))}function tx(e,t=document.getElementById("issues-list"),n=void 0){var o;if(!e||!t)return;const i=et.find(a=>a.ids.includes(e)),s=i?i.groupKey===null?null:hg(t,i.groupKey):(o=ar(t,e))==null?void 0:o.closest(".issue-group");s!=null&&s.classList.contains("collapsed")&&(n!==void 0&&s.dataset.group===n||bg(t,s,!1))}function nx(e){var i;const t=document.activeElement;if(!t||t===e||!e.contains(t))return null;const n=t.closest(".issue-row");return n!=null&&n.dataset.issueId?{issueId:n.dataset.issueId,row:n,dropdownType:((i=t.dataset)==null?void 0:i.dropdownType)||null,isTitle:t.classList.contains("issue-title")}:null}function yg(e,{issueId:t,dropdownType:n,isTitle:i}){if(e.contains(document.activeElement))return;const s=ar(e,t);if(!s)return;const o=n?s.querySelector(`[data-dropdown-type="${n}"]`):i?s.querySelector(".issue-title"):s.querySelector("a[href], button");o==null||o.focus({preventScroll:!0})}function wg(e,t){if(!e)return"";if(!t)return u(e);const n=e.toLowerCase().indexOf(t.toLowerCase());if(n===-1)return u(e);const i=e.slice(0,n),s=e.slice(n,n+t.length),o=e.slice(n+t.length);return`${u(i)}<mark class="search-match">${u(s)}</mark>${u(o)}`}function ix(e,t,n=40){if(!e||!t)return null;const i=e.toLowerCase().indexOf(t.toLowerCase());if(i===-1)return null;const s=Math.max(0,i-n),o=Math.min(e.length,i+t.length+n),a=e.slice(s,o),r=wg(a,t);return`${s>0?"…":""}${r}${o<e.length?"…":""}`}const sx=new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric"});function ei(e){var f,g,b;const t=e.assignee_id?Pt(e.assignee_id):null,n=t?_t(t):null,i=new Date(e.created_at),s=Number.isNaN(i.getTime())?"":sx.format(i),o=e.estimate!=null?vi(e.estimate,e.project_id):"",a=ya(e.estimate,e.project_id),r=e.sprint_id?Fa()[e.sprint_id]:null,l=r?r.name:null,c=(g=(f=document.getElementById("issue-search"))==null?void 0:f.value)==null?void 0:g.trim(),d=!!c&&((b=e.title)==null?void 0:b.toLowerCase().includes(c.toLowerCase())),p=c&&!d?ix(e.description,c):null;return`
        <div class="issue-row" data-issue-id="${m(e.id)}" data-status="${e.status}" data-priority="${e.priority}" data-issue-type="${e.issue_type||"task"}" data-project-id="${m(e.project_id)}">
            <div class="issue-row-left">
                <button class="issue-icon-btn priority-btn" data-action="show-inline-dropdown" data-dropdown-type="priority" data-issue-id="${m(e.id)}" title="Priority: ${qe(e.priority)}">
                    ${bt(e.priority)}
                </button>
                <button class="issue-icon-btn status-btn" data-action="show-inline-dropdown" data-dropdown-type="status" data-issue-id="${m(e.id)}" title="Status: ${Ke(e.status)}">
                    ${dt(e.status)}
                </button>
                <span class="issue-identifier">${e.identifier}</span>
                <span class="issue-type-badge type-${e.issue_type||"task"}">${nt(e.issue_type)}</span>
                <a class="issue-title" href="/issue/${encodeURIComponent(e.identifier)}" data-action="navigate-issue" data-issue-id="${m(e.id)}">${wg(e.title,c)}${p?` <span class="issue-search-snippet" title="Matched in description">— ${p}</span>`:""}</a>
            </div>
            <div class="issue-row-right">
                ${e.labels&&e.labels.length>0?`
                    <div class="issue-labels">
                        ${e.labels.slice(0,2).map(w=>`
                            <span class="issue-label" style="background: ${re(w.color)}20; color: ${re(w.color)}">${u(w.name)}</span>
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
                    ${n?kt(t,"avatar-small"):'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>'}
                </button>
            </div>
        </div>
    `}function bt(e){const t={urgent:'<svg width="16" height="16" viewBox="0 0 16 16" class="priority-urgent"><rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor"/><text x="8" y="11.5" text-anchor="middle" fill="var(--bg-primary)" font-size="10" font-weight="bold">!</text></svg>',high:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-high"><rect x="1" y="3" width="3" height="12" rx="1"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',medium:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-medium"><rect x="1" y="6" width="3" height="9" rx="1" opacity="0.3"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',low:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-low"><rect x="1" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="6" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',no_priority:'<svg width="16" height="16" viewBox="0 0 16 16" class="priority-none"><line x1="3" y1="8" x2="13" y2="8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/><line x1="3" y1="11" x2="13" y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/></svg>'};return t[e]||t.no_priority}function dt(e){const t={backlog:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-backlog"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>',todo:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-todo"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',in_progress:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-progress"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 0 12" fill="currentColor"/></svg>',in_review:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-review"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 6 6 6 6 0 0 1-6 6" fill="currentColor"/></svg>',done:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-done"><circle cx="8" cy="8" r="6" fill="currentColor"/><path d="M5 8l2 2 4-4" stroke="var(--bg-primary)" stroke-width="1.5" fill="none"/></svg>',canceled:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-canceled"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" stroke-width="1.5"/></svg>'};return t[e]||t.backlog}se({"toggle-group":(e,t)=>{if((e==null?void 0:e.type)==="keydown"){if(e.repeat)return;e.preventDefault()}ex(t.group)},"show-inline-dropdown":(e,t,n)=>{Vc(e,t.dropdownType,t.issueId,n)},"navigate-issue":(e,t)=>{e.metaKey||e.ctrlKey||e.shiftKey||e.button===1||(e.preventDefault(),ue(t.issueId))}});const lo=new Set(["image/png","image/jpeg","image/gif","image/webp"]),nd={file:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',clip:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',remove:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>'},co=new Map,_n=new Map;function id(e){for(const t of e||[])t&&xs.test(t.id)&&co.set(t.id,t)}function uo(e){return String(e||"").split(";")[0].trim().toLowerCase()}function kg(e){let t=_n.get(e);return t||(t={promise:null,url:null,type:null},_n.set(e,t),t.promise=h.fetchAttachmentContent(e).then(n=>(t.type=uo(n.type),_n.get(e)===t&&lo.has(t.type)&&(t.url=URL.createObjectURL(n)),t)),t.promise.catch(()=>{_n.get(e)===t&&_n.delete(e)})),t.promise}function ox(e){const t=_n.get(e);t!=null&&t.url&&URL.revokeObjectURL(t.url),_n.delete(e)}function $g(){for(const e of[..._n.keys()])document.querySelector(`img[data-attachment-id="${e}"]`)||ox(e)}function ax(e){return`/api/attachments/${e}/content`}function _g(e,t){const n=document.createElement("a");return n.className="attachment-link",n.href=ax(e),n.setAttribute("data-action","open-attachment"),n.setAttribute("data-attachment-ref",e),t&&n.setAttribute("data-filename",t),n.innerHTML=nd.clip,n.append(` ${t||"Download attachment"}`),n}function rx(e,t){const n=document.createElement("span");n.className="attachment-unavailable";const i=(e==null?void 0:e.status)===410?"file no longer stored":(e==null?void 0:e.status)===404?"not found":"could not be loaded";return n.textContent=`${t||"Attachment"}: ${i}`,n}function rr(e=document){var n;const t=e.querySelectorAll("img[data-attachment-id]:not([data-attachment-state])");for(const i of t){const s=i.getAttribute("data-attachment-id");if(!xs.test(s)){i.setAttribute("data-attachment-state","invalid");continue}const o=i.getAttribute("alt")||((n=co.get(s))==null?void 0:n.filename)||"",a=co.get(s);if(a&&!lo.has(uo(a.content_type))){i.replaceWith(_g(s,a.filename||o));continue}i.setAttribute("data-attachment-state","loading"),kg(s).then(r=>{r.url?(i.src=r.url,i.setAttribute("data-attachment-state","loaded")):i.isConnected&&i.replaceWith(_g(s,o))},r=>{i.setAttribute("data-attachment-state","failed"),i.isConnected&&!i.closest(".attachment-thumb")&&i.replaceWith(rx(r,o))}).finally(od)}}let sd=!1;function od(){sd||(sd=!0,queueMicrotask(()=>{sd=!1,!(typeof document>"u")&&(rr(document),$g())}))}let ad=null;function lx(){ad||typeof MutationObserver>"u"||!document.body||(ad=new MutationObserver(od),ad.observe(document.body,{childList:!0,subtree:!0}),document.addEventListener("auxclick",Ix),od())}async function Eg(e,t){try{const n=await h.fetchAttachmentContent(e),i=URL.createObjectURL(n),s=document.createElement("a");s.href=i,s.download=t||"attachment",s.rel="noopener",s.style.display="none",document.body.appendChild(s),s.click(),s.remove(),setTimeout(()=>URL.revokeObjectURL(i),1e4)}catch(n){I("download attachment",n)}}let En=null;function cx(){En==null||En.disconnect(),En=null;const e=document.getElementById("modal-overlay");!e||typeof MutationObserver>"u"||(En=new MutationObserver(()=>{var t;e.classList.contains("hidden")&&(En.disconnect(),En=null,(t=document.querySelector("#modal-content .attachment-viewer"))==null||t.remove(),$g())}),En.observe(e,{attributes:!0,attributeFilter:["class"]}))}function dx(e,t){var n,i;document.getElementById("modal-title").textContent=t||"Attachment",document.getElementById("modal-content").innerHTML=`
        <figure class="attachment-viewer">
            <img data-attachment-id="${m(e)}" alt="${m(t||"")}">
            <figcaption class="attachment-viewer-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-action="download-attachment" data-attachment-id="${m(e)}" data-filename="${m(t||"")}">Download</button>
            </figcaption>
        </figure>`,(n=document.querySelector(".modal"))==null||n.classList.add("modal-wide"),G(),cx(),(i=document.querySelector("#modal-content .attachment-viewer-actions button"))==null||i.focus(),rr(document.getElementById("modal-content"))}async function ux(e,{filename:t="",contentType:n=""}={}){if(!xs.test(e||""))return;const i=co.get(e),s=t||(i==null?void 0:i.filename)||"";let o=uo(n||(i==null?void 0:i.content_type));if(!o)try{o=(await kg(e)).type}catch(a){I("open attachment",a);return}lo.has(o)?dx(e,s):Eg(e,s)}let J=null;function rd(e){const t=Number(e)||0;return t<1024?`${t} B`:t<1024*1024?`${(t/1024).toFixed(t<10*1024?1:0)} KB`:`${(t/(1024*1024)).toFixed(1)} MB`}function px(e,{userId:t,isAdmin:n}){return n!==!1||!!t&&e.uploader_id===t}function mx(e,t){const n=lo.has(uo(e.content_type)),i=e.filename||"attachment",s=[rd(e.size),e.uploader_name||"Unknown",Ne(e.created_at)].filter(Boolean).map(u).join(" · ");return`
        <li class="attachment-item">
            <button type="button" class="attachment-open" data-action="open-attachment" data-attachment-id="${m(e.id)}" data-filename="${m(i)}" data-content-type="${m(e.content_type||"")}" title="${n?"View":"Download"} ${m(i)}">
                <span class="attachment-thumb">${n?`<img data-attachment-id="${m(e.id)}" alt="">`:nd.file}</span>
                <span class="attachment-name">${u(i)}</span>
                <span class="attachment-meta">${s}</span>
            </button>
            ${px(e,t)?`<button type="button" class="attachment-delete" data-action="delete-attachment" data-attachment-id="${m(e.id)}" data-filename="${m(i)}" title="Delete" aria-label="Delete ${m(i)}">${nd.remove}</button>`:""}
        </li>`}const xg=10*1024*1024,fx=/^(image\/|video\/|audio\/|font\/)|^application\/(zip|gzip|x-gzip|x-tar|x-7z-compressed|x-rar-compressed|vnd\.rar|x-bzip2|x-xz|java-archive|vnd\.android\.package-archive|x-msdownload|wasm)$/,gx=2*1024*1024;function hx(e){const t=(e==null?void 0:e.name)||"file",n=uo(e==null?void 0:e.type);return!e||e.size===0&&!n?`${t} is empty or a folder`:e.size>xg?`${t} is ${rd(e.size)}; the limit is ${rd(xg)}`:n&&!lo.has(n)&&fx.test(n)?`${t} can't be attached: only PNG, JPEG, GIF, WebP, PDF or plain text`:null}const vx="Drop files here, or use Add. PNG, JPEG, GIF, WebP, PDF or text, up to 10 MB.";function Ig(e,t){return e===null?'<p class="attachments-hint">Attachments could not be loaded.</p>':e.length?`<ul class="attachment-grid">${e.map(n=>mx(n,t)).join("")}</ul>`:`<p class="attachments-hint">${vx}</p>`}function bx(e,t,{userId:n=null,isAdmin:i=!1}={}){J={issueId:e,attachments:t?[...t]:null,userId:n,isAdmin:i},id(t||[]);const s=(t==null?void 0:t.length)||0;return`
        <section class="attachments${Array.isArray(t)&&!s?" is-empty":""}" id="issue-attachments" aria-label="Attachments" data-issue-id="${m(e)}">
            <div class="related-head">
                <h3 id="attachments-heading" tabindex="-1">Attachments <span class="section-count">${s||""}</span></h3>
                <label class="ticket-gate-text-btn attachments-add">
                    + Add
                    <input type="file" multiple class="sr-only" data-action="pick-attachments" data-issue-id="${m(e)}" aria-label="Attach files">
                </label>
            </div>
            <div class="attachments-status" role="status" aria-live="polite"></div>
            <div class="attachments-body">${Ig(J.attachments,{userId:n,isAdmin:i})}</div>
        </section>`}function ld(e){const t=document.getElementById("issue-attachments");return t&&J&&J.issueId===e&&t.dataset.issueId===e?t:null}function cd(e,t){var i;const n=(i=ld(e))==null?void 0:i.querySelector(".attachments-status");n&&(n.textContent=t)}function Sg(e){const t=ld(e);if(!t)return;const{attachments:n,userId:i,isAdmin:s}=J;t.querySelector(".section-count").textContent=n!=null&&n.length?String(n.length):"",t.classList.toggle("is-empty",Array.isArray(n)&&n.length===0);const o=t.querySelector(".attachments-body");o.innerHTML=Ig(n,{userId:i,isAdmin:s}),rr(o)}function yx(){if(typeof crypto<"u"&&typeof crypto.randomUUID=="function")return crypto.randomUUID();const e=crypto.getRandomValues(new Uint8Array(16));e[6]=e[6]&15|64,e[8]=e[8]&63|128;const t=[...e].map(n=>n.toString(16).padStart(2,"0")).join("");return`${t.slice(0,8)}-${t.slice(8,12)}-${t.slice(12,16)}-${t.slice(16,20)}-${t.slice(20)}`}const wx=e=>new Promise(t=>setTimeout(t,e)),Tg={inFlightRetryMs:1e3,inFlightTries:3},Lg=e=>{var t;return((t=e==null?void 0:e.detail)==null?void 0:t.error_code)==="idempotency_in_flight"};async function kx(e,t){const n=yx(),i=()=>h.uploadAttachment(e,t,{idempotencyKey:n});try{return await i()}catch(s){if(!(s!=null&&s.isNetworkError)||t.size>gx)throw s}for(let s=1;;s++)try{return await i()}catch(o){if(!Lg(o)||s>=Tg.inFlightTries)throw o;await wx(Tg.inFlightRetryMs)}}async function $x(e){try{const t=await h.getAttachments(e);return id(t),(J==null?void 0:J.issueId)===e&&(J.attachments=[...t]),t}catch{return null}}let Ag=Promise.resolve();function Cg(e,t){const n=[...t||[]],i=Ag.then(()=>_x(e,n));return Ag=i.catch(()=>0),i}async function _x(e,t){if(!t.length)return 0;let n=0,i=!1;for(const[s,o]of t.entries()){const a=hx(o);if(a){$(a,"error");continue}cd(e,t.length>1?`Uploading ${o.name} (${s+1} of ${t.length})…`:`Uploading ${o.name}…`);try{const r=await kx(e,o);n+=1,id([r]),(J==null?void 0:J.issueId)===e&&J.attachments&&(J.attachments=[...J.attachments.filter(l=>l.id!==r.id),r])}catch(r){r!=null&&r.isNetworkError||Lg(r)?(i=!0,$(`${o.name} may not have been attached; the list shows what was`,"error")):I(`attach ${o.name}`,r)}}return(J==null?void 0:J.issueId)===e&&(i||n&&J.attachments===null)&&await $x(e),Sg(e),cd(e,n?n===1?"1 file attached":`${n} files attached`:""),n&&$(n===1?"File attached":`${n} files attached`,"success"),n}async function Ex(e,t){if(!xs.test(e||"")||!confirm(`Delete ${t||"this attachment"}? Comments that show it will show it as missing.`))return!1;try{await h.deleteAttachment(e)}catch(a){return I("delete attachment",a),!1}co.delete(e);const n=J==null?void 0:J.issueId,i=(J==null?void 0:J.attachments)||[],s=i.findIndex(a=>a.id===e);J!=null&&J.attachments&&(J.attachments=i.filter(a=>a.id!==e)),Sg(n);const o=ld(n);if(o){const a=J.attachments||[],r=a[Math.min(Math.max(s,0),a.length-1)],l=r?o.querySelector(`.attachment-open[data-attachment-id="${r.id}"]`):(o.classList.contains("is-empty")?document.querySelector('.sidebar-actions input[data-action="pick-attachments"]'):null)||o.querySelector("#attachments-heading");l==null||l.focus(),cd(n,`${t||"Attachment"} deleted`)}return $("Attachment deleted","success"),!0}function xx(e,t,n){if(!e)return;const i=r=>{var l;return Array.from(((l=r.dataTransfer)==null?void 0:l.types)||[]).includes("Files")},s=r=>{var l;return(l=document.getElementById("issue-attachments"))==null?void 0:l.classList.toggle("is-dragover",r)};e.addEventListener("dragover",r=>{i(r)&&(r.preventDefault(),r.dataTransfer&&(r.dataTransfer.dropEffect="copy"),s(!0))},{signal:n}),e.addEventListener("dragleave",r=>{r.relatedTarget&&e.contains(r.relatedTarget)||s(!1)},{signal:n}),e.addEventListener("drop",r=>{i(r)&&(r.preventDefault(),s(!1),Cg(t,r.dataTransfer.files))},{signal:n});const o=new AbortController;n==null||n.addEventListener("abort",()=>o.abort(),{once:!0});const a=()=>e.isConnected&&!e.closest(".hidden");for(const r of["dragover","drop"])document.addEventListener(r,l=>{var c,d;if(!a()){o.abort();return}!i(l)||l.defaultPrevented||e.contains(l.target)||(d=(c=l.target)==null?void 0:c.closest)!=null&&d.call(c,'input[type="file"]')||(l.preventDefault(),l.dataTransfer&&(l.dataTransfer.dropEffect="none"),r==="drop"&&s(!1))},{signal:o.signal})}const dd=(e,t)=>e.type==="click"||e.type==="keydown"&&t.tagName!=="A"&&t.tagName!=="BUTTON";function Bg(e){ux(e.dataset.attachmentId||e.dataset.attachmentRef,{filename:e.dataset.filename||e.getAttribute("alt")||"",contentType:e.dataset.contentType||""})}function Ix(e){var n,i;if(e.button!==1)return;const t=(i=(n=e.target)==null?void 0:n.closest)==null?void 0:i.call(n,'[data-action="open-attachment"]');t&&(e.preventDefault(),Bg(t))}se({"open-attachment":(e,t,n)=>{dd(e,n)&&(e.preventDefault(),Bg(n))},"download-attachment":(e,t,n)=>{dd(e,n)&&Eg(t.attachmentId,t.filename)},"delete-attachment":(e,t,n)=>{dd(e,n)&&Ex(t.attachmentId,t.filename)},"pick-attachments":(e,t,n)=>{if(e.type!=="change")return;const i=[...n.files||[]];n.value="",Cg(t.issueId,i)}});const ji={check:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>',ring:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="12" cy="12" r="8"/></svg>',link:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>'};function xn(e){return!!(e&&e.attestation&&!e.attestation.approved_at)}function po(e){return!!(e&&e.approval_mode==="gate"&&!e.attestation)}function ud(e){const t=e&&e.last_rejection;return t&&!t.superseded_at?t:null}function lr(e){return po(e)&&!!ud(e)}function cr(e,{canAct:t=!1}={}){const n=e&&e.pending_rituals||[],i=e&&e.completed_rituals||[],s=[],o=[];for(const a of n)((xn(a)||po(a)&&!lr(a))&&t?s:o).push(a);return{needsYou:s,waiting:o,done:i,total:n.length+i.length}}function pd(e,t,n){return e===1?t:n}function mo(e){return xn(e)?"Review":lr(e)?"Ask again for":po(e)?"Sign off on":ud(e)?"Re-attest":"Attest"}function md(e,t){return xn(e)?"an admin":po(e)&&!lr(e)?"a person":t||"the assignee"}function Sx(e){return e&&e.trigger==="ticket_claim"?"needed to start":"needed to close"}function Dg(e,t){return`<div class="ticket-gate-kicker">Waiting on ${u(e)}<span class="ticket-gate-when"> · ${Sx(t)}</span></div>`}function Mg(e){const t=e&&e.artifact_ref;if(!t||typeof t!="string")return"";if(/^https?:\/\//i.test(t))return`<a class="ticket-gate-artifact" href="${m(t)}" target="_blank" rel="noopener noreferrer">${ji.link}${u(t.replace(/^https?:\/\//i,""))}</a>`;const n=`/document/${encodeURIComponent(t)}`;return`<a class="ticket-gate-artifact" href="${m(n)}" data-action="open-gate-document" data-document-id="${m(t)}">${ji.link}Linked document</a>`}function Rg(e){const t=e.attestation;return t?`
        <div class="ticket-gate-attestation">
            <div class="ticket-gate-by">${u(t.attested_by_name||"Someone")} attested ${u(Ne(t.attested_at))}</div>
            ${t.note?`<div class="ticket-gate-note markdown-body">${ft(t.note)}</div>`:""}
            ${Mg(t)}
        </div>`:""}function jg(e){const t=u(e.rejected_by_name||"Someone"),n=e.rejected_at?` ${u(Ne(e.rejected_at))}`:"";return`${t} sent it back${n}: “${u(e.note||"")}”`}function fd(e){const t=e&&e.last_rejection;return!t||!t.superseded_at||!xn(e)?"":`<div class="ticket-gate-earlier">Sent back before: ${jg(t)}</div>`}const Pi=(e,t)=>`data-ritual-id="${m(e.id)}" data-issue-id="${m(t)}" data-ritual-name="${m(e.name)}"`;function Tx(e,t){const n=`<button type="button" class="ticket-gate-text-btn" data-action="reject-ticket-ritual" ${Pi(e,t)}>Send back…</button>`;return xn(e)?`
            <button type="button" class="btn btn-primary" data-action="approve-ticket-ritual" ${Pi(e,t)}>Approve</button>
            ${n}`:`
        <button type="button" class="btn btn-primary" data-action="complete-ticket-ritual" ${Pi(e,t)} data-ritual-artifact="${m(e.artifact||"")}">Sign off</button>
        ${n}`}function Lx(e,t,n){return lr(e)?n?`<button type="button" class="ticket-gate-text-btn" data-action="complete-ticket-ritual" ${Pi(e,t)} data-ritual-artifact="${m(e.artifact||"")}">Sign off anyway</button>`:"":xn(e)||po(e)?"":e.note_required||e.artifact?`<button type="button" class="ticket-gate-text-btn" data-action="attest-ticket-ritual-modal" ${Pi(e,t)} data-ritual-prompt="${m(e.prompt||"")}" data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Attest it yourself…</button>`:`<button type="button" class="ticket-gate-text-btn" data-action="attest-ticket-ritual" ${Pi(e,t)}>Attest it yourself</button>`}function Pg(e,t){if(e.length===0)return"";const[n,...i]=e,s=i.length?`, and ${i.length} more`:"";return`<div class="ticket-gate-then">${t}: ${u(mo(n).toLowerCase())} <b>${u(n.name)}</b>${s}.</div>`}function gd(e,t){const{needsYou:n,waiting:i,done:s,total:o}=e,a=(l,c,d,p)=>`<li class="${c}"><span class="ticket-gate-li-ic">${l}</span><span class="ticket-gate-li-name">${u(d)}</span><span class="ticket-gate-li-who">${u(p)}</span></li>`,r=[...s.map(l=>{var c;return a(ji.check,"done",l.name,(c=l.attestation)!=null&&c.attested_by_name?`by ${l.attestation.attested_by_name}`:"done")}),...n.map(l=>a(ji.ring,"you",l.name,"waiting on you")),...i.map(l=>a(ji.ring,"",l.name,`waiting on ${md(l,t)}`))];return`
        <details class="ticket-gate-list">
            <summary>${s.length} of ${o} ${pd(o,"ritual","rituals")} done</summary>
            <ul>${r.join("")}</ul>
        </details>`}function Ax(e,{canAct:t=!1}={}){const{needsYou:n,waiting:i}=cr(e,{canAct:t});return n[0]||i[0]||null}function Cx(e,{canAct:t=!1,assigneeName:n=null}={}){const{needsYou:i,waiting:s,total:o}=cr(e,{canAct:t});if(o===0)return"";const a=i[0]||s[0];return a?`Waiting on ${i.length?"you":md(a,n)}: ${mo(a).toLowerCase()} ${a.name}.`:`All ${o} ${pd(o,"ritual","rituals")} done.`}function Bx(e,t,{canAct:n=!1,assigneeName:i=null}={}){const s=cr(e,{canAct:n}),{needsYou:o,waiting:a,total:r}=s;if(r===0)return"";if(o.length===0&&a.length===0)return`
            <section class="ticket-gate clear" aria-label="Rituals" tabindex="-1">
                <span class="ticket-gate-clear-ic">${ji.check}</span>
                ${gd(s,i).replace(/<summary>[^<]*<\/summary>/,`<summary>All ${r} ${pd(r,"ritual","rituals")} done</summary>`)}
            </section>`;if(o.length>0){const p=o[0];return`
            <section class="ticket-gate you" aria-label="Rituals" tabindex="-1" data-ritual-id="${m(p.id)}">
                ${Dg("you",p)}
                <h2 class="ticket-gate-step">${u(mo(p))} <b>${u(p.name)}</b></h2>
                ${p.prompt?`<div class="ticket-gate-asks markdown-body">${ft(p.prompt)}</div>`:""}
                ${Rg(p)}
                ${fd(p)}
                <div class="ticket-gate-actions">${Tx(p,t)}</div>
                ${Pg([...o.slice(1),...a],"Then")}
                ${gd(s,i)}
            </section>`}const l=a[0],c=l.attestation?null:ud(l),d=Lx(l,t,n);return`
        <section class="ticket-gate waiting" aria-label="Rituals" tabindex="-1" data-ritual-id="${m(l.id)}">
            ${Dg(md(l,i),l)}
            <h2 class="ticket-gate-step">${u(mo(l))} <b>${u(l.name)}</b></h2>
            ${c?`<div class="ticket-gate-asks">${jg(c)}</div>`:l.prompt?`<div class="ticket-gate-asks markdown-body">${ft(l.prompt)}</div>`:""}
            ${Rg(l)}
            ${fd(l)}
            ${d?`<div class="ticket-gate-actions">${d}</div>`:""}
            ${Pg(a.slice(1),"After that")}
            ${gd(s,i)}
        </section>`}function Dx(e,{canAct:t=!1}={}){const{needsYou:n}=cr(e,{canAct:t});if(n.length===0)return"";const i=n[0],s=n.length>1?`<span class="ticket-gate-sticky-more"> and ${n.length-1} more</span>`:"";return`
        <span class="ticket-gate-sticky-text">Waiting on you: ${u(mo(i).toLowerCase())} <b>${u(i.name)}</b>${s}</span>
        <button type="button" class="ticket-gate-text-btn accent" data-action="scroll-to-ticket-gate">Go to it ↑</button>`}const qg={doc:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',remove:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'},Ng=(e,t,n)=>`<a href="/issue/${encodeURIComponent(t)}" class="related-link" data-action="navigate-issue" data-issue-id="${m(e)}" data-identifier="${m(t)}"><span class="related-id">${u(t)}</span><span class="related-title">${u(n)}</span></a>`;function Mx(e){return e.relation_type==="blocked_by"||e.relation_type==="blocks"&&e.direction==="incoming"?"Blocked by":e.relation_type==="blocks"?"Blocks":e.relation_type==="duplicates"?e.direction==="incoming"?"Duplicated by":"Duplicates":"Related"}const Og={"Blocked by":0,"Sub-issue":1,Blocks:2,Duplicates:3,"Duplicated by":3,Related:4,Document:5},Rx=e=>`<a href="/document/${encodeURIComponent(e.id)}" class="related-link" data-action="open-linked-document" data-document-id="${m(e.id)}"><span class="related-title">${u(e.title||"Untitled")}</span></a>`;function jx(e,t=[],n=[],{formatEstimate:i=null,documents:s=[]}={}){const o=r=>r.estimate==null?"":` · ${u(i?i(r.estimate,r.project_id||e.project_id):`${r.estimate} pts`)}`,a=[...(t||[]).map(r=>({kind:"Sub-issue",html:`
                <li class="related-row">
                    <span class="related-status">${dt(r.status)}</span>
                    ${Ng(r.id,r.identifier,r.title)}
                    <span class="related-kind">Sub-issue${o(r)}</span>
                </li>`})),...(n||[]).map(r=>{const l=Mx(r);return{kind:l,html:`
                <li class="related-row">
                    <span class="related-status">${dt(r.related_issue_status)}</span>
                    ${Ng(r.related_issue_id,r.related_issue_identifier,r.related_issue_title)}
                    <span class="related-kind${l==="Blocked by"?" blocked":""}">${l}</span>
                    <button type="button" class="related-remove" data-action="remove-relation" data-issue-id="${m(e.id)}" data-relation-id="${m(r.id)}" title="Remove link" aria-label="Remove link to ${m(r.related_issue_identifier)}">${qg.remove}</button>
                </li>`}}),...(s||[]).map(r=>({kind:"Document",html:`
                <li class="related-row">
                    <span class="related-status">${qg.doc}</span>
                    ${Rx(r)}
                    <span class="related-kind">Document</span>
                </li>`}))].sort((r,l)=>Og[r.kind]-Og[l.kind]);return`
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
        </section>`}const Px=e=>e&&e.is_agent?` title="${m(e.owner_name?`AI agent of ${e.owner_name}`:"AI agent")}"`:"";function qx(e){return`
        <li class="comment timeline-comment">
            <div class="comment-avatar">${u((e.author_name||"U").charAt(0).toUpperCase())}</div>
            <div class="comment-body">
                <div class="comment-header">
                    <span class="comment-author"${Px(e.author)}>${u(e.author_name||"User")}</span>
                    <span class="comment-date">${u(Ne(e.created_at))}</span>
                </div>
                <div class="comment-content markdown-body">${zs(e.content).trim()}</div>
            </div>
        </li>`}const Hg=(e,t,n=!1)=>`<details class="timeline-note"${n?" open":""}><summary>${e}</summary><div class="markdown-body comment-content">${zs(t).trim()}</div></details>`;function Nx(e,{formatText:t,formatActor:n,gateShowsIt:i,awaitingReview:s}){let o,a="",r="";return e.activity_type==="ritual_attested"?(o=`Attested <b>${u(e.field_name||"a ritual")}</b>`,i?a=' · <button type="button" class="ticket-gate-text-btn accent" data-action="scroll-to-ticket-gate">waiting for review ↑</button>':(s&&(a=" · waiting for review"),e.new_value&&(r=Hg("Note",e.new_value)))):e.activity_type==="ritual_rejected"?(o=`Sent back <b>${u(e.field_name||"a ritual")}</b>`,e.new_value&&(r=Hg("Reason",e.new_value,!0))):o=t(e),`
        <li class="timeline-event${e.activity_type==="ritual_rejected"?" sent-back":""}">
            <span class="timeline-dot" aria-hidden="true"></span>
            <div class="timeline-event-body">
                <span class="timeline-text">${o}</span>${a}
                <span class="timeline-meta">· ${u(n(e))} · ${u(Ne(e.created_at))}</span>
                ${r}
            </div>
        </li>`}function Ox(e,t){const n=new Set((e||[]).filter(s=>s.activity_type==="ritual_attested").map(s=>s.field_name));return[...t&&t.pending_rituals||[],...t&&t.completed_rituals||[]].filter(s=>s.attestation&&!n.has(s.name)).map(s=>({activity_type:"ritual_attested",field_name:s.name,new_value:s.attestation.note||null,user_name:s.attestation.attested_by_name||null,user:s.attestation.attester||null,created_at:s.attestation.attested_at}))}function Hx(e){const t=[];let n=[];const i=()=>{n.length>1?t.push(`<li class="timeline-run"><details><summary>${n.length} updates</summary><ol class="timeline timeline-run-list">${n.join("")}</ol></details></li>`):t.push(...n),n=[]};for(const s of e)s.fold?n.push(s.html):(i(),t.push(s.html));return i(),t.join("")}function Fx({comments:e=[],activities:t=[],ritualStatus:n=null,gateRitualName:i=null,activitiesTruncated:s=!1,commentsLoadFailed:o=!1,issueId:a},r){const l=new Set((n&&n.pending_rituals||[]).filter(g=>g.attestation&&!g.attestation.approved_at).map(g=>g.name)),c=[...t||[],...Ox(t,n)],d=new Map;for(const g of c){if(g.activity_type!=="ritual_attested"||!l.has(g.field_name))continue;const b=d.get(g.field_name);(!b||new Date(g.created_at)>new Date(b.created_at))&&d.set(g.field_name,g)}const p=[...(e||[]).map(g=>({at:g.created_at,html:qx(g),fold:!1})),...c.filter(g=>g.activity_type!=="commented").map(g=>{const b=d.get(g.field_name)===g;return{at:g.created_at,html:Nx(g,{...r,awaitingReview:b,gateShowsIt:b&&g.field_name===i}),fold:!b&&g.activity_type!=="ritual_rejected"}})].sort((g,b)=>new Date(g.at)-new Date(b.at)),f=(e||[]).length;return`
        <section class="issue-detail-section ticket-timeline" id="comments-section" aria-label="Comments and activity">
            <h3>Activity${f?` <span class="section-count">· ${f} ${f===1?"comment":"comments"}</span>`:""}</h3>
            ${o?`
                <div class="comments-error">
                    Comments failed to load.
                    <button type="button" class="btn btn-secondary btn-sm" data-action="retry-issue-comments" data-issue-id="${m(a)}">Retry</button>
                </div>`:""}
            ${s?'<div class="timeline-truncated">Older activity is not shown.</div>':""}
            ${p.length?`<ol class="timeline comments-list">${Hx(p)}</ol>`:o?"":'<div class="comments-empty">No comments yet</div>'}
        </section>`}async function Fg(e){try{const t=await h.getIssue(e),n=await h.getSprints(t.project_id),s=hi(t.project_id).map(a=>`
            <option value="${a.value===null?"":a.value}" ${t.estimate===a.value?"selected":""}>${u(a.label)}</option>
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
        `,G();const o=document.getElementById("edit-issue-description");if(o){const a=ui(e);let r=!1;const l=t.description||"";if(a&&a===l)fn(e,null),yd(e);else if(a){const c=Tp(e),d=document.getElementById("edit-issue-description-draft-warning");c!==null&&c===l?(o.value=a,d&&(d.textContent="Restored your unsaved description draft.",d.classList.remove("hidden"))):(r=!0,o.readOnly=!0,o.classList.add("field-locked"),d&&(o.setAttribute("aria-describedby",d.id),d.textContent="You have an unsaved description draft that was not written against the current description. Review it in the description editor on the issue page; until then the description can't be edited here. Other fields can.",d.classList.remove("hidden")))}o.addEventListener("input",()=>{if(r)return;const c=o.value;c!==(t.description||"")?fn(e,c,t.description||""):fn(e,null),yd(e)})}}catch(t){I("load issue",t)}}async function Ux(e,t){try{const n=document.getElementById("edit-issue-title"),i=document.getElementById("edit-issue-description"),s=document.getElementById("edit-issue-status"),o=document.getElementById("edit-issue-priority"),a=document.getElementById("edit-issue-type"),r=document.getElementById("edit-issue-estimate"),l=document.getElementById("edit-issue-sprint");if(!n||!s||!o||!a)throw new Error("Required form fields not found");const c={title:n.value,description:i?i.value:"",priority:o.value,issue_type:a.value,estimate:r&&r.value?parseInt(r.value):null,sprint_id:l&&l.value?l.value:null};(!s.dataset.original||s.value!==s.dataset.original)&&(c.status=s.value);const d=await h.updateIssue(t,c);ui(t)===c.description&&fn(t,null),H(),await ue(t),$("Issue updated!","success"),no(d)}catch(n){I("update issue",n)}}async function Gx(e){if(confirm("Are you sure you want to delete this issue?"))try{await h.deleteIssue(e),await Ht(),await gt(),N("issues"),$("Issue deleted!","success")}catch(t){I("delete issue",t)}}se({"update-issue":(e,t)=>{Ux(e,t.issueId)}});const zx=1,Vx={bold:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/></svg>',italic:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="19" y1="5" x2="10" y2="5"/><line x1="14" y1="19" x2="5" y2="19"/><line x1="15" y1="5" x2="9" y2="19"/></svg>',code:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',link:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',bulletList:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg>',blockquote:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="5" y1="5" x2="5" y2="19"/><line x1="10" y1="8" x2="19" y2="8"/><line x1="10" y1="12" x2="19" y2="12"/><line x1="10" y1="16" x2="16" y2="16"/></svg>'},Kx=[["bold","Bold"],["italic","Italic"],["code","Code"],["link","Link"],["bulletList","Bulleted list"],["blockquote","Quote"]],Wx="This comment uses markdown the editor would change, so it stays as markdown.";let qi=null;function Yx(){const e=document.querySelector('meta[name="chaotic-version"]'),t=e?e.getAttribute("data-editor"):"";return`/static/js/editor.bundle.js${!!t&&/^[0-9a-f]{8}$/.test(t)?`?v=${t}`:""}`}function dr(e){return e&&e.API_VERSION===zx?e:null}function Qx(){const e=dr(window.ChaoticEditor);return e?Promise.resolve(e):qi||(qi=new Promise((t,n)=>{const i=document.createElement("script");i.src=Yx(),i.async=!0,i.onload=()=>{const s=dr(window.ChaoticEditor);s?t(s):n(new Error("editor bundle is a different version"))},i.onerror=()=>{i.remove(),n(new Error("editor bundle failed to load"))},document.head.appendChild(i)}).then(t=>(qi=null,t),t=>{throw qi=null,t}),qi)}const Ni=new Map;function Zx(e,{signal:t,mentionContext:n={},placeholder:i="",restore:s=null}={}){const o=document.getElementById(e);if(!o||o.dataset.richComposer==="true")return null;o.dataset.richComposer="true";const a=o.closest("form"),r={textarea:o,form:a,editor:null,api:null,wrapper:null,toolbar:null,note:null,mode:"markdown",syncing:!1,composing:!1,pendingApi:null,destroyed:!1,mentionContext:n,placeholder:i||o.getAttribute("placeholder")||"",start:null};return Ni.set(e,r),Xx(r,t),o.addEventListener("compositionstart",()=>{r.composing=!0},{signal:t}),o.addEventListener("compositionend",()=>{if(r.composing=!1,r.pendingApi){const l=r.pendingApi;r.pendingApi=null,hd(r,l,{focus:document.activeElement===o})}},{signal:t}),r.start=({focus:l=!1,restoreTo:c=null}={})=>{if(r.editor||r.destroyed||Wy()==="markdown")return;const d=dr(window.ChaoticEditor);if(d){hd(r,d,{focus:l,restore:c});return}Qx().then(p=>{if(!(r.destroyed||r.editor||!p)){if(r.composing){r.pendingApi=p;return}hd(r,p,{focus:l||document.activeElement===o})}}).catch(()=>{})},o.addEventListener("focus",()=>r.start(),{signal:t}),bd(r,"markdown",{}),dr(window.ChaoticEditor)&&r.start({restoreTo:s}),a==null||a.addEventListener("focusin",()=>a.classList.add("composer-active"),{signal:t}),a==null||a.addEventListener("focusout",l=>{!a.contains(l.relatedTarget)&&!o.value&&a.classList.remove("composer-active")},{signal:t}),s&&(a==null||a.classList.add("composer-active")),o.addEventListener("input",()=>{var l,c;if(!(r.syncing||r.mode!=="rich"||!r.editor)){if(!r.api.roundTripsCleanly(r.editor,o.value,zs)){vd(r,{focus:!0,refused:!0});return}r.editor.commands.setContent(o.value,{contentType:"markdown",emitUpdate:!1}),r.editor.commands.focus("end"),(c=(l=r.wrapper).scrollIntoView)==null||c.call(l,{behavior:"smooth",block:"nearest"})}},{signal:t}),t==null||t.addEventListener("abort",()=>tI(e,r)),r}function Xx(e,t){const{textarea:n,form:i}=e,s=document.createElement("div");s.className="toolbar rich-composer-toolbar",s.setAttribute("role","toolbar"),s.setAttribute("aria-label","Formatting"),s.innerHTML=`${Kx.map(([r,l])=>`<button type="button" class="icon-btn" data-tool="${r}" title="${l}" aria-label="${l}" aria-pressed="false" tabindex="-1">${Vx[r]}</button>`).join("")}
        <span class="toolbar-spacer"></span>
        <button type="button" class="btn-link rich-mode-toggle" data-tool="mode" aria-pressed="false" tabindex="0">Markdown</button>`;const o=document.createElement("div");o.className="rich-composer-note",o.setAttribute("role","status"),o.hidden=!0,s.addEventListener("mousedown",r=>{r.target.closest("button")&&r.preventDefault()},{signal:t}),s.addEventListener("click",r=>{const l=r.target.closest("button[data-tool]");if(l){if(l.dataset.tool==="mode"){e.mode==="rich"?vd(e,{focus:!0,remember:!0}):Ug(e,{focus:!0});return}if(!(!e.editor||e.mode!=="rich")){if(l.dataset.tool==="link"){const c=e.editor.getAttributes("link").href||"",d=window.prompt("Link URL (leave empty to remove the link)",c);if(d===null){e.editor.commands.focus();return}e.api.COMMANDS.link(e.editor,d)||$("That link can’t be added. Use an http, https or mailto address.","error")}else e.api.COMMANDS[l.dataset.tool](e.editor);ur(e)}}},{signal:t}),s.addEventListener("keydown",r=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(r.key))return;const l=[...s.querySelectorAll("button")].filter(p=>!p.disabled&&!p.hidden),c=l.indexOf(document.activeElement);if(c<0||!l.length)return;r.preventDefault();const d=r.key==="Home"?0:r.key==="End"?l.length-1:(c+(r.key==="ArrowRight"?1:-1)+l.length)%l.length;l.forEach(p=>{p.tabIndex=-1}),l[d].tabIndex=0,l[d].focus()},{signal:t});const a=i==null?void 0:i.querySelector(".comment-box-foot");a?(a.prepend(s),i.append(o),i.classList.add("has-rich-composer")):i?(i.append(s,o),i.classList.add("has-rich-composer")):(n.insertAdjacentElement("afterend",s),s.insertAdjacentElement("afterend",o)),e.toolbar=s,e.note=o}function hd(e,t,{focus:n=!1,restore:i=null}={}){Jx(e,t)&&(Ug(e,{focus:n||!!i,remember:!1}),i&&e.mode==="rich"&&eI(e,i))}function Jx(e,t){const{textarea:n,form:i}=e,s=document.createElement("div");s.className="rich-composer",s.hidden=!0,n.insertAdjacentElement("beforebegin",s);try{e.editor=t.createEditor({element:s,markdown:"",placeholder:e.placeholder,getMentionItems:o=>Zm(o,e.mentionContext),getDocumentItems:async o=>(await Ym(o)).map(a=>({...a,href:Km(a.id)})),onUpdate:o=>{e.syncing=!0,n.value=o,n.dispatchEvent(new Event("input",{bubbles:!0})),e.syncing=!1,ur(e)},onSubmit:()=>i==null?void 0:i.requestSubmit(),onEscape:()=>e.editor.commands.blur()})}catch{return s.remove(),e.editor=null,!1}return e.wrapper=s,e.api=t,e.editor.on("selectionUpdate",()=>ur(e)),!0}function Ug(e,{focus:t=!1,remember:n=!0}={}){if(n&&Bp("rich"),!e.editor){e.start({focus:t});return}if(!e.api.roundTripsCleanly(e.editor,e.textarea.value,zs)){vd(e,{focus:t,refused:!0});return}e.editor.commands.setContent(e.textarea.value||"",{contentType:"markdown",emitUpdate:!1}),bd(e,"rich",{focus:t})}function vd(e,{focus:t=!1,remember:n=!1,refused:i=!1}={}){n&&Bp("markdown"),bd(e,"markdown",{focus:t,refused:i})}function bd(e,t,{focus:n=!1,refused:i=!1}={}){const{textarea:s,editor:o,wrapper:a,toolbar:r,note:l}=e,c=t==="rich"&&!!o;e.mode=c?"rich":"markdown",s.hidden=c,a&&(a.hidden=!c),r.classList.toggle("markdown-mode",!c);const d=r.querySelector(".rich-mode-toggle");d.setAttribute("aria-pressed",String(!c)),d.title=c?"Write raw markdown":"Back to the formatted editor",l.hidden=!i,l.textContent=i?Wx:"",n&&(c?o.commands.focus("end"):(s.focus(),s.setSelectionRange(s.value.length,s.value.length))),ur(e)}function ur(e){if(!e.toolbar)return;const t=!!e.editor&&e.mode==="rich",n=t?e.api.activeMarks(e.editor):{};e.toolbar.querySelectorAll(".icon-btn[data-tool]").forEach(o=>{const a=!!n[o.dataset.tool];o.setAttribute("aria-pressed",String(a)),o.classList.toggle("is-active",a),o.disabled=!t,o.hidden=!t});const i=[...e.toolbar.querySelectorAll("button")],s=i.filter(o=>!o.disabled&&!o.hidden);s.some(o=>o.tabIndex===0)||(i.forEach(o=>{o.tabIndex=-1}),(s[0]||i.at(-1)).tabIndex=0)}function eI(e,{from:t,to:n}){const i=e.editor.state.doc.content.size,s=o=>Math.max(1,Math.min(o,i));try{e.editor.chain().focus().setTextSelection({from:s(t),to:s(n)}).run()}catch{e.editor.commands.focus("end")}}function tI(e,t){t.destroyed=!0,t.editor&&t.editor.destroy(),t.editor=null,document.querySelectorAll(".rich-mention-suggestions").forEach(n=>n.remove()),Ni.get(e)===t&&Ni.delete(e)}function nI(e){var i,s,o;const t=Ni.get(e);if(t&&t.editor&&t.mode==="rich")return t.editor.commands.focus("end"),(s=(i=t.wrapper).scrollIntoView)==null||s.call(i,{behavior:"smooth",block:"nearest"}),!0;const n=document.getElementById(e);return n?(n.focus(),(o=n.scrollIntoView)==null||o.call(n,{behavior:"smooth",block:"nearest"}),!0):!1}function iI(e){const t=Ni.get(e);if(!t||!t.editor||t.mode!=="rich"||!t.editor.isFocused)return null;const{from:n,to:i}=t.editor.state.selection;return{from:n,to:i}}function sI(){for(const e of Ni.values())if(e.editor&&(e.editor.view.composing||e.editor.isFocused&&document.querySelector(".rich-mention-suggestions:not([hidden])")))return!0;return!1}function Gg(e){return e?'<span class="draft-indicator" title="Unsaved draft">Draft</span><span class="sr-only">: edit description (unsaved draft)</span>':'Edit<span class="sr-only"> description</span>'}function yd(e){const t=!!ui(e);document.querySelectorAll(".description-edit-btn[data-issue-id]").forEach(n=>{n.dataset.issueId===e&&n.classList.contains("has-draft")!==t&&(n.classList.toggle("has-draft",t),n.innerHTML=Gg(t))})}let wd=!1,kd=!1,pr=null,fo=null,go=null,mr=null,$d=!1,fr=null;function _d(e=null){$d=!0,e&&(fr=e)}function zg(e){return{created:"✨",updated:"✏️",status_changed:"🔄",priority_changed:"⚡",assigned:"👤",unassigned:"👤",commented:"💬",labeled:"🏷️",unlabeled:"🏷️",moved_to_sprint:"🏃",removed_from_sprint:"🏃",doc_created:"📄",doc_updated:"📝",doc_deleted:"🗑️",doc_commented:"💬",ritual_attested:"✅",ritual_rejected:"⛔",ritual_approved:"✅",intent_opened:"🚦",intent_cleared:"🔓",intent_canceled:"✖️",lease_expired:"⌛",email_delivery_failed:"⚠️",moved:"📦"}[e]||"•"}function Ed(e){return e.user_name||e.user_email||"Unknown"}const xd=e=>String(e||"").toLowerCase()==="claim"?"start":"close";function Id(e){const t={status:"status",priority:"priority",assignee_id:"assignee",sprint_id:"sprint",title:"title",description:"description",estimate:"estimate"};switch(e.activity_type){case"created":return"Created issue";case"commented":{const n=e.new_value?u(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"",i=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return n?`<a href="#comments-section" class="activity-comment-link" title="${i}" data-action="scroll-to-comments">Added a comment</a>`:"Added a comment"}case"status_changed":return`Changed status from <strong>${u(Ke(e.old_value))}</strong> to <strong>${u(Ke(e.new_value))}</strong>`;case"priority_changed":return`Changed priority from <strong>${u(qe(e.old_value))}</strong> to <strong>${u(qe(e.new_value))}</strong>`;case"assigned":return"Assigned to someone";case"unassigned":return"Removed assignee";case"moved_to_sprint":return e.sprint_name?`Moved to sprint <strong>${u(e.sprint_name)}</strong>`:"Moved to sprint";case"moved":return e.old_value?`Moved from <strong>${u(e.old_value)}</strong> to <strong>${u(e.new_value||"")}</strong>`:"Moved to another project";case"removed_from_sprint":return e.sprint_name?`Removed from sprint <strong>${u(e.sprint_name)}</strong>`:"Removed from sprint";case"doc_created":return"Created document";case"doc_updated":return"Updated document";case"doc_deleted":return"Deleted document";case"doc_commented":return"Commented on document";case"ritual_attested":{const n=u(e.field_name||"ritual"),i=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return i?`<span class="activity-attestation-link" title="${i}">Attested to <strong>${n}</strong></span>`:`Attested to <strong>${n}</strong>`}case"ritual_rejected":{const n=u(e.field_name||"ritual"),i=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return i?`<span class="activity-attestation-link" title="${i}">Rejected <strong>${n}</strong></span>`:`Rejected <strong>${n}</strong>`}case"ritual_approved":return`Approved <strong>${u(e.new_value||"a ritual")}</strong>`;case"intent_opened":return`Tried to ${xd(e.new_value)} it; waiting on rituals`;case"intent_cleared":return`No longer waiting on rituals to ${xd(e.new_value)}`;case"intent_canceled":return`Canceled the pending ${xd(e.new_value)}`;case"lease_expired":return"Claim expired; moved back to <strong>Todo</strong>";case"email_delivery_failed":return u(e.new_value||"An email could not be delivered");case"updated":return e.field_name==="issue_type"&&e.new_value?e.old_value?`Changed type from <strong>${u(nt(e.old_value))}</strong> to <strong>${u(nt(e.new_value))}</strong>`:`Changed type to <strong>${u(nt(e.new_value))}</strong>`:e.field_name?`Updated ${t[e.field_name]||u(e.field_name)}`:"Updated issue";default:{const n=String(e.activity_type||"").replace(/_/g," ").trim().toLowerCase();return n?u(n.charAt(0).toUpperCase()+n.slice(1)):"Activity"}}}async function ho(e){const t=()=>{var i;const n=(i=xe())==null?void 0:i.id;return!n||n===e};try{const n=await h.getTicketRitualsStatus(e);if(!t())return;pr=n,Ad(e)}catch(n){if(console.error("Failed to load ticket rituals:",n),!t())return;pr=null,Ad(e)}}function Vg(){const e=le();if(!e||e.is_agent)return!1;const t=It();if(!t||t.length===0)return!0;const n=t.find(i=>i.user_id===e.id);return!!n&&(n.role==="admin"||n.role==="owner")}function oI(e){const t=le(),n=oe().find(a=>a.id===(e==null?void 0:e.project_id)),i=A(),s=It()||[];if(!n||!i||n.team_id!==i.id||s.length===0)return{userId:(t==null?void 0:t.id)||null,isAdmin:null};const o=s.find(a=>a.user_id===(t==null?void 0:t.id));return{userId:(t==null?void 0:t.id)||null,isAdmin:!!o&&(o.role==="admin"||o.role==="owner")}}let vo=null,Sd=!0;function Td(){var o;const e=document.getElementById("ticket-gate-sticky");if(!e)return;const n=e.innerHTML.trim()!==""&&!Sd;e.classList.toggle("hidden",!n);const i=document.getElementById("issue-detail-view"),s=n&&((o=e.firstElementChild)==null?void 0:o.offsetHeight)||0;i&&i.style.setProperty("--gate-bar-h",`${s}px`)}function Kg(){vo&&(vo.disconnect(),vo=null),Sd=!0,Td()}const aI=()=>typeof CSS>"u"||typeof CSS.supports!="function"||CSS.supports("selector(:has(*))");function rI(){Kg();const e=document.getElementById("ticket-gate");!e||typeof IntersectionObserver>"u"||!aI()||(vo=new IntersectionObserver(t=>{Sd=t[t.length-1].isIntersecting,Td()}),vo.observe(e))}function lI(){var n,i;const e=document.getElementById("ticket-gate");if(!e||e.classList.contains("hidden"))return;(n=e.scrollIntoView)==null||n.call(e,{behavior:"smooth",block:"start"});const t=e.querySelector(".ticket-gate-actions .btn-primary");(i=t==null?void 0:t.focus)==null||i.call(t,{preventScroll:!0})}let Ld=null;function Ad(e){var g;const t=document.getElementById("ticket-gate"),n=document.getElementById("ticket-gate-sticky"),i=!!t&&t.dataset.issueId===e&&Ld===e,s=document.activeElement,o=!!t&&!!s&&(t.contains(s)||s===document.body),a=pr,r=Vg(),l=xe(),c=l&&l.id===e?l:null,d=c!=null&&c.assignee_id?Pt(c.assignee_id):null,p=d?_t(d):(c==null?void 0:c.assignee_name)||null;if(((b,w)=>{b&&(b.innerHTML=w,b.classList.toggle("hidden",w.trim()===""))})(t,a?Bx(a,e,{canAct:r,assigneeName:p}):""),t&&(t.dataset.issueId=e),Ld=e,n){const b=a?Dx(a,{canAct:r}):"";n.innerHTML=b?`<div class="ticket-gate-sticky-bar">${b}</div>`:"",Td()}if(i){const b=document.getElementById("ticket-gate-live");if(b&&(b.textContent=a?Cx(a,{canAct:r,assigneeName:p}):""),o&&t&&!t.classList.contains("hidden")){const w=t.querySelector(".ticket-gate-actions .btn-primary")||t.querySelector(".ticket-gate");(g=w==null?void 0:w.focus)==null||g.call(w,{preventScroll:!0})}}}function gr({focus:e=!1}={}){var n;const t=document.querySelector("#issue-detail-view details.related-add[open]");return t?(t.open=!1,e&&((n=t.querySelector("summary"))==null||n.focus()),!0):!1}function cI(e){document.addEventListener("keydown",t=>{t.key==="Escape"&&gr({focus:!0})&&(t.stopPropagation(),t.preventDefault())},{capture:!0,signal:e}),document.addEventListener("click",t=>{var n,i;(i=(n=t.target).closest)!=null&&i.call(n,"details.related-add")||gr()},{signal:e})}async function hr(e){try{let t;return e.includes("-")?t=await h.getIssueByIdentifier(e):t=await h.getIssue(e),t?(await ue(t.id,!1),!0):(N("my-issues",!1),!1)}catch{return N("my-issues",!1),!1}}function Cd(e){const t=As(),n=t.findIndex(i=>i.id===e);return{issueList:t,currentIndex:n,prevIssue:n>0?t[n-1]:null,nextIssue:n>=0&&n<t.length-1?t[n+1]:null,inList:n>=0}}function Bd({issueList:e,currentIndex:t,prevIssue:n,nextIssue:i,inList:s}){return s?`
                        <div class="issue-nav-arrows">
                            <button class="issue-nav-btn" ${n?`data-action="navigate-issue" data-issue-id="${m(n.id)}" data-identifier="${m(n.identifier)}"`:"disabled"} title="Previous issue">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg>
                            </button>
                            <span class="issue-nav-counter">${t+1} / ${e.length}</span>
                            <button class="issue-nav-btn" ${i?`data-action="navigate-issue" data-issue-id="${m(i.id)}" data-identifier="${m(i.identifier)}"`:"disabled"} title="Next issue">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                            </button>
                        </div>`:""}function dI(){var a;const e=document.getElementById("issue-detail-view");if(!e||e.classList.contains("hidden"))return;const t=xe();if(!t)return;const n=Cd(t.id);fo=n.prevIssue?n.prevIssue.id:null,go=n.nextIssue?n.nextIssue.id:null;const i=e.querySelector(".issue-detail-nav");if(!i)return;const s=i.querySelector(".issue-nav-arrows"),o=Bd(n);s?o?s.outerHTML=o:s.remove():o&&((a=i.querySelector(".back-link"))==null||a.insertAdjacentHTML("afterend",o))}mt(e=>{e==="detailNavContext"&&dI()});let bo=0;const Wg=500;function uI(){bo++}let Yg=0,vr=!1;function Qg(){if(document.querySelector(".description-inline-editor"))return"editor";if(Jn())return"transient";const e=document.getElementById("issue-detail-view");if(e!=null&&e.querySelector("details.related-add[open]")||e!=null&&e.querySelector(".timeline-run details[open]"))return"transient";const t=document.getElementById("mention-suggestions");return t&&!t.classList.contains("hidden")||vr||sI()?"transient":null}function Zg(e){return _d(),e==="editor"?"deferred":"retry"}function pI(e){var n;const t=document.getElementById("issue-detail-view");return!!t&&!t.classList.contains("hidden")&&((n=xe())==null?void 0:n.id)===e}function mI(e){return ne().find(t=>t.id===e)||rc(e)||As().find(t=>t.id===e)||null}function fI(e){const t=document.getElementById("issue-detail-view"),n=t==null?void 0:t.querySelector("#issue-detail-content");if(!n)return;Kg(),Ld=null,gi(e);const i=Cd(e.id);fo=i.prevIssue?i.prevIssue.id:null,go=i.nextIssue?i.nextIssue.id:null;const s=oe().find(r=>r.id===e.project_id),o=e.assignee_id?Pt(e.assignee_id):null,a=C()||"my-issues";document.querySelectorAll(".view").forEach(r=>r.classList.add("hidden")),t.classList.remove("hidden"),n.innerHTML=`
            <div class="detail-layout detail-from-row" aria-busy="true">
                <div class="detail-main">
                    <div class="issue-detail-nav">
                        <button class="back-link" data-action="navigate-to" data-view="${m(a)}" title="Back" aria-label="Back">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        </button>
                        ${Bd(i)}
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
                        <div class="property-row"><span class="property-label">Status</span><span class="property-value">${dt(e.status)}<span>${Ke(e.status)}</span></span></div>
                        <div class="property-row"><span class="property-label">Priority</span><span class="property-value">${bt(e.priority)}<span>${qe(e.priority)}</span></span></div>
                        <div class="property-row"><span class="property-label">Assignee</span><span class="property-value">${o?u(_t(o)):"Unassigned"}</span></div>
                    </div>
                </aside>
            </div>`}async function ue(e,t=!0,{refresh:n=!1}={}){var o;const i=n?bo:++bo,s=++Yg;if(n){const a=Qg();if(a)return Zg(a)}try{t&&Xt();let a=!1;if(!n){const B=mI(e);B&&(fI(B),t&&(history.pushState({issueId:e,view:C()},"",`/issue/${B.identifier}`),a=!0))}let r=!1;const[l,c,d,p,f,g,b,w]=await Promise.all([h.getIssue(e),h.getComments(e).catch(B=>(console.error("Failed to load comments:",B),r=!0,[])),h.getActivities(e,0,Wg),h.getSubIssues(e),h.getRelations(e),h.getTicketRitualsStatus(e).catch(()=>({pending_rituals:[],completed_rituals:[]})),h.getAttachments(e).catch(B=>(console.error("Failed to load attachments:",B),null)),h.getIssueDocuments(e).catch(B=>(console.error("Failed to load linked documents:",B),null))]),E=[...c].sort((B,he)=>new Date(B.created_at)-new Date(he.created_at)),k=[l.parent_id?h.getIssue(l.parent_id):Promise.resolve(null),h.getSprints(l.project_id).catch(B=>(console.error("Failed to load sprints:",B),[]))],[y,_]=await Promise.all(k);if(i!==bo)return"dropped";let L=null,O=null,F=null;if(n){if(s!==Yg||!pI(e))return"dropped";const B=Qg();if(B)return Zg(B);F=window.scrollY;const he=document.activeElement;O=iI("new-comment"),he!=null&&he.id&&document.getElementById("issue-detail-view").contains(he)&&(L={id:he.id,start:he.selectionStart,end:he.selectionEnd})}pr=g,t&&!a&&history.pushState({issueId:e,view:C()},"",`/issue/${l.identifier}`),gi(l),Zp(_),$d=!1,fr=null,document.querySelectorAll(".view").forEach(B=>B.classList.add("hidden"));const R=document.getElementById("issue-detail-view");R.classList.remove("hidden");const ee=C()||"my-issues",W=oe().find(B=>B.id===l.project_id),S=l.assignee_id?Pt(l.assignee_id):null,U=S?_t(S):null,x=l.sprint_id?_.find(B=>B.id===l.sprint_id):null,D=Cd(l.id),{prevIssue:j,nextIssue:me}=D;R.querySelector("#issue-detail-content").innerHTML=`
            <div class="detail-layout">
                <div class="detail-main">
                    <div id="ticket-gate-sticky" class="ticket-gate-sticky hidden" role="region" aria-label="Rituals waiting on you"></div>
                    <div class="issue-detail-nav">
                        <button class="back-link" data-action="navigate-to" data-view="${m(ee)}" title="Back" aria-label="Back">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        </button>
                        ${Bd(D)}
                        <span class="issue-detail-breadcrumb">${W?u(W.name):"Project"} › ${u(l.identifier)}</span>
                    </div>

                    <h1 class="issue-detail-title">${u(l.title)}</h1>
                    <div class="issue-state" role="group" aria-label="Status, assignee and priority">
                    <div class="property-row" data-field="status" data-action="show-detail-dropdown" data-dropdown-type="status" data-issue-id="${m(l.id)}">
                        <span class="property-label sr-only" id="issue-state-status-label">Status</span>
                        <button class="property-value" id="issue-state-status" aria-labelledby="issue-state-status-label issue-state-status">
                            ${dt(l.status)}
                            <span>${Ke(l.status)}</span>
                        </button>
                    </div>
                    <div class="property-row" data-field="assignee" data-action="show-detail-dropdown" data-dropdown-type="assignee" data-issue-id="${m(l.id)}">
                        <span class="property-label sr-only" id="issue-state-assignee-label">Assignee</span>
                        <button class="property-value" id="issue-state-assignee" aria-labelledby="issue-state-assignee-label issue-state-assignee">
                            ${U?`${kt(S,"avatar-small")}<span>${u(U)}</span>`:'<span class="text-muted">Unassigned</span>'}
                        </button>
                    </div>
                    <div class="property-row" data-field="priority" data-action="show-detail-dropdown" data-dropdown-type="priority" data-issue-id="${m(l.id)}">
                        <span class="property-label sr-only" id="issue-state-priority-label">Priority</span>
                        <button class="property-value" id="issue-state-priority" aria-labelledby="issue-state-priority-label issue-state-priority">
                            ${bt(l.priority)}
                            <span>${qe(l.priority)}</span>
                        </button>
                    </div>
                    </div>

                    ${y?`
                    <div class="parent-issue-link">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                        Sub-issue of <a href="/issue/${encodeURIComponent(y.identifier)}" data-action="navigate-issue" data-issue-id="${m(y.id)}" data-identifier="${m(y.identifier)}">${y.identifier}: ${u(y.title)}</a>
                    </div>
                    `:""}

                    <div id="ticket-gate" class="ticket-gate-slot hidden"></div>
                    <div id="ticket-gate-live" class="sr-only" role="status" aria-live="polite"></div>

                    <div class="issue-detail-description">
                        <div class="section-header description-edit-row">
                            <button type="button" class="description-edit-btn${ui(l.id)?" has-draft":""}" data-action="edit-description" data-issue-id="${m(l.id)}">
                                ${Gg(!!ui(l.id))}
                            </button>
                        </div>
                        <div class="description-content markdown-body ${l.description?"":"empty"}" data-action="edit-description" data-issue-id="${m(l.id)}">
                            ${l.description?Gn(l.description):'<span class="add-description-link">Add description...</span>'}
                        </div>
                    </div>

                    ${bx(l.id,b,oI(l))}

                    ${jx(l,p,f,{formatEstimate:vi,documents:w})}

                    ${Fx({comments:E,activities:d,ritualStatus:g,commentsLoadFailed:r,issueId:l.id,gateRitualName:((o=Ax(g,{canAct:Vg()}))==null?void 0:o.name)||null,activitiesTruncated:d.length>=Wg},{formatText:Id,formatActor:Ed})}

                    <form class="comment-form comment-form-sticky" data-action="save-comment" data-issue-id="${m(l.id)}">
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

                        <div class="property-row" data-field="type" data-action="show-detail-dropdown" data-dropdown-type="type" data-issue-id="${m(l.id)}">
                            <span class="property-label">Type</span>
                            <button class="property-value">
                                <span class="issue-type-badge type-${l.issue_type||"task"}">${nt(l.issue_type)}</span>
                            </button>
                        </div>

                        <div class="property-row" data-field="sprint" data-action="show-detail-dropdown" data-dropdown-type="sprint" data-issue-id="${m(l.id)}">
                            <span class="property-label">Sprint</span>
                            <button class="property-value">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                                <span>${x?u(x.name):'<span class="text-muted">No Sprint</span>'}</span>
                            </button>
                        </div>

                        <div class="property-row" data-field="labels" data-action="show-detail-dropdown" data-dropdown-type="labels" data-issue-id="${m(l.id)}">
                            <span class="property-label">Labels</span>
                            <button class="property-value property-labels-btn">
                                ${l.labels&&l.labels.length>0?l.labels.map(B=>`
                                        <span class="issue-label" style="background: ${re(B.color)}20; color: ${re(B.color)}">${u(B.name)}</span>
                                    `).join(""):'<span class="text-muted">No Labels</span>'}
                            </button>
                        </div>

                        ${W?`
                        <div class="property-row">
                            <span class="property-label">Project</span>
                            <span class="property-value-static">${u(W.name)}</span>
                        </div>
                        `:""}

                        <div class="property-row" data-field="estimate" data-action="show-detail-dropdown" data-dropdown-type="estimate" data-issue-id="${m(l.id)}">
                            <span class="property-label">Estimate</span>
                            <button class="property-value${ya(l.estimate,l.project_id)?" out-of-scale":""}" ${ya(l.estimate,l.project_id)?'title="Estimate outside current scale"':""}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                                <span>${vi(l.estimate,l.project_id)}</span>
                            </button>
                        </div>

                        ${l.due_date?`
                        <div class="property-row">
                            <span class="property-label">Due date</span>
                            <span class="property-value-static">${new Date(l.due_date).toLocaleDateString()}</span>
                        </div>
                        `:""}

                        <div class="property-row">
                            <span class="property-label">Created by</span>
                            <span class="property-value-static">${l.creator?kt(l.creator,"avatar-small"):""}<span>${u(l.creator_name||"Unknown")}</span> ${ca(l.creator)}</span>
                        </div>

                        <div class="property-row">
                            <span class="property-label">Created</span>
                            <span class="property-value-static">${new Date(l.created_at).toLocaleDateString()}</span>
                        </div>
                    </div>

                    <div class="sidebar-section sidebar-actions toolbar" aria-label="Issue actions">
                        <button class="icon-btn" data-action="edit" data-issue-id="${m(l.id)}" title="Edit all fields" aria-label="Edit all fields">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                        <label class="icon-btn" title="Attach files">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
                            <input type="file" multiple class="sr-only" data-action="pick-attachments" data-issue-id="${m(l.id)}" aria-label="Attach files">
                        </label>
                        <button class="icon-btn" data-action="show-issue-description-revisions" data-issue-id="${m(l.id)}" title="Description history" aria-label="Description history">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                        </button>
                        <button class="icon-btn icon-btn-danger" data-action="delete" data-issue-id="${m(l.id)}" title="Delete issue" aria-label="Delete issue">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                        </button>
                    </div>
                    </div>
                </aside>
            </div>
        `,mr&&mr.abort(),mr=new AbortController;const{signal:ve}=mr;rI(),Ad(l.id),vc("new-comment","mention-suggestions",{projectId:l.project_id}),nf({signal:ve}),cI(ve),xx(R.querySelector(".detail-main"),l.id,ve),rr(R);const Se=document.getElementById("new-comment");if(vr=!1,Se){Se.addEventListener("compositionstart",()=>{vr=!0},{signal:ve}),Se.addEventListener("compositionend",()=>{vr=!1},{signal:ve});const B=Ip(l.id);B&&(Se.value=B),Se.addEventListener("input",()=>{ra(l.id,Se.value)}),Se.addEventListener("keydown",he=>{var te;he.key==="Enter"&&(he.metaKey||he.ctrlKey)&&(he.preventDefault(),(te=Se.closest("form"))==null||te.requestSubmit())}),Zx("new-comment",{signal:ve,mentionContext:{projectId:l.project_id},placeholder:"Add a comment…",restore:O})}fo=j?j.id:null,go=me?me.id:null;const zt=B=>{var ae;if((B.metaKey||B.ctrlKey)&&B.shiftKey&&(B.key===">"||B.key==="."||B.code==="Period")&&Da()){B.preventDefault();return}if(B.metaKey||B.ctrlKey||B.altKey||document.getElementById("issue-detail-view").classList.contains("hidden")||B.target.tagName==="INPUT"||B.target.tagName==="TEXTAREA"||B.target.tagName==="SELECT"||B.target.isContentEditable||document.querySelector(".modal-overlay:not(.hidden)")||document.querySelector(".description-inline-editor")||Jn())return;B.key==="ArrowLeft"&&fo?(B.preventDefault(),ue(fo)):B.key==="ArrowRight"&&go?(B.preventDefault(),ue(go)):B.key==="c"?(B.preventDefault(),B.stopImmediatePropagation(),nI("new-comment")):B.key==="j"?(B.preventDefault(),B.stopImmediatePropagation(),br(1)):B.key==="k"?(B.preventDefault(),B.stopImmediatePropagation(),br(-1)):B.key==="d"&&(B.preventDefault(),(ae=document.querySelector('[data-action="edit-description"]'))==null||ae.click());const te={s:"status",p:"priority",a:"assignee",l:"labels",e:"estimate",t:"type"}[B.key];if(te){const _e=document.querySelector(`.property-row[data-field="${te}"]`);_e&&(B.preventDefault(),_e.click())}};if(document.addEventListener("keydown",zt,{signal:ve}),L){const B=document.getElementById(L.id);if(B&&(B.focus({preventScroll:!0}),typeof L.start=="number"&&typeof B.setSelectionRange=="function"))try{B.setSelectionRange(L.start,L.end)}catch{}}return F!==null&&window.scrollTo(0,F),"rendered"}catch(a){if(n)console.error("Failed to refresh issue detail:",a);else{if(i!==bo)return"dropped";I("load issue",a);const r=document.querySelector("#issue-detail-content .detail-from-row .issue-detail-description");if(r){const l=(a==null?void 0:a.status)===403||(a==null?void 0:a.status)===404;r.innerHTML=Y(l?{icon:K.issues,heading:"Issue not found",description:"It may have been deleted, or you no longer have access to it",variant:"error"}:{icon:K.issues,heading:"Failed to load issue",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-issue-comments",data:{"issue-id":e}},variant:"error"})}}return"failed"}}async function gI(e,t){if(e.preventDefault(),wd)return!1;const n=document.getElementById("new-comment").value;ra(t,null),wd=!0;try{const i=await h.createComment(t,n);$("Comment added!","success"),Ss(i),await ue(t)}catch(i){ra(t,n),I("add comment",i)}finally{wd=!1}return!1}async function hI(e){const t=xe()||await h.getIssue(e),n=document.querySelector(".issue-detail-description");if(!n||n.querySelector(".description-inline-editor"))return;const i=n.querySelector(".section-header");i&&(i.style.display="none");const s=n.querySelector(".description-content");if(!s)return;s.innerHTML=`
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
    `,s.classList.remove("empty");const o=document.getElementById("edit-description"),a=ui(e),r=document.getElementById("description-draft-warning");if(a){o.value=a;const c=Tp(e);r&&(c===null||c!==(t.description||""))&&(r.textContent="This description has changed since your draft — review before saving. If you overwrite it, the current version stays recoverable via Description history.",r.classList.remove("hidden"))}vc("edit-description","edit-description-mention-suggestions",{projectId:t.project_id}),o.addEventListener("input",()=>{const c=o.value;c!==(t.description||"")?fn(e,c,t.description||""):fn(e,null);const d=document.getElementById("edit-description-preview");d&&d.style.display!=="none"&&Xg()}),o.addEventListener("keydown",c=>{var d,p;c.key==="Enter"&&(c.metaKey||c.ctrlKey)&&(c.preventDefault(),(d=document.getElementById("save-description-edit"))==null||d.click()),c.key==="Escape"&&(c.preventDefault(),c.stopPropagation(),(p=document.getElementById("cancel-description-edit"))==null||p.click())}),o.focus(),document.getElementById("cancel-description-edit").addEventListener("click",()=>{var p,f;if(!((((p=document.getElementById("edit-description"))==null?void 0:p.value)??"")!==(t.description||"")&&!confirm("Discard your unsaved description changes?"))){if(fn(e,null),$d){ue(e,!1);return}i&&(i.style.display=""),yd(e),s.className=`description-content markdown-body ${t.description?"":"empty"}`,s.setAttribute("data-action","edit-description"),s.setAttribute("data-issue-id",t.id),s.innerHTML=t.description?Gn(t.description):'<span class="add-description-link">Add description...</span>',(f=n.querySelector('[data-action="edit-description"]'))==null||f.focus()}});let l=null;document.getElementById("save-description-edit").addEventListener("click",async()=>{var g,b,w;if(kd)return;const c=(g=document.getElementById("edit-description"))==null?void 0:g.value;if(c===void 0)return;const d=fr?fr.description||"":null;if(d!==null&&d!==(t.description||"")&&d!==c&&d!==l){const E=l!==null;l=d;const k=document.getElementById("description-draft-warning");k&&(k.textContent=E?"This description was changed AGAIN by someone else since the last warning, so nothing was saved. Review your text, then Save again to overwrite their newer version. It will stay recoverable via Description history.":"This description was changed by someone else while you were editing, so nothing was saved. Review your text, then Save again to overwrite their version. It will stay recoverable via Description history.",(b=k.scrollIntoView)==null||b.call(k,{block:"nearest"}),k.classList.remove("hidden"));return}const p=document.getElementById("save-description-edit");kd=!0,p&&(p.disabled=!0);const f=window.scrollY;try{await h.updateIssue(e,{description:c}),fn(e,null),$("Description updated","success"),await ue(e,!1),window.scrollTo(0,f),(w=document.querySelector('.issue-detail-description [data-action="edit-description"]'))==null||w.focus()}catch(E){I("update description",E)}finally{kd=!1,p&&(p.disabled=!1)}})}function Xg(){const e=document.getElementById("edit-description"),t=document.getElementById("edit-description-preview");if(!e||!t)return;const n=e.value.trim();t.innerHTML=n?Gn(n):'<span class="text-muted">Nothing to preview.</span>'}function vI(e){const t=document.getElementById("edit-description-tab-write"),n=document.getElementById("edit-description-tab-preview"),i=document.getElementById("edit-description"),s=document.getElementById("edit-description-preview");if(!t||!n||!i||!s)return;const o=e==="preview";t.classList.toggle("active",!o),n.classList.toggle("active",o),i.style.display=o?"none":"block",s.style.display=o?"block":"none",o?Xg():i.focus()}function bI(e){document.getElementById("modal-title").textContent="Add Relation",document.getElementById("modal-content").innerHTML=`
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
    `,G(),document.getElementById("relation-issue-search").focus()}async function yI(e,t){var i;const n=document.getElementById("relation-search-results");if(!e||e.length<2){n.innerHTML='<p class="empty-state-small">Enter a search term to find issues</p>';return}try{const s=(i=A())==null?void 0:i.id,a=(await h.searchIssues(s,e)).filter(r=>r.id!==t);if(a.length===0){n.innerHTML='<p class="empty-state-small">No issues found</p>';return}n.innerHTML=a.map(r=>`
            <div class="link-result-item" data-action="select-issue-for-relation" data-issue-id="${m(r.id)}" data-identifier="${m(r.identifier)}" data-title="${m(r.title)}">
                <span class="link-result-id">${u(r.identifier)}</span>
                <span class="link-result-title">${u(r.title)}</span>
            </div>
        `).join("")}catch{n.innerHTML='<p class="empty-state-small error">Error searching issues</p>'}}function wI(e,t,n){document.getElementById("selected-related-issue-id").value=e,document.getElementById("selected-issue-info").textContent=`${t}: ${n}`,document.getElementById("selected-issue-display").style.display="flex",document.getElementById("relation-search-results").style.display="none",document.getElementById("relation-issue-search").value=t,document.getElementById("add-relation-btn").disabled=!1}function kI(){document.getElementById("selected-related-issue-id").value="",document.getElementById("selected-issue-display").style.display="none",document.getElementById("relation-search-results").style.display="block",document.getElementById("relation-issue-search").value="",document.getElementById("add-relation-btn").disabled=!0,document.getElementById("relation-issue-search").focus()}async function $I(e,t){e.preventDefault();const n=document.getElementById("relation-type").value,i=document.getElementById("selected-related-issue-id").value;if(!i)return $("Please select an issue","error"),!1;try{n==="blocked_by"?await h.createRelation(i,t,"blocks"):await h.createRelation(t,i,n),H(),$("Relation added","success"),ue(t)}catch(s){I("add relation",s)}return!1}async function _I(e,t){try{await h.deleteRelation(e,t),$("Relation removed","success"),ue(e)}catch(n){I("remove relation",n)}}function br(e){const t=xe();if(!t)return;const n=As();if(!n||n.length===0)return;const i=n.findIndex(o=>o.id===t.id);if(i===-1)return;const s=i+e;s<0||s>=n.length||ue(n[s].id)}function Jg(e,t){e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button===1||(e.preventDefault(),Ie(t))}se({"retry-issue-comments":(e,t)=>{ue(t.issueId,!1)},"show-detail-dropdown":(e,t,n)=>{z_(e,t.dropdownType,t.issueId,n)},"edit-description":(e,t)=>{if(e.target.closest("a"))return;const n=window.getSelection();n&&!n.isCollapsed&&n.toString().trim()||hI(t.issueId)},"open-gate-document":(e,t)=>Jg(e,t.documentId),"open-linked-document":(e,t)=>Jg(e,t.documentId),"scroll-to-ticket-gate":()=>{lI()},"save-comment":(e,t)=>{gI(e,t.issueId)},"show-add-relation-modal":(e,t)=>{gr(),bI(t.issueId)},"remove-relation":(e,t)=>{_I(t.issueId,t.relationId)},"show-create-sub-issue-modal":(e,t)=>{gr(),Df(t.issueId,t.projectId)},"handle-add-relation":(e,t)=>{$I(e,t.issueId)},"search-issues-to-relate":(e,t,n)=>{yI(n.value,t.issueId)},"select-issue-for-relation":(e,t)=>{wI(t.issueId,t.identifier,t.title)},"clear-selected-relation":()=>{kI()},"set-description-editor-mode":(e,t)=>{vI(t.mode)},"scroll-to-comments":e=>{var t;e.preventDefault(),(t=document.getElementById("comments-section"))==null||t.scrollIntoView({behavior:"smooth"})},"navigate-prev-issue":()=>br(-1),"navigate-next-issue":()=>br(1),edit:(e,t)=>Fg(t.issueId),delete:(e,t)=>Gx(t.issueId)});function EI(e){return e==="gate"?"Sign off":"Approve"}function xI(e){return Object.entries(e||{}).filter(([,t])=>t!=null).map(([t,n])=>`data-${t.replace(/[A-Z]/g,i=>`-${i.toLowerCase()}`)}="${m(String(n))}"`).join(" ")}function eh(e,{approveAction:t,sendBackAction:n=null,data:i={},busy:s=!1,size:o="",sendBackClass:a="ticket-gate-text-btn"}={}){const r=xI(i),l=s?' aria-disabled="true" aria-busy="true"':"",d=[`<button type="button" class="${o==="sm"?"btn btn-primary btn-sm":"btn btn-primary"}" data-action="${m(t)}" ${r}${l}>${EI(e)}</button>`];return n&&d.push(`<button type="button" class="${m(a)}" data-action="${m(n)}" ${r}${l}>Send back…</button>`),d}const II={gate_pending:"Gate pending",mention:"Mention",assignment:"Assignment",review_requested:"Review requested",agent_status:"Agent",gate_rejected:"Rejected",push_device_added:"New device",children_closed:"Nothing left open",sprint_ritual:"Sprint"};let Oi=0,Ft=!1,$e=null,In=null;const Hi=new Set,yo=new Map,th=new Set(["review_requested","gate_pending","sprint_ritual"]),Dd={all:null,approvals:["review_requested","gate_pending","sprint_ritual"],mentions:["mention"],assigned:["assignment"]};let at="all";const xt=new Map,on=new Set,Fi=new Map,yr=new Set,Ut=new Map,yt=new Map;function nh(e){Ut.get(e)===null&&Ut.set(e,Oi)}function Md(e){const t=yt.get(e);t&&t.confirmedAfter===null&&(t.confirmedAfter=Oi)}const wr="inbox-list";let Me={id:wr};function SI(e,t,{empty:n="",reload:i=null}={}){Me={id:e,empty:n,reload:i},$e=null,Rt(ih(t||[])),Vi()}function ih(e){return e.filter(t=>!Ut.has(t.id)).map(t=>{const n=yt.get(t.id);return n&&!t.read_at?{...t,read_at:n.readAt}:t}).filter(t=>!(Ft&&yt.has(t.id)&&t.id!==$e))}function TI(e){for(const[t,n]of Ut)n!==null&&e>n&&Ut.delete(t);for(const[t,n]of yt)n.confirmedAfter!==null&&e>n.confirmedAfter&&yt.delete(t)}function LI(e,t){t!=null&&t.id&&(e==="archived"?(Ut.has(t.id)||Ut.set(t.id,null),nh(t.id)):e==="read"&&Md(t.id))}async function Ui(){const e=A();if(e){try{const t=await h.getInboxUnreadCount(e.id);Ds(t.unread_count||0)}catch(t){console.error("Failed to refresh inbox unread count:",t)}Gi()}}function Gi(){const e=document.getElementById("inbox-unread-badge");if(!e)return;const t=pa();e.textContent=t>99?"99+":String(t),e.classList.toggle("hidden",t===0);const n=document.getElementById("inbox-header-count");n&&(n.textContent=t>0&&at==="all"?`${t} unread`:"")}async function zi({focusFirst:e=!1,background:t=!1}={}){var o;const n=A();if(!n)return;if(Me.id!==wr){const a=document.getElementById(Me.id);if(a&&!a.closest(".view.hidden")&&C()!=="inbox"){t&&((o=Me.reload)==null||o.call(Me));return}Me={id:wr}}const i=document.getElementById("inbox-list");if(!i)return;const s=++Oi;t||(In={focusFirst:e||!!(In!=null&&In.focusFirst)},$e=null,AI(i));try{const a=await h.getInbox(n.id,{unread:Ft,kinds:Dd[at],limit:100,includeArchived:at==="approvals"});if(s!==Oi)return;const r=new Set(Ut.keys());TI(s);const l=ph(ih(a||[])),c=In;In=null,c?(Rt(l),Vi(),c.focusFirst&&!We()&&DI()):CI(l,r)}catch(a){if(s!==Oi)return;In?(In=null,i.innerHTML=Y({icon:K.inbox,heading:"Failed to load inbox",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-inbox"},variant:"error"}),I("load inbox",a)):console.error("Failed to refresh inbox:",a)}Ui()}function AI(e){e.innerHTML=Array(3).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge" style="width: 100px"></div>
                </div>
            </div>
        </div>
    `).join("")}function kr(e){return e&&[...document.querySelectorAll(`#${Me.id} .inbox-row`)].find(t=>t.dataset.entryId===e)||null}function sh(e){return(e==null?void 0:e.querySelector(".inbox-row-toggle"))||e||null}function oh(){var n,i;const e=document.activeElement,t=(n=e==null?void 0:e.closest)==null?void 0:n.call(e,`#${Me.id} .inbox-row`);return t?{entryId:t.dataset.entryId,inPanel:!!e.closest(".inbox-row-expanded-panel"),action:((i=e.dataset)==null?void 0:i.action)||null}:null}function ah(e,t){if(!e)return;const n=kr(e.entryId);let i=null;n&&e.action&&(i=[...n.querySelectorAll(`[data-action="${e.action}"]`)].find(s=>!!s.closest(".inbox-row-expanded-panel")===e.inPanel)||null),i||(i=sh(n||t)),i==null||i.focus({preventScroll:!0})}function CI(e,t){const n=document.getElementById(Me.id);if(!n)return;const i=ie(),s=[...n.querySelectorAll(".inbox-row")],o=n.querySelector(".inbox-row.keyboard-selected"),a=(o==null?void 0:o.dataset.entryId)||null,r=o?s.indexOf(o):-1,l=oh(),c=window.scrollY,d=n.scrollTop;let p=e,f=null;if($e&&!e.some(w=>w.id===$e)){const w=i.find(E=>E.id===$e);if(w&&Ft&&!t.has($e)){p=[...e];const E=p.findIndex(k=>k.created_at<w.created_at);p.splice(E===-1?p.length:E,0,w),p=ph(p),th.has(w.kind)&&(f=w)}else $e=null}Rt(p),Vi(),f&&$r(f);let g=-1;a&&(g=p.findIndex(w=>w.id===a),g===-1&&p.length&&(g=Math.min(r,p.length-1))),g>=0?wo(g,{focus:!1}):ua(-1);const b=g>=0?n.querySelectorAll(".inbox-row")[g]:null;ah(l,b),n.scrollTop!==d&&(n.scrollTop=d),window.scrollY!==c&&window.scrollTo(0,c)}function BI(e,t){if(!(t!=null&&t.id))return!1;const n=ie().find(i=>i.id===t.id);return e==="read"?!n||!!n.read_at:e==="archived"?!n:!1}function Sn(e){const t=ie();for(const n of new Set(e)){const i=kr(n),s=t.find(l=>l.id===n);if(!i||!s)continue;const o=i.contains(document.activeElement)?oh():null,a=document.createElement("template");a.innerHTML=Er(s).trim();const r=a.content.firstElementChild;i.classList.contains("keyboard-selected")&&r.classList.add("keyboard-selected"),i.replaceWith(r),ah(o,r)}}function wo(e,{focus:t=!0}={}){const n=document.querySelectorAll(`#${Me.id} .inbox-row`);if(n.forEach(s=>s.classList.remove("keyboard-selected")),n.length===0){ua(-1);return}const i=Math.max(0,Math.min(e,n.length-1));n[i].classList.add("keyboard-selected"),ua(i),t&&sh(n[i]).focus({preventScroll:!0})}function DI(){wo(0)}async function ti(e){const t=ie(),n=t.findIndex(a=>a.id===e);if(n===-1)return;const i=t[n],s=!i.read_at,o=!!i.archived_at;if($e===e&&($e=null),yo.delete(e),xt.delete(e),yr.delete(e),Fi.delete(e),Ut.set(e,null),Rt(t.filter(a=>a.id!==e)),s&&Ds(Math.max(0,pa()-1)),Vi(),Gi(),wo(n,{focus:!We()}),!o)try{await h.archiveInbox(e),nh(e)}catch(a){Ut.delete(e),console.error("Failed to archive inbox entry:",a)}}function rh(e){var s,o;const t=ie(),n=t.findIndex(a=>a.id===e);if(n===-1)return;const i=$e;$e=i===e?null:e,$e===e&&(lh(e),$r(t[n])),Sn([i,e]),wo(n),$e===e&&((o=(s=kr(e))==null?void 0:s.scrollIntoView)==null||o.call(s,{block:"nearest"}))}function lh(e){const t=ie(),n=t.find(s=>s.id===e);if(!n||n.read_at)return;const i=new Date().toISOString();n.read_at=i,yt.set(e,{readAt:i,confirmedAfter:null}),Rt([...t]),Ds(Math.max(0,pa()-1)),Gi(),h.markInboxRead(e).then(()=>Md(e),s=>{var a;((a=yt.get(e))==null?void 0:a.readAt)===i&&yt.delete(e);const o=ie().find(r=>r.id===e);o&&o.read_at===i&&(o.read_at=null,Rt([...ie()]),Sn([e])),Ui(),I("mark inbox entry read",s)})}function MI(e){var i;const n=ie().findIndex(s=>s.id===e);if(n!==-1){if(lh(e),Ft)$e===e&&($e=null),Rt(ie().filter(s=>s.id!==e)),Vi(),wo(n);else if(Sn([e]),!document.activeElement||document.activeElement===document.body){const s=kr(e);(i=s==null?void 0:s.querySelector(".inbox-row-toggle"))==null||i.focus({preventScroll:!0})}}}function RI(){if($e===null)return!1;const e=$e;return $e=null,Sn([e]),!0}function ch(e,t){document.querySelectorAll(`#${Me.id} [data-action="reassign-inbox-entry"]`).forEach(n=>{n.dataset.entryId===e&&(t?(n.setAttribute("aria-disabled","true"),n.setAttribute("aria-busy","true")):(n.removeAttribute("aria-disabled"),n.removeAttribute("aria-busy")))})}function jI(e){if(Hi.has(e))return;const t=ie().find(d=>d.id===e);if(!t||!t.issue_id||!t.source_user_id)return;const n=t.source_user_name||"sender",i=t.issue_identifier||"this ticket",s=yo.get(e)||"",o=s?`Already posted on ${u(i)}. Submitting reassigns it to ${u(n)} without posting it again, unless you change it.`:`Posted on ${u(i)} before it is reassigned, so ${u(n)} knows why.`;document.getElementById("modal-title").textContent=`Reassign ${i} back to ${n}`,document.getElementById("modal-content").innerHTML=`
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
    `;const a=document.getElementById("inbox-reassign-form"),r=document.getElementById("inbox-reassign-comment"),l=document.getElementById("inbox-reassign-error");r.addEventListener("input",()=>{r.value.trim()&&l.classList.add("hidden")}),r.addEventListener("keydown",d=>{d.key==="Enter"&&(d.metaKey||d.ctrlKey)&&(d.preventDefault(),a.requestSubmit?a.requestSubmit():a.dispatchEvent(new Event("submit",{cancelable:!0})))});let c=!1;a.addEventListener("submit",async d=>{var w;if(d.preventDefault(),c)return;if(!ie().some(E=>E.id===e)){$(`That inbox item is gone, so ${i} was not reassigned.`,"warning"),a.isConnected&&H();return}const p=r.value.trim();if(!p){l.classList.remove("hidden"),r.focus();return}const f=document.getElementById("inbox-reassign-submit");c=!0,f&&(f.disabled=!0);const g=await PI(e,p);c=!1;const b=a.isConnected&&We();if(g){if(b&&(H(),!document.activeElement||document.activeElement===document.body)){const E=document.querySelector(`#${Me.id} .inbox-row.keyboard-selected`);(w=E==null?void 0:E.querySelector(".inbox-row-toggle"))==null||w.focus({preventScroll:!0})}}else f&&f.isConnected&&(f.disabled=!1)}),G()}async function PI(e,t){if(Hi.has(e))return!1;const n=ie().find(r=>r.id===e);if(!n||!n.issue_id||!n.source_user_id)return!1;const i=typeof t=="string"?t.trim():"";if(!i)return!1;const s=n.source_user_name||"sender",o=n.issue_identifier||"issue";Hi.add(e),ch(e,!0);const a=(r,l)=>(Hi.delete(e),ch(e,!1),I(r,l),!1);if(yo.get(e)!==i){let r;try{r=await h.createComment(n.issue_id,i)}catch(l){return a(`comment on ${o}`,l)}yo.set(e,i),Ss(r)}try{await h.updateIssue(n.issue_id,{assignee_id:n.source_user_id})}catch(r){return a(`reassign ${o} back to ${s}`,r)}return Hi.delete(e),yo.delete(e),ti(e),!0}function qI(){dh(!Ft)}function dh(e){e!==Ft&&(Ft=e,document.querySelectorAll('[data-action="set-inbox-filter"]').forEach(t=>{const n=t.dataset.filter==="unread"===Ft;t.classList.toggle("active",n),t.setAttribute("aria-pressed",n?"true":"false")}),zi({focusFirst:!0}))}function NI(e){!(e in Dd)||e===at||(at=e,uh(),zi({focusFirst:!0}))}function OI(){const e=new URLSearchParams(window.location.search).get("kind");!e||!(e in Dd)||e===at||(at=e,uh())}function uh(){document.querySelectorAll('[data-action="mark-all-inbox-read"]').forEach(e=>{e.disabled=at!=="all",e.title=at==="all"?"":"Only on Everything: it marks every kind read"}),Gi(),document.querySelectorAll('[data-action="set-inbox-kind"]').forEach(e=>{const t=e.dataset.kind===at;e.classList.toggle("active",t),e.setAttribute("aria-pressed",t?"true":"false")})}async function $r(e,{force:t=!1}={}){var o;if(!e||!Rd(e)||e.state==="resolved")return;const n=xt.get(e.id),i={};xt.set(e.id,(n==null?void 0:n.state)==="ready"&&!t?{...n,token:i}:{state:"loading",token:i}),t&&Sn([e.id]);let s;try{if(e.kind==="sprint_ritual"){const a=await h.getLimboStatus(e.project_id);s={state:"ready",ritual:a!=null&&a.in_limbo&&(a.pending_rituals||[]).find(l=>l.id===e.ritual_id)||null,decided:null,sprintClosed:!(a!=null&&a.in_limbo)}}else{const a=await h.getTicketRitualsStatus(e.issue_id),r=((a==null?void 0:a.pending_rituals)||[]).find(c=>c.id===e.ritual_id)||null,l=r?null:((a==null?void 0:a.completed_rituals)||[]).find(c=>c.id===e.ritual_id)||null;s={state:"ready",ritual:r,decided:l}}}catch(a){console.error("Failed to load ritual for inbox entry:",a),s=(n==null?void 0:n.state)==="ready"&&!t?n:{state:"error"}}((o=xt.get(e.id))==null?void 0:o.token)===i&&(xt.set(e.id,s),Sn([e.id]))}function ph(e){if(at!=="approvals")return e;const t=e.filter(n=>n.kind==="sprint_ritual");return t.length?[...t,...e.filter(n=>n.kind!=="sprint_ritual")]:e}function HI(e){e&&Q()===e&&Xs()}function Rd(e){return!th.has(e.kind)||!e.ritual_id?!1:e.kind==="sprint_ritual"?!!e.project_id:!!e.issue_id}function jd(e,t){return e.kind==="sprint_ritual"?(t==null?void 0:t.approval_mode)==="gate"?"gate":"review":e.kind==="review_requested"?"review":"gate"}function FI(e){return(e.actions||[]).some(t=>t.kind==="approve")}function UI(e){return(e.actions||[]).length>0}function GI(e){var c;const t=d=>({meta:"",body:`<div class="inbox-decision-status">${d}</div>`});if(e.state==="resolved")return t("Already decided. Nothing is waiting on you here.");const n=xt.get(e.id);if(!n||n.state==="loading")return{meta:"",body:'<div class="inbox-decision-status" role="status">Loading the attestation…</div>'};if(n.state==="error")return t(`Couldn’t load the attestation.
            <button type="button" class="ticket-gate-text-btn accent" data-action="retry-inbox-decision"
                data-entry-id="${m(e.id)}">Try again</button>`);const i=n.ritual;if(!i){if(n.sprintClosed)return t("The sprint has closed. Nothing is waiting on you here.");if(e.kind==="sprint_ritual")return t("Already done. Nothing is waiting on you here.");if(n.decided){const d=(c=n.decided.attestation)==null?void 0:c.approved_by_name;return t(`Already decided${d?` by ${u(d)}`:""}. Nothing is waiting on you here.`)}return t("This ritual no longer applies to the ticket. Open it to see where it stands.")}const s=jd(e,i)==="review",o=i.last_rejection&&!i.last_rejection.superseded_at?i.last_rejection:null,a=i.prompt?`<details class="inbox-decision-asks" data-entry-id="${m(e.id)}"${yr.has(e.id)?" open":""}><summary>What ${u(i.name)} asks</summary>
               <div class="inbox-decision-asks-text markdown-body">${ft(i.prompt)}</div></details>`:"";let r="";e.kind==="sprint_ritual"&&s&&!i.attestation?r='<div class="inbox-decision-status">Waiting on an attestation.</div>':s&&!xn(i)?r=o?`<div class="inbox-decision-status">Sent back by ${u(o.rejected_by_name||"someone")}: “${u(o.note||"")}”. Waiting on a new attestation.</div>`:'<div class="inbox-decision-status">Not attested any more. Waiting on a new attestation.</div>':!s&&o&&(r=`<div class="inbox-decision-status">Sent back by ${u(o.rejected_by_name||"someone")}: “${u(o.note||"")}”.</div>`);const l=i.attestation;return s?l?{meta:mh(l.attested_by_name||"Someone","attested"),body:`<div class="inbox-expanded-body inbox-expanded-markdown">
                ${l.note?`<div class="markdown-body">${ft(l.note)}</div>`:'<div class="text-muted">No note.</div>'}
                ${Mg(l)}
            </div>`,after:fd(i)+a+r}:{meta:"",body:"",after:a+r}:{meta:"Waiting on a sign-off",body:i.prompt?`<div class="inbox-expanded-body inbox-expanded-markdown"><div class="markdown-body">${ft(i.prompt)}</div></div>`:"",after:r}}function mh(e,t){return`${u(e)} ${u(t)}`}const zI={assignment:"assigned you this",mention:"mentioned you",review_requested:"attested",gate_rejected:"sent it back",agent_status:"changed your agent"};function _r(e){const t=xt.get(e.id),n=(t==null?void 0:t.state)==="ready"?t.ritual:null;if(!n||!FI(e))return null;if(e.kind==="sprint_ritual")return n.approval_mode==="gate"?n.attestation?null:n:n.attestation&&!n.attestation.approved_at?n:null;if(e.kind==="review_requested")return xn(n)?n:null;const i=n.last_rejection&&!n.last_rejection.superseded_at;return!n.attestation&&!i?n:null}function VI(e){if(!Rd(e))return[];const t=_r(e);if(e.kind==="sprint_ritual"){if(!t)return[];const a=jd(e,t);return eh(a,{approveAction:a==="review"?"approve-inbox-entry":"sign-off-inbox-entry",size:"sm",busy:on.has(e.id),data:{entryId:e.id,ritualId:t.id,projectId:e.project_id,ritualName:t.name,...a==="gate"?{ritualArtifact:t.artifact||""}:{}}})}const n=UI(e)?`<button type="button" class="inbox-action-btn" data-action="comment-inbox-entry"
        data-entry-id="${m(e.id)}">Comment…</button>`:"";if(!t)return n?[n]:[];const i=e.kind==="review_requested",[s,o]=eh(i?"review":"gate",{approveAction:i?"approve-inbox-entry":"sign-off-inbox-entry",sendBackAction:"send-back-inbox-entry",size:"sm",sendBackClass:"inbox-action-btn",busy:on.has(e.id),data:{entryId:e.id,ritualId:t.id,issueId:e.issue_id,ritualName:t.name,...i?{}:{ritualArtifact:t.artifact||""}}});return[s,o,n].filter(Boolean)}const KI=()=>["approve-inbox-entry","sign-off-inbox-entry","send-back-inbox-entry","comment-inbox-entry"].map(e=>`#${Me.id} [data-action="${e}"]`).join(", ");function fh(e,t){document.querySelectorAll(KI()).forEach(n=>{n.dataset.entryId===e&&(t?(n.setAttribute("aria-disabled","true"),n.setAttribute("aria-busy","true")):(n.removeAttribute("aria-disabled"),n.removeAttribute("aria-busy")))})}async function Pd(e,{comment:t=null}={}){if(on.has(e))return!1;const n=ie().find(l=>l.id===e),i=n?_r(n):null;if(!i)return n&&$("This is no longer waiting on a decision from you.","error"),!1;const s=jd(n,i)==="review",o=n.kind==="sprint_ritual";on.add(e),fh(e,!0);const a=`${s?"approve":"sign off on"} ${i.name}`;try{t&&s&&Fi.get(e)!==t&&(Ss(await h.createComment(n.issue_id,t)),Fi.set(e,t)),o?s?await h.approveAttestation(i.id,n.project_id):await h.completeGateRitual(i.id,n.project_id,t||null):s?await h.approveTicketRitual(i.id,n.issue_id):await h.completeTicketGateRitual(i.id,n.issue_id,t||null)}catch(l){return on.delete(e),fh(e,!1),I(a,l),$r(n,{force:!0}),!1}on.delete(e),xt.delete(e),Fi.delete(e);const r=n.issue_identifier?` on ${n.issue_identifier}`:"";return o&&HI(n.project_id),$(`${s?"Approved":"Signed off on"} ${i.name}${r}.`,"success"),ti(e),!0}function WI(e){if(on.has(e.entryId))return;const t=ie().find(n=>n.id===e.entryId);if((t==null?void 0:t.kind)==="sprint_ritual"){const n=e.entryId;Gm(e.ritualId,e.projectId,e.ritualName,e.ritualArtifact||"",()=>{xt.delete(n),ti(n)});return}if(e.ritualArtifact){const n=e.entryId;Vm(e.ritualId,e.issueId,e.ritualName,e.ritualArtifact,()=>{xt.delete(n),ti(n)});return}Pd(e.entryId)}function YI(e){const t=e.entryId;on.has(t)||zm(e.ritualId,e.issueId,e.ritualName,()=>{xt.delete(t),ti(t)})}function QI(e){const t=ie().find(c=>c.id===e);if(!t||!t.issue_id||on.has(e))return;const n=_r(t),i=!!n&&!(t.kind==="gate_pending"&&n.artifact),s=t.kind==="review_requested"?"Comment and approve":"Comment and sign off",o=t.issue_identifier||"the ticket";document.getElementById("modal-title").textContent=`Comment on ${o}`,document.getElementById("modal-content").innerHTML=`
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
    `;const a=document.getElementById("inbox-comment-form"),r=document.getElementById("inbox-comment-text"),l=document.getElementById("inbox-comment-error");r.addEventListener("input",()=>{r.value.trim()&&l.classList.add("hidden")}),r.addEventListener("keydown",c=>{if(c.key==="Enter"&&(c.metaKey||c.ctrlKey)){c.preventDefault();const d=a.querySelector('button.btn-primary[type="submit"]');a.requestSubmit?a.requestSubmit(d||void 0):d==null||d.click()}}),a.addEventListener("submit",async c=>{var b,w;if(c.preventDefault(),!r.value.trim()){l.classList.remove("hidden"),r.focus();return}const d=[...a.querySelectorAll('button[type="submit"]')];d.forEach(E=>{E.disabled=!0});const p=((b=c.submitter)==null?void 0:b.value)==="decide";if(await ZI(e,r.value,{decide:p})){H();return}d.forEach(E=>{document.contains(E)&&(E.disabled=!1)});const g=ie().find(E=>E.id===e);(!g||!_r(g))&&((w=a.querySelector('button[value="decide"]'))==null||w.remove())}),G(),r.focus()}async function ZI(e,t,{decide:n=!1}={}){const i=(t||"").trim(),s=ie().find(a=>a.id===e);if(!i||!s||!s.issue_id)return!1;if(n)return Pd(e,{comment:i});if(Fi.get(e)===i)return Fi.delete(e),$(`Comment posted on ${s.issue_identifier||"the ticket"}.`,"success"),!0;let o;try{o=await h.createComment(s.issue_id,i)}catch(a){return I(`comment on ${s.issue_identifier||"the ticket"}`,a),!1}return Ss(o),$(`Comment posted on ${s.issue_identifier||"the ticket"}.`,"success"),!0}const XI='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>',JI='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="12" height="3" rx="1"/><path d="M3 6v6.5a1 1 0 001 1h8a1 1 0 001-1V6M6.5 9h3"/></svg>';function eS(e){const t=[...(e||"").trim()][0];return t?t.toUpperCase():"•"}function Er(e){const t=!e.read_at,n=e.id===$e,i=II[e.kind]||e.kind,s=`badge badge-inbox-${e.kind}`,o=e.kind==="sprint_ritual"&&e.project_id?oe().find(c=>c.id===e.project_id):null,a=e.issue_identifier||e.document_title||(o==null?void 0:o.name)||"",r=[`data-entry-id="${m(e.id)}"`,e.issue_id?`data-issue-id="${m(e.issue_id)}"`:"",e.document_id?`data-document-id="${m(e.document_id)}"`:""].filter(Boolean).join(" "),l=`inbox-panel-${e.id}`;return`
        <div class="inbox-row${t?" inbox-row-unread":""}${n?" inbox-row-expanded":""}"
             ${r}>
            <div class="inbox-row-main">
                <button type="button" class="inbox-row-toggle" data-action="toggle-inbox-expand"
                        data-entry-id="${m(e.id)}"
                        aria-expanded="${n?"true":"false"}"${n?` aria-controls="${m(l)}"`:""}>
                    ${t?'<span class="inbox-row-unread-dot" title="Unread"></span>':'<span class="inbox-row-dot-spacer" aria-hidden="true"></span>'}
                    <span class="inbox-row-avatar" aria-hidden="true">${u(eS(e.source_user_name))}</span>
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
                ${n?tS(e,a,l):""}
            </div>
            <div class="inbox-row-meta">
                <span class="inbox-row-hover-actions">
                    ${t?`<button type="button" class="inbox-row-action" data-action="mark-inbox-read"
                        data-entry-id="${m(e.id)}" title="Mark read" aria-label="Mark read">${XI}</button>`:""}
                    ${e.archived_at?"":`<button type="button" class="inbox-row-archive inbox-row-action" data-action="archive-inbox-entry"
                        data-entry-id="${m(e.id)}" title="Archive (e)" aria-label="Archive">${JI}</button>`}
                </span>
                <span class="inbox-row-time">${u(Dw(e.created_at))}</span>
            </div>
        </div>
    `}function tS(e,t,n){const i=e.kind==="assignment"&&e.source_user_id&&e.issue_id,s=e.issue_id||e.document_id,o=e.source_user_name,a=t?`Open ${u(t)}`:"Open",r=Rd(e),l=[...r?VI(e):[],i?`<button type="button" class="inbox-action-btn" data-action="reassign-inbox-entry"
                    data-entry-id="${m(e.id)}"${Hi.has(e.id)?' aria-disabled="true" aria-busy="true"':""}>Reassign back${o?` to ${u(o)}`:""}</button>`:"",s?`<button type="button" class="inbox-action-btn" data-action="open-inbox-full"
                    data-entry-id="${m(e.id)}"
                    ${e.issue_id?`data-issue-id="${m(e.issue_id)}"`:""}
                    ${e.document_id?`data-document-id="${m(e.document_id)}"`:""}>${a}</button>`:"",e.archived_at?"":`<button type="button" class="inbox-action-btn" data-action="archive-inbox-entry"
                data-entry-id="${m(e.id)}">Archive</button>`].filter(Boolean).join(""),c=r?GI(e):null,d=zI[e.kind],p=o&&e.source_user_id!==e.recipient_user_id,f=c?c.meta:p&&d?mh(o,d):"",g=c?c.body:e.body?`<div class="inbox-expanded-body">${u(e.body)}</div>`:"";return`
        <div class="inbox-row-expanded-panel" id="${m(n)}" role="region"
             aria-label="${m(e.title)}">
            ${f?`<div class="inbox-expanded-source">${f}</div>`:""}
            ${g||""}
            ${(c==null?void 0:c.after)||""}
            <div class="inbox-action-bar">${l}</div>
        </div>
    `}const gh={all:{noun:"items",heading:"Inbox zero",description:"Approvals, mentions, assignments, and more will show up here."},approvals:{noun:"approvals",heading:"Nothing to approve",description:"Reviews, gates and sprint rituals waiting on you show up here. Rituals are the checks a project runs when tickets are claimed or closed and when a sprint closes."},mentions:{noun:"mentions",heading:"No mentions",description:"Comments that @mention you will show up here."},assigned:{noun:"assignments",heading:"Nothing newly assigned",description:"Tickets someone assigns to you will show up here."}};function Vi(){const e=document.getElementById(Me.id);if(!e)return;const t=ie();if(Me.id!==wr){e.innerHTML=t.length?t.map(Er).join(""):Me.empty||"";return}if(t.length===0){const n=gh[at]||gh.all;e.innerHTML=Y({icon:K.inbox,heading:Ft?`No unread ${n.noun}`:n.heading,description:Ft?"Nothing unread right now.":n.description});return}e.innerHTML=iS(t)}function nS(e,t=new Date){const n=new Date(e);if(Number.isNaN(n.getTime()))return"Older";const i=o=>new Date(o.getFullYear(),o.getMonth(),o.getDate()).getTime(),s=Math.round((i(t)-i(n))/864e5);return s<=0?"Today":s===1?"Yesterday":s<7?"Last 7 days":"Older"}function iS(e){let t="";if(at==="approvals"){const i=[];for(;e.length&&e[0].kind==="sprint_ritual";)i.push(e[0]),e=e.slice(1);i.length&&(t=`
        <section class="inbox-group inbox-sprint-close" aria-labelledby="inbox-group-sprint">
            <h3 class="inbox-group-header" id="inbox-group-sprint">Sprint close <span class="section-count">${i.length}</span></h3>
            <p class="inbox-group-note text-muted">The sprint closes when these are done.</p>
            ${i.map(s=>Er(s)).join("")}
        </section>`)}const n=[];for(const i of e){const s=nS(i.created_at),o=n[n.length-1];o&&o.label===s?o.entries.push(i):n.push({label:s,entries:[i]})}return t+n.map((i,s)=>`
        <section class="inbox-group" aria-labelledby="inbox-group-${s}">
            <h3 class="inbox-group-header" id="inbox-group-${s}">${u(i.label)}</h3>
            ${i.entries.map(o=>Er(o)).join("")}
        </section>
    `).join("")}async function sS(e){var s;const t=ie().find(o=>o.id===e);if(!t||t.read_at)return;const n=new Date().toISOString();yt.set(e,{readAt:n,confirmedAfter:null});try{await h.markInboxRead(e)}catch(o){((s=yt.get(e))==null?void 0:s.readAt)===n&&yt.delete(e);const a=ie().find(r=>r.id===e);a&&a.read_at===n&&(a.read_at=null,Rt([...ie()]),Sn([e])),console.error("Failed to mark inbox entry read:",o);return}Md(e);const i=ie().find(o=>o.id===e);i&&!i.read_at?(i.read_at=n,Rt([...ie()]),Ds(Math.max(0,pa()-1)),Gi(),Sn([e])):Ui()}async function oS(){const e=A();if(!(!e||at!=="all"))try{await h.markAllInboxRead(e.id);const t=new Date().toISOString();for(const n of ie())n.read_at||yt.set(n.id,{readAt:t,confirmedAfter:Oi});Rt(ie().map(n=>({...n,read_at:n.read_at||t}))),Ds(0),Gi(),Vi()}catch(t){I("mark all inbox entries read",t)}}function aS(e){e.entryId&&sS(e.entryId),e.issueId?ue(e.issueId):e.documentId&&Ie(e.documentId)}function rS(e){var n,i;const t=(n=e==null?void 0:e.dataset)==null?void 0:n.entryId;t&&((i=ie().find(s=>s.id===t))!=null&&i.archived_at||ti(t))}function lS(e){var t;(t=e==null?void 0:e.dataset)!=null&&t.entryId&&rh(e.dataset.entryId)}const cS='a[href], button, input, textarea, select, label, summary, [contenteditable]:not([contenteditable="false"])';function dS(e,t){if(!e||e===t||!e.closest)return!1;const n=e.closest(cS);return n&&n!==t&&(t!=null&&t.contains(n))?!0:!!e.closest(".inbox-row-expanded-panel")}function uS(e){var n;const t=typeof window<"u"?(n=window.getSelection)==null?void 0:n.call(window):null;return!t||t.isCollapsed||t.toString()===""||!e?!1:e.contains(t.anchorNode)||e.contains(t.focusNode)}typeof document<"u"&&document.addEventListener("toggle",e=>{var n;const t=e.target;!((n=t==null?void 0:t.classList)!=null&&n.contains("inbox-decision-asks"))||!t.dataset.entryId||(t.open?yr.add(t.dataset.entryId):yr.delete(t.dataset.entryId))},!0),se({"toggle-inbox-expand":(e,t,n)=>{var i;e.type==="keydown"&&e.defaultPrevented||e.type==="click"&&uS((i=n==null?void 0:n.closest)==null?void 0:i.call(n,".inbox-row"))||dS(e.target,n)||(e.preventDefault(),t.entryId&&rh(t.entryId))},"open-inbox-full":(e,t)=>{e.preventDefault(),aS(t)},"reassign-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&jI(t.entryId)},"close-inbox-reassign":e=>{e.preventDefault(),H()},"archive-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&ti(t.entryId)},"toggle-inbox-unread-filter":()=>qI(),"set-inbox-filter":(e,t)=>dh(t.filter==="unread"),"mark-inbox-read":(e,t)=>{e.preventDefault(),t.entryId&&MI(t.entryId)},"mark-all-inbox-read":()=>oS(),"set-inbox-kind":(e,t)=>NI(t.kind),"approve-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&Pd(t.entryId)},"sign-off-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&WI(t)},"send-back-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&YI(t)},"close-inbox-comment":e=>{e.preventDefault(),H()},"comment-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&QI(t.entryId)},"retry-inbox-decision":(e,t)=>{e.preventDefault();const n=ie().find(i=>i.id===t.entryId);n&&$r(n,{force:!0})},"retry-load-inbox":()=>zi({focusFirst:!0})});let ko=[],Ki=[],ni=[];function qd(){return ko}function hh(e){ko=Array.isArray(e)?e:[],vh()}function It(){return Ki}async function xr(e=null){try{ko=await(e||h.getMyTeams()),vh()}catch(t){I("load teams",t)}}function vh(){const e=document.getElementById("team-list");ko.length===0?e.innerHTML='<div class="dropdown-item" style="color: var(--text-secondary)">No teams yet</div>':e.innerHTML=ko.map(t=>`
            <button class="dropdown-item" data-action="select-team" data-team-json="${m(JSON.stringify(t))}">${u(t.name)}</button>
        `).join("")}async function Ir(e,t=!1,{seed:n=null}={}){ii=null,fi(e),kh(),document.getElementById("current-team-name").textContent=e.name;const i=document.getElementById("mobile-team-name");i&&(i.textContent=e.name);const s=document.getElementById("team-description-text");if(s&&(s.textContent=e.description||""),document.getElementById("team-dropdown").classList.add("hidden"),Fm(e.id),n&&mS(n)){let o=!1;try{fS(n),ii=e.id,t?sc():N(C()||"my-issues"),o=!0}catch(a){console.error("Failed to paint from the boot cache:",a),ii=null}if(o){bh(e).catch(a=>console.error("Failed to refresh team data:",a));return}}await bh(e),t?sc():N(C()||"my-issues")}let ii=null;function pS(){var e;return ii&&ii===((e=A())==null?void 0:e.id)?ii:null}async function bh(e){var t;await Promise.all([gt(),BS(),hS(),hk(),Ui()]),((t=A())==null?void 0:t.id)===e.id&&(ii=e.id)}function mS(e){const t=new URLSearchParams(window.location.search).get("project");return!t||Array.isArray(e.projects)&&e.projects.some(n=>n.id===t)}function fS(e){qw(Array.isArray(e.projects)?e.projects:[]),cm(),lm(),Cs(Array.isArray(e.labels)?e.labels:[]),Ki=Array.isArray(e.members)?e.members:[],fk(e.agents),Os(It,ht),bi(),Mk(e.issues)}function yh(){document.getElementById("team-dropdown").classList.toggle("hidden")}function gS(){document.getElementById("user-dropdown").classList.toggle("hidden")}async function hS(){var t,n;const e=(t=A())==null?void 0:t.id;if(e)try{const i=await h.getTeamMembers(e);if(((n=A())==null?void 0:n.id)!==e)return;Ki=i,Os(It,ht),bi()}catch(i){console.error("Failed to load team members:",i),I("load team members",i)}}function vS(){return Array(3).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
            </div>
        </div>
    `).join("")}let Nd=0;async function wh(){var n,i;const e=(n=A())==null?void 0:n.id;if(!e)return;const t=++Nd;try{const s=await h.getTeamMembers(e);if(t!==Nd||((i=A())==null?void 0:i.id)!==e)return;Ki=s,Os(It,ht),bi()}catch(s){if(t!==Nd)return;Ki=[],I("load team members",s)}bS()}function Wi(){var n;const e=(n=le())==null?void 0:n.id,t=Ki.find(i=>i.user_id===e);return(t==null?void 0:t.role)==="admin"||(t==null?void 0:t.role)==="owner"}function bS(){var t;const e=Wi();for(const n of["invite-member-btn","edit-team-btn"])(t=document.getElementById(n))==null||t.classList.toggle("hidden",!e)}let Sr=0;async function Tr(){var i;if(!A())return;const e=++Sr,t=A().id,n=document.getElementById("team-invitations-list");n&&(n.innerHTML=vS());try{const s=await h.getTeamInvitations(t);if(e!==Sr||((i=A())==null?void 0:i.id)!==t)return;ni=s,Od()}catch(s){if(e!==Sr)return;if((s==null?void 0:s.status)===403){ni=[],Od();return}console.error("Failed to load team invitations:",s),$h(!0),document.getElementById("team-invitations-list").innerHTML=`
      <div class="empty-state empty-state-error" style="padding: 1rem">
        <h3>Couldn't load invitations</h3>
        <button class="btn btn-secondary btn-small" data-action="retry-load-team-invitations">Retry</button>
      </div>
    `}}function kh(){Sr++,ni=[],Od()}function $h(e){var t;(t=document.getElementById("people-invitations"))==null||t.classList.toggle("hidden",!e)}function Od(){const e=document.getElementById("team-invitations-list");if(!e)return;const t=document.getElementById("people-invitations-count");if(t&&(t.textContent=String(ni.length)),$h(ni.length>0),ni.length===0){e.innerHTML="";return}const n=Wi();e.innerHTML=ni.map(i=>`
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
    `).join("")}function _h(){document.getElementById("modal-title").textContent="Invite Team Member",document.getElementById("modal-content").innerHTML=`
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
    `,G()}async function yS(e){e.preventDefault();const t=document.getElementById("invite-email").value,n=document.getElementById("invite-role").value;try{const i=await h.createInvitation(A().id,t,n);if(await Tr(),i&&i.accept_url)return $S(t,kS(i.accept_url),i.email_queued===!0),!1;H(),$("Invitation created. An email was queued; delivery isn't confirmed.","info")}catch(i){wS(i)?$(`${i.message} Its Cancel button is under Pending Invitations.`,"error"):I("send invitation",i)}return!1}function wS(e){if((e==null?void 0:e.status)!==409)return!1;const t=e.detail;return t&&typeof t=="object"?t.error_code==="invitation_pending":typeof t=="string"&&t.includes("pending invitation")}function Eh(e){let t=String(e??"").trim();if(!t||/[/?#@\\\s%]/.test(t))return!1;t.includes(":")&&!t.startsWith("[")&&(t=`[${t}]`);let n;try{n=new URL(`http://${t}/`).hostname}catch{return!1}return n=n.replace(/\.$/,""),n==="localhost"||n.endsWith(".localhost")||/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(n)||n==="0.0.0.0"?!0:/^\[::(1|ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}|ffff:0:0)?\]$/.test(n)}function kS(e,t=window.location.origin){let n,i;try{n=new URL(e),i=new URL(t)}catch{return e}return!Eh(n.hostname)||Eh(i.hostname)?e:i.origin+n.pathname}function $S(e,t,n=!1){var o;const i=u(e),s=n?`An email was queued to ${i}; delivery isn't confirmed, so you can also pass on this link. You won't be able to see it again.`:`This server does not send email: send this link to ${i} yourself. You won't be able to see it again.`;document.getElementById("modal-title").textContent="Invitation Created",document.getElementById("modal-content").innerHTML=`
        <div class="api-key-created">
            <p class="warning-text">${s}</p>
            <div class="api-key-display">
                <code id="invite-link">${u(t)}</code>
                <button type="button" class="btn btn-secondary" data-action="copy-invite-link">Copy link</button>
            </div>
            <button type="button" class="btn btn-secondary" data-action="dismiss-invite-link">Done</button>
        </div>
    `,We()||G(),(o=document.querySelector('[data-action="copy-invite-link"]'))==null||o.focus(),xh()}function xh(e="invite-link"){const t=document.getElementById("modal-overlay");if(!t||typeof MutationObserver>"u")return;const n=new MutationObserver(()=>{if(!t.classList.contains("hidden"))return;n.disconnect(),document.getElementById(e)&&(document.getElementById("modal-content").innerHTML="")});n.observe(t,{attributes:!0,attributeFilter:["class"]})}async function _S(){const e=document.getElementById("invite-link");if(e)try{await navigator.clipboard.writeText(e.textContent),$("Invitation link copied","success")}catch{const t=document.createRange();t.selectNodeContents(e);const n=window.getSelection();n.removeAllRanges(),n.addRange(t),$("Could not copy: the link is selected, copy it by hand","error")}}async function ES(e){let t;try{t=await h.issueInvitationVerificationCode(A().id,e)}catch(n){I("get a verification code",n);return}IS(t)}function xS(e,t){const n=new Date(e).getTime(),i=new Date(t).getTime();if(Number.isNaN(n)||Number.isNaN(i))return"invitation time unknown";const s=Math.abs(n-i)/1e3;let o;return s<3600?o=`${Math.max(1,Math.round(s/60))} min`:s<2*86400?o=`${Math.round(s/3600)} h`:o=`${Math.round(s/86400)} days`,`${o} ${n>=i?"after":"before"} the invitation was created`}function IS(e){const t=(e==null?void 0:e.account)||{},n=t.created_at?new Date(t.created_at).toLocaleString():"",i=xS(t.created_at,e==null?void 0:e.invitation_created_at),s=e!=null&&e.expires_at?new Date(e.expires_at).toLocaleTimeString():"";document.getElementById("modal-title").textContent="Invitation Code",document.getElementById("modal-content").innerHTML=`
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
    `,We()||G(),xh("invitation-code")}async function SS(e){if(confirm("Are you sure you want to remove this member?"))try{await h.removeMember(A().id,e),await wh(),$("Member removed!","success"),window.dispatchEvent(new CustomEvent("chaotic:member-removed",{detail:{userId:e}}))}catch(t){I("remove member",t)}}async function TS(e){try{await h.deleteInvitation(A().id,e),await Tr(),$("Invitation canceled!","success")}catch(t){I("cancel invitation",t)}}function Ih(){yh(),document.getElementById("modal-title").textContent="Create Team",document.getElementById("modal-content").innerHTML=`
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
    `,G()}function LS(){A()&&(document.getElementById("modal-title").textContent="Edit Team",document.getElementById("modal-content").innerHTML=`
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
    `,G())}async function AS(e){e.preventDefault();const t={name:document.getElementById("team-name").value,key:document.getElementById("team-key").value.toUpperCase(),description:document.getElementById("team-description").value};try{const n=await h.createTeam(t);await xr(),await Ir(n),H(),$("Team created!","success")}catch(n){I("create team",n)}return!1}async function CS(e){if(e.preventDefault(),!A())return!1;const t={name:document.getElementById("team-name").value,description:document.getElementById("team-description").value};try{const n=await h.updateTeam(A().id,t);fi(n),document.getElementById("current-team-name").textContent=n.name;const i=document.getElementById("team-description-text");i&&(i.textContent=n.description||""),await xr(),H(),$("Team updated!","success")}catch(n){I("update team",n)}return!1}async function BS(){var t,n;const e=(t=A())==null?void 0:t.id;if(e)try{const i=await h.getLabels(e);if(((n=A())==null?void 0:n.id)!==e)return;Cs(i)}catch(i){console.error("Failed to load labels:",i),I("load labels",i)}}document.addEventListener("click",e=>{if(!e.target.closest(".team-selector")&&!e.target.closest("#team-dropdown")){const t=document.getElementById("team-dropdown");t&&t.classList.add("hidden")}if(!e.target.closest(".user-menu")&&!e.target.closest("#user-dropdown")){const t=document.getElementById("user-dropdown");t&&t.classList.add("hidden")}}),se({"select-team":(e,t)=>{Ir(JSON.parse(t.teamJson))},"remove-member":(e,t)=>{e!=null&&e.type&&e.type!=="click"||SS(t.userId)},"delete-invitation":(e,t)=>{e!=null&&e.type&&e.type!=="click"||TS(t.invitationId)},"issue-invitation-code":(e,t)=>{e!=null&&e.type&&e.type!=="click"||ES(t.invitationId)},"retry-load-team-invitations":()=>{Tr()},"invite-member":e=>{yS(e)},"copy-invite-link":()=>{_S()},"dismiss-invite-link":()=>{H()},"create-team":e=>{AS(e)},"update-team":e=>{CS(e)}});let Gt=null,an=0,Yi=null,Qi=null,$o=null,Hd=!1;function DS(){return qy()}function Sh(){Ny()}function Th(e){const t=e.trim().toUpperCase().split(/\s+/).filter(Boolean);return t.length===0?"":t.length===1?t[0].substring(0,4):t.slice(0,4).map(n=>n[0]).join("")}function MS(){Gt||(Gt=document.createElement("div"),Gt.id="onboarding-overlay",Gt.className="onboarding-overlay",document.getElementById("app").appendChild(Gt))}function _o(){if(!Gt)return;const e=Hd?Ah():Lh(),t=e[an],n=e.map((i,s)=>`<span class="onboarding-dot${s===an?" active":""}${s<an?" completed":""}"></span>`).join("");Gt.innerHTML=`
        <div class="onboarding-container">
            <div class="onboarding-progress">${n}</div>
            <div class="onboarding-step">
                ${t.html}
            </div>
        </div>
    `,t.onMount&&t.onMount()}function Lh(){return[{html:`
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
            `,onMount(){const e=document.getElementById("onboarding-team-name"),t=document.getElementById("onboarding-team-key");e.addEventListener("input",()=>{t.dataset.manual||(t.value=Th(e.value))}),t.addEventListener("input",()=>{t.dataset.manual="true"}),e.focus()}},{html:`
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
            `,onMount(){const e=document.getElementById("onboarding-project-name"),t=document.getElementById("onboarding-project-key");e.addEventListener("input",()=>{t.dataset.manual||(t.value=Th(e.value))}),t.addEventListener("input",()=>{t.dataset.manual="true"}),e.focus()}},{html:`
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
            `,onMount(){const e=document.getElementById("onboarding-done-team"),t=document.getElementById("onboarding-done-project"),n=document.getElementById("onboarding-done-issue");e&&Yi&&(e.textContent=`${Yi.name} (${Yi.key})`),t&&Qi&&(t.textContent=`${Qi.name} (${Qi.key})`),n&&$o&&(n.textContent=`${$o.identifier} - ${$o.title}`)}}]}function Ah(){const e='<div class="onboarding-skip"><a href="#" data-action="onboarding-finish">Close tour</a></div>';return[{html:`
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
            `}]}function Fd(e,t){const n=document.getElementById(e);n&&(n.textContent=t,n.classList.remove("hidden"))}function Ud(e){const t=document.getElementById(e);t&&(t.textContent="",t.classList.add("hidden"))}function Zi(e,t){const n=document.getElementById(e);n&&(n.disabled=t,t?(n.dataset.originalText=n.textContent,n.textContent="Creating..."):n.dataset.originalText&&(n.textContent=n.dataset.originalText))}function RS(){const e=Hd?Ah():Lh();an<e.length-1&&(an++,_o())}function jS(){Sh(),Bh(),si()}function PS(){Sh(),Bh(),si()}async function qS(e){e.preventDefault(),Ud("onboarding-team-error"),Zi("onboarding-team-submit",!0);const t=document.getElementById("onboarding-team-name").value.trim(),n=document.getElementById("onboarding-team-key").value.toUpperCase().trim();try{Yi=await h.createTeam({name:t,key:n}),an++,_o()}catch(i){Fd("onboarding-team-error",i.message||"Failed to create team"),Zi("onboarding-team-submit",!1)}}async function NS(e){e.preventDefault(),Ud("onboarding-project-error"),Zi("onboarding-project-submit",!0);const t=document.getElementById("onboarding-project-name").value.trim(),n=document.getElementById("onboarding-project-key").value.toUpperCase().trim();try{Qi=await h.createProject(Yi.id,{name:t,key:n}),an++,_o()}catch(i){Fd("onboarding-project-error",i.message||"Failed to create project"),Zi("onboarding-project-submit",!1)}}async function OS(e){e.preventDefault(),Ud("onboarding-issue-error"),Zi("onboarding-issue-submit",!0);const t=document.getElementById("onboarding-issue-title").value.trim();try{$o=await h.createIssue(Qi.id,{title:t}),an++,_o()}catch(n){Fd("onboarding-issue-error",n.message||"Failed to create issue"),Zi("onboarding-issue-submit",!1)}}function Ch(e=!1){Hd=e,an=0,Yi=null,Qi=null,$o=null,MS(),_o()}function Bh(){Gt&&(Gt.remove(),Gt=null)}function Dh(){Oy(),Ch(!0)}se({"onboarding-next":e=>{e.preventDefault(),RS()},"onboarding-skip":e=>{e.preventDefault(),jS()},"onboarding-finish":e=>{e.preventDefault(),PS()},"onboarding-create-team":e=>{qS(e)},"onboarding-create-project":e=>{NS(e)},"onboarding-create-issue":e=>{OS(e)}});const Mh="/oauth/consent/";function HS(e){if(!e||!e.startsWith(Mh))return null;const t=e.slice(Mh.length);return/^[A-Za-z0-9_-]{16,64}$/.test(t)?t:null}function FS(e){let t;try{t=new URL(e).protocol}catch{return!1}return e.startsWith(t)?t==="https:"||t==="http:"?!0:/^[a-z][a-z0-9+-]*(\.[a-z0-9+-]+)+:$/.test(t):!1}function US(){let e=document.getElementById("oauth-consent-screen");return e||(e=document.createElement("div"),e.id="oauth-consent-screen",e.className="screen",(document.getElementById("app")||document.body).appendChild(e)),e}function GS(e){document.querySelectorAll(".screen").forEach(t=>t.classList.add("hidden")),e.classList.remove("hidden")}const Rh={builtin:"Built-in sign-in",recognized:"Recognized app",cimd:"Identified by its website",unverified:"Unverified app (registered itself)"};function Lr(e){const t=Rh[e.trust]||Rh.unverified,n=e.host?` · ${u(e.host)}`:"";return`<span class="oauth-badge oauth-badge-${m(e.trust)}">${u(t)}${n}</span>`}function zS(e,t){return e.teams.map(n=>`<option value="${m(n.id)}"${n.id===t?" selected":""}>${u(n.name)}</option>`).join("")}function VS(e,t){const n=e&&t?e.agents.find(o=>o.id===t):null;if(!n)return"";const i=n.owned_by_viewer?"Your agent":`${u(n.owner_name||"Another member")}'s agent`,s=n.active_api_keys?` It also has ${n.active_api_keys} active API key${n.active_api_keys===1?"":"s"}:
             disconnecting this app won't revoke them, and revoking them won't disconnect the app.`:"";return`${i}.${s}`}function jh(e,t){const n=['<option value="">Create a new agent</option>'];for(const i of e?e.agents:[]){const s=i.id===t?" selected":"",o=i.owned_by_viewer||!i.owner_name?"":` (${i.owner_name}'s)`;n.push(`<option value="${m(i.id)}"${s}>${u(i.name+o)}</option>`)}return n.join("")}function Ph(e){return!e||e.projects.length===0?'<p class="oauth-muted">This team has no projects yet.</p>':e.projects.map(t=>`
        <label class="oauth-check">
            <input type="checkbox" name="oauth-project" value="${m(t.id)}">
            ${u(t.name)} <span class="oauth-muted">${u(t.key)}</span>
        </label>`).join("")}function KS(e){return e.policies.map(t=>{const n=t.available&&t.requested,i=t.available?t.requested?"":" (not requested by the app)":" (coming soon)";return`
        <label class="oauth-check${n?"":" oauth-disabled"}">
            <input type="radio" name="oauth-policy" value="${m(t.name)}"
                ${n?"":"disabled"} ${t.name==="write"&&n?"checked":""}>
            ${u(t.name)}${u(i)}
        </label>`}).join("")}function WS(e,t){const n=u(t.client.name),i=t.offline_access?`<p class="oauth-note">You stay signed in on this device while you use the app at least once every
             ${t.refresh_idle_days} days, for at most ${t.refresh_absolute_days} days. You can sign
             the device out at any time from Connected apps.</p>`:"";e.innerHTML=`
        <div class="oauth-consent oauth-app-sign-in">
            <h1>Sign in to <span class="oauth-app">${n}</span> as you?</h1>
            <p>${Lr(t.client)}</p>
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
        </div>`}function YS(e,t){if(t.acts_as==="person"){WS(e,t);return}const n=t.suggested_team_id||t.teams[0]&&t.teams[0].id||"",i=t.teams.find(l=>l.id===n),s=u(t.client.name),o=t.offline_access?`<p class="oauth-note">The app asked to stay connected while you're away. It stays connected while it
             is used at least once every ${t.refresh_idle_days} days, for at most
             ${t.refresh_absolute_days} days. You can disconnect it at any time.</p>`:"",a=t.loopback_redirect?`<p class="oauth-warning">The approval goes to a program on <strong>this computer</strong>
             (${u(t.redirect_host)}). Approve only if you just started connecting an app here.</p>`:"",r=t.teams.length===0;e.innerHTML=`
        <div class="oauth-consent">
            <h1>Connect <span class="oauth-app">${s}</span> to Chaotic?</h1>
            <p>${Lr(t.client)}</p>
            <p class="oauth-redirect">Approving sends access to
                <strong class="oauth-redirect-host">${u(t.redirect_host)}</strong></p>
            ${a}
            <form id="oauth-consent-form">
                <fieldset>
                    <legend>Team</legend>
                    <select id="oauth-team" ${r?"disabled":""}>${zS(t,n)}</select>
                    ${r?'<p class="oauth-warning">You need to belong to a team first.</p>':""}
                </fieldset>
                <fieldset>
                    <legend>Acts as</legend>
                    <select id="oauth-agent">${jh(i,t.suggested_agent_id)}</select>
                    <input id="oauth-agent-name" type="text" maxlength="255"
                        value="${m(t.default_agent_name)}" aria-label="New agent name">
                    <p id="oauth-agent-info" class="oauth-note hidden"></p>
                    <p class="oauth-muted">The app works as this agent, not as you. A new agent is yours
                        and can be disconnected on its own.</p>
                </fieldset>
                <fieldset>
                    <legend>Projects</legend>
                    <p class="oauth-muted">Leave all unchecked to allow every project in the team.</p>
                    <div id="oauth-projects">${Ph(i)}</div>
                </fieldset>
                <fieldset>
                    <legend>Access</legend>
                    ${KS(t)}
                </fieldset>
                ${o}
                <p id="oauth-error" class="oauth-warning hidden" role="alert"></p>
                <div class="oauth-actions">
                    <button type="button" id="oauth-deny" class="btn btn-secondary">Deny</button>
                    <button type="submit" id="oauth-approve" class="btn btn-primary" ${r?"disabled":""}>
                        Approve</button>
                </div>
            </form>
        </div>`,Gd(e,t)}function Gd(e,t){var o;const n=e.querySelector("#oauth-agent"),i=e.querySelector("#oauth-agent-name");n&&i&&i.classList.toggle("hidden",n.value!=="");const s=e.querySelector("#oauth-agent-info");if(s&&n&&t){const a=(o=e.querySelector("#oauth-team"))==null?void 0:o.value,r=VS(t.teams.find(l=>l.id===a),n.value);s.innerHTML=r,s.classList.toggle("hidden",r==="")}}function QS(e){if(e.querySelector(".oauth-app-sign-in-form"))return{policy:"write"};const n=e.querySelector("#oauth-agent").value||null,i=[...e.querySelectorAll('input[name="oauth-project"]:checked')].map(a=>a.value),s=e.querySelector('input[name="oauth-policy"]:checked'),o={team_id:e.querySelector("#oauth-team").value,agent_id:n,project_ids:i.length?i:null,policy:s?s.value:"write"};if(!n){const a=e.querySelector("#oauth-agent-name").value.trim();a&&(o.agent_name=a)}return o}function ZS(e,t){const n=e.querySelector("#oauth-error");n&&(n.textContent=t,n.classList.remove("hidden"))}function Eo(e,t){e.innerHTML=`
        <div class="oauth-consent">
            <h1>This connection request can't be used</h1>
            <p>${u(t)}</p>
            <p>Start connecting the app again from the app itself.</p>
        </div>`}function XS(e,t){e.innerHTML=`
        <div class="oauth-consent">
            <h1>Sign in again to continue</h1>
            <p>To approve an app, sign in to Chaotic in this browser. A login made by the command-line tool
                can't approve apps.</p>
            <div class="oauth-actions">
                <button type="button" id="oauth-sign-in-again" class="btn btn-primary">Sign in again</button>
            </div>
        </div>`,e.querySelector("#oauth-sign-in-again").addEventListener("click",()=>{h.logout(),t()})}function JS(e,t,n,i){var r,l,c;const s=e.querySelector("#oauth-team");s==null||s.addEventListener("change",()=>{const d=n.teams.find(p=>p.id===s.value);e.querySelector("#oauth-agent").innerHTML=jh(d,null),e.querySelector("#oauth-projects").innerHTML=Ph(d),Gd(e,n)}),(r=e.querySelector("#oauth-agent"))==null||r.addEventListener("change",()=>Gd(e,n));let o=!1;const a=async d=>{if(!o){o=!0;try{const p=d?await h.approveOAuthRequest(t,QS(e)):await h.denyOAuthRequest(t);if(!FS(p.redirect)){Eo(e,"The app's return address isn't one a browser should be sent to.");return}i(p.redirect)}catch(p){if(o=!1,p&&p.status===404){Eo(e,"It has expired, was already answered, or belongs to someone else.");return}ZS(e,p&&p.message||"Something went wrong")}}};(l=e.querySelector("#oauth-consent-form"))==null||l.addEventListener("submit",d=>{d.preventDefault(),a(!0)}),(c=e.querySelector("#oauth-deny"))==null||c.addEventListener("click",()=>a(!1))}async function e0(e,t=i=>window.location.assign(i),n=()=>window.location.reload()){const i=US();GS(i),i.innerHTML='<div class="oauth-consent"><p>Loading…</p></div>';let s;try{s=await h.getOAuthRequest(e)}catch(o){o&&o.status===404?Eo(i,"It has expired, was already answered, or belongs to someone else."):o&&o.status===403&&o.detail&&o.detail.error_code==="web_login_required"?XS(i,n):o&&o.status===403?Eo(i,"Only a person signed in to Chaotic can approve an app."):Eo(i,o&&o.message||"Something went wrong");return}YS(i,s),JS(i,e,s,t)}const zd="/invite/",xo="/invite",Vd="chaotic.inviteToken",qh="invite-auth-notice";let Kd=null;const t0="This invitation is no longer valid.",n0={owner:"an owner",admin:"an admin",member:"a member"};function i0(e){if(!e||!e.startsWith(zd))return null;const t=e.slice(zd.length).replace(/\/$/,"");return/^[A-Za-z0-9_-]{16,128}$/.test(t)?t:null}function Nh(){const{pathname:e}=window.location,t=i0(e);if(t){Kd=t;try{sessionStorage.setItem(Vd,t)}catch{}return history.replaceState(null,"",xo),t}if(!Oh(e))return null;let n=null;try{n=sessionStorage.getItem(Vd)}catch{}const i=n||Kd;return i&&/^[A-Za-z0-9_-]{16,128}$/.test(i)?i:null}function Oh(e){return e===xo||e===`${xo}/`}function Hh(e){return Oh(e)||!!(e&&e.startsWith(zd))}function Wd(){Kd=null;try{sessionStorage.removeItem(Vd)}catch{}}function s0(e){const t=e||"",n=t.indexOf("@"),i=n===-1?"":t.slice(0,n),s=n===-1?"":t.slice(n+1);return!i||!s?"***":i.length===1?`***@${s}`:`${i[0]}***@${s}`}function o0(){let e=document.getElementById("invite-screen");return e||(e=document.createElement("div"),e.id="invite-screen",e.className="screen",(document.getElementById("app")||document.body).appendChild(e)),e}function Yd(e){document.querySelectorAll(".screen").forEach(t=>t.classList.add("hidden")),e.classList.remove("hidden")}function Fh(){const e=o0();return Ar(),Yd(e),e}function a0(){var e;(e=document.getElementById("invite-screen"))==null||e.classList.add("hidden"),Ar()}function Ar(){var e;(e=document.getElementById(qh))==null||e.remove()}function Qd(e){const t=e.invited_by_name?`<strong>${u(e.invited_by_name)}</strong> invited you to join`:"You have been invited to join",n=n0[e.role]||`a ${u(e.role)}`;return`
        <p class="invite-lead">${t}</p>
        <h1 class="invite-team">${u(e.team_name)}</h1>
        <p>on Chaotic, as ${n}.</p>
        <p class="invite-muted">Sent to <strong>${u(e.email_hint)}</strong>${r0(e)}</p>`}function r0(e){const t=new Date(e.expires_at);if(Number.isNaN(t.getTime()))return"";const n=t.toLocaleDateString(void 0,{year:"numeric",month:"long",day:"numeric"});return` · expires ${u(n)}`}const l0="Ask whoever invited you to send a new invitation.",c0="Reload the page to try again.";function Zd(e,t=t0,n=l0){e.innerHTML=`
        <div class="invite-page">
            <h1>${u(t)}</h1>
            <p class="invite-muted">${u(n)}</p>
            <div class="invite-actions">
                <a class="btn btn-secondary" href="/">Go to Chaotic</a>
            </div>
        </div>`}function d0(e){e.innerHTML=`
        <div class="invite-page">
            <h1>Open your invitation link again</h1>
            <p>This page doesn't have an invitation to show. Open the link in your
                invitation email again, all of it if it was split across lines.</p>
            <p class="invite-muted">If this happens each time you reload, your browser may be blocking
                site storage for Chaotic; open the link and accept without reloading.</p>
            <div class="invite-actions">
                <a class="btn btn-secondary" href="/">Go to Chaotic</a>
            </div>
        </div>`}function Uh(){window.location.pathname!==xo&&history.replaceState(null,"",xo),d0(Fh())}function u0(e,t){e.innerHTML=`
        <div class="invite-page">
            ${Qd(t)}
            <p>Sign in with that address to accept, or create an account with it.</p>
            <div class="invite-actions">
                <button type="button" id="invite-sign-up" class="btn btn-secondary">Create an account</button>
                <button type="button" id="invite-sign-in" class="btn btn-primary">Sign in to accept</button>
            </div>
        </div>`}function p0(e,t,n){const i=s0(n.email).toLowerCase()!==String(t.email_hint||"").toLowerCase(),s=`<p class="invite-muted">Signed in as <strong>${u(n.email)}</strong></p>`;if(i){e.innerHTML=`
            <div class="invite-page">
                ${Qd(t)}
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
            ${Qd(t)}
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
        </div>`}function m0(e){const t=new Date(e);return Number.isNaN(t.getTime())?"":t.toLocaleTimeString(void 0,{hour:"2-digit",minute:"2-digit"})}function f0(e,{onVerified:t,signOut:n}){const i=e.querySelector("#invite-verify"),s=e.querySelector("#invite-send-code"),o=e.querySelector("#invite-code-form"),a=e.querySelector("#invite-code"),r=e.querySelector("#invite-confirm-code"),l=e.querySelector("#invite-verify-status"),c=p=>{l.textContent=p,l.classList.remove("hidden")},d=()=>{var p;o.classList.remove("hidden"),(p=a.focus)==null||p.call(a)};s.addEventListener("click",async()=>{if(!s.disabled){s.disabled=!0;try{const p=await h.requestEmailVerification(),f=m0(p.expires_at);c(`We sent a code to ${p.email}${f?`; it works until ${f}`:""}.`),s.textContent="Send a new code",d()}catch(p){const f=p&&p.detail&&p.detail.error_code;if(p&&p.status===401){n();return}if(f==="email_already_verified"){t();return}c(p&&p.message||"Something went wrong"),p&&p.status===429&&d()}finally{s.disabled=!1}}}),o.addEventListener("submit",async p=>{var g;if(p.preventDefault(),r.disabled)return;const f=a.value.trim();if(f){r.disabled=!0;try{await h.confirmEmailVerification(f)}catch(b){r.disabled=!1;const w=b&&b.detail&&b.detail.error_code;b&&b.status===401?n():w==="email_already_verified"?t():(c(b&&b.message||"Something went wrong"),(g=a.select)==null||g.call(a));return}r.disabled=!1,i.classList.add("hidden"),t()}})}function g0(e,t){Ar();const n=document.querySelector("#auth-screen .auth-container");if(!n)return;const i=document.createElement("div");i.id=qh,i.className="invite-auth-notice",i.innerHTML=`
        <p>Sign in or create an account to join <strong>${u(e.team_name)}</strong>.
            Use the address the invitation was sent to: <strong>${u(e.email_hint)}</strong>.</p>
        <p><a href="#" id="invite-back">Back to the invitation</a></p>`,n.insertBefore(i,n.firstChild),i.querySelector("#invite-back").addEventListener("click",s=>{s.preventDefault(),Ar(),t()})}function Cr(e,t){const n=e.querySelector("#invite-error");n&&(n.textContent=t,n.classList.remove("hidden"))}async function h0(e,{user:t=null,showAuth:n,enterTeam:i,signOut:s}={}){var d,p;const o=Fh();o.innerHTML='<div class="invite-page"><p>Loading invitation…</p></div>';let a;try{a=await h.getInvitation(e)}catch(f){f&&f.status===404?(Wd(),Zd(o)):Zd(o,f&&f.message||"Something went wrong.",c0);return}if(!t){u0(o,a);const f=g=>{g0(a,()=>Yd(o)),n(g)};o.querySelector("#invite-sign-in").addEventListener("click",()=>f("login")),o.querySelector("#invite-sign-up").addEventListener("click",()=>f("signup"));return}p0(o,a,t),(d=o.querySelector("#invite-sign-out"))==null||d.addEventListener("click",()=>s());const r=o.querySelector("#invite-accept");if(!r)return;let l=!1;const c=async f=>{var b,w;if(l)return;l=!0,r.disabled=!0;let g;try{g=f===void 0?await h.acceptInvitation(e):await h.acceptInvitation(e,f)}catch(E){l=!1,r.disabled=!1;const k=E&&E.detail&&E.detail.error_code;if(f!==void 0&&(k==="invalid_verification_code"||k==="invitation_code_expired"||E&&E.status===429)){Cr(o,E&&E.message||"That code did not work."),(w=(b=o.querySelector("#invite-admin-code"))==null?void 0:b.select)==null||w.call(b);return}E&&E.status===401?s():E&&(E.status===404||E.status===400)?(Wd(),Zd(o)):E&&E.status===403&&E.detail&&E.detail.error_code==="email_unverified"?(Cr(o,"Verify your email address to continue."),o.querySelector("#invite-accept-actions").classList.add("hidden"),o.querySelector("#invite-verify").classList.remove("hidden")):E&&E.status===403?Cr(o,`This invitation is for a different email address. Only ${a.email_hint} can accept it.`):Cr(o,E&&E.message||"Something went wrong");return}Wd(),Gh(o,a);try{await i(g.team_id,a.team_name)}catch(E){console.error("Joined the team but could not open it:",E),Yd(o),Gh(o,a)}};r.addEventListener("click",()=>c()),(p=o.querySelector("#invite-admin-code-form"))==null||p.addEventListener("submit",f=>{f.preventDefault();const g=o.querySelector("#invite-admin-code").value.trim();g&&c(g)}),f0(o,{onVerified:()=>{o.querySelector("#invite-verify").classList.add("hidden"),o.querySelector("#invite-error").classList.add("hidden"),o.querySelector("#invite-accept-actions").classList.remove("hidden"),c()},signOut:s})}function Gh(e,t){e.innerHTML=`
        <div class="invite-page">
            <h1>You joined <span class="invite-team">${u(t.team_name)}</span></h1>
            <div class="invite-actions">
                <a class="btn btn-primary" href="/">Go to ${u(t.team_name)}</a>
            </div>
        </div>`}function Xd(e){return h0(e,{user:le(),showAuth:t=>{To(),t==="signup"?Yh():Wh()},enterTeam:async(t,n)=>{history.replaceState(null,"","/"),a0(),await si({teamId:t}),$(`You joined ${n}`,"success")},signOut:()=>{h.logout(),Dt(null),fi(null),Xd(e)}})}async function zh(){const e=Nh();if(e){await Xd(e);return}if(Hh(window.location.pathname)){Uh();return}To()}async function si({teamId:e,teamsRequest:t=null,snapshot:n=null}={}){var r,l;const i=HS(window.location.pathname);if(i){await e0(i);return}const s=Nh();if(s){await Xd(s);return}if(Hh(window.location.pathname)){Uh();return}E0(),xm(),Br(),k0();const o=!e&&((l=(r=n==null?void 0:n.teams)==null?void 0:r.find)==null?void 0:l.call(r,c=>c.id===n.teamId));if(o){await v0(n,o,t);return}await xr(t);const a=qd();if(a.length===0&&!DS()){Ch();return}a.length===0&&qn("my-issues");try{if(a.length>0){const c=e&&a.find(d=>d.id===e)||a[0];await Ir(c,!0)}}finally{Tm()}}async function v0(e,t,n){hh(e.teams);try{await Ir(t,!0,{seed:e})}finally{Tm()}Promise.resolve(n||xr().then(qd)).then(async i=>{var o;if(!Array.isArray(i))return;hh(i);const s=i.find(a=>a.id===t.id);if(!s){await y0(),window.location.reload();return}if(((o=A())==null?void 0:o.id)===s.id&&s.name!==A().name){fi(s);const a=document.getElementById("current-team-name");a&&(a.textContent=s.name)}},i=>console.error("Failed to refresh teams:",i))}const b0=2e3;let Xi=null,Vh=!1,Kh=!1;function y0(){return Kh=!0,clearTimeout(Xi),Xi=null,Rl()}function Jd(){if(clearTimeout(Xi),Xi=null,Kh)return Promise.resolve();const e=le(),t=A();return!(e!=null&&e.id)||!(t!=null&&t.id)||Mp(Al())!==e.id||pS()!==t.id?Promise.resolve():ew(e.id,{user:e,teams:qd(),teamId:t.id,projects:oe(),labels:Ul(),members:It(),agents:ht(),issues:Dk({maxQueries:3})})}function w0(){clearTimeout(Xi),Xi=setTimeout(Jd,b0)}function k0(){Vh||(Vh=!0,Sk(w0),document.addEventListener("visibilitychange",$0),window.addEventListener("pagehide",_0))}function $0(){document.visibilityState==="hidden"&&Jd()}function _0(){Jd()}let Ji=null,Io=null,St=null,Tt=null;function So(){Ji||(Ji=document.getElementById("auth-screen"),Io=document.getElementById("main-screen"),St=document.getElementById("login-form"),Tt=document.getElementById("signup-form"))}function To(){So(),Ji&&Ji.classList.remove("hidden"),Io&&Io.classList.add("hidden")}function E0(){So(),Ji&&Ji.classList.add("hidden"),Io&&Io.classList.remove("hidden")}function Wh(){So(),St&&St.classList.remove("hidden"),Tt&&Tt.classList.add("hidden")}function Yh(){So(),St&&St.classList.add("hidden"),Tt&&Tt.classList.remove("hidden")}async function x0(e){e.preventDefault();const t=document.getElementById("login-email").value,n=document.getElementById("login-password").value;try{await h.login(t,n),Dt(await h.getMe()),await si(),$("Welcome back!","success")}catch(i){I("log in",i)}return!1}async function I0(e){e.preventDefault();const t=document.getElementById("signup-name").value,n=document.getElementById("signup-email").value,i=document.getElementById("signup-password").value;try{await h.signup(t,n,i),await h.login(n,i),Dt(await h.getMe()),await si(),$("Account created successfully!","success")}catch(s){I("sign up",s)}return!1}function Qh(){h.logout(),Dt(null),fi(null),To(),$("Signed out","success")}function Zh(e){return typeof e=="string"&&(e.startsWith("https://")||/^data:image\/(?:png|jpeg|webp|gif);base64,/.test(e)||/^\/api\/avatars\/[0-9a-f]{64}$/.test(e))}function Br(){var i;const e=le();if(!e)return;const t=document.getElementById("user-name");if(t){t.textContent=e.name;const s=(i=t.parentElement)==null?void 0:i.querySelector(".badge-agent");s&&s.remove(),e.is_agent&&t.insertAdjacentHTML("afterend",qp(!0))}const n=document.getElementById("user-avatar");if(n){const s=e.avatar_url,o=s&&!Zh(s)&&(/^[a-z][a-z0-9+.-]*:[\\/]{2}/i.test(s)||/^data:/i.test(s)||/^[\\/]/.test(s))?null:s;o?Zh(o)?(n.className="avatar-small",n.innerHTML=`<img class="avatar-img" src="${m(o)}" alt="${m(e.name)}">`):(n.className="avatar-small avatar-emoji",n.textContent=o):(n.className="avatar-small",n.textContent=e.name.charAt(0).toUpperCase())}}function S0(){So();const e=St==null?void 0:St.querySelector("form");e&&e.addEventListener("submit",s=>x0(s));const t=Tt==null?void 0:Tt.querySelector("form");t&&t.addEventListener("submit",s=>I0(s));const n=St==null?void 0:St.querySelector(".auth-switch a");n&&n.addEventListener("click",s=>{s.preventDefault(),Yh()});const i=Tt==null?void 0:Tt.querySelector(".auth-switch a");i&&i.addEventListener("click",s=>{s.preventDefault(),Wh()})}let eu=[];async function tu(){try{eu=await h.getApiKeys(),T0()}catch(e){I("load API keys",e)}}function T0(){const e=document.getElementById("api-keys-list");if(e){if(eu.length===0){e.innerHTML=Y({icon:K.dashboard,heading:"No API keys yet",description:"Create one to get started"});return}e.innerHTML=eu.map(t=>`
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
    `).join("")}}function L0(){document.getElementById("modal-title").textContent="Create API Key",document.getElementById("modal-content").innerHTML=`
        <form data-action="create-api-key">
            <div class="form-group">
                <label for="api-key-name">Key Name</label>
                <input type="text" id="api-key-name" placeholder="e.g., CLI, CI/CD, Personal" required>
                <p class="form-help">A descriptive name to identify this key.</p>
            </div>
            <button type="submit" class="btn btn-primary">Create Key</button>
        </form>
    `,G()}async function A0(e){e.preventDefault();const t=document.getElementById("api-key-name").value.trim();try{const n=await h.createApiKey(t);H(),document.getElementById("modal-title").textContent="API Key Created",document.getElementById("modal-content").innerHTML=`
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
        `,G()}catch(n){I("create API key",n)}return!1}async function C0(){const e=document.getElementById("new-api-key").textContent;try{await navigator.clipboard.writeText(e),$("API key copied to clipboard","success")}catch{$("Failed to copy","error")}}async function B0(e,t){if(confirm(`Revoke API key "${t}"? This cannot be undone.`))try{await h.revokeApiKey(e),$("API key revoked","success"),await tu()}catch(n){I("revoke API key",n)}}se({"create-api-key":e=>{A0(e)},"copy-api-key":()=>{C0()},"dismiss-api-key-modal":()=>{H(),tu()},"revoke-api-key":(e,t)=>{B0(t.keyId,t.keyName)}});async function D0(e){const t=e.querySelector("#current-password").value,n=e.querySelector("#new-password").value,i=e.querySelector("#confirm-new-password").value;if(n!==i)return $("The new passwords do not match","error"),!1;const s=e.querySelector('button[type="submit"]');s&&(s.disabled=!0);try{return await h.changePassword(t,n),e.reset(),$("Password changed","success"),!0}catch(o){return I("change password",o),!1}finally{s&&(s.disabled=!1)}}se({"change-password":(e,t,n)=>{D0(n)}});let nu=[];async function Xh(){try{nu=await h.getConnections(),R0()}catch(e){I("load connected apps",e)}}function iu(e){const t=e.client||{};return t.name||t.client_id||"Unknown app"}function M0(e){const t=e.team_name||"a team";if(e.project_ids===null||e.project_ids===void 0)return`all of ${t}`;const n=e.project_ids.length;return`${n} project${n===1?"":"s"} in ${t}`}function R0(){const e=document.getElementById("connected-apps-list");if(e){if(nu.length===0){e.innerHTML=Y({icon:K.dashboard,heading:"No connected apps",description:"Apps you approve over OAuth, such as an MCP connector or Chaotic for Android, appear here."});return}e.innerHTML=nu.map(t=>t.acts_as==="person"?j0(t):`
        <div class="api-key-item connected-app-item">
            <div class="api-key-info">
                <div class="api-key-name">${u(iu(t))} ${Lr(t.client||{trust:"unverified"})}</div>
                <div class="api-key-meta">
                    <span>as ${u(t.agent?t.agent.name:"an agent")}</span>
                    <span>${u(M0(t))}</span>
                    <span>policy ${u(t.policy)}</span>
                    <span class="api-key-date">Connected ${Le(t.created_at)}</span>
                    ${t.last_used_at?`<span class="api-key-date">Last used ${Le(t.last_used_at)}</span>`:""}
                </div>
                ${t.client&&t.client.client_id!==t.client.name?`<div class="api-key-meta"><code>${u(t.client.client_id)}</code></div>`:""}
            </div>
            <button class="btn btn-danger-outline" data-action="revoke-connection" data-connection-id="${m(t.id)}" data-connection-name="${m(iu(t))}">Disconnect</button>
        </div>
    `).join("")}}function j0(e){const n=`${e.device_name||"A device"} · ${iu(e)}`;return`
        <div class="api-key-item connected-app-item connected-app-device">
            <div class="api-key-info">
                <div class="api-key-name">${u(n)} ${Lr(e.client||{trust:"unverified"})}</div>
                <div class="api-key-meta">
                    <span>as you</span>
                    <span>every team you belong to</span>
                    <span class="api-key-date">Signed in ${Le(e.created_at)}</span>
                    ${e.last_used_at?`<span class="api-key-date">Last used ${Le(e.last_used_at)}</span>`:""}
                </div>
            </div>
            <button class="btn btn-danger-outline" data-action="revoke-connection" data-connection-id="${m(e.id)}" data-connection-name="${m(n)}">Sign out</button>
        </div>
    `}async function Jh(e,t){if(confirm(`Disconnect "${t}"? It stops working on its next request and has to be approved again to reconnect.`))try{await h.revokeConnection(e),$("App disconnected","success"),await Xh()}catch(n){I("disconnect app",n)}}se({"revoke-connection":(e,t)=>{Jh(t.connectionId,t.connectionName)}});let su=[];async function ev(){try{su=await h.getPushDevices(),P0()}catch(e){I("load push devices",e)}}const tv={expired:"Paused: its sign-in expired. Open the app to resume.",needs_reregistration:"Paused: the server key changed. Open the app to resume."};function nv(e){return e.label||e.platform||"Unnamed device"}function P0(){const e=document.getElementById("push-devices-list");if(e){if(su.length===0){e.innerHTML=Y({icon:K.dashboard,heading:"No devices",description:"Phones you turn on notifications for in the Chaotic app appear here."});return}e.innerHTML=su.map(t=>`
        <div class="api-key-item push-device-item">
            <div class="api-key-info">
                <div class="api-key-name">${u(nv(t))}</div>
                <div class="api-key-meta">
                    ${t.platform&&t.label?`<span>${u(t.platform)}</span>`:""}
                    <span>via ${u(t.endpoint_host)}</span>
                    <span class="api-key-date">Added ${Le(t.created_at)}</span>
                    ${t.last_success_at?`<span class="api-key-date">Last notified ${Le(t.last_success_at)}</span>`:""}
                    ${t.failure_count?`<span>${u(String(t.failure_count))} failed deliveries</span>`:""}
                    ${tv[t.status]?`<span class="push-device-status">${u(tv[t.status])}</span>`:""}
                </div>
            </div>
            <button class="btn btn-danger-outline" data-action="remove-push-device" data-installation-id="${m(t.installation_id)}" data-device-name="${m(nv(t))}">Remove</button>
        </div>
    `).join("")}}async function q0(e,t){if(confirm(`Stop sending notifications to "${t}"? The app registers again the next time it starts while signed in.`))try{await h.deletePushDevice(e),$("Device removed","success"),await ev()}catch(n){I("remove push device",n)}}se({"remove-push-device":(e,t)=>{q0(t.installationId,t.deviceName)}});let Dr=!1,rn=0,Tn=[],Mr=[];function N0(e){Mr=e,Tn=[...e]}function Ln(){return Dr}function O0(){if(Dr)return;Dr=!0,rn=0,Tn=[...Mr];const e=document.createElement("div");e.id="command-palette-overlay",e.className="command-palette-overlay",e.onclick=n=>{n.target===e&&Rr()},e.innerHTML=`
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
    `,document.body.appendChild(e);const t=e.querySelector(".command-input");t.addEventListener("input",n=>H0(n.target.value)),t.addEventListener("keydown",U0),e.addEventListener("mouseover",n=>{const i=n.target.closest('[data-action="execute-command"]');i&&F0(Number(i.dataset.commandIndex))}),Lo(),requestAnimationFrame(()=>t.focus())}function Rr(){Dr=!1;const e=document.getElementById("command-palette-overlay");e&&e.remove()}function H0(e){const t=e.toLowerCase().trim();t?Tn=Mr.filter(n=>n.title.toLowerCase().includes(t)||n.subtitle.toLowerCase().includes(t)||n.category.toLowerCase().includes(t)):Tn=[...Mr],rn=0,Lo()}function Lo(){const e=document.getElementById("command-results");if(!e)return;if(Tn.length===0){e.innerHTML='<div class="command-empty">No commands found</div>';return}const t={};Tn.forEach(o=>{t[o.category]||(t[o.category]=[]),t[o.category].push(o)});let n="",i=0;for(const[o,a]of Object.entries(t)){n+=`<div class="command-group">
            <div class="command-group-title">${o}</div>`;for(const r of a)n+=`
                <div class="command-item ${i===rn?"selected":""}"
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
            `,i++;n+="</div>"}e.innerHTML=n;const s=e.querySelector(".command-item.selected");s&&s.scrollIntoView&&s.scrollIntoView({block:"nearest"})}function F0(e){rn=e,Lo()}function iv(e){const t=Tn[e];t&&(Rr(),t.action())}function U0(e){switch(e.key){case"ArrowDown":e.preventDefault(),rn=Math.min(rn+1,Tn.length-1),Lo();break;case"ArrowUp":e.preventDefault(),rn=Math.max(rn-1,0),Lo();break;case"Enter":e.preventDefault(),iv(rn);break;case"Escape":e.preventDefault(),Rr();break}}se({"execute-command":(e,t)=>{iv(Number(t.commandIndex))}});const ou=new Map;function G0(e,t){ou.set(e,t)}function z0(e){var n;const t=ou.has(e)&&document.getElementById(ou.get(e));return t?(t.focus(),(n=t.select)==null||n.call(t),!0):!1}const V0=[{title:"Navigation",shortcuts:[{key:"m",description:"Home"},{key:"i",description:"Issues"},{key:"b",description:"Issues as a board"},{key:"p",description:"Switch project"},{key:"g p",description:"Projects"},{key:"g s",description:"Sprints"},{key:"g d",description:"Documents"},{key:"g e",description:"Epics"},{key:"g r",description:"Rituals (in Project settings)"},{key:"g a",description:"Approvals"},{key:"g w",description:"Inbox"},{key:"g t",description:"People"},{key:"g ,",description:"Settings"}]},{title:"Actions",shortcuts:[{key:"⌘K",description:"Command palette"},{key:"/",description:"Filter this screen, or search issues"},{key:"c",description:"Create new item"},{key:"?",description:"Show shortcuts"},{key:"Esc",description:"Close modal / dropdown"}]},{title:"Issue List",shortcuts:[{key:"j / k",description:"Navigate list"},{key:"Enter",description:"Open selected issue"},{key:"e",description:"Edit selected issue"},{key:"s",description:"Change status"},{key:"p",description:"Change priority"},{key:"a",description:"Change assignee"}]},{title:"Issue Detail",shortcuts:[{key:"c",description:"Focus comment box"},{key:"d",description:"Edit description"},{key:"j / k",description:"Next / previous issue"},{key:"← / →",description:"Previous / next issue"},{key:"s",description:"Status"},{key:"p",description:"Priority"},{key:"a",description:"Assignee"},{key:"l",description:"Labels"},{key:"e",description:"Estimate"},{key:"t",description:"Type"},{key:"⌘⇧.",description:"Quote selection into comment"}]},{title:"Documents",shortcuts:[{key:"j / k",description:"Navigate list"},{key:"Enter",description:"Open selected document"},{key:"e",description:"Edit selected document"}]},{title:"Document Detail",shortcuts:[{key:"← / →",description:"Previous / next document"},{key:"⌘⇧.",description:"Quote selection into comment"}]},{title:"Board",shortcuts:[{key:"j / k",description:"Navigate cards"},{key:"Enter",description:"Open selected card"}]},{title:"Inbox",shortcuts:[{key:"j / k",description:"Navigate entries"},{key:"Enter",description:"Open selected entry (marks it read)"}]},{title:"General",shortcuts:[{key:"⌘Enter",description:"Submit form / comment"}]}];function K0(e){return`<div class="shortcut-row">
        <span class="shortcut-description">${u(e.description)}</span>
        <span class="shortcut-keys">${e.key.split(" / ").map(t=>`<kbd class="kbd-hint">${u(t.trim())}</kbd>`).join('<span class="shortcut-separator">/</span>')}</span>
    </div>`}function W0(e){return`<div class="shortcut-group">
        <h4 class="shortcut-group-title">${u(e.title)}</h4>
        ${e.shortcuts.map(K0).join("")}
    </div>`}function sv(){document.getElementById("modal-title").textContent="Keyboard Shortcuts",document.getElementById("modal-content").innerHTML=`
        <div class="shortcuts-help">
            ${V0.map(W0).join("")}
        </div>
    `,G()}const jr=100,au="status!=done,canceled",Y0=["created","updated","priority","status","title","estimate"];function Ae(e){return e==null?"":u(String(e))}function ov(e,t,n){return`<a href="/issue/${encodeURIComponent(e)}" data-action="navigate-issue" data-issue-id="${m(t)}">${Ae(n)}</a>`}function av(e,t){var n;return e[`${t}_name`]||((n=e[t])==null?void 0:n.name)||""}const ru=[{id:"identifier",label:"ID",fixed:!0,render:e=>ov(e.identifier,e.id,e.identifier)},{id:"title",label:"Title",fixed:!0,render:e=>ov(e.identifier,e.id,e.title)},{id:"status",label:"Status",render:e=>Ae(Ke(e.status))},{id:"priority",label:"Priority",render:e=>Ae(qe(e.priority))},{id:"type",label:"Type",render:e=>Ae(nt(e.issue_type))},{id:"assignee",label:"Assignee",render:e=>Ae(av(e,"assignee"))},{id:"creator",label:"Creator",render:e=>Ae(av(e,"creator"))},{id:"project",label:"Project",render:e=>Ae(e.project_key)},{id:"sprint",label:"Sprint",render:e=>Ae(e.sprint_name)},{id:"labels",label:"Labels",render:e=>(e.labels||[]).map(t=>{const n=re(t.color);return`<span class="issue-label" style="background: ${n}20; color: ${n}">${Ae(t.name)}</span>`}).join(" ")},{id:"estimate",label:"Estimate",render:e=>Ae(e.estimate)},{id:"parent",label:"Parent",render:e=>e.parent_identifier?`<a href="/issue/${encodeURIComponent(e.parent_identifier)}" data-action="navigate-issue" data-issue-id="${m(e.parent_id)}">${Ae(e.parent_identifier)}</a>`:""},{id:"created",label:"Created",render:e=>Ae(Le(e.created_at))},{id:"updated",label:"Updated",render:e=>Ae(Le(e.updated_at))},{id:"completed",label:"Completed",render:e=>Ae(Le(e.completed_at))},{id:"due",label:"Due",render:e=>Ae(Le(e.due_date))}],Pr=Object.fromEntries(ru.map(e=>[e.id,e])),Q0=ru.filter(e=>e.fixed).map(e=>e.id),lu=["identifier","title","status","priority","assignee","updated"];function cu(e){const t=new Set,n=[];for(const s of e||[]){const o=String(s).trim();!Pr[o]||t.has(o)||(t.add(o),n.push(o))}return n.length===0?[...lu]:[...Q0.filter(s=>!t.has(s)),...n]}function Z0(e,t){return e.length===t.length&&e.every((n,i)=>n===t[i])}function X0(e){const t=new URLSearchParams(e||""),n=parseInt(t.get("page")||"1",10);return{projectId:t.get("project")||null,teamScope:t.get("scope")==="team",where:t.has("where")?t.get("where"):null,order:t.get("order")||null,cols:t.has("cols")?cu(t.get("cols").split(",")):[...lu],group:t.get("group")||null,view:t.get("view")||null,page:Number.isSafeInteger(n)&&n>=1?n:1}}function J0(e){const t=new URLSearchParams;e.teamScope?t.set("scope","team"):e.projectId&&t.set("project",e.projectId),e.where!==null&&e.where!==void 0&&t.set("where",e.where),e.order&&t.set("order",e.order),e.cols&&!Z0(e.cols,lu)&&t.set("cols",e.cols.join(",")),e.group&&t.set("group",e.group),e.view&&t.set("view",e.view),e.page&&e.page>1&&t.set("page",String(e.page));const n=t.toString();return n?`/query?${n}`:"/query"}function e1(e){return`'${String(e).replace(/'/g,"'\\''")}'`}function t1({where:e,order:t,teamScope:n,projectKey:i=null,limit:s=jr,skip:o=0}){const a=["chaotic","issue","list"];let r=e||"",l=null;n||i?(a.push("--all-projects"),n||(r=r?`project=${i} (${r})`:`project=${i}`)):l="Runs in your CLI's current project.",a.push("--where",e1(r));const c=(t||"").split(",").map(d=>d.trim()).filter(Boolean);if(c.length>0){const d=c[0],p=d.startsWith("-"),f=d.replace(/^[-+]/,"");let g=null;Y0.includes(f)?(a.push("--sort",f,"--order",p?"desc":"asc"),c.length>1&&(g=`The CLI sorts by one field; only "${d}" was copied.`)):g=`The CLI cannot sort by "${f}"; the order was not copied.`,g&&(l=l?`${l} ${g}`:g)}return a.push("--limit",String(s)),o>0&&a.push("--skip",String(o)),{command:a.join(" "),warning:l}}function n1(e){if(!e)return"The query failed.";if(Array.isArray(e.detail)){const t=e.detail.map(n=>n&&typeof n.msg=="string"?n.msg:"").filter(Boolean);if(t.length)return t.join("; ")}return e.message||"The query failed."}function i1(e,t){const n=cu(t).map(o=>Pr[o]),i=n.map(o=>`<th data-col="${m(o.id)}">${Ae(o.label)}</th>`).join(""),s=e.map(o=>`<tr class="query-row" data-issue-id="${m(o.id)}">${n.map(a=>`<td class="query-col-${m(a.id)}">${a.render(o)}</td>`).join("")}</tr>`).join("");return`<table class="query-table"><thead><tr>${i}</tr></thead><tbody>${s}</tbody></table>`}function s1(e,t,n){const i=e===1?"issue":"issues";if(e===0)return'<span class="query-total">0 issues</span>';const s=t>0,o=t+n<e;return`<span class="query-total">${n===0?`${e} ${i}`:`${t+1}–${t+n} of ${e} ${i}`}</span>
        <button type="button" class="btn btn-secondary btn-small" data-query-page="-1"${s?"":" disabled"}>Previous</button>
        <button type="button" class="btn btn-secondary btn-small" data-query-page="1"${o?"":" disabled"}>Next</button>`}let q=null,du=null,rt=null,uu=0,es=!1,rv=!1;function ge(e){return document.getElementById(e)}function lv(e){return{projectId:e.projectId,teamScope:e.teamScope,where:e.where,order:e.order,page:e.page}}function cv(e){const t=J0({...du,cols:q.cols,group:q.group,view:q.view}),n=window.location.pathname+window.location.search;e==="push"&&t!==n?history.pushState({view:"query"},"",t):history.replaceState({view:"query"},"",t)}function pu(){q&&js(q.teamScope?null:q.projectId)}function o1(){q&&(!q.teamScope&&q.projectId!==Q()?$t(q.projectId):pu())}function a1(){const e=ge("query-columns-menu");e&&(e.innerHTML=ru.map(t=>`
        <label class="query-column-option">
            <input type="checkbox" value="${m(t.id)}"${q.cols.includes(t.id)?" checked":""}${t.fixed?" disabled":""}>
            ${Ae(t.label)}
        </label>`).join(""))}function qr(e){const t=ge("query-error");t&&(e?(t.innerHTML=`<strong>Query error:</strong> ${Ae(e)}`,t.classList.remove("hidden")):(t.innerHTML="",t.classList.add("hidden")))}function dv(e){const t=ge("query-notice");t&&(t.textContent=e||"",t.classList.toggle("hidden",!e))}function mu(e){var t;(t=ge("query-pager"))==null||t.querySelectorAll("button[data-query-page]").forEach(n=>{e?n.disabled=!0:n.dataset.enabled==="true"&&(n.disabled=!1)})}function Ao(){const e=ge("query-results"),t=ge("query-pager");if(!e)return;if(!rt){e.innerHTML="",t&&(t.innerHTML="");return}const{issues:n,total:i,skip:s}=rt;n.length===0?e.innerHTML=`<div class="empty-state">${i>0?"No issues on this page.":"No issues match this query."}</div>`:e.innerHTML=i1(n,q.cols),t&&(t.innerHTML=s1(i,s,n.length),t.querySelectorAll("button[data-query-page]").forEach(o=>{o.dataset.enabled=String(!o.disabled)}),es&&mu(!0))}async function Nr(e="replace",{onSuccess:t=null,onFailure:n=null}={}){if(!q)return;const i=A(),s=q.teamScope?{teamId:i==null?void 0:i.id}:{projectId:q.projectId};if(!s.teamId&&!s.projectId){rt=null,Ao(),qr(q.teamScope?"Select a team first.":"Select a project.");return}const o=++uu,a=q.where===null?au:q.where,r=ge("query-results");es=!0,r&&r.classList.add("loading"),mu(!0);const l=()=>o===uu&&C()==="query";try{const c=await h.queryIssues({...s,where:a,order:q.order,skip:(q.page-1)*jr,limit:jr});if(!l())return;q.where=c.where,q.order=c.order||null,du=lv(q),rt={issues:c.issues||[],total:c.total,skip:c.skip};const d=ge("query-where");d&&d.value.trim()===a.trim()&&(d.value=c.where),qr(null),es=!1,Ao(),cv(e),t&&t()}catch(c){if(!l())return;es=!1,n?n():rt=null,Ao(),qr(n1(c))}finally{o===uu&&(es=!1,r&&r.classList.remove("loading"),mu(!1))}}function uv(){if(!q)return;const e=ge("query-where");return q.where=e?e.value.trim():"",q.page=1,Nr("push")}function r1(e){if(!q)return;const t={teamScope:q.teamScope,projectId:q.projectId,page:q.page};return q.teamScope=!e,e&&(q.projectId=e),q.page=1,dv(null),Nr("push",{onSuccess:()=>{e?$t(e):rm(),pu()},onFailure:()=>{Object.assign(q,t),pu()}})}function l1(e,t){if(!q||!Pr[e]||Pr[e].fixed)return;const n=q.cols.filter(i=>i!==e);q.cols=cu(t?[...n,e]:n),Ao(),cv("replace")}function c1(e){if(!q||!rt||es)return;const t=q.page+e;if(t<1||e>0&&rt.skip+rt.issues.length>=rt.total)return;const n={page:q.page,result:rt};return q.page=t,Nr("push",{onFailure:()=>{q.page=n.page,rt=n.result}})}async function d1(){if(!q)return null;const e=ge("query-where"),t=e?e.value.trim():q.where??au,n=q.teamScope?null:oe().find(a=>a.id===q.projectId),{command:i,warning:s}=t1({where:t,order:q.order,teamScope:q.teamScope,projectKey:(n==null?void 0:n.key)||null,limit:jr,skip:rt?rt.skip:0}),o=ge("query-cli-preview");try{await navigator.clipboard.writeText(i),$(s?`Copied. ${s}`:"Copied CLI command",s?"warning":"success"),o&&o.classList.add("hidden")}catch{o&&(o.textContent=i,o.classList.remove("hidden")),$("Could not copy; the command is shown below the box","warning")}return i}function u1(){var e,t,n,i,s,o;rv||(rv=!0,(e=ge("query-where"))==null||e.addEventListener("keydown",a=>{a.key==="Enter"&&!a.shiftKey&&!a.isComposing&&(a.preventDefault(),uv())}),(t=ge("query-run-btn"))==null||t.addEventListener("click",()=>uv()),(n=ge("query-copy-cli-btn"))==null||n.addEventListener("click",()=>d1()),(i=ge("query-columns-btn"))==null||i.addEventListener("click",a=>{a.stopPropagation();const r=ge("query-columns-menu");if(!r)return;const l=r.classList.toggle("hidden")===!1;a.currentTarget.setAttribute("aria-expanded",String(l))}),(s=ge("query-columns-menu"))==null||s.addEventListener("change",a=>{a.target.matches('input[type="checkbox"]')&&l1(a.target.value,a.target.checked)}),(o=ge("query-pager"))==null||o.addEventListener("click",a=>{const r=a.target.closest("button[data-query-page]");!r||r.disabled||c1(Number(r.dataset.queryPage))}),document.addEventListener("click",a=>{var l;const r=ge("query-columns-menu");r&&!r.classList.contains("hidden")&&!a.target.closest("#query-columns-picker")&&(r.classList.add("hidden"),(l=ge("query-columns-btn"))==null||l.setAttribute("aria-expanded","false"))}))}function p1(){var s,o;u1();const e=X0(window.location.search),t=oe();let n=null;if(!e.teamScope){const a=r=>r&&t.some(l=>l.id===r);if(!a(e.projectId)){const r=e.projectId;e.projectId=a(Q())?Q():null,r&&(n=e.projectId?"The project in this link is not available to you; showing your current project.":"The project in this link is not available to you; showing all projects.")}e.projectId||(e.teamScope=!0)}q=e,du=lv(q),rt=null;const i=ge("query-where");return i&&(i.value=q.where===null?au:q.where),(s=ge("query-cli-preview"))==null||s.classList.add("hidden"),(o=ge("query-columns-menu"))==null||o.classList.add("hidden"),o1(),a1(),qr(null),dv(n),Ao(),Nr("replace")}let ts=[];function m1(){return ts}mt(e=>{e==="currentProject"&&C()==="epics"&&An()});let fu=0;const ns=new Set(["done","canceled"]),gu={open:"Open",in_progress:"In progress",all_done:"All sub-issues done",needs_you:"Approvals",shipped:"Closed",all:"All"};let ln="open",Co="",Bo=new Set;G0("epics","epics-filter");function pv(e,t){var i;return t?[e.title,e.identifier,(i=e.owner)==null?void 0:i.name,...(e.in_flight||[]).map(s=>s.title)].filter(Boolean).join(`
`).toLowerCase().includes(t):!0}async function An({fromMemory:e=!1}={}){var o;Bs(-1);const t=document.getElementById("epics-list");if(!t)return;const n=++fu;t._epicProgress=null,wv(t);const i=gc(),s=e?Ca("epics",i):void 0;s?mv(s,t):t.innerHTML=Array(4).fill(0).map(()=>`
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
        `).join("");try{if(!((o=A())!=null&&o.id)){ts=[],t.innerHTML=Y({icon:K.projects,heading:"Select a team",description:"Choose a team to view its epics"});return}const a=Q(),r=a?await h.getProjectEpicProgress(a):await h.getTeamEpicProgress(A().id);if(n!==fu||(ki("epics",i,r),s&&Ba(s,r)))return;mv(r,t)}catch(a){if(n!==fu)return;ts=[],t.innerHTML=Y({icon:K.epics,heading:"Failed to load epics",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-epics"},variant:"error"}),I("load epics",a)}}function mv(e,t){var n;if(!((n=e==null?void 0:e.epics)!=null&&n.length)){ts=[],t.innerHTML=Y({icon:K.epics,heading:"No epics found",description:"Epics help you organize related issues into larger goals",cta:{label:"Create epic",action:"showCreateEpicModal"}});return}Hr(e,t)}function Do(e,t){return`${e} ${t}${e===1?"":"s"}`}function f1(e,t){return t<=0?"-":e>=t?"100%":`${Math.floor(e/t*100)}%`}function hu(e){const t=e?new Date(e).getTime():NaN;return Number.isNaN(t)?0:t}function g1(e){const t=Ne(e);return t?/ago$|^just now$|future/.test(t)?t:`on ${t}`:""}function fv(e){if(!e||e.length===0)return'<span class="epic-sprint-strip" aria-hidden="true"></span>';const t=Math.max(1,...e.map(i=>i.points||0));return`<span class="epic-sprint-strip" aria-label="Points closed per sprint, oldest first">${e.map(i=>{const s=i.points?Math.max(15,Math.round(i.points/t*100)):0,o=`${i.name}${i.status==="active"?" (current)":""}: ${Do(i.closed||0,"issue")} closed, ${i.points||0} pts`;return`<span class="epic-sprint-tick${i.status==="active"?" epic-sprint-current":""}" title="${m(o)}"><span class="epic-sprint-fill" style="height: ${s}%"></span></span>`}).join("")}</span>`}const gv=[["in_progress","in progress"],["in_review","in review"],["todo","todo"],["backlog","backlog"]];function hv(e){const n={...e.epic.children||{}};let i=hu(e.epic.last_activity_at),s=(e.epic.awaiting_human||[]).length;for(const o of e.subs){const a=hv(o),r=o.epic.status;Or(a.children)>0&&n[r]>0&&(n[r]-=1,n.total=(n.total||0)-1);for(const l of["total","backlog","todo","in_progress","in_review","done","canceled"])n[l]=(n[l]||0)+(a.children[l]||0);i=Math.max(i,a.last),s+=a.asks}return e.rolled={children:n,last:i,asks:s},e.rolled}function Or(e){return(e.total||0)-(e.canceled||0)}function vv(e){return(e.backlog||0)+(e.todo||0)+(e.in_progress||0)+(e.in_review||0)}function bv(e){const t=e.rolled.children;return!ns.has(e.epic.status)&&Or(t)>0&&vv(t)===0&&e.subs.every(n=>ns.has(n.epic.status))}const vu={open:e=>!ns.has(e.epic.status),in_progress:e=>!ns.has(e.epic.status)&&(e.rolled.children.in_progress||0)+(e.rolled.children.in_review||0)>0,all_done:bv,needs_you:e=>e.rolled.asks>0,shipped:e=>ns.has(e.epic.status),all:()=>!0};function yv(e,t=gv.slice(0,2)){const n=t.filter(([i])=>e[i]>0).map(([i,s])=>`${e[i]} ${s}`);return n.length?n.join(" · "):""}function h1(e){return(e.in_flight||[]).map(t=>`${t.assignee?t.assignee.name:"Unassigned"}: ${t.title}`).join(`
`)}function v1(e){const t=Or(e);if(t<=0)return'<span class="meter-label">No sub-issues</span>';const n=e.done||0,i=`${f1(n,t)} done: ${n} of ${t}`+(e.canceled?`, ${e.canceled} canceled`:"")+(vv(e)?`
${yv(e,gv)}`:"");return`
        <div class="meter" title="${m(i)}"><div class="meter-fill" style="width: ${Math.round(n/t*100)}%"></div></div>
        <span class="meter-label">${n} of ${t}</span>`}function b1(e,{grouped:t,depth:n,shownSubs:i}){const s=e.epic,{children:o,last:a,asks:r}=e.rolled,l=ns.has(s.status),c=s.status_pinned&&!l?' <span class="epic-status-pinned-mark" title="Status set by hand, so it no longer follows its sub-issues">✎<span class="sr-only"> (status set by hand)</span></span>':"",d=s.status==="canceled"?' <span class="epic-canceled-tag">Canceled</span>':"",p=t?`<span class="epic-project-key">${u(s.project_key)}</span> `:"",f=s.owner?Pt(s.owner.id)||s.owner:null,g=`<span class="epic-assignee" title="${m(f?_t(f):"Unassigned")}">${f?kt(f,"avatar-small"):'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>'}</span>`,b=Or(o)<=0,w=[];if(l)w.push(s.completed_at?`Closed ${u(g1(s.completed_at))}`:"Closed");else if(!bv(e)){const _=yv(o),L=h1(s);_?w.push(L?`<span title="${m(L)}">${_}</span>`:_):b&&w.push("No sub-issues yet")}r&&w.push(`<span class="epic-needs-you">${Do(r,"approval")}</span>`);const E=Bo.has(s.id),k=i?`<button type="button" class="epic-subs-toggle" data-epic-toggle-subs="${m(s.id)}" aria-expanded="${E}" aria-label="${E?"Hide":"Show"} ${m(Do(i,"sub-epic"))}" title="${m(Do(i,"sub-epic"))}">${E?"▾":"▸"}</button> `:"",y=a?`${s.identifier} · updated ${Ne(new Date(a).toISOString())}`:s.identifier;return`
        <div class="list-row-2line epic-row${l?" epic-row-closed":""}${b?" epic-row-empty":""}${n?" epic-row-sub":""}" data-identifier="${m(s.identifier)}" title="${m(y)}" style="--epic-depth: ${n}">
            <span class="epic-spark">${fv(s.sprints)}</span>
            <span class="list-row-title">${k}${p}${u(s.title)}${c}${d}</span>
            <span class="list-row-sub">${w.join(" · ")}</span>
            <span class="list-row-right">${v1(o)}${g}</span>
        </div>`}function Hr(e,t){const n=(e==null?void 0:e.epics)||[],i=(e==null?void 0:e.untracked)||[],s=new Set([...n.map(y=>y.project_key),...i.map(y=>y.project_key)]).size>1,o=new Map(n.map(y=>[y.id,{epic:y,subs:[],parent:null}]));for(const y of o.values()){const _=y.epic.parent_epic_id&&o.get(y.epic.parent_epic_id);_&&_!==y&&(y.parent=_,_.subs.push(y))}for(const y of o.values())y.parent&&!y1(y)&&(y.parent=null);for(const y of o.values())y.subs=[];for(const y of o.values())y.parent&&y.parent.subs.push(y);[...o.values()].filter(y=>!y.parent).forEach(hv);const a=vu[ln]||vu.open,r=y=>a(y)&&pv(y.epic,Co),l=ln==="shipped"?(y,_)=>hu(_.epic.completed_at||_.epic.last_activity_at)-hu(y.epic.completed_at||y.epic.last_activity_at):(y,_)=>_.rolled.last-y.rolled.last,c=y=>{for(let _=y.parent;_;_=_.parent)if(r(_))return _;return null},d=[...o.values()].filter(r),p=new Map,f=[];for(const y of d){const _=c(y);_?(p.has(_)||p.set(_,[]),p.get(_).push(y)):f.push(y)}const g=[],b=(y,_)=>{const L=(p.get(y)||[]).sort(l);g.push(b1(y,{grouped:s,depth:_,shownSubs:L.length})),ts.push(y.epic),L.length&&Bo.has(y.epic.id)&&L.forEach(O=>b(O,_+1))};ts=[],f.sort(l).forEach(y=>b(y,0));const w=Object.entries(gu).map(([y,_])=>{const L=[...o.values()].filter(O=>vu[y](O)&&pv(O.epic,Co)).length;return`<button type="button" class="segmented-btn${y===ln?" active":""}" data-epics-filter="${y}" aria-pressed="${y===ln}">${_} <span class="segmented-count">${L}</span></button>`}).join(""),E=i.filter(y=>y.open),k=E.length&&ln!=="shipped"?`<p class="epic-untracked-note">${E.map(y=>`${s?`${u(y.project_key)}: `:""}${Do(y.open,"open issue")}`).join(", ")} in no epic.</p>`:"";t.innerHTML=`
        <div class="epic-sections">
            <div class="segmented epic-filter" role="group" aria-label="Show">${w}</div>
            <section class="epic-section epic-section-list">
                ${g.length?`<div class="epic-section-rows">${g.join("")}</div>`:`<p class="epic-filter-empty">${Co?`No epics in ${u(gu[ln])} match “${u(Co)}”.`:`No epics in ${u(gu[ln])}.`}</p>`}
            </section>
            ${k}
        </div>
    `,t._epicProgress=e,wv(t),t._epicClickHandler||(t._epicClickHandler=y=>{const _=y.target.closest("[data-epics-filter]");if(_){if(_.dataset.epicsFilter===ln)return;ln=_.dataset.epicsFilter,Bs(-1),Hr(t._epicProgress,t);return}const L=y.target.closest("[data-epic-toggle-subs]");if(L){const F=L.dataset.epicToggleSubs;Bo.has(F)?Bo.delete(F):Bo.add(F),Bs(-1),Hr(t._epicProgress,t);return}const O=y.target.closest(".epic-row");O&&O.dataset.identifier&&Im(O.dataset.identifier)},t.addEventListener("click",t._epicClickHandler))}function wv(e){const t=document.getElementById("epics-filter");t&&!t._epicFilterHandler&&(t._epicFilterHandler=()=>{Co=t.value.trim().toLowerCase(),e._epicProgress&&(Bs(-1),Hr(e._epicProgress,e))},t.addEventListener("input",t._epicFilterHandler),t.addEventListener("keydown",n=>{n.key==="Enter"&&(n.preventDefault(),t.blur())}))}function y1(e){const t=new Set;for(let n=e;n;n=n.parent){if(t.has(n))return!1;t.add(n)}return!0}function w1(){const e=Q(),t=oe().map(n=>`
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
    `,G(),document.getElementById("create-epic-form").addEventListener("submit",k1),document.getElementById("create-epic-title").focus()}async function k1(e){e.preventDefault();const t=document.getElementById("create-epic-project").value,n=document.getElementById("create-epic-title").value.trim(),i=document.getElementById("create-epic-description").value.trim();if(!t){$("Please select a project","error");return}if(!n){$("Please enter a title","error");return}try{const s=await h.createIssue(t,{title:n,description:i||null,issue_type:"epic"});H(),$(`Created epic ${s.identifier}`,"success"),An()}catch(s){I("create epic",s)}}async function kv(e){try{let t;if(e.includes("-")?t=await h.getIssueByIdentifier(e):t=await h.getIssue(e),t){if(t.issue_type!=="epic"){ue(t.id,!1);return}await Mo(t.id,!1)}else N("epics",!1)}catch{N("epics",!1)}}async function Mo(e,t=!0,{focus:n=null}={}){var i;try{t&&Xt();const s=await h.getIssue(e);if(s.issue_type!=="epic"){ue(e,t);return}const{overview:o,progress:a,inbox:r}=await $v(s);t&&history.pushState({epicId:e,view:C()},"",`/epic/${s.identifier}`),document.querySelectorAll(".view").forEach(d=>d.classList.add("hidden"));const l=document.getElementById("epic-detail-view");l.classList.remove("hidden");const c={epic:s,overview:o,progress:a,inbox:r||[]};l._epicState=c,Fr(l),Ev(l,c),L1(l),n&&((i=document.getElementById(n))==null||i.scrollIntoView({block:"start"}))}catch(s){I("load epic",s)}}async function $v(e){var o;const t=(o=A())==null?void 0:o.id,[n,i,s]=await Promise.all([h.getEpicOverview(e.id),h.getProjectEpicProgress(e.project_id).catch(()=>null),t?h.getInbox(t,{kinds:Sv,includeArchived:!0,limit:200}).catch(()=>[]):Promise.resolve([])]);return{overview:n,progress:i,inbox:s}}function oi(){const e=document.getElementById("epic-detail-view"),t=e==null?void 0:e._epicState;if(!e||e.classList.contains("hidden")||!t)return null;const n=new Set([t.epic.id]);for(const s of t.overview.tickets||[])n.add(s.id);for(const s of t.overview.issues||[])n.add(s.id);const i=new Set((t.overview.documents||[]).map(s=>s.id));return{epicId:t.epic.id,ids:n,documentIds:i}}function _v(e){if(Jn()||e.querySelector(".inbox-row-expanded, [data-epic-more-activity]:disabled"))return!0;const t=document.activeElement;return!!t&&e.contains(t)&&t.matches('input, textarea, select, [contenteditable="true"]')}async function $1(e){var r,l;const t=document.getElementById("epic-detail-view");if(((r=oi())==null?void 0:r.epicId)!==e)return"dropped";if(_v(t))return"retry";const n=t._epicState;let i,s;try{if(i=await h.getIssue(e),i.issue_type!=="epic")return"dropped";s=await $v(i)}catch(c){return console.error("Failed to refresh epic:",c),"failed"}if(((l=oi())==null?void 0:l.epicId)!==e||t._epicState!==n)return"dropped";if(_v(t))return"retry";const o=window.scrollY,a={epic:i,...s,inbox:s.inbox||[]};return t._epicState=a,Fr(t),Ev(t,a),window.scrollY!==o&&window.scrollTo(window.scrollX,o),"rendered"}function Fr(e){const t=e._epicState,n=e.querySelector("#epic-detail-content"),i=n.dataset.epicId===t.epic.id,s=r=>r.id||(r.closest(".epic-page-goal")?"goal":null),o=()=>[...n.querySelectorAll("details.epic-page-section, .epic-page-goal details")],a=i?new Map(o().map(r=>[s(r),r.open])):null;if(n.innerHTML=T1(t),n.dataset.epicId=t.epic.id,a)for(const r of o()){const l=s(r);a.has(l)&&(r.open=a.get(l))}I1(t)}function Ev(e,t){const n=()=>e._epicState===t&&!e.classList.contains("hidden")&&e.querySelector("#epic-subissues");U_({get:i=>n()?(t.overview.issues||[]).find(s=>s.id===i):void 0,set:i=>{t.overview.issues=(t.overview.issues||[]).map(s=>s.id===i.id?i:s),t.overview.tickets=t.overview.tickets.map(s=>s.id===i.id?{...s,status:i.status,estimate:i.estimate,updated_at:i.updated_at||s.updated_at,completed_at:i.completed_at??null}:s),Fr(e)}})}const xv={open:"Open",in_progress:"In progress",in_review:"In review",todo:"Todo",backlog:"Backlog",done:"Done",all:"All"};let ai="open";const Iv=e=>e==="all"?()=>!0:e==="open"?t=>!Tv.has(t.status):t=>t.status===e;function _1(e){const t=Object.entries(xv).map(([s,o])=>{const a=e.filter(Iv(s)).length;return`<button type="button" class="segmented-btn${s===ai?" active":""}" data-epic-sub-filter="${s}" aria-pressed="${s===ai}">${o} <span class="segmented-count">${a}</span></button>`}).join(""),n=ai==="done",i=e.filter(Iv(ai)).sort((s,o)=>n?is(o.completed_at)-is(s.completed_at):is(o.updated_at)-is(s.updated_at));return`
        <div class="segmented epic-filter" role="group" aria-label="Show">${t}</div>
        ${i.length?`<div class="issues-list epic-page-issues">${i.map(ei).join("")}</div>`:`<p class="epic-page-empty">No sub-issues in ${u(xv[ai])}.</p>`}`}const Sv=["review_requested","gate_pending"],Tv=new Set(["done","canceled"]);function is(e){const t=e?new Date(e).getTime():NaN;return Number.isNaN(t)?0:t}function E1(e){return new Set([e.epic.id,...e.overview.tickets.map(t=>t.id)])}function bu(e){const t=E1(e);return e.inbox.filter(n=>n.issue_id&&t.has(n.issue_id)&&n.state!=="resolved")}const x1='<p class="epic-page-empty">No approvals waiting.</p>';function I1(e){if(!bu(e).length)return;const t=()=>SI("epic-needs-you-rows",bu(e),{empty:x1,reload:()=>{var i;const n=(i=A())==null?void 0:i.id;n&&h.getInbox(n,{kinds:Sv,includeArchived:!0,limit:200}).then(s=>{e.inbox=s||[],document.getElementById("epic-needs-you-rows")&&t()}).catch(()=>{})}});t()}function yu(e,t,n,i,{open:s=!0,collapsible:o=!1}={}){const a=`${u(t)}${n==null?"":` <span class="section-count">${n}</span>`}`;return o?`
            <details class="issue-detail-section epic-page-section" id="${e}"${s?" open":""}>
                <summary><h3>${a}</h3></summary>
                ${i}
            </details>`:`
        <section class="issue-detail-section epic-page-section" id="${e}">
            <h3>${a}</h3>
            ${i}
        </section>`}function S1(e){return`<div class="epic-page-docs">${e.map(t=>`
        <div class="epic-page-doc" data-document-id="${m(t.id)}" role="link" tabindex="0">
            <span class="epic-page-doc-icon" aria-hidden="true">${u(t.icon||"📄")}</span>
            <span class="epic-page-doc-title">${u(t.title)}</span>
            <span class="epic-page-doc-links">${(t.linked_to||[]).map(n=>`<span class="epic-page-tag">${u(n)}</span>`).join("")}</span>
            ${t.updated_at?`<span class="epic-page-when">${u(Ne(t.updated_at))}</span>`:""}
        </div>`).join("")}</div>`}function Lv(e,t){return e.map(n=>`
        <div class="activity-item">
            <div class="activity-icon" aria-hidden="true">${zg(n.activity_type)}</div>
            <div class="activity-content">
                ${t.get(n.issue_id)?`<span class="epic-page-tag">${u(t.get(n.issue_id))}</span>`:""}
                <span class="activity-text">${Id(n)}</span>
                <span class="activity-actor">by ${u(Ed(n))}</span>
                <span class="activity-time">${Ne(n.created_at)}</span>
            </div>
        </div>`).join("")}function T1(e){var W;const{epic:t,overview:n,progress:i}=e,s=C()||"epics",o=oe().find(S=>S.id===t.project_id),a=t.assignee_id?Pt(t.assignee_id):null,r=a?_t(a):null,l=(i==null?void 0:i.epics)||[],d=new Map(l.map(S=>[S.id,S])).get(t.id),p=n.tickets.filter(S=>S.issue_type!=="epic"),f=p.filter(S=>S.status==="done"),g=p.filter(S=>S.status!=="canceled"),b=S=>S.reduce((U,x)=>U+(x.estimate??1),0),w=g.length?Math.round(f.length/g.length*100):0,E=Math.max(is(t.updated_at),...n.tickets.map(S=>is(S.updated_at))),k=m1(),y=k.findIndex(S=>S.id===t.id),_=y>0?k[y-1]:null,L=y>=0&&y<k.length-1?k[y+1]:null,O=y>=0,F=new Map([[t.id,t.identifier],...n.tickets.map(S=>[S.id,S.identifier])]),R=bu(e),ee=[`${dt(t.status)} ${u(Ke(t.status))}`,r?u(r):'<span class="text-muted">Unassigned</span>',E?`Updated ${u(Ne(new Date(E).toISOString()))}`:""].filter(Boolean).join(' <span class="epic-page-dot">·</span> ');return`
        <div class="detail-layout epic-page">
            <div class="detail-main">
                <div class="issue-detail-nav">
                    <button class="back-link" data-action="navigate-to" data-view="${m(s)}">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        Back
                    </button>
                    ${O?`
                    <div class="issue-nav-arrows">
                        <button class="issue-nav-btn" ${_?`data-action="navigate-epic" data-epic-id="${m(_.id)}"`:"disabled"} title="Previous epic">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg>
                        </button>
                        <span class="issue-nav-counter">${y+1} / ${k.length}</span>
                        <button class="issue-nav-btn" ${L?`data-action="navigate-epic" data-epic-id="${m(L.id)}"`:"disabled"} title="Next epic">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                        </button>
                    </div>
                    `:""}
                    <span class="issue-detail-breadcrumb">${o?u(o.name):"Project"} › ${u(t.identifier)}</span>
                    <button class="btn btn-secondary btn-small epic-page-open-ticket" data-action="epic-open-as-ticket" data-epic-id="${m(t.id)}">Edit issue</button>
                </div>

                <h1 class="issue-detail-title">${u(t.title)}</h1>
                <div class="epic-page-facts">${ee}</div>
                ${t.status_pinned&&!Tv.has(t.status)?`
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

                ${R.length?`
                <section class="issue-detail-section epic-page-section" id="epic-approvals" aria-label="Approvals">
                    <div id="epic-needs-you-rows" class="inbox-list epic-page-inbox"></div>
                </section>`:""}

                ${n.documents.length?yu("epic-documents","Documents",n.documents.length,S1(n.documents)):""}

                ${n.tickets.length?yu("epic-subissues","Sub-issues",n.tickets.length,_1(n.issues||[])):""}

                ${n.tickets.length?"":Y({icon:K.issues,heading:"No sub-issues yet",description:"Break this epic down by creating sub-issues"})}

                ${yu("epic-activity","Activity",null,`
                    <div class="activity-list" id="epic-activity-rows">
                        ${n.activities.length?Lv(n.activities,F):'<p class="epic-page-empty">No activity yet.</p>'}
                    </div>
                    ${n.more_activity?`<button class="btn btn-secondary btn-small" data-epic-more-activity data-epic-id="${m(t.id)}" data-skip="${n.activities.length}">Show older activity</button>`:""}`)}
            </div>

            <aside class="detail-sidebar">
                <div class="sidebar-section epic-page-goal">
                    <details open>
                        <summary><h4>Description</h4></summary>
                        ${t.description?`<div class="description-content markdown-body">${Gn(t.description)}</div>`:'<p class="text-muted">No description.</p>'}
                    </details>
                </div>
                <div class="sidebar-section">
                    <h4>Properties</h4>
                    <div class="property-row">
                        <span class="property-label">Priority</span>
                        <span class="property-value-static">${bt(t.priority)} ${qe(t.priority)}</span>
                    </div>
                    <div class="property-row">
                        <span class="property-label">Estimate</span>
                        <span class="property-value-static">${vi(t.estimate,t.project_id)}</span>
                    </div>
                    ${t.labels&&t.labels.length>0?`
                    <div class="property-row">
                        <span class="property-label">Labels</span>
                        <span class="property-value-static property-labels-btn">
                            ${t.labels.map(S=>`
                                <span class="issue-label" style="background: ${re(S.color)}20; color: ${re(S.color)}">${u(S.name)}</span>
                            `).join("")}
                        </span>
                    </div>`:""}
                    ${o?`
                    <div class="property-row">
                        <span class="property-label">Project</span>
                        <span class="property-value-static">${u(o.name)}</span>
                    </div>`:""}
                    ${(W=d==null?void 0:d.sprints)!=null&&W.length?`
                    <div class="property-row">
                        <span class="property-label">Points per sprint</span>
                        <span class="property-value-static epic-page-sprints" title="Points closed toward this goal in each recent sprint, oldest first">${fv(d.sprints)}</span>
                    </div>`:""}
                    <div class="property-row">
                        <span class="property-label">Created</span>
                        <span class="property-value-static">${new Date(t.created_at).toLocaleDateString()}</span>
                    </div>
                </div>
            </aside>
        </div>
    `}function L1(e){e._epicPageHandler||(e._epicPageHandler=async t=>{var r;const n=e._epicState,i=t.target.closest("[data-epic-more-activity]");if(i&&n){i.disabled=!0;try{const l=await h.getEpicOverview(n.epic.id,{activitySkip:Number(i.dataset.skip)||0}),c=new Map([[n.epic.id,n.epic.identifier],...n.overview.tickets.map(d=>[d.id,d.identifier])]);(r=e.querySelector("#epic-activity-rows"))==null||r.insertAdjacentHTML("beforeend",Lv(l.activities,c)),l.more_activity?(i.dataset.skip=String((Number(i.dataset.skip)||0)+l.activities.length),i.disabled=!1):i.remove()}catch(l){i.disabled=!1,I("load activity",l)}return}const s=t.target.closest("[data-epic-sub-filter]");if(s){s.dataset.epicSubFilter!==ai&&(ai=s.dataset.epicSubFilter,Fr(e));return}const o=t.target.closest('.issue-row[data-issue-type="epic"] .issue-title');if(o&&!(t.metaKey||t.ctrlKey||t.shiftKey||t.button===1)){t.preventDefault(),t.stopPropagation(),Mo(o.dataset.issueId);return}if(t.target.closest("#epic-needs-you-rows"))return;const a=t.target.closest(".epic-page-doc");if(a){Ie(a.dataset.documentId);return}},e.addEventListener("click",e._epicPageHandler),e.addEventListener("keydown",t=>{var i,s;if(t.key!=="Enter")return;const n=(s=(i=t.target).closest)==null?void 0:s.call(i,".epic-page-doc");n&&Ie(n.dataset.documentId)}))}se({"navigate-epic":(e,t)=>{Mo(t.epicId)},"epic-open-as-ticket":(e,t)=>{ue(t.epicId)},"epic-follow-children":async(e,t)=>{try{await h.updateIssue(t.epicId,{status_follows_children:!0}),$("Status now follows its sub-issues"),await Mo(t.epicId,!1)}catch(n){I("update epic",n)}}});function A1(e){let t=!1,n=null;return function(s){var a,r,l,c,d,p,f,g;if(s.metaKey||s.ctrlKey||s.altKey||s.isComposing)return;if(s.key==="Escape"&&((a=e.isInlineDropdownOpen)!=null&&a.call(e))){s.preventDefault(),e.closeInlineDropdowns();return}if(On(s.target)){s.key==="Escape"&&!s.defaultPrevented&&(e.isModalOpen()&&e.isModalDirty&&!e.isModalDirty()?(s.preventDefault(),e.closeModal()):s.target.blur());return}const o=e.isModalOpen();if(s.key==="Escape"){s.preventDefault(),o?(r=e.isModalDirty)!=null&&r.call(e)?(l=e.focusModalField)==null||l.call(e):e.closeModal():document.body.classList.contains("sidebar-open")&&e.closeSidebar?e.closeSidebar():e.leaveDetailView&&((c=e.isDetailViewActive)!=null&&c.call(e))&&e.isMenuOpen&&!e.isMenuOpen()?e.leaveDetailView():e.closeDropdowns();return}if(!o){if(s.key==="g"){t=!0,clearTimeout(n),n=setTimeout(()=>{t=!1},1e3);return}if(t){if(t=!1,clearTimeout(n),(d=e.isDetailViewActive)!=null&&d.call(e)&&["p","s","t","e","a","d"].includes(s.key))return;switch(s.key){case"i":e.navigateTo("issues");break;case"p":e.navigateTo("projects");break;case"s":e.navigateTo("sprints");break;case"d":e.navigateTo("documents");break;case"t":e.navigateTo("people");break;case"e":e.navigateTo("epics");break;case"r":e.navigateTo("rituals");break;case"w":e.navigateTo("inbox");break;case",":e.navigateTo("settings");break}return}switch(s.key){case"c":if((p=e.isDetailViewActive)!=null&&p.call(e))break;s.preventDefault(),e.showCreateIssueModal();break;case"m":s.preventDefault(),e.navigateTo("my-issues");break;case"i":s.preventDefault(),e.navigateTo("issues");break;case"b":s.preventDefault(),e.navigateTo("board");break;case"p":if((f=e.isDetailViewActive)!=null&&f.call(e))break;s.preventDefault(),(g=e.openProjectSwitcher)!=null&&g.call(e)||e.navigateTo("projects");break;case"?":s.preventDefault(),e.showKeyboardShortcutsHelp();break;case"/":s.preventDefault(),e.focusSearch();break}}}}function C1(e){return function(n){var i;if(n.metaKey||n.ctrlKey){if(n.key==="Enter"){if(e.isModalOpen()){const s=e.getModalForm();if(s)n.preventDefault(),s.dispatchEvent(new Event("submit",{cancelable:!0}));else{const o=e.getModalPrimaryBtn();o&&!o.disabled&&(n.preventDefault(),o.click())}}else{const s=(i=document.activeElement)==null?void 0:i.closest("form");s&&(n.preventDefault(),s.dispatchEvent(new Event("submit",{bubbles:!0,cancelable:!0})))}return}n.key==="k"&&(n.preventDefault(),e.isCommandPaletteOpen()?e.closeCommandPalette():e.isModalOpen()||e.openCommandPalette())}}}function cn(e,t,n=ma){const i=document.querySelectorAll(n);i.length!==0&&(e=Math.max(0,Math.min(i.length-1,e)),i.forEach(s=>s.classList.remove("keyboard-selected")),t(e),i[e].classList.add("keyboard-selected"),i[e].scrollIntoView({block:"nearest",behavior:"smooth"}))}function Av(){const e=document.querySelector(".main-content");e&&(e.hasAttribute("tabindex")||e.setAttribute("tabindex","-1"),e.focus({preventScroll:!0}))}function Ro(e){var n,i;return(i=(n=e.target).closest)!=null&&i.call(n,".sidebar-nav")?!e.metaKey&&!e.ctrlKey&&!e.altKey&&(e.key==="j"||e.key==="k")?(Av(),!1):!0:!1}function B1(e){const t=ma;function n(s){return s<0?null:document.querySelectorAll(t)[s]||null}function i(s,o,a,r){const l=n(o);if(!l)return;const c=l.dataset.issueId;if(!c||c.startsWith("temp-"))return;s.preventDefault(),s.stopImmediatePropagation();const d=l.querySelector(`.${r}`);d&&e.showInlineDropdown&&e.showInlineDropdown(s,a,c,d)}return function(o){var l,c,d,p,f;if(e.getCurrentView()!=="issues"||(l=e.isDetailViewActive)!=null&&l.call(e)||On(o.target)||Ro(o)||(o.key==="Enter"||o.key===" ")&&((d=(c=o.target).closest)!=null&&d.call(c,".issue-group-header"))||e.isModalOpen()||e.isCommandPaletteOpen()||(p=e.isInlineDropdownOpen)!=null&&p.call(e))return;["j","k","ArrowDown","ArrowUp"].includes(o.key)&&((f=e.beforeNavigate)==null||f.call(e));const a=document.querySelectorAll(t);if(a.length===0)return;const r=e.getSelectedIndex();switch(o.key){case"j":case"ArrowDown":o.preventDefault(),cn(r+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":o.preventDefault(),cn(r-1,e.setSelectedIndex,t);break;case"Enter":if(r>=0&&a[r]){o.preventDefault();const g=a[r].dataset.issueId;g&&!g.startsWith("temp-")&&e.viewIssue(g)}break;case"e":if(r>=0&&a[r]){o.preventDefault();const g=a[r].dataset.issueId;g&&!g.startsWith("temp-")&&e.showEditIssueModal(g)}break;case"s":i(o,r,"status","status-btn");break;case"p":i(o,r,"priority","priority-btn");break;case"a":i(o,r,"assignee","assignee-btn");break;case"Escape":r>=0&&(o.preventDefault(),a.forEach(g=>g.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function D1(e){const t="#documents-list .list-item, #documents-list .grid-item";return function(i){var a;if(e.getCurrentView()!=="documents"||(a=e.isDetailViewActive)!=null&&a.call(e)||On(i.target)||Ro(i)||e.isModalOpen()||e.isCommandPaletteOpen())return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex();switch(i.key){case"j":case"ArrowDown":i.preventDefault(),cn(o+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":i.preventDefault(),cn(o-1,e.setSelectedIndex,t);break;case"Enter":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.documentId;r&&e.viewDocument(r)}break;case"e":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.documentId;r&&e.showEditDocumentModal&&e.showEditDocumentModal(r)}break;case"Escape":o>=0&&(i.preventDefault(),s.forEach(r=>r.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function Cn(){return["issue-detail-view","epic-detail-view","document-detail-view","sprint-detail-view"].some(e=>{const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")})}function M1(e){const t="#inbox-list .inbox-row";return function(i){var r,l,c,d,p,f;if(e.getCurrentView()!=="inbox"||(r=e.isDetailViewActive)!=null&&r.call(e)||On(i.target)||Ro(i)||e.isModalOpen()||e.isCommandPaletteOpen()||i.isComposing||(l=e.isInlineDropdownOpen)!=null&&l.call(e))return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex(),a=g=>{var w,E,k,y;const b=!!((E=(w=document.activeElement)==null?void 0:w.closest)!=null&&E.call(w,"#inbox-list"));if((k=e.collapseInboxExpand)==null||k.call(e),cn(o+g,e.setSelectedIndex,t),b){const _=document.querySelector(`${t}.keyboard-selected`);(y=(_==null?void 0:_.querySelector(".inbox-row-toggle"))||_)==null||y.focus({preventScroll:!0})}};switch(i.key){case"j":case"ArrowDown":i.preventDefault(),a(1);break;case"k":case"ArrowUp":i.preventDefault(),a(-1);break;case"Enter":if((d=(c=i.target).closest)!=null&&d.call(c,"#inbox-list")&&i.target.closest('a[href], button, summary, [contenteditable]:not([contenteditable="false"])'))break;o>=0&&s[o]&&(i.preventDefault(),e.toggleInboxExpand(s[o]));break;case"e":o>=0&&s[o]&&e.archiveInboxEntry&&(i.preventDefault(),e.archiveInboxEntry(s[o]));break;case"Escape":if((p=e.isEscapeLayerAbove)!=null&&p.call(e))break;if((f=e.collapseInboxExpand)!=null&&f.call(e)){i.preventDefault(),i.stopImmediatePropagation();break}o>=0&&(i.preventDefault(),i.stopImmediatePropagation(),s.forEach(g=>g.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function R1(e){const t="#kanban-board .kanban-card";return function(i){var a;if(e.getCurrentView()!=="board"||(a=e.isDetailViewActive)!=null&&a.call(e)||On(i.target)||Ro(i)||e.isModalOpen()||e.isCommandPaletteOpen())return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex();switch(i.key){case"j":case"ArrowDown":i.preventDefault(),cn(o+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":i.preventDefault(),cn(o-1,e.setSelectedIndex,t);break;case"Enter":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.id;r&&e.viewIssue(r)}break;case"Escape":o>=0&&(i.preventDefault(),s.forEach(r=>r.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function j1(){const e=".sidebar-nav .nav-item";return function(n){const i=document.activeElement;if(!i||!i.classList.contains("nav-item"))return;const s=Array.from(document.querySelectorAll(e)),o=s.indexOf(i);if(o===-1)return;let a;switch(n.key){case"ArrowDown":a=s[Math.min(s.length-1,o+1)];break;case"ArrowUp":a=s[Math.max(0,o-1)];break;case"Home":a=s[0];break;case"End":a=s[s.length-1];break;default:return}a&&(n.preventDefault(),a.focus())}}function wu(e){const{view:t,selector:n,open:i}=e;return function(o){var l,c,d,p;if(e.getCurrentView()!==t||(l=e.isDetailViewActive)!=null&&l.call(e)||On(o.target)||Ro(o)||e.isModalOpen()||e.isCommandPaletteOpen()||(c=e.isInlineDropdownOpen)!=null&&c.call(e))return;const a=document.querySelectorAll(n);if(a.length===0)return;const r=e.getSelectedIndex();switch(o.key){case"j":case"ArrowDown":o.preventDefault(),cn(r+1,e.setSelectedIndex,n);break;case"k":case"ArrowUp":o.preventDefault(),cn(r-1,e.setSelectedIndex,n);break;case"Enter":if((p=(d=o.target).closest)!=null&&p.call(d,'button, a[href], [role="button"]'))break;r>=0&&a[r]&&(o.preventDefault(),i(a[r]));break;case"Escape":r>=0&&(o.preventDefault(),a.forEach(f=>f.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}const P1={document:{listLabel:"Document history",bodyField:"content",fetchList:e=>h.getDocumentRevisions(e),fetchOne:(e,t)=>h.getDocumentRevision(e,t)},issue:{listLabel:"Description history",bodyField:"description",fetchList:e=>h.getIssueDescriptionRevisions(e),fetchOne:(e,t)=>h.getIssueDescriptionRevision(e,t)}};let V=null,Bn=0;async function Cv(e,t){var o,a;const n=P1[e];if(!n){I("open revision history",new Error(`Unknown entity type: ${e}`));return}const i=++Bn;V=null;let s;try{s=await n.fetchList(t)}catch(r){I("load revision history",r);return}if(i===Bn){if(V={token:i,entityType:e,entityId:t,adapter:n,revisions:s,cache:new Map,mode:"view",viewVersion:((o=s[0])==null?void 0:o.version)??null,compareFromVersion:null,compareToVersion:null},V.viewVersion!=null)try{const r=await n.fetchOne(t,V.viewVersion);if(i!==Bn)return;V.cache.set(V.viewVersion,r)}catch(r){i===Bn&&I("load revision",r)}document.getElementById("modal-title").textContent=n.listLabel,(a=document.querySelector(".modal"))==null||a.classList.add("modal-wide"),Ur(),G()}}function Ur(){const e=document.getElementById("modal-content");if(!e||!V)return;if(V.revisions.length===0){e.innerHTML='<p class="text-muted">No revisions yet.</p>';return}const t=q1(),n=V.mode==="compare"?O1():N1();e.innerHTML=`
    <div class="revision-viewer">
      <aside class="revision-list">${t}</aside>
      <div class="revision-panel">${n}</div>
    </div>
  `}function q1(){const e=V.revisions.map(n=>{const i=V.mode==="view"?n.version===V.viewVersion:n.version===V.compareFromVersion||n.version===V.compareToVersion,s=V.mode==="compare"?n.version===V.compareFromVersion?' <span class="rev-tag">from</span>':n.version===V.compareToVersion?' <span class="rev-tag">to</span>':"":"";return`
      <button
        class="revision-list-item${i?" is-selected":""}"
        data-action="select-revision-version"
        data-version="${n.version}"
      >
        <div class="revision-version">v${n.version}${s}</div>
        <div class="revision-meta">
          <span class="revision-author">${u(n.author_name||"Unknown")} ${ca(n.author)}</span>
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
  `}function N1(){const e=V.viewVersion;if(e==null)return'<p class="text-muted">Pick a version.</p>';const t=V.cache.get(e);if(!t)return'<p class="text-muted">Loading…</p>';const n=t.title?`<h3 class="revision-snapshot-title">${u(t.title)}</h3>`:"",i=t[V.adapter.bodyField]||"",s=i?`<div class="markdown-body">${ft(i)}</div>`:'<p class="text-muted">(empty)</p>';return`
    <div class="revision-panel-header">
      <div>
        <strong>v${t.version}</strong>
        <span class="text-muted"> &middot; ${u(t.author_name||"Unknown")} &middot; ${Ne(t.created_at)}</span>
      </div>
    </div>
    ${n}
    ${s}
  `}function O1(){const e=V.compareFromVersion,t=V.compareToVersion;if(e==null||t==null)return`
      <p class="text-muted">
        Pick two versions in the sidebar to compare.
        ${e!=null?`<br>From: v${e}`:""}
        ${t!=null?`<br>To: v${t}`:""}
      </p>
    `;const n=V.cache.get(e),i=V.cache.get(t);if(!n||!i)return'<p class="text-muted">Loading…</p>';const s=n[V.adapter.bodyField]||"",o=i[V.adapter.bodyField]||"",a=H1(s,o);let r="";return"title"in n&&n.title!==i.title&&(r=`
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
  `}function H1(e,t){const n=e.split(`
`),i=t.split(`
`),s=F1(n,i);return s.every(a=>a.type==="equal")?'<p class="text-muted">No changes.</p>':`<div class="revision-diff">${s.map(a=>a.type==="equal"?a.lines.map(r=>`<div class="diff-line diff-context">${u(r)||"&nbsp;"}</div>`).join(""):a.type==="add"?a.lines.map(r=>`<div class="diff-line diff-add">+ ${u(r)||"&nbsp;"}</div>`).join(""):a.type==="del"?a.lines.map(r=>`<div class="diff-line diff-del">- ${u(r)||"&nbsp;"}</div>`).join(""):"").join("")}</div>`}function F1(e,t){const n=e.length,i=t.length,s=Array(n+1).fill(null).map(()=>new Int32Array(i+1));for(let l=n-1;l>=0;l--)for(let c=i-1;c>=0;c--)e[l]===t[c]?s[l][c]=s[l+1][c+1]+1:s[l][c]=Math.max(s[l+1][c],s[l][c+1]);const o=[];let a=0,r=0;for(;a<n&&r<i;)e[a]===t[r]?(jo(o,"equal",e[a]),a++,r++):s[a+1][r]>=s[a][r+1]?(jo(o,"del",e[a]),a++):(jo(o,"add",t[r]),r++);for(;a<n;)jo(o,"del",e[a++]);for(;r<i;)jo(o,"add",t[r++]);return o}function jo(e,t,n){const i=e[e.length-1];i&&i.type===t?i.lines.push(n):e.push({type:t,lines:[n]})}async function U1(e){if(!V)return;const t=V.token,n=V;if(!n.cache.has(e))try{const i=await n.adapter.fetchOne(n.entityId,e);if(V!==n||Bn!==t)return;n.cache.set(e,i)}catch(i){V===n&&Bn===t&&I("load revision",i);return}n.mode==="view"?n.viewVersion=e:n.compareFromVersion==null?n.compareFromVersion=e:n.compareToVersion==null&&e!==n.compareFromVersion?e<n.compareFromVersion?(n.compareToVersion=n.compareFromVersion,n.compareFromVersion=e):n.compareToVersion=e:e<n.compareFromVersion?(n.compareToVersion=n.compareFromVersion,n.compareFromVersion=e):e!==n.compareFromVersion&&(n.compareToVersion=e),Ur()}function G1(){if(!V)return;const e=V.token,t=V;if(t.mode==="view"){t.mode="compare";const n=t.viewVersion,i=t.revisions.findIndex(a=>a.version===n);if(i>=0&&i+1<t.revisions.length){const a=t.revisions[i+1].version;t.compareFromVersion=a,t.compareToVersion=n}else t.compareFromVersion=n,t.compareToVersion=null;let s=null;const o=[t.compareFromVersion,t.compareToVersion].filter(a=>a!=null&&!t.cache.has(a));Promise.all(o.map(a=>t.adapter.fetchOne(t.entityId,a).then(r=>{V===t&&Bn===e&&t.cache.set(a,r)}).catch(r=>{s||(s=r)}))).then(()=>{V!==t||Bn!==e||(s&&I("load revisions to compare",s),Ur())})}else t.mode="view",t.compareFromVersion=null,t.compareToVersion=null;Ur()}se({"show-document-revisions":(e,t)=>{Cv("document",t.documentId)},"show-issue-description-revisions":(e,t)=>{Cv("issue",t.issueId)},"select-revision-version":(e,t)=>{U1(Number(t.version))},"toggle-revision-compare":()=>{G1()},"close-revision-viewer":()=>{V=null,H()}});function Gr(e){return ht().find(t=>t.id===(e==null?void 0:e.user_id))||null}function Bv(e){if(!e)return"Team-wide";const t=oe().find(n=>n.id===e);return t?`Project ${t.key}`:"One project"}function Dv(e,t=le()){return!(e!=null&&e.is_agent)||!t||!Gr(e)?!1:e.owner_id===t.id||Wi()}function Mv(e){const t=Gr(e);return t?!!t.can_register:(e==null?void 0:e.kind)==="service"}function z1(e,t){var n,i;return((n=ht().find(s=>s.id===e))==null?void 0:n.name)||((i=t.find(s=>s.user_id===e))==null?void 0:i.name)}function dn(e,t){return`<dt>${u(e)}</dt><dd>${t}</dd>`}function zr(e,t){return e?`<a href="/people/${m(e)}" data-action="view-person" data-user-id="${m(e)}">${u(t||"Unknown")}</a>`:u(t||"Unknown")}function V1(e,t=[]){if(!(e!=null&&e.is_agent))return"";const n=Gr(e);if(!n)return`
        <section class="agent-profile-section">
            <div class="section-header"><h3>Access</h3></div>
            <dl class="agent-access">
                ${dn("Scope","A guest from another team, with a membership here")}
                ${dn("Owner",zr(e.owner_id,e.owner_name))}
            </dl>
        </section>`;const i=(n.kind||e.kind)==="session",s=Mv(e),o=[dn("Scope",u(Bv(n.agent_project_id??e.project_id))),dn("Owner",zr(e.owner_id||n.parent_user_id,e.owner_name||n.parent_user_name))];if(n.is_active===!1&&o.push(dn("Status","Deactivated: its keys no longer sign in")),i){const f=n.registered_by_id;o.push(dn("Registered by",f?zr(f,z1(f,t)):"A registrar")),o.push(dn("Last used",n.last_used_at?u(Le(n.last_used_at)):"Never"))}else o.push(dn("Registrar",s?"Yes: registers one identity per session and cannot write as itself":"No"));if(s){const f=ht().filter(g=>g.registered_by_id===e.user_id&&g.is_active!==!1);o.push(dn("Sessions registered",f.length?f.map(g=>zr(g.id,g.name)).join(", "):"None active"))}const a=Dv(e),r=m(e.user_id),l=m(e.name||"Agent"),c=n.is_active!==!1,d=a?`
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
    `}let Rv=0;async function Vr(e){var r;if(((r=document.getElementById("agent-credentials"))==null?void 0:r.dataset.agentId)!==e)return;const t=++Rv;let n,i;try{[n,i]=await Promise.all([h.getAgentKeys(e),h.getConnections().catch(()=>[])])}catch(l){n=null,console.error("Failed to load agent credentials:",l)}if(t!==Rv)return;const s=document.getElementById("agent-credentials");if(!s||s.dataset.agentId!==e)return;if(s.removeAttribute("aria-busy"),n===null){s.innerHTML='<p class="person-bio-empty">Couldn’t load its keys.</p>';return}const o=(i||[]).filter(l=>{var c;return l.acts_as!=="person"&&((c=l.agent)==null?void 0:c.id)===e}),a=n.filter(l=>l.is_active);if(!a.length&&!o.length){s.innerHTML='<p class="person-bio-empty">No active keys or connected apps.</p>';return}s.innerHTML=[...a.map(l=>`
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
            </div>`})].join("")}async function K1(e,t){if(confirm("Revoke this key? Anything signing in with it stops working at once."))try{await h.revokeApiKey(e),Vr(t)}catch(n){I("revoke the key",n)}}const Kr={bio:4e3,pronouns:40,tagline:120,name:255};let Re=[],Po=null,jv=new Map,ku=!1,Wr=0,qo=null,ss=null,No=null,Yr=!1,$u=0,_u={teamId:null,role:null};async function Pv(e,t){const n=await h.getTeamRoster(e,{includeIdle:t}),i=le(),s=Array.isArray(n)?n.find(o=>o.user_id===(i==null?void 0:i.id)):null;return _u={teamId:e,role:(s==null?void 0:s.role)??null},n}function W1(e,t){!t||Po!==e||(Re=Re.map(n=>n.user_id===t.user_id?t:n))}function Y1(){return Array(4).fill(0).map(()=>`
        <div class="list-row-2line person-row-skeleton">
            <div class="skeleton skeleton-title"></div>
        </div>
    `).join("")}async function Q1(e){try{const t=await h.getTeamIssues(e,{status:["in_progress"],sort_by:"updated",order:"desc",limit:200}),n=new Map;for(const i of t||[])i.assignee_id&&(n.has(i.assignee_id)||n.set(i.assignee_id,[]),n.get(i.assignee_id).push(i));return n}catch(t){return console.error("Failed to load what the team is working on:",t),new Map}}async function Qr(){const e=A();if(!e)return;const t=++Wr,n=ku,i=document.getElementById("people-list");i&&(i.innerHTML=Y1(),i.setAttribute("aria-busy","true"));const s=document.getElementById("people-show-idle");s&&(s.checked=ku),wh().then(()=>{t===Wr&&(Wi()?Tr():kh(),Po===e.id&&os())});try{const[o,a]=await Promise.all([Pv(e.id,n),Q1(e.id)]);if(t!==Wr)return;Re=o,Po=e.id,jv=a,os()}catch(o){if(t!==Wr)return;i==null||i.removeAttribute("aria-busy"),i&&(i.innerHTML=Y({icon:K.team,heading:"Couldn't load the roster",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-people"},variant:"error"})),I("load the roster",o)}}function Zr(e){if(!e.is_agent){const i=e.role||"member";return i.charAt(0).toUpperCase()+i.slice(1)}const n=[e.kind==="session"?"Session":e.kind==="service"?"Registrar":"Agent"];return e.owner_name&&n.push(`of ${e.owner_name}`),e.idle&&n.push("· idle"),n.join(" ")}function Z1(e){const t=jv.get(e.user_id)||[];if(t.length){const[n]=t,i=t.length>1?` and ${t.length-1} more`:"";return`<span class="status-dot status-dot-in_progress" aria-hidden="true"></span>Working on ${u(n.identifier)} ${u(n.title)}${i}`}return e.is_agent?`${e.owner_name?`Agent of ${u(e.owner_name)}`:"Agent"}${e.idle?" · idle":""}`:e.tagline?u(e.tagline):u(Zr(e))}function X1(e){const t=m(e.user_id),n=e.mention_handle?` <span class="person-row-handle">@${u(e.mention_handle)}</span>`:"",i=[];return e.is_agent?(i.push(`<span class="badge badge-neutral">${u(Bv(e.project_id))}</span>`),Mv(e)?i.push('<span class="badge badge-accent">Registrar</span>'):e.kind==="session"&&i.push('<span class="badge badge-neutral">Session</span>')):e.role&&e.role!=="member"&&i.push(`<span class="badge badge-neutral">${u(Zr(e))}</span>`),`
        <a class="list-row-2line person-row${e.idle?" person-row-idle":""}"
           href="/people/${t}" data-action="view-person" data-user-id="${t}">
            <span class="person-row-avatar" aria-hidden="true">${kt(e,`avatar person-avatar${e.is_agent?" person-avatar-agent":""}`)}</span>
            <span class="list-row-main">
                <span class="list-row-title">${u(e.name)}${n}</span>
                <span class="list-row-sub">${Z1(e)}</span>
            </span>
            <span class="list-row-right">${i.join("")}</span>
        </a>
    `}function qv(e,t,n,i=""){return`
        <div class="section-header people-section-header">
            <h3>${e} <span class="section-count">${t.length}</span></h3>${i}
        </div>
        <div class="people-rows">${t.map(X1).join("")||`<p class="people-empty">${n}</p>`}</div>
    `}function os(){const e=document.getElementById("people-list");if(!e)return;e.removeAttribute("aria-busy");const t=Re.filter(o=>!o.is_agent),n=Re.filter(o=>o.is_agent),i=le(),s=i?`<button class="btn btn-secondary btn-small" data-action="edit-profile" data-user-id="${m(i.id)}">Edit your profile</button>`:"";e.innerHTML=qv("Humans",t,"No one yet.",s)+qv("Agents",n,"No agents yet.")+J1()}function J1(){var s;if(!Wi())return"";const e=new Set(Re.map(o=>o.user_id)),t=new Set(ht().map(o=>o.id)),n=(s=le())==null?void 0:s.id,i=It().filter(o=>!e.has(o.user_id)&&!t.has(o.user_id));return i.length?`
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
    `:""}function eT(e){return{user_id:e.id,name:e.name,avatar_url:e.avatar_url,pronouns:e.pronouns,tagline:e.tagline,bio:e.bio,mention_handle:null,is_agent:!0,role:null,kind:e.kind,owner_id:e.parent_user_id,owner_name:e.parent_user_name,project_id:e.agent_project_id,idle:!!e.idle,joined_at:e.created_at}}function tT(e){var i,s,o;const t=(i=A())==null?void 0:i.id;if(!t||!e)return!1;let n=null;return e.id===((s=le())==null?void 0:s.id)&&_u.teamId===t?n=_u.role:Po===t&&(n=((o=Re.find(a=>a.user_id===e.id))==null?void 0:o.role)??null),n==="admin"||n==="owner"}function Nv(e,t=le()){return!e||!t?!1:e.user_id===t.id?!0:!!e.is_agent&&(e.owner_id===t.id||tT(t))}async function Ov(e,t,{fresh:n=!1}={}){if(!n&&Po===e){const o=Re.find(a=>a.user_id===t);if(o)return o}const s=(await Pv(e,!0)).find(o=>o.user_id===t)||null;return W1(e,s),s}let Hv=0,Oo=null;async function Xr(e,t=!0){var r;t&&Xt(),Em();const n=++Hv,i=A();if(!i)return;const s=window.location.pathname,o=()=>{var l;return n!==Hv||((l=A())==null?void 0:l.id)!==i.id||window.location.pathname!==s};let a;try{a=await Ov(i.id,e)}catch(l){if(o())return;I("load this profile",l),t||history.replaceState({view:"people"},"","/people"),N("people",t);return}if(!o()){if(!a){const l=ht().find(c=>c.id===e);l&&(a=eT(l))}if(!a){$("Not on this team’s roster","error"),t||history.replaceState({view:"people"},"","/people"),N("people",t);return}t&&history.pushState({personId:e,view:"people"},"",`/people/${encodeURIComponent(e)}`),qn("people"),qs("people"),Eu(a),window.scrollTo(0,0),(r=document.querySelector("#person-detail-view .person-profile-name"))==null||r.focus({preventScroll:!0})}}function nT(){let e=document.getElementById("person-detail-view");return e||(e=document.createElement("div"),e.id="person-detail-view",e.className="view",document.querySelector(".main-content").appendChild(e)),e}function Eu(e,{withIssues:t=!0}={}){var l;document.querySelectorAll(".view").forEach(c=>c.classList.add("hidden"));const n=nT();n.classList.remove("hidden"),n.dataset.userId=e.user_id,Oo=e;const i=m(e.user_id),s=Nv(e),o=e.user_id===((l=le())==null?void 0:l.id),a=e.bio?`<div class="person-bio markdown-body">${Gn(e.bio)}</div>`:`<p class="person-bio-empty">${o?"You haven’t written a bio yet.":"No bio yet."}</p>`,r=e.joined_at?`<span>Joined ${u(new Date(e.joined_at).toLocaleDateString())}</span>`:"";n.innerHTML=`
        <div class="view-header">
            <a href="/people" class="person-back" data-action="back-to-roster">← Roster</a>
            <div class="view-actions">
                ${s?`<button class="btn btn-primary" data-action="edit-profile" data-user-id="${i}">${o?"Edit your profile":"Edit profile"}</button>`:""}
            </div>
        </div>
        <div class="person-profile">
            ${kt(e,"avatar person-avatar-large")}
            <div class="person-profile-body">
                <h2 class="person-profile-name" tabindex="-1">${u(e.name)}${e.pronouns?`<span class="person-pronouns">${u(e.pronouns)}</span>`:""}</h2>
                ${e.mention_handle?`<div class="person-handle">@${u(e.mention_handle)}</div>`:""}
                ${e.tagline?`<div class="person-tagline">${u(e.tagline)}</div>`:""}
                <div class="person-role">${u(Zr(e))}${r?" · ":""}${r}</div>
            </div>
        </div>
        ${a}
        <div class="person-sections">
            <section class="person-work">
                <div class="section-header"><h3>Working on</h3></div>
                <div id="person-issues" class="person-issues"><div class="skeleton skeleton-title"></div></div>
            </section>
            ${e.is_agent?V1(e,Re):""}
            ${!e.is_agent||!Gr(e)?iT(e):""}
        </div>
    `,t&&aT(e.user_id),Dv(e)&&Vr(e.user_id)}function iT(e){var i;if(!Wi())return"";const t=It().find(s=>s.user_id===e.user_id);if(!t)return"";const n=e.user_id!==((i=le())==null?void 0:i.id)&&t.role!=="owner";return`
        <section class="agent-profile-section">
            <div class="section-header"><h3>Membership</h3></div>
            <dl class="agent-access">
                <dt>Role</dt><dd>${u(Zr(e))}</dd>
                ${t.user_email?`<dt>Email</dt><dd>${u(t.user_email)}</dd>`:""}
            </dl>
            ${n?`<div class="agent-profile-actions"><button class="btn btn-danger-outline" data-action="remove-member" data-user-id="${m(e.user_id)}">Remove from team</button></div>`:""}
        </section>
    `}function Jr(){const e=document.getElementById("people-view");return!!e&&!e.classList.contains("hidden")}function sT(e){const{agentId:t,deleted:n,created:i,credentials:s}=e.detail||{};if(s){Vr(t);return}if(n){Re=Re.filter(o=>o.user_id!==t),Ho(t)?N("people"):Jr()&&os();return}if(i){Jr()&&Qr();return}Ho(t)&&Oo?Eu(Oo):Jr()&&os()}function oT(e){const{userId:t}=e.detail||{};Re=Re.filter(n=>n.user_id!==t),Ho(t)?N("people"):Jr()&&os()}typeof window<"u"&&(window.addEventListener("chaotic:agent-changed",sT),window.addEventListener("chaotic:member-removed",oT));const Fv=["in_progress","in_review","todo"];let Uv=0;async function aT(e){const t=A();if(!t)return;const n=++Uv;let i;try{i=await h.getTeamIssues(t.id,{assignee_id:e,status:Fv,sort_by:"status",order:"asc",limit:20})}catch(a){i=null,console.error("Failed to load their issues:",a)}if(n!==Uv)return;const s=document.getElementById("person-issues");if(!s)return;if(i===null){s.innerHTML='<p class="person-bio-empty">Couldn’t load their issues.</p>';return}if(!i.length){s.innerHTML='<p class="person-bio-empty">Nothing open assigned.</p>';return}const o=a=>Fv.indexOf(a.status);s.innerHTML=[...i].sort((a,r)=>o(a)-o(r)).map(a=>`
        <a class="person-issue" href="/issue/${encodeURIComponent(a.identifier)}" data-action="person-open-issue" data-identifier="${m(a.identifier)}">
            <span class="person-issue-id">${u(a.identifier)}</span>
            <span class="person-issue-title">${u(a.title)}</span>
            <span class="person-issue-status">${u(String(a.status).replace("_"," "))}</span>
        </a>
    `).join("")}const xu=["name","avatar_url","pronouns","tagline","bio"];function rT(e){const t=(n,i)=>{const s=String(i??"").replace(/\r\n?/g,`
`);return n==="bio"&&s.startsWith(`
`)?s.slice(1):s};return Object.fromEntries(xu.map(n=>[n,t(n,e==null?void 0:e[n])]))}let Iu=0;async function lT(e){var l;const t=le(),n=A();if(!t||!n)return;const i=++Iu,s=window.location.pathname;let o;try{o=await Ov(n.id,e,{fresh:!0})}catch(c){i===Iu&&I("load this profile",c);return}if(i!==Iu||window.location.pathname!==s||((l=A())==null?void 0:l.id)!==n.id||(!o&&e===t.id&&(o={...t,user_id:t.id}),!o||!Nv(o,t)))return;qo=e,No=o,ss=rT(o),$u++;const a=e===t.id,r=c=>m(c||"");document.getElementById("modal-title").textContent=a?"Edit your profile":`Edit ${o.name}`,document.getElementById("modal-content").innerHTML=`
        <form data-action="save-profile">
            <div class="form-group">
                <label for="profile-name">Name</label>
                <input type="text" id="profile-name" value="${r(o.name)}" maxlength="${Kr.name}" required>
            </div>
            <div class="form-group">
                <label for="profile-avatar">Avatar</label>
                <input type="text" id="profile-avatar" value="${r(o.avatar_url)}" placeholder="An emoji, or an https image URL">
            </div>
            <div class="form-group">
                <label for="profile-photo">Photo</label>
                <div class="profile-photo-row">
                    <input type="file" id="profile-photo" accept="image/png,image/jpeg,image/webp,image/gif" data-action="pick-profile-photo"${Fo?" disabled":""}>
                    <button type="button" class="btn btn-secondary btn-small${jl.test(o.avatar_url||"")?"":" hidden"}" id="profile-photo-remove" data-action="remove-profile-photo"${Fo?" disabled":""}>Remove photo</button>
                </div>
                <p class="form-help">Uploads at once, cropped square and resized to ${Vv}px.</p>
            </div>
            <div class="form-group">
                <label for="profile-pronouns">Pronouns</label>
                <input type="text" id="profile-pronouns" value="${r(o.pronouns)}" maxlength="${Kr.pronouns}" placeholder="e.g. they/them">
            </div>
            <div class="form-group">
                <label for="profile-tagline">Tagline</label>
                <input type="text" id="profile-tagline" value="${r(o.tagline)}" maxlength="${Kr.tagline}" placeholder="One line under your name">
            </div>
            <div class="form-group">
                <label for="profile-bio">Bio</label>
                <textarea id="profile-bio" rows="8" maxlength="${Kr.bio}" placeholder="Markdown: who you are, what you work on, how to work with you">${u(o.bio||"")}</textarea>
                <p class="form-help">Leave a field blank to clear it.</p>
            </div>
            <button type="submit" class="btn btn-primary"${Yr?" disabled":""}>Save</button>
        </form>
    `,G()}function cT(e,t=null){const n=o=>{var a;return((a=e.querySelector(`#${o}`))==null?void 0:a.value)??""},i={name:n("profile-name"),avatar_url:n("profile-avatar").trim(),pronouns:n("profile-pronouns"),tagline:n("profile-tagline"),bio:n("profile-bio")},s={};for(const o of xu){const a=t?String(t[o]??""):null;(o==="avatar_url"?i[o]===(a==null?void 0:a.trim()):i[o]===a)||(s[o]=o==="avatar_url"?i[o]||null:i[o])}return s}function Gv(e){var i;const t=window.scrollY,n=document.getElementById("person-issues");Eu(e,{withIssues:!1}),n&&((i=document.getElementById("person-issues"))==null||i.replaceWith(n)),window.scrollTo(0,t)}function Ho(e){const t=document.getElementById("person-detail-view");return!!t&&!t.classList.contains("hidden")&&t.dataset.userId===e}function zv(){qo=null,ss=null,No=null,H()}async function dT(e){e.preventDefault();const t=qo;if(!t||Yr)return;const n=e.target.closest("form")||e.target,i=cT(n,ss);if(!Object.keys(i).length){zv();return}const s=le(),o=t===(s==null?void 0:s.id),a=No,r=$u,l=n.querySelector('button[type="submit"]');Yr=!0,l&&(l.disabled=!0);try{const c=o?await h.updateMe(i):await h.updateAgent(t,i),d=Object.fromEntries(xu.map(p=>[p,(c==null?void 0:c[p])??null]));Re=Re.map(p=>p.user_id===t?{...p,...d}:p),o&&(Dt({...s,...d}),Br()),r===$u&&zv(),$("Profile saved","success"),Ho(t)?Gv({...a,...d}):os()}catch(c){I("save the profile",c)}finally{Yr=!1,l&&(l.disabled=!1);const c=document.querySelector('#modal-content form[data-action="save-profile"] button[type="submit"]');c&&(c.disabled=!1)}}const Vv=256;async function uT(e,t=Vv){var l;const n=await createImageBitmap(e),i=Math.min(n.width,n.height),s=document.createElement("canvas");s.width=t,s.height=t,s.getContext("2d").drawImage(n,(n.width-i)/2,(n.height-i)/2,i,i,0,0,t,t),(l=n.close)==null||l.call(n);const o=c=>new Promise(d=>s.toBlob(d,c,.9)),a=await o("image/webp");let r=a&&a.type==="image/webp"?a:null;if(!r){const c=s.getContext("2d");c.globalCompositeOperation="destination-over",c.fillStyle="#fff",c.fillRect(0,0,t,t),r=await o("image/jpeg")}if(!r)throw new Error("This browser could not convert the picture. Try a PNG or JPEG file.");return r}let Fo=!1;function Kv(e){for(const t of["profile-photo","profile-photo-remove"]){const n=document.getElementById(t);n&&(n.disabled=e)}}function pT(e,t){var s;if(!e||!t||t.id&&t.id!==e)return;const n=t.avatar_url??null;Re=Re.map(o=>o.user_id===e?{...o,avatar_url:n}:o);const i=le();if(i&&i.id===e&&(Dt({...i,avatar_url:n}),Br()),qo===e&&ss){const o=document.getElementById("profile-avatar");o&&(o.value=n||""),ss={...ss,avatar_url:n||""},No={...No,avatar_url:n},(s=document.getElementById("profile-photo-remove"))==null||s.classList.toggle("hidden",!jl.test(n||""))}Oo&&Ho(e)&&Gv({...Oo,avatar_url:n})}function Wv(){const e=le(),t=qo||(e==null?void 0:e.id);return t?{userId:t,self:t===(e==null?void 0:e.id)}:null}async function Yv(e,t,n,i){if(!(Fo||!e)){Fo=!0,Kv(!0);try{pT(e.userId,await t()),$(n,"success")}catch(s){I(i,s)}finally{Fo=!1,Kv(!1)}}}async function mT(e,t=uT){var s;const n=(s=e.files)==null?void 0:s[0];if(!n)return;const i=Wv();try{await Yv(i,async()=>{const o=await t(n);return i.self?h.uploadAvatar(o):h.uploadAgentAvatar(i.userId,o)},"Photo uploaded","upload the photo")}finally{e.value=""}}function fT(){const e=Wv();return Yv(e,()=>e.self?h.deleteAvatar():h.deleteAgentAvatar(e.userId),"Photo removed","remove the photo")}function Su(e){return e.metaKey||e.ctrlKey||e.shiftKey||e.button===1}se({"view-person":(e,t)=>{e.type!=="click"||Su(e)||(e.preventDefault(),Xr(t.userId))},"edit-profile":(e,t)=>{e.type==="click"&&(e.preventDefault(),lT(t.userId))},"view-my-profile":e=>{var n;if(e.type!=="click")return;e.preventDefault(),(n=document.getElementById("user-dropdown"))==null||n.classList.add("hidden");const t=le();t&&Xr(t.id)},"pick-profile-photo":(e,t,n)=>{e.type==="change"&&mT(n)},"remove-profile-photo":e=>{e.type==="click"&&fT()},"save-profile":e=>{dT(e)},"retry-load-people":e=>{e.type==="click"&&Qr()},"person-open-issue":(e,t)=>{e.type!=="click"||Su(e)||(e.preventDefault(),oc(t.identifier))},"revoke-agent-key":(e,t)=>{e.type==="click"&&K1(t.keyId,t.agentId)},"revoke-agent-connection":async(e,t)=>{e.type==="click"&&(await Jh(t.connectionId,t.connectionName),Vr(t.agentId))},"back-to-roster":e=>{e.type!=="click"||Su(e)||(e.preventDefault(),N("people"))},"toggle-people-idle":(e,t,n)=>{e.type==="change"&&(ku=!!n.checked,Qr())}});const gT=[{key:"backlog",label:"Backlog"},{key:"todo",label:"Todo"},{key:"in_progress",label:"In Progress"},{key:"in_review",label:"In Review"},{key:"done",label:"Done"}];let Lt=[],el=null,tl=null,Tu=0;mt(e=>{e==="currentProject"&&C()==="board"&&Uo()});async function Uo({fromMemory:e=!1}={}){da(-1);const t=++Tu,n=Q();if(!n){const a=document.getElementById("kanban-board");a&&(a.innerHTML=oe().length===0?Y({icon:K.projects,heading:"No projects yet",description:"Create a project first to add a board",cta:{label:"Create project",action:"showCreateProjectModal"}}):Y({icon:K.board,heading:"Select a project",description:"Board shows one project at a time. Pick one in the sidebar switcher, or press P."}));return}const i=document.getElementById("kanban-board"),s=gc(),o=e?Ca("board",s):void 0;o?(Lt=o,el=s,C()==="board"&&Mt(Lt),as()):i&&(i.innerHTML=Array(4).fill(0).map(()=>`
            <div class="kanban-column" style="opacity: 0.5;">
                <div class="kanban-column-header">
                    <div class="skeleton skeleton-title" style="width: 80px;"></div>
                </div>
                <div class="skeleton" style="height: 60px; border-radius: 6px; margin-bottom: 8px;"></div>
                <div class="skeleton" style="height: 60px; border-radius: 6px;"></div>
            </div>
        `).join(""));try{const a=await h.getIssues({project_id:n});if(t!==Tu)return;const r=o&&Ba(Lt,a);Lt=a,el=s,ki("board",s,a),C()==="board"&&Mt(Lt),r||as()}catch(a){if(t!==Tu)return;i&&(i.innerHTML=Y({icon:K.issues,heading:"Failed to load board",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-board"},variant:"error"})),I("load board",a)}}const Lu=sw(()=>Uo(),200);function as(){var n;const e=document.getElementById("kanban-board");if(!e)return;const t=(n=e.querySelector(".kanban-card.keyboard-selected"))==null?void 0:n.dataset.id;el&&ki("board",el,Lt),e.innerHTML=gT.map(i=>{const s=Lt.filter(o=>o.status===i.key);return`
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
                    `:s.map(hT).join("")}
                </div>
            </div>
        `}).join(""),vT(t)}function hT(e){const t=e.assignee_id?Pt(e.assignee_id):null,n=t?_t(t):null,i=e.estimate!=null?vi(e.estimate,e.project_id):"",s=ya(e.estimate,e.project_id),o=(e.labels||[]).slice(0,2);return`
        <div class="kanban-card" draggable="true" data-action="board-card" data-id="${m(e.id)}" data-identifier="${m(e.identifier)}">
            <div class="kanban-card-top">
                <span class="kanban-card-identifier">${u(e.identifier)}</span>
                ${n?`<span class="kanban-card-assignee" title="${m(n)}">${kt(t,"avatar-small")}</span>`:""}
            </div>
            <div class="kanban-card-title">${u(e.title)}</div>
            <div class="kanban-card-meta">
                <span class="kanban-card-priority" title="Priority: ${m(qe(e.priority))}">${bt(e.priority)}</span>
                ${i?`<span class="estimate-badge${s?" out-of-scale":""}"${s?' title="Estimate outside current scale"':""}>${u(i)}</span>`:""}
                ${o.map(a=>`<span class="issue-label" title="${m(a.name)}" style="background: ${re(a.color)}20; color: ${re(a.color)}">${u(a.name)}</span>`).join("")}
            </div>
        </div>
    `}function vT(e){const t=Yp();if(t<0)return;const n=document.querySelectorAll("#kanban-board .kanban-card");if(n.length===0){da(-1);return}let i=e?Array.prototype.findIndex.call(n,s=>s.dataset.id===e):-1;i<0&&(i=Math.min(t,n.length-1)),da(i),n[i].classList.add("keyboard-selected")}function bT(e,t){e.dataTransfer.setData("text/plain",t.dataset.id),tl=t.dataset.id,t.classList.add("dragging")}function yT(e,t){t.classList.remove("dragging"),tl=null}function Qv(e){const t=Lt.find(n=>n.id===tl);return!!t&&t.status===e}function wT(e,t){e.preventDefault(),!Qv(t.dataset.status)&&t.classList.add("drag-over")}function kT(e,t){t.classList.remove("drag-over")}function $T(e,t){e.preventDefault();const n=Lt.find(i=>i.id===t.dataset.id);n&&Qv(n.status)||t.classList.add("drag-over")}function _T(e,t){t.classList.remove("drag-over")}async function ET(e,t){e.preventDefault(),t.classList.remove("drag-over");const n=e.dataTransfer.getData("text/plain"),i=t.dataset.status,s=Lt.find(a=>a.id===n);if(!s)return;const o=s.status;if(o!==i){s.status=i,as();try{const a=await h.updateIssue(n,{status:i});$("Status updated","success"),no(a)}catch(a){s.status=o,as(),I("update status",a)}}}async function xT(e,t){e.preventDefault(),t.classList.remove("drag-over");const n=tl||e.dataTransfer.getData("text/plain"),i=t.dataset.id;if(!n||!i||n===i)return;const s=t.closest(".kanban-column"),o=s==null?void 0:s.dataset.status;if(!o)return;const a=Lt.find(l=>l.id===n);if(!a)return;const r=a.status;if(r!==o){a.status=o,as();try{const l=await h.updateIssue(n,{status:o});$("Status updated","success"),no(l)}catch(l){a.status=r,as(),I("update status",l)}}}se({"board-card":(e,t,n)=>{e.type==="click"?e.metaKey||e.ctrlKey||e.shiftKey||e.button===1?window.open(`/issue/${encodeURIComponent(t.identifier)}`,"_blank"):(e.preventDefault(),ue(t.id)):e.type==="dragstart"?bT(e,n):e.type==="dragend"?yT(e,n):e.type==="dragover"?$T(e,n):e.type==="dragleave"?_T(e,n):e.type==="drop"&&xT(e,n)},"board-column":(e,t,n)=>{e.type==="dragover"?wT(e,n):e.type==="dragleave"?kT(e,n):e.type==="drop"&&ET(e,n)},"retry-load-board":()=>Uo()});const Dn=new Map,Zv=6e4,Au=100;let Oe=null,nl=null,il=null,Go=null,Xv=!1;const Jv={backlog:"var(--status-backlog)",todo:"var(--status-todo)",in_progress:"var(--status-in-progress)",in_review:"var(--status-in-review)",done:"var(--status-done)",canceled:"var(--status-canceled)"},eb={urgent:"var(--priority-urgent)",high:"var(--priority-high)",medium:"var(--priority-medium)",low:"var(--priority-low)",no_priority:"var(--priority-none)"},tb={api:null};let Cu={...tb};function IT(e={}){Cu={...tb,...e},Oe||(Oe=document.createElement("div"),Oe.className="issue-tooltip",Oe.style.display="none",document.body.appendChild(Oe),Oe.addEventListener("mouseenter",()=>{clearTimeout(nl)}),Oe.addEventListener("mouseleave",()=>{Bu()})),Xv||(document.addEventListener("mouseover",ST),document.addEventListener("mouseout",TT),Xv=!0)}function ST(e){const t=e.target.closest(".issue-link, .activity-issue-link");if(!t)return;const n=LT(t);if(n){if(n===Go&&Oe.style.display!=="none"){clearTimeout(nl);return}clearTimeout(il),il=setTimeout(()=>{AT(t,n)},200)}}function TT(e){e.target.closest(".issue-link, .activity-issue-link")&&(clearTimeout(il),nl=setTimeout(()=>{Bu()},150))}function LT(e){const n=(e.getAttribute("href")||"").match(/\/issue\/([A-Z]{2,10}-\d+)/);if(n)return n[1];const s=e.textContent.trim().match(/^([A-Z]{2,10}-\d+)$/);return s?s[1]:null}async function AT(e,t){Go=t;const n=e.getBoundingClientRect();Oe.style.left=`${n.left+window.scrollX}px`,Oe.style.top=`${n.bottom+window.scrollY+8}px`,Oe.innerHTML='<div class="issue-tooltip-loading">Loading...</div>',Oe.style.display="block";try{const i=await BT(t);if(Go!==t)return;DT(i)}catch{if(Go!==t)return;Oe.innerHTML='<div class="issue-tooltip-error">Could not load issue</div>'}}function Bu(){clearTimeout(il),clearTimeout(nl),Oe&&(Oe.style.display="none"),Go=null}function CT(){const e=Date.now();for(const[t,n]of Dn.entries())e-n.timestamp>=Zv&&Dn.delete(t)}async function BT(e){Dn.size>Au/2&&CT();const t=Dn.get(e);if(t&&Date.now()-t.timestamp<Zv)return t.issue;if(!Cu.api)throw new Error("API not initialized");const n=await Cu.api.getIssueByIdentifier(e);if(Dn.size>=Au){const i=Array.from(Dn.entries());i.sort((o,a)=>o[1].timestamp-a[1].timestamp);const s=i.slice(0,Au/2);for(const[o]of s)Dn.delete(o)}return Dn.set(e,{issue:n,timestamp:Date.now()}),n}function DT(e){const t=Jv[e.status]||Jv.backlog,n=eb[e.priority]||eb.no_priority,i=(e.issue_type||"task").replace(/_/g," "),s=e.estimate!=null?`${e.estimate}pt`:"";Oe.innerHTML=`
        <div class="issue-tooltip-header">
            <span class="issue-tooltip-id">${u(e.identifier)}</span>
            <span class="issue-tooltip-type">${u(i)}</span>
            ${s?`<span class="issue-tooltip-estimate">${s}</span>`:""}
        </div>
        <div class="issue-tooltip-title">${u(e.title)}</div>
        <div class="issue-tooltip-meta">
            <span class="issue-tooltip-status" style="color: ${t}">${MT(e.status)}</span>
            <span class="issue-tooltip-priority" style="color: ${n}">${RT(e.priority)}</span>
        </div>
    `}function MT(e){return(e||"backlog").replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase())}function RT(e){return(e||"no_priority").replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase())}function nb(){return!!document.querySelector(".description-inline-editor")}function Du(e){const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")}function Mu(){var e;return Du("issue-detail-view")?((e=xe())==null?void 0:e.id)??null:null}function ri(e){return!!e&&Mu()===e}function jT(){Ye("issue:created",FT),Ye("issue:updated",UT),Ye("issue:deleted",GT),Ye("comment",VT),Ye("relation",WT),Ye("attestation",YT),Ye("activity",ZT),Ye("project",JT),Ye("sprint",eL),Ye("document",KT),Ye("inbox",QT),Ye("connection:reconnected",tL),Ye("connection:unauthorized",qT),Ye("connection:forbidden",NT),Ye("connection:superseded",PT)}function PT(){$("Live updates stopped: you signed in again in another tab. Reload this tab to continue.","warning")}function qT(){h.logout(),Dt(null),fi(null),To(),$("Your session has ended. Please sign in again.","warning")}function NT(){$("Live updates stopped: you no longer have access to this team.","error")}function ib(e,t){var n;return e&&e===((n=le())==null?void 0:n.id)?"You":t||"Someone"}function OT(e){var s;const t=ib(e.creator_id,e.creator_name),n=e.title?`${t} created ${e.identifier}: ${e.title}`:`${t} created ${e.identifier}`,i=[];return e.issue_type&&i.push(nt(e.issue_type)),e.priority&&e.priority!=="no_priority"&&i.push(`${qe(e.priority)} priority`),e.estimate!=null&&i.push(`${e.estimate} pt${e.estimate===1?"":"s"}`),e.assignee_id&&i.push(e.assignee_id===((s=le())==null?void 0:s.id)?"assigned to you":`assigned to ${e.assignee_name||"someone"}`),e.parent_identifier&&i.push(`under ${e.parent_identifier}`),i.length?[n,i.join(" · ")]:[n]}function HT(e,t){const n=t?`${e.identifier}: ${t}`:e.identifier;return e.deleted_by_id||e.deleted_by_name?[`${ib(e.deleted_by_id,e.deleted_by_name)} deleted ${n}`]:[`Issue ${n} was deleted`]}function sb(e,t,n){const i=$(t.join(`
`),n);if(i&&(t.length>1&&i.classList.add("toast-multiline"),e!=null&&e.id)){const s=i.querySelector(".toast-message");if(s){i.classList.add("toast-clickable"),s.title=`Open ${e.identifier}`,s.setAttribute("role","button"),s.tabIndex=0;const o=()=>{var a;(a=i.querySelector(".toast-close"))==null||a.click(),Promise.resolve(ue(e.id)).catch(r=>console.error("Failed to open issue:",r))};s.addEventListener("click",o),s.addEventListener("keydown",a=>{(a.key==="Enter"||a.key===" ")&&(a.preventDefault(),o())})}}}function FT(e){var s;Vs(C(),"board","sprints","epics");const t=ne(),n=t.findIndex(o=>o.id===e.id),i=t.findIndex(o=>o._isOptimistic&&o.title===e.title);if(!(n>=0))if(i>=0){const o=[...t];o[i]=e,it(o),C()==="issues"&&vt()}else it([e,...t]),C()==="issues"&&vt(),sb(e,OT(e),"info");if(e.assignee_id===((s=le())==null?void 0:s.id)){const o=Qe(),a=o.findIndex(l=>l.id===e.id),r=o.findIndex(l=>l._isOptimistic&&l.title===e.title);if(a===-1&&r===-1)Wn([e,...o]),C()==="my-issues"&&Yn();else if(r>=0){const l=[...o];l[r]=e,Wn(l),C()==="my-issues"&&Yn()}}C()==="board"?Lu():C()==="sprints"?zo():C()==="epics"&&An(),ri(e.parent_id)&&li(e.parent_id),Mn(e.id,e.parent_id)}function UT(e){Vs(C(),"board","sprints","epics"),xa(e);const t=ne();t.some(s=>s.id===e.id)&&it(t.map(s=>s.id===e.id?e:s));const n=Qe();n.some(s=>s.id===e.id)&&Wn(n.map(s=>s.id===e.id?e:s));const i=As();i.some(s=>s.id===e.id)&&Mt(i.map(s=>s.id===e.id?e:s)),C()==="issues"?vt():C()==="my-issues"?Yn():C()==="board"?Lu():C()==="sprints"?zo():C()==="epics"&&An(),ri(e.id)&&(nb()?_d(e):li(e.id)),Mn(e.id,e.parent_id)}function GT(e){var o,a,r;const t=e.title??((o=ne().find(l=>l.id===e.id))==null?void 0:o.title)??((a=Qe().find(l=>l.id===e.id))==null?void 0:a.title);Vs(C(),"board","sprints","epics"),Ak(e.id),it(ne().filter(l=>l.id!==e.id)),Wn(Qe().filter(l=>l.id!==e.id));const n=As();n.some(l=>l.id===e.id)&&Mt(n.filter(l=>l.id!==e.id)),C()==="issues"?vt():C()==="my-issues"?(Yn(),Si({showLoading:!1})):C()==="board"?Lu():C()==="sprints"?zo():C()==="epics"&&An();const i=((r=oi())==null?void 0:r.epicId)===e.id,s=ri(e.id)||i;sb(null,HT(e,t),s?"warning":"info"),i?N("epics"):s?N("my-issues"):Mn(e.id,e.parent_id)}const Ru=250,ob=1e3,rs=new Map;function li(e){nb()?_d():ju(e,Ru)}function ju(e,t){let n=rs.get(e);if(n||(n={timer:null,inFlight:!1,again:!1},rs.set(e,n)),n.inFlight){n.again=!0;return}n.timer||(n.timer=setTimeout(()=>zT(e),t))}async function zT(e){const t=rs.get(e);if(!t)return;if(t.timer=null,!ri(e)){rs.delete(e);return}t.inFlight=!0;let n;try{n=await ue(e,!1,{refresh:!0})}finally{t.inFlight=!1}rs.get(e)===t&&(t.again?(t.again=!1,ju(e,Ru)):n==="retry"?ju(e,ob):rs.delete(e))}function VT(e){C()==="my-issues"&&Si({showLoading:!1}),ri(e.issue_id)&&li(e.issue_id),e.document_id&&xc(e.document_id),Mn(e.issue_id)}function KT(e,{type:t}={}){var n;Vs(C(),"documents"),cf(),t==="deleted"?df(e.id,e.title):xc(e.id),e.id&&((n=oi())!=null&&n.documentIds.has(e.id))&&ls(oi().epicId)}function WT(e){const t=Mu();t&&(e.source_issue_id===t||e.target_issue_id===t)&&li(t),Mn(e.source_issue_id,e.target_issue_id)}function YT(e){ri(e.issue_id)&&li(e.issue_id),Mn(e.issue_id)}function QT(e,t){var n;e.recipient_user_id===((n=le())==null?void 0:n.id)&&(Mn(e.issue_id),Ui(),LI(t==null?void 0:t.type,e),C()==="inbox"&&!BI(t==null?void 0:t.type,e)&&zi({background:!0}))}function ZT(e){C()==="my-issues"&&Si({showLoading:!1}),ri(e.issue_id)&&li(e.issue_id),Mn(e.issue_id)}const je={epicId:null,timer:null,inFlight:!1,again:!1};function Mn(...e){const t=oi();t&&e.some(n=>n&&t.ids.has(n))&&ls(t.epicId)}function ls(e,t=Ru){if(je.epicId!==e&&(je.timer&&clearTimeout(je.timer),Object.assign(je,{epicId:e,timer:null,again:!1})),je.inFlight){je.again=!0;return}je.timer||(je.timer=setTimeout(()=>XT(e),t))}async function XT(e){je.timer=null,je.inFlight=!0;let t;try{t=await $1(e)}finally{je.inFlight=!1}if(je.epicId!==e){je.again&&(je.again=!1,ls(je.epicId));return}je.again?(je.again=!1,ls(e)):t==="retry"&&ls(e,ob)}function JT(e,{type:t}){gt().then(()=>{C()==="projects"&&Hn()}).catch(n=>console.error("Failed to reload projects:",n)),t==="created"?$(`New project: ${e.name}`,"info"):t==="deleted"&&$(`Project ${e.name} deleted`,"info")}function zo(){const e=W$();e&&Du("sprint-detail-view")?xi(e.id,!1).catch(t=>console.error("Failed to refresh sprint detail:",t)):Du("sprints-view")&&hn().catch(t=>console.error("Failed to reload sprints:",t))}function eL(e,{type:t}={}){if(Vs(C(),"sprints"),yf(),C()==="sprints"?zo():C()==="my-issues"&&Js(),t==="created")$(`New sprint: ${e.name}`,"info");else if(t==="closed"){const n=/^sprint\b/i.test(e.name||"")?e.name:`Sprint ${e.name}`,i=e.budget!=null&&e.points_spent!=null?` at ${e.points_spent}/${e.budget} points`:"";$(e.limbo?`${n} is closing${i}: rituals pending`:`${n} closed${i}`,"info")}}function tL(){const e=C();hc(),Ui(),e==="issues"?Ht().catch(s=>console.error("Failed to resync issues:",s)):e==="my-issues"?(Ii().catch(s=>console.error("Failed to resync my issues:",s)),Js().catch(s=>console.error("Failed to resync sprint status:",s)),Si({showLoading:!1})):e==="board"?Uo():e==="sprints"?zo():e==="epics"?An().catch(s=>console.error("Failed to resync epics:",s)):e==="projects"?gt().then(()=>{C()==="projects"&&Hn()}).catch(s=>console.error("Failed to resync projects:",s)):e==="documents"?cf():e==="inbox"&&zi({background:!0});const t=Mu();t&&li(t);const n=oi();n&&ls(n.epicId);const i=k$();i&&xc(i)}const nL='a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';function ab(e){return Array.from(e.querySelectorAll(nL)).filter(t=>!t.closest(".hidden, [hidden]"))}function rb(){const e=document.body.classList.contains("sidebar-open"),t=document.getElementById("hamburger-btn");t&&t.setAttribute("aria-expanded",String(e));const n=document.querySelector(".sidebar");n&&(e?(n.setAttribute("role","dialog"),n.setAttribute("aria-modal","true")):(n.removeAttribute("role"),n.removeAttribute("aria-modal")));const i=document.querySelector(".main-content");i&&(e?i.setAttribute("inert",""):i.removeAttribute("inert"))}function iL(){const e=document.body.classList.contains("sidebar-open");if(document.body.classList.toggle("sidebar-open"),rb(),e){const t=document.getElementById("hamburger-btn");t&&t.focus()}else{const t=document.querySelector(".sidebar");if(t){const[n]=ab(t);n&&n.focus()}}}function Vo(){const e=document.body.classList.contains("sidebar-open");if(document.body.classList.remove("sidebar-open"),rb(),e){const t=document.getElementById("hamburger-btn");t&&t.focus()}}document.addEventListener("keydown",e=>{if(!document.body.classList.contains("sidebar-open")||e.key!=="Tab")return;const t=document.getElementById("modal-overlay");if(t&&!t.classList.contains("hidden"))return;const n=document.querySelector(".sidebar");if(!n)return;const i=ab(n);if(i.length===0)return;const s=i[0],o=i[i.length-1];if(!n.contains(document.activeElement)){e.preventDefault(),s.focus();return}e.shiftKey&&document.activeElement===s?(e.preventDefault(),o.focus()):!e.shiftKey&&document.activeElement===o&&(e.preventDefault(),s.focus())}),window.addEventListener("resize",()=>{window.innerWidth>768&&document.body.classList.contains("sidebar-open")&&Vo()});async function sL(e){if(e.key!=="Enter")return;const t=e.target,n=t.value.trim();if(!n)return;const i=Q();if(!i){$("Please select a project first","error");return}t.disabled=!0;const s=t.placeholder;t.placeholder="Creating...";const o="temp-"+Date.now(),a=oe().find(c=>c.id===i),r={id:o,title:n,identifier:`${(a==null?void 0:a.key)||"NEW"}-?`,status:"backlog",priority:"no_priority",issue_type:"task",estimate:null,_isOptimistic:!0};it([r,...ne()]),vt();const l=document.querySelector(`[data-id="${o}"]`);l&&l.classList.add("new");try{const c=await h.createIssue(i,{title:n,status:"backlog",priority:"no_priority"});t.value="";const d=ne();d.some(p=>p.id===c.id)?it(d.filter(p=>p.id!==o)):d.some(p=>p.id===o)&&it(d.map(p=>p.id===o?c:p)),vt(),gt(),$("Issue created!","success")}catch(c){it(ne().filter(d=>d.id!==o)),vt(),I("create issue",c)}finally{t.disabled=!1,t.placeholder=s,t.focus()}}ok({beforeScrollRestore:ed,beforeNavigate:()=>{uI(),zw(),gi(null),Zp(null),Vo(),Bu(),js()},detailRoute:e=>{if(e[0]==="epic"&&e[1])return kv(e[1]),!0;if(e[0]==="issue"&&e[1])return hr(e[1]),!0;if(e[0]==="issues"&&e[1]){const t=e[1],n=window.location.search;return Promise.resolve(hr(t)).then(i=>{i&&history.replaceState({view:"issue",identifier:t},"",`/issue/${t}${n}`)}),!0}if(e[0]==="document"&&e[1])return gL(e[1]),!0;if(e[0]==="sprint"&&e[1])return Z$(e[1]),!0;if(e[0]==="people"&&e[1])return Xr(decodeURIComponent(e[1]),!1),!0;if(e[0]==="projects"&&e[1]&&e[2]==="settings"){const t=new URLSearchParams(window.location.search).get("tab")||void 0;return wa(decodeURIComponent(e[1]),{tab:t,replace:!0}),!0}return!1},detailPopstate:e=>e.epicId?(Mo(e.epicId,!1),!0):e.issueId?(ue(e.issueId,!1),!0):e.identifier?(hr(e.identifier),!0):e.documentId?(Ie(e.documentId,!1),!0):e.sprintId?(xi(e.sprintId,!1),!0):e.personId?(Xr(e.personId,!1),!0):e.settingsProjectId?(wa(e.settingsProjectId,{tab:e.tab,replace:!0}),!0):!1,restoreProject:({fromHistory:e=!1}={})=>{const t=bm();t!==Q()&&t&&oe().some(n=>n.id===t)&&(e?Pw(t):$t(t))},issueNavigate:e=>hr(e),epicNavigate:e=>kv(e)}),sk({"my-issues":()=>{Js(),Ii(),Si()},inbox:()=>{OI(),zi({focusFirst:!0})},issues:()=>{var r;vE(),$E(),xE();const e=new URLSearchParams(window.location.search),t=e.getAll("label"),n=e.getAll("exclude_label"),i=e.get("sprint"),s=t.length>0||n.length>0||!!i||!!((r=document.getElementById("sprint-filter"))!=null&&r.value)||Zn().length>0||Xn().length>0;s||Ht();const o=Hf().then(()=>{if(t.length>0){const l=document.getElementById("label-filter-dropdown");l&&(l.querySelectorAll('input[type="checkbox"]').forEach(d=>{d.checked=t.includes(d.value)}),Wa())}if(n.length>0){const l=document.getElementById("exclude-label-filter-dropdown");l&&(l.querySelectorAll('input[type="checkbox"]').forEach(d=>{d.checked=n.includes(d.value)}),Ya())}}),a=tg().then(()=>{if(i){const l=document.getElementById("sprint-filter");l&&(l.value=i)}});s?Promise.allSettled([o,a]).then(()=>Ht()):(o.catch(l=>console.error("Failed to populate label filter:",l)),a.catch(l=>console.error("Failed to update sprint filter:",l)))},query:()=>{p1()},epics:()=>{An({fromMemory:!0})},board:()=>{Uo({fromMemory:!0})},projects:()=>{Hn(),gt().then(Hn)},sprints:()=>{hn({fromMemory:!0})},rituals:()=>{Um()},documents:()=>{Kn(null,null,{fromMemory:!0})},people:Qr,settings:()=>{tu(),Xh(),ev(),Fs()}});function oL(){const e=document.getElementById("modal-overlay");e&&e.addEventListener("click",n=>{n.target.closest(".modal")||H()});const t=document.querySelector(".modal-close");t&&t.addEventListener("click",()=>H())}function aL(){const e=document.getElementById("project-settings-view");if(!e)return;e.querySelectorAll(".settings-tab[data-tab]").forEach(s=>{s.addEventListener("click",()=>hm(s.dataset.tab))});const t=e.querySelector("#project-settings-tab-general .btn-primary");t&&t.addEventListener("click",()=>Vw());const n=e.querySelector("#project-settings-tab-rules .btn-primary");n&&n.addEventListener("click",()=>Kw()),Object.entries({"project-settings-tab-sprint-rituals":"every_sprint","project-settings-tab-close-rituals":"ticket_close","project-settings-tab-claim-rituals":"ticket_claim"}).forEach(([s,o])=>{const a=e.querySelector(`#${s} .btn-primary`);a&&a.addEventListener("click",()=>Yw(o))})}function rL(){const e=document.getElementById("doc-view-list");e&&e.addEventListener("click",()=>af("list"));const t=document.getElementById("doc-view-grid");t&&t.addEventListener("click",()=>af("grid"));const n=document.getElementById("doc-select-btn");n&&n.addEventListener("click",()=>rf());const i=document.getElementById("doc-search");i&&i.addEventListener("input",()=>h$());const s=document.getElementById("doc-sort");s&&s.addEventListener("change",()=>tn())}function lL(){const e=document.getElementById("my-issues-status-filter");e&&e.addEventListener("change",()=>Ef())}function cL(){const e=document.getElementById("issue-search");e&&e.addEventListener("input",()=>EE());const t=document.getElementById("filter-menu-btn");t&&t.addEventListener("click",()=>oE());const n=document.getElementById("display-menu-btn");n&&n.addEventListener("click",()=>aE()),document.querySelectorAll(".multi-select-btn").forEach(g=>{const b=g.parentElement;b!=null&&b.querySelector("#status-filter-dropdown")?g.addEventListener("click",()=>Xa("status-filter-dropdown")):b!=null&&b.querySelector("#priority-filter-dropdown")?g.addEventListener("click",()=>Xa("priority-filter-dropdown")):b!=null&&b.querySelector("#label-filter-dropdown")?g.addEventListener("click",()=>Xa("label-filter-dropdown")):b!=null&&b.querySelector("#exclude-label-filter-dropdown")&&g.addEventListener("click",()=>Xa("exclude-label-filter-dropdown"))});const i=document.getElementById("status-filter-dropdown");if(i){i.querySelectorAll('input[type="checkbox"]').forEach(b=>{b.addEventListener("change",()=>Ja())});const g=i.querySelector(".btn-small");g&&g.addEventListener("click",()=>er())}const s=document.getElementById("priority-filter-dropdown");if(s){s.querySelectorAll('input[type="checkbox"]').forEach(b=>{b.addEventListener("change",()=>Qc())});const g=s.querySelector(".btn-small");g&&g.addEventListener("click",()=>Zc())}const o=document.getElementById("label-filter-dropdown");if(o){const g=o.querySelector(".btn-small");g&&g.addEventListener("click",()=>tr())}const a=document.getElementById("exclude-label-filter-dropdown");if(a){const g=a.querySelector(".btn-small");g&&g.addEventListener("click",()=>nr())}const r=document.getElementById("issue-type-filter");r&&r.addEventListener("change",()=>ct());const l=document.getElementById("assignee-filter");l&&l.addEventListener("change",()=>ct());const c=document.getElementById("sprint-filter");c&&c.addEventListener("change",()=>ct());const d=document.getElementById("sort-by-select");d&&d.addEventListener("change",()=>Ht());const p=document.getElementById("group-by-select");p&&p.addEventListener("change",()=>rg());const f=document.querySelector(".quick-create-input");f&&f.addEventListener("keydown",g=>sL(g))}function lb(e){ic(e);for(const t of["mouseenter","focus","pointerdown","contextmenu"])e.addEventListener(t,()=>ic(e),{passive:!0})}function dL(){mt(a=>{a==="currentProject"&&lk()});const e=document.querySelector(".team-selector");e&&e.addEventListener("click",()=>yh());const t=document.querySelector(".sidebar-create-btn");t&&t.addEventListener("click",()=>to()),document.querySelectorAll(".sidebar-nav .nav-item[data-view]").forEach(a=>{lb(a),a.addEventListener("click",r=>{r.metaKey||r.ctrlKey||r.shiftKey||r.altKey||r.button!==0||(r.preventDefault(),N(a.dataset.view),r.detail>0&&Av())})}),document.querySelectorAll(".issues-layout-toggle a[data-view]").forEach(a=>{lb(a),a.addEventListener("click",r=>{var c;if(r.metaKey||r.ctrlKey||r.shiftKey||r.altKey||r.button!==0)return;r.preventDefault();const l=a.dataset.view;C()!==l&&N(l),(c=document.querySelector(`#${l}-view .issues-layout-toggle a[data-view="${l}"]`))==null||c.focus()})});const n=document.querySelector(".user-menu");n&&n.addEventListener("click",()=>gS());const i=document.querySelector(".sidebar-backdrop");i&&i.addEventListener("click",()=>Vo());const s=document.getElementById("hamburger-btn");s&&s.addEventListener("click",()=>iL());const o=document.querySelector(".mobile-fab");o&&o.addEventListener("click",()=>to())}function uL(e){Vo(),Cn()&&N(C()),C()==="query"?r1(e):e?$t(e):rm()}function cb(){return uw(document.getElementById(va),{returnFocus:!0})}se({"navigate-to":(e,t)=>{N(t.view)},"switch-project":(e,t,n)=>{e.type==="change"&&uL(n.value)},showCreateIssueModal:()=>to(),showCreateEpicModal:()=>w1(),"retry-load-epics":()=>An(),showCreateProjectModal:()=>um(),showCreateDocumentModal:()=>pf(),showCreateTeamModal:()=>Ih(),showEditTeamModal:()=>LS(),showInviteModal:()=>_h(),showCreateApiKeyModal:()=>L0(),showCreateAgentModal:()=>bk(),resetOnboarding:()=>Dh(),logout:()=>Qh(),navigateToProjects:()=>N("projects")});async function pL(){if(!h.getToken()){await zh();return}xm();const e=h.getMyTeams();e.catch(()=>{});const t=h.getMe(),n=await Jy(Mp(h.getToken()));if(n){t.then(i=>{Dt(i),Br()},async i=>{if((i==null?void 0:i.status)===401||(i==null?void 0:i.status)===403){h.logout(),await Rl(),window.location.reload();return}console.error("Failed to confirm the session on boot:",i),$("Showing saved data — check your connection and reload","error")}),Dt(n.user),await si({teamsRequest:e,snapshot:n});return}try{const i=await t;Dt(i),await si({teamsRequest:e})}catch(i){if((i==null?void 0:i.status)===401||(i==null?void 0:i.status)===403){h.logout(),await zh();return}console.error("Failed to load current user on boot:",i),To(),$("Failed to load your session — check your connection and retry","error")}}document.addEventListener("DOMContentLoaded",async()=>{var e;Aw(),lx(),S0(),dL(),oL(),lL(),cL(),aL(),rL(),mL(),pw(),(e=document.querySelector(`[data-picker-for="${va}"]`))==null||e.setAttribute("aria-keyshortcuts","P"),fL(),IT({api:h}),jT(),await pL()});function mL(){const e=document.getElementById("theme-toggle");if(!e)return;const t=jy()==="light";document.body.classList.toggle("theme-light",t),e.checked=t,e.addEventListener("change",()=>{const n=e.checked;document.body.classList.toggle("theme-light",n),Py(n?"light":"dark")})}function fL(){document.addEventListener("click",e=>{const t=e.target.closest("a.issue-link");if(!t||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;const i=(t.getAttribute("href")||"").match(/^(?:#)?\/issue\/([^/?#]+)$/);if(!i)return;let s;try{s=decodeURIComponent(i[1])}catch{return}e.preventDefault(),oc(s)})}async function gL(e){try{await Ie(e,!1)}catch{N("documents",!1)}}document.addEventListener("keydown",B1({getCurrentView:C,getSelectedIndex:Kp,setSelectedIndex:Nn,viewIssue:ue,showEditIssueModal:Fg,showInlineDropdown:Vc,isInlineDropdownOpen:Jn,isModalOpen:We,isCommandPaletteOpen:Ln,isDetailViewActive:Cn,beforeNavigate:ed})),document.addEventListener("keydown",D1({getCurrentView:C,getSelectedIndex:ww,setSelectedIndex:Wp,viewDocument:Ie,showEditDocumentModal:mf,isModalOpen:We,isCommandPaletteOpen:Ln,isDetailViewActive:Cn})),document.addEventListener("keydown",R1({getCurrentView:C,getSelectedIndex:Yp,setSelectedIndex:da,viewIssue:ue,isModalOpen:We,isCommandPaletteOpen:Ln,isDetailViewActive:Cn})),document.addEventListener("keydown",M1({getCurrentView:C,getSelectedIndex:kw,setSelectedIndex:ua,toggleInboxExpand:lS,collapseInboxExpand:RI,archiveInboxEntry:rS,isInlineDropdownOpen:Jn,isEscapeLayerAbove:()=>document.body.classList.contains("sidebar-open")||["team-dropdown","user-dropdown"].some(e=>{const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")}),isModalOpen:We,isCommandPaletteOpen:Ln,isDetailViewActive:Cn})),document.addEventListener("keydown",j1()),document.addEventListener("keydown",wu({view:"sprints",selector:"#sprints-list .sprint-card",open:e=>{e.dataset.sprintId&&xi(e.dataset.sprintId)},getCurrentView:C,getSelectedIndex:$w,setSelectedIndex:Qp,isModalOpen:We,isCommandPaletteOpen:Ln,isDetailViewActive:Cn})),document.addEventListener("keydown",wu({view:"epics",selector:"#epics-list .epic-row",open:e=>{e.dataset.identifier&&Im(e.dataset.identifier)},getCurrentView:C,getSelectedIndex:_w,setSelectedIndex:Bs,isModalOpen:We,isCommandPaletteOpen:Ln,isDetailViewActive:Cn})),document.addEventListener("keydown",wu({view:"my-issues",selector:"#my-issues-list .issue-row",open:e=>{var t;return(t=e.querySelector(".issue-title"))==null?void 0:t.click()},getCurrentView:C,getSelectedIndex:h_,setSelectedIndex:v_,isInlineDropdownOpen:Jn,isModalOpen:We,isCommandPaletteOpen:Ln,isDetailViewActive:Cn}));function db(){var e;z0(C())||(N("issues",!0,{transition:!1}),(e=document.getElementById("issue-search"))==null||e.focus())}function hL(){const e=t=>{const n=document.getElementById(t);return!!n&&!n.classList.contains("hidden")};return e("team-dropdown")||e("user-dropdown")||e("filter-menu-dropdown")||e("display-menu-dropdown")||!!document.querySelector("#issue-detail-view details.related-add[open]")||p$()}document.addEventListener("keydown",A1({closeModal:H,closeSidebar:Vo,navigateTo:N,openProjectSwitcher:cb,showCreateIssueModal:to,showKeyboardShortcutsHelp:sv,isModalOpen:We,focusSearch:db,isInlineDropdownOpen:Jn,closeInlineDropdowns:bw,isModalDirty:hw,focusModalField:Gp,closeDropdowns:()=>{document.getElementById("team-dropdown").classList.add("hidden"),document.getElementById("user-dropdown").classList.add("hidden"),Bi()},isDetailViewActive:()=>{var e;return!((e=document.getElementById("issue-detail-view"))!=null&&e.classList.contains("hidden"))},isMenuOpen:hL,leaveDetailView:()=>{var e;return(e=document.querySelector("#issue-detail-view .back-link"))==null?void 0:e.click()}})),N0([{id:"nav-my-issues",title:"Home",subtitle:"View issues assigned to you",icon:"👤",shortcut:"M",action:()=>N("my-issues"),category:"Navigation"},{id:"nav-issues",title:"Issues",subtitle:"View all issues",icon:"📋",shortcut:"I",action:()=>N("issues"),category:"Navigation"},{id:"nav-board",title:"Board",subtitle:"Issues laid out by status",icon:"📊",shortcut:"B",action:()=>N("board"),category:"Navigation"},{id:"switch-project",title:"Switch project",subtitle:"Change the project every view shows",icon:"🔀",shortcut:"P",action:()=>cb(),category:"Navigation"},{id:"nav-projects",title:"Go to Projects",subtitle:"View all projects",icon:"📁",shortcut:"G P",action:()=>N("projects"),category:"Navigation"},{id:"nav-sprints",title:"Go to Sprints",subtitle:"View all sprints",icon:"🏃",shortcut:"G S",action:()=>N("sprints"),category:"Navigation"},{id:"nav-documents",title:"Go to Documents",subtitle:"View all documents",icon:"📄",shortcut:"G D",action:()=>N("documents"),category:"Navigation"},{id:"nav-epics",title:"Go to Epics",subtitle:"View all epics",icon:"🎯",shortcut:"G E",action:()=>N("epics"),category:"Navigation"},{id:"nav-rituals",title:"Go to Rituals",subtitle:"The rituals tabs in Project settings",icon:"🔮",shortcut:"G R",action:()=>N("rituals"),category:"Navigation"},{id:"nav-inbox",title:"Go to Inbox",subtitle:"Approvals, mentions and assignments awaiting you",icon:"📥",shortcut:"G W",action:()=>N("inbox"),category:"Navigation"},{id:"nav-team",title:"Go to People",subtitle:"Everyone on the team, people and agents",icon:"👥",shortcut:"G T",action:()=>N("people"),category:"Navigation"},{id:"nav-settings",title:"Go to Settings",subtitle:"Project and team settings",icon:"⚙️",shortcut:"G ,",action:()=>N("settings"),category:"Navigation"},{id:"create-issue",title:"Create Issue",subtitle:"Add a new issue",icon:"➕",shortcut:"C",action:()=>{N("issues"),setTimeout(to,100)},category:"Create"},{id:"create-project",title:"Create Project",subtitle:"Start a new project",icon:"📁",action:()=>{N("projects"),setTimeout(um,100)},category:"Create"},{id:"create-document",title:"Create Document",subtitle:"Write a new document",icon:"📝",action:()=>{N("documents"),setTimeout(pf,100)},category:"Create"},{id:"create-team",title:"Create Team",subtitle:"Start a new team",icon:"👥",action:()=>Ih(),category:"Create"},{id:"search-issues",title:"Search Issues",subtitle:"Find issues by title or ID",icon:"🔍",shortcut:"/",action:db,category:"Actions"},{id:"invite-member",title:"Invite Team Member",subtitle:"Send an invitation",icon:"✉️",action:()=>{N("people"),setTimeout(_h,100)},category:"Actions"},{id:"show-shortcuts",title:"Keyboard Shortcuts",subtitle:"View all shortcuts",icon:"⌨️",shortcut:"?",action:()=>sv(),category:"Help"},{id:"show-me-around",title:"Show Me Around",subtitle:"Replay the onboarding tour",icon:"🎓",action:()=>Dh(),category:"Help"},{id:"logout",title:"Sign Out",subtitle:"Log out of your account",icon:"🚪",action:()=>Qh(),category:"Account"}]),document.addEventListener("keydown",C1({isModalOpen:We,getModalForm:()=>document.querySelector("#modal-content form"),getModalPrimaryBtn:()=>document.querySelector("#modal-content .btn-primary"),isCommandPaletteOpen:Ln,openCommandPalette:O0,closeCommandPalette:Rr})),window.marked=Z,window.DOMPurify=aa,console.log("Chaotic frontend loaded via Vite")})();
