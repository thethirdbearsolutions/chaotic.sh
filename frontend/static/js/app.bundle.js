var o2=Object.defineProperty;var a2=(nn,Ge,zn)=>Ge in nn?o2(nn,Ge,{enumerable:!0,configurable:!0,writable:!0,value:zn}):nn[Ge]=zn;var pe=(nn,Ge,zn)=>a2(nn,typeof Ge!="symbol"?Ge+"":Ge,zn);(function(){"use strict";var zp;function nn(){return{async:!1,breaks:!1,extensions:null,gfm:!0,hooks:null,pedantic:!1,renderer:null,silent:!1,tokenizer:null,walkTokens:null}}var Ge=nn();function zn(e){Ge=e}var Hs={exec:()=>null};function ee(e,t=""){let n=typeof e=="string"?e:e.source;const i={replace:(s,o)=>{let a=typeof o=="string"?o:o.source;return a=a.replace(ze.caret,"$1"),n=n.replace(s,a),i},getRegex:()=>new RegExp(n,t)};return i}var ze={codeRemoveIndent:/^(?: {1,4}| {0,3}\t)/gm,outputLinkReplace:/\\([\[\]])/g,indentCodeCompensation:/^(\s+)(?:```)/,beginningSpace:/^\s+/,endingHash:/#$/,startingSpaceChar:/^ /,endingSpaceChar:/ $/,nonSpaceChar:/[^ ]/,newLineCharGlobal:/\n/g,tabCharGlobal:/\t/g,multipleSpaceGlobal:/\s+/g,blankLine:/^[ \t]*$/,doubleBlankLine:/\n[ \t]*\n[ \t]*$/,blockquoteStart:/^ {0,3}>/,blockquoteSetextReplace:/\n {0,3}((?:=+|-+) *)(?=\n|$)/g,blockquoteSetextReplace2:/^ {0,3}>[ \t]?/gm,listReplaceTabs:/^\t+/,listReplaceNesting:/^ {1,4}(?=( {4})*[^ ])/g,listIsTask:/^\[[ xX]\] /,listReplaceTask:/^\[[ xX]\] +/,anyLine:/\n.*\n/,hrefBrackets:/^<(.*)>$/,tableDelimiter:/[:|]/,tableAlignChars:/^\||\| *$/g,tableRowBlankLine:/\n[ \t]*$/,tableAlignRight:/^ *-+: *$/,tableAlignCenter:/^ *:-+: *$/,tableAlignLeft:/^ *:-+ *$/,startATag:/^<a /i,endATag:/^<\/a>/i,startPreScriptTag:/^<(pre|code|kbd|script)(\s|>)/i,endPreScriptTag:/^<\/(pre|code|kbd|script)(\s|>)/i,startAngleBracket:/^</,endAngleBracket:/>$/,pedanticHrefTitle:/^([^'"]*[^\s])\s+(['"])(.*)\2/,unicodeAlphaNumeric:/[\p{L}\p{N}]/u,escapeTest:/[&<>"']/,escapeReplace:/[&<>"']/g,escapeTestNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/,escapeReplaceNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,unescapeTest:/&(#(?:\d+)|(?:#x[0-9A-Fa-f]+)|(?:\w+));?/ig,caret:/(^|[^\[])\^/g,percentDecode:/%25/g,findPipe:/\|/g,splitPipe:/ \|/,slashPipe:/\\\|/g,carriageReturn:/\r\n|\r/g,spaceLine:/^ +$/gm,notSpaceStart:/^\S*/,endingNewline:/\n$/,listItemRegex:e=>new RegExp(`^( {0,3}${e})((?:[	 ][^\\n]*)?(?:\\n|$))`),nextBulletRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`),hrRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}((?:- *){3,}|(?:_ *){3,}|(?:\\* *){3,})(?:\\n+|$)`),fencesBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}(?:\`\`\`|~~~)`),headingBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}#`),htmlBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}<(?:[a-z].*>|!--)`,"i")},dw=/^(?:[ \t]*(?:\n|$))+/,uw=/^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/,pw=/^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}\1[~`]* *(?=\n|$)|$)/,Fs=/^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/,mw=/^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/,Zl=/(?:[*+-]|\d{1,9}[.)])/,sm=/^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?!\s*?\n|bull |blockCode|fences|blockquote|heading|html|table))+?)\n {0,3}(=+|-+) *(?:\n+|$)/,om=ee(sm).replace(/bull/g,Zl).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}/).replace(/html/g,/ {0,3}<[^\n>]+>\n/).replace(/\|table/g,"").getRegex(),fw=ee(sm).replace(/bull/g,Zl).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}/).replace(/html/g,/ {0,3}<[^\n>]+>\n/).replace(/table/g,/ {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).getRegex(),Xl=/^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table| +\n)[^\n]+)*)/,hw=/^[^\n]+/,Jl=/(?!\s*\])(?:\\.|[^\[\]\\])+/,gw=ee(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<.*?>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label",Jl).replace("title",/(?:"(?:\\"?|[^"\\])*"|'[^'\n]*(?:\n[^'\n]+)*\n?'|\([^()]*\))/).getRegex(),vw=ee(/^( {0,3}bull)([ \t][^\n]+?)?(?:\n|$)/).replace(/bull/g,Zl).getRegex(),Ca="address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul",ec=/<!--(?:-?>|[\s\S]*?(?:-->|$))/,bw=ee("^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n+|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>\\n*|$)|<![A-Z][\\s\\S]*?(?:>\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>\\n*|$)|</?(tag)(?: +|\\n|/?>)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!script|pre|style|textarea)([a-z][\\w-]*)(?:attribute)*? */?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</(?!script|pre|style|textarea)[a-z][\\w-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))","i").replace("comment",ec).replace("tag",Ca).replace("attribute",/ +[a-zA-Z:_][\w.:-]*(?: *= *"[^"\n]*"| *= *'[^'\n]*'| *= *[^\s"'=<>`]+)?/).getRegex(),am=ee(Xl).replace("hr",Fs).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("|lheading","").replace("|table","").replace("blockquote"," {0,3}>").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",Ca).getRegex(),yw=ee(/^( {0,3}> ?(paragraph|[^\n]*)(?:\n|$))+/).replace("paragraph",am).getRegex(),tc={blockquote:yw,code:uw,def:gw,fences:pw,heading:mw,hr:Fs,html:bw,lheading:om,list:vw,newline:dw,paragraph:am,table:Hs,text:hw},rm=ee("^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr",Fs).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("blockquote"," {0,3}>").replace("code","(?: {4}| {0,3}	)[^\\n]").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",Ca).getRegex(),ww={...tc,lheading:fw,table:rm,paragraph:ee(Xl).replace("hr",Fs).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("|lheading","").replace("table",rm).replace("blockquote"," {0,3}>").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",Ca).getRegex()},$w={...tc,html:ee(`^ *(?:comment *(?:\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1> *(?:\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?> *(?:\\n{2,}|\\s*$))`).replace("comment",ec).replace(/tag/g,"(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(),def:/^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/,heading:/^(#{1,6})(.*)(?:\n+|$)/,fences:Hs,lheading:/^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/,paragraph:ee(Xl).replace("hr",Fs).replace("heading",` *#{1,6} *[^
]`).replace("lheading",om).replace("|table","").replace("blockquote"," {0,3}>").replace("|fences","").replace("|list","").replace("|html","").replace("|tag","").getRegex()},kw=/^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/,_w=/^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/,lm=/^( {2,}|\\)\n(?!\s*$)/,Ew=/^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/,Ba=/[\p{P}\p{S}]/u,nc=/[\s\p{P}\p{S}]/u,cm=/[^\s\p{P}\p{S}]/u,xw=ee(/^((?![*_])punctSpace)/,"u").replace(/punctSpace/g,nc).getRegex(),dm=/(?!~)[\p{P}\p{S}]/u,Iw=/(?!~)[\s\p{P}\p{S}]/u,Sw=/(?:[^\s\p{P}\p{S}]|~)/u,Tw=/\[[^[\]]*?\]\((?:\\.|[^\\\(\)]|\((?:\\.|[^\\\(\)])*\))*\)|`[^`]*?`|<[^<>]*?>/g,um=/^(?:\*+(?:((?!\*)punct)|[^\s*]))|^_+(?:((?!_)punct)|([^\s_]))/,Lw=ee(um,"u").replace(/punct/g,Ba).getRegex(),Aw=ee(um,"u").replace(/punct/g,dm).getRegex(),pm="^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)",Cw=ee(pm,"gu").replace(/notPunctSpace/g,cm).replace(/punctSpace/g,nc).replace(/punct/g,Ba).getRegex(),Bw=ee(pm,"gu").replace(/notPunctSpace/g,Sw).replace(/punctSpace/g,Iw).replace(/punct/g,dm).getRegex(),Dw=ee("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)","gu").replace(/notPunctSpace/g,cm).replace(/punctSpace/g,nc).replace(/punct/g,Ba).getRegex(),Mw=ee(/\\(punct)/,"gu").replace(/punct/g,Ba).getRegex(),Rw=ee(/^<(scheme:[^\s\x00-\x1f<>]*|email)>/).replace("scheme",/[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email",/[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex(),jw=ee(ec).replace("(?:-->|$)","-->").getRegex(),Pw=ee("^comment|^</[a-zA-Z][\\w:-]*\\s*>|^<[a-zA-Z][\\w-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment",jw).replace("attribute",/\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex(),Da=/(?:\[(?:\\.|[^\[\]\\])*\]|\\.|`[^`]*`|[^\[\]\\`])*?/,qw=ee(/^!?\[(label)\]\(\s*(href)(?:(?:[ \t]*(?:\n[ \t]*)?)(title))?\s*\)/).replace("label",Da).replace("href",/<(?:\\.|[^\n<>\\])+>|[^ \t\n\x00-\x1f]*/).replace("title",/"(?:\\"?|[^"\\])*"|'(?:\\'?|[^'\\])*'|\((?:\\\)?|[^)\\])*\)/).getRegex(),mm=ee(/^!?\[(label)\]\[(ref)\]/).replace("label",Da).replace("ref",Jl).getRegex(),fm=ee(/^!?\[(ref)\](?:\[\])?/).replace("ref",Jl).getRegex(),Nw=ee("reflink|nolink(?!\\()","g").replace("reflink",mm).replace("nolink",fm).getRegex(),ic={_backpedal:Hs,anyPunctuation:Mw,autolink:Rw,blockSkip:Tw,br:lm,code:_w,del:Hs,emStrongLDelim:Lw,emStrongRDelimAst:Cw,emStrongRDelimUnd:Dw,escape:kw,link:qw,nolink:fm,punctuation:xw,reflink:mm,reflinkSearch:Nw,tag:Pw,text:Ew,url:Hs},Ow={...ic,link:ee(/^!?\[(label)\]\((.*?)\)/).replace("label",Da).getRegex(),reflink:ee(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label",Da).getRegex()},sc={...ic,emStrongRDelimAst:Bw,emStrongLDelim:Aw,url:ee(/^((?:ftp|https?):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/,"i").replace("email",/[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![-_])/).getRegex(),_backpedal:/(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/,del:/^(~~?)(?=[^\s~])((?:\\.|[^\\])*?(?:\\.|[^\s~\\]))\1(?=[^~]|$)/,text:/^([`~]+|[^`~])(?:(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|https?:\/\/|ftp:\/\/|www\.|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)))/},Hw={...sc,br:ee(lm).replace("{2,}","*").getRegex(),text:ee(sc.text).replace("\\b_","\\b_| {2,}\\n").replace(/\{2,\}/g,"*").getRegex()},Ma={normal:tc,gfm:ww,pedantic:$w},Us={normal:ic,gfm:sc,breaks:Hw,pedantic:Ow},Fw={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"},hm=e=>Fw[e];function Rt(e,t){if(t){if(ze.escapeTest.test(e))return e.replace(ze.escapeReplace,hm)}else if(ze.escapeTestNoEncode.test(e))return e.replace(ze.escapeReplaceNoEncode,hm);return e}function gm(e){try{e=encodeURI(e).replace(ze.percentDecode,"%")}catch{return null}return e}function vm(e,t){var o;const n=e.replace(ze.findPipe,(a,r,l)=>{let c=!1,d=r;for(;--d>=0&&l[d]==="\\";)c=!c;return c?"|":" |"}),i=n.split(ze.splitPipe);let s=0;if(i[0].trim()||i.shift(),i.length>0&&!((o=i.at(-1))!=null&&o.trim())&&i.pop(),t)if(i.length>t)i.splice(t);else for(;i.length<t;)i.push("");for(;s<i.length;s++)i[s]=i[s].trim().replace(ze.slashPipe,"|");return i}function Gs(e,t,n){const i=e.length;if(i===0)return"";let s=0;for(;s<i&&e.charAt(i-s-1)===t;)s++;return e.slice(0,i-s)}function Uw(e,t){if(e.indexOf(t[1])===-1)return-1;let n=0;for(let i=0;i<e.length;i++)if(e[i]==="\\")i++;else if(e[i]===t[0])n++;else if(e[i]===t[1]&&(n--,n<0))return i;return n>0?-2:-1}function bm(e,t,n,i,s){const o=t.href,a=t.title||null,r=e[1].replace(s.other.outputLinkReplace,"$1");i.state.inLink=!0;const l={type:e[0].charAt(0)==="!"?"image":"link",raw:n,href:o,title:a,text:r,tokens:i.inlineTokens(r)};return i.state.inLink=!1,l}function Gw(e,t,n){const i=e.match(n.other.indentCodeCompensation);if(i===null)return t;const s=i[1];return t.split(`
`).map(o=>{const a=o.match(n.other.beginningSpace);if(a===null)return o;const[r]=a;return r.length>=s.length?o.slice(s.length):o}).join(`
`)}var Ra=class{constructor(e){pe(this,"options");pe(this,"rules");pe(this,"lexer");this.options=e||Ge}space(e){const t=this.rules.block.newline.exec(e);if(t&&t[0].length>0)return{type:"space",raw:t[0]}}code(e){const t=this.rules.block.code.exec(e);if(t){const n=t[0].replace(this.rules.other.codeRemoveIndent,"");return{type:"code",raw:t[0],codeBlockStyle:"indented",text:this.options.pedantic?n:Gs(n,`
`)}}}fences(e){const t=this.rules.block.fences.exec(e);if(t){const n=t[0],i=Gw(n,t[3]||"",this.rules);return{type:"code",raw:n,lang:t[2]?t[2].trim().replace(this.rules.inline.anyPunctuation,"$1"):t[2],text:i}}}heading(e){const t=this.rules.block.heading.exec(e);if(t){let n=t[2].trim();if(this.rules.other.endingHash.test(n)){const i=Gs(n,"#");(this.options.pedantic||!i||this.rules.other.endingSpaceChar.test(i))&&(n=i.trim())}return{type:"heading",raw:t[0],depth:t[1].length,text:n,tokens:this.lexer.inline(n)}}}hr(e){const t=this.rules.block.hr.exec(e);if(t)return{type:"hr",raw:Gs(t[0],`
`)}}blockquote(e){const t=this.rules.block.blockquote.exec(e);if(t){let n=Gs(t[0],`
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
`,e=e.substring(U.length+1),p=P.slice(v)}}s.loose||(a?s.loose=!0:this.rules.other.doubleBlankLine.test(c)&&(a=!0));let w=null,y;this.options.gfm&&(w=this.rules.other.listIsTask.exec(d),w&&(y=w[0]!=="[ ] ",d=d.replace(this.rules.other.listReplaceTask,""))),s.items.push({type:"list_item",raw:c,task:!!w,checked:y,loose:!1,text:d,tokens:[]}),s.raw+=c}const r=s.items.at(-1);if(r)r.raw=r.raw.trimEnd(),r.text=r.text.trimEnd();else return;s.raw=s.raw.trimEnd();for(let l=0;l<s.items.length;l++)if(this.lexer.state.top=!1,s.items[l].tokens=this.lexer.blockTokens(s.items[l].text,[]),!s.loose){const c=s.items[l].tokens.filter(p=>p.type==="space"),d=c.length>0&&c.some(p=>this.rules.other.anyLine.test(p.raw));s.loose=d}if(s.loose)for(let l=0;l<s.items.length;l++)s.items[l].loose=!0;return s}}html(e){const t=this.rules.block.html.exec(e);if(t)return{type:"html",block:!0,raw:t[0],pre:t[1]==="pre"||t[1]==="script"||t[1]==="style",text:t[0]}}def(e){const t=this.rules.block.def.exec(e);if(t){const n=t[1].toLowerCase().replace(this.rules.other.multipleSpaceGlobal," "),i=t[2]?t[2].replace(this.rules.other.hrefBrackets,"$1").replace(this.rules.inline.anyPunctuation,"$1"):"",s=t[3]?t[3].substring(1,t[3].length-1).replace(this.rules.inline.anyPunctuation,"$1"):t[3];return{type:"def",tag:n,raw:t[0],href:i,title:s}}}table(e){var a;const t=this.rules.block.table.exec(e);if(!t||!this.rules.other.tableDelimiter.test(t[2]))return;const n=vm(t[1]),i=t[2].replace(this.rules.other.tableAlignChars,"").split("|"),s=(a=t[3])!=null&&a.trim()?t[3].replace(this.rules.other.tableRowBlankLine,"").split(`
`):[],o={type:"table",raw:t[0],header:[],align:[],rows:[]};if(n.length===i.length){for(const r of i)this.rules.other.tableAlignRight.test(r)?o.align.push("right"):this.rules.other.tableAlignCenter.test(r)?o.align.push("center"):this.rules.other.tableAlignLeft.test(r)?o.align.push("left"):o.align.push(null);for(let r=0;r<n.length;r++)o.header.push({text:n[r],tokens:this.lexer.inline(n[r]),header:!0,align:o.align[r]});for(const r of s)o.rows.push(vm(r,o.header.length).map((l,c)=>({text:l,tokens:this.lexer.inline(l),header:!1,align:o.align[c]})));return o}}lheading(e){const t=this.rules.block.lheading.exec(e);if(t)return{type:"heading",raw:t[0],depth:t[2].charAt(0)==="="?1:2,text:t[1],tokens:this.lexer.inline(t[1])}}paragraph(e){const t=this.rules.block.paragraph.exec(e);if(t){const n=t[1].charAt(t[1].length-1)===`
`?t[1].slice(0,-1):t[1];return{type:"paragraph",raw:t[0],text:n,tokens:this.lexer.inline(n)}}}text(e){const t=this.rules.block.text.exec(e);if(t)return{type:"text",raw:t[0],text:t[0],tokens:this.lexer.inline(t[0])}}escape(e){const t=this.rules.inline.escape.exec(e);if(t)return{type:"escape",raw:t[0],text:t[1]}}tag(e){const t=this.rules.inline.tag.exec(e);if(t)return!this.lexer.state.inLink&&this.rules.other.startATag.test(t[0])?this.lexer.state.inLink=!0:this.lexer.state.inLink&&this.rules.other.endATag.test(t[0])&&(this.lexer.state.inLink=!1),!this.lexer.state.inRawBlock&&this.rules.other.startPreScriptTag.test(t[0])?this.lexer.state.inRawBlock=!0:this.lexer.state.inRawBlock&&this.rules.other.endPreScriptTag.test(t[0])&&(this.lexer.state.inRawBlock=!1),{type:"html",raw:t[0],inLink:this.lexer.state.inLink,inRawBlock:this.lexer.state.inRawBlock,block:!1,text:t[0]}}link(e){const t=this.rules.inline.link.exec(e);if(t){const n=t[2].trim();if(!this.options.pedantic&&this.rules.other.startAngleBracket.test(n)){if(!this.rules.other.endAngleBracket.test(n))return;const o=Gs(n.slice(0,-1),"\\");if((n.length-o.length)%2===0)return}else{const o=Uw(t[2],"()");if(o===-2)return;if(o>-1){const r=(t[0].indexOf("!")===0?5:4)+t[1].length+o;t[2]=t[2].substring(0,o),t[0]=t[0].substring(0,r).trim(),t[3]=""}}let i=t[2],s="";if(this.options.pedantic){const o=this.rules.other.pedanticHrefTitle.exec(i);o&&(i=o[1],s=o[3])}else s=t[3]?t[3].slice(1,-1):"";return i=i.trim(),this.rules.other.startAngleBracket.test(i)&&(this.options.pedantic&&!this.rules.other.endAngleBracket.test(n)?i=i.slice(1):i=i.slice(1,-1)),bm(t,{href:i&&i.replace(this.rules.inline.anyPunctuation,"$1"),title:s&&s.replace(this.rules.inline.anyPunctuation,"$1")},t[0],this.lexer,this.rules)}}reflink(e,t){let n;if((n=this.rules.inline.reflink.exec(e))||(n=this.rules.inline.nolink.exec(e))){const i=(n[2]||n[1]).replace(this.rules.other.multipleSpaceGlobal," "),s=t[i.toLowerCase()];if(!s){const o=n[0].charAt(0);return{type:"text",raw:o,text:o}}return bm(n,s,n[0],this.lexer,this.rules)}}emStrong(e,t,n=""){let i=this.rules.inline.emStrongLDelim.exec(e);if(!i||i[3]&&n.match(this.rules.other.unicodeAlphaNumeric))return;if(!(i[1]||i[2]||"")||!n||this.rules.inline.punctuation.exec(n)){const o=[...i[0]].length-1;let a,r,l=o,c=0;const d=i[0][0]==="*"?this.rules.inline.emStrongRDelimAst:this.rules.inline.emStrongRDelimUnd;for(d.lastIndex=0,t=t.slice(-1*e.length+o);(i=d.exec(t))!=null;){if(a=i[1]||i[2]||i[3]||i[4]||i[5]||i[6],!a)continue;if(r=[...a].length,i[3]||i[4]){l+=r;continue}else if((i[5]||i[6])&&o%3&&!((o+r)%3)){c+=r;continue}if(l-=r,l>0)continue;r=Math.min(r,r+l+c);const p=[...i[0]][0].length,f=e.slice(0,o+i.index+p+r);if(Math.min(o,r)%2){const v=f.slice(1,-1);return{type:"em",raw:f,text:v,tokens:this.lexer.inlineTokens(v)}}const h=f.slice(2,-2);return{type:"strong",raw:f,text:h,tokens:this.lexer.inlineTokens(h)}}}}codespan(e){const t=this.rules.inline.code.exec(e);if(t){let n=t[2].replace(this.rules.other.newLineCharGlobal," ");const i=this.rules.other.nonSpaceChar.test(n),s=this.rules.other.startingSpaceChar.test(n)&&this.rules.other.endingSpaceChar.test(n);return i&&s&&(n=n.substring(1,n.length-1)),{type:"codespan",raw:t[0],text:n}}}br(e){const t=this.rules.inline.br.exec(e);if(t)return{type:"br",raw:t[0]}}del(e){const t=this.rules.inline.del.exec(e);if(t)return{type:"del",raw:t[0],text:t[2],tokens:this.lexer.inlineTokens(t[2])}}autolink(e){const t=this.rules.inline.autolink.exec(e);if(t){let n,i;return t[2]==="@"?(n=t[1],i="mailto:"+n):(n=t[1],i=n),{type:"link",raw:t[0],text:n,href:i,tokens:[{type:"text",raw:n,text:n}]}}}url(e){var n;let t;if(t=this.rules.inline.url.exec(e)){let i,s;if(t[2]==="@")i=t[0],s="mailto:"+i;else{let o;do o=t[0],t[0]=((n=this.rules.inline._backpedal.exec(t[0]))==null?void 0:n[0])??"";while(o!==t[0]);i=t[0],t[1]==="www."?s="http://"+t[0]:s=t[0]}return{type:"link",raw:t[0],text:i,href:s,tokens:[{type:"text",raw:i,text:i}]}}}inlineText(e){const t=this.rules.inline.text.exec(e);if(t){const n=this.lexer.state.inRawBlock;return{type:"text",raw:t[0],text:t[0],escaped:n}}}},sn=class nm{constructor(t){pe(this,"tokens");pe(this,"options");pe(this,"state");pe(this,"tokenizer");pe(this,"inlineQueue");this.tokens=[],this.tokens.links=Object.create(null),this.options=t||Ge,this.options.tokenizer=this.options.tokenizer||new Ra,this.tokenizer=this.options.tokenizer,this.tokenizer.options=this.options,this.tokenizer.lexer=this,this.inlineQueue=[],this.state={inLink:!1,inRawBlock:!1,top:!0};const n={other:ze,block:Ma.normal,inline:Us.normal};this.options.pedantic?(n.block=Ma.pedantic,n.inline=Us.pedantic):this.options.gfm&&(n.block=Ma.gfm,this.options.breaks?n.inline=Us.breaks:n.inline=Us.gfm),this.tokenizer.rules=n}static get rules(){return{block:Ma,inline:Us}}static lex(t,n){return new nm(n).lex(t)}static lexInline(t,n){return new nm(n).inlineTokens(t)}lex(t){t=t.replace(ze.carriageReturn,`
`),this.blockTokens(t,this.tokens);for(let n=0;n<this.inlineQueue.length;n++){const i=this.inlineQueue[n];this.inlineTokens(i.src,i.tokens)}return this.inlineQueue=[],this.tokens}blockTokens(t,n=[],i=!1){var s,o,a;for(this.options.pedantic&&(t=t.replace(ze.tabCharGlobal,"    ").replace(ze.spaceLine,""));t;){let r;if((o=(s=this.options.extensions)==null?void 0:s.block)!=null&&o.some(c=>(r=c.call({lexer:this},t,n))?(t=t.substring(r.raw.length),n.push(r),!0):!1))continue;if(r=this.tokenizer.space(t)){t=t.substring(r.raw.length);const c=n.at(-1);r.raw.length===1&&c!==void 0?c.raw+=`
`:n.push(r);continue}if(r=this.tokenizer.code(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="paragraph"||(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.at(-1).src=c.text):n.push(r);continue}if(r=this.tokenizer.fences(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.heading(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.hr(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.blockquote(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.list(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.html(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.def(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="paragraph"||(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.raw,this.inlineQueue.at(-1).src=c.text):this.tokens.links[r.tag]||(this.tokens.links[r.tag]={href:r.href,title:r.title});continue}if(r=this.tokenizer.table(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.lheading(t)){t=t.substring(r.raw.length),n.push(r);continue}let l=t;if((a=this.options.extensions)!=null&&a.startBlock){let c=1/0;const d=t.slice(1);let p;this.options.extensions.startBlock.forEach(f=>{p=f.call({lexer:this},d),typeof p=="number"&&p>=0&&(c=Math.min(c,p))}),c<1/0&&c>=0&&(l=t.substring(0,c+1))}if(this.state.top&&(r=this.tokenizer.paragraph(l))){const c=n.at(-1);i&&(c==null?void 0:c.type)==="paragraph"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=c.text):n.push(r),i=l.length!==t.length,t=t.substring(r.raw.length);continue}if(r=this.tokenizer.text(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=c.text):n.push(r);continue}if(t){const c="Infinite loop on byte: "+t.charCodeAt(0);if(this.options.silent){console.error(c);break}else throw new Error(c)}}return this.state.top=!0,n}inline(t,n=[]){return this.inlineQueue.push({src:t,tokens:n}),n}inlineTokens(t,n=[]){var r,l,c;let i=t,s=null;if(this.tokens.links){const d=Object.keys(this.tokens.links);if(d.length>0)for(;(s=this.tokenizer.rules.inline.reflinkSearch.exec(i))!=null;)d.includes(s[0].slice(s[0].lastIndexOf("[")+1,-1))&&(i=i.slice(0,s.index)+"["+"a".repeat(s[0].length-2)+"]"+i.slice(this.tokenizer.rules.inline.reflinkSearch.lastIndex))}for(;(s=this.tokenizer.rules.inline.anyPunctuation.exec(i))!=null;)i=i.slice(0,s.index)+"++"+i.slice(this.tokenizer.rules.inline.anyPunctuation.lastIndex);for(;(s=this.tokenizer.rules.inline.blockSkip.exec(i))!=null;)i=i.slice(0,s.index)+"["+"a".repeat(s[0].length-2)+"]"+i.slice(this.tokenizer.rules.inline.blockSkip.lastIndex);let o=!1,a="";for(;t;){o||(a=""),o=!1;let d;if((l=(r=this.options.extensions)==null?void 0:r.inline)!=null&&l.some(f=>(d=f.call({lexer:this},t,n))?(t=t.substring(d.raw.length),n.push(d),!0):!1))continue;if(d=this.tokenizer.escape(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.tag(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.link(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.reflink(t,this.tokens.links)){t=t.substring(d.raw.length);const f=n.at(-1);d.type==="text"&&(f==null?void 0:f.type)==="text"?(f.raw+=d.raw,f.text+=d.text):n.push(d);continue}if(d=this.tokenizer.emStrong(t,i,a)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.codespan(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.br(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.del(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.autolink(t)){t=t.substring(d.raw.length),n.push(d);continue}if(!this.state.inLink&&(d=this.tokenizer.url(t))){t=t.substring(d.raw.length),n.push(d);continue}let p=t;if((c=this.options.extensions)!=null&&c.startInline){let f=1/0;const h=t.slice(1);let v;this.options.extensions.startInline.forEach(w=>{v=w.call({lexer:this},h),typeof v=="number"&&v>=0&&(f=Math.min(f,v))}),f<1/0&&f>=0&&(p=t.substring(0,f+1))}if(d=this.tokenizer.inlineText(p)){t=t.substring(d.raw.length),d.raw.slice(-1)!=="_"&&(a=d.raw.slice(-1)),o=!0;const f=n.at(-1);(f==null?void 0:f.type)==="text"?(f.raw+=d.raw,f.text+=d.text):n.push(d);continue}if(t){const f="Infinite loop on byte: "+t.charCodeAt(0);if(this.options.silent){console.error(f);break}else throw new Error(f)}}return n}},ja=class{constructor(e){pe(this,"options");pe(this,"parser");this.options=e||Ge}space(e){return""}code({text:e,lang:t,escaped:n}){var o;const i=(o=(t||"").match(ze.notSpaceStart))==null?void 0:o[0],s=e.replace(ze.endingNewline,"")+`
`;return i?'<pre><code class="language-'+Rt(i)+'">'+(n?s:Rt(s,!0))+`</code></pre>
`:"<pre><code>"+(n?s:Rt(s,!0))+`</code></pre>
`}blockquote({tokens:e}){return`<blockquote>
${this.parser.parse(e)}</blockquote>
`}html({text:e}){return e}heading({tokens:e,depth:t}){return`<h${t}>${this.parser.parseInline(e)}</h${t}>
`}hr(e){return`<hr>
`}list(e){const t=e.ordered,n=e.start;let i="";for(let a=0;a<e.items.length;a++){const r=e.items[a];i+=this.listitem(r)}const s=t?"ol":"ul",o=t&&n!==1?' start="'+n+'"':"";return"<"+s+o+`>
`+i+"</"+s+`>
`}listitem(e){var n;let t="";if(e.task){const i=this.checkbox({checked:!!e.checked});e.loose?((n=e.tokens[0])==null?void 0:n.type)==="paragraph"?(e.tokens[0].text=i+" "+e.tokens[0].text,e.tokens[0].tokens&&e.tokens[0].tokens.length>0&&e.tokens[0].tokens[0].type==="text"&&(e.tokens[0].tokens[0].text=i+" "+Rt(e.tokens[0].tokens[0].text),e.tokens[0].tokens[0].escaped=!0)):e.tokens.unshift({type:"text",raw:i+" ",text:i+" ",escaped:!0}):t+=i+" "}return t+=this.parser.parse(e.tokens,!!e.loose),`<li>${t}</li>
`}checkbox({checked:e}){return"<input "+(e?'checked="" ':"")+'disabled="" type="checkbox">'}paragraph({tokens:e}){return`<p>${this.parser.parseInline(e)}</p>
`}table(e){let t="",n="";for(let s=0;s<e.header.length;s++)n+=this.tablecell(e.header[s]);t+=this.tablerow({text:n});let i="";for(let s=0;s<e.rows.length;s++){const o=e.rows[s];n="";for(let a=0;a<o.length;a++)n+=this.tablecell(o[a]);i+=this.tablerow({text:n})}return i&&(i=`<tbody>${i}</tbody>`),`<table>
<thead>
`+t+`</thead>
`+i+`</table>
`}tablerow({text:e}){return`<tr>
${e}</tr>
`}tablecell(e){const t=this.parser.parseInline(e.tokens),n=e.header?"th":"td";return(e.align?`<${n} align="${e.align}">`:`<${n}>`)+t+`</${n}>
`}strong({tokens:e}){return`<strong>${this.parser.parseInline(e)}</strong>`}em({tokens:e}){return`<em>${this.parser.parseInline(e)}</em>`}codespan({text:e}){return`<code>${Rt(e,!0)}</code>`}br(e){return"<br>"}del({tokens:e}){return`<del>${this.parser.parseInline(e)}</del>`}link({href:e,title:t,tokens:n}){const i=this.parser.parseInline(n),s=gm(e);if(s===null)return i;e=s;let o='<a href="'+e+'"';return t&&(o+=' title="'+Rt(t)+'"'),o+=">"+i+"</a>",o}image({href:e,title:t,text:n,tokens:i}){i&&(n=this.parser.parseInline(i,this.parser.textRenderer));const s=gm(e);if(s===null)return Rt(n);e=s;let o=`<img src="${e}" alt="${n}"`;return t&&(o+=` title="${Rt(t)}"`),o+=">",o}text(e){return"tokens"in e&&e.tokens?this.parser.parseInline(e.tokens):"escaped"in e&&e.escaped?e.text:Rt(e.text)}},oc=class{strong({text:e}){return e}em({text:e}){return e}codespan({text:e}){return e}del({text:e}){return e}html({text:e}){return e}text({text:e}){return e}link({text:e}){return""+e}image({text:e}){return""+e}br(){return""}},on=class im{constructor(t){pe(this,"options");pe(this,"renderer");pe(this,"textRenderer");this.options=t||Ge,this.options.renderer=this.options.renderer||new ja,this.renderer=this.options.renderer,this.renderer.options=this.options,this.renderer.parser=this,this.textRenderer=new oc}static parse(t,n){return new im(n).parse(t)}static parseInline(t,n){return new im(n).parseInline(t)}parse(t,n=!0){var s,o;let i="";for(let a=0;a<t.length;a++){const r=t[a];if((o=(s=this.options.extensions)==null?void 0:s.renderers)!=null&&o[r.type]){const c=r,d=this.options.extensions.renderers[c.type].call({parser:this},c);if(d!==!1||!["space","hr","heading","code","table","blockquote","list","html","paragraph","text"].includes(c.type)){i+=d||"";continue}}const l=r;switch(l.type){case"space":{i+=this.renderer.space(l);continue}case"hr":{i+=this.renderer.hr(l);continue}case"heading":{i+=this.renderer.heading(l);continue}case"code":{i+=this.renderer.code(l);continue}case"table":{i+=this.renderer.table(l);continue}case"blockquote":{i+=this.renderer.blockquote(l);continue}case"list":{i+=this.renderer.list(l);continue}case"html":{i+=this.renderer.html(l);continue}case"paragraph":{i+=this.renderer.paragraph(l);continue}case"text":{let c=l,d=this.renderer.text(c);for(;a+1<t.length&&t[a+1].type==="text";)c=t[++a],d+=`
`+this.renderer.text(c);n?i+=this.renderer.paragraph({type:"paragraph",raw:d,text:d,tokens:[{type:"text",raw:d,text:d,escaped:!0}]}):i+=d;continue}default:{const c='Token with "'+l.type+'" type was not found.';if(this.options.silent)return console.error(c),"";throw new Error(c)}}}return i}parseInline(t,n=this.renderer){var s,o;let i="";for(let a=0;a<t.length;a++){const r=t[a];if((o=(s=this.options.extensions)==null?void 0:s.renderers)!=null&&o[r.type]){const c=this.options.extensions.renderers[r.type].call({parser:this},r);if(c!==!1||!["escape","html","link","image","strong","em","codespan","br","del","text"].includes(r.type)){i+=c||"";continue}}const l=r;switch(l.type){case"escape":{i+=n.text(l);break}case"html":{i+=n.html(l);break}case"link":{i+=n.link(l);break}case"image":{i+=n.image(l);break}case"strong":{i+=n.strong(l);break}case"em":{i+=n.em(l);break}case"codespan":{i+=n.codespan(l);break}case"br":{i+=n.br(l);break}case"del":{i+=n.del(l);break}case"text":{i+=n.text(l);break}default:{const c='Token with "'+l.type+'" type was not found.';if(this.options.silent)return console.error(c),"";throw new Error(c)}}}return i}},Pa=(zp=class{constructor(e){pe(this,"options");pe(this,"block");this.options=e||Ge}preprocess(e){return e}postprocess(e){return e}processAllTokens(e){return e}provideLexer(){return this.block?sn.lex:sn.lexInline}provideParser(){return this.block?on.parse:on.parseInline}},pe(zp,"passThroughHooks",new Set(["preprocess","postprocess","processAllTokens"])),zp),zw=class{constructor(...e){pe(this,"defaults",nn());pe(this,"options",this.setOptions);pe(this,"parse",this.parseMarkdown(!0));pe(this,"parseInline",this.parseMarkdown(!1));pe(this,"Parser",on);pe(this,"Renderer",ja);pe(this,"TextRenderer",oc);pe(this,"Lexer",sn);pe(this,"Tokenizer",Ra);pe(this,"Hooks",Pa);this.use(...e)}walkTokens(e,t){var i,s;let n=[];for(const o of e)switch(n=n.concat(t.call(this,o)),o.type){case"table":{const a=o;for(const r of a.header)n=n.concat(this.walkTokens(r.tokens,t));for(const r of a.rows)for(const l of r)n=n.concat(this.walkTokens(l.tokens,t));break}case"list":{const a=o;n=n.concat(this.walkTokens(a.items,t));break}default:{const a=o;(s=(i=this.defaults.extensions)==null?void 0:i.childTokens)!=null&&s[a.type]?this.defaults.extensions.childTokens[a.type].forEach(r=>{const l=a[r].flat(1/0);n=n.concat(this.walkTokens(l,t))}):a.tokens&&(n=n.concat(this.walkTokens(a.tokens,t)))}}return n}use(...e){const t=this.defaults.extensions||{renderers:{},childTokens:{}};return e.forEach(n=>{const i={...n};if(i.async=this.defaults.async||i.async||!1,n.extensions&&(n.extensions.forEach(s=>{if(!s.name)throw new Error("extension name required");if("renderer"in s){const o=t.renderers[s.name];o?t.renderers[s.name]=function(...a){let r=s.renderer.apply(this,a);return r===!1&&(r=o.apply(this,a)),r}:t.renderers[s.name]=s.renderer}if("tokenizer"in s){if(!s.level||s.level!=="block"&&s.level!=="inline")throw new Error("extension level must be 'block' or 'inline'");const o=t[s.level];o?o.unshift(s.tokenizer):t[s.level]=[s.tokenizer],s.start&&(s.level==="block"?t.startBlock?t.startBlock.push(s.start):t.startBlock=[s.start]:s.level==="inline"&&(t.startInline?t.startInline.push(s.start):t.startInline=[s.start]))}"childTokens"in s&&s.childTokens&&(t.childTokens[s.name]=s.childTokens)}),i.extensions=t),n.renderer){const s=this.defaults.renderer||new ja(this.defaults);for(const o in n.renderer){if(!(o in s))throw new Error(`renderer '${o}' does not exist`);if(["options","parser"].includes(o))continue;const a=o,r=n.renderer[a],l=s[a];s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d||""}}i.renderer=s}if(n.tokenizer){const s=this.defaults.tokenizer||new Ra(this.defaults);for(const o in n.tokenizer){if(!(o in s))throw new Error(`tokenizer '${o}' does not exist`);if(["options","rules","lexer"].includes(o))continue;const a=o,r=n.tokenizer[a],l=s[a];s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d}}i.tokenizer=s}if(n.hooks){const s=this.defaults.hooks||new Pa;for(const o in n.hooks){if(!(o in s))throw new Error(`hook '${o}' does not exist`);if(["options","block"].includes(o))continue;const a=o,r=n.hooks[a],l=s[a];Pa.passThroughHooks.has(o)?s[a]=c=>{if(this.defaults.async)return Promise.resolve(r.call(s,c)).then(p=>l.call(s,p));const d=r.call(s,c);return l.call(s,d)}:s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d}}i.hooks=s}if(n.walkTokens){const s=this.defaults.walkTokens,o=n.walkTokens;i.walkTokens=function(a){let r=[];return r.push(o.call(this,a)),s&&(r=r.concat(s.call(this,a))),r}}this.defaults={...this.defaults,...i}}),this}setOptions(e){return this.defaults={...this.defaults,...e},this}lexer(e,t){return sn.lex(e,t??this.defaults)}parser(e,t){return on.parse(e,t??this.defaults)}parseMarkdown(e){return(n,i)=>{const s={...i},o={...this.defaults,...s},a=this.onError(!!o.silent,!!o.async);if(this.defaults.async===!0&&s.async===!1)return a(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));if(typeof n>"u"||n===null)return a(new Error("marked(): input parameter is undefined or null"));if(typeof n!="string")return a(new Error("marked(): input parameter is of type "+Object.prototype.toString.call(n)+", string expected"));o.hooks&&(o.hooks.options=o,o.hooks.block=e);const r=o.hooks?o.hooks.provideLexer():e?sn.lex:sn.lexInline,l=o.hooks?o.hooks.provideParser():e?on.parse:on.parseInline;if(o.async)return Promise.resolve(o.hooks?o.hooks.preprocess(n):n).then(c=>r(c,o)).then(c=>o.hooks?o.hooks.processAllTokens(c):c).then(c=>o.walkTokens?Promise.all(this.walkTokens(c,o.walkTokens)).then(()=>c):c).then(c=>l(c,o)).then(c=>o.hooks?o.hooks.postprocess(c):c).catch(a);try{o.hooks&&(n=o.hooks.preprocess(n));let c=r(n,o);o.hooks&&(c=o.hooks.processAllTokens(c)),o.walkTokens&&this.walkTokens(c,o.walkTokens);let d=l(c,o);return o.hooks&&(d=o.hooks.postprocess(d)),d}catch(c){return a(c)}}}onError(e,t){return n=>{if(n.message+=`
Please report this to https://github.com/markedjs/marked.`,e){const i="<p>An error occurred:</p><pre>"+Rt(n.message+"",!0)+"</pre>";return t?Promise.resolve(i):i}if(t)return Promise.reject(n);throw n}}},Vn=new zw;function X(e,t){return Vn.parse(e,t)}X.options=X.setOptions=function(e){return Vn.setOptions(e),X.defaults=Vn.defaults,zn(X.defaults),X},X.getDefaults=nn,X.defaults=Ge,X.use=function(...e){return Vn.use(...e),X.defaults=Vn.defaults,zn(X.defaults),X},X.walkTokens=function(e,t){return Vn.walkTokens(e,t)},X.parseInline=Vn.parseInline,X.Parser=on,X.parser=on.parse,X.Renderer=ja,X.TextRenderer=oc,X.Lexer=sn,X.lexer=sn.lex,X.Tokenizer=Ra,X.Hooks=Pa,X.parse=X,X.options,X.setOptions,X.use,X.walkTokens,X.parseInline,on.parse,sn.lex;/*! @license DOMPurify 3.3.1 | (c) Cure53 and other contributors | Released under the Apache license 2.0 and Mozilla Public License 2.0 | github.com/cure53/DOMPurify/blob/3.3.1/LICENSE */const{entries:ym,setPrototypeOf:wm,isFrozen:Vw,getPrototypeOf:Kw,getOwnPropertyDescriptor:Ww}=Object;let{freeze:Ve,seal:ht,create:ac}=Object,{apply:rc,construct:lc}=typeof Reflect<"u"&&Reflect;Ve||(Ve=function(t){return t}),ht||(ht=function(t){return t}),rc||(rc=function(t,n){for(var i=arguments.length,s=new Array(i>2?i-2:0),o=2;o<i;o++)s[o-2]=arguments[o];return t.apply(n,s)}),lc||(lc=function(t){for(var n=arguments.length,i=new Array(n>1?n-1:0),s=1;s<n;s++)i[s-1]=arguments[s];return new t(...i)});const qa=We(Array.prototype.forEach),Yw=We(Array.prototype.lastIndexOf),$m=We(Array.prototype.pop),zs=We(Array.prototype.push),Qw=We(Array.prototype.splice),Na=We(String.prototype.toLowerCase),cc=We(String.prototype.toString),dc=We(String.prototype.match),Vs=We(String.prototype.replace),Zw=We(String.prototype.indexOf),Xw=We(String.prototype.trim),St=We(Object.prototype.hasOwnProperty),Ke=We(RegExp.prototype.test),Ks=Jw(TypeError);function We(e){return function(t){t instanceof RegExp&&(t.lastIndex=0);for(var n=arguments.length,i=new Array(n>1?n-1:0),s=1;s<n;s++)i[s-1]=arguments[s];return rc(e,t,i)}}function Jw(e){return function(){for(var t=arguments.length,n=new Array(t),i=0;i<t;i++)n[i]=arguments[i];return lc(e,n)}}function V(e,t){let n=arguments.length>2&&arguments[2]!==void 0?arguments[2]:Na;wm&&wm(e,null);let i=t.length;for(;i--;){let s=t[i];if(typeof s=="string"){const o=n(s);o!==s&&(Vw(t)||(t[i]=o),s=o)}e[s]=!0}return e}function e$(e){for(let t=0;t<e.length;t++)St(e,t)||(e[t]=null);return e}function jt(e){const t=ac(null);for(const[n,i]of ym(e))St(e,n)&&(Array.isArray(i)?t[n]=e$(i):i&&typeof i=="object"&&i.constructor===Object?t[n]=jt(i):t[n]=i);return t}function Ws(e,t){for(;e!==null;){const i=Ww(e,t);if(i){if(i.get)return We(i.get);if(typeof i.value=="function")return We(i.value)}e=Kw(e)}function n(){return null}return n}const km=Ve(["a","abbr","acronym","address","area","article","aside","audio","b","bdi","bdo","big","blink","blockquote","body","br","button","canvas","caption","center","cite","code","col","colgroup","content","data","datalist","dd","decorator","del","details","dfn","dialog","dir","div","dl","dt","element","em","fieldset","figcaption","figure","font","footer","form","h1","h2","h3","h4","h5","h6","head","header","hgroup","hr","html","i","img","input","ins","kbd","label","legend","li","main","map","mark","marquee","menu","menuitem","meter","nav","nobr","ol","optgroup","option","output","p","picture","pre","progress","q","rp","rt","ruby","s","samp","search","section","select","shadow","slot","small","source","spacer","span","strike","strong","style","sub","summary","sup","table","tbody","td","template","textarea","tfoot","th","thead","time","tr","track","tt","u","ul","var","video","wbr"]),uc=Ve(["svg","a","altglyph","altglyphdef","altglyphitem","animatecolor","animatemotion","animatetransform","circle","clippath","defs","desc","ellipse","enterkeyhint","exportparts","filter","font","g","glyph","glyphref","hkern","image","inputmode","line","lineargradient","marker","mask","metadata","mpath","part","path","pattern","polygon","polyline","radialgradient","rect","stop","style","switch","symbol","text","textpath","title","tref","tspan","view","vkern"]),pc=Ve(["feBlend","feColorMatrix","feComponentTransfer","feComposite","feConvolveMatrix","feDiffuseLighting","feDisplacementMap","feDistantLight","feDropShadow","feFlood","feFuncA","feFuncB","feFuncG","feFuncR","feGaussianBlur","feImage","feMerge","feMergeNode","feMorphology","feOffset","fePointLight","feSpecularLighting","feSpotLight","feTile","feTurbulence"]),t$=Ve(["animate","color-profile","cursor","discard","font-face","font-face-format","font-face-name","font-face-src","font-face-uri","foreignobject","hatch","hatchpath","mesh","meshgradient","meshpatch","meshrow","missing-glyph","script","set","solidcolor","unknown","use"]),mc=Ve(["math","menclose","merror","mfenced","mfrac","mglyph","mi","mlabeledtr","mmultiscripts","mn","mo","mover","mpadded","mphantom","mroot","mrow","ms","mspace","msqrt","mstyle","msub","msup","msubsup","mtable","mtd","mtext","mtr","munder","munderover","mprescripts"]),n$=Ve(["maction","maligngroup","malignmark","mlongdiv","mscarries","mscarry","msgroup","mstack","msline","msrow","semantics","annotation","annotation-xml","mprescripts","none"]),_m=Ve(["#text"]),Em=Ve(["accept","action","align","alt","autocapitalize","autocomplete","autopictureinpicture","autoplay","background","bgcolor","border","capture","cellpadding","cellspacing","checked","cite","class","clear","color","cols","colspan","controls","controlslist","coords","crossorigin","datetime","decoding","default","dir","disabled","disablepictureinpicture","disableremoteplayback","download","draggable","enctype","enterkeyhint","exportparts","face","for","headers","height","hidden","high","href","hreflang","id","inert","inputmode","integrity","ismap","kind","label","lang","list","loading","loop","low","max","maxlength","media","method","min","minlength","multiple","muted","name","nonce","noshade","novalidate","nowrap","open","optimum","part","pattern","placeholder","playsinline","popover","popovertarget","popovertargetaction","poster","preload","pubdate","radiogroup","readonly","rel","required","rev","reversed","role","rows","rowspan","spellcheck","scope","selected","shape","size","sizes","slot","span","srclang","start","src","srcset","step","style","summary","tabindex","title","translate","type","usemap","valign","value","width","wrap","xmlns","slot"]),fc=Ve(["accent-height","accumulate","additive","alignment-baseline","amplitude","ascent","attributename","attributetype","azimuth","basefrequency","baseline-shift","begin","bias","by","class","clip","clippathunits","clip-path","clip-rule","color","color-interpolation","color-interpolation-filters","color-profile","color-rendering","cx","cy","d","dx","dy","diffuseconstant","direction","display","divisor","dur","edgemode","elevation","end","exponent","fill","fill-opacity","fill-rule","filter","filterunits","flood-color","flood-opacity","font-family","font-size","font-size-adjust","font-stretch","font-style","font-variant","font-weight","fx","fy","g1","g2","glyph-name","glyphref","gradientunits","gradienttransform","height","href","id","image-rendering","in","in2","intercept","k","k1","k2","k3","k4","kerning","keypoints","keysplines","keytimes","lang","lengthadjust","letter-spacing","kernelmatrix","kernelunitlength","lighting-color","local","marker-end","marker-mid","marker-start","markerheight","markerunits","markerwidth","maskcontentunits","maskunits","max","mask","mask-type","media","method","mode","min","name","numoctaves","offset","operator","opacity","order","orient","orientation","origin","overflow","paint-order","path","pathlength","patterncontentunits","patterntransform","patternunits","points","preservealpha","preserveaspectratio","primitiveunits","r","rx","ry","radius","refx","refy","repeatcount","repeatdur","restart","result","rotate","scale","seed","shape-rendering","slope","specularconstant","specularexponent","spreadmethod","startoffset","stddeviation","stitchtiles","stop-color","stop-opacity","stroke-dasharray","stroke-dashoffset","stroke-linecap","stroke-linejoin","stroke-miterlimit","stroke-opacity","stroke","stroke-width","style","surfacescale","systemlanguage","tabindex","tablevalues","targetx","targety","transform","transform-origin","text-anchor","text-decoration","text-rendering","textlength","type","u1","u2","unicode","values","viewbox","visibility","version","vert-adv-y","vert-origin-x","vert-origin-y","width","word-spacing","wrap","writing-mode","xchannelselector","ychannelselector","x","x1","x2","xmlns","y","y1","y2","z","zoomandpan"]),xm=Ve(["accent","accentunder","align","bevelled","close","columnsalign","columnlines","columnspan","denomalign","depth","dir","display","displaystyle","encoding","fence","frame","height","href","id","largeop","length","linethickness","lspace","lquote","mathbackground","mathcolor","mathsize","mathvariant","maxsize","minsize","movablelimits","notation","numalign","open","rowalign","rowlines","rowspacing","rowspan","rspace","rquote","scriptlevel","scriptminsize","scriptsizemultiplier","selection","separator","separators","stretchy","subscriptshift","supscriptshift","symmetric","voffset","width","xmlns"]),Oa=Ve(["xlink:href","xml:id","xlink:title","xml:space","xmlns:xlink"]),i$=ht(/\{\{[\w\W]*|[\w\W]*\}\}/gm),s$=ht(/<%[\w\W]*|[\w\W]*%>/gm),o$=ht(/\$\{[\w\W]*/gm),a$=ht(/^data-[\-\w.\u00B7-\uFFFF]+$/),r$=ht(/^aria-[\-\w]+$/),Im=ht(/^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i),l$=ht(/^(?:\w+script|data):/i),c$=ht(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g),Sm=ht(/^html$/i),d$=ht(/^[a-z][.\w]*(-[.\w]+)+$/i);var Tm=Object.freeze({__proto__:null,ARIA_ATTR:r$,ATTR_WHITESPACE:c$,CUSTOM_ELEMENT:d$,DATA_ATTR:a$,DOCTYPE_NAME:Sm,ERB_EXPR:s$,IS_ALLOWED_URI:Im,IS_SCRIPT_OR_DATA:l$,MUSTACHE_EXPR:i$,TMPLIT_EXPR:o$});const Ys={element:1,text:3,progressingInstruction:7,comment:8,document:9},u$=function(){return typeof window>"u"?null:window},p$=function(t,n){if(typeof t!="object"||typeof t.createPolicy!="function")return null;let i=null;const s="data-tt-policy-suffix";n&&n.hasAttribute(s)&&(i=n.getAttribute(s));const o="dompurify"+(i?"#"+i:"");try{return t.createPolicy(o,{createHTML(a){return a},createScriptURL(a){return a}})}catch{return console.warn("TrustedTypes policy "+o+" could not be created."),null}},Lm=function(){return{afterSanitizeAttributes:[],afterSanitizeElements:[],afterSanitizeShadowDOM:[],beforeSanitizeAttributes:[],beforeSanitizeElements:[],beforeSanitizeShadowDOM:[],uponSanitizeAttribute:[],uponSanitizeElement:[],uponSanitizeShadowNode:[]}};function Am(){let e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:u$();const t=N=>Am(N);if(t.version="3.3.1",t.removed=[],!e||!e.document||e.document.nodeType!==Ys.document||!e.Element)return t.isSupported=!1,t;let{document:n}=e;const i=n,s=i.currentScript,{DocumentFragment:o,HTMLTemplateElement:a,Node:r,Element:l,NodeFilter:c,NamedNodeMap:d=e.NamedNodeMap||e.MozNamedAttrMap,HTMLFormElement:p,DOMParser:f,trustedTypes:h}=e,v=l.prototype,w=Ws(v,"cloneNode"),y=Ws(v,"remove"),k=Ws(v,"nextSibling"),$=Ws(v,"childNodes"),E=Ws(v,"parentNode");if(typeof a=="function"){const N=n.createElement("template");N.content&&N.content.ownerDocument&&(n=N.content.ownerDocument)}let L,q="";const{implementation:U,createNodeIterator:P,createDocumentFragment:oe,getElementsByTagName:Z}=n,{importNode:S}=i;let G=Lm();t.isSupported=typeof ym=="function"&&typeof E=="function"&&U&&U.createHTMLDocument!==void 0;const{MUSTACHE_EXPR:x,ERB_EXPR:M,TMPLIT_EXPR:R,DATA_ATTR:fe,ARIA_ATTR:nt,IS_SCRIPT_OR_DATA:it,ATTR_WHITESPACE:It,CUSTOM_ELEMENT:bn}=Tm;let{IS_ALLOWED_URI:Xt}=Tm,ue=null;const de=V({},[...km,...uc,...pc,...mc,..._m]);let Te=null;const Jt=V({},[...Em,...fc,...xm,...Oa]);let ae=Object.seal(ac(null,{tagNameCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},attributeNameCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},allowCustomizedBuiltInElements:{writable:!0,configurable:!1,enumerable:!0,value:!1}})),Ei=null,B=null;const he=Object.seal(ac(null,{tagCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},attributeCheck:{writable:!0,configurable:!1,enumerable:!0,value:null}}));let Ms=!0,Rs=!0,Sa=!1,Ta=!0,yn=!1,Gl=!0,xi=!1,Vp=!1,Kp=!1,js=!1,zl=!1,Vl=!1,Ky=!0,Wy=!1;const ZC="user-content-";let Wp=!0,La=!1,Ps={},en=null;const Yp=V({},["annotation-xml","audio","colgroup","desc","foreignobject","head","iframe","math","mi","mn","mo","ms","mtext","noembed","noframes","noscript","plaintext","script","style","svg","template","thead","title","video","xmp"]);let Yy=null;const Qy=V({},["audio","video","img","source","image","track"]);let Qp=null;const Zy=V({},["alt","class","for","id","label","name","pattern","placeholder","role","summary","title","value","style","xmlns"]),Kl="http://www.w3.org/1998/Math/MathML",Wl="http://www.w3.org/2000/svg",wn="http://www.w3.org/1999/xhtml";let qs=wn,Zp=!1,Xp=null;const XC=V({},[Kl,Wl,wn],cc);let Yl=V({},["mi","mo","mn","ms","mtext"]),Ql=V({},["annotation-xml"]);const JC=V({},["title","style","font","a","script"]);let Aa=null;const e2=["application/xhtml+xml","text/html"],t2="text/html";let Ce=null,Ns=null;const n2=n.createElement("form"),Xy=function(b){return b instanceof RegExp||b instanceof Function},Jp=function(){let b=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};if(!(Ns&&Ns===b)){if((!b||typeof b!="object")&&(b={}),b=jt(b),Aa=e2.indexOf(b.PARSER_MEDIA_TYPE)===-1?t2:b.PARSER_MEDIA_TYPE,Ce=Aa==="application/xhtml+xml"?cc:Na,ue=St(b,"ALLOWED_TAGS")?V({},b.ALLOWED_TAGS,Ce):de,Te=St(b,"ALLOWED_ATTR")?V({},b.ALLOWED_ATTR,Ce):Jt,Xp=St(b,"ALLOWED_NAMESPACES")?V({},b.ALLOWED_NAMESPACES,cc):XC,Qp=St(b,"ADD_URI_SAFE_ATTR")?V(jt(Zy),b.ADD_URI_SAFE_ATTR,Ce):Zy,Yy=St(b,"ADD_DATA_URI_TAGS")?V(jt(Qy),b.ADD_DATA_URI_TAGS,Ce):Qy,en=St(b,"FORBID_CONTENTS")?V({},b.FORBID_CONTENTS,Ce):Yp,Ei=St(b,"FORBID_TAGS")?V({},b.FORBID_TAGS,Ce):jt({}),B=St(b,"FORBID_ATTR")?V({},b.FORBID_ATTR,Ce):jt({}),Ps=St(b,"USE_PROFILES")?b.USE_PROFILES:!1,Ms=b.ALLOW_ARIA_ATTR!==!1,Rs=b.ALLOW_DATA_ATTR!==!1,Sa=b.ALLOW_UNKNOWN_PROTOCOLS||!1,Ta=b.ALLOW_SELF_CLOSE_IN_ATTR!==!1,yn=b.SAFE_FOR_TEMPLATES||!1,Gl=b.SAFE_FOR_XML!==!1,xi=b.WHOLE_DOCUMENT||!1,js=b.RETURN_DOM||!1,zl=b.RETURN_DOM_FRAGMENT||!1,Vl=b.RETURN_TRUSTED_TYPE||!1,Kp=b.FORCE_BODY||!1,Ky=b.SANITIZE_DOM!==!1,Wy=b.SANITIZE_NAMED_PROPS||!1,Wp=b.KEEP_CONTENT!==!1,La=b.IN_PLACE||!1,Xt=b.ALLOWED_URI_REGEXP||Im,qs=b.NAMESPACE||wn,Yl=b.MATHML_TEXT_INTEGRATION_POINTS||Yl,Ql=b.HTML_INTEGRATION_POINTS||Ql,ae=b.CUSTOM_ELEMENT_HANDLING||{},b.CUSTOM_ELEMENT_HANDLING&&Xy(b.CUSTOM_ELEMENT_HANDLING.tagNameCheck)&&(ae.tagNameCheck=b.CUSTOM_ELEMENT_HANDLING.tagNameCheck),b.CUSTOM_ELEMENT_HANDLING&&Xy(b.CUSTOM_ELEMENT_HANDLING.attributeNameCheck)&&(ae.attributeNameCheck=b.CUSTOM_ELEMENT_HANDLING.attributeNameCheck),b.CUSTOM_ELEMENT_HANDLING&&typeof b.CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements=="boolean"&&(ae.allowCustomizedBuiltInElements=b.CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements),yn&&(Rs=!1),zl&&(js=!0),Ps&&(ue=V({},_m),Te=[],Ps.html===!0&&(V(ue,km),V(Te,Em)),Ps.svg===!0&&(V(ue,uc),V(Te,fc),V(Te,Oa)),Ps.svgFilters===!0&&(V(ue,pc),V(Te,fc),V(Te,Oa)),Ps.mathMl===!0&&(V(ue,mc),V(Te,xm),V(Te,Oa))),b.ADD_TAGS&&(typeof b.ADD_TAGS=="function"?he.tagCheck=b.ADD_TAGS:(ue===de&&(ue=jt(ue)),V(ue,b.ADD_TAGS,Ce))),b.ADD_ATTR&&(typeof b.ADD_ATTR=="function"?he.attributeCheck=b.ADD_ATTR:(Te===Jt&&(Te=jt(Te)),V(Te,b.ADD_ATTR,Ce))),b.ADD_URI_SAFE_ATTR&&V(Qp,b.ADD_URI_SAFE_ATTR,Ce),b.FORBID_CONTENTS&&(en===Yp&&(en=jt(en)),V(en,b.FORBID_CONTENTS,Ce)),b.ADD_FORBID_CONTENTS&&(en===Yp&&(en=jt(en)),V(en,b.ADD_FORBID_CONTENTS,Ce)),Wp&&(ue["#text"]=!0),xi&&V(ue,["html","head","body"]),ue.table&&(V(ue,["tbody"]),delete Ei.tbody),b.TRUSTED_TYPES_POLICY){if(typeof b.TRUSTED_TYPES_POLICY.createHTML!="function")throw Ks('TRUSTED_TYPES_POLICY configuration option must provide a "createHTML" hook.');if(typeof b.TRUSTED_TYPES_POLICY.createScriptURL!="function")throw Ks('TRUSTED_TYPES_POLICY configuration option must provide a "createScriptURL" hook.');L=b.TRUSTED_TYPES_POLICY,q=L.createHTML("")}else L===void 0&&(L=p$(h,s)),L!==null&&typeof q=="string"&&(q=L.createHTML(""));Ve&&Ve(b),Ns=b}},Jy=V({},[...uc,...pc,...t$]),ew=V({},[...mc,...n$]),i2=function(b){let T=E(b);(!T||!T.tagName)&&(T={namespaceURI:qs,tagName:"template"});const j=Na(b.tagName),ye=Na(T.tagName);return Xp[b.namespaceURI]?b.namespaceURI===Wl?T.namespaceURI===wn?j==="svg":T.namespaceURI===Kl?j==="svg"&&(ye==="annotation-xml"||Yl[ye]):!!Jy[j]:b.namespaceURI===Kl?T.namespaceURI===wn?j==="math":T.namespaceURI===Wl?j==="math"&&Ql[ye]:!!ew[j]:b.namespaceURI===wn?T.namespaceURI===Wl&&!Ql[ye]||T.namespaceURI===Kl&&!Yl[ye]?!1:!ew[j]&&(JC[j]||!Jy[j]):!!(Aa==="application/xhtml+xml"&&Xp[b.namespaceURI]):!1},tn=function(b){zs(t.removed,{element:b});try{E(b).removeChild(b)}catch{y(b)}},Ii=function(b,T){try{zs(t.removed,{attribute:T.getAttributeNode(b),from:T})}catch{zs(t.removed,{attribute:null,from:T})}if(T.removeAttribute(b),b==="is")if(js||zl)try{tn(T)}catch{}else try{T.setAttribute(b,"")}catch{}},tw=function(b){let T=null,j=null;if(Kp)b="<remove></remove>"+b;else{const Le=dc(b,/^[\r\n\t ]+/);j=Le&&Le[0]}Aa==="application/xhtml+xml"&&qs===wn&&(b='<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>'+b+"</body></html>");const ye=L?L.createHTML(b):b;if(qs===wn)try{T=new f().parseFromString(ye,Aa)}catch{}if(!T||!T.documentElement){T=U.createDocument(qs,"template",null);try{T.documentElement.innerHTML=Zp?q:ye}catch{}}const Ue=T.body||T.documentElement;return b&&j&&Ue.insertBefore(n.createTextNode(j),Ue.childNodes[0]||null),qs===wn?Z.call(T,xi?"html":"body")[0]:xi?T.documentElement:Ue},nw=function(b){return P.call(b.ownerDocument||b,b,c.SHOW_ELEMENT|c.SHOW_COMMENT|c.SHOW_TEXT|c.SHOW_PROCESSING_INSTRUCTION|c.SHOW_CDATA_SECTION,null)},em=function(b){return b instanceof p&&(typeof b.nodeName!="string"||typeof b.textContent!="string"||typeof b.removeChild!="function"||!(b.attributes instanceof d)||typeof b.removeAttribute!="function"||typeof b.setAttribute!="function"||typeof b.namespaceURI!="string"||typeof b.insertBefore!="function"||typeof b.hasChildNodes!="function")},iw=function(b){return typeof r=="function"&&b instanceof r};function $n(N,b,T){qa(N,j=>{j.call(t,b,T,Ns)})}const sw=function(b){let T=null;if($n(G.beforeSanitizeElements,b,null),em(b))return tn(b),!0;const j=Ce(b.nodeName);if($n(G.uponSanitizeElement,b,{tagName:j,allowedTags:ue}),Gl&&b.hasChildNodes()&&!iw(b.firstElementChild)&&Ke(/<[/\w!]/g,b.innerHTML)&&Ke(/<[/\w!]/g,b.textContent)||b.nodeType===Ys.progressingInstruction||Gl&&b.nodeType===Ys.comment&&Ke(/<[/\w]/g,b.data))return tn(b),!0;if(!(he.tagCheck instanceof Function&&he.tagCheck(j))&&(!ue[j]||Ei[j])){if(!Ei[j]&&aw(j)&&(ae.tagNameCheck instanceof RegExp&&Ke(ae.tagNameCheck,j)||ae.tagNameCheck instanceof Function&&ae.tagNameCheck(j)))return!1;if(Wp&&!en[j]){const ye=E(b)||b.parentNode,Ue=$(b)||b.childNodes;if(Ue&&ye){const Le=Ue.length;for(let dt=Le-1;dt>=0;--dt){const kn=w(Ue[dt],!0);kn.__removalCount=(b.__removalCount||0)+1,ye.insertBefore(kn,k(b))}}}return tn(b),!0}return b instanceof l&&!i2(b)||(j==="noscript"||j==="noembed"||j==="noframes")&&Ke(/<\/no(script|embed|frames)/i,b.innerHTML)?(tn(b),!0):(yn&&b.nodeType===Ys.text&&(T=b.textContent,qa([x,M,R],ye=>{T=Vs(T,ye," ")}),b.textContent!==T&&(zs(t.removed,{element:b.cloneNode()}),b.textContent=T)),$n(G.afterSanitizeElements,b,null),!1)},ow=function(b,T,j){if(Ky&&(T==="id"||T==="name")&&(j in n||j in n2))return!1;if(!(Rs&&!B[T]&&Ke(fe,T))){if(!(Ms&&Ke(nt,T))){if(!(he.attributeCheck instanceof Function&&he.attributeCheck(T,b))){if(!Te[T]||B[T]){if(!(aw(b)&&(ae.tagNameCheck instanceof RegExp&&Ke(ae.tagNameCheck,b)||ae.tagNameCheck instanceof Function&&ae.tagNameCheck(b))&&(ae.attributeNameCheck instanceof RegExp&&Ke(ae.attributeNameCheck,T)||ae.attributeNameCheck instanceof Function&&ae.attributeNameCheck(T,b))||T==="is"&&ae.allowCustomizedBuiltInElements&&(ae.tagNameCheck instanceof RegExp&&Ke(ae.tagNameCheck,j)||ae.tagNameCheck instanceof Function&&ae.tagNameCheck(j))))return!1}else if(!Qp[T]){if(!Ke(Xt,Vs(j,It,""))){if(!((T==="src"||T==="xlink:href"||T==="href")&&b!=="script"&&Zw(j,"data:")===0&&Yy[b])){if(!(Sa&&!Ke(it,Vs(j,It,"")))){if(j)return!1}}}}}}}return!0},aw=function(b){return b!=="annotation-xml"&&dc(b,bn)},rw=function(b){$n(G.beforeSanitizeAttributes,b,null);const{attributes:T}=b;if(!T||em(b))return;const j={attrName:"",attrValue:"",keepAttr:!0,allowedAttributes:Te,forceKeepAttr:void 0};let ye=T.length;for(;ye--;){const Ue=T[ye],{name:Le,namespaceURI:dt,value:kn}=Ue,Os=Ce(Le),tm=kn;let Oe=Le==="value"?tm:Xw(tm);if(j.attrName=Os,j.attrValue=Oe,j.keepAttr=!0,j.forceKeepAttr=void 0,$n(G.uponSanitizeAttribute,b,j),Oe=j.attrValue,Wy&&(Os==="id"||Os==="name")&&(Ii(Le,b),Oe=ZC+Oe),Gl&&Ke(/((--!?|])>)|<\/(style|title|textarea)/i,Oe)){Ii(Le,b);continue}if(Os==="attributename"&&dc(Oe,"href")){Ii(Le,b);continue}if(j.forceKeepAttr)continue;if(!j.keepAttr){Ii(Le,b);continue}if(!Ta&&Ke(/\/>/i,Oe)){Ii(Le,b);continue}yn&&qa([x,M,R],cw=>{Oe=Vs(Oe,cw," ")});const lw=Ce(b.nodeName);if(!ow(lw,Os,Oe)){Ii(Le,b);continue}if(L&&typeof h=="object"&&typeof h.getAttributeType=="function"&&!dt)switch(h.getAttributeType(lw,Os)){case"TrustedHTML":{Oe=L.createHTML(Oe);break}case"TrustedScriptURL":{Oe=L.createScriptURL(Oe);break}}if(Oe!==tm)try{dt?b.setAttributeNS(dt,Le,Oe):b.setAttribute(Le,Oe),em(b)?tn(b):$m(t.removed)}catch{Ii(Le,b)}}$n(G.afterSanitizeAttributes,b,null)},s2=function N(b){let T=null;const j=nw(b);for($n(G.beforeSanitizeShadowDOM,b,null);T=j.nextNode();)$n(G.uponSanitizeShadowNode,T,null),sw(T),rw(T),T.content instanceof o&&N(T.content);$n(G.afterSanitizeShadowDOM,b,null)};return t.sanitize=function(N){let b=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},T=null,j=null,ye=null,Ue=null;if(Zp=!N,Zp&&(N="<!-->"),typeof N!="string"&&!iw(N))if(typeof N.toString=="function"){if(N=N.toString(),typeof N!="string")throw Ks("dirty is not a string, aborting")}else throw Ks("toString is not a function");if(!t.isSupported)return N;if(Vp||Jp(b),t.removed=[],typeof N=="string"&&(La=!1),La){if(N.nodeName){const kn=Ce(N.nodeName);if(!ue[kn]||Ei[kn])throw Ks("root node is forbidden and cannot be sanitized in-place")}}else if(N instanceof r)T=tw("<!---->"),j=T.ownerDocument.importNode(N,!0),j.nodeType===Ys.element&&j.nodeName==="BODY"||j.nodeName==="HTML"?T=j:T.appendChild(j);else{if(!js&&!yn&&!xi&&N.indexOf("<")===-1)return L&&Vl?L.createHTML(N):N;if(T=tw(N),!T)return js?null:Vl?q:""}T&&Kp&&tn(T.firstChild);const Le=nw(La?N:T);for(;ye=Le.nextNode();)sw(ye),rw(ye),ye.content instanceof o&&s2(ye.content);if(La)return N;if(js){if(zl)for(Ue=oe.call(T.ownerDocument);T.firstChild;)Ue.appendChild(T.firstChild);else Ue=T;return(Te.shadowroot||Te.shadowrootmode)&&(Ue=S.call(i,Ue,!0)),Ue}let dt=xi?T.outerHTML:T.innerHTML;return xi&&ue["!doctype"]&&T.ownerDocument&&T.ownerDocument.doctype&&T.ownerDocument.doctype.name&&Ke(Sm,T.ownerDocument.doctype.name)&&(dt="<!DOCTYPE "+T.ownerDocument.doctype.name+`>
`+dt),yn&&qa([x,M,R],kn=>{dt=Vs(dt,kn," ")}),L&&Vl?L.createHTML(dt):dt},t.setConfig=function(){let N=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};Jp(N),Vp=!0},t.clearConfig=function(){Ns=null,Vp=!1},t.isValidAttribute=function(N,b,T){Ns||Jp({});const j=Ce(N),ye=Ce(b);return ow(j,ye,T)},t.addHook=function(N,b){typeof b=="function"&&zs(G[N],b)},t.removeHook=function(N,b){if(b!==void 0){const T=Yw(G[N],b);return T===-1?void 0:Qw(G[N],T,1)[0]}return $m(G[N])},t.removeHooks=function(N){G[N]=[]},t.removeAllHooks=function(){G=Lm()},t}var Ha=Am();const hc="chaotic_";function st(e){try{return localStorage.getItem(hc+e)}catch{return null}}function gt(e,t){try{localStorage.setItem(hc+e,t)}catch{}}function Pt(e){try{localStorage.removeItem(hc+e)}catch{}}function gc(){return st("token")}function m$(e){e?gt("token",e):Pt("token")}function f$(){return st("theme")}function h$(e){gt("theme",e)}function Cm(){return st("last_project")}function vc(e){gt("last_project",e)}function g$(){return st("onboarding_complete")==="true"}function v$(){gt("onboarding_complete","true")}function b$(){Pt("onboarding_complete")}function y$(e){return e?st(`issues_filters_${e}`):null}function w$(e,t){e&&(t?gt(`issues_filters_${e}`,t):Pt(`issues_filters_${e}`))}function Bm(e){return st(`comment_draft_${e}`)}function Fa(e,t){t?gt(`comment_draft_${e}`,t):Pt(`comment_draft_${e}`)}function Dm(e){try{const t=JSON.parse(e);return t&&typeof t=="object"&&typeof t.draft=="string"?t:null}catch{return null}}function Si(e){const t=st(`description_draft_${e}`);if(!t)return null;const n=Dm(t);return n?n.draft:t}function Mm(e){const t=st(`description_draft_${e}`);if(!t)return null;const n=Dm(t);return n&&typeof n.basedOn=="string"?n.basedOn:null}function _n(e,t,n=""){t?gt(`description_draft_${e}`,JSON.stringify({draft:t,basedOn:n})):Pt(`description_draft_${e}`)}function Rm(e){try{const t=JSON.parse(e);return t&&typeof t=="object"&&t.draft&&typeof t.draft=="object"?t:null}catch{return null}}function jm(e){var n;const t=st(`document_draft_${e}`);return t?((n=Rm(t))==null?void 0:n.draft)??null:null}function $$(e){const t=st(`document_draft_${e}`);if(!t)return null;const n=Rm(t);return n&&n.basedOn&&typeof n.basedOn=="object"?n.basedOn:null}function Ua(e,t,n=null){t&&(t.title||t.content||t.icon)?gt(`document_draft_${e}`,JSON.stringify({draft:t,basedOn:n})):Pt(`document_draft_${e}`)}function k$(){return{title:st("create_issue_title"),description:st("create_issue_description")}}function Pm(e,t){e?gt("create_issue_title",e):Pt("create_issue_title"),t?gt("create_issue_description",t):Pt("create_issue_description")}function _$(){Pt("create_issue_title"),Pt("create_issue_description")}function E$(){return st("doc_view_mode")}function x$(e){gt("doc_view_mode",e)}function I$(){return st("composer_mode")==="markdown"?"markdown":"rich"}function qm(e){gt("composer_mode",e==="markdown"?"markdown":"rich")}const S$="chaotic-boot-cache",bc="snapshot",yc="last",Nm=1,T$=336*60*60*1e3,L$=250;let Kn=null;function A$(){return Kn||(Kn=new Promise((e,t)=>{var i;let n;try{n=(i=globalThis.indexedDB)==null?void 0:i.open(S$,1)}catch(s){t(s);return}if(!n){t(new Error("IndexedDB unavailable"));return}n.onupgradeneeded=()=>n.result.createObjectStore(bc),n.onsuccess=()=>{const s=n.result;s.onversionchange=()=>{s.close(),Kn=null},e(s)},n.onerror=()=>t(n.error),n.onblocked=()=>t(new Error("IndexedDB blocked"))}),Kn.catch(()=>{Kn=null}),Kn)}function wc(e,t){return A$().then(n=>new Promise((i,s)=>{const o=n.transaction(bc,e),a=t(o.objectStore(bc));o.oncomplete=()=>i(a==null?void 0:a.result),o.onerror=()=>s(o.error),o.onabort=()=>s(o.error)}))}function Om(e){var t;try{const n=String(e).split(".")[1];if(!n)return null;const i=atob(n.replace(/-/g,"+").replace(/_/g,"/")),s=(t=JSON.parse(i))==null?void 0:t.sub;return typeof s=="string"&&s?s:null}catch{return null}}function C$(e){if(!e)return Promise.resolve(null);const t=wc("readonly",i=>i.get(yc)).then(i=>!i||i.version!==Nm||i.userId!==e||!(Date.now()-i.savedAt<T$)?null:i).catch(()=>null),n=new Promise(i=>setTimeout(()=>i(null),L$));return Promise.race([t,n])}function B$(e,t){if(!e)return Promise.resolve();const n={...t,version:Nm,userId:e,savedAt:Date.now()};return wc("readwrite",i=>i.put(n,yc)).then(()=>{},()=>{})}function $c(){return wc("readwrite",e=>e.delete(yc)).then(()=>{},()=>{})}const Qs=/^[0-9a-f-]{36}$/,D$=/^\/api\/attachments\/([0-9a-f-]{36})\/content$/;function Hm(e){if(typeof e!="string"||e==="")return null;const t=window.location.origin;let n;try{n=new URL(e,t)}catch{return null}if(n.origin!==t||n.search!==""||n.hash!==""||n.username||n.password)return null;const i=D$.exec(n.pathname);return i?i[1]:null}function M$(e){for(const t of e.querySelectorAll("img[src]")){const n=Hm(t.getAttribute("src"));n&&(t.removeAttribute("src"),t.removeAttribute("srcset"),t.setAttribute("data-attachment-id",n),t.classList.add("attachment-inline"),!t.closest("a[href]")&&(t.setAttribute("data-action","open-attachment"),t.setAttribute("tabindex","0"),t.setAttribute("role","button"),t.setAttribute("aria-label",`View ${t.getAttribute("alt")||"image"}`)))}for(const t of e.querySelectorAll("a[href]")){const n=Hm(t.getAttribute("href"));n&&(t.setAttribute("data-attachment-ref",n),t.setAttribute("data-action","open-attachment"),t.classList.add("attachment-link"))}}const Fm="/api";class R${constructor(){this.token=gc()}setToken(t){this.token=t,m$(t)}getToken(){return this.token}async request(t,n,i=null,{headers:s=null}={}){const o={"Content-Type":"application/json","X-Chaotic-Interactive":"1"};this.token&&(o.Authorization=`Bearer ${this.token}`),s&&Object.assign(o,s);const a={method:t,headers:o},r=typeof Blob<"u"&&i instanceof Blob;r&&(o["Content-Type"]=i.type||"application/octet-stream"),i&&(t==="POST"||t==="PATCH"||t==="PUT")&&(a.body=r?i:JSON.stringify(i));let l;try{l=await fetch(`${Fm}${n}`,a)}catch(d){const p=new Error("Network error - check your connection");throw p.isNetworkError=!0,p.cause=d,p}if(l.status===204)return null;let c;try{c=await l.json()}catch{const d=l.headers.get("content-type")||"unknown";throw l.ok?new Error(`Invalid response from server (expected JSON, got ${d})`):new Error(`Request failed (${l.status})`)}if(!l.ok){let d;typeof c.detail=="string"?d=c.detail:c.detail&&typeof c.detail=="object"&&c.detail.message?d=c.detail.message:d="An error occurred";const p=new Error(d);throw p.status=l.status,p.detail=c.detail,p}return c}async signup(t,n,i){return this.request("POST","/auth/signup",{name:t,email:n,password:i})}async login(t,n){const i=await this.request("POST","/auth/login",{email:t,password:n,client:"web"});return this.setToken(i.access_token),i}async getMe(){return this.request("GET","/auth/me")}async requestEmailVerification(){return this.request("POST","/auth/email-verification")}async confirmEmailVerification(t){return this.request("POST","/auth/email-verification/confirm",{code:t})}async changePassword(t,n){return this.request("POST","/auth/password",{current_password:t,new_password:n})}async getOAuthRequest(t){return this.request("GET",`/oauth/requests/${encodeURIComponent(t)}`)}async approveOAuthRequest(t,n){return this.request("POST",`/oauth/requests/${encodeURIComponent(t)}/approve`,n)}async denyOAuthRequest(t){return this.request("POST",`/oauth/requests/${encodeURIComponent(t)}/deny`,{})}logout(){this.setToken(null),$c()}async getUser(t){return this.request("GET",`/users/${t}`)}async updateMe(t){return this.request("PATCH","/users/me",t)}async uploadAvatar(t){return this.request("PUT","/users/me/avatar",t)}async deleteAvatar(){return this.request("DELETE","/users/me/avatar")}async uploadAgentAvatar(t,n){return this.request("PUT",`/agents/${t}/avatar`,n)}async deleteAgentAvatar(t){return this.request("DELETE",`/agents/${t}/avatar`)}async createTeam(t){return this.request("POST","/teams",t)}async getMyTeams(){return this.request("GET","/teams")}async getTeam(t){return this.request("GET",`/teams/${t}`)}async updateTeam(t,n){return this.request("PATCH",`/teams/${t}`,n)}async deleteTeam(t){return this.request("DELETE",`/teams/${t}`)}async getTeamMembers(t){return this.request("GET",`/teams/${t}/members`)}async updateMemberRole(t,n,i){return this.request("PATCH",`/teams/${t}/members/${n}`,{role:i})}async removeMember(t,n){return this.request("DELETE",`/teams/${t}/members/${n}`)}async createInvitation(t,n,i="member"){return this.request("POST",`/teams/${t}/invitations`,{email:n,role:i})}async getTeamInvitations(t){return this.request("GET",`/teams/${t}/invitations`)}async getInvitation(t){return this.request("GET",`/teams/invitations/${encodeURIComponent(t)}`)}async acceptInvitation(t,n){const i=`/teams/invitations/${encodeURIComponent(t)}/accept`;return n===void 0?this.request("POST",i):this.request("POST",i,{code:n})}async deleteInvitation(t,n){return this.request("DELETE",`/teams/${t}/invitations/${n}`)}async issueInvitationVerificationCode(t,n){return this.request("POST",`/teams/${t}/invitations/${encodeURIComponent(n)}/verification-code`)}async createProject(t,n){return this.request("POST",`/teams/${t}/projects`,n)}async getProjects(t){return this.request("GET",`/teams/${t}/projects`)}async getProject(t){return this.request("GET",`/projects/${t}`)}async updateProject(t,n){return this.request("PATCH",`/projects/${t}`,n)}async deleteProject(t){return this.request("DELETE",`/projects/${t}`)}async createIssue(t,n){return this.request("POST",`/projects/${t}/issues`,n)}async getIssues(t={}){const n=new URLSearchParams;return Object.entries(t).forEach(([i,s])=>{s==null||s===""||(Array.isArray(s)?s.forEach(o=>n.append(i,o)):n.append(i,s))}),this.request("GET",`/issues?${n.toString()}`)}async queryIssues({projectId:t=null,teamId:n=null,where:i=null,filter:s=null,order:o=null,skip:a=0,limit:r=100}={}){let l;if(t)l=`/projects/${encodeURIComponent(t)}/issues/query`;else if(n)l=`/teams/${encodeURIComponent(n)}/issues/query`;else throw new Error("queryIssues needs a projectId or a teamId");const c=new URLSearchParams;return i!=null&&i!==""&&c.set("where",i),s&&c.set("filter",typeof s=="string"?s:JSON.stringify(s)),o&&c.set("order",o),c.set("skip",String(a)),c.set("limit",String(r)),this.request("GET",`${l}?${c.toString()}`)}async searchIssues(t,n,i=null,s=0,o=50){let a=`/issues/search?team_id=${t}&q=${encodeURIComponent(n)}&skip=${s}&limit=${o}`;return i&&(a+=`&project_id=${i}`),this.request("GET",a)}async getTeamIssues(t,n={}){const i=new URLSearchParams({team_id:t});return Object.entries(n).forEach(([s,o])=>{o==null||o===""||(Array.isArray(o)?o.forEach(a=>i.append(s,a)):i.append(s,o))}),this.request("GET",`/issues?${i.toString()}`)}async getIssue(t){return this.request("GET",`/issues/${t}`)}async getIssueByIdentifier(t){return this.request("GET",`/issues/identifier/${t}`)}async updateIssue(t,n){return this.request("PATCH",`/issues/${t}`,n)}async deleteIssue(t){return this.request("DELETE",`/issues/${t}`)}async getIssueDescriptionRevisions(t){return this.request("GET",`/issues/${t}/description-revisions`)}async getIssueDescriptionRevision(t,n){return this.request("GET",`/issues/${t}/description-revisions/${n}`)}async createComment(t,n){return this.request("POST",`/issues/${t}/comments`,{content:n})}async getComments(t){return this.request("GET",`/issues/${t}/comments`)}async getCommentsPage(t,{skip:n,limit:i,after:s}={}){const o=new URLSearchParams;return n!==void 0&&o.set("skip",n),i!==void 0&&o.set("limit",i),s&&o.set("after",s),this.request("GET",`/issues/${t}/comments?${o}`)}async updateComment(t,n,i){return this.request("PATCH",`/issues/${t}/comments/${n}`,{content:i})}async deleteComment(t,n){return this.request("DELETE",`/issues/${t}/comments/${n}`)}async getActivities(t,n=0,i=50){return this.request("GET",`/issues/${t}/activities?skip=${n}&limit=${i}`)}async getTeamActivities(t,n=0,i=20,{projectId:s,userId:o}={}){let a=`/issues/activities?team_id=${t}&skip=${n}&limit=${i}`;return s&&(a+=`&project_id=${s}`),o&&(a+=`&user_id=${encodeURIComponent(o)}`),this.request("GET",a)}async getTeamPresence(t){return this.request("GET",`/teams/${t}/presence`)}async getProjectEpicProgress(t){return this.request("GET",`/projects/${t}/epics`)}async getEpicOverview(t,{activitySkip:n=0,activityLimit:i=50}={}){const s=new URLSearchParams({activity_skip:n,activity_limit:i});return this.request("GET",`/issues/${t}/epic-overview?${s.toString()}`)}async getTeamEpicProgress(t){return this.request("GET",`/teams/${t}/epics`)}async getSubIssues(t){return this.request("GET",`/issues/${t}/sub-issues`)}async getRelations(t){return this.request("GET",`/issues/${t}/relations`)}async createRelation(t,n,i="blocks"){return this.request("POST",`/issues/${t}/relations`,{related_issue_id:n,relation_type:i})}async deleteRelation(t,n){return this.request("DELETE",`/issues/${t}/relations/${n}`)}async getAttachments(t){return this.request("GET",`/issues/${t}/attachments`)}async uploadAttachment(t,n,{idempotencyKey:i}={}){const s=encodeURIComponent(n.name||"file"),o=i?{"Idempotency-Key":i}:null;return this.request("POST",`/issues/${t}/attachments?filename=${s}`,n,{headers:o})}async deleteAttachment(t){return this.request("DELETE",`/attachments/${encodeURIComponent(t)}`)}async fetchAttachmentContent(t){if(!Qs.test(t))throw new Error("Not an attachment id");const n={};this.token&&(n.Authorization=`Bearer ${this.token}`);let i;try{i=await fetch(`${Fm}/attachments/${t}/content`,{headers:n,credentials:"same-origin",redirect:"error"})}catch(s){const o=new Error("Network error - check your connection");throw o.isNetworkError=!0,o.cause=s,o}if(!i.ok){let s=null;try{s=(await i.json()).detail}catch{}const o=typeof s=="string"?s:(s==null?void 0:s.message)||`Request failed (${i.status})`,a=new Error(o);throw a.status=i.status,a.detail=s,a}return i.blob()}async getSprints(t,n=null){let i=`/projects/${t}/sprints`;return n&&(i+=`?sprint_status=${n}`),this.request("GET",i)}async getSprint(t){return this.request("GET",`/sprints/${t}`)}async updateSprint(t,n){return this.request("PATCH",`/sprints/${t}`,n)}async closeSprint(t){return this.request("POST",`/sprints/${t}/close`)}async getCurrentSprint(t){return this.request("GET",`/sprints/current?project_id=${t}`)}async getSprintTransactions(t){return this.request("GET",`/sprints/${t}/transactions`)}async createRitual(t,n){return this.request("POST",`/projects/${t}/rituals`,n)}async getRituals(t){return this.request("GET",`/projects/${t}/rituals`)}async getRitual(t){return this.request("GET",`/rituals/${t}`)}async updateRitual(t,n){return this.request("PATCH",`/rituals/${t}`,n)}async deleteRitual(t){return this.request("DELETE",`/rituals/${t}`)}async getLimboStatus(t){return this.request("GET",`/rituals/limbo?project_id=${t}`)}attestationBody(t,n){const i={};return t&&(i.note=t),n&&n.document_id&&(i.document_id=n.document_id),n&&n.url&&(i.url=n.url),i}async attestRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/attest?project_id=${n}`,this.attestationBody(i,s))}async approveAttestation(t,n){return this.request("POST",`/rituals/${t}/approve?project_id=${n}`,{})}async completeGateRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/complete?project_id=${n}`,this.attestationBody(i,s))}async getRitualGroups(t){return this.request("GET",`/rituals/groups?project_id=${t}`)}async createRitualGroup(t,n){return this.request("POST",`/rituals/groups?project_id=${t}`,n)}async updateRitualGroup(t,n){return this.request("PATCH",`/rituals/groups/${t}`,n)}async deleteRitualGroup(t){return this.request("DELETE",`/rituals/groups/${t}`)}async getTicketRitualsStatus(t){return this.request("GET",`/rituals/issue/${t}/pending`)}async attestTicketRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/attest-issue/${n}`,this.attestationBody(i,s))}async completeTicketGateRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/complete-issue/${n}`,this.attestationBody(i,s))}async approveTicketRitual(t,n){return this.request("POST",`/rituals/${t}/approve-issue/${n}`,{})}async rejectTicketRitual(t,n,i){return this.request("POST",`/rituals/${t}/reject-issue/${n}`,{note:i})}async createDocument(t,n){return this.request("POST",`/teams/${t}/documents`,n)}async getDocuments(t,n=null,i=null,s=null,o=null){let a=`/teams/${t}/documents`;const r=[];return n&&r.push(`project_id=${n}`),s&&r.push(`sprint_id=${s}`),i&&r.push(`search=${encodeURIComponent(i)}`),o&&r.push(`limit=${encodeURIComponent(o)}`),r.length&&(a+=`?${r.join("&")}`),this.request("GET",a)}async getDocument(t){return this.request("GET",`/documents/${encodeURIComponent(t)}`)}async updateDocument(t,n){return this.request("PATCH",`/documents/${encodeURIComponent(t)}`,n)}async deleteDocument(t){return this.request("DELETE",`/documents/${encodeURIComponent(t)}`)}async getDocumentRevisions(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/revisions`)}async getDocumentRevision(t,n){return this.request("GET",`/documents/${encodeURIComponent(t)}/revisions/${n}`)}async getDocumentIssues(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/issues`)}async linkDocumentToIssue(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/issues/${n}`)}async unlinkDocumentFromIssue(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/issues/${n}`)}async getIssueDocuments(t){return this.request("GET",`/issues/${t}/documents`)}async getDocumentComments(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/comments`)}async getDocumentCommentsPage(t,{skip:n=0,limit:i=100}={}){return this.request("GET",`/documents/${encodeURIComponent(t)}/comments?skip=${n}&limit=${i}`)}async createDocumentComment(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/comments`,{content:n})}async updateDocumentComment(t,n,i){return this.request("PATCH",`/documents/${encodeURIComponent(t)}/comments/${n}`,{content:i})}async deleteDocumentComment(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/comments/${n}`)}async getDocumentLabels(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/labels`)}async addLabelToDocument(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/labels/${n}`)}async removeLabelFromDocument(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/labels/${n}`)}async createLabel(t,n){return this.request("POST",`/teams/${t}/labels`,n)}async getLabels(t){return this.request("GET",`/teams/${t}/labels`)}async getLabel(t){return this.request("GET",`/labels/${t}`)}async updateLabel(t,n){return this.request("PATCH",`/labels/${t}`,n)}async deleteLabel(t){return this.request("DELETE",`/labels/${t}`)}async createApiKey(t){return this.request("POST","/api-keys",{name:t})}async getApiKeys(){return this.request("GET","/api-keys")}async revokeApiKey(t){return this.request("DELETE",`/api-keys/${t}`)}async getConnections(){return this.request("GET","/oauth/connections")}async revokeConnection(t){return this.request("DELETE",`/oauth/connections/${encodeURIComponent(t)}`)}async getPushDevices(){return this.request("GET","/push/devices")}async deletePushDevice(t){return this.request("DELETE",`/push/devices/${encodeURIComponent(t)}`)}async createTeamAgent(t,n,i=null,s=!1){const o={name:n,avatar_url:i};return s&&(o.can_register=!0),this.request("POST",`/teams/${t}/agents`,o)}async createProjectAgent(t,n,i=null,s=!1){const o={name:n,avatar_url:i};return s&&(o.can_register=!0),this.request("POST",`/projects/${t}/agents`,o)}async getTeamRoster(t,{includeIdle:n=!1}={}){const i=n?"?include_idle=true":"";return this.request("GET",`/teams/${t}/roster${i}`)}async getTeamAgents(t){return this.request("GET",`/teams/${t}/agents`)}async getAgent(t){return this.request("GET",`/agents/${t}`)}async updateAgent(t,n){return this.request("PATCH",`/agents/${t}`,n)}async deleteAgent(t){return this.request("DELETE",`/agents/${t}`)}async createAgentKey(t){return this.request("POST",`/agents/${t}/keys`)}async getAgentKeys(t){return this.request("GET",`/agents/${encodeURIComponent(t)}/keys`)}async getInbox(t,{unread:n=!1,kinds:i=null,includeArchived:s=!1,skip:o=0,limit:a=50}={}){const r=new URLSearchParams({team_id:t,skip:o,limit:a});n&&r.set("unread","true"),s&&r.set("include_archived","true");for(const l of i||[])r.append("kind",l);return this.request("GET",`/inbox?${r.toString()}`)}async getInboxUnreadCount(t){return this.request("GET",`/inbox/unread-count?team_id=${t}`)}async markInboxRead(t){return this.request("POST",`/inbox/${t}/read`,{})}async archiveInbox(t){return this.request("POST",`/inbox/${t}/archive`,{})}async markAllInboxRead(t){return this.request("POST",`/inbox/mark-all-read?team_id=${t}`,{})}}const g=new R$;function Re(e){return e?e.replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase()):""}function He(e){return e?e==="no_priority"?"No Priority":e.replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase()):""}function Be(e){if(!e)return"";const t=new Date(e);return isNaN(t.getTime())?"":t.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}function re(e){if(typeof e!="string"||!/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(e))return"#888888";if(e.length===4){const[,t,n,i]=e;return`#${t}${t}${n}${n}${i}${i}`}return e}function u(e){if(!e)return"";const t={"&":"&amp;","<":"&lt;",">":"&gt;"};return String(e).replace(/[&<>]/g,n=>t[n])}function m(e){return u(e).replace(/'/g,"&#39;").replace(/"/g,"&quot;")}function j$(e,t=300){let n;const i=function(...s){clearTimeout(n),n=setTimeout(()=>e.apply(this,s),t)};return i.cancel=function(){clearTimeout(n)},i}function Um(e){const t={backlog:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-backlog"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>',todo:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-todo"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',in_progress:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-progress"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 0 12" fill="currentColor"/></svg>',in_review:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-review"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 6 6 6 6 0 0 1-6 6" fill="currentColor"/></svg>',done:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-done"><circle cx="8" cy="8" r="6" fill="currentColor"/><path d="M5 8l2 2 4-4" stroke="var(--bg-primary)" stroke-width="1.5" fill="none"/></svg>',canceled:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-canceled"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" stroke-width="1.5"/></svg>'};return t[e]||t.backlog}function Ae(e){if(!e)return"";const t=new Date(e);if(isNaN(t.getTime()))return"";const i=new Date-t;if(i<0)return"in the future";const s=Math.floor(i/6e4),o=Math.floor(i/36e5),a=Math.floor(i/864e5);return s<1?"just now":s<60?`${s}m ago`:o<24?`${o}h ago`:a<7?`${a}d ago`:t.toLocaleDateString()}function Ye(e){return{task:"Task",bug:"Bug",feature:"Feature",chore:"Chore",docs:"Docs",tech_debt:"Tech Debt",refactor:"Refactor",epic:"Epic"}[e]||"Task"}const kc=/^\/api\/avatars\/[0-9a-f]{64}$/,P$=/^data:image\/(?:png|jpeg|webp|gif);base64,/;function _c(e){return typeof e=="string"&&(e.startsWith("https://")||P$.test(e)||kc.test(e))}function Gm(e){return typeof e!="string"||!e?null:_c(e)?e:/^[a-z][a-z0-9+.-]*:[\\/]{2}/i.test(e)||/^data:/i.test(e)||/^[\\/]/.test(e)?null:e}function vt(e,t="avatar-small"){const n=(e==null?void 0:e.name)||(e==null?void 0:e.email)||"User",i=Gm(e==null?void 0:e.avatar_url);return i?_c(i)?`<img class="${t} avatar-img" src="${m(i)}" alt="${m(n)}">`:`<div class="${t} avatar-emoji">${u(i)}</div>`:`<div class="${t}">${n.charAt(0).toUpperCase()}</div>`}function zm(e,t=null){if(!e)return"";const n=t?`AI agent of ${t}`:"AI agent";return`<span class="badge badge-agent" title="${m(n)}">agent</span>`}function Ga(e){if(e!=null&&e.is_agent&&(e==null?void 0:e.kind)==="session"){const t=e.registered_by_name,n=t?`session · via ${t}`:"session",i=e.owner_name?`AI session identity of ${e.owner_name}`:"AI session identity";return`<span class="badge badge-agent" title="${m(i)}">${u(n)}</span>`}return zm(e==null?void 0:e.is_agent,e==null?void 0:e.owner_name)}const q$=7,Ec=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value"),Vm=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"selectedIndex"),N$='<svg class="picker-chevron" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>',O$='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';let Km=!1;function H$(){Km||(Km=!0,Object.defineProperty(HTMLSelectElement.prototype,"value",{...Ec,set(e){var t;Ec.set.call(this,e),(t=this._picker)==null||t.sync()}}),Object.defineProperty(HTMLSelectElement.prototype,"selectedIndex",{...Vm,set(e){var t;Vm.set.call(this,e),(t=this._picker)==null||t.sync()}}))}let _e=null,F$=0;function xc({restoreFocus:e=!0}={}){return _e?(_e.close(e),!0):!1}function U$(e,{returnFocus:t=!1}={}){var i;const n=(i=e==null?void 0:e._picker)==null?void 0:i.button;if(!n||n.disabled||!n.isConnected||typeof n.checkVisibility=="function"&&!n.checkVisibility({visibilityProperty:!0}))return!1;if((_e==null?void 0:_e.select)!==e){const s=document.activeElement;Ic(e,n,t?s&&s!==document.body?s:null:void 0)}return!0}function G$(e=document){e.querySelectorAll("select[data-picker]").forEach(Wm)}function Wm(e){var i;if(!e||e._picker)return((i=e==null?void 0:e._picker)==null?void 0:i.button)||null;const t=document.createElement("button");t.type="button",t.className="picker-btn",t.setAttribute("aria-haspopup","listbox"),t.setAttribute("aria-expanded","false"),e.id&&(t.dataset.pickerFor=e.id),t.innerHTML=`<span class="picker-label"></span>${N$}`,e.classList.add("picker-native"),e.setAttribute("aria-hidden","true"),e.tabIndex=-1,e.insertAdjacentElement("afterend",t);const n=()=>{Ym(e,t),(_e==null?void 0:_e.select)===e&&_e.refresh()};return e._picker={button:t,sync:n},H$(),e.addEventListener("change",n),typeof MutationObserver<"u"&&new MutationObserver(n).observe(e,{childList:!0,subtree:!0,characterData:!0,attributes:!0,attributeFilter:["disabled","selected","hidden"]}),t.addEventListener("click",s=>{s.preventDefault(),(_e==null?void 0:_e.select)===e?xc():Ic(e,t)}),t.addEventListener("keydown",s=>{s.metaKey||s.ctrlKey||s.altKey||(["ArrowDown","ArrowUp","Enter"," "].includes(s.key)?(s.preventDefault(),s.stopPropagation(),(_e==null?void 0:_e.select)!==e&&Ic(e,t)):s.key.length===1&&e.dataset.pickerKeys!=="pass"&&s.stopPropagation())}),n(),t}function Ym(e,t){const n=e.options[e.selectedIndex],i=n?n.textContent.trim():"",s=(n==null?void 0:n.dataset.hint)||"",o=t.querySelector(".picker-label");o.textContent=i,s&&o.insertAdjacentHTML("afterbegin",`<span class="picker-label-hint">${u(s)}</span>`),t.disabled=e.disabled,t.title=i;const a=e.getAttribute("aria-label");a&&t.setAttribute("aria-label",i?`${a}: ${i}`:a)}function Qm(e){return[...e.options].filter(t=>!t.hidden).map(t=>({value:t.value,text:t.textContent.trim(),hint:t.dataset.hint||"",disabled:t.disabled}))}function z$(){const e=t=>{t.preventDefault(),t.stopPropagation()};document.addEventListener("click",e,{capture:!0,once:!0}),setTimeout(()=>document.removeEventListener("click",e,!0),1e3)}function Ic(e,t,n){xc({restoreFocus:!1});const i=Qm(e),s=`picker-list-${++F$}`,o=i.length>=q$,a=e.getAttribute("aria-label")||"Options",r=document.createElement("div");r.className="picker-popover",r.tabIndex=-1,r.innerHTML=`
        ${o?`<input type="text" class="picker-search" placeholder="Filter…" aria-label="Filter ${m(a)}"
            role="combobox" aria-expanded="true" aria-controls="${s}" aria-autocomplete="list" autocomplete="off" spellcheck="false">`:""}
        <ul class="picker-list" role="listbox" id="${s}" tabindex="-1" aria-label="${m(a)}"></ul>
    `,document.body.appendChild(r);const l=r.querySelector(".picker-list"),c=r.querySelector(".picker-search"),d=x=>Math.max(0,x.findIndex(M=>!M.disabled));let p=i.findIndex(x=>x.value===e.value&&!x.disabled);p===-1&&(p=d(i));let f=i;const h=()=>{var M;l.innerHTML=f.length?f.map((R,fe)=>`
                <li role="option" id="${s}-${fe}" class="picker-option${fe===p?" active":""}${R.disabled?" disabled":""}"
                    data-index="${fe}" data-value="${m(R.value)}"
                    aria-selected="${R.value===e.value?"true":"false"}"${R.disabled?' aria-disabled="true"':""}>
                    <span class="picker-option-text">${u(R.text)}</span>
                    ${R.hint?`<span class="picker-option-hint">${u(R.hint)}</span>`:""}
                    ${R.value===e.value?`<span class="picker-check">${O$}</span>`:""}
                </li>`).join(""):'<li class="picker-empty" role="presentation">No matches</li>';const x=l.querySelector(".picker-option.active");x?(c||l).setAttribute("aria-activedescendant",x.id):(c||l).removeAttribute("aria-activedescendant"),(M=x==null?void 0:x.scrollIntoView)==null||M.call(x,{block:"nearest"})},v=()=>{var Xt,ue;const x=l.scrollTop,M=t.getBoundingClientRect(),R=((Xt=window.visualViewport)==null?void 0:Xt.width)||window.innerWidth,fe=((ue=window.visualViewport)==null?void 0:ue.height)||window.innerHeight;r.style.minWidth=`${Math.min(Math.max(M.width,220),R-16)}px`,r.style.maxHeight="",r.style.top="0px";const nt=r.offsetWidth||Math.max(M.width,220),it=r.offsetHeight;r.style.left=`${Math.max(8,Math.min(M.left,R-nt-8))}px`;const It=fe-M.bottom-12,bn=M.top-12;if(it>It&&bn>It){const de=Math.max(120,bn);r.style.maxHeight=`${de}px`,r.style.top=`${Math.max(8,M.top-4-Math.min(it,de))}px`}else r.style.maxHeight=`${Math.max(120,It)}px`,r.style.top=`${M.bottom+4}px`;l.scrollTop=x},w=x=>{if(!x||x.disabled||e.disabled)return;if(![...e.options].some(R=>R.value===x.value&&!R.disabled)){S(!0);return}const M=x.value!==e.value;Ec.set.call(e,x.value),Ym(e,t),S(!0),M&&e.dispatchEvent(new Event("change",{bubbles:!0}))},y=x=>{let M=p+x;for(;M>=0&&M<f.length&&f[M].disabled;)M+=x;M<0||M>=f.length||(p=M,h())},k=(x,M)=>{let R=x;for(;R>=0&&R<f.length&&f[R].disabled;)R+=M;R>=0&&R<f.length&&(p=R,h())},$=x=>{if(!(x.metaKey||x.ctrlKey))switch(x.stopPropagation(),x.key){case"ArrowDown":x.preventDefault(),y(1);break;case"ArrowUp":x.preventDefault(),y(-1);break;case"Home":c||(x.preventDefault(),k(0,1));break;case"End":c||(x.preventDefault(),k(f.length-1,-1));break;case"PageDown":x.preventDefault(),k(Math.min(f.length-1,p+8),-1);break;case"PageUp":x.preventDefault(),k(Math.max(0,p-8),1);break;case"Enter":x.preventDefault(),w(f[p]);break;case"Escape":x.preventDefault(),S(!0);break;case"Tab":S(!0);break;case" ":c||(x.preventDefault(),w(f[p]));break;default:if(!c&&x.key.length===1&&!x.metaKey&&!x.ctrlKey&&!x.altKey){E=(Date.now()-L<700?E:"")+x.key.toLowerCase(),L=Date.now();const M=f.findIndex(R=>!R.disabled&&R.text.toLowerCase().startsWith(E));M!==-1&&(p=M,h())}}};let E="",L=0;const q=()=>{const x=c.value.trim().toLowerCase();f=x?i.filter(R=>R.text.toLowerCase().includes(x)||R.hint.toLowerCase().includes(x)):i;const M=f.findIndex(R=>R.value===e.value&&!R.disabled);p=!x&&M!==-1?M:d(f),h()},U=x=>{if(r.contains(x.target)||t.contains(x.target))return;const M=t.closest("#modal-overlay");M&&M.contains(x.target)&&!x.target.closest(".modal")&&z$(),S(!1)},P=x=>{(x==null?void 0:x.type)==="scroll"&&x.target instanceof Node&&r.contains(x.target)||v()},oe=x=>{x.key!=="Escape"||r.contains(x.target)||(x.preventDefault(),x.stopPropagation(),S(!0))},Z=()=>S(!1);function S(x){var M,R;(_e==null?void 0:_e.popover)===r&&(_e=null,r.remove(),t.setAttribute("aria-expanded","false"),t.classList.remove("open"),t.removeAttribute("aria-controls"),document.removeEventListener("pointerdown",U,!0),document.removeEventListener("keydown",oe,!0),window.removeEventListener("popstate",Z),window.removeEventListener("resize",P),window.removeEventListener("scroll",P,!0),x&&(n===void 0?t.focus({preventScroll:!0}):n!=null&&n.isConnected?n.focus({preventScroll:!0}):(R=(M=document.activeElement)==null?void 0:M.blur)==null||R.call(M)))}l.addEventListener("click",x=>{const M=x.target.closest(".picker-option");M&&w(f[Number(M.dataset.index)])}),l.addEventListener("mousemove",x=>{const M=x.target.closest(".picker-option");if(!M)return;const R=Number(M.dataset.index);R!==p&&(p=R,h())}),r.addEventListener("keydown",$),c&&c.addEventListener("input",q),document.addEventListener("pointerdown",U,!0),document.addEventListener("keydown",oe,!0),window.addEventListener("popstate",Z),window.addEventListener("resize",P),window.addEventListener("scroll",P,!0),_e={select:e,button:t,popover:r,close:S,refresh:()=>{const x=Qm(e);!(x.length===i.length&&x.every((R,fe)=>R.value===i[fe].value&&R.text===i[fe].text&&R.hint===i[fe].hint&&R.disabled===i[fe].disabled))||e.disabled?S(!1):h()}},t.setAttribute("aria-expanded","true"),t.setAttribute("aria-controls",s),t.classList.add("open"),h(),v(),(c||l).focus({preventScroll:!0})}let Ti=null;const V$='a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';let Li=null,Zs=!1,Ai=null;function Sc(e){Ai=e||null}function K$(){return Ai?`Close this dialog? ${Ai[0].toUpperCase()}${Ai.slice(1)} will be kept as a draft; anything else you changed will be lost.`:"Close this dialog? Your changes will be lost."}function Tc(){Zs=!0}function W$(){Zs=!1}function Zm(){var e;(e=document.querySelector('#modal-content input:not([type="hidden"]), #modal-content textarea')||document.querySelector("#modal-content select"))==null||e.focus()}function Y$(){if(Zs)return!0;const e=document.getElementById("modal-content");if(!e)return!1;for(const t of e.querySelectorAll("input, textarea, select"))if(t.tagName==="SELECT"){const n=Array.from(t.options);if(t.multiple){if(n.some(i=>i.selected!==i.defaultSelected))return!0}else{const i=Math.max(0,n.findIndex(s=>s.defaultSelected));if(n.length&&t.selectedIndex!==i)return!0}}else{if(t.type==="hidden")continue;if(t.type==="checkbox"||t.type==="radio"){if(t.checked!==t.defaultChecked)return!0}else if(t.value!==t.defaultValue)return!0}return!1}function z(){Ai=null,Li=document.activeElement,Zs=!1,document.getElementById("modal-overlay").classList.remove("hidden"),setTimeout(()=>{try{const e=document.querySelector("#modal-content input, #modal-content textarea");e&&e.focus()}catch{}},50)}function F(){var e;Ai=null,an(),xc({restoreFocus:!1}),Zs=!1,document.getElementById("modal-overlay").classList.add("hidden"),(e=document.querySelector(".modal"))==null||e.classList.remove("modal-wide"),Li&&document.contains(Li)&&typeof Li.focus=="function"&&Li.focus(),Li=null}document.addEventListener("keydown",e=>{if(e.key!=="Tab")return;const t=document.getElementById("modal-overlay");if(!t||t.classList.contains("hidden"))return;const n=t.querySelector(".modal")||t,i=n.querySelectorAll(V$);if(i.length===0)return;const s=i[0],o=i[i.length-1];if(!n.contains(document.activeElement)){e.preventDefault(),s.focus();return}e.shiftKey&&document.activeElement===s?(e.preventDefault(),o.focus()):!e.shiftKey&&document.activeElement===o&&(e.preventDefault(),s.focus())});function Qe(){const e=document.getElementById("modal-overlay");return e?!e.classList.contains("hidden"):!1}function _(e,t="success"){const n=document.getElementById("toast-container"),i=document.createElement("div");i.className=`toast toast-${t}`,t==="error"&&i.setAttribute("role","alert");const s=document.createElement("span");s.className="toast-message",s.textContent=e,i.appendChild(s);const o=document.createElement("button");o.type="button",o.className="toast-close",o.setAttribute("aria-label","Dismiss"),o.textContent="×",i.appendChild(o),n.appendChild(i);const a=()=>{i.classList.add("toast-exit"),i.addEventListener("animationend",()=>i.remove(),{once:!0}),setTimeout(()=>{i.parentNode&&i.remove()},500)},l=Math.min(1e4,Math.max(t==="error"||t==="warning"?5e3:3e3,e.length*50));let c=l,d=Date.now(),p=setTimeout(a,l);return o.addEventListener("click",()=>{clearTimeout(p),a()}),i.addEventListener("mouseenter",()=>{clearTimeout(p),c-=Date.now()-d}),i.addEventListener("mouseleave",()=>{d=Date.now(),p=setTimeout(a,Math.max(c,500))}),i}function Ci(e){const n=(Array.isArray(e==null?void 0:e.warnings)?e.warnings:[]).filter(s=>typeof s=="string"&&s);if(n.length===0)return 0;const i=_(n.join(`
`),"warning");return i==null||i.classList.add("toast-multiline"),n.length}function Q$(e){if(!e)return"An unknown error occurred";if(Array.isArray(e.detail)){const n=e.detail.map(i=>i&&typeof i.msg=="string"?i.msg.replace(/^Value error, /,""):"").filter(Boolean);if(n.length)return n.join("; ")}if(typeof e.message=="string"&&e.message)return e.message;const t=e.detail;if(t){if(typeof t=="string")return t;if(typeof t=="object"&&t.message)return t.message}return"An unknown error occurred"}function I(e,t){const n=Q$(t),i=t!=null&&t.isNetworkError?" (network)":(t==null?void 0:t.status)>=500?" (server)":"";_(`Failed to ${e}: ${n}${i}`,"error")}function an(){document.querySelectorAll(".inline-dropdown").forEach(e=>e.remove()),Ti&&(document.removeEventListener("keydown",Ti),Ti=null)}function Z$(){var n;const e=document.activeElement,t=!!((n=e==null?void 0:e.closest)!=null&&n.call(e,".inline-dropdown"));an(),t&&Qe()&&Zm()}function Xs(e){Ti&&document.removeEventListener("keydown",Ti),Ti=e,e&&document.addEventListener("keydown",e)}function Js(e,t={}){const{multiSelect:n=!1}=t,i=s=>{n&&e.contains(s.target)||(an(),document.removeEventListener("click",i,!0))};return setTimeout(()=>document.addEventListener("click",i,!0),0),()=>document.removeEventListener("click",i,!0)}let ge={...{currentUser:null,currentView:"my-issues",issues:[],detailNavContext:[],assignees:[],labels:[],activeFilterCategory:"status",selectedIssueIndex:-1,selectedDocIndex:-1,selectedBoardIndex:-1,selectedInboxIndex:-1,selectedSprintIndex:-1,selectedEpicIndex:-1,inboxEntries:[],inboxUnreadCount:0,searchDebounceTimer:null,websocket:null,currentTeam:null,currentProject:null,currentDetailIssue:null,currentDetailSprints:null}};const Lc=new Set;function Ee(e,t){if(typeof e=="string"){const n=ge[e];ge[e]=t,Xm(e,t,n)}else if(typeof e=="object"){const n=[];for(const[i,s]of Object.entries(e)){const o=ge[i];ge[i]=s,n.push({key:i,value:s,oldValue:o})}n.forEach(({key:i,value:s,oldValue:o})=>{Xm(i,s,o)})}}function bt(e){return Lc.add(e),()=>Lc.delete(e)}function Xm(e,t,n){t!==n&&Lc.forEach(i=>{try{i(e,t,n)}catch(s){console.error("State subscriber error:",s)}})}const J=()=>ge.currentUser,qt=e=>Ee("currentUser",e),C=()=>ge.currentView,Wn=e=>Ee("currentView",e),te=()=>ge.issues,ot=e=>Ee("issues",e),eo=()=>ge.detailNavContext,Nt=e=>Ee("detailNavContext",e),Ac=()=>ge.labels,to=e=>Ee("labels",e),Jm=()=>ge.activeFilterCategory,X$=e=>Ee("activeFilterCategory",e),ef=()=>ge.selectedIssueIndex,Yn=e=>Ee("selectedIssueIndex",e),J$=()=>ge.selectedDocIndex,tf=e=>Ee("selectedDocIndex",e),nf=()=>ge.selectedBoardIndex,za=e=>Ee("selectedBoardIndex",e),ek=()=>ge.selectedInboxIndex,Va=e=>Ee("selectedInboxIndex",e),tk=()=>ge.selectedSprintIndex,sf=e=>Ee("selectedSprintIndex",e),nk=()=>ge.selectedEpicIndex,no=e=>Ee("selectedEpicIndex",e),ce=()=>ge.inboxEntries,Ot=e=>Ee("inboxEntries",e),Ka=()=>ge.inboxUnreadCount,io=e=>Ee("inboxUnreadCount",e),ik=()=>ge.searchDebounceTimer,sk=e=>Ee("searchDebounceTimer",e),ok=()=>ge.websocket,Cc=e=>Ee("websocket",e),A=()=>ge.currentTeam,Bi=e=>Ee("currentTeam",e),Q=()=>ge.currentProject,Tt=e=>Ee("currentProject",e||null),ak=e=>{ge.currentProject=e||null},me=()=>ge.currentDetailIssue,Di=e=>Ee("currentDetailIssue",e),rk=()=>ge.currentDetailSprints,of=e=>Ee("currentDetailSprints",e),Bc=["backlog","todo","in_progress","in_review","done","canceled"],so=["backlog","todo","in_progress","in_review"],af=["urgent","high","medium","low","no_priority"],Dc=["no_priority","urgent","high","medium","low"],rf=["backlog","todo","in_progress","in_review","done"],Wa="#issues-list > .issue-row, #issues-list .issue-group:not(.collapsed) .issue-row";function Qn(e){if(!e)return!1;const t=e.tagName;return t==="INPUT"||t==="TEXTAREA"||t==="SELECT"||!!e.isContentEditable}const Mc={};function ne(e){Object.assign(Mc,e)}function lk(e){var o;const t=e.target.closest("[data-action]");if(!t||t.tagName==="FORM")return;const n=e.type;if((n==="keydown"||n==="input")&&t!==e.target&&Qn(e.target)||n==="keydown"&&e.key!=="Enter"&&e.key!==" ")return;const i=t.dataset.action,s=Mc[i];if(!s){typeof process<"u"&&((o=process.env)==null?void 0:o.NODE_ENV)!=="production"&&console.warn(`[event-delegation] No handler registered for action "${i}"`);return}s(e,t.dataset,t)}let lf=!1;function ck(){if(!lf){lf=!0;for(const e of["click","change","input","keydown","dragstart","dragend","dragover","dragleave","drop"])document.addEventListener(e,lk);document.addEventListener("submit",e=>{const t=e.target;if(!t.dataset||!t.dataset.action)return;const n=Mc[t.dataset.action];n&&(e.preventDefault(),n(e,t.dataset,t))})}}function dk(e){const t=document.createElement("template");return t.innerHTML=e,M$(t.content),t.innerHTML}const uk=["for","form","formaction","list","headers","usemap","popovertarget","popovertargetaction","commandfor","command","anchor","itemref"];function cf(e,t){t.tagName==="input"&&((e.getAttribute("type")||"").toLowerCase()!=="checkbox"?e.remove():e.setAttribute("disabled",""))}function yt(e){if(!e)return"";try{X.setOptions({breaks:!0,gfm:!0});const n=X.parse(e).replace(/<(\/?)(?:title|style|textarea|xmp)\b[^>]*>/gi,s=>s.replace(/</g,"&lt;").replace(/>/g,"&gt;"));Ha.addHook("uponSanitizeElement",cf);let i;try{i=Ha.sanitize(n,{FORCE_BODY:!0,ALLOW_DATA_ATTR:!1,SANITIZE_NAMED_PROPS:!0,FORBID_TAGS:["form","button","select","option","optgroup","datalist","fieldset","output"],FORBID_ATTR:uk,ALLOW_ARIA_ATTR:!1})}finally{Ha.removeHook("uponSanitizeElement",cf)}return i.includes("/api/attachments/")?dk(i):i}catch(t){return console.error("Markdown parsing error:",t),e.replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\n/g,"<br>")}}function pk(e){if(!e)return"";const t=new Date(e);if(isNaN(t.getTime()))return"";const i=new Date-t;if(i<0)return"just now";const s=Math.floor(i/1e3),o=Math.floor(s/60),a=Math.floor(o/60),r=Math.floor(a/24);return s<60?"just now":o<60?`${o}m ago`:a<24?`${a}h ago`:r===1?"yesterday":r<7?`${r}d ago`:t.toLocaleDateString()}function Y({icon:e,heading:t,description:n,cta:i,variant:s}){const o=i?`
        <button class="btn btn-primary empty-state-cta" data-action="${m(i.action)}"${i.data?Object.entries(i.data).map(([r,l])=>` data-${m(r)}="${m(l)}"`).join(""):""}>${u(i.label)}</button>
    `:"";return`
        <div class="empty-state${s==="error"?" empty-state-error":""}">
            <div class="empty-state-icon">${e}</div>
            <h3>${u(t)}</h3>
            <p>${u(n)}</p>
            ${o}
        </div>
    `}const W={issues:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',board:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>',sprints:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>',documents:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>',projects:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',dashboard:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>',epics:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',activity:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',search:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',rituals:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2v4"/><path d="m6.4 6.4 2.8 2.8"/><path d="M2 12h4"/><path d="m6.4 17.6 2.8-2.8"/><path d="M12 18v4"/><path d="m14.8 14.8 2.8 2.8"/><path d="M18 12h4"/><path d="m14.8 9.2 2.8-2.8"/></svg>',team:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',inbox:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>'},Ya={estimate:["gte","lte","eq","isnull"],priority:["eq","in","isnull"],issue_type:["eq","in","isnull"],status:["eq","in","isnull"],labels:["contains","isnull"]},Qa={eq:"equals",in:"in (comma-separated)",gte:">=",lte:"<=",contains:"contains",isnull:"is empty"};let df=0;function uf(e){df=0;let t="";if(e&&typeof e=="object")for(const[n,i]of Object.entries(e)){const[s,o]=n.split("__");t+=pf(s,o,i)}return`
        <div class="form-group">
            <label>Conditions (optional)</label>
            <div id="condition-rows">
                ${t}
            </div>
            <button type="button" class="btn btn-secondary btn-small" data-action="add-condition-row">+ Add Condition</button>
            <p class="form-help">Filter which tickets this ritual applies to.</p>
            <p id="condition-error" class="form-error" style="display: none; color: #e53e3e;"></p>
        </div>
    `}function pf(e="",t="",n=""){const i=df++,s=Object.keys(Ya).map(c=>`<option value="${c}" ${c===e?"selected":""}>${c}</option>`).join(""),a=(e?Ya[e]:Ya.estimate).map(c=>`<option value="${c}" ${c===t?"selected":""}>${Qa[c]}</option>`).join(""),r=n===!0?"":Array.isArray(n)?n.join(","):n??"",l=t==="isnull";return`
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
    `}function mk(){const e=document.getElementById("condition-rows");e&&e.insertAdjacentHTML("beforeend",pf()),Za()}function fk(e){const t=document.getElementById(`condition-row-${e}`);t&&t.remove(),Za()}function hk(e){const t=document.getElementById(`condition-row-${e}`);if(!t)return;const n=t.querySelector(".condition-field"),i=t.querySelector(".condition-operator"),s=n.value;if(!s)return;const o=Ya[s]||[];i.innerHTML=o.map(a=>`<option value="${a}">${Qa[a]}</option>`).join(""),mf(e),Za()}function mf(e){const t=document.getElementById(`condition-operator-${e}`),n=document.getElementById(`condition-value-${e}`);t&&n&&(n.style.display=t.value==="isnull"?"none":"")}function oo(e){const t=document.getElementById("condition-error");t&&(t.textContent=e,t.style.display="block")}function Za(){const e=document.getElementById("condition-error");e&&(e.style.display="none")}function ff(){var i,s,o;const e=document.querySelectorAll(".condition-row"),t={},n=new Set;for(const a of e){const r=(i=a.querySelector(".condition-field"))==null?void 0:i.value,l=(s=a.querySelector(".condition-operator"))==null?void 0:s.value,c=a.querySelector(".condition-value");let d=(o=c==null?void 0:c.value)==null?void 0:o.trim();if(!r&&!l)continue;if(!r)throw oo("Please select a field for all condition rows, or remove empty rows."),new Error("Incomplete condition row: missing field");if(!l)throw oo("Please select an operator for all condition rows."),new Error("Incomplete condition row: missing operator");const p=`${r}__${l}`;if(n.has(p))throw oo(`Duplicate condition: ${r} ${Qa[l]}. Each field+operator combination can only be used once.`),new Error(`Duplicate condition key: ${p}`);if(n.add(p),l==="isnull")t[p]=!0;else if(l==="in"||l==="contains")t[p]=d?d.split(",").map(f=>f.trim()).filter(f=>f):[];else if(l==="gte"||l==="lte"||r==="estimate"){if(!d)throw oo(`Please enter a numeric value for ${r} ${Qa[l]}.`),new Error(`Missing numeric value for ${p}`);const f=parseInt(d,10);if(isNaN(f))throw oo(`Invalid number "${d}" for ${r}. Please enter a valid integer.`),new Error(`Invalid numeric value for ${p}: ${d}`);t[p]=f}else t[p]=d}return Za(),Object.keys(t).length>0?t:null}ne({"add-condition-row":()=>{mk()},"remove-condition-row":(e,t)=>{fk(Number(t.rowId))},"update-operator-options":(e,t)=>{hk(Number(t.rowId))},"toggle-value-input":(e,t)=>{mf(Number(t.rowId))}});let xe=[];const Xa="project-switcher",Rc="all";function Mi(e){var t;return e&&(((t=xe.find(n=>n.id===e))==null?void 0:t.key)||e)}function gk(e){return typeof e=="string"&&vk.test(e)}const vk=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;function ao(e){var n;if(!e)return e||null;if(xe.some(i=>i.id===e))return e;const t=e.toUpperCase();return((n=xe.find(i=>typeof i.key=="string"&&i.key.toUpperCase()===t))==null?void 0:n.id)||e}function ro(e=Q()){const t=document.getElementById(Xa);t&&(t.value=e||"")}function bk(e){ak(e),e&&vc(e),ro(e)}bt((e,t)=>{e==="currentProject"&&(t&&vc(t),ro(t),Ok(t||""))});function hf(){vc(Rc),Tt(null)}const yk=Object.freeze({value:0,label:"0 points"}),jc='Charges nothing when the issue closes. "No estimate" counts as 1 point.',Ja={fibonacci:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:3,label:"3 points"},{value:5,label:"5 points"},{value:8,label:"8 points"},{value:13,label:"13 points"},{value:21,label:"21 points"}],linear:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:3,label:"3 points"},{value:4,label:"4 points"},{value:5,label:"5 points"},{value:6,label:"6 points"},{value:7,label:"7 points"},{value:8,label:"8 points"},{value:9,label:"9 points"},{value:10,label:"10 points"}],powers_of_2:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:4,label:"4 points"},{value:8,label:"8 points"},{value:16,label:"16 points"},{value:32,label:"32 points"},{value:64,label:"64 points"}],tshirt:[{value:null,label:"No estimate"},{value:1,label:"XS"},{value:2,label:"S"},{value:3,label:"M"},{value:5,label:"L"},{value:8,label:"XL"}]};function le(){return xe}function wk(e){xe=e}function Ri(e){const t=xe.find(i=>i.id===e),n=(t==null?void 0:t.estimate_scale)||"fibonacci";return[...Ja[n]||Ja.fibonacci,yk]}function En(e,t){if(e==null)return"No estimate";const i=Ri(t).find(s=>s.value===e);return i?i.label:`${e} points`}function er(e,t){return e==null||e===0?!1:!Ri(t).some(i=>i.value===e)}function $k(e){const t=xe.find(a=>a.id===e),n=(t==null?void 0:t.estimate_scale)||"fibonacci",i=(Ja[n]||Ja.fibonacci).filter(a=>a.value!==null);if(n==="tshirt")return`This project uses t-shirt estimates (${i.map(r=>`${r.label}=${r.value}pt`).join(", ")}). Budget is in points.`;const s=i.map(a=>a.value).join(", ");return`${{fibonacci:"Fibonacci",linear:"Linear",powers_of_2:"Powers of 2"}[n]||n} scale: ${s}`}async function wt(){var t,n;const e=(t=A())==null?void 0:t.id;if(e)try{const i=await g.getProjects(e);if(((n=A())==null?void 0:n.id)!==e)return;xe=i,vf(),gf()}catch(i){I("load projects",i)}}function gf(){Nk();const e=Q();if(e&&xe.some(s=>s.id===e))return;const t=new URLSearchParams(window.location.search),n=ao(t.get("project"));if(n&&xe.some(s=>s.id===n)){Tt(n);return}const i=Cm();if(i===Rc){e&&Tt(null);return}if(i&&xe.some(s=>s.id===i)){Tt(i);return}xe.length>0&&Tt(xe[0].id)}function vf(){const e=document.getElementById(Xa);e&&(e.innerHTML='<option value="">All projects</option>'+xe.map(t=>`<option value="${m(t.id)}" data-hint="${m(t.key||"")}">${u(t.name)}</option>`).join(""),ro())}function bf(){const e=Cm();return e===Rc?null:e}function Zn(){const e=document.getElementById("projects-list");if(xe.length===0){e.innerHTML=Y({icon:W.projects,heading:"No projects yet",description:"Create your first project to get started",cta:{label:"Create project",action:"showCreateProjectModal"}});return}e.innerHTML=xe.map(t=>`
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
    `).join("")}function kk(e){Tt(e),O("issues")}function yf(){document.getElementById("modal-title").textContent="Create Project",document.getElementById("modal-content").innerHTML=`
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
    `,z()}async function _k(e){e.preventDefault();const t=A();if(!t){_("Create a team first before creating a project.","error");return}const n={name:document.getElementById("project-name").value,key:document.getElementById("project-key").value.toUpperCase(),description:document.getElementById("project-description").value,color:document.getElementById("project-color").value,estimate_scale:document.getElementById("project-estimate-scale").value,human_rituals_required:document.getElementById("project-human-rituals-required").checked};try{await g.createProject(t.id,n),await wt(),Zn(),F(),_("Project created!","success")}catch(i){I("create project",i)}return!1}async function Ek(e,t){e.preventDefault();const n={name:document.getElementById("project-name").value,description:document.getElementById("project-description").value,color:document.getElementById("project-color").value,estimate_scale:document.getElementById("project-estimate-scale").value,human_rituals_required:document.getElementById("project-human-rituals-required").checked};try{await g.updateProject(t,n),await wt(),Zn(),F(),_("Project updated!","success")}catch(i){I("update project",i)}return!1}async function xk(e){const t=xe.find(n=>n.id===e);if(t&&confirm(`Are you sure you want to delete "${t.name}"? This will delete all issues in this project.`))try{await g.deleteProject(e),await wt(),Zn(),F(),_("Project deleted","success")}catch(n){I("delete project",n)}}let je=null;function wf(e,t){const n=document.getElementById(e);n&&(n.checked=t)}async function Ik(e){const t=document.getElementById("ps-default-epic");if(!t)return;t.disabled=!0,t.innerHTML='<option value="">None</option>';let n;try{n=await g.getIssues({project_id:e.id,issue_type:"epic",limit:500})||[]}catch{return}if(je!==e.id)return;const i=n.filter(o=>o.id===e.default_epic_id||o.status!=="done"&&o.status!=="canceled"),s=e.default_epic_id&&!i.some(o=>o.id===e.default_epic_id)?`<option value="${m(e.default_epic_id)}">Current default (not an open epic)</option>`:"";t.innerHTML='<option value="">None</option>'+s+i.map(o=>`<option value="${m(o.id)}">${u(o.identifier)} ${u(o.title)}</option>`).join(""),t.value=e.default_epic_id||"",t.disabled=!1}async function tr(e,{tab:t="general",replace:n=!1,onlyIfView:i}={}){if(n||ut(),xe.length===0&&(await wt(),i&&C()!==i))return;e!==je&&(Ht=[]),je=e,Wn("projects");const s=xe.find(r=>r.id===e);if(!s){_("Project not found","error"),O("projects");return}document.getElementById("project-settings-title").textContent=`${s.name} Settings`,document.getElementById("ps-name").value=s.name||"",document.getElementById("ps-key").value=s.key||"",document.getElementById("ps-description").value=s.description||"",document.getElementById("ps-color").value=s.color||"#6366f1",document.getElementById("ps-estimate-scale").value=s.estimate_scale||"fibonacci",document.getElementById("ps-default-sprint-budget").value=s.default_sprint_budget||"",document.getElementById("ps-unestimated-handling").value=s.unestimated_handling||"default_one_point",document.getElementById("ps-human-rituals-required").checked=s.human_rituals_required===!0,document.getElementById("ps-require-estimate-on-claim").checked=s.require_estimate_on_claim===!0,wf("ps-require-assignee-on-claim",s.require_assignee_on_claim===!0),wf("ps-require-epic-on-close",s.require_epic_on_close===!0),Ik(s),document.querySelectorAll(".view").forEach(r=>r.classList.add("hidden")),document.getElementById("project-settings-view").classList.remove("hidden");const o=kf(e,t),a=_f(e,o.tab);n?window.history.replaceState(o,"",a):window.history.pushState(o,"",a),Ef(t)}const $f=["general","rules","sprint-rituals","close-rituals","claim-rituals"];function kf(e,t){return{view:"project-settings",settingsProjectId:e,tab:$f.includes(t)?t:"general"}}function _f(e,t){const n=`/projects/${encodeURIComponent(e)}/settings`;return t==="general"?n:`${n}?tab=${t}`}function Ef(e){$f.includes(e)||(e="general");const t=je;t&&window.location.pathname===`/projects/${encodeURIComponent(t)}/settings`&&window.history.replaceState(kf(t,e),"",_f(t,e)),document.querySelectorAll(".settings-tab").forEach(i=>{i.classList.toggle("active",i.dataset.tab===e)}),document.querySelectorAll(".settings-tab-content").forEach(i=>{i.classList.add("hidden")});const n=document.getElementById(`project-settings-tab-${e}`);n&&n.classList.remove("hidden"),e.endsWith("-rituals")&&(!Ht||Ht.length===0)&&nr()}function Sk(){je=null,Ht=[]}async function Tk(){if(!je)return;const e=document.getElementById("ps-name").value.trim();if(!e){_("Project name is required","error");return}const t={name:e,description:document.getElementById("ps-description").value,color:document.getElementById("ps-color").value};try{await g.updateProject(je,t),await wt(),_("Settings saved","success");const n=xe.find(i=>i.id===je);n&&(document.getElementById("project-settings-title").textContent=`${n.name} Settings`)}catch(n){I("save project settings",n)}}async function Lk(){if(!je)return;const e=document.getElementById("ps-default-sprint-budget").value,t=e?parseInt(e):null,n={estimate_scale:document.getElementById("ps-estimate-scale").value,default_sprint_budget:t,unestimated_handling:document.getElementById("ps-unestimated-handling").value,human_rituals_required:document.getElementById("ps-human-rituals-required").checked,require_estimate_on_claim:document.getElementById("ps-require-estimate-on-claim").checked},i=document.getElementById("ps-require-assignee-on-claim");i&&(n.require_assignee_on_claim=i.checked);const s=document.getElementById("ps-require-epic-on-close");s&&(n.require_epic_on_close=s.checked);const o=document.getElementById("ps-default-epic");o&&!o.disabled&&(n.default_epic_id=o.value||null);try{await g.updateProject(je,n),await wt(),_("Settings saved","success")}catch(a){I("save settings",a)}}let Ht=[];async function nr(){const e=je;if(!e)return!1;try{const t=await g.getRituals(e);return e!==je?!1:(Ht=t,Ak(),!0)}catch(t){return I("load rituals",t),!1}}function Ak(){if(!document.getElementById("ps-sprint-rituals-list"))return;const e=Ht.filter(i=>!i.trigger||i.trigger==="every_sprint"),t=Ht.filter(i=>i.trigger==="ticket_close"),n=Ht.filter(i=>i.trigger==="ticket_claim");Pc("ps-sprint-rituals-list",e,"sprint"),Pc("ps-close-rituals-list",t,"close"),Pc("ps-claim-rituals-list",n,"claim")}function Pc(e,t,n){const i=document.getElementById(e);if(!i)return;if(t.length===0){const o={sprint:"sprint close",close:"ticket close",claim:"ticket claim"};i.innerHTML=`<p class="empty-state">No ${o[n]} rituals configured.</p>`;return}const s=o=>m(o||"auto");i.innerHTML=t.map(o=>{let a="";if(o.group_name){const r=o.weight!=null&&o.weight!==1?` w:${o.weight}`:o.percentage!=null?` ${o.percentage}%`:"";a=`<span class="badge badge-ritual-group">${u(o.group_name)}${r}</span>`}return`
    <div class="ritual-item mode-${s(o.approval_mode)}">
      <div class="ritual-item-info">
        <div class="ritual-item-name">${u(o.name)}</div>
        <div class="ritual-item-prompt-fade">
          <div class="ritual-item-prompt markdown-body">${yt(o.prompt)}</div>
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
  `}).join("")}async function Ck(e){if(!je)return;let t=[];try{t=await g.getRitualGroups(je)}catch{}document.getElementById("modal-title").textContent="Create Ritual",document.getElementById("modal-content").innerHTML=`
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
        ${uf(null)}
      </div>
      <button type="submit" class="btn btn-primary">Create Ritual</button>
    </form>
  `,z()}function Bk(){var n;const e=(n=document.getElementById("ritual-trigger"))==null?void 0:n.value,t=document.getElementById("ritual-conditions-section");t&&(t.style.display=e==="every_sprint"?"none":"")}function Dk(){const e=document.getElementById("ritual-group"),t=document.getElementById("ritual-group-create-inline"),n=document.getElementById("ritual-weight-group"),i=document.getElementById("ritual-percentage-group");if(e.value==="__create__")t.classList.remove("hidden"),n.classList.add("hidden"),i.classList.add("hidden");else if(t.classList.add("hidden"),e.value){const o=e.options[e.selectedIndex].dataset.mode;n.classList.toggle("hidden",o!=="random_one"),i.classList.toggle("hidden",o!=="percentage")}else n.classList.add("hidden"),i.classList.add("hidden")}async function xf(){const e=document.getElementById("ritual-group");if(e.value==="__create__"){const t=document.getElementById("ritual-new-group-name").value.trim();if(!t)throw _("Group name is required","error"),new Error("Group name required");const n=document.getElementById("ritual-new-group-mode").value;return(await g.createRitualGroup(je,{name:t,selection_mode:n})).id}return e.value||null}async function Mk(e){var s;e.preventDefault();let t;try{t=ff()}catch{return!1}let n;try{n=await xf()}catch{return!1}const i={name:document.getElementById("ritual-name").value,prompt:document.getElementById("ritual-prompt").value,trigger:document.getElementById("ritual-trigger").value,approval_mode:document.getElementById("ritual-mode").value,note_required:document.getElementById("ritual-note-required").checked,artifact:((s=document.getElementById("ritual-artifact"))==null?void 0:s.value)||null,conditions:t};if(n){i.group_id=n;const o=document.getElementById("ritual-weight"),a=document.getElementById("ritual-percentage");!document.getElementById("ritual-weight-group").classList.contains("hidden")&&o.value&&(i.weight=parseFloat(o.value)),!document.getElementById("ritual-percentage-group").classList.contains("hidden")&&a.value&&(i.percentage=parseFloat(a.value))}try{await g.createRitual(je,i),await nr(),F(),_("Ritual created!","success")}catch(o){I("create ritual",o)}return!1}async function Rk(e){const t=Ht.find(a=>a.id===e);if(!t)return;let n=[];try{n=await g.getRitualGroups(je)}catch{}const i=n.find(a=>a.id===t.group_id),s=i&&i.selection_mode==="random_one",o=i&&i.selection_mode==="percentage";document.getElementById("modal-title").textContent="Edit Ritual",document.getElementById("modal-content").innerHTML=`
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
        ${uf(t.conditions)}
      </div>
      <button type="submit" class="btn btn-primary">Save Changes</button>
    </form>
  `,z()}function jk(e,t){const n=i=>i&&Object.keys(i).length?JSON.stringify(Object.keys(i).sort().map(s=>[s,i[s]])):"";return n(e)===n(t)}async function Pk(e,t){var a,r;e.preventDefault();let n;try{n=ff()}catch{return!1}let i;try{i=await xf()}catch{return!1}const s={name:document.getElementById("ritual-name").value,prompt:document.getElementById("ritual-prompt").value,trigger:document.getElementById("ritual-trigger").value,approval_mode:document.getElementById("ritual-mode").value,note_required:document.getElementById("ritual-note-required").checked,artifact:((a=document.getElementById("ritual-artifact"))==null?void 0:a.value)||null,conditions:n,group_id:i||""},o=((r=Ht.find(l=>l.id===t))==null?void 0:r.conditions)??null;if(jk(o,n)&&delete s.conditions,i){const l=document.getElementById("ritual-weight"),c=document.getElementById("ritual-percentage");!document.getElementById("ritual-weight-group").classList.contains("hidden")&&l.value&&(s.weight=parseFloat(l.value)),!document.getElementById("ritual-percentage-group").classList.contains("hidden")&&c.value&&(s.percentage=parseFloat(c.value))}try{await g.updateRitual(t,s),await nr(),F(),_("Ritual updated!","success")}catch(l){I("update ritual",l)}return!1}async function qk(e,t){if(confirm(`Delete ritual "${t}"? This cannot be undone.`))try{await g.deleteRitual(e),await nr(),_("Ritual deleted","success")}catch(n){I("delete ritual",n)}}ne({"view-project":(e,t)=>{kk(t.projectId)},"view-project-settings":(e,t)=>{tr(t.projectId)},"create-project":e=>{_k(e)},"update-project":(e,t)=>{Ek(e,t.projectId)},"confirm-delete-project":(e,t)=>{xk(t.projectId)},"edit-project-ritual":(e,t)=>{Rk(t.ritualId)},"delete-project-ritual":(e,t)=>{qk(t.ritualId,t.ritualName)},"create-project-ritual":e=>{Mk(e)},"update-project-ritual":(e,t)=>{Pk(e,t.ritualId)},"toggle-ritual-conditions":()=>{Bk()},"ritual-group-change":()=>{Dk()}});function If(){const t=new URLSearchParams(window.location.search).get("project");return t?ao(t):bf()}function Nk(){const e=new URLSearchParams(window.location.search),t=e.get("project");if(!t)return;const n=Mi(ao(t));!n||n===t||(e.set("project",n),history.replaceState(history.state,"",`${window.location.pathname}?${e.toString()}${window.location.hash}`))}function Ok(e){const t=new URLSearchParams(window.location.search);e?t.set("project",Mi(e)):t.delete("project");const n=t.toString(),i=n?`${window.location.pathname}?${n}`:window.location.pathname;history.replaceState(history.state,"",i)}const qc={},ji=new Map;let Nc=null,Oc=null,Hc=null,lo=null,Fc=null,Uc=null,Gc=null,Sf=!1,Xn=!1,rn=0;const Hk=200;function Fk(e){Object.assign(qc,e)}function Uk({beforeNavigate:e,detailRoute:t,detailPopstate:n,restoreProject:i,issueNavigate:s,epicNavigate:o,beforeScrollRestore:a}={}){e&&(Nc=e),t&&(Oc=t),n&&(Hc=n),i&&(lo=i),s&&(Fc=s),o&&(Uc=o),a&&(Gc=a)}function Tf(){return Object.keys(qc)}const Lf=["issues","query","board","sprints","epics","documents","rituals","my-issues"],Af={issue:"issues",issues:"issues",epic:"epics",sprint:"sprints",document:"documents",projects:"projects",people:"people"},Gk={board:"issues",rituals:"projects"};function zk(e){const t=e==="my-issues"?"/":`/${e}`,n=Lf.includes(e)?Q():null;return n?`${t}?project=${encodeURIComponent(Mi(n))}`:t}function Vk(){document.querySelectorAll(".sidebar-nav .nav-item[data-view], .issues-layout-toggle a[data-view]").forEach(zc)}function zc(e){var i;const t=(i=e==null?void 0:e.dataset)==null?void 0:i.view;if(!t)return;const n=zk(t);e.getAttribute("href")!==n&&e.setAttribute("href",n)}function co(e){const t=Gk[e]||e;document.querySelectorAll(".nav-item").forEach(n=>{n.classList.toggle("active",n.dataset.view===t)})}function ir(){Nc&&Nc()}function O(e,t=!0,{transition:n=!1}={}){if(t&&ut(),Wn(e),t){let o;const a=If(),r=a?encodeURIComponent(Mi(a)):null;e==="my-issues"?o=a?`/?project=${r}`:"/":e==="issues"&&window.location.search?o=`/issues${window.location.search}`:Lf.includes(e)&&a?o=`/${e}?project=${r}`:o=`/${e}`,history.pushState({view:e},"",o)}co(e),ir();const i=()=>{document.querySelectorAll(".view").forEach(a=>a.classList.add("hidden"));const o=document.getElementById(`${e}-view`);o&&o.classList.remove("hidden")};n&&document.startViewTransition?document.startViewTransition(i):i();const s=qc[e];s&&s(),t&&window.scrollTo(0,0)}const uo={"gate-approvals":"inbox",approvals:"inbox",team:"people"},Kk=new Set(["team","approvals","gate-approvals"]),Wk={approvals:"kind=approvals","gate-approvals":"kind=approvals"};function Cf(){var i;Wn(null);const e=window.location.pathname.split("/").filter(Boolean),t=e.length===0?"my-issues":uo[e[0]]||e[0],n=e.length<=1&&Tf().includes(t);document.querySelectorAll(".view").forEach(s=>s.classList.add("hidden")),n?((i=document.getElementById(`${t}-view`))==null||i.classList.remove("hidden"),co(t)):co(Af[e[0]]||null)}function Vc(){var s;const t=window.location.pathname.split("/").filter(Boolean);lo&&lo(),C()||Wn("my-issues");let n="my-issues",i;if(t.length===0||t[0]==="")O("my-issues",!1);else if(Oc&&(i=Oc(t))){const o=Af[t[0]];return o&&co(o),i}else{if(n=t[0],uo[n]){if(t.length===1&&Kk.has(n)){const a=Wk[n]||window.location.search.slice(1);history.replaceState({view:uo[n]},"",`/${uo[n]}${a?`?${a}`:""}`)}n=uo[n]}Tf().includes(n)?O(n,!1):(n="my-issues",O("my-issues",!1))}(s=history.state)!=null&&s.view||history.replaceState({...history.state||{},view:n},"",window.location.href)}function ut(){Xn=!1,rn++,Df(window.scrollY)}function sr(e){ut(),history.pushState({view:"issue",identifier:e},"",`/issue/${e}`),Fc&&Fc(e)}function Bf(e){ut(),history.pushState({view:"epic",identifier:e},"",`/epic/${e}`),Uc&&Uc(e)}function Kc(e=Wc(),t=rn){const n=e.map(i=>ji.get(i)).find(i=>i!==void 0);n!==void 0?requestAnimationFrame(()=>{t===rn&&(Gc&&Gc(),window.scrollTo(0,n),Xn=!1)}):t===rn&&(Xn=!1)}let Yk=0;function Wc(e=!1){var i;const t=window.location.href;let n=(i=history.state)==null?void 0:i.scrollKey;if(!n&&e){n=`s${Date.now().toString(36)}${++Yk}`;try{history.replaceState({...history.state||{},scrollKey:n},"",t)}catch{n=null}}return n?[`entry:${n}`,t]:[t]}function Df(e){for(const t of Wc(!0))ji.delete(t),ji.set(t,e);for(;ji.size>Hk;)ji.delete(ji.keys().next().value)}function Mf(e){const t=rn,n=Wc();if(e&&typeof e.then=="function"){const i=()=>{t===rn&&Kc(n,t)};e.then(i,()=>{t===rn&&(Xn=!1)}),setTimeout(()=>{t===rn&&(Xn=!1)},Qk)}else Kc(n,t)}const Qk=1e4;function Rf(){Sf||(Sf=!0,window.addEventListener("scroll",()=>{Xn||Df(window.scrollY)},{passive:!0}),window.addEventListener("popstate",e=>{var n;Xn=!0,rn++,lo&&lo({fromHistory:!0});const t=e.state&&Hc?Hc(e.state):!1;if(t){Mf(t);return}(n=e.state)!=null&&n.view?(O(e.state.view,!1),Kc()):Mf(Vc())}))}let Yc=[];function Zk(e){const t=e.user_name||e.name||e.user_email||e.email||"Unknown";return{id:e.user_id||e.id,name:t,email:e.user_email||e.email||null,is_agent:!1,parent_user_id:null,parent_user_name:null}}function Xk(e){return{id:e.id,name:e.name,email:null,is_agent:!0,parent_user_id:e.parent_user_id||null,parent_user_name:e.parent_user_name||null,avatar_url:e.avatar_url||null,kind:e.kind||null,registered_by_id:e.registered_by_id||null,idle:e.idle===!0}}function po(e,t){const n=e().map(Zk),i=t().map(Xk);Yc=[...n,...i]}function Ft(e){return e&&Yc.find(t=>t.id===e)||null}function Lt(e){return e?e.is_agent?e.name||"Agent":e.name||e.email||"User":null}function or(e,t=!1){const n=u(e.name||e.email||"Unknown");if(!e.is_agent)return n;const i=e.parent_user_name?` (${u(e.parent_user_name)})`:" (agent)",s=t===!0?1:Number(t)||0;return`${s?`${"&nbsp;&nbsp;".repeat(s)}- `:""}${n}${i}`}function mo({includeIdle:e=!1,keepId:t=null}={}){const n=Yc.filter(v=>e||!v.idle||v.id===t),i=n.filter(v=>!v.is_agent),s=new Set(i.map(v=>v.id)),o=n.filter(v=>v.is_agent),a=new Set(o.map(v=>v.id)),r=(v,w)=>v.name.localeCompare(w.name),l=v=>v.registered_by_id&&a.has(v.registered_by_id),c=new Map,d=new Map;o.forEach(v=>{const[w,y]=l(v)?[c,v.registered_by_id]:[d,v.parent_user_id];w.has(y)||w.set(y,[]),w.get(y).push(v)});const p=[],f=(v,w)=>{p.push({assignee:v,indent:w}),(c.get(v.id)||[]).sort(r).forEach(k=>p.push({assignee:k,indent:2}))};return i.forEach(v=>{p.push({assignee:v,indent:!1}),(d.get(v.id)||[]).sort(r).forEach(w=>f(w,!0))}),o.filter(v=>!l(v)&&!s.has(v.parent_user_id)).sort(r).forEach(v=>f(v,!1)),p}function Pi({keepId:e=null}={}){const t=document.getElementById("assignee-filter");if(!t)return;const n=e||t.value;let i=`
        <option value="">All Assignees</option>
        <option value="me">Assigned to me</option>
        <option value="unassigned">Unassigned</option>
    `;mo({keepId:n}).forEach(({assignee:s,indent:o})=>{i+=`<option value="${m(s.id)}">${or(s,o)}</option>`}),t.innerHTML=i,n&&(t.value=n)}function Jk(e){const t=document.getElementById("assignee-filter");if(!t||!e)return;!Array.from(t.options).some(i=>i.value===e)&&Ft(e)&&Pi({keepId:e}),t.value=e}let qi=[];function pt(){return qi}function e_(e){qi=Array.isArray(e)?e:[]}function t_(e){const t=Gm(e==null?void 0:e.avatar_url),n=m((e==null?void 0:e.name)||"Agent");return t?_c(t)?`
        <div class="agent-avatar agent-avatar-purple">
          <img class="avatar-img" src="${m(t)}" alt="${n}">
        </div>
      `:`<div class="agent-avatar agent-avatar-purple avatar-emoji">${u(t)}</div>`:`
    <div class="agent-avatar agent-avatar-purple">
      <span class="agent-emoji">🤖</span>
      <span class="agent-initial">${n.charAt(0).toUpperCase()}</span>
    </div>
  `}async function n_(e){var t,n;if(e||(e=(t=A())==null?void 0:t.id),!!e)try{const i=await g.getTeamAgents(e);if(((n=A())==null?void 0:n.id)!==e)return;qi=i,po(Et,pt),Pi()}catch(i){console.error("Failed to load team agents:",i),I("load team agents",i)}}async function fo(e){var t;if(e||(e=(t=A())==null?void 0:t.id),!!e)try{qi=await g.getTeamAgents(e),po(Et,pt),Pi(),i_()}catch(n){I("load agents",n)}}function i_(){var o;const e=document.getElementById("agents-list");if(!e)return;const t=(o=J())==null?void 0:o.id,n=qi.filter(a=>a.parent_user_id===t&&a.kind!=="session");if(n.length===0){e.innerHTML=Y({icon:W.dashboard,heading:"No agents yet",description:"Create an agent to give CLI automation its own identity"});return}const i=le(),s=a=>{if(!a)return"Team-wide";const r=i.find(l=>l.id===a);return r?`Project ${r.key}`:"One project"};e.innerHTML=n.map(a=>{const r=m(a.id),l=qi.filter(d=>d.registered_by_id===a.id).length,c=[s(a.agent_project_id),a.can_register?`Registrar · ${l} session${l===1?"":"s"}`:null,`Created ${Be(a.created_at)}`].filter(Boolean).join(" · ");return`
      <a class="list-row-2line agent-link-row" href="/people/${r}" data-action="view-person" data-user-id="${r}">
        <div class="agent-link-avatar" aria-hidden="true">${t_(a)}</div>
        <div class="list-row-main">
          <div class="list-row-title">${u(a.name)}${a.is_active===!1?' <span class="badge badge-neutral">Deactivated</span>':""}</div>
          <div class="list-row-sub">${u(c)}</div>
        </div>
        <span class="list-row-right list-row-sub">Open profile</span>
      </a>`}).join("")}function s_(){const e=le();document.getElementById("modal-title").textContent="Create Agent",document.getElementById("modal-content").innerHTML=`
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
  `;const t=document.getElementById("agent-project-scoped");t&&t.addEventListener("change",function(){document.getElementById("agent-project-select").style.display=this.checked?"block":"none"}),z()}function jf(e,t,n=!1){const i=u(t),s=n?`<p>Then give each Claude Code session its own identity:</p>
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
  `,z()}async function o_(e){var r,l,c,d;e.preventDefault();const t=(r=A())==null?void 0:r.id;if(!t)return _("No team selected","error"),!1;const n=document.getElementById("agent-name").value.trim(),i=((l=document.getElementById("agent-avatar"))==null?void 0:l.value.trim())||null,s=document.getElementById("agent-project-scoped").checked,o=(c=document.getElementById("agent-project"))==null?void 0:c.value,a=!!((d=document.getElementById("agent-registrar"))!=null&&d.checked);try{let p;s&&o?p=await g.createProjectAgent(o,n,i,a):p=await g.createTeamAgent(t,n,i,a),F(),jf("Agent Created",p.api_key,!!p.can_register),await fo(),ar(p.id,{created:!0})}catch(p){I("create agent",p)}return!1}async function a_(e,t){if(confirm(`Generate a new API key for "${t}"? Existing keys will keep working.`))try{const n=await g.createAgentKey(e);jf("New Agent Key",n.key),ar(e,{credentials:!0})}catch(n){I("generate agent key",n)}}async function r_(e,t,n){const i=n?`Make "${t}" a registrar? Its keys will only be able to register session identities and read; it will no longer be able to write as itself.`:`Stop "${t}" being a registrar? It will write as itself again; the session identities it registered keep working until their keys expire, and cannot be renewed.`;if(confirm(i))try{await g.updateAgent(e,{can_register:n}),_(n?"Agent is now a registrar":"Agent is no longer a registrar","success"),await fo(),ar(e)}catch(s){I("change registrar",s)}}function ar(e,{deleted:t=!1,created:n=!1,credentials:i=!1}={}){window.dispatchEvent(new CustomEvent("chaotic:agent-changed",{detail:{agentId:e,deleted:t,created:n,credentials:i}}))}function l_(){const e=document.getElementById("new-agent-key").textContent;navigator.clipboard.writeText(e).then(()=>{_("Agent API key copied to clipboard","success")}).catch(()=>{_("Failed to copy","error")})}async function c_(e,t){if(confirm(`Delete agent "${t}"? This will revoke all its API keys and cannot be undone.`))try{await g.deleteAgent(e),_("Agent deleted","success"),await fo(),ar(e,{deleted:!0})}catch(n){I("delete agent",n)}}ne({"create-agent":e=>{o_(e)},"copy-agent-key":()=>{l_()},"dismiss-agent-modal":()=>{F(),fo()},"delete-agent":(e,t)=>{e!=null&&e.type&&e.type!=="click"||c_(t.agentId,t.agentName)},"generate-agent-key":(e,t)=>{e!=null&&e.type&&e.type!=="click"||a_(t.agentId,t.agentName)},"toggle-agent-registrar":(e,t)=>{e!=null&&e.type&&e.type!=="click"||r_(t.agentId,t.agentName,t.canRegister!=="true")}});const Pf=24,at=new Map,Ie=new Map,At=new Map;let ln=null;function d_(e){return Array.isArray(e)?[...e].map(String).sort():e}function qf(e){const t=Object.entries(e||{}).filter(([,n])=>n!=null&&n!==""&&!(Array.isArray(n)&&n.length===0)).map(([n,i])=>[n,d_(i)]).sort(([n],[i])=>n<i?-1:n>i?1:0);return JSON.stringify(t)}function rr(e,t){for(Ie.delete(e),Ie.set(e,t);Ie.size>Pf;){const n=Ie.keys().next().value;Ie.delete(n)}Nf()}function Nf(){if(at.size===0)return;const e=new Set;Ie.forEach(t=>t.ids.forEach(n=>e.add(n))),at.forEach((t,n)=>{e.has(n)||at.delete(n)})}function u_(e){return(e||[]).filter(t=>t&&t.id&&!t._isOptimistic)}function Of(e){const t=Ie.get(e);return t?(rr(e,t),t.ids.map(n=>at.get(n)).filter(Boolean)):null}function ho(e){return at.get(e)}function p_(e){var t;return((t=Ie.get(e))==null?void 0:t.meta)||{}}function Hf(e,t){if(!e||!t)return!1;const n=Date.parse(e),i=Date.parse(t);return Number.isNaN(n)||Number.isNaN(i)?e>t:n>i}function Qc(e){const t=at.get(e.id);if(!Hf(t==null?void 0:t.updated_at,e.updated_at)){if(e.description==null&&(t==null?void 0:t.description)!=null&&t.updated_at===e.updated_at){at.set(e.id,{...e,description:t.description});return}at.set(e.id,e)}}const Zc=new Set;function m_(e){return Zc.add(e),()=>Zc.delete(e)}function Ff(e,t,n){if(!Array.isArray(t))return;const i=u_(t);i.forEach(Qc);const s=Ie.get(e);rr(e,{ids:i.map(o=>o.id),meta:n??(s==null?void 0:s.meta)??{}}),Zc.forEach(o=>{try{o(e)}catch(a){console.error(a)}})}function f_(e,t){const n=Ie.get(e);n&&(n.meta=t)}function lr(e){e!=null&&e.id&&at.has(e.id)&&Qc(e)}function h_(e){Ie.delete(e),At.forEach((t,n)=>{t===e&&At.delete(n)}),ln===e&&(ln=null),Nf()}function g_(e){at.delete(e),Ie.forEach(t=>{t.ids.includes(e)&&(t.ids=t.ids.filter(n=>n!==e))})}function cr(e){ln=e}function v_(){return ln}function Uf(e,t){for(At.delete(e),At.set(e,t);At.size>Pf;)At.delete(At.keys().next().value)}function b_(e){const t=At.get(e);return t&&Ie.has(t)?t:null}function y_({maxQueries:e=3}={}){const t=[...Ie.entries()].slice(-e),n=new Set(t.map(([s])=>s)),i=new Set;return t.forEach(([,s])=>s.ids.forEach(o=>i.add(o))),{queries:t.map(([s,o])=>[s,{ids:[...o.ids],meta:o.meta||{}}]),entities:[...i].map(s=>at.get(s)).filter(Boolean),views:[...At.entries()].filter(([,s])=>n.has(s))}}function w_(e){if(!e||!Array.isArray(e.queries))return;const t=new Map((e.entities||[]).filter(n=>n==null?void 0:n.id).map(n=>[n.id,n]));e.queries.forEach(([n,i])=>{Ie.has(n)||!Array.isArray(i==null?void 0:i.ids)||(i.ids.forEach(s=>{t.has(s)&&Qc(t.get(s))}),rr(n,{ids:i.ids.filter(s=>at.has(s)),meta:i.meta||{}}))}),(e.views||[]).forEach(([n,i])=>{!At.has(n)&&Ie.has(i)&&Uf(n,i)})}function Gf(e){const t=(e.labels||[]).map(i=>`${i.id}:${i.name}:${i.color}`).join(","),n=[e.status,e.priority,e.estimate,e.assignee_id,e.issue_type,e.title].map(i=>i??"").join("|");return`${e.id}|${e.updated_at}|${e.sprint_id??""}|${t}|${e.description==null?0:1}|${n}`}function zf(e,t){if(!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length)return!1;for(let n=0;n<e.length;n++)if(Gf(e[n])!==Gf(t[n]))return!1;return!0}const Vf=["status","priority"],Kf=["assignee_id","sprint_id","issue_type"],$_={assignee_id:"unassigned",sprint_id:"no_sprint"},k_=["scope","project_id","sort_by","order","limit"],Jn=e=>(e||[]).map(t=>String(t).toLowerCase());function __(e,t){if(e.search||t.search||t.sort_by==="random"||k_.some(n=>(e[n]??null)!==(t[n]??null))||t.label!==void 0&&t.label_match!=="any")return!1;for(const n of Vf)if(e[n]!==void 0&&(t[n]===void 0||!t[n].every(i=>e[n].includes(i))))return!1;for(const n of Kf)if(e[n]!==void 0&&e[n]!==t[n])return!1;if(e.label!==void 0){if(t.label===void 0||e.label_match!==t.label_match)return!1;const n=Jn(e.label);if(!Jn(t.label).every(i=>n.includes(i)))return!1}if(e.exclude_label!==void 0){const n=Jn(t.exclude_label);if(!Jn(e.exclude_label).every(i=>n.includes(i)))return!1}return!0}function Wf(e){const t=e.label===void 0?null:Jn(e.label),n=e.exclude_label===void 0?null:Jn(e.exclude_label);return i=>{for(const s of Vf)if(e[s]!==void 0&&!e[s].includes(i[s]))return!1;for(const s of Kf){if(e[s]===void 0)continue;const o=e[s]===$_[s]?null:e[s];if((i[s]??null)!==o)return!1}if(t||n){const s=Jn((i.labels||[]).map(o=>o.name));if(t&&!t.some(o=>s.includes(o))||n&&n.some(o=>s.includes(o)))return!1}return!0}}function E_(e){if(e!=null&&e.search)return null;const t=Object.fromEntries(JSON.parse(qf(e)));let n=null,i=null;if(Ie.forEach((r,l)=>{if(n&&r.ids.length>=n.ids.length)return;let c;try{c=Object.fromEntries(JSON.parse(l))}catch{return}__(c,t)&&(n=r,i=l)}),!n)return null;rr(i,n);const s=Wf(t),o=n.ids.map(r=>at.get(r)).filter(r=>r&&s(r)),a=t.limit;return{rows:o,complete:!(typeof a=="number"&&n.ids.length>=a)}}function x_(){at.clear(),Ie.clear(),At.clear(),ln=null}bt((e,t,n)=>{if(e==="currentTeam"){((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&x_();return}if(e!=="issues"||ln===null||!Ie.has(ln)||C()!=="issues")return;const i=Ie.get(ln);Ff(ln,te(),i.meta)});let cn=0,Ni=!1,go=null,dr=null,vo=0;const ei=new Map;function ur(){const e=document.getElementById("ws-status-badge");e&&(e.classList.toggle("hidden",cn===0&&!Ni),e.textContent=Ni?"Stopped":"Offline",e.title=Ni?"Live updates stopped — reload to try again":"Live updates disconnected — reconnecting")}function we(e,t){return ei.has(e)||ei.set(e,new Set),ei.get(e).add(t),()=>{var n;return(n=ei.get(e))==null?void 0:n.delete(t)}}function I_(e){const t=Math.min(1e3*Math.pow(2,e),3e4),n=t*.25*(Math.random()*2-1);return Math.max(500,Math.round(t+n))}const S_=1e3;function pr(){dr&&(clearTimeout(dr),dr=null)}const T_="chaotic",Xc=4001,L_=4003,A_="chaotic.bearer.";function C_(e){return[T_,A_+e]}function Yf(e,{isReconnect:t=!1}={}){go&&(clearTimeout(go),go=null),pr();const n=ok();n&&(n.onopen=null,n.onmessage=null,n.onclose=null,n.onerror=null,n.close(),Cc(null)),!t&&(cn>0||Ni)&&(cn=0,Ni=!1,ur());const i=g.getToken();if(!i)return;const s=++vo,a=`${window.location.protocol==="https:"?"wss:":"ws:"}//${window.location.host}/ws?team_id=${encodeURIComponent(e)}`;try{const r=new WebSocket(a,C_(i));Cc(r);let l=!1;const c=()=>{if(l||s!==vo)return;l=!0,pr();const d=cn>0;d&&_("Live updates reconnected","success"),cn=0,ur(),d&&Jc({type:"reconnected",entity:"connection",data:{}})};r.onopen=()=>{s===vo&&(console.log("WebSocket connected"),pr(),dr=setTimeout(c,S_))},r.onmessage=d=>{if(s!==vo)return;c();let p;try{p=JSON.parse(d.data)}catch(f){console.error("WebSocket: malformed message",f);return}Jc(p)},r.onclose=d=>{if(s!==vo)return;console.log("WebSocket disconnected"),pr();const p=d==null?void 0:d.code;if(p===Xc||p===L_){Cc(null),cn=0;const h=p===Xc&&gc()===i;Ni=!h,ur();let v="forbidden";p===Xc&&(v=h?"unauthorized":"superseded"),Jc({type:v,entity:"connection",data:{code:p,teamId:e}});return}cn++,cn===1&&_("Live updates disconnected. Reconnecting...","warning"),ur();const f=I_(cn-1);go=setTimeout(()=>{go=null,A()&&A().id===e&&Yf(e,{isReconnect:!0})},f)},r.onerror=d=>{console.error("WebSocket error:",d)}}catch(r){console.error("Failed to connect WebSocket:",r)}}function Jc(e){const{type:t,entity:n,data:i}=e;if(!t||!n){console.warn("WebSocket: ignoring message with missing type/entity",e);return}const s={type:t,entity:n},o=ei.get(`${n}:${t}`);if(o)for(const l of o)try{l(i,s)}catch(c){console.error(`WebSocket handler error (${n}:${t}):`,c)}const a=ei.get(n);if(a)for(const l of a)try{l(i,s)}catch(c){console.error(`WebSocket handler error (${n}):`,c)}const r=ei.get("*");if(r)for(const l of r)try{l(i,s)}catch(c){console.error("WebSocket handler error (*):",c)}}bt(e=>{e==="currentProject"&&C()==="rituals"&&queueMicrotask(()=>Qf())});async function Qf(){const e=Q();if(e){Wn("projects"),await tr(e,{tab:"sprint-rituals",replace:!0,onlyIfView:"projects"});return}const t=document.getElementById("rituals-content");t&&(t.innerHTML=Y({icon:W.projects,heading:"Select a project",description:"Rituals live in each project's settings. Pick a project in the sidebar switcher, or press P."}))}async function B_(e,t){try{await g.approveAttestation(e,t),_("Ritual approved!","success"),await Eo(),Ed()}catch(n){I("approve ritual",n)}}function ed(e){return e==="document"?`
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
        `:""}function td(e){var t,n;if(e==="document"){const i=(((t=document.getElementById("ritual-artifact-document"))==null?void 0:t.value)||"").trim();if(!i){_("This ritual requires the document you wrote for it.","error");return}return{document_id:i}}if(e==="url"){const i=(((n=document.getElementById("ritual-artifact-url"))==null?void 0:n.value)||"").trim();if(!i){_("This ritual requires a link to the artifact.","error");return}return{url:i}}return null}async function Zf(e,t,n,i="",s=null,o=!1,a=null){document.getElementById("modal-title").textContent=`Sign off: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="complete-gate-ritual-form">
            <div class="form-group">
                <label for="gate-note">Note${o?" (required)":""}</label>
                <textarea id="gate-note" placeholder="Describe what was done..." ${o?"required":""}></textarea>
            </div>
            ${ed(i)}
            <button type="submit" class="btn btn-primary">Sign off</button>
        </form>
    `,document.getElementById("complete-gate-ritual-form").addEventListener("submit",r=>{D_(r,e,t,i,s,n,o,a)}),z()}async function D_(e,t,n,i="",s=null,o="",a=!1,r=null){var p,f;e.preventDefault();const l=document.getElementById("gate-note").value.trim();if(a&&!l)return _("This sign-off needs a note.","error"),document.getElementById("gate-note").focus(),!1;const c=td(i);if(c===void 0)return!1;const d=(f=(p=e.target)==null?void 0:p.querySelector)==null?void 0:f.call(p,'button[type="submit"]');if(d!=null&&d.disabled)return!1;d&&(d.disabled=!0);try{await g.completeGateRitual(t,n,l||null,c)}catch(h){return d&&(d.disabled=!1),I("complete gate ritual",h),r&&r(),!1}try{if(_(o?`Signed off on ${o}.`:"Signed off.","success"),await Eo(),s)return F(),await s(),!1;const h=ME();h&&!h.in_limbo?(F(),_("Limbo cleared! Next sprint is now active.","success")):Ed()}catch(h){console.error("Failed to refresh after a sign-off:",h)}return!1}function M_(e,t,n,i,s="",o=!0){document.getElementById("modal-title").textContent=`Attest: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="attest-ticket-ritual-form">
            ${i?`<p class="ritual-prompt-hint">${u(i)}</p>`:""}
            <div class="form-group">
                <label for="attest-ritual-note">Note (${o?"required":"optional"})</label>
                <textarea id="attest-ritual-note" placeholder="Describe what was done..." ${o?"required":""}></textarea>
            </div>
            ${ed(s)}
            <button type="submit" class="btn btn-primary">Attest</button>
        </form>
    `,document.getElementById("attest-ticket-ritual-form").addEventListener("submit",a=>{R_(a,e,t,s,o)}),z()}async function R_(e,t,n,i="",s=!0){e.preventDefault();const o=document.getElementById("attest-ritual-note").value.trim();if(s&&!o)return _("A note is required for this attestation.","error"),!1;const a=td(i);if(a===void 0)return!1;try{await g.attestTicketRitual(t,n,o||null,a),_("Ritual attested!","success"),F(),await Fo(n)}catch(r){I("attest ticket ritual",r)}return!1}async function j_(e,t){try{await g.attestTicketRitual(e,t),_("Ritual attested!","success"),await Fo(t)}catch(n){I("attest ticket ritual",n)}}async function P_(e,t){try{await g.approveTicketRitual(e,t),_("Ritual approved!","success"),await Fo(t)}catch(n){I("approve ticket ritual",n)}}function Xf(e,t,n,i=null){document.getElementById("modal-title").textContent=`Reject: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="reject-ticket-ritual-form">
            <p class="ritual-prompt-hint">The gate stays pending and the ticket does not move. The attester is told why and can try again.</p>
            <div class="form-group">
                <label for="reject-ritual-note">Reason (required)</label>
                <textarea id="reject-ritual-note" placeholder="What has to change before this can pass?" required></textarea>
            </div>
            <button type="submit" class="btn btn-danger">Reject</button>
        </form>
    `,document.getElementById("reject-ticket-ritual-form").addEventListener("submit",s=>{q_(s,e,t,n,i)}),z()}async function q_(e,t,n,i,s=null){e.preventDefault();const o=document.getElementById("reject-ritual-note").value.trim();if(!o)return _("A rejection needs a reason.","error"),!1;try{await g.rejectTicketRitual(t,n,o),_(`"${i}" rejected. The attester has been told why.`,"success"),F(),s&&await s()}catch(a){I("reject ritual",a)}return!1}function Jf(e,t,n,i="",s=null,o=!1,a=null){document.getElementById("modal-title").textContent=`Sign off: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="complete-ticket-ritual-form">
            <div class="form-group">
                <label for="ticket-ritual-note">Note${o?" (required)":""}</label>
                <textarea id="ticket-ritual-note" placeholder="Describe what was done..." ${o?"required":""}></textarea>
            </div>
            ${ed(i)}
            <button type="submit" class="btn btn-primary">Sign off</button>
        </form>
    `,document.getElementById("complete-ticket-ritual-form").addEventListener("submit",r=>{N_(r,e,t,i,s,o,a)}),z()}async function N_(e,t,n,i="",s=null,o=!1,a=null){var d,p;e.preventDefault();const r=document.getElementById("ticket-ritual-note").value.trim();if(o&&!r)return _("This sign-off needs a note.","error"),document.getElementById("ticket-ritual-note").focus(),!1;const l=td(i);if(l===void 0)return!1;const c=(p=(d=e.target)==null?void 0:d.querySelector)==null?void 0:p.call(d,'button[type="submit"]');if(c!=null&&c.disabled)return!1;c&&(c.disabled=!0);try{await g.completeTicketGateRitual(t,n,r||null,l)}catch(f){return c&&(c.disabled=!1),I("complete ticket ritual",f),a&&a(),!1}_("Signed off.","success"),F();try{s?await s():await Fo(n)}catch(f){console.error("Failed to refresh after a sign-off:",f)}return!1}ne({"approve-ticket-ritual":(e,t)=>{P_(t.ritualId,t.issueId)},"reject-ticket-ritual":(e,t)=>{Xf(t.ritualId,t.issueId,t.ritualName,()=>Fo(t.issueId))},"complete-ticket-ritual":(e,t)=>{Jf(t.ritualId,t.issueId,t.ritualName,t.ritualArtifact||"",null,t.ritualNoteRequired==="1")},"attest-ticket-ritual-modal":(e,t)=>{M_(t.ritualId,t.issueId,t.ritualName,t.ritualPrompt,t.ritualArtifact||"",t.ritualNoteRequired!=="")},"attest-ticket-ritual":(e,t)=>{j_(t.ritualId,t.issueId)}});const nd=/\[\[([^[\]\n]{0,80})$/;function O_(e){return String(e||"").replace(/\s+/g," ").trim().replace(/[\\[\]`*_~<>&!|]/g,"\\$&")}function eh(e){return`/document/${encodeURIComponent(e)}`}function H_(e){return`[${O_(e.title)||"Untitled"}](${eh(e.id)})`}function F_(e,t=(n=>(n=globalThis.location)==null?void 0:n.origin)()){if(!e||typeof e!="string")return null;let i;try{i=new URL(e,t||"http://localhost")}catch{return null}if(t&&i.origin!==t||!/^(\/|https?:\/\/)/i.test(e)||e.startsWith("//"))return null;const s=i.pathname.match(/^\/document\/([^/]+)\/?$/);if(!s)return null;let o;try{o=decodeURIComponent(s[1])}catch{return null}return U_.test(o)?o:null}const U_=/^[A-Za-z0-9_-]{1,64}$/;function G_(e){for(const t of e.querySelectorAll("a")){const n=F_(t.getAttribute("href"));if(!n){t.classList.remove("doc-link"),t.classList.length||t.removeAttribute("class");continue}t.classList.add("doc-link"),t.dataset.action="open-linked-document",t.dataset.documentId=n}}const th=6;async function nh(e){const t=A();if(!t)return[];const n=(e||"").trim();try{const i=await g.getDocuments(t.id,null,n||null,null,th);return(Array.isArray(i)?i:[]).slice(0,th).map(s=>({id:s.id,title:String(s.title||"").replace(/\s+/g," ").trim()||"Untitled",icon:s.icon||null}))}catch{return[]}}function ih(e){const t=yt(e),n=document.createElement("template");return n.innerHTML=t,V_(n.content,K_),G_(n.content),n.innerHTML}function z_(e){return`/issue/${encodeURIComponent(e)}`}function V_(e,t){const n=document.createTreeWalker(e,NodeFilter.SHOW_TEXT,{acceptNode:function(o){let a=o.parentElement;for(;a&&a!==e;){if(a.tagName==="CODE"||a.tagName==="PRE"||a.tagName==="A")return NodeFilter.FILTER_REJECT;a=a.parentElement}return NodeFilter.FILTER_ACCEPT}},!1),i=[];let s;for(;s=n.nextNode();)i.push(s);i.forEach(o=>{t(o)})}function K_(e){const t=e.textContent;if(!t)return;const n=/\b([A-Z]{2,10}-\d+)\b/g,i=/(^|\s)@([a-zA-Z0-9._-]+)/g,s=n.test(t),o=i.test(t);if(!s&&!o)return;const a=document.createDocumentFragment();let r=0,l=!1;const c=/\b([A-Z]{2,10}-\d+)\b|(^|\s)@([a-zA-Z0-9._-]+)/g;let d;for(;(d=c.exec(t))!==null;)if(l=!0,d.index>r&&a.appendChild(document.createTextNode(t.slice(r,d.index))),d[1]){const p=d[1],f=document.createElement("a");f.href=z_(p),f.className="issue-link",f.textContent=p,a.appendChild(f),r=d.index+d[0].length}else if(d[3]){d[2]&&a.appendChild(document.createTextNode(d[2]));const p=document.createElement("span");p.className="mention",p.textContent="@"+d[3],a.appendChild(p),r=d.index+d[0].length}l&&(r<t.length&&a.appendChild(document.createTextNode(t.slice(r))),e.parentNode.replaceChild(a,e))}function ti(e){return e?ih(e):""}function ni(e){return e?ih(e):""}const mr=new Map;function id(){var e;return`${((e=A())==null?void 0:e.id)??""}|${Q()??""}`}function Oi(e,t,n){mr.set(e,{key:t,value:n})}function fr(e,t){const n=mr.get(e);return n&&n.key===t?n.value:void 0}function bo(e,...t){for(const n of t)n!==e&&mr.delete(n)}function sd(){mr.clear()}function hr(e,t){if(e===t)return!0;try{return JSON.stringify(e)===JSON.stringify(t)}catch{return!1}}bt((e,t,n)=>{e==="currentTeam"&&((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&sd(),e==="currentUser"&&((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&sd()});function W_(e){if(e.mention_handle)return e.mention_handle;const t=e.user_name||e.name,n=e.user_email||e.email;return t?t.split(" ")[0].toLowerCase():n?n.split("@")[0].toLowerCase():"user"}function sh(e=[],t=[],{projectId:n}={}){const i=new Set,s=[];for(const o of e){const a=o.user_id||o.id;i.has(a)||(i.add(a),s.push({id:a,name:o.user_name||o.name||o.user_email||o.email||"User",email:o.user_email||o.email||"",handle:W_(o),isAgent:!1}))}for(const o of t)!o.mention_handle||o.is_active===!1||o.idle||i.has(o.id)||n!==void 0&&o.agent_project_id&&o.agent_project_id!==n||(i.add(o.id),s.push({id:o.id,name:o.name||"Agent",email:"",handle:o.mention_handle,isAgent:!0}));return s}function oh(e,t={},n=6){const i=(e||"").toLowerCase();return sh(Et(),pt(),t).filter(s=>!i||s.handle.includes(i)||s.name.toLowerCase().includes(i)||s.email.toLowerCase().includes(i)).slice(0,n)}function Y_(e,t){return!(e.slice(0,t)+"\0"+e.slice(t)).replace(/(`{3,})[\s\S]*?(?:\1|$)/g,"").replace(/(`{1,2})[\s\S]*?\1/g,"").includes("\0")}function gr(e="new-comment",t="mention-suggestions",n={}){const i=document.getElementById(e),s=document.getElementById(t);if(!i||!s||(i.mentionContext=n,i.dataset.mentionsBound==="true"))return;i.dataset.mentionsBound="true";let o=-1,a=null,r=0,l=null,c=null;const d=()=>{s.classList.add("hidden"),s.innerHTML="",o=-1,a=null,c=null,r++,clearTimeout(l)},p=k=>{var E,L;const $=s.querySelectorAll(".mention-suggestion");$.length!==0&&(o=(k%$.length+$.length)%$.length,$.forEach((q,U)=>q.classList.toggle("highlighted",U===o)),(L=(E=$[o]).scrollIntoView)==null||L.call(E,{block:"nearest"}))},f=k=>{const $=i.selectionStart||0,E=i.value.slice(0,$).replace(/@([a-zA-Z0-9._-]*)$/,`@${k} `),L=i.value.slice($);i.value=E+L,i.focus(),d()},h=k=>{const $=i.selectionStart||0,E=i.value.slice(0,$),L=E.match(nd);if(!L){d();return}const q=E.slice(0,L.index)+H_(k);i.value=q+i.value.slice($),i.focus(),i.setSelectionRange(q.length,q.length),d(),i.dispatchEvent(new Event("input",{bubbles:!0}))},v=(k,$)=>{if(!k.length){d();return}c=$,s.innerHTML=k.map(E=>`
            <button type="button" class="mention-suggestion doc-ref-suggestion">
                <span class="mention-name">${E.icon?`${u(E.icon)} `:""}${u(E.title)}</span>
                <span class="mention-handle">document</span>
            </button>
        `).join(""),s.classList.remove("hidden"),a=E=>h(k[E]),s.querySelectorAll(".mention-suggestion").forEach((E,L)=>{E.addEventListener("click",()=>h(k[L])),E.addEventListener("mouseenter",()=>p(L))}),p(0)},w=k=>{const $=++r;clearTimeout(l),l=setTimeout(async()=>{const E=await nh(k);if($!==r)return;const L=i.selectionStart||0,q=i.value.slice(0,L).match(nd);!q||q[1]!==k||i.hidden||document.activeElement===i&&v(E,k)},150)},y=()=>{if(r++,clearTimeout(l),i.hidden){d();return}const k=i.selectionStart||0;if(Y_(i.value,k)){d();return}const $=i.value.slice(0,k),E=$.match(nd);if(E){c!==E[1]&&d(),c===null&&w(E[1]);return}const L=$.match(/(^|\s)@([a-zA-Z0-9._-]*)$/);if(!L){d();return}const q=L[2].toLowerCase(),U=oh(q,i.mentionContext||{});if(!U.length){d();return}s.innerHTML=U.map(P=>`
            <button type="button" class="mention-suggestion" data-handle="${m(P.handle)}">
                <span class="mention-name">${u(P.name)}${P.isAgent?' <span class="mention-kind">agent</span>':""}</span>
                <span class="mention-handle">@${u(P.handle)}</span>
            </button>
        `).join(""),s.classList.remove("hidden"),a=P=>f(U[P].handle),s.querySelectorAll(".mention-suggestion").forEach((P,oe)=>{P.addEventListener("click",()=>f(P.dataset.handle)),P.addEventListener("mouseenter",()=>p(oe))}),p(0)};i.addEventListener("input",y),i.addEventListener("click",y),i.addEventListener("keydown",k=>{const $=!s.classList.contains("hidden");if(k.key==="Escape"&&$){k.preventDefault(),k.stopPropagation(),d();return}$&&(k.key==="ArrowDown"?(k.preventDefault(),p(o+1)):k.key==="ArrowUp"?(k.preventDefault(),p(o-1)):(k.key==="Enter"||k.key==="Tab")&&s.querySelectorAll(".mention-suggestion")[o]&&a&&(k.preventDefault(),a(o)))}),i.addEventListener("blur",()=>{setTimeout(d,150)})}let Pe=null,ah=!1,ii=!1,rh="new-comment";function Q_(){return Pe||(Pe=document.createElement("div"),Pe.className="quote-tooltip",Pe.setAttribute("role","button"),Pe.setAttribute("tabindex","0"),Pe.setAttribute("aria-label","Quote selection in comment"),Pe.textContent="Quote",Pe.addEventListener("keydown",e=>{(e.key==="Enter"||e.key===" ")&&(e.preventDefault(),e.stopPropagation(),vr())}),Pe.addEventListener("mousedown",e=>{e.preventDefault(),e.stopPropagation()}),Pe.addEventListener("click",e=>{e.preventDefault(),e.stopPropagation(),vr()}),document.body.appendChild(Pe),Pe)}function lh(e,t){const n=Q_();n.style.display="flex",ii=!0,n.style.left=`${e}px`,n.style.top=`${t-8}px`,n.style.transform="translate(-50%, -100%)",requestAnimationFrame(()=>{if(!ii)return;const i=n.getBoundingClientRect();i.left<4&&(n.style.left=`${4+i.width/2}px`),i.right>window.innerWidth-4&&(n.style.left=`${window.innerWidth-4-i.width/2}px`),i.top<4&&(n.style.top=`${t+8}px`,n.style.transform="translate(-50%, 0)")})}function yo(){Pe&&(Pe.style.display="none"),ii=!1}function Z_(){return ii}function ch(e){if(!e)return null;const t=e.nodeType===Node.TEXT_NODE?e.parentElement:e;return t&&(t.closest(".description-content")||t.closest(".comment-content")||t.closest(".document-content"))||null}function od(){const e=window.getSelection();if(!e||e.isCollapsed||!e.rangeCount)return null;const t=e.getRangeAt(0),n=ch(t.startContainer),i=ch(t.endContainer);return!n||!i||n!==i?null:e.toString().trim()||null}function X_(e){return e.split(`
`).map(t=>`> ${t}`).join(`
`)}function vr(e=rh){const t=od();if(!t)return!1;const n=document.getElementById(e);if(!n)return!1;const i=X_(t),s=n.value,o=s&&!s.endsWith(`

`)?s.endsWith(`
`)?`
`:`

`:"";return n.value=s+o+i+`

`,n.dispatchEvent(new Event("input",{bubbles:!0})),window.getSelection().removeAllRanges(),yo(),n.focus(),n.setSelectionRange(n.value.length,n.value.length),n.scrollIntoView&&n.scrollIntoView({behavior:"smooth",block:"nearest"}),!0}function J_(){var i;if(!od())return!1;const t=window.getSelection().getRangeAt(0),n=((i=t.getBoundingClientRect)==null?void 0:i.call(t))??{left:0,width:0,top:0};return lh(n.left+n.width/2,n.top),!0}function eE(e){const t=e.clientX,n=e.clientY;setTimeout(()=>{if(!od()){yo();return}lh(t,n)},10)}function dh({containerId:e="issue-detail-content",textareaId:t="new-comment",signal:n}={}){const i=document.getElementById(e);i&&(rh=t,i.addEventListener("mouseup",eE,n?{signal:n}:void 0),ah||(ah=!0,document.addEventListener("mousedown",s=>{ii&&Pe&&!Pe.contains(s.target)&&yo()}),document.addEventListener("selectionchange",()=>{ii&&setTimeout(()=>{const s=window.getSelection();(!s||s.isCollapsed)&&yo()},50)}),document.addEventListener("keydown",s=>{s.key==="Escape"&&ii&&(s.stopImmediatePropagation(),yo())}),document.addEventListener("keyup",s=>{s.key!=="Escape"&&J_()})))}function uh(e){return e?e.replace(/^#{1,6}\s+/gm,"").replace(/\*\*([^*]+)\*\*/g,"$1").replace(/\*([^*]+)\*/g,"$1").replace(/__([^_]+)__/g,"$1").replace(/_([^_]+)_/g,"$1").replace(/`([^`]+)`/g,"$1").replace(/\[([^\]]+)\]\([^)]+\)/g,"$1").replace(/^[-*+]\s+/gm,"").replace(/^\d+\.\s+/gm,"").replace(/^>\s+/gm,"").replace(/\n+/g," ").trim():""}let xn=[],wo=[],br=null,be=new Set,Hi="list",si=!1,ad=null,yr=null,rd=null,ld=null,$o=null,cd=0,ph=0;function wr(e){if($o!==e)return!1;const t=document.getElementById("document-detail-view");return!!t&&!t.classList.contains("hidden")}const dd=E$();(dd==="list"||dd==="grid")&&(Hi=dd);function mh(e){if(e!=="list"&&e!=="grid")return;Hi=e,e==="grid"&&si&&ud(),x$(e);const t=document.getElementById("doc-view-list"),n=document.getElementById("doc-view-grid");t&&n&&(t.classList.toggle("active",e==="list"),n.classList.toggle("active",e==="grid"));const i=document.getElementById("doc-select-btn");i&&i.classList.toggle("hidden",e==="grid"),dn()}function fh(){if(Hi!=="list")return;si=!0,be.clear();const e=document.getElementById("doc-select-btn");e&&(e.textContent="Cancel",e.dataset.action="exit-selection-mode"),dn(),Ui()}function ud(){si=!1,be.clear();const e=document.getElementById("doc-select-btn");e&&(e.textContent="Select",e.dataset.action="enter-selection-mode"),dn(),Ui()}function tE(){ad&&clearTimeout(ad),ad=setTimeout(()=>{dn()},300)}function hh(){const e=document.getElementById("doc-search");e&&(e.value=""),dn()}async function nE(){hh()}function iE(){var i;const e=document.getElementById("doc-filter-chips");if(!e)return;const t=((i=document.getElementById("doc-search"))==null?void 0:i.value)||"",n=[];if(t&&n.push(`<span class="filter-chip">Search: "${u(t)}" <button class="chip-clear" data-action="clear-doc-search">×</button></span>`),n.length>0){let s=n.join(" ");n.length>1&&(s+=' <button class="btn btn-secondary btn-tiny" data-action="clear-all-doc-filters">Clear all</button>'),e.innerHTML=s,e.classList.remove("hidden")}else e.innerHTML="",e.classList.add("hidden")}function sE(){return xn}function dn(){var n,i,s;const e=((i=(n=document.getElementById("doc-search"))==null?void 0:n.value)==null?void 0:i.toLowerCase())||"",t=((s=document.getElementById("doc-sort"))==null?void 0:s.value)||"updated_desc";iE(),wo=xn.filter(o=>{var a,r;if(e){const l=(a=o.title)==null?void 0:a.toLowerCase().includes(e),c=(r=o.content)==null?void 0:r.toLowerCase().includes(e);if(!l&&!c)return!1}return!0}),wo.sort((o,a)=>{switch(t){case"title_asc":return(o.title||"").localeCompare(a.title||"");case"title_desc":return(a.title||"").localeCompare(o.title||"");case"updated_asc":return new Date(o.updated_at)-new Date(a.updated_at);case"updated_desc":default:return new Date(a.updated_at)-new Date(o.updated_at)}}),dE("",Hi)}let Fi=0;async function oE(){var i;const e=br||((i=A())==null?void 0:i.id);if(!e)return;const t=++Fi,n=Q()||null;try{const s=await g.getDocuments(e,n);if(t!==Fi)return;Oi("documents",`${e}|${n??""}`,s),xn=s,dn()}catch(s){if(t!==Fi)return;const o=document.getElementById("documents-list");o&&(o.innerHTML=Y({icon:W.documents,heading:"Failed to load documents",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-documents"},variant:"error"})),I("load documents",s)}}bt(e=>{e==="currentProject"&&C()==="documents"&&oE()});async function oi(e,t=null,{fromMemory:n=!1}={}){var r;if(e||(e=(r=A())==null?void 0:r.id),!e)return;br=e,tf(-1);const i=++Fi;t===null&&(t=Q()||null);const s=`${e}|${t??""}`,o=n?fr("documents",s):void 0,a=document.getElementById("documents-list");o?(xn=o,dn()):a&&(a.innerHTML=Array(4).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="width: 24px"><div class="skeleton" style="width: 24px; height: 24px; border-radius: 4px;"></div></div>
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div class="skeleton skeleton-meta" style="margin-top: 6px;"></div>
            </div>
        </div>
    `).join(""));try{const l=await g.getDocuments(e,t);if(i!==Fi)return;Oi("documents",s,l);const c=o&&hr(xn,l);xn=l;const d=document.getElementById("doc-view-list"),p=document.getElementById("doc-view-grid");d&&p&&(d.classList.toggle("active",Hi==="list"),p.classList.toggle("active",Hi==="grid")),c||dn()}catch(l){if(i!==Fi)return;const c=document.getElementById("documents-list");c&&(c.innerHTML=Y({icon:W.documents,heading:"Failed to load documents",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-documents"},variant:"error"})),I("load documents",l)}}function gh(){var t,n;if(C()!=="documents"||!((t=document.getElementById("document-detail-view"))!=null&&t.classList.contains("hidden")))return;const e=br||((n=A())==null?void 0:n.id);e&&oi(e).catch(i=>console.error("Failed to refresh documents list:",i))}function aE(){return $o&&wr($o)?$o:null}function pd(e){wr(e)&&ke(e,!1,{refresh:!0})}function vh(e,t){wr(e)&&(_(t?`Document "${t}" was deleted`:"This document was deleted, or you can no longer see it","warning"),O("documents"))}function rE(e){return!e||e.length===0?"":e.slice(0,2).map(t=>`<span class="issue-label" style="background: ${re(t.color)}20; color: ${re(t.color)}">${u(t.name)}</span>`).join(" ")+(e.length>2?` <span class="text-muted">+${e.length-2}</span>`:"")}function lE(e){const t=e.labels&&e.labels.length>0?`<div class="grid-item-labels">${rE(e.labels)}</div>`:"";return`
    <div class="grid-item" data-doc-id="${m(e.id)}" data-action="view-document" data-document-id="${m(e.id)}">
      <div class="grid-item-header">
        <div class="grid-item-icon" style="background: var(--bg-tertiary)">
          ${u(e.icon)||"📄"}
        </div>
        <div class="grid-item-title">${u(e.title)}</div>
      </div>
      ${t}
      <div class="grid-item-description">${e.content?u(uh(e.content).substring(0,100))+"...":"No content"}</div>
      <div class="grid-item-footer">
        <span>${e.project_id?"":'<span class="badge badge-secondary" title="Team-wide document">Global</span> '}${e.sprint_id?'<span class="badge badge-info" title="Sprint document">Sprint</span> ':""}${e.author_name?`By ${u(e.author_name)} · `:""}Updated ${new Date(e.updated_at).toLocaleDateString()}</span>
      </div>
    </div>
  `}function cE(e){const t=e.labels&&e.labels.length>0?e.labels.slice(0,2).map(r=>`<span class="issue-label" style="background: ${re(r.color)}20; color: ${re(r.color)}">${u(r.name)}</span>`).join(" ")+(e.labels.length>2?` <span class="text-muted">+${e.labels.length-2}</span>`:""):"",n=[];e.project_id||n.push('<span class="badge badge-secondary badge-small">Global</span>'),e.sprint_id&&n.push('<span class="badge badge-info badge-small">Sprint</span>');const i=e.content?uh(e.content).substring(0,80):"No content",s=si?`<div class="document-list-checkbox" data-action="toggle-doc-selection" data-doc-id="${m(e.id)}">
         <input type="checkbox" id="doc-check-${e.id}" ${be.has(e.id)?"checked":""}>
       </div>`:"";return`
    <div class="list-item document-list-item${si&&be.has(e.id)?" selected":""}" data-action="${si?"toggle-doc-selection":"view-document"}" data-document-id="${m(e.id)}" data-doc-id="${m(e.id)}">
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
  `}function dE(e="",t="list"){var c;const n=document.getElementById("documents-list");if(!n)return;be.clear(),Ui();const i=wo;if(i.length===0){const d=(c=document.getElementById("doc-search"))==null?void 0:c.value,p=Q(),f=d||p;n.innerHTML=Y({icon:f?W.search:W.documents,heading:f?"No documents match your filters":"No documents yet",description:f?"Try different search terms or filters":"Create your first document to get started",...!f&&{cta:{label:"Create document",action:"showCreateDocumentModal"}}});return}const s=t==="grid"?lE:cE,o=t==="grid"?"documents-grid":"documents-list-view";if(!e){n.innerHTML=`<div class="${o}">${i.map(s).join("")}</div>`;return}const a={},r=le();i.forEach(d=>{let p,f;if(e==="project")if(p=d.project_id||"__global__",p==="__global__")f="Global (Team-wide)";else{const h=r.find(v=>v.id===d.project_id);f=h?h.name:"Unknown Project"}else e==="sprint"&&(p=d.sprint_id||"__no_sprint__",f=d.sprint_id?"Sprint":"No Sprint");a[p]||(a[p]={label:f,docs:[]}),a[p].docs.push(d)});let l="";for(const[d,p]of Object.entries(a)){const f=t==="grid"?"doc-group-content grid":"doc-group-content";l+=`
      <div class="doc-group">
        <div class="doc-group-header">
          <span class="doc-group-title">${u(p.label)}</span>
          <span class="doc-group-count">${p.docs.length}</span>
        </div>
        <div class="${f}">
          ${p.docs.map(s).join("")}
        </div>
      </div>
    `}n.innerHTML=l}function uE(e){be.has(e)?be.delete(e):be.add(e);const t=document.getElementById(`doc-check-${e}`);t&&(t.checked=be.has(e));const n=document.querySelector(`.grid-item[data-doc-id="${e}"]`);n&&n.classList.toggle("selected",be.has(e)),Ui()}function pE(){wo.forEach(e=>be.add(e.id)),wo.forEach(e=>{const t=document.getElementById(`doc-check-${e.id}`);t&&(t.checked=!0);const n=document.querySelector(`.grid-item[data-doc-id="${e.id}"]`);n&&n.classList.add("selected")}),Ui()}function bh(){be.forEach(e=>{const t=document.getElementById(`doc-check-${e}`);t&&(t.checked=!1);const n=document.querySelector(`.grid-item[data-doc-id="${e}"]`);n&&n.classList.remove("selected")}),be.clear(),Ui()}function Ui(){const e=document.getElementById("doc-bulk-actions");e&&(si?(e.classList.remove("hidden"),be.size>0?e.innerHTML=`
        <span class="bulk-count">${be.size} selected</span>
        <button class="btn btn-secondary btn-small" data-action="show-bulk-move-modal">Move to Project</button>
        <button class="btn btn-danger btn-small" data-action="bulk-delete-documents">Delete</button>
        <button class="btn btn-secondary btn-small" data-action="select-all-docs">Select All</button>
        <button class="btn btn-secondary btn-small" data-action="clear-doc-selection">Clear</button>
        <button class="btn btn-secondary btn-small" data-action="exit-selection-mode">Done</button>
      `:e.innerHTML=`
        <span class="bulk-count">Select documents</span>
        <button class="btn btn-secondary btn-small" data-action="select-all-docs">Select All</button>
        <button class="btn btn-secondary btn-small" data-action="exit-selection-mode">Done</button>
      `):(e.classList.add("hidden"),e.innerHTML=""))}async function mE(){if(be.size===0){_("No documents selected","error");return}const t=le().map(n=>`<option value="${n.id}">${u(n.name)}</option>`).join("");document.getElementById("modal-title").textContent=`Move ${be.size} Document${be.size>1?"s":""}`,document.getElementById("modal-content").innerHTML=`
    <form data-action="handle-bulk-move">
      <div class="form-group">
        <label for="bulk-move-project">Move to Project</label>
        <select id="bulk-move-project" required>
          <option value="">Global (Team-wide)</option>
          ${t}
        </select>
      </div>
      <p class="text-muted">This will move ${be.size} selected document${be.size>1?"s":""} to the chosen project.</p>
      <button type="submit" class="btn btn-primary">Move Documents</button>
    </form>
  `,z()}async function fE(e){var a,r;e.preventDefault();const t=document.getElementById("bulk-move-project").value||null,n=Array.from(be);let i=0;const s=[];for(const l of n)try{await g.updateDocument(l,{project_id:t}),i++}catch(c){console.error(`Failed to move document ${l}:`,c),s.push(((a=xn.find(d=>d.id===l))==null?void 0:a.title)||l)}F(),bh(),s.length===0?_(`Moved ${i} document${i>1?"s":""}!`,"success"):_(`Moved ${i}, failed to move: ${s.join(", ")}`,"warning");const o=(r=A())==null?void 0:r.id;return await oi(o),!1}async function hE(){var o,a;if(be.size===0){_("No documents selected","error");return}const e=be.size;if(!confirm(`Are you sure you want to delete ${e} document${e>1?"s":""}? This cannot be undone.`))return;const t=Array.from(be);let n=0;const i=[];for(const r of t)try{await g.deleteDocument(r),n++}catch(l){console.error(`Failed to delete document ${r}:`,l),i.push(((o=xn.find(c=>c.id===r))==null?void 0:o.title)||r)}ud(),i.length===0?_(`Deleted ${n} document${n>1?"s":""}!`,"success"):_(`Deleted ${n}, failed to delete: ${i.join(", ")}`,"warning");const s=(a=A())==null?void 0:a.id;await oi(s)}async function gE(e){const t=/Mac|iPhone|iPad/.test(navigator.userAgent)?"⌘":"Ctrl";try{const n=await g.getDocumentComments(e.id);return`
      <div class="comments-section" id="doc-comments-section">
        <h3>Comments</h3>
        <div class="comments-list">${n.length===0?'<div class="comments-empty">No comments yet</div>':n.map(s=>{var o,a;return`
          <div class="comment" data-comment-id="${m(s.id)}">
            <div class="comment-avatar">${((a=(o=s.author_name)==null?void 0:o.charAt(0))==null?void 0:a.toUpperCase())||"U"}</div>
            <div class="comment-body">
              <div class="comment-header">
                <span class="comment-author">${u(s.author_name||"Unknown")}</span>
                ${Ga(s.author)}
                <span class="comment-date">${Ae(s.created_at)}</span>
              </div>
              <div class="comment-content markdown-body">${ti(s.content)}</div>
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
    `}}function vE(e,t,n=null){const i=document.getElementById("new-doc-comment");if(!i)return;const s=Bm(e);s&&(i.value=s),i.addEventListener("input",()=>{Fa(e,i.value)},{signal:t}),i.addEventListener("keydown",o=>{var a;o.key==="Enter"&&(o.metaKey||o.ctrlKey)&&(o.preventDefault(),(a=i.closest("form"))==null||a.requestSubmit())},{signal:t}),gr("new-doc-comment","doc-mention-suggestions",{projectId:n})}async function ke(e,t=!0,{refresh:n=!1}={}){const i=n?cd:++cd,s=++ph,o=()=>i!==cd||n&&(s!==ph||!wr(e));try{t&&ut();const a=await g.getDocument(e);if(o())return;$o=a.id,t&&history.pushState({documentId:e},"",`/document/${e}`);const r=document.getElementById("document-detail-view");n||(document.querySelectorAll(".view").forEach(S=>S.classList.add("hidden")),r.classList.remove("hidden"));const l=await gE(a);let c=null,d=null,p=!1;if(a.project_id){const G=le().find(x=>x.id===a.project_id);if(c=G?G.name:null,a.sprint_id)try{const x=await g.getSprint(a.sprint_id);d=x?x.name:null}catch(x){console.error("Failed to load sprint name:",x),p=!0}}let f=a.content||"";const h=X.lexer(f);a.title&&h.length>0&&h[0].type==="heading"&&h[0].depth===1&&h[0].text.trim()===a.title.trim()&&(f=f.slice(h[0].raw.length).trimStart());const v=sE(),w=v.findIndex(S=>S.id===a.id),y=w>0?v[w-1]:null,k=w>=0&&w<v.length-1?v[w+1]:null,$=w>=0,E=C()||"documents",L=a.labels&&a.labels.length>0?a.labels.map(S=>`
          <span class="issue-label" style="background: ${re(S.color)}20; color: ${re(S.color)}">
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

          <div class="document-content markdown-body">${f?ni(f):'<p class="text-muted">No content</p>'}</div>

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
              <span class="property-value-static">${u(a.author_name||"Unknown")} ${Ga(a.author)}</span>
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
    `,yr&&yr.abort(),yr=new AbortController;const{signal:U}=yr,P=r.querySelector(".sidebar-overflow-trigger"),oe=r.querySelector(".overflow-menu-dropdown");if(P&&oe){const S=()=>{oe.classList.add("hidden"),P.setAttribute("aria-expanded","false")},G=()=>{const x=oe.classList.toggle("hidden");P.setAttribute("aria-expanded",String(!x))};P.addEventListener("click",G,{signal:U}),document.addEventListener("click",x=>{!P.contains(x.target)&&!oe.contains(x.target)&&S()},{signal:U}),oe.addEventListener("keydown",x=>{x.key==="Escape"&&(S(),P.focus())},{signal:U})}vE(a.id,U,a.project_id||null),dh({containerId:"document-detail-content",textareaId:"new-doc-comment",signal:U}),rd=y?y.id:null,ld=k?k.id:null;const Z=S=>{if((S.metaKey||S.ctrlKey)&&S.shiftKey&&(S.key===">"||S.key==="."||S.code==="Period")&&vr("new-doc-comment")){S.preventDefault();return}S.metaKey||S.ctrlKey||S.altKey||document.getElementById("document-detail-view").classList.contains("hidden")||S.target.tagName==="INPUT"||S.target.tagName==="TEXTAREA"||S.target.tagName==="SELECT"||S.target.isContentEditable||document.querySelector(".modal-overlay:not(.hidden)")||(S.key==="ArrowLeft"&&rd?(S.preventDefault(),ke(rd)):S.key==="ArrowRight"&&ld&&(S.preventDefault(),ke(ld)))};document.addEventListener("keydown",Z,{signal:U})}catch(a){o()||(n?(a==null?void 0:a.status)===404?vh(e):console.error("Failed to refresh document detail:",a):I("load document",a))}}async function $r(e,t,n=null,i=!1){const s=document.getElementById(e);if(s){if(!t){s.innerHTML='<option value="">Select project first</option>',s.disabled=!0;return}try{const o=await g.getSprints(t);let a=n;if(i&&!n){const l=o.find(c=>c.status==="active");l&&(a=l.id)}const r=o.map(l=>`<option value="${l.id}" ${l.id===a?"selected":""}>${u(l.name)}</option>`).join("");s.innerHTML=`<option value="">None</option>${r}`,s.disabled=!1}catch{s.innerHTML='<option value="">Error loading sprints</option>',s.disabled=!0}}}function md(e,t=""){return`
    <div class="form-group">
      <label for="${e}">Content</label>
      <div class="editor-tabs">
        <button type="button" class="editor-tab active" id="${e}-tab-write" data-action="set-doc-editor-mode" data-target="${e}" data-mode="write">Write</button>
        <button type="button" class="editor-tab" id="${e}-tab-preview" data-action="set-doc-editor-mode" data-target="${e}" data-mode="preview">Preview</button>
      </div>
      <textarea id="${e}" style="min-height: 200px">${u(t)}</textarea>
      <div id="${e}-preview" class="markdown-body editor-preview" style="display: none;"></div>
    </div>
  `}function bE(e,t){const n=document.getElementById(`${e}-tab-write`),i=document.getElementById(`${e}-tab-preview`),s=document.getElementById(e),o=document.getElementById(`${e}-preview`);if(!n||!i||!s||!o)return;const a=t==="preview";if(n.classList.toggle("active",!a),i.classList.toggle("active",a),s.style.display=a?"none":"block",o.style.display=a?"block":"none",a){const r=s.value.trim();o.innerHTML=r?ni(r):'<span class="text-muted">Nothing to preview.</span>'}}function fd(e,t={title:"doc-title",content:"doc-content",icon:"doc-icon"},n=null){Sc("the title, content and icon");const i=document.getElementById(t.title),s=document.getElementById(t.content),o=document.getElementById(t.icon),a=jm(e);if(a){const l=$$(e),c=n!==null&&l!==null&&l.title===n.title&&l.content===n.content&&l.icon===n.icon,d=document.getElementById(`${t.content}-draft-warning`);n===null?(a.title&&i&&(i.value=a.title),a.content&&s&&(s.value=a.content),a.icon&&o&&(o.value=a.icon)):c?(i&&(i.value=a.title||""),s&&(s.value=a.content||""),o&&(o.value=a.icon||""),d&&(d.textContent="Restored your unsaved draft.",d.classList.remove("hidden"))):d&&(d.textContent="You have an unsaved draft from an older version of this document — it was not loaded here, to avoid overwriting newer changes.",d.classList.remove("hidden"))}const r=()=>{const l={title:(i==null?void 0:i.value)||"",content:(s==null?void 0:s.value)||"",icon:(o==null?void 0:o.value)||""};if(n!==null&&l.title===n.title&&l.content===n.content&&l.icon===n.icon){Ua(e,null);return}Ua(e,l,n)};[i,s,o].forEach(l=>l==null?void 0:l.addEventListener("input",r))}async function yh(){ko=null;const e=le(),t=bf()||"",n=e.map(i=>`<option value="${i.id}" ${i.id===t?"selected":""}>${u(i.name)}</option>`).join("");document.getElementById("modal-title").textContent="Create Document",document.getElementById("modal-content").innerHTML=`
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
      ${md("doc-content")}
      <div class="form-group">
        <label for="doc-icon">Icon (emoji)</label>
        <input type="text" id="doc-icon" placeholder="📄" maxlength="2">
      </div>
      <button type="submit" class="btn btn-primary">Create Document</button>
    </form>
  `,z(),fd("new"),t&&await $r("doc-sprint",t,null,!0)}let ko=null;async function yE(e,t,n){ko=n||null;const s=le().map(o=>`<option value="${m(o.id)}" ${o.id===t?"selected":""}>${u(o.name)}</option>`).join("");document.getElementById("modal-title").textContent="Create Sprint Document",document.getElementById("modal-content").innerHTML=`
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
      ${md("doc-content")}
      <div class="form-group">
        <label for="doc-icon">Icon (emoji)</label>
        <input type="text" id="doc-icon" placeholder="📄" maxlength="2">
      </div>
      <button type="submit" class="btn btn-primary">Create Document</button>
    </form>
  `,z(),fd("new"),t&&await $r("doc-sprint",t,e)}async function wE(e){var o;e.preventDefault();const t=(o=A())==null?void 0:o.id;if(!t)return _("No team selected","error"),!1;const n=document.getElementById("doc-project").value||null,i=document.getElementById("doc-sprint").value||null,s={title:document.getElementById("doc-title").value,content:document.getElementById("doc-content").value,icon:document.getElementById("doc-icon").value||null,project_id:n,sprint_id:i};try{if(await g.createDocument(t,s),Ua("new",null),await oi(t),F(),_("Document created!","success"),ko){const a=ko;ko=null,a()}}catch(a){I("create document",a)}return!1}let kr=null,hd=null,gd=null,vd=!1;async function wh(e){try{const t=await g.getDocument(e);kr=e,hd={title:t.title||"",content:t.content||""},gd=null;const i=le().map(s=>`<option value="${s.id}" ${s.id===t.project_id?"selected":""}>${u(s.name)}</option>`).join("");document.getElementById("modal-title").textContent="Edit Document",document.getElementById("modal-content").innerHTML=`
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
        ${md("edit-doc-content",t.content||"")}
        <div class="form-group">
          <label for="edit-doc-icon">Icon (emoji)</label>
          <input type="text" id="edit-doc-icon" value="${m(t.icon||"")}" maxlength="2">
        </div>
        <button type="submit" class="btn btn-primary">Update Document</button>
      </form>
    `,z(),fd(e,{title:"edit-doc-title",content:"edit-doc-content",icon:"edit-doc-icon"},{title:t.title||"",content:t.content||"",icon:t.icon||""}),t.project_id&&await $r("edit-doc-sprint",t.project_id,t.sprint_id)}catch(t){I("load document",t)}}async function $E(e,t){var a,r;e.preventDefault();const n=document.getElementById("edit-doc-project").value||null,i=document.getElementById("edit-doc-sprint").value||null,s={title:document.getElementById("edit-doc-title").value,content:document.getElementById("edit-doc-content").value,icon:document.getElementById("edit-doc-icon").value||null,project_id:n,sprint_id:i};if(vd)return!1;vd=!0;const o=(r=(a=e==null?void 0:e.target)==null?void 0:a.querySelector)==null?void 0:r.call(a,'button[type="submit"]');o&&(o.disabled=!0);try{return await kE(t,s)}finally{vd=!1,o&&(o.disabled=!1)}}async function kE(e,t){var o;const n=document.getElementById("edit-doc-content-draft-warning"),i=kr===e?hd:null,s=gd;if(n&&i){let a=null;try{a=await g.getDocument(e)}catch{}const r=a&&{title:a.title||"",content:a.content||""},l=(d,p)=>d.title!==p.title||d.content!==p.content,c={title:t.title||"",content:t.content||""};if(kr!==e)return!1;if(r&&l(r,i)&&l(r,c)&&(!s||l(r,s))){const d=s!==null;return gd=r,n.textContent=d?'This document was changed AGAIN by someone else since the last warning, so nothing was saved. Review your title and text, then save again to overwrite their newer version. It will stay recoverable via "View history".':'This document was changed by someone else while you were editing, so nothing was saved. Review your title and text, then save again to overwrite their version. It will stay recoverable via "View history".',(o=n.scrollIntoView)==null||o.call(n,{block:"nearest"}),n.classList.remove("hidden"),!1}}try{await g.updateDocument(e,t),kr=null,hd=null;const a=jm(e);a&&a.title===t.title&&a.content===t.content&&(a.icon||"")===(t.icon||"")&&Ua(e,null),F(),await ke(e),_("Document updated!","success")}catch(a){I("update document",a)}return!1}async function _E(e){var t;if(confirm("Are you sure you want to delete this document?"))try{await g.deleteDocument(e);const n=(t=A())==null?void 0:t.id;await oi(n),O("documents"),_("Document deleted!","success")}catch(n){I("delete document",n)}}function EE(e,t){$r(e,t)}async function xE(e){document.getElementById("modal-title").textContent="Link Issue",document.getElementById("modal-content").innerHTML=`
    <form>
      <div class="form-group">
        <label for="link-issue-search">Search Issues</label>
        <input type="text" id="link-issue-search" placeholder="Search by title or ID..." data-action="search-issues-to-link" data-document-id="${m(e)}">
      </div>
      <div id="link-issue-results" class="link-results">
        <p class="empty-state-small">Enter a search term to find issues</p>
      </div>
    </form>
  `,z()}async function IE(e,t){var i;const n=document.getElementById("link-issue-results");if(!e||e.length<2){n.innerHTML='<p class="empty-state-small">Enter a search term to find issues</p>';return}try{const s=(i=A())==null?void 0:i.id,o=await g.searchIssues(s,e);if(o.length===0){n.innerHTML='<p class="empty-state-small">No issues found</p>';return}n.innerHTML=o.map(a=>`
      <div class="link-result-item" data-action="link-to-issue" data-document-id="${m(t)}" data-issue-id="${m(a.id)}">
        <span class="link-result-id">${u(a.identifier)}</span>
        <span class="link-result-title">${u(a.title)}</span>
      </div>
    `).join("")}catch{n.innerHTML='<p class="empty-state-small error">Error searching issues</p>'}}async function SE(e,t){try{await g.linkDocumentToIssue(e,t),F(),_("Issue linked!","success"),await ke(e,!1)}catch(n){I("link issue",n)}}async function TE(e,t){if(confirm("Unlink this issue from the document?"))try{await g.unlinkDocumentFromIssue(e,t),_("Issue unlinked!","success"),await ke(e,!1)}catch(n){I("unlink issue",n)}}let bd=!1;async function LE(e,t){if(e.preventDefault(),bd)return!1;const n=document.getElementById("new-doc-comment"),i=n.value.trim();if(!i)return _("Please enter a comment","error"),!1;bd=!0;try{const s=await g.createDocumentComment(t,i);n.value="",_("Comment added!","success"),Ci(s),await ke(t,!1)}catch(s){I("add comment",s)}finally{bd=!1}return!1}async function AE(e){var n;const t=(n=A())==null?void 0:n.id;if(!t){_("No team selected","error");return}try{const i=await g.getLabels(t);if(i.length===0){document.getElementById("modal-title").textContent="Add Label",document.getElementById("modal-content").innerHTML=`
        <p class="empty-state-small">No labels available. Create labels in Settings.</p>
      `,z();return}const s=i.map(o=>`
      <div class="label-select-item" data-action="add-label-to-doc" data-document-id="${m(e)}" data-label-id="${m(o.id)}" style="cursor: pointer; padding: 0.5rem; border-radius: 4px; margin-bottom: 0.5rem; display: flex; align-items: center; gap: 0.5rem;">
        <span class="badge" style="background-color: ${re(o.color)}; color: white;">${u(o.name)}</span>
        ${o.description?`<span class="text-muted">${u(o.description)}</span>`:""}
      </div>
    `).join("");document.getElementById("modal-title").textContent="Add Label",document.getElementById("modal-content").innerHTML=`
      <div class="label-select-list">${s}</div>
    `,z()}catch(i){I("load labels",i)}}async function CE(e,t){try{await g.addLabelToDocument(e,t),F(),_("Label added!","success"),await ke(e,!1)}catch(n){I("add label",n)}}async function BE(e,t){try{await g.removeLabelFromDocument(e,t),_("Label removed!","success"),await ke(e,!1)}catch(n){I("remove label",n)}}ne({"view-document":(e,t)=>{e.preventDefault(),ke(t.documentId)},"set-doc-editor-mode":(e,t)=>{bE(t.target,t.mode)},"retry-load-documents":()=>{oi(br)},"retry-document-comments":(e,t)=>{ke(t.documentId,!1)},"toggle-doc-selection":(e,t)=>{uE(t.docId)},"clear-doc-search":()=>{hh()},"clear-all-doc-filters":()=>{nE()},"show-bulk-move-modal":()=>{mE()},"bulk-delete-documents":()=>{hE()},"select-all-docs":()=>{pE()},"clear-doc-selection":()=>{bh()},"exit-selection-mode":()=>{ud()},"enter-selection-mode":()=>{fh()},"handle-bulk-move":e=>{fE(e)},"unlink-document-issue":(e,t)=>{TE(t.documentId,t.issueId)},"show-link-issue-modal":(e,t)=>{xE(t.documentId)},"add-document-comment":(e,t)=>{LE(e,t.documentId)},"remove-label-from-doc":(e,t)=>{BE(t.documentId,t.labelId)},"show-add-label-to-doc-modal":(e,t)=>{AE(t.documentId)},"show-edit-document-modal":(e,t)=>{wh(t.documentId)},"delete-document":(e,t)=>{_E(t.documentId)},"create-document":e=>{wE(e)},"update-doc-sprint-dropdown":(e,t,n)=>{EE(t.sprintSelect,n.value)},"update-document":(e,t)=>{$E(e,t.documentId)},"search-issues-to-link":(e,t,n)=>{IE(n.value,t.documentId)},"link-to-issue":(e,t)=>{SE(t.documentId,t.issueId)},"add-label-to-doc":(e,t)=>{CE(t.documentId,t.labelId)}});let Ut=[],_r={},Er=new Set,un=null,yd=null,xr=[],_o=[],wd=[];function Ir(){return _r}function DE(){return yd}function ME(){return un}bt(e=>{e==="currentProject"&&C()==="sprints"&&In()});let $d=0;async function In({fromMemory:e=!1}={}){sf(-1);const t=Q();if(!t){const a=document.getElementById("sprints-list");a&&(a.innerHTML=`
                <div class="empty-state">
                    <h3>Select a project</h3>
                    <p>Sprints belong to one project. Pick one in the sidebar switcher, or press P.</p>
                </div>
            `);return}const n=++$d;QE();const i=document.getElementById("sprints-list"),s=id(),o=e?fr("sprints",s):void 0;o?(Ut=o,$h()):i&&(i.innerHTML=Array(3).fill(0).map(()=>`
            <div class="skeleton-list-item">
                <div style="flex: 1">
                    <div class="skeleton skeleton-title"></div>
                    <div class="skeleton skeleton-meta" style="margin-top: 6px;"></div>
                </div>
            </div>
        `).join(""));try{const[,a]=await Promise.all([g.getCurrentSprint(t),g.getSprints(t)]),r=a.some(c=>c.status==="active")?a:await g.getSprints(t);if(n!==$d)return;const l=o&&hr(Ut,r);Ut=r,Oi("sprints",s,r),l||$h(),await Eo()}catch(a){return n!==$d?void 0:(i&&(i.innerHTML=Y({icon:W.sprints,heading:"Failed to load sprints",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-sprints"},variant:"error"})),I("load sprints",a),!1)}return!0}function $h(){const e=document.getElementById("sprints-list");if(!e)return;const t=Ut.find(o=>o.status==="active"),n=Ut.find(o=>o.status==="planned"),i=Ut.filter(o=>o.status==="completed");let s="";if(t){const o=t.budget?`${t.points_spent||0} / ${t.budget} points`:"No budget set",a=t.budget&&(t.points_spent||0)>t.budget;s+=`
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
        `,s+=RE(t)}if(n){const o=n.budget_explicit===!0?"set by hand":n.budget_explicit===!1?"follows project default":"",a=(n.budget?`${n.budget} point budget`:"No budget set")+(o?` <span class="text-muted">· ${o}</span>`:"");s+=`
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
        `),e.innerHTML=s||Y({icon:W.sprints,heading:"No sprints yet",description:"Sprints are created automatically when you close the current one, or you can create one from the project settings."})}function kh(e){if(!e.activated_at)return"";const t=new Date(e.activated_at),n=e.closed_at?new Date(e.closed_at):new Date,i=Math.max(1,Math.round((n-t)/864e5));return e.closed_at?`activated ${Id(e.activated_at)}, closed ${Id(e.closed_at)} (${i} day${i===1?"":"s"})`:`activated ${Id(e.activated_at)}, ${i} day${i===1?"":"s"} so far`}function RE(e){if(!(e.budget!==null&&e.budget!==void 0))return`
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
                    <span>${u(kh(e))||"not yet activated"}</span>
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
    `}let kd=0;async function Gi(e,t=!0){var n;try{t&&ut();const i=++kd,s=C(),o=await g.getSprint(e);if(i!==kd)return;if(!o){_("Sprint not found","error"),O("sprints");return}yd=o;const a=(n=A())==null?void 0:n.id,[r,l,c]=await Promise.all([g.getIssues({sprint_id:e,limit:500}),g.getSprintTransactions(e).catch(d=>(console.error("Failed to load sprint transactions:",d),[])),a?g.getDocuments(a,o.project_id,null,e).catch(d=>(console.error("Failed to load sprint documents:",d),[])):[]]);if(i!==kd)return;xr=r,wd=l,_o=c,C()===s&&Nt(xr),t&&history.pushState({sprintId:e,view:"sprint"},"",`/sprint/${e}`),PE()}catch(i){console.error("Failed to load sprint:",i),_("Failed to load sprint","error"),O("sprints")}}async function jE(e){if(!e||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(e)){_("Invalid sprint ID","error"),O("sprints",!1);return}try{await Gi(e,!1)}catch{O("sprints",!1)}}function PE(){const e=yd,t=xr;document.querySelectorAll(".view").forEach(h=>h.classList.add("hidden"));let n=document.getElementById("sprint-detail-view");n||(n=document.createElement("div"),n.id="sprint-detail-view",n.className="view",document.querySelector(".main-content").appendChild(n)),n.classList.remove("hidden");const i=C()||"sprints",s=t.filter(h=>so.includes(h.status)),o=t.filter(h=>h.status==="done"),a=t.filter(h=>h.status==="canceled"),r=h=>h.reduce((v,w)=>v+(w.estimate||0),0),l=r(t.filter(h=>h.status!=="canceled")),c=r(o),d=a.length>0?`<div class="stat-note">${a.length} canceled not counted</div>`:"";let p="";e.status==="active"?p='<span class="badge badge-status-active">Active</span>':e.status==="planned"?p='<span class="badge badge-status-planned">Planned</span>':e.status==="completed"&&(p='<span class="badge badge-status-completed">Completed</span>');const f=e.budget?`${e.points_spent||0} / ${e.budget} points`:`${e.points_spent||0} points spent`;n.innerHTML=`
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
                    ${u(kh(e))}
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
                        ${s.map(h=>_d(h)).join("")}
                    </div>
                `}
            </div>

            <details class="sprint-detail-section" ${o.length>0?"open":""}>
                <summary><h3>Completed Issues (${o.length})</h3></summary>
                ${o.length===0?Y({icon:W.issues,heading:"No completed issues",description:"Issues will appear here once marked done"}):`
                    <div class="sprint-issues-list">
                        ${o.map(h=>_d(h)).join("")}
                    </div>
                `}
            </details>

            ${a.length>0?`
                <details class="sprint-detail-section">
                    <summary><h3>Canceled Issues (${a.length})</h3></summary>
                    <div class="sprint-issues-list">
                        ${a.map(h=>_d(h)).join("")}
                    </div>
                </details>
            `:""}

            <div class="sprint-detail-section sprint-budget-section" id="sprint-budget-ledger">
                <h3>Budget Ledger</h3>
                ${NE()}
            </div>

            <div class="sprint-detail-section">
                <div class="sprint-section-header">
                    <h3>Documents (${_o.length})</h3>
                    <button class="btn btn-secondary btn-small" data-action="create-sprint-document"
                        data-sprint-id="${m(e.id)}"
                        data-project-id="${m(e.project_id)}">
                        + New Document
                    </button>
                </div>
                ${_o.length>0?`
                    <div class="sprint-issues-list">
                        ${_o.map(h=>qE(h)).join("")}
                    </div>
                `:Y({icon:W.documents,heading:"No documents yet",description:"Create a sprint document to get started"})}
            </div>
        </div>
    `}function _d(e){const n=["urgent","high","medium","low"].includes(e.priority)?e.priority:"",i=[...rf,"canceled"].includes(e.status)?e.status:"backlog",s=n?`badge-priority-${n}`:"",o=`status-dot-${i}`;return`
        <div class="sprint-issue-row" data-action="navigate-sprint-issue" data-issue-id="${m(e.id)}" data-issue-url="/issue/${encodeURIComponent(e.identifier)}">
            <span class="status-dot ${o}"></span>
            <span class="sprint-issue-identifier">${u(e.identifier)}</span>
            <span class="sprint-issue-title">${u(e.title)}</span>
            <span class="sprint-issue-meta">
                ${n?`<span class="badge ${s}">${JE(n)}</span>`:""}
                ${e.estimate!=null?`<span class="badge badge-estimate">${e.estimate}pt</span>`:""}
            </span>
        </div>
    `}function qE(e){const t=u(e.icon)||"📄";return`
        <div class="sprint-issue-row" data-action="navigate-sprint-document" data-document-id="${m(e.id)}" data-document-url="/document/${m(encodeURIComponent(e.id))}">
            <span class="sprint-issue-identifier">${t}</span>
            <span class="sprint-issue-title">${u(e.title||"Untitled")}</span>
            <span class="sprint-issue-meta">
                <span class="text-muted">${Ae(e.created_at)}</span>
            </span>
        </div>
    `}function NE(){const e=wd;if(!e||e.length===0)return`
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
                            <span class="ledger-item-date">${OE(n.created_at)}</span>
                        </div>
                    </div>
                `).join("")}
            </div>
        </div>
    `}function OE(e){return e?new Date(e).toLocaleDateString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}):""}function HE(e,t,n,i){const s=i?$k(i):"";document.getElementById("modal-title").textContent=`Edit Sprint: ${t}`,document.getElementById("modal-content").innerHTML=`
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
    `,z()}async function FE(e,t,n){var p,f,h,v;e.preventDefault();const i=(f=(p=document.getElementById("sprint-name"))==null?void 0:p.value)==null?void 0:f.trim(),s=document.getElementById("sprint-budget").value,o=s?parseInt(s):null,a=((h=document.querySelector('input[name="budget-scope"]:checked'))==null?void 0:h.value)||"this",r=(v=document.querySelector('form[data-action="handle-update-budget"]'))==null?void 0:v.dataset.currentBudget,l=r?parseInt(r):null,c=o!==l,d=Ut.find(w=>w.id===t);try{const w={};i&&(w.name=i);const y=a==="default"&&(d==null?void 0:d.status)==="planned"&&(d==null?void 0:d.budget_explicit)===!1;if(c&&!y&&(w.budget=o),Object.keys(w).length&&await g.updateSprint(t,w),a==="planned"){const $=Ut.filter(E=>E.status==="planned"&&E.id!==t);for(const E of $)await g.updateSprint(E.id,{budget:o})}a==="default"&&n&&await g.updateProject(n,{default_sprint_budget:o}),await In(),F(),_(`Budget updated${a==="planned"?" (and planned sprints)":a==="default"?" (and set as project default)":""}!`,"success")}catch(w){I("update budget",w)}return!1}const _h="The project has no default sprint budget, so this sprint (and later sprints that follow the default) will have no budget and arrears will not apply. Set a default in the project settings.";async function UE(e,t=null){const n=Ut.find(c=>c.id===e),i=n?le().find(c=>c.id===n.project_id):null;if(i&&i.default_sprint_budget===null&&!confirm(`${_h}

Follow the project default anyway?`))return;const s=c=>c==null?"unlimited":`${c} points`;t&&(t.disabled=!0);let o;try{o=await g.updateSprint(e,{budget_follows_default:!0})}catch(c){I("reset budget to project default",c),t&&(t.disabled=!1);try{await In()}catch{}return}const a=(o==null?void 0:o.name)||(n==null?void 0:n.name)||"Sprint",r=n&&"budget"in n?` (was ${s(n.budget)})`:"";let l;try{l=await In()!==!1}catch{l=!1}_(`'${a}' follows the project default budget again: ${s(o==null?void 0:o.budget)}${r}.`+(l?"":" Refresh to see it."),"success"),((o==null?void 0:o.budget)===null||(o==null?void 0:o.budget)===void 0)&&_(_h,"warning")}async function GE(e){const t=Ut.find(l=>l.id===e);if(!t)return;document.getElementById("modal-title").textContent="Close Sprint",document.getElementById("modal-content").innerHTML=`
        <div style="text-align: center; padding: 12px 0;">
            <p style="color: var(--text-secondary); margin-bottom: 16px;">Loading sprint details...</p>
        </div>
    `,z();const n=so;let i=0,s=!1,o=!1;try{const[l,c]=await Promise.all([g.getIssues({sprint_id:e,limit:500}),g.getRituals(t.project_id)]);i=l.filter(d=>n.includes(d.status)).length,s=c.some(d=>d.is_active&&d.trigger==="every_sprint")}catch(l){console.error("Failed to load sprint details:",l),o=!0}const a=t.points_spent||0,r=t.budget!==null&&t.budget!==void 0?`<strong>${a}</strong> / <strong>${t.budget}</strong> points spent`:`<strong>${a}</strong> points spent (no budget)`;document.getElementById("modal-content").innerHTML=`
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
    `}async function zE(e){try{const t=await g.closeSprint(e);await In(),Ih(),t.limbo?KE(t):_("Sprint completed!","success")}catch(t){I("complete sprint",t)}}async function Eo(){const e=Q();if(e)try{un=await g.getLimboStatus(e),VE()}catch(t){console.error("Failed to load limbo status:",t)}}function VE(){const e=document.getElementById("limbo-banner");if(e&&e.remove(),!un||!un.in_limbo)return;const t=document.createElement("div");t.id="limbo-banner",t.className="limbo-banner",t.innerHTML=`
        <div class="limbo-banner-content">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
            <span><strong>Sprint in Limbo</strong> - ${un.pending_rituals.length} ritual(s) pending</span>
            <button class="btn btn-small" data-action="show-limbo-details-modal">View Details</button>
        </div>
    `;const n=document.querySelector(".main-content");n&&n.insertBefore(t,n.firstChild)}function KE(e){const t=Q();document.getElementById("modal-title").textContent="Sprint In Limbo",document.getElementById("modal-content").innerHTML=`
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
    `,z(),WE(t)}async function WE(e){try{const t=await g.getLimboStatus(e),n=document.getElementById("limbo-rituals-list");if(!n)return;if(t.pending_rituals.length===0){n.innerHTML="<p>No pending rituals.</p>";return}n.innerHTML=t.pending_rituals.map(i=>`
            <div class="limbo-ritual-item">
                <div class="ritual-status">
                    ${i.attestation?i.attestation.approved_at?'<span class="ritual-done">✓</span>':'<span class="ritual-pending">⏳</span>':'<span class="ritual-todo">○</span>'}
                </div>
                <div class="ritual-info">
                    <div class="ritual-name">${u(i.name)} <span class="ritual-mode">(${u(i.approval_mode)})</span></div>
                    <div class="ritual-prompt markdown-body">${yt(i.prompt)}</div>
                    ${xd(i.attestation)}
                </div>
            </div>
        `).join("")}catch(t){console.error("Failed to load limbo rituals:",t)}}function Ed(){var t,n;if(!un)return;const e=Q();document.getElementById("modal-title").textContent="Limbo Status",(t=document.querySelector(".modal"))==null||t.classList.add("modal-wide"),document.getElementById("modal-content").innerHTML=`
        <div class="limbo-details">
            <p>Complete all pending rituals to exit limbo and activate the next sprint.</p>
            <div class="limbo-rituals-detail">
                ${un.pending_rituals.map(i=>`
                    <div class="limbo-ritual-detail-item">
                        <div class="ritual-header">
                            <span class="ritual-status-icon">
                                ${i.attestation?i.attestation.approved_at?"✓":"⏳":"○"}
                            </span>
                            <strong>${u(i.name)}</strong>
                            <span class="badge badge-ritual-${m(i.approval_mode)}">${u(i.approval_mode)}</span>
                        </div>
                        <div class="ritual-prompt markdown-body">${yt(i.prompt)}</div>
                        ${xd(i.attestation)}
                        ${YE(i,e)}
                    </div>
                `).join("")}
            </div>
            ${((n=un.completed_rituals)==null?void 0:n.length)>0?`
                <h4>Completed</h4>
                <div class="completed-rituals">
                    ${un.completed_rituals.map(i=>`
                        <div class="completed-ritual">
                            <div class="completed-ritual-header">✓ ${u(i.name)}</div>
                            ${xd(i.attestation)}
                        </div>
                    `).join("")}
                </div>
            `:""}
        </div>
    `,z()}function xd(e){return!e||!e.note?"":`
        <div class="ritual-attestation-note">
            <div class="attestation-note-header">
                <span class="attestation-by">${u(e.attested_by_name||"Unknown")}</span>
                ${e.attested_at?`<span class="attestation-time">${u(Ae(e.attested_at))}</span>`:""}
            </div>
            <div class="attestation-note-content markdown-body">${yt(e.note)}</div>
        </div>
    `}function YE(e,t){return e.attestation&&e.attestation.approved_at?'<div class="ritual-actions"><span class="text-success">Completed</span></div>':e.attestation&&!e.attestation.approved_at?`
            <div class="ritual-actions">
                <span class="text-warning">Pending approval</span>
                <button class="btn btn-small btn-primary" data-action="approve-ritual" data-ritual-id="${m(e.id)}" data-project-id="${m(t)}">Approve</button>
            </div>
        `:e.approval_mode==="gate"?`
            <div class="ritual-actions">
                <button class="btn btn-small btn-primary" data-action="complete-gate-ritual" data-ritual-id="${m(e.id)}" data-project-id="${m(t)}" data-ritual-name="${m(e.name)}" data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Complete</button>
            </div>
        `:'<div class="ritual-actions"><span class="text-muted">Awaiting agent attestation</span></div>'}async function Eh(e){for(const t of e)if(!Er.has(t))try{(await g.getSprints(t)).forEach(i=>{_r[i.id]=i}),Er.add(t)}catch(n){console.error("Failed to load sprints for project",t,n)}}function QE(){_r={},Er=new Set,xr=[],wd=[],_o=[],Sr={}}function ZE(e,t){t.forEach(n=>{_r[n.id]=n}),Er.add(e)}let Sr={};function XE(e){return Sr[e]}function xh(e,t){Sr[e]=t??null}function Ih(){Sr={}}ne({"retry-load-sprints":()=>In(),"view-sprint":(e,t,n)=>{if(!(e.type==="keydown"&&(n==null?void 0:n.tagName)==="BUTTON")){if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.sprintUrl,"_blank");return}Gi(t.sprintId)}},"stop-propagation":()=>{},"show-edit-budget-modal":(e,t)=>{const n=t.budget?parseFloat(t.budget):null;HE(t.sprintId,t.sprintName,n,t.projectId)},"follow-default-budget":(e,t,n)=>{UE(t.sprintId,n)},"show-limbo-details-modal":()=>{Ed()},"show-close-sprint-confirmation":(e,t)=>{GE(t.sprintId)},"handle-update-budget":(e,t)=>{FE(e,t.sprintId,t.projectId)},"close-modal":()=>{F()},"confirm-close-sprint":(e,t,n)=>{n.disabled=!0,F(),zE(t.sprintId)},"dismiss-limbo-modal":()=>{F(),Eo()},"approve-ritual":(e,t)=>{B_(t.ritualId,t.projectId)},"complete-gate-ritual":(e,t)=>{Zf(t.ritualId,t.projectId,t.ritualName,t.ritualArtifact||"",null,t.ritualNoteRequired==="1")},"scroll-to-budget-ledger":()=>{var e;(e=document.getElementById("sprint-budget-ledger"))==null||e.scrollIntoView({behavior:"smooth",block:"start"})},"navigate-sprint-issue":(e,t)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.issueUrl,"_blank");return}ve(t.issueId)},"create-sprint-document":async(e,t)=>{await yE(t.sprintId,t.projectId,()=>{Gi(t.sprintId,!1)})},"navigate-sprint-document":(e,t)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.documentUrl,"_blank");return}ke(t.documentId)}});function Id(e){return e?new Date(e).toLocaleDateString("en-US",{month:"short",day:"numeric"}):""}function JE(e){return{urgent:"Urgent",high:"High",medium:"Medium",low:"Low"}[e]||e}let Gt=[],Sd=[],Tr=-1,Td=null;const Sh=5,ex=new Set(["done","canceled"]),Th=new Set;function tx(){return Tr}function nx(e){Tr=e;const t=e>=0?document.querySelectorAll("#my-issues-list .issue-row")[e]:null;Td=(t==null?void 0:t.dataset.issueId)??null}const Lh=[{status:"in_progress",label:"In progress"},{status:"in_review",label:"In review"},{status:"todo",label:"Todo"},{status:"backlog",label:"Backlog"},{status:"done",label:"Done"},{status:"canceled",label:"Canceled"}];function Ah(e){const t=new Set(Lh.map(s=>s.status)),n=Lh.map(s=>({...s,issues:e.filter(o=>o.status===s.status)})),i=e.filter(s=>!t.has(s.status));return i.length&&n.push({status:"other",label:"Other",issues:i}),n.filter(s=>s.issues.length)}bt(e=>{e==="currentProject"&&C()==="my-issues"&&(zi(),xo(),Vi())});function Ze(){return Gt}function ai(e){Gt=e}let Ld=0;async function zi(){var o;const e=A(),t=J();if(!e||!t)return;const n=++Ld,i=(o=document.getElementById("my-issues-status-filter"))==null?void 0:o.value,s=Q();sx();try{const a={assignee_id:t.id,status:i||void 0,limit:1e3};let r;if(s?r=await g.getIssues({...a,project_id:s}):r=await g.getTeamIssues(e.id,a),n!==Ld)return;Gt=Ah(r).flatMap(l=>l.issues),C()==="my-issues"&&Nt(Gt),ri()}catch(a){if(n!==Ld)return;const r=document.getElementById("my-issues-list");r&&(r.innerHTML=Y({icon:W.dashboard,heading:"Failed to load issues",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-my-issues"},variant:"error"})),I("load issues",a)}}async function Vi({showLoading:e=!0}={}){const t=A();if(!t)return;const n=document.getElementById("dashboard-activity-list");e&&n&&(n.innerHTML=`
            <div class="activity-item">
                <div class="activity-icon">⏳</div>
                <div class="activity-content">
                    <span class="activity-text">Loading activity...</span>
                </div>
            </div>
        `);try{const i=Q();Sd=await g.getTeamActivities(t.id,0,10,{projectId:i}),ix()}catch{n&&(n.innerHTML=Y({icon:W.activity,heading:"Failed to load activity",description:"Check your connection and try again",variant:"error"}))}}function ix(){const e=document.getElementById("dashboard-activity-list");if(e){if(!Sd.length){e.innerHTML=Y({icon:W.activity,heading:"No recent activity",description:"Create or update issues to see activity here"});return}e.innerHTML=Sd.map(t=>{let n="";if(t.issue_identifier)n=` on <a href="#" class="activity-issue-link" data-action="navigate-to-issue-by-identifier" data-identifier="${m(t.issue_identifier)}"><strong>${u(t.issue_identifier)}</strong></a>`;else if(t.document_id&&t.document_title){const s=t.document_icon||"📄";n=` <a href="#" class="activity-doc-link" data-action="view-document" data-document-id="${m(t.document_id)}"><strong>${s} ${u(t.document_title)}</strong></a>`}else t.document_title&&(n=` <strong>${t.document_icon||"📄"} ${u(t.document_title)}</strong>`);const i=Jr(t);return`
        <div class="activity-item">
            <div class="activity-icon" aria-hidden="true">${Xg(t.activity_type)}</div>
            <div class="activity-content">
                <span class="activity-text">${Ho(t)}${n}</span>
                <span class="activity-actor">by ${u(i)}</span>
                <time class="activity-time" datetime="${m(t.created_at||"")}">${Ae(t.created_at)}</time>
            </div>
        </div>
    `}).join("")}}function sx(){const e=document.getElementById("my-issues-list");e&&(e.innerHTML=Array(5).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge"></div>
                </div>
            </div>
        </div>
    `).join(""))}function Ch(){zi()}function ri(){var a,r;const e=document.getElementById("my-issues-list");if(!e)return;e.classList.add("issue-list-linear");const t=Ah(Gt);Gt=t.flatMap(l=>l.issues),C()==="my-issues"&&Nt(Gt),Tr=-1;const n=document.getElementById("my-issues-count");if(n&&(n.textContent=Gt.length?String(Gt.length):""),Gt.length===0){e.innerHTML=Y({icon:W.dashboard,heading:"No issues assigned to you",description:"Issues assigned to you will appear here"});return}const i=document.activeElement,s=e.contains(i)?(a=i.closest(".issue-row"))==null?void 0:a.dataset.issueId:null,o=s?(r=i.dataset)==null?void 0:r.dropdownType:null;if(e.innerHTML=t.map(l=>{const c=ex.has(l.status)&&!Th.has(l.status)&&l.issues.length>Sh,d=c?l.issues.slice(0,Sh):l.issues;return`
        <div class="dash-group" role="group" aria-labelledby="dash-group-${l.status}">
            <h4 class="dash-group-header" id="dash-group-${l.status}">
                <span class="dash-group-dot status-${l.status}" aria-hidden="true"></span>
                ${u(l.label)} <span class="dash-group-count">${l.issues.length}</span>
            </h4>
            ${d.map(p=>pi(p)).join("")}
            ${c?`<button type="button" class="dash-group-more" data-action="dash-show-all" data-status="${l.status}">Show all ${l.issues.length}</button>`:""}
        </div>`}).join(""),s){const l=[...e.querySelectorAll(".issue-row")].find(d=>d.dataset.issueId===s),c=l&&(o?l.querySelector(`[data-dropdown-type="${o}"]`):l.querySelector(".issue-title"));c==null||c.focus({preventScroll:!0})}if(Td){const l=[...e.querySelectorAll(".issue-row")],c=l.findIndex(d=>d.dataset.issueId===Td);c!==-1&&(l[c].classList.add("keyboard-selected"),Tr=c)}}let Ad=0,Lr=[],Bh=null;async function xo(){var a;const e=document.getElementById("dashboard-sprint-status");if(!e)return;const t=++Ad,n=Q(),i=`${((a=A())==null?void 0:a.id)??""}:${n??""}`;i!==Bh&&(Bh=i,Io=!1),Lr=[];const s=le(),o=n?s.filter(r=>r.id===n):s;if(!o.length){e.innerHTML="";return}try{const r=o.map(async c=>{try{const d=await g.getCurrentSprint(c.id);if(!d)return null;let p={},f=!1;if(!n)return{project:c,sprint:d,statusCounts:p};try{const h=await g.getIssues({sprint_id:d.id,project_id:c.id,limit:500});for(const v of h)p[v.status]=(p[v.status]||0)+1}catch(h){console.error(`Failed to load issue counts for sprint ${d.id}:`,h),f=!0}return{project:c,sprint:d,statusCounts:p,countsFailed:f}}catch(d){return console.error(`Failed to load current sprint for project ${c.id}:`,d),null}}),l=(await Promise.all(r)).filter(Boolean);if(t!==Ad)return;Lr=l,qh(l,{single:!!n})}catch(r){if(t!==Ad)return;console.error("Failed to load sprint status:",r),e.innerHTML=Y({icon:W.dashboard,heading:"Couldn't load sprint status",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-sprint-status"},variant:"error"})}}const Dh=5;let Io=!1;const Mh=["done","in_review","in_progress","todo","backlog"];function Ar(e){const t=e.points_spent||0,n=e.budget!==null&&e.budget!==void 0,i=n?e.budget:null,s=n&&t>i,o=n?i>0?Math.min(100,Math.round(t/i*100)):t>0?100:0:null,a=e.limbo?"limbo":s?"arrears":n&&o>=80?"near":"";return{spent:t,budget:i,hasBudget:n,overBudget:s,pct:o,state:a}}function ox(e){const t=({sprint:n})=>{const i=Ar(n);return n.limbo?[0,0]:i.overBudget?[1,-(i.spent-i.budget)]:i.hasBudget?[2,-i.pct]:[3,-i.spent]};return e.map((n,i)=>({d:n,r:t(n),i})).sort((n,i)=>n.r[0]-i.r[0]||n.r[1]-i.r[1]||n.i-i.i).map(n=>n.d)}function ax(e){if(!e.activated_at)return null;const t=Date.now()-new Date(e.activated_at);return Number.isFinite(t)?Math.max(0,Math.floor(t/864e5))+1:null}function rx(e){return e.hasBudget?e.overBudget?`<strong>${e.spent-e.budget}</strong> pts over budget <span class="sprint-focus-muted">· ${e.spent}/${e.budget}</span>`:`<strong>${e.budget-e.spent}</strong> pts left <span class="sprint-focus-muted">· ${e.spent}/${e.budget}</span>`:`<strong>${e.spent}</strong> pts spent <span class="sprint-focus-muted">· no budget</span>`}function lx(e,t){return e.limbo?'<span class="badge badge-warning" title="Closed, waiting on sprint rituals">Limbo</span>':t.overBudget?'<span class="badge badge-danger" title="Over budget: close the sprint to keep working">Arrears</span>':""}const cx={near:"is-near",arrears:"is-over",limbo:"is-limbo"};function Rh(e){return cx[e.state]||""}function jh(e){return`<span class="meter ${Rh(e)}" aria-hidden="true"><span class="meter-fill" style="width: ${e.pct}%"></span></span>`}function dx(e,t){return e.limbo?"in limbo":t.overBudget?"in arrears":t.state==="near"?"nearly spent":""}function Ph(e){return`data-action="view-sprint" data-sprint-id="${m(e.id)}" data-sprint-url="/sprint/${m(e.id)}"`}function ux({sprint:e,statusCounts:t,countsFailed:n}){const i=Ar(e),s=t||{},o=Object.values(s).reduce((d,p)=>d+p,0),a=ax(e),r=n?"Issue counts unavailable":o?`${o} issue${o===1?"":"s"}`:"No issues planned",l=[a?`Day ${a}`:"",r].filter(Boolean).join(" · ");let c="";return e.limbo?c="Closed and waiting on sprint rituals before the next sprint starts.":i.overBudget&&(c="Over budget. Close the sprint to keep moving tickets."),`
        <button type="button" class="sprint-focus ${i.state}" ${Ph(e)}>
            <span class="sprint-focus-top">
                <span class="sprint-focus-name">${u(e.name)}</span>
                ${lx(e,i)}
                <span class="sprint-focus-meta">${u(l)}</span>
            </span>
            <span class="sprint-focus-headline">${rx(i)}</span>
            ${i.hasBudget?jh(i):""}
            ${o?`
                <span class="sprint-issue-breakdown">
                    <span class="sprint-stacked-bar" aria-hidden="true">
                        ${Mh.filter(d=>s[d]).map(d=>`<span class="sprint-stacked-segment status-${d}" style="width: ${s[d]/o*100}%"></span>`).join("")}
                    </span>
                    <span class="sprint-status-counts">
                        ${Mh.filter(d=>s[d]).map(d=>`<span class="sprint-count-label status-${d}">${s[d]} ${Re(d)}</span>`).join("")}
                    </span>
                </span>
            `:""}
            ${c?`<span class="sprint-focus-note ${i.state}">${c}</span>`:""}
        </button>
    `}function px({project:e,sprint:t}){const n=Ar(t),i=n.hasBudget?`${n.spent}/${n.budget}`:`${n.spent}`,s=dx(t,n),o=`${e.name}: ${t.name}, ${n.hasBudget?`${n.spent} of ${n.budget} pts`:`${n.spent} pts, no budget`}${s?`, ${s}`:""}`;return`
        <li>
            <button type="button" class="sprint-row ${n.state}" ${Ph(t)} title="${m(o)}">
                <span class="state-dot ${Rh(n)}" aria-hidden="true"></span>
                <span class="sprint-row-project">${u(e.name)}</span>
                <span class="sprint-row-sprint">${u(t.name)}</span>
                ${n.hasBudget?jh(n):'<span class="sprint-row-nometer" aria-hidden="true"></span>'}
                <span class="meter-label">${i}<span class="sprint-row-unit"> pts</span>${n.hasBudget?"":'<span class="sr-only">, no budget</span>'}</span>
                ${s?`<span class="sr-only">, ${s}</span>`:""}
            </button>
        </li>
    `}function qh(e,{single:t=e.length===1&&!!Q()}={}){const n=document.getElementById("dashboard-sprint-status");if(!n)return;if(!e.length){n.innerHTML="";return}if(t){n.innerHTML=`
            <div class="section-header">
                <h3>Current sprint</h3>
            </div>
            ${ux(e[0])}
        `;return}const i=ox(e),s=i.filter(({sprint:d})=>d.limbo).length,o=i.filter(({sprint:d})=>!d.limbo&&Ar(d).overBudget).length,a=[o?`${o} in arrears`:"",s?`${s} in limbo`:""].filter(Boolean).join(" · "),r=i.length>Dh,l=Io?i:i.slice(0,Dh),c=i.length-l.length;n.innerHTML=`
        <div class="section-header">
            <h3>Active sprints</h3>
            <span class="section-count">${i.length}</span>
            ${a?`<span class="sprint-attention">${a}</span>`:""}
        </div>
        <ul class="sprint-rows" id="dashboard-sprint-rows">
            ${l.map(px).join("")}
        </ul>
        ${r?`<button type="button" class="dash-group-more sprint-rows-more" data-action="dash-sprints-toggle" aria-expanded="${Io}" aria-controls="dashboard-sprint-rows">${c>0?`Show all ${i.length}`:"Show fewer"}</button>`:""}
    `}ne({"filter-my-issues":()=>Ch(),"navigate-to-issue-by-identifier":(e,t)=>{e.preventDefault(),sr(t.identifier)},"retry-load-my-issues":()=>zi(),"dash-show-all":(e,t)=>{Th.add(t.status),ri()},"retry-load-sprint-status":()=>xo(),"dash-sprints-toggle":()=>{var e;Lr.length&&(Io=!Io,qh(Lr,{single:!1}),(e=document.querySelector('#dashboard-sprint-status [data-action="dash-sprints-toggle"]'))==null||e.focus())}});const Nh=[{id:"none",label:"No template",title:"",description:""},{id:"bug",label:"Bug report",title:"Bug: ",description:`## Summary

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
`}];function So(e=null){const t=e||Q()||"";eg([]);const n=le().map(a=>`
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
                        ${ft("backlog")}
                        <span id="create-issue-status-label">Backlog</span>
                    </button>
                    <button type="button" class="toolbar-btn" data-action="toggle-create-dropdown" data-dropdown-type="priority">
                        ${kt("no_priority")}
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
                                ${Nh.map(a=>`<option value="${a.id}">${a.label}</option>`).join("")}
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
    `,Wm(document.getElementById("create-issue-project")),z(),Rr(),Sc("the title and description");const i=document.getElementById("create-issue-title"),s=document.getElementById("create-issue-description"),o=k$();o.title&&(i.value=o.title),o.description&&(s.value=o.description),i.addEventListener("input",()=>{Pm(i.value,s.value)}),s.addEventListener("input",()=>{Pm(i.value,s.value)}),i.focus()}function mx(){const e=document.getElementById("create-issue-options-panel"),t=document.getElementById("more-options-toggle");if(e&&t){const n=e.classList.toggle("collapsed");t.classList.toggle("expanded"),e.toggleAttribute("inert",n),t.setAttribute("aria-expanded",String(!n))}}function fx(e){const t=Nh.find(s=>s.id===e);if(!t)return;const n=document.getElementById("create-issue-title"),i=document.getElementById("create-issue-description");n&&t.title!==void 0&&(n.value=t.title),i&&t.description!==void 0&&(i.value=t.description)}function Oh(e,t){const n=le().find(i=>i.id===t);eg([]),document.getElementById("modal-title").textContent="",document.getElementById("modal-content").innerHTML=`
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
                        ${ft("backlog")}
                        <span id="create-issue-status-label">Backlog</span>
                    </button>
                    <button type="button" class="toolbar-btn" data-action="toggle-create-dropdown" data-dropdown-type="priority">
                        ${kt("no_priority")}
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
    `,z(),Rr(),document.getElementById("create-issue-title").focus()}async function hx(e,t){const n=document.getElementById("create-issue-title").value.trim(),i=document.getElementById("create-issue-description").value.trim(),s=document.getElementById("create-issue-status").value,o=document.getElementById("create-issue-priority").value,a=document.getElementById("create-issue-type").value||"task",r=document.getElementById("create-issue-assignee").value||null,l=document.getElementById("create-issue-estimate").value,c=l?parseInt(l):null;if(!n){_("Please enter a title","error");return}try{const d=await g.createIssue(t,{title:n,description:i||null,status:s,priority:o,issue_type:a,assignee_id:r,estimate:c,label_ids:Jh(),parent_id:e});F(),_(`Created sub-issue ${d.identifier}`,"success"),ve(e)}catch(d){I("create sub-issue",d)}}async function gx(e,t,n){var a,r;an();const s=(n||t.currentTarget).getBoundingClientRect(),o=document.createElement("div");if(o.className="inline-dropdown dropdown-positioning",o.style.top=`${s.top-8}px`,o.style.left=`${s.left}px`,o.style.transform="translateY(-100%)",o.style.animation="none",e==="status"){const l=document.getElementById("create-issue-status").value;o.innerHTML=`
            <div class="dropdown-header">Status</div>
            ${rf.map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="status" data-value="${c}" data-label="${m(Re(c))}">
                    ${ft(c)}
                    <span>${Re(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="priority"){const l=document.getElementById("create-issue-priority").value;o.innerHTML=`
            <div class="dropdown-header">Priority</div>
            ${Dc.map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="priority" data-value="${c}" data-label="${m(He(c))}">
                    ${kt(c)}
                    <span>${He(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="type"){const l=document.getElementById("create-issue-type").value;o.innerHTML=`
            <div class="dropdown-header">Type</div>
            ${["task","bug","feature","chore","docs","tech_debt","refactor","epic"].map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="type" data-value="${c}" data-label="${m(Ye(c))}">
                    <span class="issue-type-badge type-${c}">${Ye(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="labels")if(!A())o.innerHTML='<div class="dropdown-header">Select a team first</div>';else{let l=Ac(),c=!1;if(l.length===0)try{l=await g.getLabels(A().id),to(l)}catch(d){console.error("Failed to load labels:",d),c=!0}Md(o,{failed:c}),document.body.appendChild(o),requestAnimationFrame(()=>{requestAnimationFrame(()=>{o.classList.remove("dropdown-positioning")})}),Js(o,{multiSelect:!0});return}else if(e==="assignee"){const l=document.getElementById("create-issue-assignee").value,c=mo({keepId:l});o.innerHTML=`
            <div class="dropdown-header">Assignee</div>
            <button class="dropdown-option ${l?"":"selected"}" data-action="set-create-field" data-field="assignee" data-value="" data-label="Assignee">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>
                <span>Unassigned</span>
            </button>
            ${c.length===0?`
                <div class="dropdown-empty">No team members or agents found</div>
            `:c.map(({assignee:d,indent:p})=>{const f=Lt(d)||"User";return`
                <button class="dropdown-option ${d.id===l?"selected":""}" data-action="set-create-field" data-field="assignee" data-value="${m(d.id)}" data-label="${m(f)}">
                    ${vt(d,"avatar-small")}
                    <span>${or(d,p)}</span>
                </button>
            `}).join("")}
        `}else if(e==="estimate"){const l=document.getElementById("create-issue-estimate").value,c=(a=document.getElementById("create-issue-project"))==null?void 0:a.value,d=Ri(c);o.innerHTML=`
            <div class="dropdown-header">Estimate</div>
            ${d.map(p=>{const f=p.value===null?"":String(p.value);return`
                <button class="dropdown-option ${f===l?"selected":""}${p.value===0?" dropdown-option-zero-estimate":""}" data-action="set-create-field" data-field="estimate" data-value="${m(f)}" data-label="${m(p.value!==null?p.label:"Estimate")}"${p.value===0?` title="${m(jc)}"`:""}>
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
                `}catch{o.innerHTML='<div class="dropdown-header">Failed to load sprints</div>'}}document.body.appendChild(o),requestAnimationFrame(()=>{requestAnimationFrame(()=>{o.classList.remove("dropdown-positioning")})}),Js(o)}function vx(){const e=document.getElementById("create-issue-sprint"),t=document.getElementById("create-issue-sprint-label");e&&(e.value=""),t&&(t.textContent="Sprint")}function bx(e,t,n){document.getElementById(`create-issue-${e}`).value=t,document.getElementById(`create-issue-${e}-label`).textContent=n,Tc();const i=u(n),s=document.querySelector(`.create-issue-modal .toolbar-btn[data-action="toggle-create-dropdown"][data-dropdown-type="${e}"]`);if(e==="status")s&&(s.innerHTML=`${ft(t)}<span id="create-issue-status-label">${i}</span>`);else if(e==="priority")s&&(s.innerHTML=`${kt(t)}<span id="create-issue-priority-label">${i}</span>`);else if(e==="type"){const o=document.getElementById("create-issue-type-btn");o&&(o.innerHTML=`<span class="issue-type-badge type-${t}">${Ye(t)}</span><span id="create-issue-type-label">${i}</span>`)}an(),s==null||s.focus()}async function Hh({keepOpen:e=!1}={}){var w,y;const t=document.getElementById("create-issue-project").value,n=document.getElementById("create-issue-title").value.trim(),i=document.getElementById("create-issue-description").value.trim(),s=document.getElementById("create-issue-status").value,o=document.getElementById("create-issue-priority").value,a=document.getElementById("create-issue-type").value||"task",r=document.getElementById("create-issue-assignee").value||null,l=document.getElementById("create-issue-estimate").value,c=l?parseInt(l):null,d=((w=document.getElementById("create-issue-sprint"))==null?void 0:w.value)||null,p=(y=document.getElementById("create-issue-due-date"))==null?void 0:y.value,f=p?new Date(`${p}T00:00:00Z`).toISOString():null;if(!t){_("Please select a project","error");return}if(!n){_("Please enter a title","error");return}const h=document.getElementById("btn-create-issue"),v=document.getElementById("btn-create-and-new");h&&(h.disabled=!0),v&&(v.disabled=!0);try{const k=await g.createIssue(t,{title:n,description:i||null,status:s,priority:o,issue_type:a,assignee_id:r,estimate:c,sprint_id:d,label_ids:Jh(),due_date:f});_(`Created ${k.identifier}`,"success"),_$(),C()==="issues"?Vt():C()==="my-issues"&&zi(),e?(document.getElementById("create-issue-title").value="",document.getElementById("create-issue-description").value="",W$(),document.getElementById("create-issue-title").focus()):(F(),ve(k.id))}catch(k){I("create issue",k)}finally{h&&(h.disabled=!1),v&&(v.disabled=!1)}}async function yx(){await Hh({keepOpen:!1})}async function wx(){await Hh({keepOpen:!0})}ne({"toggle-create-dropdown":(e,t,n)=>{gx(t.dropdownType,e,n)},"set-create-field":(e,t)=>{bx(t.field,t.value,t.label)},"create-issue-submit":()=>{yx()},"create-issue-and-new":()=>{wx()},"update-create-project":()=>{vx()},"apply-template":e=>{fx(e.target.value)},"toggle-create-options":()=>{mx()},"create-sub-issue-submit":(e,t)=>{hx(t.parentId,t.projectId)}});function To(e){if(!e||typeof e!="object")return!1;let t=!1;e.open_children&&e.open_children.message&&(_(e.open_children.message,"warning"),t=!0);const n=e.parent_prompt;return n&&n.id&&($x(n,e.project_id),t=!0),t}function $x(e,t){const n=document.getElementById("modal-title"),i=document.getElementById("modal-content");!n||!i||(n.textContent=`Close ${e.identifier}?`,i.innerHTML=`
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
    `,z())}async function kx(e,t){try{const n=await g.updateIssue(e,{status:"done"});F(),_(`${t} closed`,"success"),To(n)}catch(n){I(`close ${t}`,n)}}ne({"parent-prompt-dismiss":()=>F(),"parent-prompt-close":(e,t)=>kx(t.parentId,t.identifier),"parent-prompt-add":(e,t)=>{F(),Oh(t.parentId,t.projectId)}});function Sn(){const e=document.getElementById("status-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function li(){const e=document.getElementById("priority-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function ci(){const e=document.getElementById("label-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function di(){const e=document.getElementById("exclude-label-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function Cr(){const e=document.getElementById("group-by-select");return e?e.value:""}const Fh=[{key:"status",label:"Status"},{key:"priority",label:"Priority"},{key:"type",label:"Type"},{key:"assignee",label:"Assignee"},{key:"sprint",label:"Sprint"},{key:"labels",label:"Labels"},{key:"exclude_labels",label:"Exclude Labels"}],Cd=["done","canceled"],_x=so,Ex="all";function Uh(e,t){return e.length===t.length&&t.every(n=>e.includes(n))}function Ki(e=Sn()){return e.length===0?"all":Uh(e,so)?"open":Uh(e,Cd)?"closed":null}function Gh(e){var t,n,i;switch(e){case"status":{const s=Ki();return s==="all"?0:s?1:Sn().length}case"priority":return li().length;case"type":return(t=document.getElementById("issue-type-filter"))!=null&&t.value?1:0;case"assignee":return(n=document.getElementById("assignee-filter"))!=null&&n.value?1:0;case"sprint":return(i=document.getElementById("sprint-filter"))!=null&&i.value?1:0;case"labels":return ci().length;case"exclude_labels":return di().length;default:return 0}}function Bd(){let e=0;return Fh.forEach(t=>{e+=Gh(t.key)}),e}function zh(){var v,w,y,k,$,E;const e=new URLSearchParams,t=Sn(),n=li(),i=ci(),s=di(),o=(v=document.getElementById("assignee-filter"))==null?void 0:v.value,a=Q()||"",r=(w=document.getElementById("sprint-filter"))==null?void 0:w.value,l=(y=document.getElementById("issue-type-filter"))==null?void 0:y.value,c=(k=document.getElementById("group-by-select"))==null?void 0:k.value,d=($=document.getElementById("sort-by-select"))==null?void 0:$.value,p=Ki(t);p==="all"?e.append("status",Ex):p!=="open"&&t.forEach(L=>e.append("status",L)),n.forEach(L=>e.append("priority",L)),i.forEach(L=>e.append("label",L)),s.forEach(L=>e.append("exclude_label",L)),o&&e.set("assignee",o),a&&e.set("project",Mi(a)),r&&e.set("sprint",r),l&&e.set("issue_type",l),c&&e.set("groupBy",c),d&&d!=="created-desc"&&e.set("sort",d);const f=e.toString(),h=f?`/issues?${f}`:"/issues";history.replaceState({view:"issues"},"",h),w$((E=A())==null?void 0:E.id,f)}function xx(e){var y;let t=new URLSearchParams(window.location.search);if(!["status","priority","label","exclude_label","assignee","sprint","issue_type","groupBy","sort","project"].some(k=>t.has(k))){const k=y$((y=A())==null?void 0:y.id);if(k){t=new URLSearchParams(k);const $=`/issues?${t.toString()}`;history.replaceState({view:"issues"},"",$)}}const s=t.getAll("status"),o=document.getElementById("status-filter-dropdown");if(o&&(s.length>0||!o.dataset.statusApplied)){const k=s.length>0?s:_x;o.querySelectorAll('input[type="checkbox"]').forEach(E=>{E.checked=k.includes(E.value)}),o.dataset.statusApplied="true",Vh()}const a=t.getAll("priority");if(a.length>0){const k=document.getElementById("priority-filter-dropdown");k&&(k.querySelectorAll('input[type="checkbox"]').forEach(E=>{E.checked=a.includes(E.value)}),Kh())}const r=t.get("assignee");r&&Jk(r);const l=ao(t.get("project")),c=le();l&&(c.length?c.some(k=>k.id===l):gk(l))&&(e(!0),Tt(l),e(!1));const d=t.get("sprint");if(d){const k=document.getElementById("sprint-filter");k&&(k.value=d)}const p=t.get("issue_type");if(p){const k=document.getElementById("issue-type-filter");k&&(k.value=p)}const f=t.getAll("label");if(f.length>0){const k=document.getElementById("label-filter-dropdown");k&&(k.querySelectorAll('input[type="checkbox"]').forEach(E=>{E.checked=f.includes(E.value)}),Br())}const h=t.getAll("exclude_label");if(h.length>0){const k=document.getElementById("exclude-label-filter-dropdown");k&&(k.querySelectorAll('input[type="checkbox"]').forEach(E=>{E.checked=h.includes(E.value)}),Dr())}const v=t.get("groupBy");if(v){const k=document.getElementById("group-by-select");k&&(k.value=v)}const w=t.get("sort");if(w){const k=document.getElementById("sort-by-select");k&&(k.value=w)}}function Vh(){const e=Sn(),t=document.getElementById("status-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(!n)return;const i=Ki(e);i==="all"?n.textContent="All Statuses":i==="open"||i==="closed"?n.textContent=i==="open"?"Open":"Closed":e.length===1?n.textContent=Re(e[0]):n.innerHTML=`${e.length} statuses<span class="multi-select-badge">${e.length}</span>`}function Kh(){const e=li(),t=document.getElementById("priority-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");n&&(e.length===0?n.textContent="All Priorities":e.length===1?n.textContent=He(e[0]):n.innerHTML=`${e.length} priorities<span class="multi-select-badge">${e.length}</span>`)}function Br(){var i,s;const e=ci(),t=document.getElementById("label-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(n)if(e.length===0)n.textContent="All Labels";else if(e.length===1){const o=t.querySelector(`input[value="${e[0]}"]`),a=((s=(i=o==null?void 0:o.closest("label"))==null?void 0:i.querySelector(".label-name"))==null?void 0:s.textContent)||"1 Label";n.textContent=a}else n.textContent=`${e.length} Labels`}function Dr(){var i,s;const e=di(),t=document.getElementById("exclude-label-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(n)if(e.length===0)n.textContent="Exclude Labels";else if(e.length===1){const o=t.querySelector(`input[value="${e[0]}"]`),a=((s=(i=o==null?void 0:o.closest("label"))==null?void 0:i.querySelector(".label-name"))==null?void 0:s.textContent)||"1 Label";n.textContent=`Excl: ${a}`}else n.textContent=`Excl: ${e.length} Labels`}async function Wh(){if(!A())return;let e;try{e=await g.getLabels(A().id)}catch(t){console.error("Failed to load labels for filter:",t);return}Yh("label-filter-dropdown",e,"update-label-filter","clear-label-filter"),Yh("exclude-label-filter-dropdown",e,"update-exclude-label-filter","clear-exclude-label-filter")}function Yh(e,t,n,i){const s=document.getElementById(e);if(!s)return;const o=s.querySelector(".multi-select-options");o.innerHTML="",t.length===0?o.innerHTML='<div class="multi-select-empty">No labels available</div>':t.forEach(r=>{const l=document.createElement("label");l.className="multi-select-option",l.innerHTML=`
                <input type="checkbox" value="${r.id}" data-action="${n}">
                <span class="label-badge" style="background: ${re(r.color)}; color: white; padding: 2px 6px; border-radius: 4px; font-size: 12px;">
                    <span class="label-name">${u(r.name)}</span>
                </span>
            `,o.appendChild(l)});const a=document.createElement("div");a.className="multi-select-actions",a.innerHTML=`<button type="button" class="btn btn-small" data-action="${i}">Clear</button>`,o.appendChild(a)}const Qh=Bc,Ix=["task","bug","feature","chore","docs","tech_debt","refactor","epic"];let zt=[],Zh=Promise.resolve();const Sx={status:"status",priority:"priority",type:"issue_type",assignee:"assignee_id",sprint:"sprint_id"};let Wi=null;function Tx(e){Wi=e}function pn(e){return Wi==null?void 0:Wi.get(e)}function Mr(e){const t=document.querySelectorAll(`.issue-row[data-issue-id="${e}"]`);for(const n of t)if(!n.closest(".view.hidden"))return n;return t[0]||null}const Lx={status:"status",priority:"priority",assignee_id:"assignee",estimate:"estimate",sprint_id:"sprint"};function Xh(e,t){const n={ArrowDown:1,ArrowUp:-1,Home:"first",End:"last"}[e.key];if(n===void 0)return!1;const i=Array.from(t.querySelectorAll(".dropdown-option[data-action]"));if(i.length===0)return!1;e.preventDefault();const s=i.indexOf(document.activeElement);let o;return n==="first"?o=i[0]:n==="last"?o=i[i.length-1]:n===1?o=i[s<0?0:Math.min(i.length-1,s+1)]:o=i[s<0?i.length-1:Math.max(0,s-1)],o&&o.focus(),!0}function ui(){return!!document.querySelector(".inline-dropdown")}function Jh(){return zt}function eg(e){zt=e}async function Dd(e,t,n,i){var p,f,h,v;e.preventDefault(),an();const o=(i||e.currentTarget).getBoundingClientRect(),a=document.createElement("div");if(a.className="inline-dropdown",t==="status")a.innerHTML=`
            <div class="dropdown-header">Change status...</div>
            ${Qh.map((w,y)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="status" data-value="${w}">
                    ${ft(w)}
                    <span>${Re(w)}</span>
                    <span class="dropdown-shortcut">${y+1}</span>
                </button>
            `).join("")}
        `;else if(t==="priority")a.innerHTML=`
            <div class="dropdown-header">Change priority...</div>
            ${Dc.map((w,y)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="priority" data-value="${w}">
                    ${kt(w)}
                    <span>${He(w)}</span>
                    <span class="dropdown-shortcut">${y}</span>
                </button>
            `).join("")}
        `;else if(t==="type")a.innerHTML=`
            <div class="dropdown-header">Change type...</div>
            ${Ix.map(w=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="issue_type" data-value="${w}">
                    <span class="issue-type-badge type-${w}">${Ye(w)}</span>
                </button>
            `).join("")}
        `;else if(t==="assignee"){const w=me(),y=te().find($=>$.id===n)||Ze().find($=>$.id===n)||((w==null?void 0:w.id)===n?w:null)||pn(n),k=mo({keepId:(y==null?void 0:y.assignee_id)||null});a.innerHTML=`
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
                    ${vt($,"avatar-small")}
                    <span>${or($,E)}</span>
                    ${L<9?`<span class="dropdown-shortcut">${L+1}</span>`:""}
                </button>
            `).join("")}
        `}else if(t==="estimate"){const w=document.querySelector(`.issue-row[data-issue-id="${n}"]`),y=(w==null?void 0:w.dataset.projectId)||((p=me())==null?void 0:p.project_id),k=Ri(y);a.innerHTML=`
            <div class="dropdown-header">Set estimate...</div>
            ${k.map(($,E)=>`
                <button class="dropdown-option${$.value===0?" dropdown-option-zero-estimate":""}" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="estimate" data-value="${$.value}"${$.value===0?` title="${m(jc)}"`:""}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                    <span>${$.label}</span>
                    ${E<9&&$.value!==0?`<span class="dropdown-shortcut">${E}</span>`:""}
                </button>
            `).join("")}
        `}else if(t==="labels"){const w=te(),y=Ze(),k=me(),$=w.find(x=>x.id===n)||y.find(x=>x.id===n)||pn(n)||k,E=new Set((($==null?void 0:$.labels)||[]).map(x=>x.id));a.innerHTML='<div class="dropdown-header">Loading labels...</div>',a.classList.add("dropdown-positioning"),document.body.appendChild(a);const L=a.getBoundingClientRect();let q=o.bottom+4,U=o.left;U+L.width>window.innerWidth-8&&(U=o.right-L.width),q+L.height>window.innerHeight-8&&(q=o.top-L.height-4),a.style.top=`${q}px`,a.style.left=`${Math.max(8,U)}px`,Js(a,{multiSelect:!0});let P=[];const oe=A();if(oe)try{P=await g.getLabels(oe.id)}catch(x){console.error("Failed to load labels:",x)}if(!a.parentNode)return;ng(a,n,P,E);const Z=a.getBoundingClientRect();let S=o.bottom+4,G=o.left;G+Z.width>window.innerWidth-8&&(G=o.right-Z.width),S+Z.height>window.innerHeight-8&&(S=o.top-Z.height-4),a.style.top=`${S}px`,a.style.left=`${Math.max(8,G)}px`,a.classList.remove("dropdown-positioning");return}else if(t==="sprint"){const w=te(),y=Ze(),k=me(),$=w.find(M=>M.id===n)||y.find(M=>M.id===n)||pn(n)||k,E=($==null?void 0:$.project_id)||((f=document.querySelector(`.issue-row[data-issue-id="${n}"]`))==null?void 0:f.dataset.projectId);a.innerHTML='<div class="dropdown-header">Loading sprints...</div>',a.classList.add("dropdown-positioning"),document.body.appendChild(a);const L=a.getBoundingClientRect();let q=o.bottom+4,U=o.left;U+L.width>window.innerWidth-8&&(U=o.right-L.width),q+L.height>window.innerHeight-8&&(q=o.top-L.height-4),a.style.top=`${q}px`,a.style.left=`${Math.max(8,U)}px`,Js(a);let P=[];if(E)try{P=await g.getSprints(E),ZE(E,P)}catch(M){console.error("Failed to load sprints:",M)}if(!a.parentNode)return;const oe=P.filter(M=>M.status!=="completed"||M.id===($==null?void 0:$.sprint_id));a.innerHTML=`
            <div class="dropdown-header">Assign to sprint...</div>
            <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="sprint_id" data-value="__null__">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                <span>No Sprint</span>
                <span class="dropdown-shortcut">0</span>
            </button>
            ${oe.map((M,R)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="sprint_id" data-value="${m(M.id)}">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                    <span>${u(M.name)}${M.status==="active"?" (Active)":""}</span>
                    ${R<9?`<span class="dropdown-shortcut">${R+1}</span>`:""}
                </button>
            `).join("")}
        `;const Z=a.getBoundingClientRect();let S=o.bottom+4,G=o.left;G+Z.width>window.innerWidth-8&&(G=o.right-Z.width),S+Z.height>window.innerHeight-8&&(S=o.top-Z.height-4),a.style.top=`${S}px`,a.style.left=`${Math.max(8,G)}px`,a.classList.remove("dropdown-positioning");const x=M=>{const R=M.key;if(R==="Escape"||R==="Tab"){an(),document.removeEventListener("keydown",x),Xs(null);return}if(Xh(M,a))return;const fe=parseInt(R);if(isNaN(fe))return;const nt=a.querySelectorAll(".dropdown-option");let it=!1;fe===0?(Yi(n,"sprint_id",null),it=!0):fe>=1&&fe<nt.length&&(nt[fe].click(),it=!0),it&&(document.removeEventListener("keydown",x),Xs(null))};Xs(x),document.addEventListener("keydown",x),(h=a.querySelector(".dropdown-option[data-action]"))==null||h.focus();return}a.classList.add("dropdown-positioning"),document.body.appendChild(a);const r=a.getBoundingClientRect();let l=o.bottom+4,c=o.left;c+r.width>window.innerWidth-8&&(c=o.right-r.width),l+r.height>window.innerHeight-8&&(l=o.top-r.height-4),a.style.top=`${l}px`,a.style.left=`${Math.max(8,c)}px`,a.classList.remove("dropdown-positioning");const d=w=>{var E;const y=w.key;if(y==="Escape"||y==="Tab"){an(),document.removeEventListener("keydown",d);return}if(Xh(w,a))return;const k=parseInt(y);if(isNaN(k))return;let $=!1;if(t==="status"&&k>=1&&k<=6)Yi(n,"status",Qh[k-1]),$=!0;else if(t==="priority"&&k>=0&&k<=4)Yi(n,"priority",Dc[k]),$=!0;else if(t==="estimate"){const L=document.querySelector(`.issue-row[data-issue-id="${n}"]`),q=Ri((L==null?void 0:L.dataset.projectId)||((E=me())==null?void 0:E.project_id));k>=0&&k<q.length&&q[k].value!==0&&(Yi(n,"estimate",q[k].value),$=!0)}$&&(document.removeEventListener("keydown",d),Xs(null))};Xs(d),document.addEventListener("keydown",d),(v=a.querySelector(".dropdown-option[data-action]"))==null||v.focus(),Js(a)}function Ax(e,t,n,i){Dd(e,t,n,i)}function Cx(e,t,n){Zh=Zh.then(()=>tg(e,t,n))}async function tg(e,t,n){const i=te(),s=Ze(),o=me(),a=i.find(d=>d.id===e)||s.find(d=>d.id===e)||pn(e)||o;if(!a)return;const r=(a.labels||[]).map(d=>d.id),l=r.indexOf(t);let c;if(l>=0?c=r.filter(d=>d!==t):c=[...r,t],n){const d=l<0;n.classList.toggle("selected",d),n.querySelector(".label-check").textContent=d?"✓":""}try{const d=await g.updateIssue(e,{label_ids:c}),p=d.labels||[],f=$=>({...$,labels:p,updated_at:d.updated_at??$.updated_at}),h=te();h.some($=>$.id===e)&&ot(h.map($=>$.id===e?f($):$));const v=Ze();v.some($=>$.id===e)&&ai(v.map($=>$.id===e?f($):$));const w=me();(w==null?void 0:w.id)===e&&Di(f(w));const y=Mr(e);if(y&&y.parentNode){const $=te().find(E=>E.id===e)||Ze().find(E=>E.id===e);$&&(y.outerHTML=pi($))}const k=document.querySelector(".property-labels-btn");k&&(k.innerHTML=p.length>0?p.map($=>`
                    <span class="issue-label" style="background: ${re($.color)}20; color: ${re($.color)}">${u($.name)}</span>
                `).join(""):'<span class="text-muted">No Labels</span>')}catch(d){if(I("update labels",d),n){const p=l>=0;n.classList.toggle("selected",p),n.querySelector(".label-check").textContent=p?"✓":""}}}function ng(e,t,n,i){e.dataset.dropdownType="labels",e.dataset.issueId=t,e.innerHTML=`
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
    `}async function ig(e){const t=document.querySelector(`.inline-dropdown[data-dropdown-type="labels"][data-issue-id="${e}"]`),n=t==null?void 0:t.querySelector(".label-create-input"),i=A();if(!n||!i)return;const s=n.value.trim();if(s){n.disabled=!0;try{const o=await g.createLabel(i.id,{name:s}),a=await g.getLabels(i.id);to(a),o!=null&&o.id&&await tg(e,o.id,null);const r=te(),l=Ze(),c=me(),d=r.find(f=>f.id===e)||l.find(f=>f.id===e)||pn(e)||c,p=new Set(((d==null?void 0:d.labels)||[]).map(f=>f.id));t&&ng(t,e,a,p),n.value=""}catch(o){I("create label",o)}finally{n.disabled=!1,n.focus()}}}function Rr(){const e=document.getElementById("create-issue-labels-label");e&&(zt.length===0?e.textContent="Labels":e.textContent=`Labels (${zt.length})`)}function Md(e,{failed:t=!1}={}){const n=Ac();e.dataset.dropdownType="create-labels",e.innerHTML=`
        <div class="dropdown-header">Labels</div>
        <div class="label-create-row">
            <input type="text" class="label-create-input" placeholder="New label..." data-action="create-issue-label-key">
            <button class="btn btn-small" data-action="create-label-for-create-issue">Add</button>
        </div>
        ${n.length===0?t?`<div class="dropdown-option dropdown-option-error" style="pointer-events: none"><span>Couldn't load labels</span></div>`:'<div class="dropdown-option" style="opacity: 0.5; pointer-events: none"><span>No labels available</span></div>':""}
        ${n.map(i=>{const s=zt.includes(i.id);return`
                <button class="dropdown-option label-toggle ${s?"selected":""}" data-action="toggle-create-issue-label" data-label-id="${m(i.id)}">
                    <span class="label-check">${s?"✓":""}</span>
                    <span class="issue-label" style="background: ${re(i.color)}20; color: ${re(i.color)}">${u(i.name)}</span>
                </button>
            `}).join("")}
    `}function Bx(e){const t=zt.indexOf(e);t>=0?zt.splice(t,1):zt.push(e),Tc(),Rr();const n=document.querySelector('.inline-dropdown[data-dropdown-type="create-labels"]');n&&Md(n)}async function sg(){const e=A();if(!e)return;const t=document.querySelector('.inline-dropdown[data-dropdown-type="create-labels"]'),n=t==null?void 0:t.querySelector(".label-create-input");if(!n)return;const i=n.value.trim();if(i){n.disabled=!0;try{const s=await g.createLabel(e.id,{name:i}),o=await g.getLabels(e.id);to(o),s!=null&&s.id&&!zt.includes(s.id)&&(zt.push(s.id),Tc()),Rr(),t&&Md(t),n.value=""}catch(s){I("create label",s)}finally{n.disabled=!1,n.focus()}}}async function Yi(e,t,n){var r;an();const i=jx(e,t,n),s=Nx(e,t),o=(r=ho(e))==null?void 0:r[t],a=ag(e,t,()=>n);a&&Rd(e,t,{focus:!0});try{const l={};l[t]=n;const c=await g.updateIssue(e,l);if(!c||!c.id)throw new Error("Invalid response from server");if(To(c),og(e,t,i)){const d={...c,...qx(e,t)};Ox(e,{issue:d,myIssue:d,detail:d}),lr(d),Rd(e,t,{focus:!a})}}catch(l){if(I("update issue",l),og(e,t,i)){ag(e,t,(d,p)=>d[t]===n?s[p]:d[t]);const c=ho(e);c&&c[t]===n&&lr({...c,[t]:o}),Rd(e,t,{focus:!1})}return}finally{Px(e,t,i)}if(_("Issue updated","success"),t==="status")try{const l=Q();if(l){const d=(await g.getSprints(l)).find(p=>p.status==="active");jd(d||null)}}catch{}}const Dx=new Set(["sprint_id","status","priority","assignee_id","estimate","issue_type"]),Tn=new Map;function Mx(e){const t=e&&Tn.get(e.id);if(!(t!=null&&t.size))return e;const n={...e};return t.forEach((i,s)=>{n[s]=i.value}),n}let Rx=0;function jx(e,t,n){const i=++Rx;return Tn.has(e)||Tn.set(e,new Map),Tn.get(e).set(t,{seq:i,value:n}),i}function og(e,t,n){var i,s;return((s=(i=Tn.get(e))==null?void 0:i.get(t))==null?void 0:s.seq)===n}function Px(e,t,n){var s;const i=Tn.get(e);((s=i==null?void 0:i.get(t))==null?void 0:s.seq)===n&&(i.delete(t),i.size===0&&Tn.delete(e))}function qx(e,t){var i;const n={};return(i=Tn.get(e))==null||i.forEach((s,o)=>{o!==t&&(n[o]=s.value)}),n}function Nx(e,t){var i,s,o;const n=me();return{issue:(i=te().find(a=>a.id===e))==null?void 0:i[t],myIssue:(s=Ze().find(a=>a.id===e))==null?void 0:s[t],detail:(n==null?void 0:n.id)===e?n[t]:void 0,extra:(o=pn(e))==null?void 0:o[t]}}function ag(e,t,n){const i=(c,d)=>({...c,[t]:n(c,d)});let s=!1;const o=te();o.some(c=>c.id===e)&&(s=!0,ot(o.map(c=>c.id===e?i(c,"issue"):c)));const a=Ze();a.some(c=>c.id===e)&&(s=!0,ai(a.map(c=>c.id===e?i(c,"myIssue"):c)));const r=me();(r==null?void 0:r.id)===e&&(s=!0,Di(i(r,"detail")));const l=pn(e);return l&&(s=!0,Wi.set(i(l,"extra"))),s}function Ox(e,t){var s;const n=te();t.issue&&n.some(o=>o.id===e)&&ot(n.map(o=>o.id===e?t.issue:o));const i=Ze();t.myIssue&&i.some(o=>o.id===e)&&ai(i.map(o=>o.id===e?t.myIssue:o)),t.detail&&((s=me())==null?void 0:s.id)===e&&Di(t.detail),t.issue&&pn(e)&&Wi.set(t.issue)}function Hx(e){return e==="estimate"||Sx[Cr()]===e}function Fx(e,t,n,{focus:i}){var d;const s=Mr(e);if(!s||!s.parentNode||!n)return;const o=s.contains(document.activeElement);if(s.closest("#issues-list")&&!s.closest(".view.hidden")&&Hx(t)&&te().some(p=>p.id===e))$t();else if(t==="status"&&s.closest("#my-issues-list"))ri();else{const p=s.classList.contains("keyboard-selected");s.outerHTML=pi(n),p&&((d=Mr(e))==null||d.classList.add("keyboard-selected"))}if(!i&&!o)return;const r=Mr(e),l=Lx[t],c=l&&(r==null?void 0:r.querySelector(`[data-dropdown-type="${l}"]`));c&&c.focus({preventScroll:!0})}function Rd(e,t,{focus:n}){const i=te().find(o=>o.id===e)||Ze().find(o=>o.id===e)||pn(e);i&&lr(i),Fx(e,t,i,{focus:n});const s=me();(s==null?void 0:s.id)===e&&Dx.has(t)&&Ux(t,s)}function Ux(e,t){const n=document.getElementById("issue-detail-view");if(!n||n.classList.contains("hidden"))return;let i=e;e==="assignee_id"&&(i="assignee"),e==="sprint_id"&&(i="sprint"),e==="issue_type"&&(i="type");const s=n.querySelector(`.property-row[data-field="${i}"]`);if(!s)return;const o=s.querySelector(".property-value");if(o){if(e==="status")o.innerHTML=`
            ${ft(t.status)}
            <span>${Re(t.status)}</span>
        `;else if(e==="priority")o.innerHTML=`
            ${kt(t.priority)}
            <span>${He(t.priority)}</span>
        `;else if(e==="issue_type")o.innerHTML=`
            <span class="issue-type-badge type-${t.issue_type||"task"}">${Ye(t.issue_type)}</span>
        `;else if(e==="assignee_id"){const a=t.assignee_id?Ft(t.assignee_id):null,r=a?Lt(a):null;o.innerHTML=r?`${vt(a,"avatar-small")}<span>${u(r)}</span>`:'<span class="text-muted">Unassigned</span>'}else if(e==="sprint_id"){const a=rk(),r=t.sprint_id&&a?a.find(l=>l.id===t.sprint_id):null;o.innerHTML=`
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
            <span>${r?u(r.name):'<span class="text-muted">No Sprint</span>'}</span>
        `}else e==="estimate"&&(o.innerHTML=`
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            <span>${En(t.estimate,t.project_id)}</span>
        `);o.classList.add("updated"),setTimeout(()=>o.classList.remove("updated"),500),o==null||o.focus()}}ne({"update-issue-field":(e,t)=>{e.type==="keydown"&&e.preventDefault();const n=t.value==="__null__"?null:t.value,i=t.field;i==="estimate"?Yi(t.issueId,i,n==="null"?null:Number(n)):Yi(t.issueId,i,n)},"toggle-issue-label":(e,t,n)=>{e.type==="keydown"&&e.preventDefault(),Cx(t.issueId,t.labelId,n)},"create-label-from-dropdown":(e,t)=>{ig(t.issueId)},"toggle-create-issue-label":(e,t)=>{Bx(t.labelId)},"create-label-for-create-issue":()=>{sg()},"label-create-key":(e,t)=>{e.key==="Enter"&&(e.preventDefault(),ig(t.issueId))},"create-issue-label-key":e=>{e.key==="Enter"&&(e.preventDefault(),sg())}});function jr(e){const n=document.getElementById(e).querySelector(".multi-select-options"),i=!n.classList.contains("hidden");document.querySelectorAll(".multi-select-options").forEach(s=>{s.classList.add("hidden")}),i||(n.classList.remove("hidden"),setTimeout(()=>{document.addEventListener("click",rg)},0))}function rg(e){e.target.closest(".multi-select-dropdown")||(document.querySelectorAll(".multi-select-options").forEach(t=>{t.classList.add("hidden")}),document.removeEventListener("click",rg))}function Gx(){const e=document.getElementById("filter-menu-dropdown"),t=document.getElementById("display-menu-dropdown");if(!e)return;t&&!t.classList.contains("hidden")&&t.classList.add("hidden"),!e.classList.contains("hidden")?(e.classList.add("hidden"),document.removeEventListener("click",Qi)):(e.classList.remove("hidden"),e.classList.remove("show-options"),Xe(),rt(Jm()),setTimeout(()=>{document.addEventListener("click",Qi)},0))}function zx(){const e=document.getElementById("display-menu-dropdown"),t=document.getElementById("filter-menu-dropdown");if(!e)return;t&&!t.classList.contains("hidden")&&t.classList.add("hidden"),!e.classList.contains("hidden")?(e.classList.add("hidden"),document.removeEventListener("click",Qi)):(e.classList.remove("hidden"),e0(),setTimeout(()=>{document.addEventListener("click",Qi)},0))}function Qi(e){const t=document.getElementById("filter-menu-dropdown"),n=document.getElementById("display-menu-dropdown"),i=e.composedPath(),s=document.querySelector(".filter-menu-container"),o=document.querySelector(".display-menu-container"),a=s&&i.includes(s),r=o&&i.includes(o);!a&&!r&&(t&&t.classList.add("hidden"),n&&n.classList.add("hidden"),document.removeEventListener("click",Qi))}function Zi(){const e=document.getElementById("filter-menu-dropdown"),t=document.getElementById("display-menu-dropdown");e&&e.classList.add("hidden"),t&&t.classList.add("hidden"),document.removeEventListener("click",Qi)}function Xe(){const e=document.getElementById("filter-menu-categories");if(!e)return;const t=Q();e.innerHTML=Fh.map(n=>{const i=Gh(n.key),s=Jm()===n.key,o=n.key==="sprint"&&!t;return`
            <div class="filter-menu-category ${s?"active":""} ${o?"disabled":""}"
                 data-action="show-filter-category" data-category="${m(n.key)}" tabindex="-1">
                <span>${n.label}</span>
                ${i>0?`<span class="filter-menu-category-count">${i}</span>`:""}
                <span class="filter-menu-category-arrow">→</span>
            </div>
        `}).join("")}function rt(e){X$(e),Xe();const t=document.getElementById("filter-menu-options");if(!t)return;switch(e){case"status":Kx(t);break;case"priority":Wx(t);break;case"type":Yx(t);break;case"assignee":Qx(t);break;case"sprint":Zx(t);break;case"labels":Xx(t);break;case"exclude_labels":Jx(t);break}const n=t.querySelector(".filter-options-header");if(n){const i=document.createElement("button");i.type="button",i.className="filter-options-back",i.dataset.action="filter-menu-back",i.setAttribute("aria-label","Back to filter categories"),i.textContent="←",n.prepend(i)}}function Vx(){const e=document.getElementById("filter-menu-dropdown");e&&e.classList.remove("show-options"),Xe()}function Kx(e){const t=Sn(),n=[{value:"backlog",label:"Backlog",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-backlog"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>'},{value:"todo",label:"Todo",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-todo"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>'},{value:"in_progress",label:"In Progress",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-in-progress"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 0 12" fill="currentColor"/></svg>'},{value:"in_review",label:"In Review",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-in-review"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 6 6 6 6 0 0 1-6 6" fill="currentColor"/></svg>'},{value:"done",label:"Done",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-done"><circle cx="8" cy="8" r="6" fill="currentColor"/><path d="M5 8l2 2 4-4" stroke="var(--bg-primary)" stroke-width="1.5" fill="none"/></svg>'},{value:"canceled",label:"Canceled",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-canceled"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" stroke-width="1.5"/></svg>'}],i=Ki(t);let s=`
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
        `}),e.innerHTML=s}function Wx(e){const t=li(),n=[{value:"urgent",label:"Urgent",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="priority-urgent"><rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor"/><text x="8" y="11.5" text-anchor="middle" fill="var(--bg-primary)" font-size="10" font-weight="bold">!</text></svg>'},{value:"high",label:"High",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-high"><rect x="1" y="3" width="3" height="12" rx="1"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"medium",label:"Medium",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-medium"><rect x="1" y="6" width="3" height="9" rx="1" opacity="0.3"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"low",label:"Low",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-low"><rect x="1" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="6" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"no_priority",label:"No Priority",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="priority-none"><line x1="3" y1="8" x2="13" y2="8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/><line x1="3" y1="11" x2="13" y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/></svg>'}];let i=`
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
        `}),e.innerHTML=i}function Yx(e){const t=document.getElementById("issue-type-filter"),n=(t==null?void 0:t.value)||"",i=[{value:"",label:"All Types"},{value:"task",label:"Task"},{value:"bug",label:"Bug"},{value:"feature",label:"Feature"},{value:"chore",label:"Chore"},{value:"docs",label:"Docs"},{value:"tech_debt",label:"Tech Debt"},{value:"refactor",label:"Refactor"},{value:"epic",label:"Epic"}];let s=`
        <div class="filter-options-header">
            <span class="filter-options-title">Type</span>
            ${n?'<button class="filter-options-clear" data-action="set-type-filter" data-value="">Clear</button>':""}
        </div>
    `;i.forEach(o=>{s+=`
            <label class="filter-option" data-action="set-type-filter" data-value="${m(o.value)}">
                <input type="radio" name="type-filter-radio" value="${o.value}" ${n===o.value?"checked":""}>
                <span class="filter-option-label">${o.label}</span>
            </label>
        `}),e.innerHTML=s}function Qx(e){const t=document.getElementById("assignee-filter"),n=(t==null?void 0:t.value)||"";let i=`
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
    `;mo({keepId:n||null}).forEach(({assignee:s,indent:o})=>{i+=`
            <label class="filter-option" data-action="set-assignee-filter" data-value="${m(s.id)}">
                <input type="radio" name="assignee-filter-radio" value="${m(s.id)}" ${n===s.id?"checked":""}>
                <span class="filter-option-label">${or(s,o)}</span>
            </label>
        `}),e.innerHTML=i}function Zx(e){if(!Q()){e.innerHTML=`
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
        `}),e.innerHTML=o}function Xx(e){const t=ci(),n=document.getElementById("label-filter-dropdown"),i=(n==null?void 0:n.querySelectorAll('.multi-select-option input[type="checkbox"]'))||[];let s=`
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
            `}),e.innerHTML=s}function Jx(e){const t=di(),n=document.getElementById("exclude-label-filter-dropdown"),i=(n==null?void 0:n.querySelectorAll('.multi-select-option input[type="checkbox"]'))||[];let s=`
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
            `}),e.innerHTML=s}function e0(){const e=document.getElementById("display-menu-dropdown");if(!e)return;const t=document.getElementById("sort-by-select"),n=document.getElementById("group-by-select"),i=(t==null?void 0:t.value)||"created-desc",s=(n==null?void 0:n.value)||"",o=[{value:"created-desc",label:"Newest"},{value:"created-asc",label:"Oldest"},{value:"updated-desc",label:"Recently Updated"},{value:"updated-asc",label:"Least Recently Updated"},{value:"priority-asc",label:"Priority ↑"},{value:"priority-desc",label:"Priority ↓"},{value:"title-asc",label:"Title A-Z"},{value:"title-desc",label:"Title Z-A"},{value:"random",label:"Random"}],a=[{value:"",label:"No grouping"},{value:"status",label:"Status"},{value:"priority",label:"Priority"},{value:"type",label:"Type"},{value:"assignee",label:"Assignee"},{value:"sprint",label:"Sprint"}];let r=`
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
    `;e.innerHTML=r}function Je(){const e=document.getElementById("filter-chips-row");if(!e)return;const t=[],n=Sn();if(n.length>0){const d=Ki(n),p=d==="open"?"Open":d==="closed"?"Closed":n.map(f=>Re(f)).join(", ");t.push({category:"status",label:"Status",value:p,clearAction:"clear-status-filter-new"})}const i=li();if(i.length>0){const d=i.map(p=>He(p)).join(", ");t.push({category:"priority",label:"Priority",value:d,clearAction:"clear-priority-filter-new"})}const s=document.getElementById("issue-type-filter");if(s!=null&&s.value){const d=s.options[s.selectedIndex];t.push({category:"type",label:"Type",value:d?d.text:s.value,clearAction:"clear-type-filter"})}const o=document.getElementById("assignee-filter");if(o!=null&&o.value){let d;o.value==="me"?d="Me":o.value==="unassigned"?d="Unassigned":d=Lt(Ft(o.value))||"Unknown",t.push({category:"assignee",label:"Assignee",value:d,clearAction:"clear-assignee-filter"})}const a=document.getElementById("sprint-filter");if(a!=null&&a.value){const d=a.options[a.selectedIndex];t.push({category:"sprint",label:"Sprint",value:(d==null?void 0:d.text)||a.value,clearAction:"clear-sprint-filter"})}const r=ci();if(r.length>0){const d=document.getElementById("label-filter-dropdown"),p=r.map(f=>{var w;const h=d==null?void 0:d.querySelector(`input[value="${f}"]`),v=(w=h==null?void 0:h.closest("label"))==null?void 0:w.querySelector(".label-name");return(v==null?void 0:v.textContent)||"Label"}).join(", ");t.push({category:"labels",label:"Labels",value:p,clearAction:"clear-label-filter-new"})}const l=di();if(l.length>0){const d=document.getElementById("exclude-label-filter-dropdown"),p=l.map(f=>{var w;const h=d==null?void 0:d.querySelector(`input[value="${f}"]`),v=(w=h==null?void 0:h.closest("label"))==null?void 0:w.querySelector(".label-name");return(v==null?void 0:v.textContent)||"Label"}).join(", ");t.push({category:"labels",label:"Excluded Labels",value:p,clearAction:"clear-exclude-label-filter-new"})}if(t.length===0){e.classList.add("hidden"),e.innerHTML="";return}e.classList.remove("hidden");let c=t.map(d=>`
        <span class="filter-chip" title="${m(d.label)}: ${m(d.value)}">
            <span class="filter-chip-label">${d.label}:</span>
            <span class="filter-chip-value">${u(d.value)}</span>
            <button class="filter-chip-remove" data-action="${d.clearAction}" title="Remove filter">×</button>
        </span>
    `).join("");t.length>1&&(c+='<button class="filter-chips-clear-all" data-action="clear-all-filters">Clear all</button>'),e.innerHTML=c}function et(){const e=document.getElementById("filter-count-badge");if(!e)return;const t=Bd();t===0?e.classList.add("hidden"):(e.textContent=t,e.classList.remove("hidden"))}async function lg(){const e=document.getElementById("sprint-filter");if(!e)return;const t=Q(),n=e.value;if(!t){e.innerHTML='<option value="">All Sprints</option>',e.value="",jd(null);return}let i=`
        <option value="">All Sprints</option>
        <option value="no_sprint">No Sprint</option>
    `;try{const s=await g.getSprints(t),o=s.find(a=>a.status==="active");o&&(i+=`<option value="current">Current Sprint (${u(o.name)})</option>`),xh(t,o==null?void 0:o.id),jd(o||null),s.forEach(a=>{const r=a.status==="active"?" (Active)":a.status==="completed"?" (Done)":"";i+=`<option value="${a.id}">${u(a.name)}${r}</option>`})}catch(s){console.error("Failed to load sprints:",s)}e.innerHTML=i,n&&Array.from(e.options).some(o=>o.value===n)&&(e.value=n)}function jd(e){const t=document.getElementById("sprint-budget-bar");if(!t)return;if(!e){t.classList.add("hidden");return}const n=e.points_spent||0,i=e.budget;if(i==null){t.classList.remove("hidden","arrears"),t.innerHTML=`
            <span class="budget-label">${u(e.name)}</span>
            <span class="budget-text">${n} points spent (no budget)</span>
        `;return}const s=i>0?Math.min(n/i*100,100):0,o=n>i,a=s>=80&&!o,r=o?"budget-over":a?"budget-warning":"";t.classList.remove("hidden"),t.classList.toggle("arrears",o),t.innerHTML=`
        <span class="budget-label">${u(e.name)}</span>
        <div class="budget-progress">
            <div class="budget-progress-fill ${r}" style="width: ${s}%"></div>
        </div>
        <span class="budget-text">${n} / ${i} points</span>
        ${o?'<span class="arrears-badge">In Arrears</span>':""}
    `}function t0(){const e=document.getElementById("issues-list");e.innerHTML=Array(5).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge"></div>
                </div>
            </div>
        </div>
    `).join("")}let cg=!1;bt(e=>{if(e!=="currentProject"||C()!=="issues"||cg)return;const t=document.getElementById("sprint-filter");t&&(t.value=""),Promise.all([lg(),Wh()]).then(()=>{const n=document.getElementById("label-filter-dropdown");n==null||n.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=!1});const i=document.getElementById("exclude-label-filter-dropdown");i==null||i.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=!1}),Br(),Dr(),mt(),Je(),et()}).catch(n=>{console.error("Failed to update filters on project switch:",n),mt(),Je(),et()})});function n0(){xx(e=>{cg=e})}function Pr(){Vh(),mt(),Je(),et()}function qr(){const e=document.getElementById("status-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),Pr()}function Pd(){Kh(),mt(),Je(),et()}function qd(){const e=document.getElementById("priority-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),Pd()}function Nd(){Br(),mt(),Je(),et()}function Nr(){const e=document.getElementById("label-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),Nd()}function Od(){Dr(),mt(),Je(),et()}function Or(){const e=document.getElementById("exclude-label-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),Od()}function i0(e){return e.replace(/\\/g,"\\\\").replace(/"/g,'\\"')}function dg(e,t){if(e.length===0)return[];const n=document.getElementById(t);return e.map(i=>{var s,o,a;return(a=(o=(s=n==null?void 0:n.querySelector(`input[value="${i0(i)}"]`))==null?void 0:s.closest("label"))==null?void 0:o.querySelector(".label-name"))==null?void 0:a.textContent}).filter(Boolean)}let Lo=0;function Ao(e){const t=document.getElementById("issues-hidden-closed-hint");if(t){if(!e){t.classList.add("hidden"),t.innerHTML="";return}t.innerHTML=`<span>${e} closed match${e===1?"":"es"} hidden by the Open filter</span> · <button type="button" class="btn-link" data-action="show-all-statuses">Show all statuses</button>`,t.classList.remove("hidden")}}function ug(){var t,n,i,s,o,a;const e=new URLSearchParams(window.location.search);return JSON.stringify({team:((t=A())==null?void 0:t.id)||"",project:Q()||"",status:[...Sn()].sort(),priority:[...li()].sort(),assignee:((n=document.getElementById("assignee-filter"))==null?void 0:n.value)||"",type:((i=document.getElementById("issue-type-filter"))==null?void 0:i.value)||"",sort:((s=document.getElementById("sort-by-select"))==null?void 0:s.value)||"",sprint:e.get("sprint")||"",label:e.getAll("label").sort(),excludeLabel:e.getAll("exclude_label").sort(),search:((a=(o=document.getElementById("issue-search"))==null?void 0:o.value)==null?void 0:a.trim())||""})}let Ln=null;function s0(){document.querySelectorAll("#issues-list .keyboard-selected").forEach(e=>e.classList.remove("keyboard-selected"))}function Xi(e){var t;(t=document.getElementById("issues-list"))==null||t.classList.toggle("is-refreshing",!!e)}function pg(e,t){Xi(!1),cr(e),ot(t),C()==="issues"&&Nt(t),$t(),Ln=e,Ao(p_(e).hiddenClosed||0)}function o0(e,t,{loading:n}){cr(null),ot(t),C()==="issues"&&Nt(t),$t(),Xi(n),Ln=e,Ao(0)}function mg(){cr(null),Ln=null,Xi(!1),t0(),Ao(0)}function a0(){const e=document.getElementById("issues-list");Ao(0),e!=null&&e.querySelector(".issue-row")?Xi(!0):mg()}function r0(){const e=b_(ug()),t=e?Of(e):null;return t?(Yn(-1),pg(e,t),!0):(mg(),!1)}function l0(e,t,n,i=()=>!0){if(!Array.isArray(t))return t;const s=new Map(e.map(c=>[c.id,c])),o=new Set(t.map(c=>c.id)),a=new Set(t.filter(c=>!n.has(c.id)).map(c=>c.title)),r=e.filter(c=>!n.has(c.id)&&!o.has(c.id)&&!(c._isOptimistic&&a.has(c.title))&&(c._isOptimistic||i(c))),l=[];for(const c of t){const d=s.get(c.id);if(!d&&n.has(c.id))continue;const p=d&&Hf(d.updated_at,c.updated_at)?d:c;l.push(Mx(p))}return r.length?[...r,...l]:l}async function Vt(){var y,k,$,E,L,q,U;Yn(-1),s0();const e=++Lo;if(!A())return;const t=Q()||"",n=Sn(),i=li(),s=(y=document.getElementById("assignee-filter"))==null?void 0:y.value,o=($=(k=document.getElementById("issue-search"))==null?void 0:k.value)==null?void 0:$.trim();if(!t&&le().length===0){Ln=null,document.getElementById("issues-list").innerHTML=Y({icon:W.projects,heading:"No projects yet",description:"Create a project first to add issues",cta:{label:"Create project",action:"showCreateProjectModal"}});return}const a=ug(),r={limit:1e3},l=((E=document.getElementById("sort-by-select"))==null?void 0:E.value)||"created-desc",[c,d]=l.includes("-")?l.split("-"):[l,null];r.sort_by=c,d&&(r.order=d),n.length>0&&(r.status=n),i.length>0&&(r.priority=i),s&&(s==="me"?r.assignee_id=(L=J())==null?void 0:L.id:r.assignee_id=s);const p=(q=document.getElementById("sprint-filter"))==null?void 0:q.value;if(p)if(p==="current"){if(t){const P=XE(t);if(P!==void 0)P&&(r.sprint_id=P);else try{const Z=(await g.getSprints(t)).find(S=>S.status==="active");xh(t,Z==null?void 0:Z.id),Z&&(r.sprint_id=Z.id)}catch(oe){console.error("Failed to resolve current sprint:",oe)}}}else r.sprint_id=p;const f=(U=document.getElementById("issue-type-filter"))==null?void 0:U.value;f&&(r.issue_type=f),o&&o.length>=1?r.search=o:r.fields="list";let h=!1,v=!1,w=null;try{const P=dg(ci(),"label-filter-dropdown");P.length>0&&(r.label=P,r.label_match="any");const oe=dg(di(),"exclude-label-filter-dropdown");oe.length>0&&(r.exclude_label=oe),t&&(r.project_id=t);const Z=t||`team:${A().id}`;w=qf({...r,scope:Z});const S=Of(w);if(S)h=!0,Ln===w&&v_()===w&&zf(te(),S)||pg(w,S);else{const de=E_({...r,scope:Z});de&&(de.complete||de.rows.length>0)?(v=!0,o0(w,de.rows,{loading:!de.complete})):a0()}const G=de=>t?g.getIssues(de):le().length>0?g.getTeamIssues(A().id,de):Promise.resolve(void 0),x=r.search&&Ki(n)==="open"?G({...r,status:Cd}).then(de=>Array.isArray(de)?de.length:0).catch(de=>(console.error("Failed to count closed search matches:",de),0)):Promise.resolve(0),M=new Set(te().map(de=>de.id)),R=await G(r);if(Ff(w,R),e!==Lo)return;Uf(a,w);const fe=(h||v)&&Ln===w,nt=fe?l0(te(),R,M,Wf(r)):R,it=fe&&zf(te(),nt);cr(w),ot(nt),C()==="issues"&&Nt(Array.isArray(nt)?nt.filter(de=>!de._isOptimistic):nt);const It=[...new Set(nt.map(de=>de.project_id).filter(Boolean))],bn=Object.keys(Ir()).length;if(await Eh(It),e!==Lo)return;const Xt=Object.keys(Ir()).length!==bn;(!it||Xt)&&$t(),Ln=w,Xi(!1);const ue=await x;if(f_(w,{hiddenClosed:ue}),e!==Lo)return;Ao(ue)}catch(P){if(e!==Lo)return;Xi(!1);const oe=(P==null?void 0:P.status)===403||(P==null?void 0:P.status)===404;if(h&&!oe){I("refresh issues",P);return}oe&&w&&h_(w),Ln=null;const Z=document.getElementById("issues-list");Z&&(Z.innerHTML=Y({icon:W.issues,heading:"Failed to load issues",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-issues"},variant:"error"})),I("load issues",P)}}function c0(){clearTimeout(ik()),sk(setTimeout(()=>{Vt()},300))}function mt(){zh(),Vt()}async function fg(){if(zh(),Cr()==="sprint"){const e=te(),t=[...new Set(e.map(n=>n.project_id))];await Eh(t)}$t()}function d0(){Je(),et()}function u0(e){const t=e==="open"?so:e==="closed"?Cd:[],n=document.getElementById("status-filter-dropdown");if(!n)return;n.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=t.includes(s.value)}),Pr(),Xe(),rt("status")}function p0(e,t){const n=document.getElementById("status-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,Pr()),Xe(),rt("status")}function m0(){qr(),Xe(),rt("status"),Je(),et()}function f0(e,t){const n=document.getElementById("priority-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,Pd()),Xe(),rt("priority")}function h0(){qd(),Xe(),rt("priority"),Je(),et()}function hg(e){const t=document.getElementById("issue-type-filter");t&&(t.value=e,mt()),Xe(),rt("type"),Je(),et(),Zi()}function g0(){hg("")}function gg(e){const t=document.getElementById("assignee-filter");t&&(t.value=e,mt()),Xe(),rt("assignee"),Je(),et(),Zi()}function v0(){gg("")}function vg(e){const t=document.getElementById("sprint-filter");t&&(t.value=e,mt()),Xe(),rt("sprint"),Je(),et(),Zi()}function b0(){vg("")}function y0(e,t){const n=document.getElementById("label-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,Nd()),Xe(),rt("labels")}function w0(){Nr(),Xe(),rt("labels"),Je(),et()}function $0(e,t){const n=document.getElementById("exclude-label-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,Od()),Xe(),rt("exclude_labels")}function k0(){Or(),Xe(),rt("exclude_labels"),Je(),et()}function _0(e){const t=document.getElementById("sort-by-select");t&&(t.value=e,Vt()),Zi()}function E0(e){const t=document.getElementById("group-by-select");t&&(t.value=e,fg()),Zi()}function x0(){qr(),qd();const e=document.getElementById("issue-type-filter");e&&(e.value="");const t=document.getElementById("assignee-filter");t&&(t.value="");const n=document.getElementById("sprint-filter");n&&(n.value="");const i=document.getElementById("issue-search");i&&(i.value=""),Nr(),Or(),mt(),Je(),et()}ne({"update-label-filter":()=>Nd(),"clear-label-filter":()=>Nr(),"update-exclude-label-filter":()=>Od(),"clear-exclude-label-filter":()=>Or(),"show-filter-category":(e,t)=>{var n,i;rt(t.category),(n=document.getElementById("filter-menu-dropdown"))==null||n.classList.add("show-options"),(i=document.querySelector("#filter-menu-options .filter-options-back"))==null||i.focus()},"filter-menu-back":()=>{Vx();const e=document.getElementById("filter-menu-categories"),t=(e==null?void 0:e.querySelector(".filter-menu-category.active"))||(e==null?void 0:e.querySelector(".filter-menu-category"));t==null||t.focus()},"clear-status-filter-new":()=>m0(),"set-status-preset":(e,t)=>u0(t.value),"show-all-statuses":()=>qr(),"toggle-status-option":(e,t)=>p0(t.filterValue,e),"clear-priority-filter-new":()=>h0(),"toggle-priority-option":(e,t)=>f0(t.filterValue,e),"set-type-filter":(e,t)=>hg(t.value),"clear-type-filter":()=>g0(),"set-assignee-filter":(e,t)=>gg(t.value),"clear-assignee-filter":()=>v0(),"set-sprint-filter":(e,t)=>vg(t.value),"clear-sprint-filter":()=>b0(),"clear-label-filter-new":()=>w0(),"toggle-label-option":(e,t)=>y0(t.filterValue,e),"clear-exclude-label-filter-new":()=>k0(),"toggle-exclude-label-option":(e,t)=>$0(t.filterValue,e),"set-sort":(e,t)=>_0(t.value),"set-group-by":(e,t)=>E0(t.value),"clear-all-filters":()=>x0(),"retry-load-issues":()=>Vt()});const bg=["task","bug","feature","chore","docs","tech_debt","refactor","epic"];function An(e){return e.reduce((t,n)=>t+(n.estimate||0),0)}function Ji(e){const t=An(e);return`<div class="issue-list-summary">${e.length} issues · ${t}pt</div>`}const I0=60,S0=150;let tt=[],Co=1/0,Cn=null,Hr=null,Bo=null;const Fr=new Map;let es=null,Ur=[],Do=null;const yg=e=>{var t;return`${((t=J())==null?void 0:t.id)??""}|${e}`},T0=24;function L0(){const e=typeof window.scrollY=="number"?window.scrollY:0,t=window.innerHeight||0;return Math.max(I0,Math.ceil((e+2*t)/T0))}function Bn(e,t){if(e!==null&&(es!=null&&es.has(String(e))))return Ur.push({groupKey:e,ids:t.map(i=>i.id)}),"";const n=t.slice(0,Math.max(0,Co));return Co-=n.length,n.length<t.length&&tt.push({groupKey:e,ids:t.slice(n.length).map(i=>i.id)}),n.map(i=>pi(i)).join("")}function wg(e,t){if(t===null)return e;const n=Array.prototype.find.call(e.querySelectorAll(".issue-group"),i=>i.dataset.group===String(t));return(n==null?void 0:n.querySelector(".issue-group-content"))||null}function $g(){clearTimeout(Cn),Cn=null,Fd++,tt=[],Hr=null,Do=null,Bo=null}function Hd(e=1/0){if(tt.length===0)return;const t=document.getElementById("issues-list");if(!t||!(Bo!=null&&Bo.isConnected)){$g();return}const n=new Map(te().map(s=>[s.id,s]));let i=e;for(;tt.length>0&&i>0;){const s=tt[0],o=s.ids.slice(0,i),a=wg(t,s.groupKey),r=o.map(l=>n.get(l)).filter(Boolean).map(l=>pi(l)).join("");a==null||a.insertAdjacentHTML("beforeend",r),i-=o.length,o.length===s.ids.length?tt.shift():s.ids=s.ids.slice(o.length)}if(Do){const s=Do;Gr(t,s.issueId)&&(Do=null,Ig(t,s))}if(tt.length===0){clearTimeout(Cn),Cn=null;const s=Hr;Hr=null,s&&!t.querySelector(".issue-row.keyboard-selected")&&kg(s)}}const A0=e=>typeof requestAnimationFrame=="function"?requestAnimationFrame(()=>{Cn=setTimeout(e,0)}):Cn=setTimeout(e,16);let Fd=0;function C0(){if(clearTimeout(Cn),tt.length===0)return;const e=++Fd;A0(function t(){e===Fd&&(Hd(S0),tt.length>0&&(Cn=setTimeout(t,0)))})}function $t(){var d,p;const e=document.getElementById("issues-list");if(!e)return;const t=e.querySelector(".issue-row.keyboard-selected"),n=t==null?void 0:t.dataset.issueId,i=H0(e),s=f=>{var h;return((h=f==null?void 0:f.closest(".issue-group"))==null?void 0:h.dataset.group)??null},o=[[n,s(t)],[i==null?void 0:i.issueId,s(i==null?void 0:i.row)]];e.classList.add("issue-list-linear"),$g(),Co=L0();const a=te();if(a.length===0){const f=(p=(d=document.getElementById("issue-search"))==null?void 0:d.value)==null?void 0:p.trim(),h=Bd()>0,v=f&&f.length>=2;if(h||v){const w=Bd(),y=[];v&&y.push(`search "${f}"`),h&&y.push(`${w} active filter${w>1?"s":""}`),e.innerHTML=Y({icon:W.issues,heading:"No matching issues",description:`No issues match your ${y.join(" and ")}`,cta:{label:"Clear all",action:"clear-all-filters"}})}else e.innerHTML=Y({icon:W.issues,heading:"No issues found",description:"Create your first issue to get started",cta:{label:"Create issue",action:"showCreateIssueModal"}});Yn(-1),Co=1/0;return}const r=Cr();es=Fr.get(yg(r))||null,Ur=[],r==="status"?B0(e,a):r==="priority"?D0(e,a):r==="type"?M0(e,a):r==="assignee"?R0(e,a):r==="sprint"?j0(e,a):e.innerHTML=Ji(a)+Bn(null,a),Co=1/0,Bo=e.firstElementChild,tt.push(...Ur),Ur=[];const l=es;es=null,l!=null&&l.size&&(e.querySelectorAll(".issue-group").forEach(f=>{l.has(f.dataset.group)&&Eg(f,!0)}),o.forEach(([f,h])=>{f&&O0(f,e,h)})),i&&(Gr(e,i.issueId)?Ig(e,i):tt.length>0&&(Do=i));const c=!!n&&Array.prototype.some.call(e.querySelectorAll(".issue-row"),f=>f.dataset.issueId===n);n&&tt.length>0&&!c?Hr=n:kg(n),C0()}function kg(e){const t=ef();if(t<0)return;const n=document.querySelectorAll(Wa);if(n.length===0){Yn(-1);return}let i=e?Array.prototype.findIndex.call(n,s=>s.dataset.issueId===e):-1;i<0&&(i=Math.min(t,n.length-1)),Yn(i),n[i].classList.add("keyboard-selected")}function B0(e,t){const n={};Bc.forEach(s=>n[s]=[]),t.forEach(s=>{n[s.status]&&n[s.status].push(s)});let i=Ji(t);Bc.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${ft(s)}</span>
                    <span class="group-title">${Re(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${An(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Bn(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function D0(e,t){const n={};af.forEach(s=>n[s]=[]),t.forEach(s=>{n[s.priority]&&n[s.priority].push(s)});let i=Ji(t);af.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${kt(s)}</span>
                    <span class="group-title">${He(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${An(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Bn(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function M0(e,t){const n={};bg.forEach(s=>n[s]=[]),t.forEach(s=>{const o=s.issue_type||"task";n[o]&&n[o].push(s)});let i=Ji(t);bg.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon"><span class="issue-type-badge type-${s}">${Ye(s)}</span></span>
                    <span class="group-title">${Ye(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${An(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Bn(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function R0(e,t){const n={},i="__unassigned__";n[i]=[];const s=mo({includeIdle:!0});s.forEach(({assignee:a})=>{n[a.id]=[]}),t.forEach(a=>{a.assignee_id&&n[a.assignee_id]?n[a.assignee_id].push(a):n[i].push(a)});let o=Ji(t);n[i].length>0&&(o+=`
            <div class="issue-group" data-group="${i}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${i}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg></span>
                    <span class="group-title">Unassigned</span>
                    <span class="group-count">${n[i].length}</span>
                    <span class="group-points">${An(n[i])}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Bn(i,n[i])}
                </div>
            </div>
        `),s.forEach(({assignee:a})=>{const r=n[a.id];if(!r||r.length===0)return;const l=Lt(a)||"Unknown",c=a.is_agent?a.parent_user_name?` (${a.parent_user_name})`:" (agent)":"";o+=`
            <div class="issue-group" data-group="${m(a.id)}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${m(a.id)}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${vt(a,"avatar-small")}</span>
                    <span class="group-title">${u(l)}${u(c)}</span>
                    <span class="group-count">${r.length}</span>
                    <span class="group-points">${An(r)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Bn(a.id,r)}
                </div>
            </div>
        `}),e.innerHTML=o}function j0(e,t){const n="__no_sprint__",i={};i[n]=[];const s=[];t.forEach(l=>{l.sprint_id?(i[l.sprint_id]||(i[l.sprint_id]=[],s.push(l.sprint_id)),i[l.sprint_id].push(l)):i[n].push(l)});const o={active:0,planned:1,completed:2},a=Ir();s.sort((l,c)=>{const d=a[l],p=a[c],f=d?o[d.status]??3:3,h=p?o[p.status]??3:3;return f-h});let r=Ji(t);s.forEach(l=>{const c=i[l];if(c.length===0)return;const d=a[l],p=d?d.name:l,f=d?d.status==="active"?" (Active)":d.status==="completed"?" (Done)":"":"",h=l.replace(/[^a-zA-Z0-9_-]/g,"_");r+=`
            <div class="issue-group" data-group="${h}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${h}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg></span>
                    <span class="group-title">${u(p)}${f}</span>
                    <span class="group-count">${c.length}</span>
                    <span class="group-points">${An(c)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Bn(h,c)}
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
                    <span class="group-points">${An(i[n])}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Bn(n,i[n])}
                </div>
            </div>
        `),e.innerHTML=r}function _g(e,t){return Array.prototype.find.call(e.querySelectorAll(".issue-group"),n=>n.dataset.group===String(t))||null}function Gr(e,t){return Array.prototype.find.call(e.querySelectorAll(".issue-row"),n=>n.dataset.issueId===t)||null}function P0(e,t){const n=wg(e,t);if(!n)return;const i=new Map(te().map(s=>[s.id,s]));tt=tt.filter(s=>{if(String(s.groupKey)!==String(t))return!0;const o=s.ids.map(a=>i.get(a)).filter(Boolean).map(a=>pi(a)).join("");return n.insertAdjacentHTML("beforeend",o),!1})}function Eg(e,t){var n;e.classList.toggle("collapsed",t),(n=e.querySelector(".issue-group-header"))==null||n.setAttribute("aria-expanded",String(!t))}function q0(e,t){const n=Array.from(document.querySelectorAll(Wa)),i=e.querySelector(".issue-row.keyboard-selected");if(!i)return;let s=n.indexOf(i);s<0&&(i.classList.remove("keyboard-selected"),s=n.findIndex(o=>t.compareDocumentPosition(o)&Node.DOCUMENT_POSITION_FOLLOWING&&!t.contains(o)),s<0&&(s=n.length-1),s>=0&&n[s].classList.add("keyboard-selected")),Yn(s)}function xg(e,t,n){Eg(t,n);const i=yg(Cr());Fr.has(i)||Fr.set(i,new Set);const s=Fr.get(i);n?s.add(t.dataset.group):(s.delete(t.dataset.group),P0(e,t.dataset.group)),q0(e,t)}function N0(e){const t=document.getElementById("issues-list"),n=t&&_g(t,e);n&&xg(t,n,!n.classList.contains("collapsed"))}function O0(e,t=document.getElementById("issues-list"),n=void 0){var o;if(!e||!t)return;const i=tt.find(a=>a.ids.includes(e)),s=i?i.groupKey===null?null:_g(t,i.groupKey):(o=Gr(t,e))==null?void 0:o.closest(".issue-group");s!=null&&s.classList.contains("collapsed")&&(n!==void 0&&s.dataset.group===n||xg(t,s,!1))}function H0(e){var i;const t=document.activeElement;if(!t||t===e||!e.contains(t))return null;const n=t.closest(".issue-row");return n!=null&&n.dataset.issueId?{issueId:n.dataset.issueId,row:n,dropdownType:((i=t.dataset)==null?void 0:i.dropdownType)||null,isTitle:t.classList.contains("issue-title")}:null}function Ig(e,{issueId:t,dropdownType:n,isTitle:i}){if(e.contains(document.activeElement))return;const s=Gr(e,t);if(!s)return;const o=n?s.querySelector(`[data-dropdown-type="${n}"]`):i?s.querySelector(".issue-title"):s.querySelector("a[href], button");o==null||o.focus({preventScroll:!0})}function Sg(e,t){if(!e)return"";if(!t)return u(e);const n=e.toLowerCase().indexOf(t.toLowerCase());if(n===-1)return u(e);const i=e.slice(0,n),s=e.slice(n,n+t.length),o=e.slice(n+t.length);return`${u(i)}<mark class="search-match">${u(s)}</mark>${u(o)}`}function F0(e,t,n=40){if(!e||!t)return null;const i=e.toLowerCase().indexOf(t.toLowerCase());if(i===-1)return null;const s=Math.max(0,i-n),o=Math.min(e.length,i+t.length+n),a=e.slice(s,o),r=Sg(a,t);return`${s>0?"…":""}${r}${o<e.length?"…":""}`}const U0=new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric"});function pi(e){var f,h,v;const t=e.assignee_id?Ft(e.assignee_id):null,n=t?Lt(t):null,i=new Date(e.created_at),s=Number.isNaN(i.getTime())?"":U0.format(i),o=e.estimate!=null?En(e.estimate,e.project_id):"",a=er(e.estimate,e.project_id),r=e.sprint_id?Ir()[e.sprint_id]:null,l=r?r.name:null,c=(h=(f=document.getElementById("issue-search"))==null?void 0:f.value)==null?void 0:h.trim(),d=!!c&&((v=e.title)==null?void 0:v.toLowerCase().includes(c.toLowerCase())),p=c&&!d?F0(e.description,c):null;return`
        <div class="issue-row" data-issue-id="${m(e.id)}" data-status="${e.status}" data-priority="${e.priority}" data-issue-type="${e.issue_type||"task"}" data-project-id="${m(e.project_id)}">
            <div class="issue-row-left">
                <button class="issue-icon-btn priority-btn" data-action="show-inline-dropdown" data-dropdown-type="priority" data-issue-id="${m(e.id)}" title="Priority: ${He(e.priority)}">
                    ${kt(e.priority)}
                </button>
                <button class="issue-icon-btn status-btn" data-action="show-inline-dropdown" data-dropdown-type="status" data-issue-id="${m(e.id)}" title="Status: ${Re(e.status)}">
                    ${ft(e.status)}
                </button>
                <span class="issue-identifier">${e.identifier}</span>
                <span class="issue-type-badge type-${e.issue_type||"task"}">${Ye(e.issue_type)}</span>
                <a class="issue-title" href="/issue/${encodeURIComponent(e.identifier)}" data-action="navigate-issue" data-issue-id="${m(e.id)}">${Sg(e.title,c)}${p?` <span class="issue-search-snippet" title="Matched in description">— ${p}</span>`:""}</a>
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
                    ${n?vt(t,"avatar-small"):'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>'}
                </button>
            </div>
        </div>
    `}function kt(e){const t={urgent:'<svg width="16" height="16" viewBox="0 0 16 16" class="priority-urgent"><rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor"/><text x="8" y="11.5" text-anchor="middle" fill="var(--bg-primary)" font-size="10" font-weight="bold">!</text></svg>',high:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-high"><rect x="1" y="3" width="3" height="12" rx="1"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',medium:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-medium"><rect x="1" y="6" width="3" height="9" rx="1" opacity="0.3"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',low:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-low"><rect x="1" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="6" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',no_priority:'<svg width="16" height="16" viewBox="0 0 16 16" class="priority-none"><line x1="3" y1="8" x2="13" y2="8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/><line x1="3" y1="11" x2="13" y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/></svg>'};return t[e]||t.no_priority}function ft(e){const t={backlog:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-backlog"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>',todo:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-todo"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',in_progress:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-progress"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 0 12" fill="currentColor"/></svg>',in_review:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-review"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 6 6 6 6 0 0 1-6 6" fill="currentColor"/></svg>',done:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-done"><circle cx="8" cy="8" r="6" fill="currentColor"/><path d="M5 8l2 2 4-4" stroke="var(--bg-primary)" stroke-width="1.5" fill="none"/></svg>',canceled:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-canceled"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" stroke-width="1.5"/></svg>'};return t[e]||t.backlog}ne({"toggle-group":(e,t)=>{if((e==null?void 0:e.type)==="keydown"){if(e.repeat)return;e.preventDefault()}N0(t.group)},"show-inline-dropdown":(e,t,n)=>{Dd(e,t.dropdownType,t.issueId,n)},"navigate-issue":(e,t)=>{e.metaKey||e.ctrlKey||e.shiftKey||e.button===1||(e.preventDefault(),ve(t.issueId))}});const Mo=new Set(["image/png","image/jpeg","image/gif","image/webp"]),Ud={file:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',clip:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',remove:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>'},Ro=new Map,Dn=new Map;function Gd(e){for(const t of e||[])t&&Qs.test(t.id)&&Ro.set(t.id,t)}function jo(e){return String(e||"").split(";")[0].trim().toLowerCase()}function Tg(e){let t=Dn.get(e);return t||(t={promise:null,url:null,type:null},Dn.set(e,t),t.promise=g.fetchAttachmentContent(e).then(n=>(t.type=jo(n.type),Dn.get(e)===t&&Mo.has(t.type)&&(t.url=URL.createObjectURL(n)),t)),t.promise.catch(()=>{Dn.get(e)===t&&Dn.delete(e)})),t.promise}function G0(e){const t=Dn.get(e);t!=null&&t.url&&URL.revokeObjectURL(t.url),Dn.delete(e)}function Lg(){for(const e of[...Dn.keys()])document.querySelector(`img[data-attachment-id="${e}"]`)||G0(e)}function z0(e){return`/api/attachments/${e}/content`}function Ag(e,t){const n=document.createElement("a");return n.className="attachment-link",n.href=z0(e),n.setAttribute("data-action","open-attachment"),n.setAttribute("data-attachment-ref",e),t&&n.setAttribute("data-filename",t),n.innerHTML=Ud.clip,n.append(` ${t||"Download attachment"}`),n}function V0(e,t){const n=document.createElement("span");n.className="attachment-unavailable";const i=(e==null?void 0:e.status)===410?"file no longer stored":(e==null?void 0:e.status)===404?"not found":"could not be loaded";return n.textContent=`${t||"Attachment"}: ${i}`,n}function zr(e=document){var n;const t=e.querySelectorAll("img[data-attachment-id]:not([data-attachment-state])");for(const i of t){const s=i.getAttribute("data-attachment-id");if(!Qs.test(s)){i.setAttribute("data-attachment-state","invalid");continue}const o=i.getAttribute("alt")||((n=Ro.get(s))==null?void 0:n.filename)||"",a=Ro.get(s);if(a&&!Mo.has(jo(a.content_type))){i.replaceWith(Ag(s,a.filename||o));continue}i.setAttribute("data-attachment-state","loading"),Tg(s).then(r=>{r.url?(i.src=r.url,i.setAttribute("data-attachment-state","loaded")):i.isConnected&&i.replaceWith(Ag(s,o))},r=>{i.setAttribute("data-attachment-state","failed"),i.isConnected&&!i.closest(".attachment-thumb")&&i.replaceWith(V0(r,o))}).finally(Vd)}}let zd=!1;function Vd(){zd||(zd=!0,queueMicrotask(()=>{zd=!1,!(typeof document>"u")&&(zr(document),Lg())}))}let Kd=null;function K0(){Kd||typeof MutationObserver>"u"||!document.body||(Kd=new MutationObserver(Vd),Kd.observe(document.body,{childList:!0,subtree:!0}),document.addEventListener("auxclick",uI),Vd())}async function Cg(e,t){try{const n=await g.fetchAttachmentContent(e),i=URL.createObjectURL(n),s=document.createElement("a");s.href=i,s.download=t||"attachment",s.rel="noopener",s.style.display="none",document.body.appendChild(s),s.click(),s.remove(),setTimeout(()=>URL.revokeObjectURL(i),1e4)}catch(n){I("download attachment",n)}}let Mn=null;function W0(){Mn==null||Mn.disconnect(),Mn=null;const e=document.getElementById("modal-overlay");!e||typeof MutationObserver>"u"||(Mn=new MutationObserver(()=>{var t;e.classList.contains("hidden")&&(Mn.disconnect(),Mn=null,(t=document.querySelector("#modal-content .attachment-viewer"))==null||t.remove(),Lg())}),Mn.observe(e,{attributes:!0,attributeFilter:["class"]}))}function Y0(e,t){var n,i;document.getElementById("modal-title").textContent=t||"Attachment",document.getElementById("modal-content").innerHTML=`
        <figure class="attachment-viewer">
            <img data-attachment-id="${m(e)}" alt="${m(t||"")}">
            <figcaption class="attachment-viewer-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-action="download-attachment" data-attachment-id="${m(e)}" data-filename="${m(t||"")}">Download</button>
            </figcaption>
        </figure>`,(n=document.querySelector(".modal"))==null||n.classList.add("modal-wide"),z(),W0(),(i=document.querySelector("#modal-content .attachment-viewer-actions button"))==null||i.focus(),zr(document.getElementById("modal-content"))}async function Q0(e,{filename:t="",contentType:n=""}={}){if(!Qs.test(e||""))return;const i=Ro.get(e),s=t||(i==null?void 0:i.filename)||"";let o=jo(n||(i==null?void 0:i.content_type));if(!o)try{o=(await Tg(e)).type}catch(a){I("open attachment",a);return}Mo.has(o)?Y0(e,s):Cg(e,s)}let ie=null;function Wd(e){const t=Number(e)||0;return t<1024?`${t} B`:t<1024*1024?`${(t/1024).toFixed(t<10*1024?1:0)} KB`:`${(t/(1024*1024)).toFixed(1)} MB`}function Z0(e,{userId:t,isAdmin:n}){return n!==!1||!!t&&e.uploader_id===t}function X0(e,t){const n=Mo.has(jo(e.content_type)),i=e.filename||"attachment",s=[Wd(e.size),e.uploader_name||"Unknown",Ae(e.created_at)].filter(Boolean).map(u).join(" · ");return`
        <li class="attachment-item">
            <button type="button" class="attachment-open" data-action="open-attachment" data-attachment-id="${m(e.id)}" data-filename="${m(i)}" data-content-type="${m(e.content_type||"")}" title="${n?"View":"Download"} ${m(i)}">
                <span class="attachment-thumb">${n?`<img data-attachment-id="${m(e.id)}" alt="">`:Ud.file}</span>
                <span class="attachment-name">${u(i)}</span>
                <span class="attachment-meta">${s}</span>
            </button>
            ${Z0(e,t)?`<button type="button" class="attachment-delete" data-action="delete-attachment" data-attachment-id="${m(e.id)}" data-filename="${m(i)}" title="Delete" aria-label="Delete ${m(i)}">${Ud.remove}</button>`:""}
        </li>`}const Bg=10*1024*1024,J0=/^(image\/|video\/|audio\/|font\/)|^application\/(zip|gzip|x-gzip|x-tar|x-7z-compressed|x-rar-compressed|vnd\.rar|x-bzip2|x-xz|java-archive|vnd\.android\.package-archive|x-msdownload|wasm)$/,eI=2*1024*1024;function tI(e){const t=(e==null?void 0:e.name)||"file",n=jo(e==null?void 0:e.type);return!e||e.size===0&&!n?`${t} is empty or a folder`:e.size>Bg?`${t} is ${Wd(e.size)}; the limit is ${Wd(Bg)}`:n&&!Mo.has(n)&&J0.test(n)?`${t} can't be attached: only PNG, JPEG, GIF, WebP, PDF or plain text`:null}const nI="Drop files here, or use Add. PNG, JPEG, GIF, WebP, PDF or text, up to 10 MB.";function Dg(e,t){return e===null?'<p class="attachments-hint">Attachments could not be loaded.</p>':e.length?`<ul class="attachment-grid">${e.map(n=>X0(n,t)).join("")}</ul>`:`<p class="attachments-hint">${nI}</p>`}function iI(e,t,{userId:n=null,isAdmin:i=!1}={}){ie={issueId:e,attachments:t?[...t]:null,userId:n,isAdmin:i},Gd(t||[]);const s=(t==null?void 0:t.length)||0;return`
        <section class="attachments${Array.isArray(t)&&!s?" is-empty":""}" id="issue-attachments" aria-label="Attachments" data-issue-id="${m(e)}">
            <div class="related-head">
                <h3 id="attachments-heading" tabindex="-1">Attachments <span class="section-count">${s||""}</span></h3>
                <label class="ticket-gate-text-btn attachments-add">
                    + Add
                    <input type="file" multiple class="sr-only" data-action="pick-attachments" data-issue-id="${m(e)}" aria-label="Attach files">
                </label>
            </div>
            <div class="attachments-status" role="status" aria-live="polite"></div>
            <div class="attachments-body">${Dg(ie.attachments,{userId:n,isAdmin:i})}</div>
        </section>`}function Yd(e){const t=document.getElementById("issue-attachments");return t&&ie&&ie.issueId===e&&t.dataset.issueId===e?t:null}function Qd(e,t){var i;const n=(i=Yd(e))==null?void 0:i.querySelector(".attachments-status");n&&(n.textContent=t)}function Mg(e){const t=Yd(e);if(!t)return;const{attachments:n,userId:i,isAdmin:s}=ie;t.querySelector(".section-count").textContent=n!=null&&n.length?String(n.length):"",t.classList.toggle("is-empty",Array.isArray(n)&&n.length===0);const o=t.querySelector(".attachments-body");o.innerHTML=Dg(n,{userId:i,isAdmin:s}),zr(o)}function sI(){if(typeof crypto<"u"&&typeof crypto.randomUUID=="function")return crypto.randomUUID();const e=crypto.getRandomValues(new Uint8Array(16));e[6]=e[6]&15|64,e[8]=e[8]&63|128;const t=[...e].map(n=>n.toString(16).padStart(2,"0")).join("");return`${t.slice(0,8)}-${t.slice(8,12)}-${t.slice(12,16)}-${t.slice(16,20)}-${t.slice(20)}`}const oI=e=>new Promise(t=>setTimeout(t,e)),Rg={inFlightRetryMs:1e3,inFlightTries:3},jg=e=>{var t;return((t=e==null?void 0:e.detail)==null?void 0:t.error_code)==="idempotency_in_flight"};async function aI(e,t){const n=sI(),i=()=>g.uploadAttachment(e,t,{idempotencyKey:n});try{return await i()}catch(s){if(!(s!=null&&s.isNetworkError)||t.size>eI)throw s}for(let s=1;;s++)try{return await i()}catch(o){if(!jg(o)||s>=Rg.inFlightTries)throw o;await oI(Rg.inFlightRetryMs)}}async function rI(e){try{const t=await g.getAttachments(e);return Gd(t),(ie==null?void 0:ie.issueId)===e&&(ie.attachments=[...t]),t}catch{return null}}let Pg=Promise.resolve();function qg(e,t){const n=[...t||[]],i=Pg.then(()=>lI(e,n));return Pg=i.catch(()=>0),i}async function lI(e,t){if(!t.length)return 0;let n=0,i=!1;for(const[s,o]of t.entries()){const a=tI(o);if(a){_(a,"error");continue}Qd(e,t.length>1?`Uploading ${o.name} (${s+1} of ${t.length})…`:`Uploading ${o.name}…`);try{const r=await aI(e,o);n+=1,Gd([r]),(ie==null?void 0:ie.issueId)===e&&ie.attachments&&(ie.attachments=[...ie.attachments.filter(l=>l.id!==r.id),r])}catch(r){r!=null&&r.isNetworkError||jg(r)?(i=!0,_(`${o.name} may not have been attached; the list shows what was`,"error")):I(`attach ${o.name}`,r)}}return(ie==null?void 0:ie.issueId)===e&&(i||n&&ie.attachments===null)&&await rI(e),Mg(e),Qd(e,n?n===1?"1 file attached":`${n} files attached`:""),n&&_(n===1?"File attached":`${n} files attached`,"success"),n}async function cI(e,t){if(!Qs.test(e||"")||!confirm(`Delete ${t||"this attachment"}? Comments that show it will show it as missing.`))return!1;try{await g.deleteAttachment(e)}catch(a){return I("delete attachment",a),!1}Ro.delete(e);const n=ie==null?void 0:ie.issueId,i=(ie==null?void 0:ie.attachments)||[],s=i.findIndex(a=>a.id===e);ie!=null&&ie.attachments&&(ie.attachments=i.filter(a=>a.id!==e)),Mg(n);const o=Yd(n);if(o){const a=ie.attachments||[],r=a[Math.min(Math.max(s,0),a.length-1)],l=r?o.querySelector(`.attachment-open[data-attachment-id="${r.id}"]`):(o.classList.contains("is-empty")?document.querySelector('.sidebar-actions input[data-action="pick-attachments"]'):null)||o.querySelector("#attachments-heading");l==null||l.focus(),Qd(n,`${t||"Attachment"} deleted`)}return _("Attachment deleted","success"),!0}function dI(e,t,n){if(!e)return;const i=r=>{var l;return Array.from(((l=r.dataTransfer)==null?void 0:l.types)||[]).includes("Files")},s=r=>{var l;return(l=document.getElementById("issue-attachments"))==null?void 0:l.classList.toggle("is-dragover",r)};e.addEventListener("dragover",r=>{i(r)&&(r.preventDefault(),r.dataTransfer&&(r.dataTransfer.dropEffect="copy"),s(!0))},{signal:n}),e.addEventListener("dragleave",r=>{r.relatedTarget&&e.contains(r.relatedTarget)||s(!1)},{signal:n}),e.addEventListener("drop",r=>{i(r)&&(r.preventDefault(),s(!1),qg(t,r.dataTransfer.files))},{signal:n});const o=new AbortController;n==null||n.addEventListener("abort",()=>o.abort(),{once:!0});const a=()=>e.isConnected&&!e.closest(".hidden");for(const r of["dragover","drop"])document.addEventListener(r,l=>{var c,d;if(!a()){o.abort();return}!i(l)||l.defaultPrevented||e.contains(l.target)||(d=(c=l.target)==null?void 0:c.closest)!=null&&d.call(c,'input[type="file"]')||(l.preventDefault(),l.dataTransfer&&(l.dataTransfer.dropEffect="none"),r==="drop"&&s(!1))},{signal:o.signal})}const Zd=(e,t)=>e.type==="click"||e.type==="keydown"&&t.tagName!=="A"&&t.tagName!=="BUTTON";function Ng(e){Q0(e.dataset.attachmentId||e.dataset.attachmentRef,{filename:e.dataset.filename||e.getAttribute("alt")||"",contentType:e.dataset.contentType||""})}function uI(e){var n,i;if(e.button!==1)return;const t=(i=(n=e.target)==null?void 0:n.closest)==null?void 0:i.call(n,'[data-action="open-attachment"]');t&&(e.preventDefault(),Ng(t))}ne({"open-attachment":(e,t,n)=>{Zd(e,n)&&(e.preventDefault(),Ng(n))},"download-attachment":(e,t,n)=>{Zd(e,n)&&Cg(t.attachmentId,t.filename)},"delete-attachment":(e,t,n)=>{Zd(e,n)&&cI(t.attachmentId,t.filename)},"pick-attachments":(e,t,n)=>{if(e.type!=="change")return;const i=[...n.files||[]];n.value="",qg(t.issueId,i)}});const ts={check:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>',ring:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="12" cy="12" r="8"/></svg>',link:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>'};function Rn(e){return!!(e&&e.attestation&&!e.attestation.approved_at)}function Po(e){return!!(e&&e.approval_mode==="gate"&&!e.attestation)}function Xd(e){const t=e&&e.last_rejection;return t&&!t.superseded_at?t:null}function Vr(e){return Po(e)&&!!Xd(e)}function Kr(e,{canAct:t=!1}={}){const n=e&&e.pending_rituals||[],i=e&&e.completed_rituals||[],s=[],o=[];for(const a of n)((Rn(a)||Po(a)&&!Vr(a))&&t?s:o).push(a);return{needsYou:s,waiting:o,done:i,total:n.length+i.length}}function Jd(e,t,n){return e===1?t:n}function qo(e){return Rn(e)?"Review":Vr(e)?"Ask again for":Po(e)?"Sign off on":Xd(e)?"Re-attest":"Attest"}function eu(e,t){return Rn(e)?"an admin":Po(e)&&!Vr(e)?"a person":t||"the assignee"}function pI(e){return e&&e.trigger==="ticket_claim"?"needed to start":"needed to close"}function Og(e,t){return`<div class="ticket-gate-kicker">Waiting on ${u(e)}<span class="ticket-gate-when"> · ${pI(t)}</span></div>`}function Hg(e){const t=e&&e.artifact_ref;if(!t||typeof t!="string")return"";if(/^https?:\/\//i.test(t))return`<a class="ticket-gate-artifact" href="${m(t)}" target="_blank" rel="noopener noreferrer">${ts.link}${u(t.replace(/^https?:\/\//i,""))}</a>`;const n=`/document/${encodeURIComponent(t)}`;return`<a class="ticket-gate-artifact" href="${m(n)}" data-action="open-gate-document" data-document-id="${m(t)}">${ts.link}Linked document</a>`}function Fg(e){const t=e.attestation;return t?`
        <div class="ticket-gate-attestation">
            <div class="ticket-gate-by">${u(t.attested_by_name||"Someone")} attested ${u(Ae(t.attested_at))}</div>
            ${t.note?`<div class="ticket-gate-note markdown-body">${yt(t.note)}</div>`:""}
            ${Hg(t)}
        </div>`:""}function Ug(e){const t=u(e.rejected_by_name||"Someone"),n=e.rejected_at?` ${u(Ae(e.rejected_at))}`:"";return`${t} sent it back${n}: “${u(e.note||"")}”`}function tu(e){const t=e&&e.last_rejection;return!t||!t.superseded_at||!Rn(e)?"":`<div class="ticket-gate-earlier">Sent back before: ${Ug(t)}</div>`}const ns=(e,t)=>`data-ritual-id="${m(e.id)}" data-issue-id="${m(t)}" data-ritual-name="${m(e.name)}"`;function mI(e,t){const n=`<button type="button" class="ticket-gate-text-btn" data-action="reject-ticket-ritual" ${ns(e,t)}>Send back…</button>`;return Rn(e)?`
            <button type="button" class="btn btn-primary" data-action="approve-ticket-ritual" ${ns(e,t)}>Approve</button>
            ${n}`:`
        <button type="button" class="btn btn-primary" data-action="complete-ticket-ritual" ${ns(e,t)} data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Sign off</button>
        ${n}`}function fI(e,t,n){return Vr(e)?n?`<button type="button" class="ticket-gate-text-btn" data-action="complete-ticket-ritual" ${ns(e,t)} data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Sign off anyway</button>`:"":Rn(e)||Po(e)?"":e.note_required||e.artifact?`<button type="button" class="ticket-gate-text-btn" data-action="attest-ticket-ritual-modal" ${ns(e,t)} data-ritual-prompt="${m(e.prompt||"")}" data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Attest it yourself…</button>`:`<button type="button" class="ticket-gate-text-btn" data-action="attest-ticket-ritual" ${ns(e,t)}>Attest it yourself</button>`}function Gg(e,t){if(e.length===0)return"";const[n,...i]=e,s=i.length?`, and ${i.length} more`:"";return`<div class="ticket-gate-then">${t}: ${u(qo(n).toLowerCase())} <b>${u(n.name)}</b>${s}.</div>`}function nu(e,t){const{needsYou:n,waiting:i,done:s,total:o}=e,a=(l,c,d,p)=>`<li class="${c}"><span class="ticket-gate-li-ic">${l}</span><span class="ticket-gate-li-name">${u(d)}</span><span class="ticket-gate-li-who">${u(p)}</span></li>`,r=[...s.map(l=>{var c;return a(ts.check,"done",l.name,(c=l.attestation)!=null&&c.attested_by_name?`by ${l.attestation.attested_by_name}`:"done")}),...n.map(l=>a(ts.ring,"you",l.name,"waiting on you")),...i.map(l=>a(ts.ring,"",l.name,`waiting on ${eu(l,t)}`))];return`
        <details class="ticket-gate-list">
            <summary>${s.length} of ${o} ${Jd(o,"ritual","rituals")} done</summary>
            <ul>${r.join("")}</ul>
        </details>`}function hI(e,{canAct:t=!1}={}){const{needsYou:n,waiting:i}=Kr(e,{canAct:t});return n[0]||i[0]||null}function gI(e,{canAct:t=!1,assigneeName:n=null}={}){const{needsYou:i,waiting:s,total:o}=Kr(e,{canAct:t});if(o===0)return"";const a=i[0]||s[0];return a?`Waiting on ${i.length?"you":eu(a,n)}: ${qo(a).toLowerCase()} ${a.name}.`:`All ${o} ${Jd(o,"ritual","rituals")} done.`}function vI(e,t,{canAct:n=!1,assigneeName:i=null}={}){const s=Kr(e,{canAct:n}),{needsYou:o,waiting:a,total:r}=s;if(r===0)return"";if(o.length===0&&a.length===0)return`
            <section class="ticket-gate clear" aria-label="Rituals" tabindex="-1">
                <span class="ticket-gate-clear-ic">${ts.check}</span>
                ${nu(s,i).replace(/<summary>[^<]*<\/summary>/,`<summary>All ${r} ${Jd(r,"ritual","rituals")} done</summary>`)}
            </section>`;if(o.length>0){const p=o[0];return`
            <section class="ticket-gate you" aria-label="Rituals" tabindex="-1" data-ritual-id="${m(p.id)}">
                ${Og("you",p)}
                <h2 class="ticket-gate-step">${u(qo(p))} <b>${u(p.name)}</b></h2>
                ${p.prompt?`<div class="ticket-gate-asks markdown-body">${yt(p.prompt)}</div>`:""}
                ${Fg(p)}
                ${tu(p)}
                <div class="ticket-gate-actions">${mI(p,t)}</div>
                ${Gg([...o.slice(1),...a],"Then")}
                ${nu(s,i)}
            </section>`}const l=a[0],c=l.attestation?null:Xd(l),d=fI(l,t,n);return`
        <section class="ticket-gate waiting" aria-label="Rituals" tabindex="-1" data-ritual-id="${m(l.id)}">
            ${Og(eu(l,i),l)}
            <h2 class="ticket-gate-step">${u(qo(l))} <b>${u(l.name)}</b></h2>
            ${c?`<div class="ticket-gate-asks">${Ug(c)}</div>`:l.prompt?`<div class="ticket-gate-asks markdown-body">${yt(l.prompt)}</div>`:""}
            ${Fg(l)}
            ${tu(l)}
            ${d?`<div class="ticket-gate-actions">${d}</div>`:""}
            ${Gg(a.slice(1),"After that")}
            ${nu(s,i)}
        </section>`}function bI(e,{canAct:t=!1}={}){const{needsYou:n}=Kr(e,{canAct:t});if(n.length===0)return"";const i=n[0],s=n.length>1?`<span class="ticket-gate-sticky-more"> and ${n.length-1} more</span>`:"";return`
        <span class="ticket-gate-sticky-text">Waiting on you: ${u(qo(i).toLowerCase())} <b>${u(i.name)}</b>${s}</span>
        <button type="button" class="ticket-gate-text-btn accent" data-action="scroll-to-ticket-gate">Go to it ↑</button>`}const zg={doc:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',remove:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'},Vg=(e,t,n)=>`<a href="/issue/${encodeURIComponent(t)}" class="related-link" data-action="navigate-issue" data-issue-id="${m(e)}" data-identifier="${m(t)}"><span class="related-id">${u(t)}</span><span class="related-title">${u(n)}</span></a>`;function yI(e){return e.relation_type==="blocked_by"||e.relation_type==="blocks"&&e.direction==="incoming"?"Blocked by":e.relation_type==="blocks"?"Blocks":e.relation_type==="duplicates"?e.direction==="incoming"?"Duplicated by":"Duplicates":"Related"}const Kg={"Blocked by":0,"Sub-issue":1,Blocks:2,Duplicates:3,"Duplicated by":3,Related:4,Document:5},wI=e=>`<a href="/document/${encodeURIComponent(e.id)}" class="related-link" data-action="open-linked-document" data-document-id="${m(e.id)}"><span class="related-title">${u(e.title||"Untitled")}</span></a>`;function $I(e,t=[],n=[],{formatEstimate:i=null,documents:s=[]}={}){const o=r=>r.estimate==null?"":` · ${u(i?i(r.estimate,r.project_id||e.project_id):`${r.estimate} pts`)}`,a=[...(t||[]).map(r=>({kind:"Sub-issue",html:`
                <li class="related-row">
                    <span class="related-status">${ft(r.status)}</span>
                    ${Vg(r.id,r.identifier,r.title)}
                    <span class="related-kind">Sub-issue${o(r)}</span>
                </li>`})),...(n||[]).map(r=>{const l=yI(r);return{kind:l,html:`
                <li class="related-row">
                    <span class="related-status">${ft(r.related_issue_status)}</span>
                    ${Vg(r.related_issue_id,r.related_issue_identifier,r.related_issue_title)}
                    <span class="related-kind${l==="Blocked by"?" blocked":""}">${l}</span>
                    <button type="button" class="related-remove" data-action="remove-relation" data-issue-id="${m(e.id)}" data-relation-id="${m(r.id)}" title="Remove link" aria-label="Remove link to ${m(r.related_issue_identifier)}">${zg.remove}</button>
                </li>`}}),...(s||[]).map(r=>({kind:"Document",html:`
                <li class="related-row">
                    <span class="related-status">${zg.doc}</span>
                    ${wI(r)}
                    <span class="related-kind">Document</span>
                </li>`}))].sort((r,l)=>Kg[r.kind]-Kg[l.kind]);return`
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
        </section>`}const kI=e=>e&&e.is_agent?` title="${m(e.owner_name?`AI agent of ${e.owner_name}`:"AI agent")}"`:"";function _I(e){return`
        <li class="comment timeline-comment">
            <div class="comment-avatar">${u((e.author_name||"U").charAt(0).toUpperCase())}</div>
            <div class="comment-body">
                <div class="comment-header">
                    <span class="comment-author"${kI(e.author)}>${u(e.author_name||"User")}</span>
                    <span class="comment-date">${u(Ae(e.created_at))}</span>
                </div>
                <div class="comment-content markdown-body">${ti(e.content).trim()}</div>
            </div>
        </li>`}const Wg=(e,t,n=!1)=>`<details class="timeline-note"${n?" open":""}><summary>${e}</summary><div class="markdown-body comment-content">${ti(t).trim()}</div></details>`;function EI(e,{formatText:t,formatActor:n,gateShowsIt:i,awaitingReview:s}){let o,a="",r="";return e.activity_type==="ritual_attested"?(o=`Attested <b>${u(e.field_name||"a ritual")}</b>`,i?a=' · <button type="button" class="ticket-gate-text-btn accent" data-action="scroll-to-ticket-gate">waiting for review ↑</button>':(s&&(a=" · waiting for review"),e.new_value&&(r=Wg("Note",e.new_value)))):e.activity_type==="ritual_rejected"?(o=`Sent back <b>${u(e.field_name||"a ritual")}</b>`,e.new_value&&(r=Wg("Reason",e.new_value,!0))):o=t(e),`
        <li class="timeline-event${e.activity_type==="ritual_rejected"?" sent-back":""}">
            <span class="timeline-dot" aria-hidden="true"></span>
            <div class="timeline-event-body">
                <span class="timeline-text">${o}</span>${a}
                <span class="timeline-meta">· ${u(n(e))} · ${u(Ae(e.created_at))}</span>
                ${r}
            </div>
        </li>`}function xI(e,t){const n=new Set((e||[]).filter(s=>s.activity_type==="ritual_attested").map(s=>s.field_name));return[...t&&t.pending_rituals||[],...t&&t.completed_rituals||[]].filter(s=>s.attestation&&!n.has(s.name)).map(s=>({activity_type:"ritual_attested",field_name:s.name,new_value:s.attestation.note||null,user_name:s.attestation.attested_by_name||null,user:s.attestation.attester||null,created_at:s.attestation.attested_at}))}function II(e){const t=[];let n=[];const i=()=>{n.length>1?t.push(`<li class="timeline-run"><details><summary>${n.length} updates</summary><ol class="timeline timeline-run-list">${n.join("")}</ol></details></li>`):t.push(...n),n=[]};for(const s of e)s.fold?n.push(s.html):(i(),t.push(s.html));return i(),t.join("")}function SI({comments:e=[],activities:t=[],ritualStatus:n=null,gateRitualName:i=null,activitiesTruncated:s=!1,commentsLoadFailed:o=!1,issueId:a},r){const l=new Set((n&&n.pending_rituals||[]).filter(h=>h.attestation&&!h.attestation.approved_at).map(h=>h.name)),c=[...t||[],...xI(t,n)],d=new Map;for(const h of c){if(h.activity_type!=="ritual_attested"||!l.has(h.field_name))continue;const v=d.get(h.field_name);(!v||new Date(h.created_at)>new Date(v.created_at))&&d.set(h.field_name,h)}const p=[...(e||[]).map(h=>({at:h.created_at,html:_I(h),fold:!1})),...c.filter(h=>h.activity_type!=="commented").map(h=>{const v=d.get(h.field_name)===h;return{at:h.created_at,html:EI(h,{...r,awaitingReview:v,gateShowsIt:v&&h.field_name===i}),fold:!v&&h.activity_type!=="ritual_rejected"}})].sort((h,v)=>new Date(h.at)-new Date(v.at)),f=(e||[]).length;return`
        <section class="issue-detail-section ticket-timeline" id="comments-section" aria-label="Comments and activity">
            <h3>Activity${f?` <span class="section-count">· ${f} ${f===1?"comment":"comments"}</span>`:""}</h3>
            ${o?`
                <div class="comments-error">
                    Comments failed to load.
                    <button type="button" class="btn btn-secondary btn-sm" data-action="retry-issue-comments" data-issue-id="${m(a)}">Retry</button>
                </div>`:""}
            ${s?'<div class="timeline-truncated">Older activity is not shown.</div>':""}
            ${p.length?`<ol class="timeline comments-list">${II(p)}</ol>`:o?"":'<div class="comments-empty">No comments yet</div>'}
        </section>`}async function Yg(e){try{const t=await g.getIssue(e),n=await g.getSprints(t.project_id),s=Ri(t.project_id).map(a=>`
            <option value="${a.value===null?"":a.value}" ${t.estimate===a.value?"selected":""}${a.value===0?` title="${m(jc)}"`:""}>${u(a.label)}</option>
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
        `,z();const o=document.getElementById("edit-issue-description");if(o){const a=Si(e);let r=!1;const l=t.description||"";if(a&&a===l)_n(e,null),au(e);else if(a){const c=Mm(e),d=document.getElementById("edit-issue-description-draft-warning");c!==null&&c===l?(o.value=a,d&&(d.textContent="Restored your unsaved description draft.",d.classList.remove("hidden"))):(r=!0,o.readOnly=!0,o.classList.add("field-locked"),d&&(o.setAttribute("aria-describedby",d.id),d.textContent="You have an unsaved description draft that was not written against the current description. Review it in the description editor on the issue page; until then the description can't be edited here. Other fields can.",d.classList.remove("hidden")))}r||Sc("the description"),o.addEventListener("input",()=>{if(r)return;const c=o.value;c!==(t.description||"")?_n(e,c,t.description||""):_n(e,null),au(e)})}}catch(t){I("load issue",t)}}async function TI(e,t){try{const n=document.getElementById("edit-issue-title"),i=document.getElementById("edit-issue-description"),s=document.getElementById("edit-issue-status"),o=document.getElementById("edit-issue-priority"),a=document.getElementById("edit-issue-type"),r=document.getElementById("edit-issue-estimate"),l=document.getElementById("edit-issue-sprint");if(!n||!s||!o||!a)throw new Error("Required form fields not found");const c={title:n.value,description:i?i.value:"",priority:o.value,issue_type:a.value,estimate:r&&r.value?parseInt(r.value):null,sprint_id:l&&l.value?l.value:null};(!s.dataset.original||s.value!==s.dataset.original)&&(c.status=s.value);const d=await g.updateIssue(t,c);Si(t)===c.description&&_n(t,null),F(),await ve(t),_("Issue updated!","success"),To(d)}catch(n){I("update issue",n)}}async function LI(e){if(confirm("Are you sure you want to delete this issue?"))try{await g.deleteIssue(e),await Vt(),await wt(),O("issues"),_("Issue deleted!","success")}catch(t){I("delete issue",t)}}ne({"update-issue":(e,t)=>{TI(e,t.issueId)}});const AI=1,CI={bold:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/></svg>',italic:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="19" y1="5" x2="10" y2="5"/><line x1="14" y1="19" x2="5" y2="19"/><line x1="15" y1="5" x2="9" y2="19"/></svg>',code:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',link:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',bulletList:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg>',blockquote:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="5" y1="5" x2="5" y2="19"/><line x1="10" y1="8" x2="19" y2="8"/><line x1="10" y1="12" x2="19" y2="12"/><line x1="10" y1="16" x2="16" y2="16"/></svg>'},BI=[["bold","Bold"],["italic","Italic"],["code","Code"],["link","Link"],["bulletList","Bulleted list"],["blockquote","Quote"]],DI="This comment uses markdown the editor would change, so it stays as markdown.";let is=null;function MI(){const e=document.querySelector('meta[name="chaotic-version"]'),t=e?e.getAttribute("data-editor"):"";return`/static/js/editor.bundle.js${!!t&&/^[0-9a-f]{8}$/.test(t)?`?v=${t}`:""}`}function Wr(e){return e&&e.API_VERSION===AI?e:null}function RI(){const e=Wr(window.ChaoticEditor);return e?Promise.resolve(e):is||(is=new Promise((t,n)=>{const i=document.createElement("script");i.src=MI(),i.async=!0,i.onload=()=>{const s=Wr(window.ChaoticEditor);s?t(s):n(new Error("editor bundle is a different version"))},i.onerror=()=>{i.remove(),n(new Error("editor bundle failed to load"))},document.head.appendChild(i)}).then(t=>(is=null,t),t=>{throw is=null,t}),is)}const ss=new Map;function jI(e,{signal:t,mentionContext:n={},placeholder:i="",restore:s=null}={}){const o=document.getElementById(e);if(!o||o.dataset.richComposer==="true")return null;o.dataset.richComposer="true";const a=o.closest("form"),r={textarea:o,form:a,editor:null,api:null,wrapper:null,toolbar:null,note:null,mode:"markdown",syncing:!1,composing:!1,pendingApi:null,destroyed:!1,mentionContext:n,placeholder:i||o.getAttribute("placeholder")||"",start:null};return ss.set(e,r),PI(r,t),o.addEventListener("compositionstart",()=>{r.composing=!0},{signal:t}),o.addEventListener("compositionend",()=>{if(r.composing=!1,r.pendingApi){const l=r.pendingApi;r.pendingApi=null,iu(r,l,{focus:document.activeElement===o})}},{signal:t}),r.start=({focus:l=!1,restoreTo:c=null}={})=>{if(r.editor||r.destroyed||I$()==="markdown")return;const d=Wr(window.ChaoticEditor);if(d){iu(r,d,{focus:l,restore:c});return}RI().then(p=>{if(!(r.destroyed||r.editor||!p)){if(r.composing){r.pendingApi=p;return}iu(r,p,{focus:l||document.activeElement===o})}}).catch(()=>{})},o.addEventListener("focus",()=>r.start(),{signal:t}),ou(r,"markdown",{}),Wr(window.ChaoticEditor)&&r.start({restoreTo:s}),a==null||a.addEventListener("focusin",()=>a.classList.add("composer-active"),{signal:t}),a==null||a.addEventListener("focusout",l=>{!a.contains(l.relatedTarget)&&!o.value&&a.classList.remove("composer-active")},{signal:t}),s&&(a==null||a.classList.add("composer-active")),o.addEventListener("input",()=>{var l,c;if(!(r.syncing||r.mode!=="rich"||!r.editor)){if(!r.api.roundTripsCleanly(r.editor,o.value,ti)){su(r,{focus:!0,refused:!0});return}r.editor.commands.setContent(o.value,{contentType:"markdown",emitUpdate:!1}),r.editor.commands.focus("end"),(c=(l=r.wrapper).scrollIntoView)==null||c.call(l,{behavior:"smooth",block:"nearest"})}},{signal:t}),t==null||t.addEventListener("abort",()=>OI(e,r)),r}function PI(e,t){const{textarea:n,form:i}=e,s=document.createElement("div");s.className="toolbar rich-composer-toolbar",s.setAttribute("role","toolbar"),s.setAttribute("aria-label","Formatting"),s.innerHTML=`${BI.map(([r,l])=>`<button type="button" class="icon-btn" data-tool="${r}" title="${l}" aria-label="${l}" aria-pressed="false" tabindex="-1">${CI[r]}</button>`).join("")}
        <span class="toolbar-spacer"></span>
        <button type="button" class="btn-link rich-mode-toggle" data-tool="mode" aria-pressed="false" tabindex="0">Markdown</button>`;const o=document.createElement("div");o.className="rich-composer-note",o.setAttribute("role","status"),o.hidden=!0,s.addEventListener("mousedown",r=>{r.target.closest("button")&&r.preventDefault()},{signal:t}),s.addEventListener("click",r=>{const l=r.target.closest("button[data-tool]");if(l){if(l.dataset.tool==="mode"){e.mode==="rich"?su(e,{focus:!0,remember:!0}):Qg(e,{focus:!0});return}if(!(!e.editor||e.mode!=="rich")){if(l.dataset.tool==="link"){const c=e.editor.getAttributes("link").href||"",d=window.prompt("Link URL (leave empty to remove the link)",c);if(d===null){e.editor.commands.focus();return}e.api.COMMANDS.link(e.editor,d)||_("That link can’t be added. Use an http, https or mailto address.","error")}else e.api.COMMANDS[l.dataset.tool](e.editor);Yr(e)}}},{signal:t}),s.addEventListener("keydown",r=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(r.key))return;const l=[...s.querySelectorAll("button")].filter(p=>!p.disabled&&!p.hidden),c=l.indexOf(document.activeElement);if(c<0||!l.length)return;r.preventDefault();const d=r.key==="Home"?0:r.key==="End"?l.length-1:(c+(r.key==="ArrowRight"?1:-1)+l.length)%l.length;l.forEach(p=>{p.tabIndex=-1}),l[d].tabIndex=0,l[d].focus()},{signal:t});const a=i==null?void 0:i.querySelector(".comment-box-foot");a?(a.prepend(s),i.append(o),i.classList.add("has-rich-composer")):i?(i.append(s,o),i.classList.add("has-rich-composer")):(n.insertAdjacentElement("afterend",s),s.insertAdjacentElement("afterend",o)),e.toolbar=s,e.note=o}function iu(e,t,{focus:n=!1,restore:i=null}={}){qI(e,t)&&(Qg(e,{focus:n||!!i,remember:!1}),i&&e.mode==="rich"&&NI(e,i))}function qI(e,t){const{textarea:n,form:i}=e,s=document.createElement("div");s.className="rich-composer",s.hidden=!0,n.insertAdjacentElement("beforebegin",s);try{e.editor=t.createEditor({element:s,markdown:"",placeholder:e.placeholder,getMentionItems:o=>oh(o,e.mentionContext),getDocumentItems:async o=>(await nh(o)).map(a=>({...a,href:eh(a.id)})),onUpdate:o=>{e.syncing=!0,n.value=o,n.dispatchEvent(new Event("input",{bubbles:!0})),e.syncing=!1,Yr(e)},onSubmit:()=>i==null?void 0:i.requestSubmit(),onEscape:()=>e.editor.commands.blur()})}catch{return s.remove(),e.editor=null,!1}return e.wrapper=s,e.api=t,e.editor.on("selectionUpdate",()=>Yr(e)),!0}function Qg(e,{focus:t=!1,remember:n=!0}={}){if(n&&qm("rich"),!e.editor){e.start({focus:t});return}if(!e.api.roundTripsCleanly(e.editor,e.textarea.value,ti)){su(e,{focus:t,refused:!0});return}e.editor.commands.setContent(e.textarea.value||"",{contentType:"markdown",emitUpdate:!1}),ou(e,"rich",{focus:t})}function su(e,{focus:t=!1,remember:n=!1,refused:i=!1}={}){n&&qm("markdown"),ou(e,"markdown",{focus:t,refused:i})}function ou(e,t,{focus:n=!1,refused:i=!1}={}){const{textarea:s,editor:o,wrapper:a,toolbar:r,note:l}=e,c=t==="rich"&&!!o;e.mode=c?"rich":"markdown",s.hidden=c,a&&(a.hidden=!c),r.classList.toggle("markdown-mode",!c);const d=r.querySelector(".rich-mode-toggle");d.setAttribute("aria-pressed",String(!c)),d.title=c?"Write raw markdown":"Back to the formatted editor",l.hidden=!i,l.textContent=i?DI:"",n&&(c?o.commands.focus("end"):(s.focus(),s.setSelectionRange(s.value.length,s.value.length))),Yr(e)}function Yr(e){if(!e.toolbar)return;const t=!!e.editor&&e.mode==="rich",n=t?e.api.activeMarks(e.editor):{};e.toolbar.querySelectorAll(".icon-btn[data-tool]").forEach(o=>{const a=!!n[o.dataset.tool];o.setAttribute("aria-pressed",String(a)),o.classList.toggle("is-active",a),o.disabled=!t,o.hidden=!t});const i=[...e.toolbar.querySelectorAll("button")],s=i.filter(o=>!o.disabled&&!o.hidden);s.some(o=>o.tabIndex===0)||(i.forEach(o=>{o.tabIndex=-1}),(s[0]||i.at(-1)).tabIndex=0)}function NI(e,{from:t,to:n}){const i=e.editor.state.doc.content.size,s=o=>Math.max(1,Math.min(o,i));try{e.editor.chain().focus().setTextSelection({from:s(t),to:s(n)}).run()}catch{e.editor.commands.focus("end")}}function OI(e,t){t.destroyed=!0,t.editor&&t.editor.destroy(),t.editor=null,document.querySelectorAll(".rich-mention-suggestions").forEach(n=>n.remove()),ss.get(e)===t&&ss.delete(e)}function HI(e){var i,s,o;const t=ss.get(e);if(t&&t.editor&&t.mode==="rich")return t.editor.commands.focus("end"),(s=(i=t.wrapper).scrollIntoView)==null||s.call(i,{behavior:"smooth",block:"nearest"}),!0;const n=document.getElementById(e);return n?(n.focus(),(o=n.scrollIntoView)==null||o.call(n,{behavior:"smooth",block:"nearest"}),!0):!1}function FI(e){const t=ss.get(e);if(!t||!t.editor||t.mode!=="rich"||!t.editor.isFocused)return null;const{from:n,to:i}=t.editor.state.selection;return{from:n,to:i}}function UI(){for(const e of ss.values())if(e.editor&&(e.editor.view.composing||e.editor.isFocused&&document.querySelector(".rich-mention-suggestions:not([hidden])")))return!0;return!1}function Zg(e){return e?'<span class="draft-indicator" title="Unsaved draft">Draft</span><span class="sr-only">: edit description (unsaved draft)</span>':'Edit<span class="sr-only"> description</span>'}function au(e){const t=!!Si(e);document.querySelectorAll(".description-edit-btn[data-issue-id]").forEach(n=>{n.dataset.issueId===e&&n.classList.contains("has-draft")!==t&&(n.classList.toggle("has-draft",t),n.innerHTML=Zg(t))})}let ru=!1,lu=!1,Qr=null,No=null,Oo=null,Zr=null,cu=!1,Xr=null;function du(e=null){cu=!0,e&&(Xr=e)}function Xg(e){return{created:"✨",updated:"✏️",status_changed:"🔄",priority_changed:"⚡",assigned:"👤",unassigned:"👤",commented:"💬",labeled:"🏷️",unlabeled:"🏷️",moved_to_sprint:"🏃",removed_from_sprint:"🏃",doc_created:"📄",doc_updated:"📝",doc_deleted:"🗑️",doc_commented:"💬",ritual_attested:"✅",ritual_rejected:"⛔",ritual_approved:"✅",intent_opened:"🚦",intent_cleared:"🔓",intent_canceled:"✖️",lease_expired:"⌛",email_delivery_failed:"⚠️",moved:"📦"}[e]||"•"}function Jr(e){return e.user_name||e.user_email||"Unknown"}const uu=e=>String(e||"").toLowerCase()==="claim"?"start":"close";function GI(e,t){var i,s;if(!e)return null;const n=(t==null?void 0:t(e))||((i=ho(e))==null?void 0:i.identifier)||((s=(te()||[]).find(o=>o.id===e))==null?void 0:s.identifier);return n?`<strong>${u(n)}</strong>`:null}function pu(e,t){var o,a;const n=((o=ho(t.issue_id))==null?void 0:o.project_id)||((a=me())==null?void 0:a.project_id),i=Number(e);if(Number.isNaN(i))return String(e);const s=En(i,n);return s==="1 points"?"1 point":s}function zI(e){const t=new Date(String(e).replace(" ","T"));return Number.isNaN(t.getTime())?String(e):t.toLocaleDateString(void 0,{timeZone:"UTC"})}function VI(e,t,n){const{field_name:i,old_value:s,new_value:o}=e,a=r=>r!=null&&r!=="";switch(i){case"parent_id":{if(!a(o))return"Removed from its parent issue";const r=GI(o,n);return r?`Moved under ${r}`:"Moved under another issue"}case"title":{if(!a(o))return"Renamed";const r=o.length>100?`${o.substring(0,100)}...`:o;return`Renamed to <strong>${u(r)}</strong>`}case"description":return a(o)?a(s)?"Edited the description":"Added a description":"Removed the description";case"estimate":return a(o)?a(s)?`Changed the estimate from <strong>${u(pu(s,e))}</strong> to <strong>${u(pu(o,e))}</strong>`:`Estimated at <strong>${u(pu(o,e))}</strong>`:"Removed the estimate";case"due_date":return a(o)?`Set the due date to <strong>${u(zI(o))}</strong>`:"Removed the due date";default:{const r=t[i]||String(i).replace(/_id$/,"").replace(/_/g," ").trim();return`Updated ${u(r)}`}}}function Ho(e,t={}){const n={status:"status",priority:"priority",assignee_id:"assignee",sprint_id:"sprint",title:"title",description:"description",estimate:"estimate"};switch(e.activity_type){case"created":return"Created issue";case"commented":{const i=e.new_value?u(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"",s=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return i?`<a href="#comments-section" class="activity-comment-link" title="${s}" data-action="scroll-to-comments">Added a comment</a>`:"Added a comment"}case"status_changed":return`Changed status from <strong>${u(Re(e.old_value))}</strong> to <strong>${u(Re(e.new_value))}</strong>`;case"priority_changed":return`Changed priority from <strong>${u(He(e.old_value))}</strong> to <strong>${u(He(e.new_value))}</strong>`;case"assigned":return"Assigned to someone";case"unassigned":return"Removed assignee";case"moved_to_sprint":return e.sprint_name?`Moved to sprint <strong>${u(e.sprint_name)}</strong>`:"Moved to sprint";case"moved":return e.old_value?`Moved from <strong>${u(e.old_value)}</strong> to <strong>${u(e.new_value||"")}</strong>`:"Moved to another project";case"removed_from_sprint":return e.sprint_name?`Removed from sprint <strong>${u(e.sprint_name)}</strong>`:"Removed from sprint";case"doc_created":return"Created document";case"doc_updated":return"Updated document";case"doc_deleted":return"Deleted document";case"doc_commented":return"Commented on document";case"ritual_attested":{const i=u(e.field_name||"ritual"),s=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return s?`<span class="activity-attestation-link" title="${s}">Attested to <strong>${i}</strong></span>`:`Attested to <strong>${i}</strong>`}case"ritual_rejected":{const i=u(e.field_name||"ritual"),s=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return s?`<span class="activity-attestation-link" title="${s}">Rejected <strong>${i}</strong></span>`:`Rejected <strong>${i}</strong>`}case"ritual_approved":return`Approved <strong>${u(e.new_value||"a ritual")}</strong>`;case"intent_opened":return`Tried to ${uu(e.new_value)} it; waiting on rituals`;case"intent_cleared":return`No longer waiting on rituals to ${uu(e.new_value)}`;case"intent_canceled":return`Canceled the pending ${uu(e.new_value)}`;case"lease_expired":return"Claim expired; moved back to <strong>Todo</strong>";case"email_delivery_failed":return u(e.new_value||"An email could not be delivered");case"updated":return e.field_name==="issue_type"&&e.new_value?e.old_value?`Changed type from <strong>${u(Ye(e.old_value))}</strong> to <strong>${u(Ye(e.new_value))}</strong>`:`Changed type to <strong>${u(Ye(e.new_value))}</strong>`:e.field_name?VI(e,n,t.identifierOf):"Updated issue";default:{const i=String(e.activity_type||"").replace(/_/g," ").trim().toLowerCase();return i?u(i.charAt(0).toUpperCase()+i.slice(1)):"Activity"}}}async function Fo(e){const t=()=>{var i;const n=(i=me())==null?void 0:i.id;return!n||n===e};try{const n=await g.getTicketRitualsStatus(e);if(!t())return;Qr=n,gu(e)}catch(n){if(console.error("Failed to load ticket rituals:",n),!t())return;Qr=null,gu(e)}}function Jg(){const e=J();if(!e||e.is_agent)return!1;const t=Et();if(!t||t.length===0)return!0;const n=t.find(i=>i.user_id===e.id);return!!n&&(n.role==="admin"||n.role==="owner")}function KI(e){const t=J(),n=le().find(a=>a.id===(e==null?void 0:e.project_id)),i=A(),s=Et()||[];if(!n||!i||n.team_id!==i.id||s.length===0)return{userId:(t==null?void 0:t.id)||null,isAdmin:null};const o=s.find(a=>a.user_id===(t==null?void 0:t.id));return{userId:(t==null?void 0:t.id)||null,isAdmin:!!o&&(o.role==="admin"||o.role==="owner")}}let Uo=null,mu=!0;function fu(){var o;const e=document.getElementById("ticket-gate-sticky");if(!e)return;const n=e.innerHTML.trim()!==""&&!mu;e.classList.toggle("hidden",!n);const i=document.getElementById("issue-detail-view"),s=n&&((o=e.firstElementChild)==null?void 0:o.offsetHeight)||0;i&&i.style.setProperty("--gate-bar-h",`${s}px`)}function ev(){Uo&&(Uo.disconnect(),Uo=null),mu=!0,fu()}const WI=()=>typeof CSS>"u"||typeof CSS.supports!="function"||CSS.supports("selector(:has(*))");function YI(){ev();const e=document.getElementById("ticket-gate");!e||typeof IntersectionObserver>"u"||!WI()||(Uo=new IntersectionObserver(t=>{mu=t[t.length-1].isIntersecting,fu()}),Uo.observe(e))}function QI(){var n,i;const e=document.getElementById("ticket-gate");if(!e||e.classList.contains("hidden"))return;(n=e.scrollIntoView)==null||n.call(e,{behavior:"smooth",block:"start"});const t=e.querySelector(".ticket-gate-actions .btn-primary");(i=t==null?void 0:t.focus)==null||i.call(t,{preventScroll:!0})}let hu=null;function gu(e){var h;const t=document.getElementById("ticket-gate"),n=document.getElementById("ticket-gate-sticky"),i=!!t&&t.dataset.issueId===e&&hu===e,s=document.activeElement,o=!!t&&!!s&&(t.contains(s)||s===document.body),a=Qr,r=Jg(),l=me(),c=l&&l.id===e?l:null,d=c!=null&&c.assignee_id?Ft(c.assignee_id):null,p=d?Lt(d):(c==null?void 0:c.assignee_name)||null;if(((v,w)=>{v&&(v.innerHTML=w,v.classList.toggle("hidden",w.trim()===""))})(t,a?vI(a,e,{canAct:r,assigneeName:p}):""),t&&(t.dataset.issueId=e),hu=e,n){const v=a?bI(a,{canAct:r}):"";n.innerHTML=v?`<div class="ticket-gate-sticky-bar">${v}</div>`:"",fu()}if(i){const v=document.getElementById("ticket-gate-live");if(v&&(v.textContent=a?gI(a,{canAct:r,assigneeName:p}):""),o&&t&&!t.classList.contains("hidden")){const w=t.querySelector(".ticket-gate-actions .btn-primary")||t.querySelector(".ticket-gate");(h=w==null?void 0:w.focus)==null||h.call(w,{preventScroll:!0})}}}function el({focus:e=!1}={}){var n;const t=document.querySelector("#issue-detail-view details.related-add[open]");return t?(t.open=!1,e&&((n=t.querySelector("summary"))==null||n.focus()),!0):!1}function ZI(e){document.addEventListener("keydown",t=>{t.key==="Escape"&&el({focus:!0})&&(t.stopPropagation(),t.preventDefault())},{capture:!0,signal:e}),document.addEventListener("click",t=>{var n,i;(i=(n=t.target).closest)!=null&&i.call(n,"details.related-add")||el()},{signal:e})}async function Go(e,{scrollToTop:t=!1}={}){t&&lv()&&(jn(!0),window.scrollTo(0,0));try{let n;return e.includes("-")?n=await g.getIssueByIdentifier(e):n=await g.getIssue(e),n?(await ve(n.id,!1,{scrollToTop:t}),!0):(jn(!1),O("my-issues",!1),!1)}catch{return jn(!1),O("my-issues",!1),!1}}let Kt={issueId:null,identifier:null,prev:null,next:null},tl=null,os=null;function vu(e){return bu=!0,ve(e)}let bu=!1;function as(e){const t=eo(),n=os===e?-1:t.findIndex(i=>i.id===e);if(n<0){const i=Kt.issueId===e;return{issueList:t,currentIndex:n,inList:!1,byNumber:!0,loading:!i,prevIssue:i?Kt.prev:null,nextIssue:i?Kt.next:null}}return{issueList:t,currentIndex:n,prevIssue:n>0?t[n-1]:null,nextIssue:n>=0&&n<t.length-1?t[n+1]:null,inList:n>=0,byNumber:!1}}const tv=50;async function nv(e,{force:t=!1}={}){var c,d;if(!(e!=null&&e.id)||!e.project_id||typeof e.identifier!="string")return;const n=`${e.id}|${e.identifier}`;if(tl===n||!t&&Kt.issueId===e.id&&Kt.identifier===e.identifier||!as(e.id).byNumber)return;const i=e.identifier.lastIndexOf("-"),s=e.identifier.slice(0,i),o=Number.isInteger(e.number)?e.number:Number(e.identifier.slice(i+1));if(i<1||!Number.isInteger(o)||o<1)return;const a=(p,f)=>{const h=[];for(let v=p;v>=1&&h.length<tv;v+=f)h.push(`${s}-${v}`);return h},r=(p,f)=>p.length?g.queryIssues({projectId:e.project_id,where:`identifier=${p.join(",")}`,order:f,limit:1}):null,l=p=>{var h;const f=(h=p==null?void 0:p.issues)==null?void 0:h[0];return f?{id:f.id,identifier:f.identifier,title:f.title}:null};tl=n;try{const[p,f]=await Promise.all([r(a(o-1,-1),"-identifier"),r(a(o+1,1),"identifier")]);if(((c=me())==null?void 0:c.id)!==e.id)return;Kt={issueId:e.id,identifier:e.identifier,prev:l(p),next:l(f)},wu()}catch(p){console.error("Failed to load adjacent issues:",p),((d=me())==null?void 0:d.id)===e.id&&(Kt={issueId:e.id,identifier:e.identifier,prev:null,next:null},wu())}finally{tl===n&&(tl=null)}}function iv(e){const t=me(),n=document.getElementById("issue-detail-view");!t||!n||n.classList.contains("hidden")||Kt.issueId===t.id&&(e!=null&&e.project_id&&e.project_id!==t.project_id||nv(t,{force:!0}))}function yu({issueList:e,currentIndex:t,prevIssue:n,nextIssue:i,inList:s,byNumber:o,loading:a}){if(!s&&!o)return"";const r=(c,d)=>o?d?`${c} issue (${d.identifier})`:a?`${c} issue (loading)`:`${c} issue (none within ${tv} numbers)`:`${c} issue`,l=o?'<span class="issue-nav-counter" title="Not opened from a list: the arrows step through this project by issue number">by number</span>':`<span class="issue-nav-counter">${t+1} / ${e.length}</span>`;return`
                        <div class="issue-nav-arrows"${o&&a?' aria-busy="true"':""}>
                            <button class="issue-nav-btn" ${n?`data-action="${o?"navigate-issue-by-number":"navigate-issue"}" data-issue-id="${m(n.id)}" data-identifier="${m(n.identifier)}"`:"disabled"} title="${m(r("Previous",n))}" aria-label="${m(r("Previous",n))}">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg>
                            </button>
                            ${l}
                            <button class="issue-nav-btn" ${i?`data-action="${o?"navigate-issue-by-number":"navigate-issue"}" data-issue-id="${m(i.id)}" data-identifier="${m(i.identifier)}"`:"disabled"} title="${m(r("Next",i))}" aria-label="${m(r("Next",i))}">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                            </button>
                        </div>`}function wu(){var a;const e=document.getElementById("issue-detail-view");if(!e||e.classList.contains("hidden"))return;const t=me();if(!t)return;const n=as(t.id);No=n.prevIssue?n.prevIssue.id:null,Oo=n.nextIssue?n.nextIssue.id:null;const i=e.querySelector(".issue-detail-nav");if(!i)return;const s=i.querySelector(".issue-nav-arrows"),o=yu(n);s?o?s.outerHTML=o:s.remove():o&&((a=i.querySelector(".back-link"))==null||a.insertAdjacentHTML("afterend",o))}bt(e=>{e==="detailNavContext"&&wu()});let zo=0;const sv=500;function XI(){zo++,jn(!1)}let ov=0,$u={seq:0,issueId:null},nl=!1;function av(){if(document.querySelector(".description-inline-editor"))return"editor";if(ui())return"transient";const e=document.getElementById("issue-detail-view");if(e!=null&&e.querySelector("details.related-add[open]")||e!=null&&e.querySelector(".timeline-run details[open]"))return"transient";const t=document.getElementById("mention-suggestions");return t&&!t.classList.contains("hidden")||nl||UI()?"transient":null}function rv(e){return du(),e==="editor"?"deferred":"retry"}function JI(e){var n;const t=document.getElementById("issue-detail-view");return!!t&&!t.classList.contains("hidden")&&((n=me())==null?void 0:n.id)===e}function eS(e){return te().find(t=>t.id===e)||ho(e)||eo().find(t=>t.id===e)||null}function lv(){const e=document.getElementById("issue-detail-view");return!!e&&!e.classList.contains("hidden")}function jn(e){const t=e?document.querySelector("#issue-detail-view:not(.hidden) #issue-detail-content"):document.getElementById("issue-detail-content");t&&(t.classList.toggle("detail-loading",e),e?t.setAttribute("aria-busy","true"):t.removeAttribute("aria-busy"))}function tS(e){const t=document.getElementById("issue-detail-view"),n=t==null?void 0:t.querySelector("#issue-detail-content");if(!n)return;ev(),hu=null,Di(e);const i=as(e.id);No=i.prevIssue?i.prevIssue.id:null,Oo=i.nextIssue?i.nextIssue.id:null;const s=le().find(r=>r.id===e.project_id),o=e.assignee_id?Ft(e.assignee_id):null,a=C()||"my-issues";document.querySelectorAll(".view").forEach(r=>r.classList.add("hidden")),t.classList.remove("hidden"),jn(!1),n.innerHTML=`
            <div class="detail-layout detail-from-row" aria-busy="true">
                <div class="detail-main">
                    <div class="issue-detail-nav">
                        <button class="back-link" data-action="navigate-to" data-view="${m(a)}" title="Back" aria-label="Back">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        </button>
                        ${yu(i)}
                        <span class="issue-detail-breadcrumb">${s?u(s.name):"Project"} › ${u(e.identifier)}</span>
                    </div>
                    <h1 class="issue-detail-title">${u(e.title)}</h1>
                    <div class="issue-state" role="group" aria-label="Status, assignee and priority">
                        <div class="property-row"><span class="property-label sr-only">Status</span><span class="property-value">${ft(e.status)}<span>${Re(e.status)}</span></span></div>
                        <div class="property-row"><span class="property-label sr-only">Assignee</span><span class="property-value">${o?`${vt(o,"avatar-small")}<span>${u(Lt(o))}</span>`:'<span class="text-muted">Unassigned</span>'}</span></div>
                        <div class="property-row"><span class="property-label sr-only">Priority</span><span class="property-value">${kt(e.priority)}<span>${He(e.priority)}</span></span></div>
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
                        <div class="property-row"><span class="property-label">Type</span><span class="property-value"><span class="issue-type-badge type-${m(e.issue_type||"task")}">${Ye(e.issue_type)}</span></span></div>
                        <div class="property-row"><span class="property-label">Sprint</span><span class="property-value"><span class="skeleton skeleton-line" style="width: 6em"></span></span></div>
                        <div class="property-row"><span class="property-label">Labels</span><span class="property-value property-labels-btn">${Array.isArray(e.labels)&&e.labels.length>0?e.labels.map(r=>`<span class="issue-label" style="background: ${re(r.color)}20; color: ${re(r.color)}">${u(r.name)}</span>`).join(""):'<span class="text-muted">No Labels</span>'}</span></div>
                        ${s?`<div class="property-row"><span class="property-label">Project</span><span class="property-value-static">${u(s.name)}</span></div>`:""}
                        <div class="property-row"><span class="property-label">Estimate</span><span class="property-value"><span>${En(e.estimate,e.project_id)}</span></span></div>
                    </div>
                    </div>
                </aside>
            </div>`}async function ve(e,t=!0,{refresh:n=!1,scrollToTop:i=!1}={}){var d,p,f,h;const s=n?zo:++zo,o=lv()?(d=me())==null?void 0:d.id:null,a=!n&&o!==e;let r=!1;const l=()=>{a&&(t||i)&&!r&&(r=!0,window.scrollTo(0,0))},c=++ov;if(n){const v=av();if(v)return rv(v)}try{t&&ut();let v=!1;if(!n&&Kt.issueId!==null&&(Kt={issueId:null,identifier:null,prev:null,next:null}),!n){const B=!t&&((p=history.state)==null?void 0:p.byNumber)&&history.state.issueId===e;os=bu||B?e:null,bu=!1}if(!n){const B=eS(e);B?tS(B):a&&o&&jn(!0),B&&(t&&(history.pushState({issueId:e,view:C(),...os===e?{byNumber:!0}:{}},"",`/issue/${B.identifier}`),v=!0),l())}let w=!1;const[y,k,$,E,L,q,U,P]=await Promise.all([g.getIssue(e),g.getComments(e).catch(B=>(console.error("Failed to load comments:",B),w=!0,[])),g.getActivities(e,0,sv),g.getSubIssues(e),g.getRelations(e),g.getTicketRitualsStatus(e).catch(()=>({pending_rituals:[],completed_rituals:[]})),g.getAttachments(e).catch(B=>(console.error("Failed to load attachments:",B),null)),g.getIssueDocuments(e).catch(B=>(console.error("Failed to load linked documents:",B),null))]),oe=[...k].sort((B,he)=>new Date(B.created_at)-new Date(he.created_at)),Z=[y.parent_id?g.getIssue(y.parent_id):Promise.resolve(null),g.getSprints(y.project_id).catch(B=>(console.error("Failed to load sprints:",B),[]))],[S,G]=await Promise.all(Z);if(s!==zo)return"dropped";if(!n&&$u.issueId===e&&$u.seq>c){if(t&&!v){const B=((f=me())==null?void 0:f.identifier)||y.identifier;history.pushState({issueId:e,view:C(),...os===e?{byNumber:!0}:{}},"",`/issue/${B}`)}return"dropped"}let x=null,M=null,R=null;if(n){if(c!==ov||!JI(e))return"dropped";const B=av();if(B)return rv(B);R=window.scrollY;const he=document.activeElement;M=FI("new-comment"),he!=null&&he.id&&document.getElementById("issue-detail-view").contains(he)&&(x={id:he.id,start:he.selectionStart,end:he.selectionEnd})}Qr=q,t&&!v&&history.pushState({issueId:e,view:C(),...os===e?{byNumber:!0}:{}},"",`/issue/${y.identifier}`),Di(y),of(G),cu=!1,Xr=null,document.querySelectorAll(".view").forEach(B=>B.classList.add("hidden"));const fe=document.getElementById("issue-detail-view");fe.classList.remove("hidden");const nt=C()||"my-issues",it=le().find(B=>B.id===y.project_id),It=y.assignee_id?Ft(y.assignee_id):null,bn=It?Lt(It):null,Xt=y.sprint_id?G.find(B=>B.id===y.sprint_id):null,ue=as(y.id),{prevIssue:de,nextIssue:Te}=ue;l(),jn(!1),fe.querySelector("#issue-detail-content").innerHTML=`
            <div class="detail-layout">
                <div class="detail-main">
                    <div id="ticket-gate-sticky" class="ticket-gate-sticky hidden" role="region" aria-label="Rituals waiting on you"></div>
                    <div class="issue-detail-nav">
                        <button class="back-link" data-action="navigate-to" data-view="${m(nt)}" title="Back" aria-label="Back">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        </button>
                        ${yu(ue)}
                        <span class="issue-detail-breadcrumb">${it?u(it.name):"Project"} › ${u(y.identifier)}</span>
                        <a class="issue-chat-link" href="/issue/${encodeURIComponent(y.identifier)}/chat" data-action="open-channel" data-kind="issue" data-ref="${m(y.identifier)}" title="This ticket's comments as a live chat">Chat</a>
                    </div>

                    <h1 class="issue-detail-title">${u(y.title)}</h1>
                    <div class="issue-state" role="group" aria-label="Status, assignee and priority">
                    <div class="property-row" data-field="status" data-action="show-detail-dropdown" data-dropdown-type="status" data-issue-id="${m(y.id)}">
                        <span class="property-label sr-only" id="issue-state-status-label">Status</span>
                        <button class="property-value" id="issue-state-status" aria-labelledby="issue-state-status-label issue-state-status">
                            ${ft(y.status)}
                            <span>${Re(y.status)}</span>
                        </button>
                    </div>
                    <div class="property-row" data-field="assignee" data-action="show-detail-dropdown" data-dropdown-type="assignee" data-issue-id="${m(y.id)}">
                        <span class="property-label sr-only" id="issue-state-assignee-label">Assignee</span>
                        <button class="property-value" id="issue-state-assignee" aria-labelledby="issue-state-assignee-label issue-state-assignee">
                            ${bn?`${vt(It,"avatar-small")}<span>${u(bn)}</span>`:'<span class="text-muted">Unassigned</span>'}
                        </button>
                    </div>
                    <div class="property-row" data-field="priority" data-action="show-detail-dropdown" data-dropdown-type="priority" data-issue-id="${m(y.id)}">
                        <span class="property-label sr-only" id="issue-state-priority-label">Priority</span>
                        <button class="property-value" id="issue-state-priority" aria-labelledby="issue-state-priority-label issue-state-priority">
                            ${kt(y.priority)}
                            <span>${He(y.priority)}</span>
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
                            <button type="button" class="description-edit-btn${Si(y.id)?" has-draft":""}" data-action="edit-description" data-issue-id="${m(y.id)}">
                                ${Zg(!!Si(y.id))}
                            </button>
                        </div>
                        <div class="description-content markdown-body ${y.description?"":"empty"}" data-action="edit-description" data-issue-id="${m(y.id)}">
                            ${y.description?ni(y.description):'<span class="add-description-link">Add description...</span>'}
                        </div>
                    </div>

                    ${iI(y.id,U,KI(y))}

                    ${$I(y,E,L,{formatEstimate:En,documents:P})}

                    ${SI({comments:oe,activities:$,ritualStatus:q,commentsLoadFailed:w,issueId:y.id,gateRitualName:((h=hI(q,{canAct:Jg()}))==null?void 0:h.name)||null,activitiesTruncated:$.length>=sv},{formatText:B=>Ho(B,{identifierOf:he=>he===y.parent_id?y.parent_identifier:void 0}),formatActor:Jr})}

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
                                <span class="issue-type-badge type-${y.issue_type||"task"}">${Ye(y.issue_type)}</span>
                            </button>
                        </div>

                        <div class="property-row" data-field="sprint" data-action="show-detail-dropdown" data-dropdown-type="sprint" data-issue-id="${m(y.id)}">
                            <span class="property-label">Sprint</span>
                            <button class="property-value">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                                <span>${Xt?u(Xt.name):'<span class="text-muted">No Sprint</span>'}</span>
                            </button>
                        </div>

                        <div class="property-row" data-field="labels" data-action="show-detail-dropdown" data-dropdown-type="labels" data-issue-id="${m(y.id)}">
                            <span class="property-label">Labels</span>
                            <button class="property-value property-labels-btn">
                                ${y.labels&&y.labels.length>0?y.labels.map(B=>`
                                        <span class="issue-label" style="background: ${re(B.color)}20; color: ${re(B.color)}">${u(B.name)}</span>
                                    `).join(""):'<span class="text-muted">No Labels</span>'}
                            </button>
                        </div>

                        ${it?`
                        <div class="property-row">
                            <span class="property-label">Project</span>
                            <span class="property-value-static">${u(it.name)}</span>
                        </div>
                        `:""}

                        <div class="property-row" data-field="estimate" data-action="show-detail-dropdown" data-dropdown-type="estimate" data-issue-id="${m(y.id)}">
                            <span class="property-label">Estimate</span>
                            <button class="property-value${er(y.estimate,y.project_id)?" out-of-scale":""}" ${er(y.estimate,y.project_id)?'title="Estimate outside current scale"':""}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                                <span>${En(y.estimate,y.project_id)}</span>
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
                            <span class="property-value-static">${y.creator?vt(y.creator,"avatar-small"):""}<span>${u(y.creator_name||"Unknown")}</span> ${Ga(y.creator)}</span>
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
        `,Zr&&Zr.abort(),Zr=new AbortController;const{signal:Jt}=Zr;YI(),gu(y.id),gr("new-comment","mention-suggestions",{projectId:y.project_id}),dh({signal:Jt}),ZI(Jt),dI(fe.querySelector(".detail-main"),y.id,Jt),zr(fe);const ae=document.getElementById("new-comment");if(nl=!1,ae){ae.addEventListener("compositionstart",()=>{nl=!0},{signal:Jt}),ae.addEventListener("compositionend",()=>{nl=!1},{signal:Jt});const B=Bm(y.id);B&&(ae.value=B),ae.addEventListener("input",()=>{Fa(y.id,ae.value)}),ae.addEventListener("keydown",he=>{var Ms;he.key==="Enter"&&(he.metaKey||he.ctrlKey)&&(he.preventDefault(),(Ms=ae.closest("form"))==null||Ms.requestSubmit())}),jI("new-comment",{signal:Jt,mentionContext:{projectId:y.project_id},placeholder:"Add a comment…",restore:M})}No=de?de.id:null,Oo=Te?Te.id:null,nv(y);const Ei=B=>{var Sa,Ta;if((B.metaKey||B.ctrlKey)&&B.shiftKey&&(B.key===">"||B.key==="."||B.code==="Period")&&vr()){B.preventDefault();return}if(B.metaKey||B.ctrlKey||B.altKey||document.getElementById("issue-detail-view").classList.contains("hidden")||B.target.tagName==="INPUT"||B.target.tagName==="TEXTAREA"||B.target.tagName==="SELECT"||B.target.isContentEditable||document.querySelector(".modal-overlay:not(.hidden)")||document.querySelector(".description-inline-editor")||ui())return;const he=as((Sa=me())==null?void 0:Sa.id).byNumber?vu:ve;B.key==="ArrowLeft"&&No?(B.preventDefault(),he(No)):B.key==="ArrowRight"&&Oo?(B.preventDefault(),he(Oo)):B.key==="c"?(B.preventDefault(),B.stopImmediatePropagation(),HI("new-comment")):B.key==="j"?(B.preventDefault(),B.stopImmediatePropagation(),il(1)):B.key==="k"?(B.preventDefault(),B.stopImmediatePropagation(),il(-1)):B.key==="d"&&(B.preventDefault(),(Ta=document.querySelector('[data-action="edit-description"]'))==null||Ta.click());const Rs={s:"status",p:"priority",a:"assignee",l:"labels",e:"estimate",t:"type"}[B.key];if(Rs){const yn=document.querySelector(`.property-row[data-field="${Rs}"]`);yn&&(B.preventDefault(),yn.click())}};if(document.addEventListener("keydown",Ei,{signal:Jt}),x){const B=document.getElementById(x.id);if(B&&(B.focus({preventScroll:!0}),typeof x.start=="number"&&typeof B.setSelectionRange=="function"))try{B.setSelectionRange(x.start,x.end)}catch{}}return R!==null&&window.scrollTo(0,R),n&&($u={seq:c,issueId:e}),"rendered"}catch(v){if(n)console.error("Failed to refresh issue detail:",v);else{if(s!==zo)return"dropped";jn(!1),I("load issue",v);const w=document.querySelector("#issue-detail-content .detail-from-row .issue-detail-description");if(w){const y=(v==null?void 0:v.status)===403||(v==null?void 0:v.status)===404;w.innerHTML=Y(y?{icon:W.issues,heading:"Issue not found",description:"It may have been deleted, or you no longer have access to it",variant:"error"}:{icon:W.issues,heading:"Failed to load issue",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-issue-comments",data:{"issue-id":e}},variant:"error"})}}return"failed"}}async function nS(e,t){if(e.preventDefault(),ru)return!1;const n=document.getElementById("new-comment").value;Fa(t,null),ru=!0;try{const i=await g.createComment(t,n);_("Comment added!","success"),Ci(i),await ve(t)}catch(i){Fa(t,n),I("add comment",i)}finally{ru=!1}return!1}async function iS(e){const t=me()||await g.getIssue(e),n=document.querySelector(".issue-detail-description");if(!n||n.querySelector(".description-inline-editor"))return;const i=n.querySelector(".section-header");i&&(i.style.display="none");const s=n.querySelector(".description-content");if(!s)return;s.innerHTML=`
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
    `,s.classList.remove("empty");const o=document.getElementById("edit-description"),a=Si(e),r=document.getElementById("description-draft-warning");if(a){o.value=a;const c=Mm(e);r&&(c===null||c!==(t.description||""))&&(r.textContent="This description has changed since your draft — review before saving. If you overwrite it, the current version stays recoverable via Description history.",r.classList.remove("hidden"))}gr("edit-description","edit-description-mention-suggestions",{projectId:t.project_id}),o.addEventListener("input",()=>{const c=o.value;c!==(t.description||"")?_n(e,c,t.description||""):_n(e,null);const d=document.getElementById("edit-description-preview");d&&d.style.display!=="none"&&cv()}),o.addEventListener("keydown",c=>{var d,p;c.key==="Enter"&&(c.metaKey||c.ctrlKey)&&(c.preventDefault(),(d=document.getElementById("save-description-edit"))==null||d.click()),c.key==="Escape"&&(c.preventDefault(),c.stopPropagation(),(p=document.getElementById("cancel-description-edit"))==null||p.click())}),o.focus(),document.getElementById("cancel-description-edit").addEventListener("click",()=>{var p,f;if(!((((p=document.getElementById("edit-description"))==null?void 0:p.value)??"")!==(t.description||"")&&!confirm("Discard your unsaved description changes?"))){if(_n(e,null),cu){ve(e,!1);return}i&&(i.style.display=""),au(e),s.className=`description-content markdown-body ${t.description?"":"empty"}`,s.setAttribute("data-action","edit-description"),s.setAttribute("data-issue-id",t.id),s.innerHTML=t.description?ni(t.description):'<span class="add-description-link">Add description...</span>',(f=n.querySelector('[data-action="edit-description"]'))==null||f.focus()}});let l=null;document.getElementById("save-description-edit").addEventListener("click",async()=>{var h,v,w;if(lu)return;const c=(h=document.getElementById("edit-description"))==null?void 0:h.value;if(c===void 0)return;const d=Xr?Xr.description||"":null;if(d!==null&&d!==(t.description||"")&&d!==c&&d!==l){const y=l!==null;l=d;const k=document.getElementById("description-draft-warning");k&&(k.textContent=y?"This description was changed AGAIN by someone else since the last warning, so nothing was saved. Review your text, then Save again to overwrite their newer version. It will stay recoverable via Description history.":"This description was changed by someone else while you were editing, so nothing was saved. Review your text, then Save again to overwrite their version. It will stay recoverable via Description history.",(v=k.scrollIntoView)==null||v.call(k,{block:"nearest"}),k.classList.remove("hidden"));return}const p=document.getElementById("save-description-edit");lu=!0,p&&(p.disabled=!0);const f=window.scrollY;try{await g.updateIssue(e,{description:c}),_n(e,null),_("Description updated","success"),await ve(e,!1),window.scrollTo(0,f),(w=document.querySelector('.issue-detail-description [data-action="edit-description"]'))==null||w.focus()}catch(y){I("update description",y)}finally{lu=!1,p&&(p.disabled=!1)}})}function cv(){const e=document.getElementById("edit-description"),t=document.getElementById("edit-description-preview");if(!e||!t)return;const n=e.value.trim();t.innerHTML=n?ni(n):'<span class="text-muted">Nothing to preview.</span>'}function sS(e){const t=document.getElementById("edit-description-tab-write"),n=document.getElementById("edit-description-tab-preview"),i=document.getElementById("edit-description"),s=document.getElementById("edit-description-preview");if(!t||!n||!i||!s)return;const o=e==="preview";t.classList.toggle("active",!o),n.classList.toggle("active",o),i.style.display=o?"none":"block",s.style.display=o?"block":"none",o?cv():i.focus()}function oS(e){document.getElementById("modal-title").textContent="Add Relation",document.getElementById("modal-content").innerHTML=`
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
    `,z(),document.getElementById("relation-issue-search").focus()}async function aS(e,t){var i;const n=document.getElementById("relation-search-results");if(!e||e.length<2){n.innerHTML='<p class="empty-state-small">Enter a search term to find issues</p>';return}try{const s=(i=A())==null?void 0:i.id,a=(await g.searchIssues(s,e)).filter(r=>r.id!==t);if(a.length===0){n.innerHTML='<p class="empty-state-small">No issues found</p>';return}n.innerHTML=a.map(r=>`
            <div class="link-result-item" data-action="select-issue-for-relation" data-issue-id="${m(r.id)}" data-identifier="${m(r.identifier)}" data-title="${m(r.title)}">
                <span class="link-result-id">${u(r.identifier)}</span>
                <span class="link-result-title">${u(r.title)}</span>
            </div>
        `).join("")}catch{n.innerHTML='<p class="empty-state-small error">Error searching issues</p>'}}function rS(e,t,n){document.getElementById("selected-related-issue-id").value=e,document.getElementById("selected-issue-info").textContent=`${t}: ${n}`,document.getElementById("selected-issue-display").style.display="flex",document.getElementById("relation-search-results").style.display="none",document.getElementById("relation-issue-search").value=t,document.getElementById("add-relation-btn").disabled=!1}function lS(){document.getElementById("selected-related-issue-id").value="",document.getElementById("selected-issue-display").style.display="none",document.getElementById("relation-search-results").style.display="block",document.getElementById("relation-issue-search").value="",document.getElementById("add-relation-btn").disabled=!0,document.getElementById("relation-issue-search").focus()}async function cS(e,t){e.preventDefault();const n=document.getElementById("relation-type").value,i=document.getElementById("selected-related-issue-id").value;if(!i)return _("Please select an issue","error"),!1;try{n==="blocked_by"?await g.createRelation(i,t,"blocks"):await g.createRelation(t,i,n),F(),_("Relation added","success"),ve(t)}catch(s){I("add relation",s)}return!1}async function dS(e,t){try{await g.deleteRelation(e,t),_("Relation removed","success"),ve(e)}catch(n){I("remove relation",n)}}function il(e){const t=me();if(!t)return;const n=eo()||[],i=os===t.id?-1:n.findIndex(o=>o.id===t.id);if(i===-1){const o=as(t.id),a=e>0?o.nextIssue:o.prevIssue;o.byNumber&&a&&vu(a.id);return}const s=i+e;s<0||s>=n.length||ve(n[s].id)}function dv(e,t){e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button===1||(e.preventDefault(),ke(t))}ne({"navigate-issue-by-number":(e,t)=>{e.metaKey||e.ctrlKey||e.shiftKey||e.button===1||(e.preventDefault(),vu(t.issueId))},"retry-issue-comments":(e,t)=>{ve(t.issueId,!1)},"show-detail-dropdown":(e,t,n)=>{Ax(e,t.dropdownType,t.issueId,n)},"edit-description":(e,t)=>{if(e.target.closest("a"))return;const n=window.getSelection();n&&!n.isCollapsed&&n.toString().trim()||iS(t.issueId)},"open-gate-document":(e,t)=>dv(e,t.documentId),"open-linked-document":(e,t)=>dv(e,t.documentId),"scroll-to-ticket-gate":()=>{QI()},"save-comment":(e,t)=>{nS(e,t.issueId)},"show-add-relation-modal":(e,t)=>{el(),oS(t.issueId)},"remove-relation":(e,t)=>{dS(t.issueId,t.relationId)},"show-create-sub-issue-modal":(e,t)=>{el(),Oh(t.issueId,t.projectId)},"handle-add-relation":(e,t)=>{cS(e,t.issueId)},"search-issues-to-relate":(e,t,n)=>{aS(n.value,t.issueId)},"select-issue-for-relation":(e,t)=>{rS(t.issueId,t.identifier,t.title)},"clear-selected-relation":()=>{lS()},"set-description-editor-mode":(e,t)=>{sS(t.mode)},"scroll-to-comments":e=>{var t;e.preventDefault(),(t=document.getElementById("comments-section"))==null||t.scrollIntoView({behavior:"smooth"})},"navigate-prev-issue":()=>il(-1),"navigate-next-issue":()=>il(1),edit:(e,t)=>Yg(t.issueId),delete:(e,t)=>LI(t.issueId)});function uS(e){return e==="gate"?"Sign off":"Approve"}function pS(e){return Object.entries(e||{}).filter(([,t])=>t!=null).map(([t,n])=>`data-${t.replace(/[A-Z]/g,i=>`-${i.toLowerCase()}`)}="${m(String(n))}"`).join(" ")}function uv(e,{approveAction:t,sendBackAction:n=null,data:i={},busy:s=!1,size:o="",sendBackClass:a="ticket-gate-text-btn"}={}){const r=pS(i),l=s?' aria-disabled="true" aria-busy="true"':"",d=[`<button type="button" class="${o==="sm"?"btn btn-primary btn-sm":"btn btn-primary"}" data-action="${m(t)}" ${r}${l}>${uS(e)}</button>`];return n&&d.push(`<button type="button" class="${m(a)}" data-action="${m(n)}" ${r}${l}>Send back…</button>`),d}const mS={gate_pending:"Gate pending",mention:"Mention",assignment:"Assignment",review_requested:"Review requested",agent_status:"Agent",gate_rejected:"Rejected",push_device_added:"New device",children_closed:"Nothing left open",sprint_ritual:"Sprint"};let rs=0,Wt=!1,Se=null,Pn=null;const ls=new Set,Vo=new Map,pv=new Set(["review_requested","gate_pending","sprint_ritual"]),ku={all:null,approvals:["review_requested","gate_pending","sprint_ritual"],mentions:["mention"],assigned:["assignment"]};let lt="all";const Ct=new Map,mn=new Set,cs=new Map,sl=new Set,Yt=new Map,_t=new Map;function mv(e){Yt.get(e)===null&&Yt.set(e,rs)}function _u(e){const t=_t.get(e);t&&t.confirmedAfter===null&&(t.confirmedAfter=rs)}const ol="inbox-list";let qe={id:ol};function fS(e,t,{empty:n="",reload:i=null}={}){qe={id:e,empty:n,reload:i},Se=null,Ot(fv(t||[])),fs()}function fv(e){return e.filter(t=>!Yt.has(t.id)).map(t=>{const n=_t.get(t.id);return n&&!t.read_at?{...t,read_at:n.readAt}:t}).filter(t=>!(Wt&&_t.has(t.id)&&t.id!==Se))}function hS(e){for(const[t,n]of Yt)n!==null&&e>n&&Yt.delete(t);for(const[t,n]of _t)n.confirmedAfter!==null&&e>n.confirmedAfter&&_t.delete(t)}function gS(e,t){t!=null&&t.id&&(e==="archived"?(Yt.has(t.id)||Yt.set(t.id,null),mv(t.id)):e==="read"&&_u(t.id))}async function ds(){const e=A();if(e){try{const t=await g.getInboxUnreadCount(e.id);io(t.unread_count||0)}catch(t){console.error("Failed to refresh inbox unread count:",t)}us()}}function us(){const e=document.getElementById("inbox-unread-badge");if(!e)return;const t=Ka();e.textContent=t>99?"99+":String(t),e.classList.toggle("hidden",t===0);const n=document.getElementById("inbox-header-count");n&&(n.textContent=t>0&&lt==="all"?`${t} unread`:"")}async function mi({focusFirst:e=!1,background:t=!1}={}){var o;const n=A();if(!n)return;if(qe.id!==ol){const a=document.getElementById(qe.id);if(a&&!a.closest(".view.hidden")&&C()!=="inbox"){t&&((o=qe.reload)==null||o.call(qe));return}qe={id:ol}}const i=document.getElementById("inbox-list");if(!i)return;const s=++rs;t||(Pn={focusFirst:e||!!(Pn!=null&&Pn.focusFirst)},Se=null,vS(i));try{const a=await g.getInbox(n.id,{unread:Wt,kinds:ku[lt],limit:100,includeArchived:lt==="approvals"});if(s!==rs)return;const r=new Set(Yt.keys());hS(s);const l=_v(fv(a||[])),c=Pn;Pn=null,c?(Ot(l),fs(),c.focusFirst&&!Qe()&&wS()):bS(l,r)}catch(a){if(s!==rs)return;Pn?(Pn=null,i.innerHTML=Y({icon:W.inbox,heading:"Failed to load inbox",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-inbox"},variant:"error"}),I("load inbox",a)):console.error("Failed to refresh inbox:",a)}ds()}function vS(e){e.innerHTML=Array(3).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge" style="width: 100px"></div>
                </div>
            </div>
        </div>
    `).join("")}function al(e){return e&&[...document.querySelectorAll(`#${qe.id} .inbox-row`)].find(t=>t.dataset.entryId===e)||null}function hv(e){return(e==null?void 0:e.querySelector(".inbox-row-toggle"))||e||null}function gv(){var n,i;const e=document.activeElement,t=(n=e==null?void 0:e.closest)==null?void 0:n.call(e,`#${qe.id} .inbox-row`);return t?{entryId:t.dataset.entryId,inPanel:!!e.closest(".inbox-row-expanded-panel"),action:((i=e.dataset)==null?void 0:i.action)||null}:null}function vv(e,t){if(!e)return;const n=al(e.entryId);let i=null;n&&e.action&&(i=[...n.querySelectorAll(`[data-action="${e.action}"]`)].find(s=>!!s.closest(".inbox-row-expanded-panel")===e.inPanel)||null),i||(i=hv(n||t)),i==null||i.focus({preventScroll:!0})}function bS(e,t){const n=document.getElementById(qe.id);if(!n)return;const i=ce(),s=[...n.querySelectorAll(".inbox-row")],o=n.querySelector(".inbox-row.keyboard-selected"),a=(o==null?void 0:o.dataset.entryId)||null,r=o?s.indexOf(o):-1,l=gv(),c=window.scrollY,d=n.scrollTop;let p=e,f=null;if(Se&&!e.some(w=>w.id===Se)){const w=i.find(y=>y.id===Se);if(w&&Wt&&!t.has(Se)){p=[...e];const y=p.findIndex(k=>k.created_at<w.created_at);p.splice(y===-1?p.length:y,0,w),p=_v(p),pv.has(w.kind)&&(f=w)}else Se=null}Ot(p),fs(),f&&ps(f);let h=-1;a&&(h=p.findIndex(w=>w.id===a),h===-1&&p.length&&(h=Math.min(r,p.length-1))),h>=0?Ko(h,{focus:!1}):Va(-1);const v=h>=0?n.querySelectorAll(".inbox-row")[h]:null;vv(l,v),n.scrollTop!==d&&(n.scrollTop=d),window.scrollY!==c&&window.scrollTo(0,c)}function yS(e,t){if(!(t!=null&&t.id))return!1;const n=ce().find(i=>i.id===t.id);return e==="read"?!n||!!n.read_at:e==="archived"?!n:!1}function qn(e){const t=ce();for(const n of new Set(e)){const i=al(n),s=t.find(l=>l.id===n);if(!i||!s)continue;const o=i.contains(document.activeElement)?gv():null,a=document.createElement("template");a.innerHTML=rl(s).trim();const r=a.content.firstElementChild;i.classList.contains("keyboard-selected")&&r.classList.add("keyboard-selected"),i.replaceWith(r),vv(o,r)}}function Ko(e,{focus:t=!0}={}){const n=document.querySelectorAll(`#${qe.id} .inbox-row`);if(n.forEach(s=>s.classList.remove("keyboard-selected")),n.length===0){Va(-1);return}const i=Math.max(0,Math.min(e,n.length-1));n[i].classList.add("keyboard-selected"),Va(i),t&&hv(n[i]).focus({preventScroll:!0})}function wS(){Ko(0)}async function fi(e){const t=ce(),n=t.findIndex(a=>a.id===e);if(n===-1)return;const i=t[n],s=!i.read_at,o=!!i.archived_at;if(Se===e&&(Se=null),Vo.delete(e),Ct.delete(e),sl.delete(e),cs.delete(e),Yt.set(e,null),Ot(t.filter(a=>a.id!==e)),s&&io(Math.max(0,Ka()-1)),fs(),us(),Ko(n,{focus:!Qe()}),!o)try{await g.archiveInbox(e),mv(e)}catch(a){Yt.delete(e),console.error("Failed to archive inbox entry:",a)}}function bv(e){var s,o;const t=ce(),n=t.findIndex(a=>a.id===e);if(n===-1)return;const i=Se;Se=i===e?null:e,Se===e&&(yv(e),ps(t[n])),qn([i,e]),Ko(n),Se===e&&((o=(s=al(e))==null?void 0:s.scrollIntoView)==null||o.call(s,{block:"nearest"}))}function yv(e){const t=ce(),n=t.find(s=>s.id===e);if(!n||n.read_at)return;const i=new Date().toISOString();n.read_at=i,_t.set(e,{readAt:i,confirmedAfter:null}),Ot([...t]),io(Math.max(0,Ka()-1)),us(),g.markInboxRead(e).then(()=>_u(e),s=>{var a;((a=_t.get(e))==null?void 0:a.readAt)===i&&_t.delete(e);const o=ce().find(r=>r.id===e);o&&o.read_at===i&&(o.read_at=null,Ot([...ce()]),qn([e])),ds(),I("mark inbox entry read",s)})}function $S(e){var i;const n=ce().findIndex(s=>s.id===e);if(n!==-1){if(yv(e),Wt)Se===e&&(Se=null),Ot(ce().filter(s=>s.id!==e)),fs(),Ko(n);else if(qn([e]),!document.activeElement||document.activeElement===document.body){const s=al(e);(i=s==null?void 0:s.querySelector(".inbox-row-toggle"))==null||i.focus({preventScroll:!0})}}}function kS(){if(Se===null)return!1;const e=Se;return Se=null,qn([e]),!0}function wv(e,t){document.querySelectorAll(`#${qe.id} [data-action="reassign-inbox-entry"]`).forEach(n=>{n.dataset.entryId===e&&(t?(n.setAttribute("aria-disabled","true"),n.setAttribute("aria-busy","true")):(n.removeAttribute("aria-disabled"),n.removeAttribute("aria-busy")))})}function _S(e){if(ls.has(e))return;const t=ce().find(d=>d.id===e);if(!t||!t.issue_id||!t.source_user_id)return;const n=t.source_user_name||"sender",i=t.issue_identifier||"this ticket",s=Vo.get(e)||"",o=s?`Already posted on ${u(i)}. Submitting reassigns it to ${u(n)} without posting it again, unless you change it.`:`Posted on ${u(i)} before it is reassigned, so ${u(n)} knows why.`;document.getElementById("modal-title").textContent=`Reassign ${i} back to ${n}`,document.getElementById("modal-content").innerHTML=`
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
    `;const a=document.getElementById("inbox-reassign-form"),r=document.getElementById("inbox-reassign-comment"),l=document.getElementById("inbox-reassign-error");r.addEventListener("input",()=>{r.value.trim()&&l.classList.add("hidden")}),r.addEventListener("keydown",d=>{d.key==="Enter"&&(d.metaKey||d.ctrlKey)&&(d.preventDefault(),a.requestSubmit?a.requestSubmit():a.dispatchEvent(new Event("submit",{cancelable:!0})))});let c=!1;a.addEventListener("submit",async d=>{var w;if(d.preventDefault(),c)return;if(!ce().some(y=>y.id===e)){_(`That inbox item is gone, so ${i} was not reassigned.`,"warning"),a.isConnected&&F();return}const p=r.value.trim();if(!p){l.classList.remove("hidden"),r.focus();return}const f=document.getElementById("inbox-reassign-submit");c=!0,f&&(f.disabled=!0);const h=await ES(e,p);c=!1;const v=a.isConnected&&Qe();if(h){if(v&&(F(),!document.activeElement||document.activeElement===document.body)){const y=document.querySelector(`#${qe.id} .inbox-row.keyboard-selected`);(w=y==null?void 0:y.querySelector(".inbox-row-toggle"))==null||w.focus({preventScroll:!0})}}else f&&f.isConnected&&(f.disabled=!1)}),z()}async function ES(e,t){if(ls.has(e))return!1;const n=ce().find(r=>r.id===e);if(!n||!n.issue_id||!n.source_user_id)return!1;const i=typeof t=="string"?t.trim():"";if(!i)return!1;const s=n.source_user_name||"sender",o=n.issue_identifier||"issue";ls.add(e),wv(e,!0);const a=(r,l)=>(ls.delete(e),wv(e,!1),I(r,l),!1);if(Vo.get(e)!==i){let r;try{r=await g.createComment(n.issue_id,i)}catch(l){return a(`comment on ${o}`,l)}Vo.set(e,i),Ci(r)}try{await g.updateIssue(n.issue_id,{assignee_id:n.source_user_id})}catch(r){return a(`reassign ${o} back to ${s}`,r)}return ls.delete(e),Vo.delete(e),fi(e),!0}function xS(){$v(!Wt)}function $v(e){e!==Wt&&(Wt=e,document.querySelectorAll('[data-action="set-inbox-filter"]').forEach(t=>{const n=t.dataset.filter==="unread"===Wt;t.classList.toggle("active",n),t.setAttribute("aria-pressed",n?"true":"false")}),mi({focusFirst:!0}))}function IS(e){!(e in ku)||e===lt||(lt=e,kv(),mi({focusFirst:!0}))}function SS(){const e=new URLSearchParams(window.location.search).get("kind");!e||!(e in ku)||e===lt||(lt=e,kv())}function kv(){document.querySelectorAll('[data-action="mark-all-inbox-read"]').forEach(e=>{e.disabled=lt!=="all",e.title=lt==="all"?"":"Only on Everything: it marks every kind read"}),us(),document.querySelectorAll('[data-action="set-inbox-kind"]').forEach(e=>{const t=e.dataset.kind===lt;e.classList.toggle("active",t),e.setAttribute("aria-pressed",t?"true":"false")})}async function ps(e,{force:t=!1}={}){var o;if(!e||!Eu(e)||e.state==="resolved")return;const n=Ct.get(e.id),i={};Ct.set(e.id,(n==null?void 0:n.state)==="ready"&&!t?{...n,token:i}:{state:"loading",token:i}),t&&qn([e.id]);let s;try{if(e.kind==="sprint_ritual"){const a=await g.getLimboStatus(e.project_id);s={state:"ready",ritual:a!=null&&a.in_limbo&&(a.pending_rituals||[]).find(l=>l.id===e.ritual_id)||null,decided:null,sprintClosed:!(a!=null&&a.in_limbo)}}else{const a=await g.getTicketRitualsStatus(e.issue_id),r=((a==null?void 0:a.pending_rituals)||[]).find(c=>c.id===e.ritual_id)||null,l=r?null:((a==null?void 0:a.completed_rituals)||[]).find(c=>c.id===e.ritual_id)||null;s={state:"ready",ritual:r,decided:l}}}catch(a){console.error("Failed to load ritual for inbox entry:",a),s=(n==null?void 0:n.state)==="ready"&&!t?n:{state:"error"}}((o=Ct.get(e.id))==null?void 0:o.token)===i&&(Ct.set(e.id,s),qn([e.id]))}function _v(e){if(lt!=="approvals")return e;const t=e.filter(n=>n.kind==="sprint_ritual");return t.length?[...t,...e.filter(n=>n.kind!=="sprint_ritual")]:e}function TS(e){e&&Q()===e&&Eo()}function Eu(e){return!pv.has(e.kind)||!e.ritual_id?!1:e.kind==="sprint_ritual"?!!e.project_id:!!e.issue_id}function xu(e,t){return e.kind==="sprint_ritual"?(t==null?void 0:t.approval_mode)==="gate"?"gate":"review":e.kind==="review_requested"?"review":"gate"}function LS(e){return(e.actions||[]).some(t=>t.kind==="approve")}function AS(e){return(e.actions||[]).length>0}function CS(e){var c;const t=d=>({meta:"",body:`<div class="inbox-decision-status">${d}</div>`});if(e.state==="resolved")return t("Already decided. Nothing is waiting on you here.");const n=Ct.get(e.id);if(!n||n.state==="loading")return{meta:"",body:'<div class="inbox-decision-status" role="status">Loading the attestation…</div>'};if(n.state==="error")return t(`Couldn’t load the attestation.
            <button type="button" class="ticket-gate-text-btn accent" data-action="retry-inbox-decision"
                data-entry-id="${m(e.id)}">Try again</button>`);const i=n.ritual;if(!i){if(n.sprintClosed)return t("The sprint has closed. Nothing is waiting on you here.");if(e.kind==="sprint_ritual")return t("Already done. Nothing is waiting on you here.");if(n.decided){const d=(c=n.decided.attestation)==null?void 0:c.approved_by_name;return t(`Already decided${d?` by ${u(d)}`:""}. Nothing is waiting on you here.`)}return t("This ritual no longer applies to the ticket. Open it to see where it stands.")}const s=xu(e,i)==="review",o=i.last_rejection&&!i.last_rejection.superseded_at?i.last_rejection:null,a=i.prompt?`<details class="inbox-decision-asks" data-entry-id="${m(e.id)}"${sl.has(e.id)?" open":""}><summary>What ${u(i.name)} asks</summary>
               <div class="inbox-decision-asks-text markdown-body">${yt(i.prompt)}</div></details>`:"";let r="";e.kind==="sprint_ritual"&&s&&!i.attestation?r='<div class="inbox-decision-status">Waiting on an attestation.</div>':s&&!Rn(i)?r=o?`<div class="inbox-decision-status">Sent back by ${u(o.rejected_by_name||"someone")}: “${u(o.note||"")}”. Waiting on a new attestation.</div>`:'<div class="inbox-decision-status">Not attested any more. Waiting on a new attestation.</div>':!s&&o&&(r=`<div class="inbox-decision-status">Sent back by ${u(o.rejected_by_name||"someone")}: “${u(o.note||"")}”.</div>`);const l=i.attestation;return s?l?{meta:Ev(l.attested_by_name||"Someone","attested"),body:`<div class="inbox-expanded-body inbox-expanded-markdown">
                ${l.note?`<div class="markdown-body">${yt(l.note)}</div>`:'<div class="text-muted">No note.</div>'}
                ${Hg(l)}
            </div>`,after:tu(i)+a+r}:{meta:"",body:"",after:a+r}:{meta:"Waiting on a sign-off",body:i.prompt?`<div class="inbox-expanded-body inbox-expanded-markdown"><div class="markdown-body">${yt(i.prompt)}</div></div>`:"",after:r}}function Ev(e,t){return`${u(e)} ${u(t)}`}const BS={assignment:"assigned you this",mention:"mentioned you",review_requested:"attested",gate_rejected:"sent it back",agent_status:"changed your agent"};function ms(e){const t=Ct.get(e.id),n=(t==null?void 0:t.state)==="ready"?t.ritual:null;if(!n||!LS(e))return null;if(e.kind==="sprint_ritual")return n.approval_mode==="gate"?n.attestation?null:n:n.attestation&&!n.attestation.approved_at?n:null;if(e.kind==="review_requested")return Rn(n)?n:null;const i=n.last_rejection&&!n.last_rejection.superseded_at;return!n.attestation&&!i?n:null}function DS(e){if(!Eu(e))return[];const t=ms(e);if(e.kind==="sprint_ritual"){if(!t)return[];const a=xu(e,t);return uv(a,{approveAction:a==="review"?"approve-inbox-entry":"sign-off-inbox-entry",size:"sm",busy:mn.has(e.id),data:{entryId:e.id,ritualId:t.id,projectId:e.project_id,ritualName:t.name,...a==="gate"?{ritualArtifact:t.artifact||""}:{}}})}const n=AS(e)?`<button type="button" class="inbox-action-btn" data-action="comment-inbox-entry"
        data-entry-id="${m(e.id)}">Comment…</button>`:"";if(!t)return n?[n]:[];const i=e.kind==="review_requested",[s,o]=uv(i?"review":"gate",{approveAction:i?"approve-inbox-entry":"sign-off-inbox-entry",sendBackAction:"send-back-inbox-entry",size:"sm",sendBackClass:"inbox-action-btn",busy:mn.has(e.id),data:{entryId:e.id,ritualId:t.id,issueId:e.issue_id,ritualName:t.name,...i?{}:{ritualArtifact:t.artifact||""}}});return[s,o,n].filter(Boolean)}const MS=()=>["approve-inbox-entry","sign-off-inbox-entry","send-back-inbox-entry","comment-inbox-entry"].map(e=>`#${qe.id} [data-action="${e}"]`).join(", ");function xv(e,t){document.querySelectorAll(MS()).forEach(n=>{n.dataset.entryId===e&&(t?(n.setAttribute("aria-disabled","true"),n.setAttribute("aria-busy","true")):(n.removeAttribute("aria-disabled"),n.removeAttribute("aria-busy")))})}async function Iu(e,{comment:t=null}={}){if(mn.has(e))return!1;const n=ce().find(l=>l.id===e),i=n?ms(n):null;if(!i)return n&&_("This is no longer waiting on a decision from you.","error"),!1;const s=xu(n,i)==="review",o=n.kind==="sprint_ritual";mn.add(e),xv(e,!0);const a=`${s?"approve":"sign off on"} ${i.name}`;try{t&&s&&cs.get(e)!==t&&(Ci(await g.createComment(n.issue_id,t)),cs.set(e,t)),o?s?await g.approveAttestation(i.id,n.project_id):await g.completeGateRitual(i.id,n.project_id,t||null):s?await g.approveTicketRitual(i.id,n.issue_id):await g.completeTicketGateRitual(i.id,n.issue_id,t||null)}catch(l){return mn.delete(e),xv(e,!1),I(a,l),ps(n,{force:!0}),!1}mn.delete(e),Ct.delete(e),cs.delete(e);const r=n.issue_identifier?` on ${n.issue_identifier}`:"";return o&&TS(n.project_id),_(`${s?"Approved":"Signed off on"} ${i.name}${r}.`,"success"),fi(e),!0}function RS(e){if(mn.has(e.entryId))return;const t=ce().find(s=>s.id===e.entryId);if((t==null?void 0:t.kind)==="sprint_ritual"){const s=e.entryId,o=ms(t);Zf(e.ritualId,e.projectId,e.ritualName,e.ritualArtifact||"",()=>{Ct.delete(s),fi(s)},!!(o!=null&&o.note_required),()=>ps(t,{force:!0}));return}const n=t?ms(t):null,i=!!(n!=null&&n.note_required);if(e.ritualArtifact||i){const s=e.entryId;Jf(e.ritualId,e.issueId,e.ritualName,e.ritualArtifact||"",()=>{Ct.delete(s),fi(s)},i,()=>{t&&ps(t,{force:!0})});return}Iu(e.entryId)}function jS(e){const t=e.entryId;mn.has(t)||Xf(e.ritualId,e.issueId,e.ritualName,()=>{Ct.delete(t),fi(t)})}function PS(e){const t=ce().find(c=>c.id===e);if(!t||!t.issue_id||mn.has(e))return;const n=ms(t),i=!!n&&!(t.kind==="gate_pending"&&n.artifact),s=t.kind==="review_requested"?"Comment and approve":"Comment and sign off",o=t.issue_identifier||"the ticket";document.getElementById("modal-title").textContent=`Comment on ${o}`,document.getElementById("modal-content").innerHTML=`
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
    `;const a=document.getElementById("inbox-comment-form"),r=document.getElementById("inbox-comment-text"),l=document.getElementById("inbox-comment-error");r.addEventListener("input",()=>{r.value.trim()&&l.classList.add("hidden")}),r.addEventListener("keydown",c=>{if(c.key==="Enter"&&(c.metaKey||c.ctrlKey)){c.preventDefault();const d=a.querySelector('button.btn-primary[type="submit"]');a.requestSubmit?a.requestSubmit(d||void 0):d==null||d.click()}}),a.addEventListener("submit",async c=>{var v,w;if(c.preventDefault(),!r.value.trim()){l.classList.remove("hidden"),r.focus();return}const d=[...a.querySelectorAll('button[type="submit"]')];d.forEach(y=>{y.disabled=!0});const p=((v=c.submitter)==null?void 0:v.value)==="decide";if(await qS(e,r.value,{decide:p})){F();return}d.forEach(y=>{document.contains(y)&&(y.disabled=!1)});const h=ce().find(y=>y.id===e);(!h||!ms(h))&&((w=a.querySelector('button[value="decide"]'))==null||w.remove())}),z(),r.focus()}async function qS(e,t,{decide:n=!1}={}){const i=(t||"").trim(),s=ce().find(a=>a.id===e);if(!i||!s||!s.issue_id)return!1;if(n)return Iu(e,{comment:i});if(cs.get(e)===i)return cs.delete(e),_(`Comment posted on ${s.issue_identifier||"the ticket"}.`,"success"),!0;let o;try{o=await g.createComment(s.issue_id,i)}catch(a){return I(`comment on ${s.issue_identifier||"the ticket"}`,a),!1}return Ci(o),_(`Comment posted on ${s.issue_identifier||"the ticket"}.`,"success"),!0}const NS='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>',OS='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="12" height="3" rx="1"/><path d="M3 6v6.5a1 1 0 001 1h8a1 1 0 001-1V6M6.5 9h3"/></svg>';function HS(e){const t=[...(e||"").trim()][0];return t?t.toUpperCase():"•"}function rl(e){const t=!e.read_at,n=e.id===Se,i=mS[e.kind]||e.kind,s=`badge badge-inbox-${e.kind}`,o=e.kind==="sprint_ritual"&&e.project_id?le().find(c=>c.id===e.project_id):null,a=e.issue_identifier||e.document_title||(o==null?void 0:o.name)||"",r=[`data-entry-id="${m(e.id)}"`,e.issue_id?`data-issue-id="${m(e.issue_id)}"`:"",e.document_id?`data-document-id="${m(e.document_id)}"`:""].filter(Boolean).join(" "),l=`inbox-panel-${e.id}`;return`
        <div class="inbox-row${t?" inbox-row-unread":""}${n?" inbox-row-expanded":""}"
             ${r}>
            <div class="inbox-row-main">
                <button type="button" class="inbox-row-toggle" data-action="toggle-inbox-expand"
                        data-entry-id="${m(e.id)}"
                        aria-expanded="${n?"true":"false"}"${n?` aria-controls="${m(l)}"`:""}>
                    ${t?'<span class="inbox-row-unread-dot" title="Unread"></span>':'<span class="inbox-row-dot-spacer" aria-hidden="true"></span>'}
                    <span class="inbox-row-avatar" aria-hidden="true">${u(HS(e.source_user_name))}</span>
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
                ${n?FS(e,a,l):""}
            </div>
            <div class="inbox-row-meta">
                <span class="inbox-row-hover-actions">
                    ${t?`<button type="button" class="inbox-row-action" data-action="mark-inbox-read"
                        data-entry-id="${m(e.id)}" title="Mark read" aria-label="Mark read">${NS}</button>`:""}
                    ${e.archived_at?"":`<button type="button" class="inbox-row-archive inbox-row-action" data-action="archive-inbox-entry"
                        data-entry-id="${m(e.id)}" title="Archive (e)" aria-label="Archive">${OS}</button>`}
                </span>
                <span class="inbox-row-time">${u(pk(e.created_at))}</span>
            </div>
        </div>
    `}function FS(e,t,n){const i=e.kind==="assignment"&&e.source_user_id&&e.issue_id,s=e.issue_id||e.document_id,o=e.source_user_name,a=t?`Open ${u(t)}`:"Open",r=Eu(e),l=[...r?DS(e):[],i?`<button type="button" class="inbox-action-btn" data-action="reassign-inbox-entry"
                    data-entry-id="${m(e.id)}"${ls.has(e.id)?' aria-disabled="true" aria-busy="true"':""}>Reassign back${o?` to ${u(o)}`:""}</button>`:"",s?`<button type="button" class="inbox-action-btn" data-action="open-inbox-full"
                    data-entry-id="${m(e.id)}"
                    ${e.issue_id?`data-issue-id="${m(e.issue_id)}"`:""}
                    ${e.document_id?`data-document-id="${m(e.document_id)}"`:""}>${a}</button>`:"",e.archived_at?"":`<button type="button" class="inbox-action-btn" data-action="archive-inbox-entry"
                data-entry-id="${m(e.id)}">Archive</button>`].filter(Boolean).join(""),c=r?CS(e):null,d=BS[e.kind],p=o&&e.source_user_id!==e.recipient_user_id,f=c?c.meta:p&&d?Ev(o,d):"",h=c?c.body:e.body?`<div class="inbox-expanded-body">${u(e.body)}</div>`:"";return`
        <div class="inbox-row-expanded-panel" id="${m(n)}" role="region"
             aria-label="${m(e.title)}">
            ${f?`<div class="inbox-expanded-source">${f}</div>`:""}
            ${h||""}
            ${(c==null?void 0:c.after)||""}
            <div class="inbox-action-bar">${l}</div>
        </div>
    `}const Iv={all:{noun:"items",heading:"Inbox zero",description:"Approvals, mentions, assignments, and more will show up here."},approvals:{noun:"approvals",heading:"Nothing to approve",description:"Reviews, gates and sprint rituals waiting on you show up here. Rituals are the checks a project runs when tickets are claimed or closed and when a sprint closes."},mentions:{noun:"mentions",heading:"No mentions",description:"Comments that @mention you will show up here."},assigned:{noun:"assignments",heading:"Nothing newly assigned",description:"Tickets someone assigns to you will show up here."}};function fs(){const e=document.getElementById(qe.id);if(!e)return;const t=ce();if(qe.id!==ol){e.innerHTML=t.length?t.map(rl).join(""):qe.empty||"";return}if(t.length===0){const n=Iv[lt]||Iv.all;e.innerHTML=Y({icon:W.inbox,heading:Wt?`No unread ${n.noun}`:n.heading,description:Wt?"Nothing unread right now.":n.description});return}e.innerHTML=GS(t)}function US(e,t=new Date){const n=new Date(e);if(Number.isNaN(n.getTime()))return"Older";const i=o=>new Date(o.getFullYear(),o.getMonth(),o.getDate()).getTime(),s=Math.round((i(t)-i(n))/864e5);return s<=0?"Today":s===1?"Yesterday":s<7?"Last 7 days":"Older"}function GS(e){let t="";if(lt==="approvals"){const i=[];for(;e.length&&e[0].kind==="sprint_ritual";)i.push(e[0]),e=e.slice(1);i.length&&(t=`
        <section class="inbox-group inbox-sprint-close" aria-labelledby="inbox-group-sprint">
            <h3 class="inbox-group-header" id="inbox-group-sprint">Sprint close <span class="section-count">${i.length}</span></h3>
            <p class="inbox-group-note text-muted">The sprint closes when these are done.</p>
            ${i.map(s=>rl(s)).join("")}
        </section>`)}const n=[];for(const i of e){const s=US(i.created_at),o=n[n.length-1];o&&o.label===s?o.entries.push(i):n.push({label:s,entries:[i]})}return t+n.map((i,s)=>`
        <section class="inbox-group" aria-labelledby="inbox-group-${s}">
            <h3 class="inbox-group-header" id="inbox-group-${s}">${u(i.label)}</h3>
            ${i.entries.map(o=>rl(o)).join("")}
        </section>
    `).join("")}async function zS(e){var s;const t=ce().find(o=>o.id===e);if(!t||t.read_at)return;const n=new Date().toISOString();_t.set(e,{readAt:n,confirmedAfter:null});try{await g.markInboxRead(e)}catch(o){((s=_t.get(e))==null?void 0:s.readAt)===n&&_t.delete(e);const a=ce().find(r=>r.id===e);a&&a.read_at===n&&(a.read_at=null,Ot([...ce()]),qn([e])),console.error("Failed to mark inbox entry read:",o);return}_u(e);const i=ce().find(o=>o.id===e);i&&!i.read_at?(i.read_at=n,Ot([...ce()]),io(Math.max(0,Ka()-1)),us(),qn([e])):ds()}async function VS(){const e=A();if(!(!e||lt!=="all"))try{await g.markAllInboxRead(e.id);const t=new Date().toISOString();for(const n of ce())n.read_at||_t.set(n.id,{readAt:t,confirmedAfter:rs});Ot(ce().map(n=>({...n,read_at:n.read_at||t}))),io(0),us(),fs(),C()==="inbox"&&mi({background:!0})}catch(t){I("mark all inbox entries read",t)}}function KS(e){e.entryId&&zS(e.entryId),e.issueId?ve(e.issueId):e.documentId&&ke(e.documentId)}function WS(e){var n,i;const t=(n=e==null?void 0:e.dataset)==null?void 0:n.entryId;t&&((i=ce().find(s=>s.id===t))!=null&&i.archived_at||fi(t))}function YS(e){var t;(t=e==null?void 0:e.dataset)!=null&&t.entryId&&bv(e.dataset.entryId)}const QS='a[href], button, input, textarea, select, label, summary, [contenteditable]:not([contenteditable="false"])';function ZS(e,t){if(!e||e===t||!e.closest)return!1;const n=e.closest(QS);return n&&n!==t&&(t!=null&&t.contains(n))?!0:!!e.closest(".inbox-row-expanded-panel")}function XS(e){var n;const t=typeof window<"u"?(n=window.getSelection)==null?void 0:n.call(window):null;return!t||t.isCollapsed||t.toString()===""||!e?!1:e.contains(t.anchorNode)||e.contains(t.focusNode)}typeof document<"u"&&document.addEventListener("toggle",e=>{var n;const t=e.target;!((n=t==null?void 0:t.classList)!=null&&n.contains("inbox-decision-asks"))||!t.dataset.entryId||(t.open?sl.add(t.dataset.entryId):sl.delete(t.dataset.entryId))},!0),ne({"toggle-inbox-expand":(e,t,n)=>{var i;e.type==="keydown"&&e.defaultPrevented||e.type==="click"&&XS((i=n==null?void 0:n.closest)==null?void 0:i.call(n,".inbox-row"))||ZS(e.target,n)||(e.preventDefault(),t.entryId&&bv(t.entryId))},"open-inbox-full":(e,t)=>{e.preventDefault(),KS(t)},"reassign-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&_S(t.entryId)},"close-inbox-reassign":e=>{e.preventDefault(),F()},"archive-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&fi(t.entryId)},"toggle-inbox-unread-filter":()=>xS(),"set-inbox-filter":(e,t)=>$v(t.filter==="unread"),"mark-inbox-read":(e,t)=>{e.preventDefault(),t.entryId&&$S(t.entryId)},"mark-all-inbox-read":()=>VS(),"set-inbox-kind":(e,t)=>IS(t.kind),"approve-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&Iu(t.entryId)},"sign-off-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&RS(t)},"send-back-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&jS(t)},"close-inbox-comment":e=>{e.preventDefault(),F()},"comment-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&PS(t.entryId)},"retry-inbox-decision":(e,t)=>{e.preventDefault();const n=ce().find(i=>i.id===t.entryId);n&&ps(n,{force:!0})},"retry-load-inbox":()=>mi({focusFirst:!0})});let Wo=[],hs=[],hi=[];function Su(){return Wo}function Sv(e){Wo=Array.isArray(e)?e:[],Tv()}function Et(){return hs}async function ll(e=null){try{Wo=await(e||g.getMyTeams()),Tv()}catch(t){I("load teams",t)}}function Tv(){const e=document.getElementById("team-list");Wo.length===0?e.innerHTML='<div class="dropdown-item" style="color: var(--text-secondary)">No teams yet</div>':e.innerHTML=Wo.map(t=>`
            <button class="dropdown-item" data-action="select-team" data-team-json="${m(JSON.stringify(t))}">${u(t.name)}</button>
        `).join("")}async function cl(e,t=!1,{seed:n=null}={}){gi=null,Bi(e),Bv(),document.getElementById("current-team-name").textContent=e.name;const i=document.getElementById("mobile-team-name");i&&(i.textContent=e.name);const s=document.getElementById("team-description-text");if(s&&(s.textContent=e.description||""),document.getElementById("team-dropdown").classList.add("hidden"),Yf(e.id),n&&e1(n)){let o=!1;try{t1(n),gi=e.id,t?Vc():O(C()||"my-issues"),o=!0}catch(a){console.error("Failed to paint from the boot cache:",a),gi=null}if(o){Lv(e).catch(a=>console.error("Failed to refresh team data:",a));return}}await Lv(e),t?Vc():O(C()||"my-issues")}let gi=null;function JS(){var e;return gi&&gi===((e=A())==null?void 0:e.id)?gi:null}async function Lv(e){var t;await Promise.all([wt(),y1(),i1(),n_(),ds()]),((t=A())==null?void 0:t.id)===e.id&&(gi=e.id)}function e1(e){const t=new URLSearchParams(window.location.search).get("project"),n=t==null?void 0:t.toUpperCase();return!t||Array.isArray(e.projects)&&e.projects.some(i=>i.id===t||typeof i.key=="string"&&i.key.toUpperCase()===n)}function t1(e){wk(Array.isArray(e.projects)?e.projects:[]),vf(),gf(),to(Array.isArray(e.labels)?e.labels:[]),hs=Array.isArray(e.members)?e.members:[],e_(e.agents),po(Et,pt),Pi(),w_(e.issues)}function Av(){document.getElementById("team-dropdown").classList.toggle("hidden")}function n1(){document.getElementById("user-dropdown").classList.toggle("hidden")}async function i1(){var t,n;const e=(t=A())==null?void 0:t.id;if(e)try{const i=await g.getTeamMembers(e);if(((n=A())==null?void 0:n.id)!==e)return;hs=i,po(Et,pt),Pi()}catch(i){console.error("Failed to load team members:",i),I("load team members",i)}}function s1(){return Array(3).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
            </div>
        </div>
    `).join("")}let Tu=0;async function Cv(){var n,i;const e=(n=A())==null?void 0:n.id;if(!e)return;const t=++Tu;try{const s=await g.getTeamMembers(e);if(t!==Tu||((i=A())==null?void 0:i.id)!==e)return;hs=s,po(Et,pt),Pi()}catch(s){if(t!==Tu)return;hs=[],I("load team members",s)}o1()}function gs(){var n;const e=(n=J())==null?void 0:n.id,t=hs.find(i=>i.user_id===e);return(t==null?void 0:t.role)==="admin"||(t==null?void 0:t.role)==="owner"}function o1(){var t;const e=gs();for(const n of["invite-member-btn","edit-team-btn"])(t=document.getElementById(n))==null||t.classList.toggle("hidden",!e)}let dl=0;async function ul(){var i;if(!A())return;const e=++dl,t=A().id,n=document.getElementById("team-invitations-list");n&&(n.innerHTML=s1());try{const s=await g.getTeamInvitations(t);if(e!==dl||((i=A())==null?void 0:i.id)!==t)return;hi=s,Lu()}catch(s){if(e!==dl)return;if((s==null?void 0:s.status)===403){hi=[],Lu();return}console.error("Failed to load team invitations:",s),Dv(!0),document.getElementById("team-invitations-list").innerHTML=`
      <div class="empty-state empty-state-error" style="padding: 1rem">
        <h3>Couldn't load invitations</h3>
        <button class="btn btn-secondary btn-small" data-action="retry-load-team-invitations">Retry</button>
      </div>
    `}}function Bv(){dl++,hi=[],Lu()}function Dv(e){var t;(t=document.getElementById("people-invitations"))==null||t.classList.toggle("hidden",!e)}function Lu(){const e=document.getElementById("team-invitations-list");if(!e)return;const t=document.getElementById("people-invitations-count");if(t&&(t.textContent=String(hi.length)),Dv(hi.length>0),hi.length===0){e.innerHTML="";return}const n=gs();e.innerHTML=hi.map(i=>`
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
    `).join("")}function Mv(){document.getElementById("modal-title").textContent="Invite Team Member",document.getElementById("modal-content").innerHTML=`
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
    `,z()}async function a1(e){e.preventDefault();const t=document.getElementById("invite-email").value,n=document.getElementById("invite-role").value;try{const i=await g.createInvitation(A().id,t,n);if(await ul(),i&&i.accept_url)return c1(t,l1(i.accept_url),i.email_queued===!0),!1;F(),_("Invitation created. An email was queued; delivery isn't confirmed.","info")}catch(i){r1(i)?_(`${i.message} Its Cancel button is under Pending Invitations.`,"error"):I("send invitation",i)}return!1}function r1(e){if((e==null?void 0:e.status)!==409)return!1;const t=e.detail;return t&&typeof t=="object"?t.error_code==="invitation_pending":typeof t=="string"&&t.includes("pending invitation")}function Rv(e){let t=String(e??"").trim();if(!t||/[/?#@\\\s%]/.test(t))return!1;t.includes(":")&&!t.startsWith("[")&&(t=`[${t}]`);let n;try{n=new URL(`http://${t}/`).hostname}catch{return!1}return n=n.replace(/\.$/,""),n==="localhost"||n.endsWith(".localhost")||/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(n)||n==="0.0.0.0"?!0:/^\[::(1|ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}|ffff:0:0)?\]$/.test(n)}function l1(e,t=window.location.origin){let n,i;try{n=new URL(e),i=new URL(t)}catch{return e}return!Rv(n.hostname)||Rv(i.hostname)?e:i.origin+n.pathname}function c1(e,t,n=!1){var o;const i=u(e),s=n?`An email was queued to ${i}; delivery isn't confirmed, so you can also pass on this link. You won't be able to see it again.`:`This server does not send email: send this link to ${i} yourself. You won't be able to see it again.`;document.getElementById("modal-title").textContent="Invitation Created",document.getElementById("modal-content").innerHTML=`
        <div class="api-key-created">
            <p class="warning-text">${s}</p>
            <div class="api-key-display">
                <code id="invite-link">${u(t)}</code>
                <button type="button" class="btn btn-secondary" data-action="copy-invite-link">Copy link</button>
            </div>
            <button type="button" class="btn btn-secondary" data-action="dismiss-invite-link">Done</button>
        </div>
    `,Qe()||z(),(o=document.querySelector('[data-action="copy-invite-link"]'))==null||o.focus(),jv()}function jv(e="invite-link"){const t=document.getElementById("modal-overlay");if(!t||typeof MutationObserver>"u")return;const n=new MutationObserver(()=>{if(!t.classList.contains("hidden"))return;n.disconnect(),document.getElementById(e)&&(document.getElementById("modal-content").innerHTML="")});n.observe(t,{attributes:!0,attributeFilter:["class"]})}async function d1(){const e=document.getElementById("invite-link");if(e)try{await navigator.clipboard.writeText(e.textContent),_("Invitation link copied","success")}catch{const t=document.createRange();t.selectNodeContents(e);const n=window.getSelection();n.removeAllRanges(),n.addRange(t),_("Could not copy: the link is selected, copy it by hand","error")}}async function u1(e){let t;try{t=await g.issueInvitationVerificationCode(A().id,e)}catch(n){I("get a verification code",n);return}m1(t)}function p1(e,t){const n=new Date(e).getTime(),i=new Date(t).getTime();if(Number.isNaN(n)||Number.isNaN(i))return"invitation time unknown";const s=Math.abs(n-i)/1e3;let o;return s<3600?o=`${Math.max(1,Math.round(s/60))} min`:s<2*86400?o=`${Math.round(s/3600)} h`:o=`${Math.round(s/86400)} days`,`${o} ${n>=i?"after":"before"} the invitation was created`}function m1(e){const t=(e==null?void 0:e.account)||{},n=t.created_at?new Date(t.created_at).toLocaleString():"",i=p1(t.created_at,e==null?void 0:e.invitation_created_at),s=e!=null&&e.expires_at?new Date(e.expires_at).toLocaleTimeString():"";document.getElementById("modal-title").textContent="Invitation Code",document.getElementById("modal-content").innerHTML=`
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
    `,Qe()||z(),jv("invitation-code")}async function f1(e){if(confirm("Are you sure you want to remove this member?"))try{await g.removeMember(A().id,e),await Cv(),_("Member removed!","success"),window.dispatchEvent(new CustomEvent("chaotic:member-removed",{detail:{userId:e}}))}catch(t){I("remove member",t)}}async function h1(e){try{await g.deleteInvitation(A().id,e),await ul(),_("Invitation canceled!","success")}catch(t){I("cancel invitation",t)}}function Pv(){Av(),document.getElementById("modal-title").textContent="Create Team",document.getElementById("modal-content").innerHTML=`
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
    `,z()}function g1(){A()&&(document.getElementById("modal-title").textContent="Edit Team",document.getElementById("modal-content").innerHTML=`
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
    `,z())}async function v1(e){e.preventDefault();const t={name:document.getElementById("team-name").value,key:document.getElementById("team-key").value.toUpperCase(),description:document.getElementById("team-description").value};try{const n=await g.createTeam(t);await ll(),await cl(n),F(),_("Team created!","success")}catch(n){I("create team",n)}return!1}async function b1(e){if(e.preventDefault(),!A())return!1;const t={name:document.getElementById("team-name").value,description:document.getElementById("team-description").value};try{const n=await g.updateTeam(A().id,t);Bi(n),document.getElementById("current-team-name").textContent=n.name;const i=document.getElementById("team-description-text");i&&(i.textContent=n.description||""),await ll(),F(),_("Team updated!","success")}catch(n){I("update team",n)}return!1}async function y1(){var t,n;const e=(t=A())==null?void 0:t.id;if(e)try{const i=await g.getLabels(e);if(((n=A())==null?void 0:n.id)!==e)return;to(i)}catch(i){console.error("Failed to load labels:",i),I("load labels",i)}}document.addEventListener("click",e=>{if(!e.target.closest(".team-selector")&&!e.target.closest("#team-dropdown")){const t=document.getElementById("team-dropdown");t&&t.classList.add("hidden")}if(!e.target.closest(".user-menu")&&!e.target.closest("#user-dropdown")){const t=document.getElementById("user-dropdown");t&&t.classList.add("hidden")}}),ne({"select-team":(e,t)=>{cl(JSON.parse(t.teamJson))},"remove-member":(e,t)=>{e!=null&&e.type&&e.type!=="click"||f1(t.userId)},"delete-invitation":(e,t)=>{e!=null&&e.type&&e.type!=="click"||h1(t.invitationId)},"issue-invitation-code":(e,t)=>{e!=null&&e.type&&e.type!=="click"||u1(t.invitationId)},"retry-load-team-invitations":()=>{ul()},"invite-member":e=>{a1(e)},"copy-invite-link":()=>{d1()},"dismiss-invite-link":()=>{F()},"create-team":e=>{v1(e)},"update-team":e=>{b1(e)}});let Qt=null,fn=0,vs=null,bs=null,Yo=null,Au=!1;function w1(){return g$()}function qv(){v$()}function Nv(e){const t=e.trim().toUpperCase().split(/\s+/).filter(Boolean);return t.length===0?"":t.length===1?t[0].substring(0,4):t.slice(0,4).map(n=>n[0]).join("")}function $1(){Qt||(Qt=document.createElement("div"),Qt.id="onboarding-overlay",Qt.className="onboarding-overlay",document.getElementById("app").appendChild(Qt))}function Qo(){if(!Qt)return;const e=Au?Hv():Ov(),t=e[fn],n=e.map((i,s)=>`<span class="onboarding-dot${s===fn?" active":""}${s<fn?" completed":""}"></span>`).join("");Qt.innerHTML=`
        <div class="onboarding-container">
            <div class="onboarding-progress">${n}</div>
            <div class="onboarding-step">
                ${t.html}
            </div>
        </div>
    `,t.onMount&&t.onMount()}function Ov(){return[{html:`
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
            `,onMount(){const e=document.getElementById("onboarding-team-name"),t=document.getElementById("onboarding-team-key");e.addEventListener("input",()=>{t.dataset.manual||(t.value=Nv(e.value))}),t.addEventListener("input",()=>{t.dataset.manual="true"}),e.focus()}},{html:`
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
            `,onMount(){const e=document.getElementById("onboarding-project-name"),t=document.getElementById("onboarding-project-key");e.addEventListener("input",()=>{t.dataset.manual||(t.value=Nv(e.value))}),t.addEventListener("input",()=>{t.dataset.manual="true"}),e.focus()}},{html:`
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
            `,onMount(){const e=document.getElementById("onboarding-done-team"),t=document.getElementById("onboarding-done-project"),n=document.getElementById("onboarding-done-issue");e&&vs&&(e.textContent=`${vs.name} (${vs.key})`),t&&bs&&(t.textContent=`${bs.name} (${bs.key})`),n&&Yo&&(n.textContent=`${Yo.identifier} - ${Yo.title}`)}}]}function Hv(){const e='<div class="onboarding-skip"><a href="#" data-action="onboarding-finish">Close tour</a></div>';return[{html:`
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
            `}]}function Cu(e,t){const n=document.getElementById(e);n&&(n.textContent=t,n.classList.remove("hidden"))}function Bu(e){const t=document.getElementById(e);t&&(t.textContent="",t.classList.add("hidden"))}function ys(e,t){const n=document.getElementById(e);n&&(n.disabled=t,t?(n.dataset.originalText=n.textContent,n.textContent="Creating..."):n.dataset.originalText&&(n.textContent=n.dataset.originalText))}function k1(){const e=Au?Hv():Ov();fn<e.length-1&&(fn++,Qo())}function _1(){qv(),Uv(),vi()}function E1(){qv(),Uv(),vi()}async function x1(e){e.preventDefault(),Bu("onboarding-team-error"),ys("onboarding-team-submit",!0);const t=document.getElementById("onboarding-team-name").value.trim(),n=document.getElementById("onboarding-team-key").value.toUpperCase().trim();try{vs=await g.createTeam({name:t,key:n}),fn++,Qo()}catch(i){Cu("onboarding-team-error",i.message||"Failed to create team"),ys("onboarding-team-submit",!1)}}async function I1(e){e.preventDefault(),Bu("onboarding-project-error"),ys("onboarding-project-submit",!0);const t=document.getElementById("onboarding-project-name").value.trim(),n=document.getElementById("onboarding-project-key").value.toUpperCase().trim();try{bs=await g.createProject(vs.id,{name:t,key:n}),fn++,Qo()}catch(i){Cu("onboarding-project-error",i.message||"Failed to create project"),ys("onboarding-project-submit",!1)}}async function S1(e){e.preventDefault(),Bu("onboarding-issue-error"),ys("onboarding-issue-submit",!0);const t=document.getElementById("onboarding-issue-title").value.trim();try{Yo=await g.createIssue(bs.id,{title:t}),fn++,Qo()}catch(n){Cu("onboarding-issue-error",n.message||"Failed to create issue"),ys("onboarding-issue-submit",!1)}}function Fv(e=!1){Au=e,fn=0,vs=null,bs=null,Yo=null,$1(),Qo()}function Uv(){Qt&&(Qt.remove(),Qt=null)}function Gv(){b$(),Fv(!0)}ne({"onboarding-next":e=>{e.preventDefault(),k1()},"onboarding-skip":e=>{e.preventDefault(),_1()},"onboarding-finish":e=>{e.preventDefault(),E1()},"onboarding-create-team":e=>{x1(e)},"onboarding-create-project":e=>{I1(e)},"onboarding-create-issue":e=>{S1(e)}});const zv="/oauth/consent/";function T1(e){if(!e||!e.startsWith(zv))return null;const t=e.slice(zv.length);return/^[A-Za-z0-9_-]{16,64}$/.test(t)?t:null}function L1(e){let t;try{t=new URL(e).protocol}catch{return!1}return e.startsWith(t)?t==="https:"||t==="http:"?!0:/^[a-z][a-z0-9+-]*(\.[a-z0-9+-]+)+:$/.test(t):!1}function A1(){let e=document.getElementById("oauth-consent-screen");return e||(e=document.createElement("div"),e.id="oauth-consent-screen",e.className="screen",(document.getElementById("app")||document.body).appendChild(e)),e}function C1(e){document.querySelectorAll(".screen").forEach(t=>t.classList.add("hidden")),e.classList.remove("hidden")}const Vv={builtin:"Built-in sign-in",recognized:"Recognized app",cimd:"Identified by its website",unverified:"Unverified app (registered itself)"};function pl(e){const t=Vv[e.trust]||Vv.unverified,n=e.host?` · ${u(e.host)}`:"";return`<span class="oauth-badge oauth-badge-${m(e.trust)}">${u(t)}${n}</span>`}function B1(e,t){return e.teams.map(n=>`<option value="${m(n.id)}"${n.id===t?" selected":""}>${u(n.name)}</option>`).join("")}function D1(e,t){const n=e&&t?e.agents.find(o=>o.id===t):null;if(!n)return"";const i=n.owned_by_viewer?"Your agent":`${u(n.owner_name||"Another member")}'s agent`,s=n.active_api_keys?` It also has ${n.active_api_keys} active API key${n.active_api_keys===1?"":"s"}:
             disconnecting this app won't revoke them, and revoking them won't disconnect the app.`:"";return`${i}.${s}`}function Kv(e,t){const n=['<option value="">Create a new agent</option>'];for(const i of e?e.agents:[]){const s=i.id===t?" selected":"",o=i.owned_by_viewer||!i.owner_name?"":` (${i.owner_name}'s)`;n.push(`<option value="${m(i.id)}"${s}>${u(i.name+o)}</option>`)}return n.join("")}function Wv(e){return!e||e.projects.length===0?'<p class="oauth-muted">This team has no projects yet.</p>':e.projects.map(t=>`
        <label class="oauth-check">
            <input type="checkbox" name="oauth-project" value="${m(t.id)}">
            <span>${u(t.name)} <span class="oauth-muted">${u(t.key)}</span></span>
        </label>`).join("")}function M1(e){return e.policies.map(t=>{const n=t.available&&t.requested,i=t.available?t.requested?"":" (not requested by the app)":" (coming soon)";return`
        <label class="oauth-check${n?"":" oauth-disabled"}">
            <input type="radio" name="oauth-policy" value="${m(t.name)}"
                ${n?"":"disabled"} ${t.name==="write"&&n?"checked":""}>
            <span>${u(t.name)}${u(i)}</span>
        </label>`}).join("")}function R1(e,t){const n=u(t.client.name),i=t.offline_access?`<p class="oauth-note">You stay signed in on this device while you use the app at least once every
             ${t.refresh_idle_days} days, for at most ${t.refresh_absolute_days} days. You can sign
             the device out at any time from Connected apps.</p>`:"";e.innerHTML=`
        <div class="oauth-consent oauth-app-sign-in">
            <h1>Sign in to <span class="oauth-app">${n}</span> as you?</h1>
            <p>${pl(t.client)}</p>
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
        </div>`}function j1(e,t){if(t.acts_as==="person"){R1(e,t);return}const n=t.suggested_team_id||t.teams[0]&&t.teams[0].id||"",i=t.teams.find(l=>l.id===n),s=u(t.client.name),o=t.offline_access?`<p class="oauth-note">The app asked to stay connected while you're away. It stays connected while it
             is used at least once every ${t.refresh_idle_days} days, for at most
             ${t.refresh_absolute_days} days. You can disconnect it at any time.</p>`:"",a=t.loopback_redirect?`<p class="oauth-warning">The approval goes to a program on <strong>this computer</strong>
             (${u(t.redirect_host)}). Approve only if you just started connecting an app here.</p>`:"",r=t.teams.length===0;e.innerHTML=`
        <div class="oauth-consent">
            <h1>Connect <span class="oauth-app">${s}</span> to Chaotic?</h1>
            <p>${pl(t.client)}</p>
            <p class="oauth-redirect">Approving sends access to
                <strong class="oauth-redirect-host">${u(t.redirect_host)}</strong></p>
            ${a}
            <form id="oauth-consent-form">
                <fieldset>
                    <legend>Team</legend>
                    <select id="oauth-team" ${r?"disabled":""}>${B1(t,n)}</select>
                    ${r?'<p class="oauth-warning">You need to belong to a team first.</p>':""}
                </fieldset>
                <fieldset>
                    <legend>Acts as</legend>
                    <select id="oauth-agent">${Kv(i,t.suggested_agent_id)}</select>
                    <input id="oauth-agent-name" type="text" maxlength="255"
                        value="${m(t.default_agent_name)}" aria-label="New agent name">
                    <p id="oauth-agent-info" class="oauth-note hidden"></p>
                    <p class="oauth-muted">The app works as this agent, not as you. A new agent is yours
                        and can be disconnected on its own.</p>
                </fieldset>
                <fieldset>
                    <legend>Projects</legend>
                    <p class="oauth-muted">Leave all unchecked to allow every project in the team.</p>
                    <div id="oauth-projects">${Wv(i)}</div>
                </fieldset>
                <fieldset>
                    <legend>Access</legend>
                    ${M1(t)}
                </fieldset>
                ${o}
                <p id="oauth-error" class="oauth-warning hidden" role="alert"></p>
                <div class="oauth-actions">
                    <button type="button" id="oauth-deny" class="btn btn-secondary">Deny</button>
                    <button type="submit" id="oauth-approve" class="btn btn-primary" ${r?"disabled":""}>
                        Approve</button>
                </div>
            </form>
        </div>`,Du(e,t)}function Du(e,t){var o;const n=e.querySelector("#oauth-agent"),i=e.querySelector("#oauth-agent-name");n&&i&&i.classList.toggle("hidden",n.value!=="");const s=e.querySelector("#oauth-agent-info");if(s&&n&&t){const a=(o=e.querySelector("#oauth-team"))==null?void 0:o.value,r=D1(t.teams.find(l=>l.id===a),n.value);s.innerHTML=r,s.classList.toggle("hidden",r==="")}}function P1(e){if(e.querySelector(".oauth-app-sign-in-form"))return{policy:"write"};const n=e.querySelector("#oauth-agent").value||null,i=[...e.querySelectorAll('input[name="oauth-project"]:checked')].map(a=>a.value),s=e.querySelector('input[name="oauth-policy"]:checked'),o={team_id:e.querySelector("#oauth-team").value,agent_id:n,project_ids:i.length?i:null,policy:s?s.value:"write"};if(!n){const a=e.querySelector("#oauth-agent-name").value.trim();a&&(o.agent_name=a)}return o}function q1(e,t){const n=e.querySelector("#oauth-error");n&&(n.textContent=t,n.classList.remove("hidden"))}function Zo(e,t){e.innerHTML=`
        <div class="oauth-consent">
            <h1>This connection request can't be used</h1>
            <p>${u(t)}</p>
            <p>Start connecting the app again from the app itself.</p>
        </div>`}function N1(e,t){e.innerHTML=`
        <div class="oauth-consent">
            <h1>Sign in again to continue</h1>
            <p>To approve an app, sign in to Chaotic in this browser. A login made by the command-line tool
                can't approve apps.</p>
            <div class="oauth-actions">
                <button type="button" id="oauth-sign-in-again" class="btn btn-primary">Sign in again</button>
            </div>
        </div>`,e.querySelector("#oauth-sign-in-again").addEventListener("click",()=>{g.logout(),t()})}function O1(e,t,n,i){var r,l,c;const s=e.querySelector("#oauth-team");s==null||s.addEventListener("change",()=>{const d=n.teams.find(p=>p.id===s.value);e.querySelector("#oauth-agent").innerHTML=Kv(d,null),e.querySelector("#oauth-projects").innerHTML=Wv(d),Du(e,n)}),(r=e.querySelector("#oauth-agent"))==null||r.addEventListener("change",()=>Du(e,n));let o=!1;const a=async d=>{if(!o){o=!0;try{const p=d?await g.approveOAuthRequest(t,P1(e)):await g.denyOAuthRequest(t);if(!L1(p.redirect)){Zo(e,"The app's return address isn't one a browser should be sent to.");return}i(p.redirect)}catch(p){if(o=!1,p&&p.status===404){Zo(e,"It has expired, was already answered, or belongs to someone else.");return}q1(e,p&&p.message||"Something went wrong")}}};(l=e.querySelector("#oauth-consent-form"))==null||l.addEventListener("submit",d=>{d.preventDefault(),a(!0)}),(c=e.querySelector("#oauth-deny"))==null||c.addEventListener("click",()=>a(!1))}async function H1(e,t=i=>window.location.assign(i),n=()=>window.location.reload()){const i=A1();C1(i),i.innerHTML='<div class="oauth-consent"><p>Loading…</p></div>';let s;try{s=await g.getOAuthRequest(e)}catch(o){o&&o.status===404?Zo(i,"It has expired, was already answered, or belongs to someone else."):o&&o.status===403&&o.detail&&o.detail.error_code==="web_login_required"?N1(i,n):o&&o.status===403?Zo(i,"Only a person signed in to Chaotic can approve an app."):Zo(i,o&&o.message||"Something went wrong");return}j1(i,s),O1(i,e,s,t)}const Mu="/invite/",Xo="/invite",Ru="chaotic.inviteToken",Yv="invite-auth-notice";let ju=null;const F1="This invitation is no longer valid.",U1={owner:"an owner",admin:"an admin",member:"a member"};function G1(e){if(!e||!e.startsWith(Mu))return null;const t=e.slice(Mu.length).replace(/\/$/,"");return/^[A-Za-z0-9_-]{16,128}$/.test(t)?t:null}function Qv(){const{pathname:e}=window.location,t=G1(e);if(t){ju=t;try{sessionStorage.setItem(Ru,t)}catch{}return history.replaceState(null,"",Xo),t}if(!Zv(e))return null;let n=null;try{n=sessionStorage.getItem(Ru)}catch{}const i=n||ju;return i&&/^[A-Za-z0-9_-]{16,128}$/.test(i)?i:null}function Zv(e){return e===Xo||e===`${Xo}/`}function Xv(e){return Zv(e)||!!(e&&e.startsWith(Mu))}function Pu(){ju=null;try{sessionStorage.removeItem(Ru)}catch{}}function z1(e){const t=e||"",n=t.indexOf("@"),i=n===-1?"":t.slice(0,n),s=n===-1?"":t.slice(n+1);return!i||!s?"***":i.length===1?`***@${s}`:`${i[0]}***@${s}`}function V1(){let e=document.getElementById("invite-screen");return e||(e=document.createElement("div"),e.id="invite-screen",e.className="screen",(document.getElementById("app")||document.body).appendChild(e)),e}function qu(e){document.querySelectorAll(".screen").forEach(t=>t.classList.add("hidden")),e.classList.remove("hidden")}function Jv(){const e=V1();return ml(),qu(e),e}function K1(){var e;(e=document.getElementById("invite-screen"))==null||e.classList.add("hidden"),ml()}function ml(){var e;(e=document.getElementById(Yv))==null||e.remove()}function Nu(e){const t=e.invited_by_name?`<strong>${u(e.invited_by_name)}</strong> invited you to join`:"You have been invited to join",n=U1[e.role]||`a ${u(e.role)}`;return`
        <p class="invite-lead">${t}</p>
        <h1 class="invite-team">${u(e.team_name)}</h1>
        <p>on Chaotic, as ${n}.</p>
        <p class="invite-muted">Sent to <strong>${u(e.email_hint)}</strong>${W1(e)}</p>`}function W1(e){const t=new Date(e.expires_at);if(Number.isNaN(t.getTime()))return"";const n=t.toLocaleDateString(void 0,{year:"numeric",month:"long",day:"numeric"});return` · expires ${u(n)}`}const Y1="Ask whoever invited you to send a new invitation.",Q1="Reload the page to try again.";function Ou(e,t=F1,n=Y1){e.innerHTML=`
        <div class="invite-page">
            <h1>${u(t)}</h1>
            <p class="invite-muted">${u(n)}</p>
            <div class="invite-actions">
                <a class="btn btn-secondary" href="/">Go to Chaotic</a>
            </div>
        </div>`}function Z1(e){e.innerHTML=`
        <div class="invite-page">
            <h1>Open your invitation link again</h1>
            <p>This page doesn't have an invitation to show. Open the link in your
                invitation email again, all of it if it was split across lines.</p>
            <p class="invite-muted">If this happens each time you reload, your browser may be blocking
                site storage for Chaotic; open the link and accept without reloading.</p>
            <div class="invite-actions">
                <a class="btn btn-secondary" href="/">Go to Chaotic</a>
            </div>
        </div>`}function eb(){window.location.pathname!==Xo&&history.replaceState(null,"",Xo),Z1(Jv())}function X1(e,t){e.innerHTML=`
        <div class="invite-page">
            ${Nu(t)}
            <p>Sign in with that address to accept, or create an account with it.</p>
            <div class="invite-actions">
                <button type="button" id="invite-sign-up" class="btn btn-secondary">Create an account</button>
                <button type="button" id="invite-sign-in" class="btn btn-primary">Sign in to accept</button>
            </div>
        </div>`}function J1(e,t,n){const i=z1(n.email).toLowerCase()!==String(t.email_hint||"").toLowerCase(),s=`<p class="invite-muted">Signed in as <strong>${u(n.email)}</strong></p>`;if(i){e.innerHTML=`
            <div class="invite-page">
                ${Nu(t)}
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
            ${Nu(t)}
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
        </div>`}function eT(e){const t=new Date(e);return Number.isNaN(t.getTime())?"":t.toLocaleTimeString(void 0,{hour:"2-digit",minute:"2-digit"})}function tT(e,{onVerified:t,signOut:n}){const i=e.querySelector("#invite-verify"),s=e.querySelector("#invite-send-code"),o=e.querySelector("#invite-code-form"),a=e.querySelector("#invite-code"),r=e.querySelector("#invite-confirm-code"),l=e.querySelector("#invite-verify-status"),c=p=>{l.textContent=p,l.classList.remove("hidden")},d=()=>{var p;o.classList.remove("hidden"),(p=a.focus)==null||p.call(a)};s.addEventListener("click",async()=>{if(!s.disabled){s.disabled=!0;try{const p=await g.requestEmailVerification(),f=eT(p.expires_at);c(`We sent a code to ${p.email}${f?`; it works until ${f}`:""}.`),s.textContent="Send a new code",d()}catch(p){const f=p&&p.detail&&p.detail.error_code;if(p&&p.status===401){n();return}if(f==="email_already_verified"){t();return}c(p&&p.message||"Something went wrong"),p&&p.status===429&&d()}finally{s.disabled=!1}}}),o.addEventListener("submit",async p=>{var h;if(p.preventDefault(),r.disabled)return;const f=a.value.trim();if(f){r.disabled=!0;try{await g.confirmEmailVerification(f)}catch(v){r.disabled=!1;const w=v&&v.detail&&v.detail.error_code;v&&v.status===401?n():w==="email_already_verified"?t():(c(v&&v.message||"Something went wrong"),(h=a.select)==null||h.call(a));return}r.disabled=!1,i.classList.add("hidden"),t()}})}function nT(e,t){ml();const n=document.querySelector("#auth-screen .auth-container");if(!n)return;const i=document.createElement("div");i.id=Yv,i.className="invite-auth-notice",i.innerHTML=`
        <p>Sign in or create an account to join <strong>${u(e.team_name)}</strong>.
            Use the address the invitation was sent to: <strong>${u(e.email_hint)}</strong>.</p>
        <p><a href="#" id="invite-back">Back to the invitation</a></p>`,n.insertBefore(i,n.firstChild),i.querySelector("#invite-back").addEventListener("click",s=>{s.preventDefault(),ml(),t()})}function fl(e,t){const n=e.querySelector("#invite-error");n&&(n.textContent=t,n.classList.remove("hidden"))}async function iT(e,{user:t=null,showAuth:n,enterTeam:i,signOut:s}={}){var d,p;const o=Jv();o.innerHTML='<div class="invite-page"><p>Loading invitation…</p></div>';let a;try{a=await g.getInvitation(e)}catch(f){f&&f.status===404?(Pu(),Ou(o)):Ou(o,f&&f.message||"Something went wrong.",Q1);return}if(!t){X1(o,a);const f=h=>{nT(a,()=>qu(o)),n(h)};o.querySelector("#invite-sign-in").addEventListener("click",()=>f("login")),o.querySelector("#invite-sign-up").addEventListener("click",()=>f("signup"));return}J1(o,a,t),(d=o.querySelector("#invite-sign-out"))==null||d.addEventListener("click",()=>s());const r=o.querySelector("#invite-accept");if(!r)return;let l=!1;const c=async f=>{var v,w;if(l)return;l=!0,r.disabled=!0;let h;try{h=f===void 0?await g.acceptInvitation(e):await g.acceptInvitation(e,f)}catch(y){l=!1,r.disabled=!1;const k=y&&y.detail&&y.detail.error_code;if(f!==void 0&&(k==="invalid_verification_code"||k==="invitation_code_expired"||y&&y.status===429)){fl(o,y&&y.message||"That code did not work."),(w=(v=o.querySelector("#invite-admin-code"))==null?void 0:v.select)==null||w.call(v);return}y&&y.status===401?s():y&&(y.status===404||y.status===400)?(Pu(),Ou(o)):y&&y.status===403&&y.detail&&y.detail.error_code==="email_unverified"?(fl(o,"Verify your email address to continue."),o.querySelector("#invite-accept-actions").classList.add("hidden"),o.querySelector("#invite-verify").classList.remove("hidden")):y&&y.status===403?fl(o,`This invitation is for a different email address. Only ${a.email_hint} can accept it.`):fl(o,y&&y.message||"Something went wrong");return}Pu(),tb(o,a);try{await i(h.team_id,a.team_name)}catch(y){console.error("Joined the team but could not open it:",y),qu(o),tb(o,a)}};r.addEventListener("click",()=>c()),(p=o.querySelector("#invite-admin-code-form"))==null||p.addEventListener("submit",f=>{f.preventDefault();const h=o.querySelector("#invite-admin-code").value.trim();h&&c(h)}),tT(o,{onVerified:()=>{o.querySelector("#invite-verify").classList.add("hidden"),o.querySelector("#invite-error").classList.add("hidden"),o.querySelector("#invite-accept-actions").classList.remove("hidden"),c()},signOut:s})}function tb(e,t){e.innerHTML=`
        <div class="invite-page">
            <h1>You joined <span class="invite-team">${u(t.team_name)}</span></h1>
            <div class="invite-actions">
                <a class="btn btn-primary" href="/">Go to ${u(t.team_name)}</a>
            </div>
        </div>`}function Hu(e){return iT(e,{user:J(),showAuth:t=>{ta(),t==="signup"?ab():ob()},enterTeam:async(t,n)=>{history.replaceState(null,"","/"),K1(),await vi({teamId:t}),_(`You joined ${n}`,"success")},signOut:()=>{g.logout(),qt(null),Bi(null),Hu(e)}})}async function nb(){const e=Qv();if(e){await Hu(e);return}if(Xv(window.location.pathname)){eb();return}ta()}async function vi({teamId:e,teamsRequest:t=null,snapshot:n=null}={}){var r,l;const i=T1(window.location.pathname);if(i){await H1(i);return}const s=Qv();if(s){await Hu(s);return}if(Xv(window.location.pathname)){eb();return}uT(),Cf(),hl(),lT();const o=!e&&((l=(r=n==null?void 0:n.teams)==null?void 0:r.find)==null?void 0:l.call(r,c=>c.id===n.teamId));if(o){await sT(n,o,t);return}await ll(t);const a=Su();if(a.length===0&&!w1()){Fv();return}a.length===0&&Wn("my-issues");try{if(a.length>0){const c=e&&a.find(d=>d.id===e)||a[0];await cl(c,!0)}}finally{Rf()}}async function sT(e,t,n){Sv(e.teams);try{await cl(t,!0,{seed:e})}finally{Rf()}Promise.resolve(n||ll().then(Su)).then(async i=>{var o;if(!Array.isArray(i))return;Sv(i);const s=i.find(a=>a.id===t.id);if(!s){await aT(),window.location.reload();return}if(((o=A())==null?void 0:o.id)===s.id&&s.name!==A().name){Bi(s);const a=document.getElementById("current-team-name");a&&(a.textContent=s.name)}},i=>console.error("Failed to refresh teams:",i))}const oT=2e3;let ws=null,ib=!1,sb=!1;function aT(){return sb=!0,clearTimeout(ws),ws=null,$c()}function Fu(){if(clearTimeout(ws),ws=null,sb)return Promise.resolve();const e=J(),t=A();return!(e!=null&&e.id)||!(t!=null&&t.id)||Om(gc())!==e.id||JS()!==t.id?Promise.resolve():B$(e.id,{user:e,teams:Su(),teamId:t.id,projects:le(),labels:Ac(),members:Et(),agents:pt(),issues:y_({maxQueries:3})})}function rT(){clearTimeout(ws),ws=setTimeout(Fu,oT)}function lT(){ib||(ib=!0,m_(rT),document.addEventListener("visibilitychange",cT),window.addEventListener("pagehide",dT))}function cT(){document.visibilityState==="hidden"&&Fu()}function dT(){Fu()}let $s=null,Jo=null,Bt=null,Dt=null;function ea(){$s||($s=document.getElementById("auth-screen"),Jo=document.getElementById("main-screen"),Bt=document.getElementById("login-form"),Dt=document.getElementById("signup-form"))}function ta(){ea(),$s&&$s.classList.remove("hidden"),Jo&&Jo.classList.add("hidden")}function uT(){ea(),$s&&$s.classList.add("hidden"),Jo&&Jo.classList.remove("hidden")}function ob(){ea(),Bt&&Bt.classList.remove("hidden"),Dt&&Dt.classList.add("hidden")}function ab(){ea(),Bt&&Bt.classList.add("hidden"),Dt&&Dt.classList.remove("hidden")}async function pT(e){e.preventDefault();const t=document.getElementById("login-email").value,n=document.getElementById("login-password").value;try{await g.login(t,n),qt(await g.getMe()),await vi(),_("Welcome back!","success")}catch(i){I("log in",i)}return!1}async function mT(e){e.preventDefault();const t=document.getElementById("signup-name").value,n=document.getElementById("signup-email").value,i=document.getElementById("signup-password").value;try{await g.signup(t,n,i),await g.login(n,i),qt(await g.getMe()),await vi(),_("Account created successfully!","success")}catch(s){I("sign up",s)}return!1}function rb(){g.logout(),qt(null),Bi(null),ta(),_("Signed out","success")}function lb(e){return typeof e=="string"&&(e.startsWith("https://")||/^data:image\/(?:png|jpeg|webp|gif);base64,/.test(e)||/^\/api\/avatars\/[0-9a-f]{64}$/.test(e))}function hl(){var i;const e=J();if(!e)return;const t=document.getElementById("user-name");if(t){t.textContent=e.name;const s=(i=t.parentElement)==null?void 0:i.querySelector(".badge-agent");s&&s.remove(),e.is_agent&&t.insertAdjacentHTML("afterend",zm(!0))}const n=document.getElementById("user-avatar");if(n){const s=e.avatar_url,o=s&&!lb(s)&&(/^[a-z][a-z0-9+.-]*:[\\/]{2}/i.test(s)||/^data:/i.test(s)||/^[\\/]/.test(s))?null:s;o?lb(o)?(n.className="avatar-small",n.innerHTML=`<img class="avatar-img" src="${m(o)}" alt="${m(e.name)}">`):(n.className="avatar-small avatar-emoji",n.textContent=o):(n.className="avatar-small",n.textContent=e.name.charAt(0).toUpperCase())}}function fT(){ea();const e=Bt==null?void 0:Bt.querySelector("form");e&&e.addEventListener("submit",s=>pT(s));const t=Dt==null?void 0:Dt.querySelector("form");t&&t.addEventListener("submit",s=>mT(s));const n=Bt==null?void 0:Bt.querySelector(".auth-switch a");n&&n.addEventListener("click",s=>{s.preventDefault(),ab()});const i=Dt==null?void 0:Dt.querySelector(".auth-switch a");i&&i.addEventListener("click",s=>{s.preventDefault(),ob()})}let Uu=[];async function Gu(){try{Uu=await g.getApiKeys(),hT()}catch(e){I("load API keys",e)}}function hT(){const e=document.getElementById("api-keys-list");if(e){if(Uu.length===0){e.innerHTML=Y({icon:W.dashboard,heading:"No API keys yet",description:"Create one to get started"});return}e.innerHTML=Uu.map(t=>`
        <div class="api-key-item ${t.is_active?"":"revoked"}">
            <div class="api-key-info">
                <div class="api-key-name">${u(t.name)}</div>
                <div class="api-key-meta">
                    <code class="api-key-prefix">${u(t.key_prefix)}...</code>
                    <span class="api-key-date">Created ${Be(t.created_at)}</span>
                    ${t.last_used_at?`<span class="api-key-date">Last used ${Be(t.last_used_at)}</span>`:""}
                    ${t.is_active?"":'<span class="api-key-revoked">Revoked</span>'}
                </div>
            </div>
            ${t.is_active?`
                <button class="btn btn-danger-outline" data-action="revoke-api-key" data-key-id="${m(t.id)}" data-key-name="${m(t.name)}">Revoke</button>
            `:""}
        </div>
    `).join("")}}function gT(){document.getElementById("modal-title").textContent="Create API Key",document.getElementById("modal-content").innerHTML=`
        <form data-action="create-api-key">
            <div class="form-group">
                <label for="api-key-name">Key Name</label>
                <input type="text" id="api-key-name" placeholder="e.g., CLI, CI/CD, Personal" required>
                <p class="form-help">A descriptive name to identify this key.</p>
            </div>
            <button type="submit" class="btn btn-primary">Create Key</button>
        </form>
    `,z()}async function vT(e){e.preventDefault();const t=document.getElementById("api-key-name").value.trim();try{const n=await g.createApiKey(t);F(),document.getElementById("modal-title").textContent="API Key Created",document.getElementById("modal-content").innerHTML=`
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
        `,z()}catch(n){I("create API key",n)}return!1}async function bT(){const e=document.getElementById("new-api-key").textContent;try{await navigator.clipboard.writeText(e),_("API key copied to clipboard","success")}catch{_("Failed to copy","error")}}async function yT(e,t){if(confirm(`Revoke API key "${t}"? This cannot be undone.`))try{await g.revokeApiKey(e),_("API key revoked","success"),await Gu()}catch(n){I("revoke API key",n)}}ne({"create-api-key":e=>{vT(e)},"copy-api-key":()=>{bT()},"dismiss-api-key-modal":()=>{F(),Gu()},"revoke-api-key":(e,t)=>{yT(t.keyId,t.keyName)}});async function wT(e){const t=e.querySelector("#current-password").value,n=e.querySelector("#new-password").value,i=e.querySelector("#confirm-new-password").value;if(n!==i)return _("The new passwords do not match","error"),!1;const s=e.querySelector('button[type="submit"]');s&&(s.disabled=!0);try{return await g.changePassword(t,n),e.reset(),_("Password changed","success"),!0}catch(o){return I("change password",o),!1}finally{s&&(s.disabled=!1)}}ne({"change-password":(e,t,n)=>{wT(n)}});let zu=[];async function cb(){try{zu=await g.getConnections(),kT()}catch(e){I("load connected apps",e)}}function Vu(e){const t=e.client||{};return t.name||t.client_id||"Unknown app"}function $T(e){const t=e.team_name||"a team";if(e.project_ids===null||e.project_ids===void 0)return`all of ${t}`;const n=e.project_ids.length;return`${n} project${n===1?"":"s"} in ${t}`}function kT(){const e=document.getElementById("connected-apps-list");if(e){if(zu.length===0){e.innerHTML=Y({icon:W.dashboard,heading:"No connected apps",description:"Apps you approve over OAuth, such as an MCP connector or Chaotic for Android, appear here."});return}e.innerHTML=zu.map(t=>t.acts_as==="person"?_T(t):`
        <div class="api-key-item connected-app-item">
            <div class="api-key-info">
                <div class="api-key-name">${u(Vu(t))} ${pl(t.client||{trust:"unverified"})}</div>
                <div class="api-key-meta">
                    <span>as ${u(t.agent?t.agent.name:"an agent")}</span>
                    <span>${u($T(t))}</span>
                    <span>policy ${u(t.policy)}</span>
                    <span class="api-key-date">Connected ${Be(t.created_at)}</span>
                    ${t.last_used_at?`<span class="api-key-date">Last used ${Be(t.last_used_at)}</span>`:""}
                </div>
                ${t.client&&t.client.client_id!==t.client.name?`<div class="api-key-meta"><code>${u(t.client.client_id)}</code></div>`:""}
            </div>
            <button class="btn btn-danger-outline" data-action="revoke-connection" data-connection-id="${m(t.id)}" data-connection-name="${m(Vu(t))}">Disconnect</button>
        </div>
    `).join("")}}function _T(e){const n=`${e.device_name||"A device"} · ${Vu(e)}`;return`
        <div class="api-key-item connected-app-item connected-app-device">
            <div class="api-key-info">
                <div class="api-key-name">${u(n)} ${pl(e.client||{trust:"unverified"})}</div>
                <div class="api-key-meta">
                    <span>as you</span>
                    <span>every team you belong to</span>
                    <span class="api-key-date">Signed in ${Be(e.created_at)}</span>
                    ${e.last_used_at?`<span class="api-key-date">Last used ${Be(e.last_used_at)}</span>`:""}
                </div>
            </div>
            <button class="btn btn-danger-outline" data-action="revoke-connection" data-connection-id="${m(e.id)}" data-connection-name="${m(n)}">Sign out</button>
        </div>
    `}async function db(e,t){if(confirm(`Disconnect "${t}"? It stops working on its next request and has to be approved again to reconnect.`))try{await g.revokeConnection(e),_("App disconnected","success"),await cb()}catch(n){I("disconnect app",n)}}ne({"revoke-connection":(e,t)=>{db(t.connectionId,t.connectionName)}});let Ku=[];async function ub(){try{Ku=await g.getPushDevices(),ET()}catch(e){I("load push devices",e)}}const pb={expired:"Paused: its sign-in expired. Open the app to resume.",needs_reregistration:"Paused: the server key changed. Open the app to resume."};function mb(e){return e.label||e.platform||"Unnamed device"}function ET(){const e=document.getElementById("push-devices-list");if(e){if(Ku.length===0){e.innerHTML=Y({icon:W.dashboard,heading:"No devices",description:"Phones you turn on notifications for in the Chaotic app appear here."});return}e.innerHTML=Ku.map(t=>`
        <div class="api-key-item push-device-item">
            <div class="api-key-info">
                <div class="api-key-name">${u(mb(t))}</div>
                <div class="api-key-meta">
                    ${t.platform&&t.label?`<span>${u(t.platform)}</span>`:""}
                    <span>via ${u(t.endpoint_host)}</span>
                    <span class="api-key-date">Added ${Be(t.created_at)}</span>
                    ${t.last_success_at?`<span class="api-key-date">Last notified ${Be(t.last_success_at)}</span>`:""}
                    ${t.failure_count?`<span>${u(String(t.failure_count))} failed deliveries</span>`:""}
                    ${pb[t.status]?`<span class="push-device-status">${u(pb[t.status])}</span>`:""}
                </div>
            </div>
            <button class="btn btn-danger-outline" data-action="remove-push-device" data-installation-id="${m(t.installation_id)}" data-device-name="${m(mb(t))}">Remove</button>
        </div>
    `).join("")}}async function xT(e,t){if(confirm(`Stop sending notifications to "${t}"? The app registers again the next time it starts while signed in.`))try{await g.deletePushDevice(e),_("Device removed","success"),await ub()}catch(n){I("remove push device",n)}}ne({"remove-push-device":(e,t)=>{xT(t.installationId,t.deviceName)}});let gl=!1,Zt=0,xt=[],vl=[],Wu=null,fb=()=>!0;const IT=/^([a-z0-9]{2,10})-(\d{1,9})$/i;function ST(e,t=()=>!0){Wu=e,fb=t}function TT(e){vl=e,xt=[...e]}function Nn(){return gl}function LT(){if(gl)return;gl=!0,Zt=0,xt=[...vl];const e=document.createElement("div");e.id="command-palette-overlay",e.className="command-palette-overlay",e.onclick=n=>{n.target===e&&bl()},e.innerHTML=`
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
    `,document.body.appendChild(e);const t=e.querySelector(".command-input");t.addEventListener("input",n=>AT(n.target.value)),t.addEventListener("keydown",BT),e.addEventListener("mousemove",n=>{const i=n.target.closest('[data-action="execute-command"]'),s=i?Number(i.dataset.commandIndex):-1;i&&s!==Zt&&CT(s)}),na(),requestAnimationFrame(()=>t.focus())}function bl(){gl=!1;const e=document.getElementById("command-palette-overlay");e&&e.remove()}function AT(e){const t=e.toLowerCase().trim();if(!t)xt=[...vl];else{xt=vl.filter(s=>s.title.toLowerCase().includes(t)||s.subtitle.toLowerCase().includes(t)||s.category.toLowerCase().includes(t));const i=t.match(IT);if(i&&Wu&&fb(i[1].toUpperCase())){const s=`${i[1].toUpperCase()}-${i[2].replace(/^0+(?=\d)/,"")}`;xt.unshift({id:"open-issue",title:`Open ${s}`,subtitle:"Go to this issue",icon:"🔗",category:"Issue",action:()=>Wu(s)})}}const n=[];for(const i of xt)n.includes(i.category)||n.push(i.category);xt=n.flatMap(i=>xt.filter(s=>s.category===i)),Zt=0,na()}function na(){const e=document.getElementById("command-results");if(!e)return;if(xt.length===0){e.innerHTML='<div class="command-empty">No commands found</div>';return}const t={};xt.forEach(o=>{t[o.category]||(t[o.category]=[]),t[o.category].push(o)});let n="",i=0;for(const[o,a]of Object.entries(t)){n+=`<div class="command-group">
            <div class="command-group-title">${u(o)}</div>`;for(const r of a)n+=`
                <div class="command-item ${i===Zt?"selected":""}"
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
            `,i++;n+="</div>"}e.innerHTML=n;const s=e.querySelector(".command-item.selected");s&&s.scrollIntoView&&s.scrollIntoView({block:"nearest"})}function CT(e){Zt=e,na()}function hb(e){const t=xt[e];t&&(bl(),t.action())}function BT(e){switch(e.key){case"ArrowDown":e.preventDefault(),Zt=Math.min(Zt+1,xt.length-1),na();break;case"ArrowUp":e.preventDefault(),Zt=Math.max(Zt-1,0),na();break;case"Enter":e.preventDefault(),hb(Zt);break;case"Escape":e.preventDefault(),bl();break}}ne({"execute-command":(e,t)=>{hb(Number(t.commandIndex))}});const Yu=new Map;function DT(e,t){Yu.set(e,t)}function MT(e){var n;const t=Yu.has(e)&&document.getElementById(Yu.get(e));return t?(t.focus(),(n=t.select)==null||n.call(t),!0):!1}const RT=[{title:"Navigation",shortcuts:[{key:"m",description:"Home"},{key:"i",description:"Issues"},{key:"b",description:"Issues as a board"},{key:"p",description:"Switch project"},{key:"g p",description:"Projects"},{key:"g s",description:"Sprints"},{key:"g d",description:"Documents"},{key:"g e",description:"Epics"},{key:"g r",description:"Rituals (in Project settings)"},{key:"g a",description:"Approvals"},{key:"g w",description:"Inbox"},{key:"g t",description:"People"},{key:"g ,",description:"Settings"}]},{title:"Actions",shortcuts:[{key:"⌘K",description:"Command palette"},{key:"/",description:"Filter this screen, or search issues"},{key:"c",description:"Create new item"},{key:"?",description:"Show shortcuts"},{key:"Esc",description:"Close modal / dropdown"}]},{title:"Issue List",shortcuts:[{key:"j / k",description:"Navigate list"},{key:"Enter",description:"Open selected issue"},{key:"e",description:"Edit selected issue"},{key:"s",description:"Change status"},{key:"p",description:"Change priority"},{key:"a",description:"Change assignee"}]},{title:"Issue Detail",shortcuts:[{key:"c",description:"Focus comment box"},{key:"d",description:"Edit description"},{key:"j / k",description:"Next / previous issue"},{key:"← / →",description:"Previous / next issue"},{key:"s",description:"Status"},{key:"p",description:"Priority"},{key:"a",description:"Assignee"},{key:"l",description:"Labels"},{key:"e",description:"Estimate"},{key:"t",description:"Type"},{key:"⌘⇧.",description:"Quote selection into comment"}]},{title:"Documents",shortcuts:[{key:"j / k",description:"Navigate list"},{key:"Enter",description:"Open selected document"},{key:"e",description:"Edit selected document"}]},{title:"Document Detail",shortcuts:[{key:"← / →",description:"Previous / next document"},{key:"⌘⇧.",description:"Quote selection into comment"}]},{title:"Board",shortcuts:[{key:"j / k",description:"Navigate cards"},{key:"Enter",description:"Open selected card"}]},{title:"Inbox",shortcuts:[{key:"j / k",description:"Navigate entries"},{key:"Enter",description:"Open selected entry (marks it read)"}]},{title:"General",shortcuts:[{key:"⌘Enter",description:"Submit form / comment"}]}];function jT(e){return`<div class="shortcut-row">
        <span class="shortcut-description">${u(e.description)}</span>
        <span class="shortcut-keys">${e.key.split(" / ").map(t=>`<kbd class="kbd-hint">${u(t.trim())}</kbd>`).join('<span class="shortcut-separator">/</span>')}</span>
    </div>`}function PT(e){return`<div class="shortcut-group">
        <h4 class="shortcut-group-title">${u(e.title)}</h4>
        ${e.shortcuts.map(jT).join("")}
    </div>`}function gb(){document.getElementById("modal-title").textContent="Keyboard Shortcuts",document.getElementById("modal-content").innerHTML=`
        <div class="shortcuts-help">
            ${RT.map(PT).join("")}
        </div>
    `,z()}const yl=100,Qu="status!=done,canceled",qT=["created","updated","priority","status","title","estimate"];function De(e){return e==null?"":u(String(e))}function vb(e,t,n){return`<a href="/issue/${encodeURIComponent(e)}" data-action="navigate-issue" data-issue-id="${m(t)}">${De(n)}</a>`}function bb(e,t){var n;return e[`${t}_name`]||((n=e[t])==null?void 0:n.name)||""}const Zu=[{id:"identifier",label:"ID",fixed:!0,render:e=>vb(e.identifier,e.id,e.identifier)},{id:"title",label:"Title",fixed:!0,render:e=>vb(e.identifier,e.id,e.title)},{id:"status",label:"Status",render:e=>De(Re(e.status))},{id:"priority",label:"Priority",render:e=>De(He(e.priority))},{id:"type",label:"Type",render:e=>De(Ye(e.issue_type))},{id:"assignee",label:"Assignee",render:e=>De(bb(e,"assignee"))},{id:"creator",label:"Creator",render:e=>De(bb(e,"creator"))},{id:"project",label:"Project",render:e=>De(e.project_key)},{id:"sprint",label:"Sprint",render:e=>De(e.sprint_name)},{id:"labels",label:"Labels",render:e=>(e.labels||[]).map(t=>{const n=re(t.color);return`<span class="issue-label" style="background: ${n}20; color: ${n}">${De(t.name)}</span>`}).join(" ")},{id:"estimate",label:"Estimate",render:e=>De(e.estimate)},{id:"parent",label:"Parent",render:e=>e.parent_identifier?`<a href="/issue/${encodeURIComponent(e.parent_identifier)}" data-action="navigate-issue" data-issue-id="${m(e.parent_id)}">${De(e.parent_identifier)}</a>`:""},{id:"created",label:"Created",render:e=>De(Be(e.created_at))},{id:"updated",label:"Updated",render:e=>De(Be(e.updated_at))},{id:"completed",label:"Completed",render:e=>De(Be(e.completed_at))},{id:"due",label:"Due",render:e=>De(Be(e.due_date))}],wl=Object.fromEntries(Zu.map(e=>[e.id,e])),NT=Zu.filter(e=>e.fixed).map(e=>e.id),Xu=["identifier","title","status","priority","assignee","updated"];function Ju(e){const t=new Set,n=[];for(const s of e||[]){const o=String(s).trim();!wl[o]||t.has(o)||(t.add(o),n.push(o))}return n.length===0?[...Xu]:[...NT.filter(s=>!t.has(s)),...n]}function OT(e,t){return e.length===t.length&&e.every((n,i)=>n===t[i])}function HT(e){const t=new URLSearchParams(e||""),n=parseInt(t.get("page")||"1",10);return{projectId:t.get("project")||null,teamScope:t.get("scope")==="team",where:t.has("where")?t.get("where"):null,order:t.get("order")||null,cols:t.has("cols")?Ju(t.get("cols").split(",")):[...Xu],group:t.get("group")||null,view:t.get("view")||null,page:Number.isSafeInteger(n)&&n>=1?n:1}}function FT(e){const t=new URLSearchParams;e.teamScope?t.set("scope","team"):e.projectId&&t.set("project",Mi(e.projectId)),e.where!==null&&e.where!==void 0&&t.set("where",e.where),e.order&&t.set("order",e.order),e.cols&&!OT(e.cols,Xu)&&t.set("cols",e.cols.join(",")),e.group&&t.set("group",e.group),e.view&&t.set("view",e.view),e.page&&e.page>1&&t.set("page",String(e.page));const n=t.toString();return n?`/query?${n}`:"/query"}function UT(e){return`'${String(e).replace(/'/g,"'\\''")}'`}function GT({where:e,order:t,teamScope:n,projectKey:i=null,limit:s=yl,skip:o=0}){const a=["chaotic","issue","list"];let r=e||"",l=null;n||i?(a.push("--all-projects"),n||(r=r?`project=${i} (${r})`:`project=${i}`)):l="Runs in your CLI's current project.",a.push("--where",UT(r));const c=(t||"").split(",").map(d=>d.trim()).filter(Boolean);if(c.length>0){const d=c[0],p=d.startsWith("-"),f=d.replace(/^[-+]/,"");let h=null;qT.includes(f)?(a.push("--sort",f,"--order",p?"desc":"asc"),c.length>1&&(h=`The CLI sorts by one field; only "${d}" was copied.`)):h=`The CLI cannot sort by "${f}"; the order was not copied.`,h&&(l=l?`${l} ${h}`:h)}return a.push("--limit",String(s)),o>0&&a.push("--skip",String(o)),{command:a.join(" "),warning:l}}function zT(e){if(!e)return"The query failed.";if(Array.isArray(e.detail)){const t=e.detail.map(n=>n&&typeof n.msg=="string"?n.msg:"").filter(Boolean);if(t.length)return t.join("; ")}return e.message||"The query failed."}function VT(e,t){const n=Ju(t).map(o=>wl[o]),i=n.map(o=>`<th data-col="${m(o.id)}">${De(o.label)}</th>`).join(""),s=e.map(o=>`<tr class="query-row" data-issue-id="${m(o.id)}">${n.map(a=>`<td class="query-col-${m(a.id)}">${a.render(o)}</td>`).join("")}</tr>`).join("");return`<table class="query-table"><thead><tr>${i}</tr></thead><tbody>${s}</tbody></table>`}function KT(e,t,n){const i=e===1?"issue":"issues";if(e===0)return'<span class="query-total">0 issues</span>';const s=t>0,o=t+n<e;return`<span class="query-total">${n===0?`${e} ${i}`:`${t+1}–${t+n} of ${e} ${i}`}</span>
        <button type="button" class="btn btn-secondary btn-small" data-query-page="-1"${s?"":" disabled"}>Previous</button>
        <button type="button" class="btn btn-secondary btn-small" data-query-page="1"${o?"":" disabled"}>Next</button>`}let H=null,ep=null,ct=null,tp=0,ks=!1,yb=!1;function $e(e){return document.getElementById(e)}function wb(e){return{projectId:e.projectId,teamScope:e.teamScope,where:e.where,order:e.order,page:e.page}}function $b(e){const t=FT({...ep,cols:H.cols,group:H.group,view:H.view}),n=window.location.pathname+window.location.search;e==="push"&&t!==n?history.pushState({view:"query"},"",t):history.replaceState({view:"query"},"",t)}function np(){H&&ro(H.teamScope?null:H.projectId)}function WT(){H&&(!H.teamScope&&H.projectId!==Q()?Tt(H.projectId):np())}function YT(){const e=$e("query-columns-menu");e&&(e.innerHTML=Zu.map(t=>`
        <label class="query-column-option">
            <input type="checkbox" value="${m(t.id)}"${H.cols.includes(t.id)?" checked":""}${t.fixed?" disabled":""}>
            ${De(t.label)}
        </label>`).join(""))}function $l(e){const t=$e("query-error");t&&(e?(t.innerHTML=`<strong>Query error:</strong> ${De(e)}`,t.classList.remove("hidden")):(t.innerHTML="",t.classList.add("hidden")))}function kb(e){const t=$e("query-notice");t&&(t.textContent=e||"",t.classList.toggle("hidden",!e))}function ip(e){var t;(t=$e("query-pager"))==null||t.querySelectorAll("button[data-query-page]").forEach(n=>{e?n.disabled=!0:n.dataset.enabled==="true"&&(n.disabled=!1)})}function ia(){const e=$e("query-results"),t=$e("query-pager");if(!e)return;if(!ct){e.innerHTML="",t&&(t.innerHTML="");return}const{issues:n,total:i,skip:s}=ct;n.length===0?e.innerHTML=`<div class="empty-state">${i>0?"No issues on this page.":"No issues match this query."}</div>`:e.innerHTML=VT(n,H.cols),t&&(t.innerHTML=KT(i,s,n.length),t.querySelectorAll("button[data-query-page]").forEach(o=>{o.dataset.enabled=String(!o.disabled)}),ks&&ip(!0))}async function kl(e="replace",{onSuccess:t=null,onFailure:n=null}={}){if(!H)return;const i=A(),s=H.teamScope?{teamId:i==null?void 0:i.id}:{projectId:H.projectId};if(!s.teamId&&!s.projectId){ct=null,ia(),$l(H.teamScope?"Select a team first.":"Select a project.");return}const o=++tp,a=H.where===null?Qu:H.where,r=$e("query-results");ks=!0,r&&r.classList.add("loading"),ip(!0);const l=()=>o===tp&&C()==="query";try{const c=await g.queryIssues({...s,where:a,order:H.order,skip:(H.page-1)*yl,limit:yl});if(!l())return;H.where=c.where,H.order=c.order||null,ep=wb(H),ct={issues:c.issues||[],total:c.total,skip:c.skip};const d=$e("query-where");d&&d.value.trim()===a.trim()&&(d.value=c.where),$l(null),ks=!1,ia(),$b(e),t&&t()}catch(c){if(!l())return;ks=!1,n?n():ct=null,ia(),$l(zT(c))}finally{o===tp&&(ks=!1,r&&r.classList.remove("loading"),ip(!1))}}function _b(){if(!H)return;const e=$e("query-where");return H.where=e?e.value.trim():"",H.page=1,kl("push")}function QT(e){if(!H)return;const t={teamScope:H.teamScope,projectId:H.projectId,page:H.page};return H.teamScope=!e,e&&(H.projectId=e),H.page=1,kb(null),kl("push",{onSuccess:()=>{e?Tt(e):hf(),np()},onFailure:()=>{Object.assign(H,t),np()}})}function ZT(e,t){if(!H||!wl[e]||wl[e].fixed)return;const n=H.cols.filter(i=>i!==e);H.cols=Ju(t?[...n,e]:n),ia(),$b("replace")}function XT(e){if(!H||!ct||ks)return;const t=H.page+e;if(t<1||e>0&&ct.skip+ct.issues.length>=ct.total)return;const n={page:H.page,result:ct};return H.page=t,kl("push",{onFailure:()=>{H.page=n.page,ct=n.result}})}async function JT(){if(!H)return null;const e=$e("query-where"),t=e?e.value.trim():H.where??Qu,n=H.teamScope?null:le().find(a=>a.id===H.projectId),{command:i,warning:s}=GT({where:t,order:H.order,teamScope:H.teamScope,projectKey:(n==null?void 0:n.key)||null,limit:yl,skip:ct?ct.skip:0}),o=$e("query-cli-preview");try{await navigator.clipboard.writeText(i),_(s?`Copied. ${s}`:"Copied CLI command",s?"warning":"success"),o&&o.classList.add("hidden")}catch{o&&(o.textContent=i,o.classList.remove("hidden")),_("Could not copy; the command is shown below the box","warning")}return i}function eL(){var e,t,n,i,s,o;yb||(yb=!0,(e=$e("query-where"))==null||e.addEventListener("keydown",a=>{a.key==="Enter"&&!a.shiftKey&&!a.isComposing&&(a.preventDefault(),_b())}),(t=$e("query-run-btn"))==null||t.addEventListener("click",()=>_b()),(n=$e("query-copy-cli-btn"))==null||n.addEventListener("click",()=>JT()),(i=$e("query-columns-btn"))==null||i.addEventListener("click",a=>{a.stopPropagation();const r=$e("query-columns-menu");if(!r)return;const l=r.classList.toggle("hidden")===!1;a.currentTarget.setAttribute("aria-expanded",String(l))}),(s=$e("query-columns-menu"))==null||s.addEventListener("change",a=>{a.target.matches('input[type="checkbox"]')&&ZT(a.target.value,a.target.checked)}),(o=$e("query-pager"))==null||o.addEventListener("click",a=>{const r=a.target.closest("button[data-query-page]");!r||r.disabled||XT(Number(r.dataset.queryPage))}),document.addEventListener("click",a=>{var l;const r=$e("query-columns-menu");r&&!r.classList.contains("hidden")&&!a.target.closest("#query-columns-picker")&&(r.classList.add("hidden"),(l=$e("query-columns-btn"))==null||l.setAttribute("aria-expanded","false"))}))}function tL(){var s,o;eL();const e=HT(window.location.search);e.projectId=ao(e.projectId);const t=le();let n=null;if(!e.teamScope){const a=r=>r&&t.some(l=>l.id===r);if(!a(e.projectId)){const r=e.projectId;e.projectId=a(Q())?Q():null,r&&(n=e.projectId?"The project in this link is not available to you; showing your current project.":"The project in this link is not available to you; showing all projects.")}e.projectId||(e.teamScope=!0)}H=e,ep=wb(H),ct=null;const i=$e("query-where");return i&&(i.value=H.where===null?Qu:H.where),(s=$e("query-cli-preview"))==null||s.classList.add("hidden"),(o=$e("query-columns-menu"))==null||o.classList.add("hidden"),WT(),YT(),$l(null),kb(n),ia(),kl("replace")}let _s=[];function nL(){return _s}bt(e=>{e==="currentProject"&&C()==="epics"&&On()});let sp=0;const Es=new Set(["done","canceled"]),op={open:"Open",in_progress:"In progress",all_done:"All sub-issues done",needs_you:"Approvals",shipped:"Closed",all:"All"};let hn="open",sa="",oa=new Set;DT("epics","epics-filter");function Eb(e,t){var i;return t?[e.title,e.identifier,(i=e.owner)==null?void 0:i.name,...(e.in_flight||[]).map(s=>s.title)].filter(Boolean).join(`
`).toLowerCase().includes(t):!0}async function On({fromMemory:e=!1}={}){var o;no(-1);const t=document.getElementById("epics-list");if(!t)return;const n=++sp;t._epicProgress=null,Bb(t);const i=id(),s=e?fr("epics",i):void 0;s?xb(s,t):t.innerHTML=Array(4).fill(0).map(()=>`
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
        `).join("");try{if(!((o=A())!=null&&o.id)){_s=[],t.innerHTML=Y({icon:W.projects,heading:"Select a team",description:"Choose a team to view its epics"});return}const a=Q(),r=a?await g.getProjectEpicProgress(a):await g.getTeamEpicProgress(A().id);if(n!==sp||(Oi("epics",i,r),s&&hr(s,r)))return;xb(r,t)}catch(a){if(n!==sp)return;_s=[],t.innerHTML=Y({icon:W.epics,heading:"Failed to load epics",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-epics"},variant:"error"}),I("load epics",a)}}function xb(e,t){var n;if(!((n=e==null?void 0:e.epics)!=null&&n.length)){_s=[],t.innerHTML=Y({icon:W.epics,heading:"No epics found",description:"Epics help you organize related issues into larger goals",cta:{label:"Create epic",action:"showCreateEpicModal"}});return}El(e,t)}function aa(e,t){return`${e} ${t}${e===1?"":"s"}`}function iL(e,t){return t<=0?"-":e>=t?"100%":`${Math.floor(e/t*100)}%`}function ap(e){const t=e?new Date(e).getTime():NaN;return Number.isNaN(t)?0:t}function sL(e){const t=Ae(e);return t?/ago$|^just now$|future/.test(t)?t:`on ${t}`:""}function Ib(e){if(!e||e.length===0)return'<span class="epic-sprint-strip" aria-hidden="true"></span>';const t=Math.max(1,...e.map(i=>i.points||0));return`<span class="epic-sprint-strip" aria-label="Points closed per sprint, oldest first">${e.map(i=>{const s=i.points?Math.max(15,Math.round(i.points/t*100)):0,o=`${i.name}${i.status==="active"?" (current)":""}: ${aa(i.closed||0,"issue")} closed, ${i.points||0} pts`;return`<span class="epic-sprint-tick${i.status==="active"?" epic-sprint-current":""}" title="${m(o)}"><span class="epic-sprint-fill" style="height: ${s}%"></span></span>`}).join("")}</span>`}const Sb=[["in_progress","in progress"],["in_review","in review"],["todo","todo"],["backlog","backlog"]];function Tb(e){const n={...e.epic.children||{}};let i=ap(e.epic.last_activity_at),s=(e.epic.awaiting_human||[]).length;for(const o of e.subs){const a=Tb(o),r=o.epic.status;_l(a.children)>0&&n[r]>0&&(n[r]-=1,n.total=(n.total||0)-1);for(const l of["total","backlog","todo","in_progress","in_review","done","canceled"])n[l]=(n[l]||0)+(a.children[l]||0);i=Math.max(i,a.last),s+=a.asks}return e.rolled={children:n,last:i,asks:s},e.rolled}function _l(e){return(e.total||0)-(e.canceled||0)}function Lb(e){return(e.backlog||0)+(e.todo||0)+(e.in_progress||0)+(e.in_review||0)}function Ab(e){const t=e.rolled.children;return!Es.has(e.epic.status)&&_l(t)>0&&Lb(t)===0&&e.subs.every(n=>Es.has(n.epic.status))}const rp={open:e=>!Es.has(e.epic.status),in_progress:e=>!Es.has(e.epic.status)&&(e.rolled.children.in_progress||0)+(e.rolled.children.in_review||0)>0,all_done:Ab,needs_you:e=>e.rolled.asks>0,shipped:e=>Es.has(e.epic.status),all:()=>!0};function Cb(e,t=Sb.slice(0,2)){const n=t.filter(([i])=>e[i]>0).map(([i,s])=>`${e[i]} ${s}`);return n.length?n.join(" · "):""}function oL(e){return(e.in_flight||[]).map(t=>`${t.assignee?t.assignee.name:"Unassigned"}: ${t.title}`).join(`
`)}function aL(e){const t=_l(e);if(t<=0)return'<span class="meter-label">No sub-issues</span>';const n=e.done||0,i=`${iL(n,t)} done: ${n} of ${t}`+(e.canceled?`, ${e.canceled} canceled`:"")+(Lb(e)?`
${Cb(e,Sb)}`:"");return`
        <div class="meter" title="${m(i)}"><div class="meter-fill" style="width: ${Math.round(n/t*100)}%"></div></div>
        <span class="meter-label">${n} of ${t}</span>`}function rL(e,{grouped:t,depth:n,shownSubs:i}){const s=e.epic,{children:o,last:a,asks:r}=e.rolled,l=Es.has(s.status),c=s.status_pinned&&!l?' <span class="epic-status-pinned-mark" title="Status set by hand, so it no longer follows its sub-issues">✎<span class="sr-only"> (status set by hand)</span></span>':"",d=s.status==="canceled"?' <span class="epic-canceled-tag">Canceled</span>':"",p=t?`<span class="epic-project-key">${u(s.project_key)}</span> `:"",f=s.owner?Ft(s.owner.id)||s.owner:null,h=`<span class="epic-assignee" title="${m(f?Lt(f):"Unassigned")}">${f?vt(f,"avatar-small"):'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>'}</span>`,v=_l(o)<=0,w=[];if(l)w.push(s.completed_at?`Closed ${u(sL(s.completed_at))}`:"Closed");else if(!Ab(e)){const E=Cb(o),L=oL(s);E?w.push(L?`<span title="${m(L)}">${E}</span>`:E):v&&w.push("No sub-issues yet")}r&&w.push(`<span class="epic-needs-you">${aa(r,"approval")}</span>`);const y=oa.has(s.id),k=i?`<button type="button" class="epic-subs-toggle" data-epic-toggle-subs="${m(s.id)}" aria-expanded="${y}" aria-label="${y?"Hide":"Show"} ${m(aa(i,"sub-epic"))}" title="${m(aa(i,"sub-epic"))}">${y?"▾":"▸"}</button> `:"",$=a?`${s.identifier} · updated ${Ae(new Date(a).toISOString())}`:s.identifier;return`
        <div class="list-row-2line epic-row${l?" epic-row-closed":""}${v?" epic-row-empty":""}${n?" epic-row-sub":""}" data-identifier="${m(s.identifier)}" title="${m($)}" style="--epic-depth: ${n}">
            <span class="epic-spark">${Ib(s.sprints)}</span>
            <span class="list-row-title">${k}${p}${u(s.title)}${c}${d}</span>
            <span class="list-row-sub">${w.join(" · ")}</span>
            <span class="list-row-right">${aL(o)}${h}</span>
        </div>`}function El(e,t){const n=(e==null?void 0:e.epics)||[],i=(e==null?void 0:e.untracked)||[],s=new Set([...n.map($=>$.project_key),...i.map($=>$.project_key)]).size>1,o=new Map(n.map($=>[$.id,{epic:$,subs:[],parent:null}]));for(const $ of o.values()){const E=$.epic.parent_epic_id&&o.get($.epic.parent_epic_id);E&&E!==$&&($.parent=E,E.subs.push($))}for(const $ of o.values())$.parent&&!lL($)&&($.parent=null);for(const $ of o.values())$.subs=[];for(const $ of o.values())$.parent&&$.parent.subs.push($);[...o.values()].filter($=>!$.parent).forEach(Tb);const a=rp[hn]||rp.open,r=$=>a($)&&Eb($.epic,sa),l=hn==="shipped"?($,E)=>ap(E.epic.completed_at||E.epic.last_activity_at)-ap($.epic.completed_at||$.epic.last_activity_at):($,E)=>E.rolled.last-$.rolled.last,c=$=>{for(let E=$.parent;E;E=E.parent)if(r(E))return E;return null},d=[...o.values()].filter(r),p=new Map,f=[];for(const $ of d){const E=c($);E?(p.has(E)||p.set(E,[]),p.get(E).push($)):f.push($)}const h=[],v=($,E)=>{const L=(p.get($)||[]).sort(l);h.push(rL($,{grouped:s,depth:E,shownSubs:L.length})),_s.push($.epic),L.length&&oa.has($.epic.id)&&L.forEach(q=>v(q,E+1))};_s=[],f.sort(l).forEach($=>v($,0));const w=Object.entries(op).map(([$,E])=>{const L=[...o.values()].filter(q=>rp[$](q)&&Eb(q.epic,sa)).length;return`<button type="button" class="segmented-btn${$===hn?" active":""}" data-epics-filter="${$}" aria-pressed="${$===hn}">${E} <span class="segmented-count">${L}</span></button>`}).join(""),y=i.filter($=>$.open),k=y.length&&hn!=="shipped"?`<p class="epic-untracked-note">${y.map($=>`${s?`${u($.project_key)}: `:""}${aa($.open,"open issue")}`).join(", ")} in no epic.</p>`:"";t.innerHTML=`
        <div class="epic-sections">
            <div class="segmented epic-filter" role="group" aria-label="Show">${w}</div>
            <section class="epic-section epic-section-list">
                ${h.length?`<div class="epic-section-rows">${h.join("")}</div>`:`<p class="epic-filter-empty">${sa?`No epics in ${u(op[hn])} match “${u(sa)}”.`:`No epics in ${u(op[hn])}.`}</p>`}
            </section>
            ${k}
        </div>
    `,t._epicProgress=e,Bb(t),t._epicClickHandler||(t._epicClickHandler=$=>{const E=$.target.closest("[data-epics-filter]");if(E){if(E.dataset.epicsFilter===hn)return;hn=E.dataset.epicsFilter,no(-1),El(t._epicProgress,t);return}const L=$.target.closest("[data-epic-toggle-subs]");if(L){const U=L.dataset.epicToggleSubs;oa.has(U)?oa.delete(U):oa.add(U),no(-1),El(t._epicProgress,t);return}const q=$.target.closest(".epic-row");q&&q.dataset.identifier&&Bf(q.dataset.identifier)},t.addEventListener("click",t._epicClickHandler))}function Bb(e){const t=document.getElementById("epics-filter");t&&!t._epicFilterHandler&&(t._epicFilterHandler=()=>{sa=t.value.trim().toLowerCase(),e._epicProgress&&(no(-1),El(e._epicProgress,e))},t.addEventListener("input",t._epicFilterHandler),t.addEventListener("keydown",n=>{n.key==="Enter"&&(n.preventDefault(),t.blur())}))}function lL(e){const t=new Set;for(let n=e;n;n=n.parent){if(t.has(n))return!1;t.add(n)}return!0}function cL(){const e=Q(),t=le().map(n=>`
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
    `,z(),document.getElementById("create-epic-form").addEventListener("submit",dL),document.getElementById("create-epic-title").focus()}async function dL(e){e.preventDefault();const t=document.getElementById("create-epic-project").value,n=document.getElementById("create-epic-title").value.trim(),i=document.getElementById("create-epic-description").value.trim();if(!t){_("Please select a project","error");return}if(!n){_("Please enter a title","error");return}try{const s=await g.createIssue(t,{title:n,description:i||null,issue_type:"epic"});F(),_(`Created epic ${s.identifier}`,"success"),On()}catch(s){I("create epic",s)}}async function Db(e){try{let t;if(e.includes("-")?t=await g.getIssueByIdentifier(e):t=await g.getIssue(e),t){if(t.issue_type!=="epic"){ve(t.id,!1);return}await ra(t.id,!1)}else O("epics",!1)}catch{O("epics",!1)}}async function ra(e,t=!0,{focus:n=null}={}){var i;try{t&&ut();const s=await g.getIssue(e);if(s.issue_type!=="epic"){ve(e,t);return}const{overview:o,progress:a,inbox:r}=await Mb(s);t&&history.pushState({epicId:e,view:C()},"",`/epic/${s.identifier}`),document.querySelectorAll(".view").forEach(d=>d.classList.add("hidden"));const l=document.getElementById("epic-detail-view");l.classList.remove("hidden");const c={epic:s,overview:o,progress:a,inbox:r||[]};l._epicState=c,xl(l),jb(l,c),bL(l),n&&((i=document.getElementById(n))==null||i.scrollIntoView({block:"start"}))}catch(s){I("load epic",s)}}async function Mb(e){var o;const t=(o=A())==null?void 0:o.id,[n,i,s]=await Promise.all([g.getEpicOverview(e.id),g.getProjectEpicProgress(e.project_id).catch(()=>null),t?g.getInbox(t,{kinds:Nb,includeArchived:!0,limit:200}).catch(()=>[]):Promise.resolve([])]);return{overview:n,progress:i,inbox:s}}function bi(){const e=document.getElementById("epic-detail-view"),t=e==null?void 0:e._epicState;if(!e||e.classList.contains("hidden")||!t)return null;const n=new Set([t.epic.id]);for(const s of t.overview.tickets||[])n.add(s.id);for(const s of t.overview.issues||[])n.add(s.id);const i=new Set((t.overview.documents||[]).map(s=>s.id));return{epicId:t.epic.id,ids:n,documentIds:i}}function Rb(e){if(ui()||e.querySelector(".inbox-row-expanded, [data-epic-more-activity]:disabled"))return!0;const t=document.activeElement;return!!t&&e.contains(t)&&t.matches('input, textarea, select, [contenteditable="true"]')}async function uL(e){var r,l;const t=document.getElementById("epic-detail-view");if(((r=bi())==null?void 0:r.epicId)!==e)return"dropped";if(Rb(t))return"retry";const n=t._epicState;let i,s;try{if(i=await g.getIssue(e),i.issue_type!=="epic")return"dropped";s=await Mb(i)}catch(c){return console.error("Failed to refresh epic:",c),"failed"}if(((l=bi())==null?void 0:l.epicId)!==e||t._epicState!==n)return"dropped";if(Rb(t))return"retry";const o=window.scrollY,a={epic:i,...s,inbox:s.inbox||[]};return t._epicState=a,xl(t),jb(t,a),window.scrollY!==o&&window.scrollTo(window.scrollX,o),"rendered"}function xl(e){const t=e._epicState,n=e.querySelector("#epic-detail-content"),i=n.dataset.epicId===t.epic.id,s=r=>r.id||(r.closest(".epic-page-goal")?"goal":null),o=()=>[...n.querySelectorAll("details.epic-page-section, .epic-page-goal details")],a=i?new Map(o().map(r=>[s(r),r.open])):null;if(n.innerHTML=vL(t),n.dataset.epicId=t.epic.id,a)for(const r of o()){const l=s(r);a.has(l)&&(r.open=a.get(l))}hL(t)}function jb(e,t){const n=()=>e._epicState===t&&!e.classList.contains("hidden")&&e.querySelector("#epic-subissues");Tx({get:i=>n()?(t.overview.issues||[]).find(s=>s.id===i):void 0,set:i=>{t.overview.issues=(t.overview.issues||[]).map(s=>s.id===i.id?i:s),t.overview.tickets=t.overview.tickets.map(s=>s.id===i.id?{...s,status:i.status,estimate:i.estimate,updated_at:i.updated_at||s.updated_at,completed_at:i.completed_at??null}:s),xl(e)}})}const Pb={open:"Open",in_progress:"In progress",in_review:"In review",todo:"Todo",backlog:"Backlog",done:"Done",all:"All"};let yi="open";const qb=e=>e==="all"?()=>!0:e==="open"?t=>!Ob.has(t.status):t=>t.status===e;function pL(e){const t=Object.entries(Pb).map(([s,o])=>{const a=e.filter(qb(s)).length;return`<button type="button" class="segmented-btn${s===yi?" active":""}" data-epic-sub-filter="${s}" aria-pressed="${s===yi}">${o} <span class="segmented-count">${a}</span></button>`}).join(""),n=yi==="done",i=e.filter(qb(yi)).sort((s,o)=>n?xs(o.completed_at)-xs(s.completed_at):xs(o.updated_at)-xs(s.updated_at));return`
        <div class="segmented epic-filter" role="group" aria-label="Show">${t}</div>
        ${i.length?`<div class="issues-list epic-page-issues">${i.map(pi).join("")}</div>`:`<p class="epic-page-empty">No sub-issues in ${u(Pb[yi])}.</p>`}`}const Nb=["review_requested","gate_pending"],Ob=new Set(["done","canceled"]);function xs(e){const t=e?new Date(e).getTime():NaN;return Number.isNaN(t)?0:t}function mL(e){return new Set([e.epic.id,...e.overview.tickets.map(t=>t.id)])}function lp(e){const t=mL(e);return e.inbox.filter(n=>n.issue_id&&t.has(n.issue_id)&&n.state!=="resolved")}const fL='<p class="epic-page-empty">No approvals waiting.</p>';function hL(e){if(!lp(e).length)return;const t=()=>fS("epic-needs-you-rows",lp(e),{empty:fL,reload:()=>{var i;const n=(i=A())==null?void 0:i.id;n&&g.getInbox(n,{kinds:Nb,includeArchived:!0,limit:200}).then(s=>{e.inbox=s||[],document.getElementById("epic-needs-you-rows")&&t()}).catch(()=>{})}});t()}function cp(e,t,n,i,{open:s=!0,collapsible:o=!1}={}){const a=`${u(t)}${n==null?"":` <span class="section-count">${n}</span>`}`;return o?`
            <details class="issue-detail-section epic-page-section" id="${e}"${s?" open":""}>
                <summary><h3>${a}</h3></summary>
                ${i}
            </details>`:`
        <section class="issue-detail-section epic-page-section" id="${e}">
            <h3>${a}</h3>
            ${i}
        </section>`}function gL(e){return`<div class="epic-page-docs">${e.map(t=>`
        <div class="epic-page-doc" data-document-id="${m(t.id)}" role="link" tabindex="0">
            <span class="epic-page-doc-icon" aria-hidden="true">${u(t.icon||"📄")}</span>
            <span class="epic-page-doc-title">${u(t.title)}</span>
            <span class="epic-page-doc-links">${(t.linked_to||[]).map(n=>`<span class="epic-page-tag">${u(n)}</span>`).join("")}</span>
            ${t.updated_at?`<span class="epic-page-when">${u(Ae(t.updated_at))}</span>`:""}
        </div>`).join("")}</div>`}function Hb(e,t){return e.map(n=>`
        <div class="activity-item">
            <div class="activity-icon" aria-hidden="true">${Xg(n.activity_type)}</div>
            <div class="activity-content">
                ${t.get(n.issue_id)?`<span class="epic-page-tag">${u(t.get(n.issue_id))}</span>`:""}
                <span class="activity-text">${Ho(n,{identifierOf:i=>t.get(i)})}</span>
                <span class="activity-actor">by ${u(Jr(n))}</span>
                <span class="activity-time">${Ae(n.created_at)}</span>
            </div>
        </div>`).join("")}function vL(e){var Z;const{epic:t,overview:n,progress:i}=e,s=C()||"epics",o=le().find(S=>S.id===t.project_id),a=t.assignee_id?Ft(t.assignee_id):null,r=a?Lt(a):null,l=(i==null?void 0:i.epics)||[],d=new Map(l.map(S=>[S.id,S])).get(t.id),p=n.tickets.filter(S=>S.issue_type!=="epic"),f=p.filter(S=>S.status==="done"),h=p.filter(S=>S.status!=="canceled"),v=S=>S.reduce((G,x)=>G+(x.estimate??1),0),w=h.length?Math.round(f.length/h.length*100):0,y=Math.max(xs(t.updated_at),...n.tickets.map(S=>xs(S.updated_at))),k=nL(),$=k.findIndex(S=>S.id===t.id),E=$>0?k[$-1]:null,L=$>=0&&$<k.length-1?k[$+1]:null,q=$>=0,U=new Map([[t.id,t.identifier],...n.tickets.map(S=>[S.id,S.identifier])]),P=lp(e),oe=[`${ft(t.status)} ${u(Re(t.status))}`,r?u(r):'<span class="text-muted">Unassigned</span>',y?`Updated ${u(Ae(new Date(y).toISOString()))}`:""].filter(Boolean).join(' <span class="epic-page-dot">·</span> ');return`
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
                <div class="epic-page-facts">${oe}</div>
                ${t.status_pinned&&!Ob.has(t.status)?`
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

                ${n.documents.length?cp("epic-documents","Documents",n.documents.length,gL(n.documents)):""}

                ${n.tickets.length?cp("epic-subissues","Sub-issues",n.tickets.length,pL(n.issues||[])):""}

                ${n.tickets.length?"":Y({icon:W.issues,heading:"No sub-issues yet",description:"Break this epic down by creating sub-issues"})}

                ${cp("epic-activity","Activity",null,`
                    <div class="activity-list" id="epic-activity-rows">
                        ${n.activities.length?Hb(n.activities,U):'<p class="epic-page-empty">No activity yet.</p>'}
                    </div>
                    ${n.more_activity?`<button class="btn btn-secondary btn-small" data-epic-more-activity data-epic-id="${m(t.id)}" data-skip="${n.activities.length}">Show older activity</button>`:""}`)}
            </div>

            <aside class="detail-sidebar">
                <div class="sidebar-section epic-page-goal">
                    <details open>
                        <summary><h4>Description</h4></summary>
                        ${t.description?`<div class="description-content markdown-body">${ni(t.description)}</div>`:'<p class="text-muted">No description.</p>'}
                    </details>
                </div>
                <div class="sidebar-section">
                    <h4>Properties</h4>
                    <div class="property-row">
                        <span class="property-label">Priority</span>
                        <span class="property-value-static">${kt(t.priority)} ${He(t.priority)}</span>
                    </div>
                    <div class="property-row">
                        <span class="property-label">Estimate</span>
                        <span class="property-value-static">${En(t.estimate,t.project_id)}</span>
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
                    ${(Z=d==null?void 0:d.sprints)!=null&&Z.length?`
                    <div class="property-row">
                        <span class="property-label">Points per sprint</span>
                        <span class="property-value-static epic-page-sprints" title="Points closed toward this goal in each recent sprint, oldest first">${Ib(d.sprints)}</span>
                    </div>`:""}
                    <div class="property-row">
                        <span class="property-label">Created</span>
                        <span class="property-value-static">${new Date(t.created_at).toLocaleDateString()}</span>
                    </div>
                </div>
            </aside>
        </div>
    `}function bL(e){e._epicPageHandler||(e._epicPageHandler=async t=>{var r;const n=e._epicState,i=t.target.closest("[data-epic-more-activity]");if(i&&n){i.disabled=!0;try{const l=await g.getEpicOverview(n.epic.id,{activitySkip:Number(i.dataset.skip)||0}),c=new Map([[n.epic.id,n.epic.identifier],...n.overview.tickets.map(d=>[d.id,d.identifier])]);(r=e.querySelector("#epic-activity-rows"))==null||r.insertAdjacentHTML("beforeend",Hb(l.activities,c)),l.more_activity?(i.dataset.skip=String((Number(i.dataset.skip)||0)+l.activities.length),i.disabled=!1):i.remove()}catch(l){i.disabled=!1,I("load activity",l)}return}const s=t.target.closest("[data-epic-sub-filter]");if(s){s.dataset.epicSubFilter!==yi&&(yi=s.dataset.epicSubFilter,xl(e));return}const o=t.target.closest('.issue-row[data-issue-type="epic"] .issue-title');if(o&&!(t.metaKey||t.ctrlKey||t.shiftKey||t.button===1)){t.preventDefault(),t.stopPropagation(),ra(o.dataset.issueId);return}if(t.target.closest("#epic-needs-you-rows"))return;const a=t.target.closest(".epic-page-doc");if(a){ke(a.dataset.documentId);return}},e.addEventListener("click",e._epicPageHandler),e.addEventListener("keydown",t=>{var i,s;if(t.key!=="Enter")return;const n=(s=(i=t.target).closest)==null?void 0:s.call(i,".epic-page-doc");n&&ke(n.dataset.documentId)}))}ne({"navigate-epic":(e,t)=>{ra(t.epicId)},"epic-open-as-ticket":(e,t)=>{ve(t.epicId)},"epic-follow-children":async(e,t)=>{try{await g.updateIssue(t.epicId,{status_follows_children:!0}),_("Status now follows its sub-issues"),await ra(t.epicId,!1)}catch(n){I("update epic",n)}}});function yL(e){let t=!1,n=null;return function(s){var a,r,l,c,d,p,f,h,v;if(s.metaKey||s.ctrlKey||s.altKey||s.isComposing)return;if(s.key==="Escape"&&((a=e.isInlineDropdownOpen)!=null&&a.call(e))){s.preventDefault(),e.closeInlineDropdowns();return}if(Qn(s.target)){s.key==="Escape"&&!s.defaultPrevented&&(e.isModalOpen()&&e.isModalDirty&&!e.isModalDirty()?(s.preventDefault(),e.closeModal()):s.target.blur());return}const o=e.isModalOpen();if(s.key==="Escape"){if(s.preventDefault(),o)if((r=e.isModalDirty)!=null&&r.call(e)){if(s.repeat)return;(l=e.confirmDiscardModal)!=null&&l.call(e)?e.closeModal():(c=e.focusModalField)==null||c.call(e)}else e.closeModal();else document.body.classList.contains("sidebar-open")&&e.closeSidebar?e.closeSidebar():e.leaveDetailView&&((d=e.isDetailViewActive)!=null&&d.call(e))&&e.isMenuOpen&&!e.isMenuOpen()?e.leaveDetailView():e.closeDropdowns();return}if(!o){if(s.key==="g"){t=!0,clearTimeout(n),n=setTimeout(()=>{t=!1},1e3);return}if(t){if(t=!1,clearTimeout(n),(p=e.isDetailViewActive)!=null&&p.call(e)&&["p","s","t","e","a","d"].includes(s.key))return;switch(s.key){case"i":e.navigateTo("issues");break;case"p":e.navigateTo("projects");break;case"s":e.navigateTo("sprints");break;case"d":e.navigateTo("documents");break;case"t":e.navigateTo("people");break;case"e":e.navigateTo("epics");break;case"r":e.navigateTo("rituals");break;case"w":e.navigateTo("inbox");break;case",":e.navigateTo("settings");break}return}switch(s.key){case"c":if((f=e.isDetailViewActive)!=null&&f.call(e))break;s.preventDefault(),e.showCreateIssueModal();break;case"m":s.preventDefault(),e.navigateTo("my-issues");break;case"i":s.preventDefault(),e.navigateTo("issues");break;case"b":s.preventDefault(),e.navigateTo("board");break;case"p":if((h=e.isDetailViewActive)!=null&&h.call(e))break;s.preventDefault(),(v=e.openProjectSwitcher)!=null&&v.call(e)||e.navigateTo("projects");break;case"?":s.preventDefault(),e.showKeyboardShortcutsHelp();break;case"/":s.preventDefault(),e.focusSearch();break}}}}function wL(e){return function(n){var i;if(n.metaKey||n.ctrlKey){if(n.key==="Enter"){if(e.isModalOpen()){const s=e.getModalForm();if(s)n.preventDefault(),s.dispatchEvent(new Event("submit",{cancelable:!0}));else{const o=e.getModalPrimaryBtn();o&&!o.disabled&&(n.preventDefault(),o.click())}}else{const s=(i=document.activeElement)==null?void 0:i.closest("form");s&&(n.preventDefault(),s.dispatchEvent(new Event("submit",{bubbles:!0,cancelable:!0})))}return}n.key==="k"&&(n.preventDefault(),e.isCommandPaletteOpen()?e.closeCommandPalette():e.isModalOpen()||e.openCommandPalette())}}}function gn(e,t,n=Wa){const i=document.querySelectorAll(n);i.length!==0&&(e=Math.max(0,Math.min(i.length-1,e)),i.forEach(s=>s.classList.remove("keyboard-selected")),t(e),i[e].classList.add("keyboard-selected"),i[e].scrollIntoView({block:"nearest",behavior:"smooth"}))}function Fb(){const e=document.querySelector(".main-content");e&&(e.hasAttribute("tabindex")||e.setAttribute("tabindex","-1"),e.focus({preventScroll:!0}))}function la(e){var n,i;return(i=(n=e.target).closest)!=null&&i.call(n,".sidebar-nav")?!e.metaKey&&!e.ctrlKey&&!e.altKey&&(e.key==="j"||e.key==="k")?(Fb(),!1):!0:!1}function $L(e){const t=Wa;function n(s){return s<0?null:document.querySelectorAll(t)[s]||null}function i(s,o,a,r){const l=n(o);if(!l)return;const c=l.dataset.issueId;if(!c||c.startsWith("temp-"))return;s.preventDefault(),s.stopImmediatePropagation();const d=l.querySelector(`.${r}`);d&&e.showInlineDropdown&&e.showInlineDropdown(s,a,c,d)}return function(o){var l,c,d,p,f;if(e.getCurrentView()!=="issues"||(l=e.isDetailViewActive)!=null&&l.call(e)||Qn(o.target)||la(o)||(o.key==="Enter"||o.key===" ")&&((d=(c=o.target).closest)!=null&&d.call(c,".issue-group-header"))||e.isModalOpen()||e.isCommandPaletteOpen()||(p=e.isInlineDropdownOpen)!=null&&p.call(e))return;["j","k","ArrowDown","ArrowUp"].includes(o.key)&&((f=e.beforeNavigate)==null||f.call(e));const a=document.querySelectorAll(t);if(a.length===0)return;const r=e.getSelectedIndex();switch(o.key){case"j":case"ArrowDown":o.preventDefault(),gn(r+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":o.preventDefault(),gn(r-1,e.setSelectedIndex,t);break;case"Enter":if(r>=0&&a[r]){o.preventDefault();const h=a[r].dataset.issueId;h&&!h.startsWith("temp-")&&e.viewIssue(h)}break;case"e":if(r>=0&&a[r]){o.preventDefault();const h=a[r].dataset.issueId;h&&!h.startsWith("temp-")&&e.showEditIssueModal(h)}break;case"s":i(o,r,"status","status-btn");break;case"p":i(o,r,"priority","priority-btn");break;case"a":i(o,r,"assignee","assignee-btn");break;case"Escape":r>=0&&(o.preventDefault(),a.forEach(h=>h.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function kL(e){const t="#documents-list .list-item, #documents-list .grid-item";return function(i){var a;if(e.getCurrentView()!=="documents"||(a=e.isDetailViewActive)!=null&&a.call(e)||Qn(i.target)||la(i)||e.isModalOpen()||e.isCommandPaletteOpen())return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex();switch(i.key){case"j":case"ArrowDown":i.preventDefault(),gn(o+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":i.preventDefault(),gn(o-1,e.setSelectedIndex,t);break;case"Enter":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.documentId;r&&e.viewDocument(r)}break;case"e":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.documentId;r&&e.showEditDocumentModal&&e.showEditDocumentModal(r)}break;case"Escape":o>=0&&(i.preventDefault(),s.forEach(r=>r.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function Hn(){return["issue-detail-view","epic-detail-view","document-detail-view","sprint-detail-view","channel-view","logbook-view"].some(e=>{const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")})}function _L(e){const t="#inbox-list .inbox-row";return function(i){var r,l,c,d,p,f;if(e.getCurrentView()!=="inbox"||(r=e.isDetailViewActive)!=null&&r.call(e)||Qn(i.target)||la(i)||e.isModalOpen()||e.isCommandPaletteOpen()||i.isComposing||(l=e.isInlineDropdownOpen)!=null&&l.call(e))return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex(),a=h=>{var w,y,k,$;const v=!!((y=(w=document.activeElement)==null?void 0:w.closest)!=null&&y.call(w,"#inbox-list"));if((k=e.collapseInboxExpand)==null||k.call(e),gn(o+h,e.setSelectedIndex,t),v){const E=document.querySelector(`${t}.keyboard-selected`);($=(E==null?void 0:E.querySelector(".inbox-row-toggle"))||E)==null||$.focus({preventScroll:!0})}};switch(i.key){case"j":case"ArrowDown":i.preventDefault(),a(1);break;case"k":case"ArrowUp":i.preventDefault(),a(-1);break;case"Enter":if((d=(c=i.target).closest)!=null&&d.call(c,"#inbox-list")&&i.target.closest('a[href], button, summary, [contenteditable]:not([contenteditable="false"])'))break;o>=0&&s[o]&&(i.preventDefault(),e.toggleInboxExpand(s[o]));break;case"e":o>=0&&s[o]&&e.archiveInboxEntry&&(i.preventDefault(),e.archiveInboxEntry(s[o]));break;case"Escape":if((p=e.isEscapeLayerAbove)!=null&&p.call(e))break;if((f=e.collapseInboxExpand)!=null&&f.call(e)){i.preventDefault(),i.stopImmediatePropagation();break}o>=0&&(i.preventDefault(),i.stopImmediatePropagation(),s.forEach(h=>h.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function EL(e){const t="#kanban-board .kanban-card";return function(i){var a;if(e.getCurrentView()!=="board"||(a=e.isDetailViewActive)!=null&&a.call(e)||Qn(i.target)||la(i)||e.isModalOpen()||e.isCommandPaletteOpen())return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex();switch(i.key){case"j":case"ArrowDown":i.preventDefault(),gn(o+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":i.preventDefault(),gn(o-1,e.setSelectedIndex,t);break;case"Enter":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.id;r&&e.viewIssue(r)}break;case"Escape":o>=0&&(i.preventDefault(),s.forEach(r=>r.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function xL(){const e=".sidebar-nav .nav-item";return function(n){const i=document.activeElement;if(!i||!i.classList.contains("nav-item"))return;const s=Array.from(document.querySelectorAll(e)),o=s.indexOf(i);if(o===-1)return;let a;switch(n.key){case"ArrowDown":a=s[Math.min(s.length-1,o+1)];break;case"ArrowUp":a=s[Math.max(0,o-1)];break;case"Home":a=s[0];break;case"End":a=s[s.length-1];break;default:return}a&&(n.preventDefault(),a.focus())}}function dp(e){const{view:t,selector:n,open:i}=e;return function(o){var l,c,d,p;if(e.getCurrentView()!==t||(l=e.isDetailViewActive)!=null&&l.call(e)||Qn(o.target)||la(o)||e.isModalOpen()||e.isCommandPaletteOpen()||(c=e.isInlineDropdownOpen)!=null&&c.call(e))return;const a=document.querySelectorAll(n);if(a.length===0)return;const r=e.getSelectedIndex();switch(o.key){case"j":case"ArrowDown":o.preventDefault(),gn(r+1,e.setSelectedIndex,n);break;case"k":case"ArrowUp":o.preventDefault(),gn(r-1,e.setSelectedIndex,n);break;case"Enter":if((p=(d=o.target).closest)!=null&&p.call(d,'button, a[href], [role="button"]'))break;r>=0&&a[r]&&(o.preventDefault(),i(a[r]));break;case"Escape":r>=0&&(o.preventDefault(),a.forEach(f=>f.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}const IL={document:{listLabel:"Document history",bodyField:"content",fetchList:e=>g.getDocumentRevisions(e),fetchOne:(e,t)=>g.getDocumentRevision(e,t)},issue:{listLabel:"Description history",bodyField:"description",fetchList:e=>g.getIssueDescriptionRevisions(e),fetchOne:(e,t)=>g.getIssueDescriptionRevision(e,t)}};let K=null,Fn=0;async function Ub(e,t){var o,a;const n=IL[e];if(!n){I("open revision history",new Error(`Unknown entity type: ${e}`));return}const i=++Fn;K=null;let s;try{s=await n.fetchList(t)}catch(r){I("load revision history",r);return}if(i===Fn){if(K={token:i,entityType:e,entityId:t,adapter:n,revisions:s,cache:new Map,mode:"view",viewVersion:((o=s[0])==null?void 0:o.version)??null,compareFromVersion:null,compareToVersion:null},K.viewVersion!=null)try{const r=await n.fetchOne(t,K.viewVersion);if(i!==Fn)return;K.cache.set(K.viewVersion,r)}catch(r){i===Fn&&I("load revision",r)}document.getElementById("modal-title").textContent=n.listLabel,(a=document.querySelector(".modal"))==null||a.classList.add("modal-wide"),Il(),z()}}function Il(){const e=document.getElementById("modal-content");if(!e||!K)return;if(K.revisions.length===0){e.innerHTML='<p class="text-muted">No revisions yet.</p>';return}const t=SL(),n=K.mode==="compare"?LL():TL();e.innerHTML=`
    <div class="revision-viewer">
      <aside class="revision-list">${t}</aside>
      <div class="revision-panel">${n}</div>
    </div>
  `}function SL(){const e=K.revisions.map(n=>{const i=K.mode==="view"?n.version===K.viewVersion:n.version===K.compareFromVersion||n.version===K.compareToVersion,s=K.mode==="compare"?n.version===K.compareFromVersion?' <span class="rev-tag">from</span>':n.version===K.compareToVersion?' <span class="rev-tag">to</span>':"":"";return`
      <button
        class="revision-list-item${i?" is-selected":""}"
        data-action="select-revision-version"
        data-version="${n.version}"
      >
        <div class="revision-version">v${n.version}${s}</div>
        <div class="revision-meta">
          <span class="revision-author">${u(n.author_name||"Unknown")} ${Ga(n.author)}</span>
          <span class="revision-time">${Ae(n.created_at)}</span>
        </div>
      </button>
    `}).join("");return`
    <div class="revision-list-header">
      <button class="btn btn-secondary btn-tiny" data-action="toggle-revision-compare">
        ${K.mode==="compare"?"Exit compare":"Compare versions"}
      </button>
    </div>
    <div class="revision-list-items">${e}</div>
  `}function TL(){const e=K.viewVersion;if(e==null)return'<p class="text-muted">Pick a version.</p>';const t=K.cache.get(e);if(!t)return'<p class="text-muted">Loading…</p>';const n=t.title?`<h3 class="revision-snapshot-title">${u(t.title)}</h3>`:"",i=t[K.adapter.bodyField]||"",s=i?`<div class="markdown-body">${yt(i)}</div>`:'<p class="text-muted">(empty)</p>';return`
    <div class="revision-panel-header">
      <div>
        <strong>v${t.version}</strong>
        <span class="text-muted"> &middot; ${u(t.author_name||"Unknown")} &middot; ${Ae(t.created_at)}</span>
      </div>
    </div>
    ${n}
    ${s}
  `}function LL(){const e=K.compareFromVersion,t=K.compareToVersion;if(e==null||t==null)return`
      <p class="text-muted">
        Pick two versions in the sidebar to compare.
        ${e!=null?`<br>From: v${e}`:""}
        ${t!=null?`<br>To: v${t}`:""}
      </p>
    `;const n=K.cache.get(e),i=K.cache.get(t);if(!n||!i)return'<p class="text-muted">Loading…</p>';const s=n[K.adapter.bodyField]||"",o=i[K.adapter.bodyField]||"",a=AL(s,o);let r="";return"title"in n&&n.title!==i.title&&(r=`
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
  `}function AL(e,t){const n=e.split(`
`),i=t.split(`
`),s=CL(n,i);return s.every(a=>a.type==="equal")?'<p class="text-muted">No changes.</p>':`<div class="revision-diff">${s.map(a=>a.type==="equal"?a.lines.map(r=>`<div class="diff-line diff-context">${u(r)||"&nbsp;"}</div>`).join(""):a.type==="add"?a.lines.map(r=>`<div class="diff-line diff-add">+ ${u(r)||"&nbsp;"}</div>`).join(""):a.type==="del"?a.lines.map(r=>`<div class="diff-line diff-del">- ${u(r)||"&nbsp;"}</div>`).join(""):"").join("")}</div>`}function CL(e,t){const n=e.length,i=t.length,s=Array(n+1).fill(null).map(()=>new Int32Array(i+1));for(let l=n-1;l>=0;l--)for(let c=i-1;c>=0;c--)e[l]===t[c]?s[l][c]=s[l+1][c+1]+1:s[l][c]=Math.max(s[l+1][c],s[l][c+1]);const o=[];let a=0,r=0;for(;a<n&&r<i;)e[a]===t[r]?(ca(o,"equal",e[a]),a++,r++):s[a+1][r]>=s[a][r+1]?(ca(o,"del",e[a]),a++):(ca(o,"add",t[r]),r++);for(;a<n;)ca(o,"del",e[a++]);for(;r<i;)ca(o,"add",t[r++]);return o}function ca(e,t,n){const i=e[e.length-1];i&&i.type===t?i.lines.push(n):e.push({type:t,lines:[n]})}async function BL(e){if(!K)return;const t=K.token,n=K;if(!n.cache.has(e))try{const i=await n.adapter.fetchOne(n.entityId,e);if(K!==n||Fn!==t)return;n.cache.set(e,i)}catch(i){K===n&&Fn===t&&I("load revision",i);return}n.mode==="view"?n.viewVersion=e:n.compareFromVersion==null?n.compareFromVersion=e:n.compareToVersion==null&&e!==n.compareFromVersion?e<n.compareFromVersion?(n.compareToVersion=n.compareFromVersion,n.compareFromVersion=e):n.compareToVersion=e:e<n.compareFromVersion?(n.compareToVersion=n.compareFromVersion,n.compareFromVersion=e):e!==n.compareFromVersion&&(n.compareToVersion=e),Il()}function DL(){if(!K)return;const e=K.token,t=K;if(t.mode==="view"){t.mode="compare";const n=t.viewVersion,i=t.revisions.findIndex(a=>a.version===n);if(i>=0&&i+1<t.revisions.length){const a=t.revisions[i+1].version;t.compareFromVersion=a,t.compareToVersion=n}else t.compareFromVersion=n,t.compareToVersion=null;let s=null;const o=[t.compareFromVersion,t.compareToVersion].filter(a=>a!=null&&!t.cache.has(a));Promise.all(o.map(a=>t.adapter.fetchOne(t.entityId,a).then(r=>{K===t&&Fn===e&&t.cache.set(a,r)}).catch(r=>{s||(s=r)}))).then(()=>{K!==t||Fn!==e||(s&&I("load revisions to compare",s),Il())})}else t.mode="view",t.compareFromVersion=null,t.compareToVersion=null;Il()}ne({"show-document-revisions":(e,t)=>{Ub("document",t.documentId)},"show-issue-description-revisions":(e,t)=>{Ub("issue",t.issueId)},"select-revision-version":(e,t)=>{BL(Number(t.version))},"toggle-revision-compare":()=>{DL()},"close-revision-viewer":()=>{K=null,F()}});function Sl(e){return pt().find(t=>t.id===(e==null?void 0:e.user_id))||null}function Gb(e){if(!e)return"Team-wide";const t=le().find(n=>n.id===e);return t?`Project ${t.key}`:"One project"}function zb(e,t=J()){return!(e!=null&&e.is_agent)||!t||!Sl(e)?!1:e.owner_id===t.id||gs()}function Vb(e){const t=Sl(e);return t?!!t.can_register:(e==null?void 0:e.kind)==="service"}function ML(e,t){var n,i;return((n=pt().find(s=>s.id===e))==null?void 0:n.name)||((i=t.find(s=>s.user_id===e))==null?void 0:i.name)}function vn(e,t){return`<dt>${u(e)}</dt><dd>${t}</dd>`}function Tl(e,t){return e?`<a href="/people/${m(e)}" data-action="view-person" data-user-id="${m(e)}">${u(t||"Unknown")}</a>`:u(t||"Unknown")}function RL(e,t=[]){if(!(e!=null&&e.is_agent))return"";const n=Sl(e);if(!n)return`
        <section class="agent-profile-section">
            <div class="section-header"><h3>Access</h3></div>
            <dl class="agent-access">
                ${vn("Scope","A guest from another team, with a membership here")}
                ${vn("Owner",Tl(e.owner_id,e.owner_name))}
            </dl>
        </section>`;const i=(n.kind||e.kind)==="session",s=Vb(e),o=[vn("Scope",u(Gb(n.agent_project_id??e.project_id))),vn("Owner",Tl(e.owner_id||n.parent_user_id,e.owner_name||n.parent_user_name))];if(n.is_active===!1&&o.push(vn("Status","Deactivated: its keys no longer sign in")),i){const f=n.registered_by_id;o.push(vn("Registered by",f?Tl(f,ML(f,t)):"A registrar")),o.push(vn("Last used",n.last_used_at?u(Be(n.last_used_at)):"Never"))}else o.push(vn("Registrar",s?"Yes: registers one identity per session and cannot write as itself":"No"));if(s){const f=pt().filter(h=>h.registered_by_id===e.user_id&&h.is_active!==!1);o.push(vn("Sessions registered",f.length?f.map(h=>Tl(h.id,h.name)).join(", "):"None active"))}const a=zb(e),r=m(e.user_id),l=m(e.name||"Agent"),c=n.is_active!==!1,d=a?`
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
    `}let Kb=0;async function Ll(e){var r;if(((r=document.getElementById("agent-credentials"))==null?void 0:r.dataset.agentId)!==e)return;const t=++Kb;let n,i;try{[n,i]=await Promise.all([g.getAgentKeys(e),g.getConnections().catch(()=>[])])}catch(l){n=null,console.error("Failed to load agent credentials:",l)}if(t!==Kb)return;const s=document.getElementById("agent-credentials");if(!s||s.dataset.agentId!==e)return;if(s.removeAttribute("aria-busy"),n===null){s.innerHTML='<p class="person-bio-empty">Couldn’t load its keys.</p>';return}const o=(i||[]).filter(l=>{var c;return l.acts_as!=="person"&&((c=l.agent)==null?void 0:c.id)===e}),a=n.filter(l=>l.is_active);if(!a.length&&!o.length){s.innerHTML='<p class="person-bio-empty">No active keys or connected apps.</p>';return}s.innerHTML=[...a.map(l=>`
            <div class="list-row-2line">
                <div class="list-row-main">
                    <div class="list-row-title">API key <code>${u(l.key_prefix||"")}…</code>${l.name?` · ${u(l.name)}`:""}</div>
                    <div class="list-row-sub">Created ${u(Be(l.created_at))}${l.owner_name?` by ${u(l.owner_name)}`:""} · ${l.last_used_at?`last used ${u(Be(l.last_used_at))}`:"never used"}</div>
                </div>
                <div class="list-row-right">
                    <button class="btn btn-danger-outline btn-small" data-action="revoke-agent-key" data-key-id="${m(l.id)}" data-agent-id="${m(e)}">Revoke</button>
                </div>
            </div>`),...o.map(l=>{var d;const c=((d=l.client)==null?void 0:d.name)||"An app";return`
            <div class="list-row-2line">
                <div class="list-row-main">
                    <div class="list-row-title">Connected app: ${u(c)}</div>
                    <div class="list-row-sub">Acts as this agent · connected ${u(Be(l.created_at))}${l.last_used_at?` · last used ${u(Be(l.last_used_at))}`:""}</div>
                </div>
                <div class="list-row-right">
                    <button class="btn btn-danger-outline btn-small" data-action="revoke-agent-connection" data-connection-id="${m(l.id)}" data-connection-name="${m(c)}" data-agent-id="${m(e)}">Disconnect</button>
                </div>
            </div>`})].join("")}async function jL(e,t){if(confirm("Revoke this key? Anything signing in with it stops working at once."))try{await g.revokeApiKey(e),Ll(t)}catch(n){I("revoke the key",n)}}const Al={bio:4e3,pronouns:40,tagline:120,name:255};let Me=[],da=null,Wb=new Map,up=!1,Cl=0,ua=null,Is=null,pa=null,Bl=!1,pp=0,mp={teamId:null,role:null};function PL(){return Me}async function Yb(e,t){const n=await g.getTeamRoster(e,{includeIdle:t}),i=J(),s=Array.isArray(n)?n.find(o=>o.user_id===(i==null?void 0:i.id)):null;return mp={teamId:e,role:(s==null?void 0:s.role)??null},n}function qL(e,t){!t||da!==e||(Me=Me.map(n=>n.user_id===t.user_id?t:n))}function NL(){return Array(4).fill(0).map(()=>`
        <div class="list-row-2line person-row-skeleton">
            <div class="skeleton skeleton-title"></div>
        </div>
    `).join("")}async function OL(e){try{const t=await g.getTeamIssues(e,{status:["in_progress"],sort_by:"updated",order:"desc",limit:200}),n=new Map;for(const i of t||[])i.assignee_id&&(n.has(i.assignee_id)||n.set(i.assignee_id,[]),n.get(i.assignee_id).push(i));return n}catch(t){return console.error("Failed to load what the team is working on:",t),new Map}}async function Dl(){const e=A();if(!e)return;const t=++Cl,n=up,i=document.getElementById("people-list");i&&(i.innerHTML=NL(),i.setAttribute("aria-busy","true"));const s=document.getElementById("people-show-idle");s&&(s.checked=up),Cv().then(()=>{t===Cl&&(gs()?ul():Bv(),da===e.id&&Ss())});try{const[o,a]=await Promise.all([Yb(e.id,n),OL(e.id)]);if(t!==Cl)return;Me=o,da=e.id,Wb=a,Ss()}catch(o){if(t!==Cl)return;i==null||i.removeAttribute("aria-busy"),i&&(i.innerHTML=Y({icon:W.team,heading:"Couldn't load the roster",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-people"},variant:"error"})),I("load the roster",o)}}function Ml(e){if(!e.is_agent){const i=e.role||"member";return i.charAt(0).toUpperCase()+i.slice(1)}const n=[e.kind==="session"?"Session":e.kind==="service"?"Registrar":"Agent"];return e.owner_name&&n.push(`of ${e.owner_name}`),e.idle&&n.push("· idle"),n.join(" ")}function HL(e){const t=Wb.get(e.user_id)||[];if(t.length){const[n]=t,i=t.length>1?` and ${t.length-1} more`:"";return`<span class="status-dot status-dot-in_progress" aria-hidden="true"></span>Working on ${u(n.identifier)} ${u(n.title)}${i}`}return e.is_agent?`${e.owner_name?`Agent of ${u(e.owner_name)}`:"Agent"}${e.idle?" · idle":""}`:e.tagline?u(e.tagline):u(Ml(e))}function FL(e){const t=m(e.user_id),n=e.mention_handle?` <span class="person-row-handle">@${u(e.mention_handle)}</span>`:"",i=[];return e.is_agent?(i.push(`<span class="badge badge-neutral">${u(Gb(e.project_id))}</span>`),Vb(e)?i.push('<span class="badge badge-accent">Registrar</span>'):e.kind==="session"&&i.push('<span class="badge badge-neutral">Session</span>')):e.role&&e.role!=="member"&&i.push(`<span class="badge badge-neutral">${u(Ml(e))}</span>`),`
        <a class="list-row-2line person-row${e.idle?" person-row-idle":""}"
           href="/people/${t}" data-action="view-person" data-user-id="${t}">
            <span class="person-row-avatar" aria-hidden="true">${vt(e,`avatar person-avatar${e.is_agent?" person-avatar-agent":""}`)}</span>
            <span class="list-row-main">
                <span class="list-row-title">${u(e.name)}${n}</span>
                <span class="list-row-sub">${HL(e)}</span>
            </span>
            <span class="list-row-right">${i.join("")}</span>
        </a>
    `}function Qb(e,t,n,i=""){return`
        <div class="section-header people-section-header">
            <h3>${e} <span class="section-count">${t.length}</span></h3>${i}
        </div>
        <div class="people-rows">${t.map(FL).join("")||`<p class="people-empty">${n}</p>`}</div>
    `}function Ss(){const e=document.getElementById("people-list");if(!e)return;e.removeAttribute("aria-busy");const t=Me.filter(o=>!o.is_agent),n=Me.filter(o=>o.is_agent),i=J(),s=i?`<button class="btn btn-secondary btn-small" data-action="edit-profile" data-user-id="${m(i.id)}">Edit your profile</button>`:"";e.innerHTML=Qb("Humans",t,"No one yet.",s)+Qb("Agents",n,"No agents yet.")+UL()}function UL(){var s;if(!gs())return"";const e=new Set(Me.map(o=>o.user_id)),t=new Set(pt().map(o=>o.id)),n=(s=J())==null?void 0:s.id,i=Et().filter(o=>!e.has(o.user_id)&&!t.has(o.user_id));return i.length?`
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
    `:""}function GL(e){return{user_id:e.id,name:e.name,avatar_url:e.avatar_url,pronouns:e.pronouns,tagline:e.tagline,bio:e.bio,mention_handle:null,is_agent:!0,role:null,kind:e.kind,owner_id:e.parent_user_id,owner_name:e.parent_user_name,project_id:e.agent_project_id,idle:!!e.idle,joined_at:e.created_at}}function zL(e){var i,s,o;const t=(i=A())==null?void 0:i.id;if(!t||!e)return!1;let n=null;return e.id===((s=J())==null?void 0:s.id)&&mp.teamId===t?n=mp.role:da===t&&(n=((o=Me.find(a=>a.user_id===e.id))==null?void 0:o.role)??null),n==="admin"||n==="owner"}function Zb(e,t=J()){return!e||!t?!1:e.user_id===t.id?!0:!!e.is_agent&&(e.owner_id===t.id||zL(t))}async function Xb(e,t,{fresh:n=!1}={}){if(!n&&da===e){const o=Me.find(a=>a.user_id===t);if(o)return o}const s=(await Yb(e,!0)).find(o=>o.user_id===t)||null;return qL(e,s),s}let Jb=0,ma=null;async function Ts(e,t=!0){var r;t&&ut(),ir();const n=++Jb,i=A();if(!i)return;const s=window.location.pathname,o=()=>{var l;return n!==Jb||((l=A())==null?void 0:l.id)!==i.id||window.location.pathname!==s};let a;try{a=await Xb(i.id,e)}catch(l){if(o())return;I("load this profile",l),t||history.replaceState({view:"people"},"","/people"),O("people",t);return}if(!o()){if(!a){const l=pt().find(c=>c.id===e);l&&(a=GL(l))}if(!a){_("Not on this team’s roster","error"),t||history.replaceState({view:"people"},"","/people"),O("people",t);return}t&&history.pushState({personId:e,view:"people"},"",`/people/${encodeURIComponent(e)}`),Wn("people"),co("people"),fp(a),window.scrollTo(0,0),(r=document.querySelector("#person-detail-view .person-profile-name"))==null||r.focus({preventScroll:!0})}}function VL(){let e=document.getElementById("person-detail-view");return e||(e=document.createElement("div"),e.id="person-detail-view",e.className="view",document.querySelector(".main-content").appendChild(e)),e}function fp(e,{withIssues:t=!0}={}){var l;document.querySelectorAll(".view").forEach(c=>c.classList.add("hidden"));const n=VL();n.classList.remove("hidden"),n.dataset.userId=e.user_id,ma=e;const i=m(e.user_id),s=Zb(e),o=e.user_id===((l=J())==null?void 0:l.id),a=e.bio?`<div class="person-bio markdown-body">${ni(e.bio)}</div>`:`<p class="person-bio-empty">${o?"You haven’t written a bio yet.":"No bio yet."}</p>`,r=e.joined_at?`<span>Joined ${u(new Date(e.joined_at).toLocaleDateString())}</span>`:"";n.innerHTML=`
        <div class="view-header">
            <a href="/people" class="person-back" data-action="back-to-roster">← Roster</a>
            <div class="view-actions">
                <a class="btn btn-secondary" href="/people/${encodeURIComponent(e.user_id)}/logbook" data-action="open-logbook" data-user-id="${i}">Logbook</a>
                ${s?`<button class="btn btn-primary" data-action="edit-profile" data-user-id="${i}">${o?"Edit your profile":"Edit profile"}</button>`:""}
            </div>
        </div>
        <div class="person-profile">
            ${vt(e,"avatar person-avatar-large")}
            <div class="person-profile-body">
                <h2 class="person-profile-name" tabindex="-1">${u(e.name)}${e.pronouns?`<span class="person-pronouns">${u(e.pronouns)}</span>`:""}</h2>
                ${e.mention_handle?`<div class="person-handle">@${u(e.mention_handle)}</div>`:""}
                ${e.tagline?`<div class="person-tagline">${u(e.tagline)}</div>`:""}
                <div class="person-role">${u(Ml(e))}${r?" · ":""}${r}</div>
            </div>
        </div>
        ${a}
        <div class="person-sections">
            <section class="person-work">
                <div class="section-header"><h3>Working on</h3></div>
                <div id="person-issues" class="person-issues"><div class="skeleton skeleton-title"></div></div>
            </section>
            ${e.is_agent?RL(e,Me):""}
            ${!e.is_agent||!Sl(e)?KL(e):""}
        </div>
    `,t&&QL(e.user_id),zb(e)&&Ll(e.user_id)}function KL(e){var i;if(!gs())return"";const t=Et().find(s=>s.user_id===e.user_id);if(!t)return"";const n=e.user_id!==((i=J())==null?void 0:i.id)&&t.role!=="owner";return`
        <section class="agent-profile-section">
            <div class="section-header"><h3>Membership</h3></div>
            <dl class="agent-access">
                <dt>Role</dt><dd>${u(Ml(e))}</dd>
                ${t.user_email?`<dt>Email</dt><dd>${u(t.user_email)}</dd>`:""}
            </dl>
            ${n?`<div class="agent-profile-actions"><button class="btn btn-danger-outline" data-action="remove-member" data-user-id="${m(e.user_id)}">Remove from team</button></div>`:""}
        </section>
    `}function Rl(){const e=document.getElementById("people-view");return!!e&&!e.classList.contains("hidden")}function WL(e){const{agentId:t,deleted:n,created:i,credentials:s}=e.detail||{};if(s){Ll(t);return}if(n){Me=Me.filter(o=>o.user_id!==t),fa(t)?O("people"):Rl()&&Ss();return}if(i){Rl()&&Dl();return}fa(t)&&ma?fp(ma):Rl()&&Ss()}function YL(e){const{userId:t}=e.detail||{};Me=Me.filter(n=>n.user_id!==t),fa(t)?O("people"):Rl()&&Ss()}typeof window<"u"&&(window.addEventListener("chaotic:agent-changed",WL),window.addEventListener("chaotic:member-removed",YL));const ey=["in_progress","in_review","todo"];let ty=0;async function QL(e){const t=A();if(!t)return;const n=++ty;let i;try{i=await g.getTeamIssues(t.id,{assignee_id:e,status:ey,sort_by:"status",order:"asc",limit:20})}catch(a){i=null,console.error("Failed to load their issues:",a)}if(n!==ty)return;const s=document.getElementById("person-issues");if(!s)return;if(i===null){s.innerHTML='<p class="person-bio-empty">Couldn’t load their issues.</p>';return}if(!i.length){s.innerHTML='<p class="person-bio-empty">Nothing open assigned.</p>';return}const o=a=>ey.indexOf(a.status);s.innerHTML=[...i].sort((a,r)=>o(a)-o(r)).map(a=>`
        <a class="person-issue" href="/issue/${encodeURIComponent(a.identifier)}" data-action="person-open-issue" data-identifier="${m(a.identifier)}">
            <span class="person-issue-id">${u(a.identifier)}</span>
            <span class="person-issue-title">${u(a.title)}</span>
            <span class="person-issue-status">${u(String(a.status).replace("_"," "))}</span>
        </a>
    `).join("")}const hp=["name","avatar_url","pronouns","tagline","bio"];function ZL(e){const t=(n,i)=>{const s=String(i??"").replace(/\r\n?/g,`
`);return n==="bio"&&s.startsWith(`
`)?s.slice(1):s};return Object.fromEntries(hp.map(n=>[n,t(n,e==null?void 0:e[n])]))}let gp=0;async function XL(e){var l;const t=J(),n=A();if(!t||!n)return;const i=++gp,s=window.location.pathname;let o;try{o=await Xb(n.id,e,{fresh:!0})}catch(c){i===gp&&I("load this profile",c);return}if(i!==gp||window.location.pathname!==s||((l=A())==null?void 0:l.id)!==n.id||(!o&&e===t.id&&(o={...t,user_id:t.id}),!o||!Zb(o,t)))return;ua=e,pa=o,Is=ZL(o),pp++;const a=e===t.id,r=c=>m(c||"");document.getElementById("modal-title").textContent=a?"Edit your profile":`Edit ${o.name}`,document.getElementById("modal-content").innerHTML=`
        <form data-action="save-profile">
            <div class="form-group">
                <label for="profile-name">Name</label>
                <input type="text" id="profile-name" value="${r(o.name)}" maxlength="${Al.name}" required>
            </div>
            <div class="form-group">
                <label for="profile-avatar">Avatar</label>
                <input type="text" id="profile-avatar" value="${r(o.avatar_url)}" placeholder="An emoji, or an https image URL">
            </div>
            <div class="form-group">
                <label for="profile-photo">Photo</label>
                <div class="profile-photo-row">
                    <input type="file" id="profile-photo" accept="image/png,image/jpeg,image/webp,image/gif" data-action="pick-profile-photo"${ha?" disabled":""}>
                    <button type="button" class="btn btn-secondary btn-small${kc.test(o.avatar_url||"")?"":" hidden"}" id="profile-photo-remove" data-action="remove-profile-photo"${ha?" disabled":""}>Remove photo</button>
                </div>
                <p class="form-help">Uploads at once, cropped square and resized to ${sy}px.</p>
            </div>
            <div class="form-group">
                <label for="profile-pronouns">Pronouns</label>
                <input type="text" id="profile-pronouns" value="${r(o.pronouns)}" maxlength="${Al.pronouns}" placeholder="e.g. they/them">
            </div>
            <div class="form-group">
                <label for="profile-tagline">Tagline</label>
                <input type="text" id="profile-tagline" value="${r(o.tagline)}" maxlength="${Al.tagline}" placeholder="One line under your name">
            </div>
            <div class="form-group">
                <label for="profile-bio">Bio</label>
                <textarea id="profile-bio" rows="8" maxlength="${Al.bio}" placeholder="Markdown: who you are, what you work on, how to work with you">${u(o.bio||"")}</textarea>
                <p class="form-help">Leave a field blank to clear it.</p>
            </div>
            <button type="submit" class="btn btn-primary"${Bl?" disabled":""}>Save</button>
        </form>
    `,z()}function JL(e,t=null){const n=o=>{var a;return((a=e.querySelector(`#${o}`))==null?void 0:a.value)??""},i={name:n("profile-name"),avatar_url:n("profile-avatar").trim(),pronouns:n("profile-pronouns"),tagline:n("profile-tagline"),bio:n("profile-bio")},s={};for(const o of hp){const a=t?String(t[o]??""):null;(o==="avatar_url"?i[o]===(a==null?void 0:a.trim()):i[o]===a)||(s[o]=o==="avatar_url"?i[o]||null:i[o])}return s}function ny(e){var i;const t=window.scrollY,n=document.getElementById("person-issues");fp(e,{withIssues:!1}),n&&((i=document.getElementById("person-issues"))==null||i.replaceWith(n)),window.scrollTo(0,t)}function fa(e){const t=document.getElementById("person-detail-view");return!!t&&!t.classList.contains("hidden")&&t.dataset.userId===e}function iy(){ua=null,Is=null,pa=null,F()}async function eA(e){e.preventDefault();const t=ua;if(!t||Bl)return;const n=e.target.closest("form")||e.target,i=JL(n,Is);if(!Object.keys(i).length){iy();return}const s=J(),o=t===(s==null?void 0:s.id),a=pa,r=pp,l=n.querySelector('button[type="submit"]');Bl=!0,l&&(l.disabled=!0);try{const c=o?await g.updateMe(i):await g.updateAgent(t,i),d=Object.fromEntries(hp.map(p=>[p,(c==null?void 0:c[p])??null]));Me=Me.map(p=>p.user_id===t?{...p,...d}:p),o&&(qt({...s,...d}),hl()),r===pp&&iy(),_("Profile saved","success"),fa(t)?ny({...a,...d}):Ss()}catch(c){I("save the profile",c)}finally{Bl=!1,l&&(l.disabled=!1);const c=document.querySelector('#modal-content form[data-action="save-profile"] button[type="submit"]');c&&(c.disabled=!1)}}const sy=256;async function tA(e,t=sy){var l;const n=await createImageBitmap(e),i=Math.min(n.width,n.height),s=document.createElement("canvas");s.width=t,s.height=t,s.getContext("2d").drawImage(n,(n.width-i)/2,(n.height-i)/2,i,i,0,0,t,t),(l=n.close)==null||l.call(n);const o=c=>new Promise(d=>s.toBlob(d,c,.9)),a=await o("image/webp");let r=a&&a.type==="image/webp"?a:null;if(!r){const c=s.getContext("2d");c.globalCompositeOperation="destination-over",c.fillStyle="#fff",c.fillRect(0,0,t,t),r=await o("image/jpeg")}if(!r)throw new Error("This browser could not convert the picture. Try a PNG or JPEG file.");return r}let ha=!1;function oy(e){for(const t of["profile-photo","profile-photo-remove"]){const n=document.getElementById(t);n&&(n.disabled=e)}}function nA(e,t){var s;if(!e||!t||t.id&&t.id!==e)return;const n=t.avatar_url??null;Me=Me.map(o=>o.user_id===e?{...o,avatar_url:n}:o);const i=J();if(i&&i.id===e&&(qt({...i,avatar_url:n}),hl()),ua===e&&Is){const o=document.getElementById("profile-avatar");o&&(o.value=n||""),Is={...Is,avatar_url:n||""},pa={...pa,avatar_url:n},(s=document.getElementById("profile-photo-remove"))==null||s.classList.toggle("hidden",!kc.test(n||""))}ma&&fa(e)&&ny({...ma,avatar_url:n})}function ay(){const e=J(),t=ua||(e==null?void 0:e.id);return t?{userId:t,self:t===(e==null?void 0:e.id)}:null}async function ry(e,t,n,i){if(!(ha||!e)){ha=!0,oy(!0);try{nA(e.userId,await t()),_(n,"success")}catch(s){I(i,s)}finally{ha=!1,oy(!1)}}}async function iA(e,t=tA){var s;const n=(s=e.files)==null?void 0:s[0];if(!n)return;const i=ay();try{await ry(i,async()=>{const o=await t(n);return i.self?g.uploadAvatar(o):g.uploadAgentAvatar(i.userId,o)},"Photo uploaded","upload the photo")}finally{e.value=""}}function sA(){const e=ay();return ry(e,()=>e.self?g.deleteAvatar():g.deleteAgentAvatar(e.userId),"Photo removed","remove the photo")}function vp(e){return e.metaKey||e.ctrlKey||e.shiftKey||e.button===1}ne({"view-person":(e,t)=>{e.type!=="click"||vp(e)||(e.preventDefault(),Ts(t.userId))},"edit-profile":(e,t)=>{e.type==="click"&&(e.preventDefault(),XL(t.userId))},"view-my-profile":e=>{var n;if(e.type!=="click")return;e.preventDefault(),(n=document.getElementById("user-dropdown"))==null||n.classList.add("hidden");const t=J();t&&Ts(t.id)},"pick-profile-photo":(e,t,n)=>{e.type==="change"&&iA(n)},"remove-profile-photo":e=>{e.type==="click"&&sA()},"save-profile":e=>{eA(e)},"retry-load-people":e=>{e.type==="click"&&Dl()},"person-open-issue":(e,t)=>{e.type!=="click"||vp(e)||(e.preventDefault(),sr(t.identifier))},"revoke-agent-key":(e,t)=>{e.type==="click"&&jL(t.keyId,t.agentId)},"revoke-agent-connection":async(e,t)=>{e.type==="click"&&(await db(t.connectionId,t.connectionName),Ll(t.agentId))},"back-to-roster":e=>{e.type!=="click"||vp(e)||(e.preventDefault(),O("people"))},"toggle-people-idle":(e,t,n)=>{e.type==="change"&&(up=!!n.checked,Dl())}});const oA=[{key:"backlog",label:"Backlog"},{key:"todo",label:"Todo"},{key:"in_progress",label:"In Progress"},{key:"in_review",label:"In Review"},{key:"done",label:"Done"}];let Mt=[],jl=null,Pl=null,bp=0;bt(e=>{e==="currentProject"&&C()==="board"&&ga()});async function ga({fromMemory:e=!1}={}){za(-1);const t=++bp,n=Q();if(!n){const a=document.getElementById("kanban-board");a&&(a.innerHTML=le().length===0?Y({icon:W.projects,heading:"No projects yet",description:"Create a project first to add a board",cta:{label:"Create project",action:"showCreateProjectModal"}}):Y({icon:W.board,heading:"Select a project",description:"Board shows one project at a time. Pick one in the sidebar switcher, or press P."}));return}const i=document.getElementById("kanban-board"),s=id(),o=e?fr("board",s):void 0;o?(Mt=o,jl=s,C()==="board"&&Nt(Mt),Ls()):i&&(i.innerHTML=Array(4).fill(0).map(()=>`
            <div class="kanban-column" style="opacity: 0.5;">
                <div class="kanban-column-header">
                    <div class="skeleton skeleton-title" style="width: 80px;"></div>
                </div>
                <div class="skeleton" style="height: 60px; border-radius: 6px; margin-bottom: 8px;"></div>
                <div class="skeleton" style="height: 60px; border-radius: 6px;"></div>
            </div>
        `).join(""));try{const a=await g.getIssues({project_id:n});if(t!==bp)return;const r=o&&hr(Mt,a);Mt=a,jl=s,Oi("board",s,a),C()==="board"&&Nt(Mt),r||Ls()}catch(a){if(t!==bp)return;i&&(i.innerHTML=Y({icon:W.issues,heading:"Failed to load board",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-board"},variant:"error"})),I("load board",a)}}const yp=j$(()=>ga(),200);function Ls(){var n;const e=document.getElementById("kanban-board");if(!e)return;const t=(n=e.querySelector(".kanban-card.keyboard-selected"))==null?void 0:n.dataset.id;jl&&Oi("board",jl,Mt),e.innerHTML=oA.map(i=>{const s=Mt.filter(o=>o.status===i.key);return`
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
                    `:s.map(aA).join("")}
                </div>
            </div>
        `}).join(""),rA(t)}function aA(e){const t=e.assignee_id?Ft(e.assignee_id):null,n=t?Lt(t):null,i=e.estimate!=null?En(e.estimate,e.project_id):"",s=er(e.estimate,e.project_id),o=(e.labels||[]).slice(0,2);return`
        <div class="kanban-card" draggable="true" data-action="board-card" data-id="${m(e.id)}" data-identifier="${m(e.identifier)}">
            <div class="kanban-card-top">
                <span class="kanban-card-identifier">${u(e.identifier)}</span>
                ${n?`<span class="kanban-card-assignee" title="${m(n)}">${vt(t,"avatar-small")}</span>`:""}
            </div>
            <div class="kanban-card-title">${u(e.title)}</div>
            <div class="kanban-card-meta">
                <span class="kanban-card-priority" title="Priority: ${m(He(e.priority))}">${kt(e.priority)}</span>
                ${i?`<span class="estimate-badge${s?" out-of-scale":""}"${s?' title="Estimate outside current scale"':""}>${u(i)}</span>`:""}
                ${o.map(a=>`<span class="issue-label" title="${m(a.name)}" style="background: ${re(a.color)}20; color: ${re(a.color)}">${u(a.name)}</span>`).join("")}
            </div>
        </div>
    `}function rA(e){const t=nf();if(t<0)return;const n=document.querySelectorAll("#kanban-board .kanban-card");if(n.length===0){za(-1);return}let i=e?Array.prototype.findIndex.call(n,s=>s.dataset.id===e):-1;i<0&&(i=Math.min(t,n.length-1)),za(i),n[i].classList.add("keyboard-selected")}function lA(e,t){e.dataTransfer.setData("text/plain",t.dataset.id),Pl=t.dataset.id,t.classList.add("dragging")}function cA(e,t){t.classList.remove("dragging"),Pl=null}function ly(e){const t=Mt.find(n=>n.id===Pl);return!!t&&t.status===e}function dA(e,t){e.preventDefault(),!ly(t.dataset.status)&&t.classList.add("drag-over")}function uA(e,t){t.classList.remove("drag-over")}function pA(e,t){e.preventDefault();const n=Mt.find(i=>i.id===t.dataset.id);n&&ly(n.status)||t.classList.add("drag-over")}function mA(e,t){t.classList.remove("drag-over")}async function fA(e,t){e.preventDefault(),t.classList.remove("drag-over");const n=e.dataTransfer.getData("text/plain"),i=t.dataset.status,s=Mt.find(a=>a.id===n);if(!s)return;const o=s.status;if(o!==i){s.status=i,Ls();try{const a=await g.updateIssue(n,{status:i});_("Status updated","success"),To(a)}catch(a){s.status=o,Ls(),I("update status",a)}}}async function hA(e,t){e.preventDefault(),t.classList.remove("drag-over");const n=Pl||e.dataTransfer.getData("text/plain"),i=t.dataset.id;if(!n||!i||n===i)return;const s=t.closest(".kanban-column"),o=s==null?void 0:s.dataset.status;if(!o)return;const a=Mt.find(l=>l.id===n);if(!a)return;const r=a.status;if(r!==o){a.status=o,Ls();try{const l=await g.updateIssue(n,{status:o});_("Status updated","success"),To(l)}catch(l){a.status=r,Ls(),I("update status",l)}}}ne({"board-card":(e,t,n)=>{e.type==="click"?e.metaKey||e.ctrlKey||e.shiftKey||e.button===1?window.open(`/issue/${encodeURIComponent(t.identifier)}`,"_blank"):(e.preventDefault(),ve(t.id)):e.type==="dragstart"?lA(e,n):e.type==="dragend"?cA(e,n):e.type==="dragover"?pA(e,n):e.type==="dragleave"?mA(e,n):e.type==="drop"&&hA(e,n)},"board-column":(e,t,n)=>{e.type==="dragover"?dA(e,n):e.type==="dragleave"?uA(e,n):e.type==="drop"&&fA(e,n)},"retry-load-board":()=>ga()});const As=1e3,gA=200,vA=300*1e3,bA=80,yA=new Set(["created","status_changed","assigned","unassigned","updated","closed","reopened"]),wA=new Set(["status","assignee_id","priority","sprint_id","estimate","parent_id",null,void 0,""]),$A=8;let D=null,cy=!1,wp=0;function kA(){wp++}function wi(e,t){return`/${e}/${encodeURIComponent(t)}/chat`}function $i(e){let t=0;for(const n of String(e||""))t=t*31+n.charCodeAt(0)>>>0;return t%$A}function _A(){let e=document.getElementById("channel-view");return e||(e=document.createElement("div"),e.id="channel-view",e.className="view hidden",document.querySelector(".main-content").appendChild(e)),e}function va(){const e=document.getElementById("channel-view");return!!(D&&e&&!e.classList.contains("hidden"))}async function dy(e,t){const n=[];for(let i=0;;i+=As){const s=e==="issue"?await g.getCommentsPage(t,{skip:i,limit:As}):await g.getDocumentCommentsPage(t,{skip:i,limit:As});if(n.push(...s||[]),!s||s.length<As)return n}}async function $p(e,t){if(e!=="issue")return[];try{return(await g.getActivities(t,0,gA)||[]).filter(i=>i.activity_type!=="commented"&&yA.has(i.activity_type)&&wA.has(i.field_name)).reverse()}catch{return[]}}async function ba(e,t,{push:n=!0}={}){n&&ut(),ir();const i=++wp,s=()=>i!==wp;let o;try{if(e==="issue"){const l=await g.getIssueByIdentifier(t);o={id:l.id,key:l.identifier,title:l.title,projectId:l.project_id,status:l.status}}else{const l=await g.getDocument(t);o={id:l.id,key:null,title:l.title,projectId:l.project_id||null,status:null}}const[a,r]=await Promise.all([dy(e,o.id),$p(e,o.id)]);o.comments=a,o.events=r}catch(a){return s()||(I(`open this ${e==="issue"?"ticket":"document"}'s chat`,a),n||(history.replaceState({view:"my-issues"},"","/my-issues"),O("my-issues",!1))),!1}return s()?!1:(D={kind:e,ref:t,...o,lastRead:EA(o.id)},n&&history.pushState({channel:{kind:e,ref:t}},"",wi(e,t)),cy||(cy=!0,we("comment",RA),we("activity",jA),we("issue:updated",PA),we("connection:reconnected",()=>{va()&&$y()}),we("issue:deleted",a=>uy("issue",a==null?void 0:a.id)),we("document:deleted",a=>uy("document",a==null?void 0:a.id))),CA(),window.scrollTo(0,0),qA(),!0)}function uy(e,t){!va()||D.kind!==e||D.id!==t||(_(`This ${e==="issue"?"ticket":"document"} was deleted`,"info"),D=null,O("my-issues"))}const py="chaotic.chat.lastRead.";function EA(e){try{return localStorage.getItem(py+e)}catch{return null}}function ql(){if(!D)return;const e=D.comments[D.comments.length-1];if(e)try{localStorage.setItem(py+D.id,e.id)}catch{}}function xA(){const e=new Map;for(const t of sh(Et()||[],pt()||[]))e.set(t.id,t);return e}function my(e){var n,i;const t=new Map;for(const s of e){if(!s.author_id)continue;const o=t.get(s.author_id)||{id:s.author_id,name:s.author_name||"Deleted user",isAgent:!!((n=s.author)!=null&&n.is_agent),ownerName:((i=s.author)==null?void 0:i.owner_name)||null,lastAt:null,count:0};o.lastAt=s.created_at,o.count+=1,t.set(s.author_id,o)}for(const s of e)for(const o of s.recipients||[])t.has(o.id)||t.set(o.id,{id:o.id,name:o.name,isAgent:!1,lastAt:null,count:0});return[...t.values()].sort((s,o)=>(o.lastAt||"").localeCompare(s.lastAt||""))}function IA(e){var n;const t=String(e||"?").trim().split(/\s+/);return((((n=t[0])==null?void 0:n[0])||"?")+(t.length>1?t[t.length-1][0]:"")).toUpperCase()}function kp(e,t,{size:n=""}={}){return`<span class="chat-avatar${n?` chat-avatar-${n}`:""}" data-who="${$i(e)}" aria-hidden="true">${u(IA(t))}</span>`}function SA(e){return`<span class="chat-chip" data-who="${$i(e.id)}">${u(e.name)}</span>`}function ya(e,t){return e.toDateString()===t.toDateString()}function fy(e){return e.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}function TA(e){const t=new Date,n=new Date(t);return n.setDate(t.getDate()-1),ya(e,t)?"Today":ya(e,n)?"Yesterday":e.toLocaleDateString([],{weekday:"long",month:"long",day:"numeric"})}const hy=e=>e&&e.content!==void 0;function LA(e,t){if(!hy(e)||e.author_id!==t.author_id||(t.recipients||[]).length)return!1;const n=new Date(t.created_at)-new Date(e.created_at);return n>=0&&n<vA&&ya(new Date(e.created_at),new Date(t.created_at))}function gy(e){return`<div class="chat-day" role="separator"><span>${u(TA(e))}</span></div>`}function _p(e,t,n,{withDivider:i=!0,fresh:s=!1}={}){var L;const o=new Date(e.created_at),a=!t||!ya(new Date(t.created_at),o),r=a&&i?gy(o):"",l=e.recipients||[],c=n&&l.some(q=>q.id===n.id),d=n&&e.author_id===n.id,p=!a&&LA(t,e),f=["chat-msg"];p&&f.push("chat-msg-cont"),c&&f.push("chat-msg-to-me"),d&&f.push("chat-msg-mine"),s&&f.push("chat-msg-arrived");const h=e.updated_at&&e.updated_at!==e.created_at&&new Date(e.updated_at)-o>1e3?' <span class="chat-edited">(edited)</span>':"",v=`<time class="chat-time" datetime="${m(e.created_at)}" title="${m(o.toLocaleString())}">${u(fy(o))}</time>`,w=l.length?`<span class="chat-to"><span class="chat-to-arrow" aria-label="to">→</span>${l.map(SA).join("")}</span>`:"",y=(L=e.author)!=null&&L.is_agent?`<span class="chat-agent" title="${m(e.author.owner_name?`AI agent of ${e.author.owner_name}`:"AI agent")}">agent</span>`:"",k=p?`<div class="chat-gutter">${v}</div>`:`<div class="chat-gutter">${kp(e.author_id,e.author_name)}</div>`,$=p?"":`
                <div class="chat-msg-head">
                    <span class="chat-author" data-who="${$i(e.author_id)}">${u(e.author_name||"Deleted user")}</span>${y}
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
                <div class="chat-body markdown-body comment-content">${ti(e.content).trim()}${h}</div>
            </div>${E}
        </div>`}function vy(e,t){const n=new Date(e.created_at);return`${!t||!ya(new Date(t.created_at),n)?gy(n):""}
        <div class="chat-event" data-event-id="${m(e.id)}">
            <span class="chat-event-dot" data-who="${$i(e.user_id)}" aria-hidden="true"></span>
            <span><span class="chat-event-who">${u(Jr(e))}</span> ${Ho(e)}</span>
            <time class="chat-time" datetime="${m(e.created_at)}" title="${m(n.toLocaleString())}">${u(fy(n))}</time>
        </div>`}const wa=(e,t)=>e.created_at<t.created_at?-1:e.created_at>t.created_at?1:e.id<t.id?-1:e.id>t.id?1:0;function Ep(){return[...D.comments,...D.events||[]].sort(wa)}function AA(){return'<div class="chat-new" role="separator" aria-label="New messages"><span>New</span></div>'}function by(e){const t=Ep();if(!D.comments.length)return`${t.map((o,a)=>vy(o,t[a-1])).join("")}
            <div class="chat-empty">
                <p class="chat-empty-title">Nothing said here yet.</p>
            </div>`;const n=D.lastRead?D.comments.findIndex(o=>o.id===D.lastRead):-1,i=n>=0?D.comments[n+1]:null,s=i&&!(e&&i.author_id===e.id);return t.map((o,a)=>(s&&o===i?AA():"")+(hy(o)?_p(o,t[a-1],e):vy(o,t[a-1]))).join("")}function yy(){const e=my(D.comments),t=e.slice(0,5).map(o=>kp(o.id,o.name,{size:"sm"})).join(""),n=e.length>5?`<span class="chat-stack-more">+${e.length-5}</span>`:"",i=D.kind==="issue"?`data-action="channel-back" data-kind="issue" data-ref="${m(D.ref)}"`:`data-action="channel-back" data-kind="document" data-ref="${m(D.id)}"`,s=D.status?`<span class="chat-status">${Um(D.status)}<span>${u(Re(D.status))}</span></span>`:"";return`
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
        </header>`}function wy(){const e=my(D.comments),t=e.map(n=>`
        <li>
            <button type="button" class="chat-person" data-action="channel-address" data-user-id="${m(n.id)}" title="Address ${m(n.name)}">
                ${kp(n.id,n.name,{size:"sm"})}
                <span class="chat-person-text">
                    <span class="chat-person-name" data-who="${$i(n.id)}">${u(n.name)}${n.isAgent?' <span class="chat-agent">agent</span>':""}</span>
                    <span class="chat-person-meta">${n.lastAt?`Spoke ${u(Ae(n.lastAt))}`:"Addressed, has not spoken"}</span>
                </span>
            </button>
        </li>`).join("");return`
        <aside class="channel-rail" aria-label="Participants">
            <h3>In this conversation</h3>
            ${e.length?`<ul>${t}</ul>`:'<p class="chat-rail-empty">No one yet.</p>'}
        </aside>`}function CA(){const e=_A();document.querySelectorAll(".view").forEach(a=>a.classList.add("hidden")),e.classList.remove("hidden");const t=D.key?`Message ${D.key}`:"Message this document";e.innerHTML=`
        <div class="channel">
            ${yy()}
            <div class="channel-body">
                <div class="channel-main">
                    <div class="channel-log" id="channel-log" role="log" aria-live="polite">${by(J())}</div>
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
                ${wy()}
            </div>
        </div>`;const n=e.querySelector("#channel-log"),i=location.hash.startsWith("#c-")?e.querySelector(location.hash):null,s=a=>a.offsetTop-n.offsetTop;if(i)n.scrollTop=s(i)-n.clientHeight/2,i.classList.add("chat-msg-linked");else{const a=e.querySelector(".chat-new");n.scrollTop=a?s(a)-16:n.scrollHeight}Ol(n)&&ql(),n.addEventListener("scroll",()=>{var a;Ol(n)&&((a=e.querySelector("#channel-jump"))==null||a.classList.add("hidden"),ql())}),gr("channel-composer","channel-mention-suggestions",{projectId:D.projectId});const o=e.querySelector("#channel-composer");o.addEventListener("keydown",a=>{a.key==="Enter"&&!a.shiftKey&&!a.isComposing&&!a.defaultPrevented&&(a.preventDefault(),ky())}),o.addEventListener("input",()=>Ip(o)),e.querySelector("#channel-composer-form").addEventListener("submit",a=>{a.preventDefault(),ky()}),o.focus()}function Nl({stick:e}={}){const t=document.getElementById("channel-log");if(!t)return;const n=e??Ol(t),i=t.scrollTop;t.innerHTML=by(J()),t.scrollTop=n?t.scrollHeight:Math.min(i,t.scrollHeight),xp()}function xp(){const e=document.getElementById("channel-view");if(!e||!D)return;const t=e.querySelector(".channel-header");t&&(t.outerHTML=yy());const n=e.querySelector(".channel-rail");n&&(n.outerHTML=wy())}function Ip(e){e.style.height="auto",e.style.height=`${Math.min(e.scrollHeight,200)}px`}function Ol(e){return e.scrollHeight-e.scrollTop-e.clientHeight<bA}function Sp(e){var c;if(!D)return 0;const t=new Set(D.comments.map(d=>d.id)),n=e.filter(d=>d&&!t.has(d.id)).sort(wa);if(!n.length)return 0;const i=document.getElementById("channel-log"),s=!i||Ol(i),o=J(),a=Ep(),r=a[a.length-1],l=D.comments.length>0&&r&&wa(r,n[0])<0;if(D.comments=[...D.comments,...n].sort(wa),!i)return n.length;if(l){let d=r;for(const p of n)i.insertAdjacentHTML("beforeend",_p(p,d,o,{fresh:!0})),d=p;xp(),s&&(i.scrollTop=i.scrollHeight)}else Nl({stick:s});return s?ql():(c=document.getElementById("channel-jump"))==null||c.classList.remove("hidden"),n.length}function BA(e){const t=D.comments.findIndex(o=>o.id===e.id);if(t<0)return;D.comments[t]={...D.comments[t],...e};const n=document.getElementById(`c-${e.id}`);if(!n)return;const i=Ep(),s=i.indexOf(D.comments[t]);n.outerHTML=_p(D.comments[t],i[s-1],J(),{withDivider:!1})}function DA(e){const t=D.comments.length;D.comments=D.comments.filter(n=>n.id!==e),D.comments.length!==t&&Nl()}function MA(e){return!D||!e?!1:D.kind==="issue"?e.issue_id===D.id&&!e.document_id:e.document_id===D.id}function RA(e,{type:t}={}){!va()||!MA(e)||(t==="created"?Sp([e]):t==="updated"?BA(e):t==="deleted"&&e.id&&DA(e.id))}async function jA(e){if(!va()||D.kind!=="issue"||(e==null?void 0:e.issue_id)!==D.id)return;const t=D,n=await $p("issue",t.id);if(D!==t)return;const i=new Set(t.events.map(s=>s.id));n.some(s=>!i.has(s.id))&&(t.events=n,Nl())}function PA(e){!va()||D.kind!=="issue"||(e==null?void 0:e.id)!==D.id||!e.status||e.status===D.status&&e.title===D.title||(D.status=e.status,e.title&&(D.title=e.title),xp())}async function qA(){const e=D,t=e.comments[e.comments.length-1];if(e.kind!=="issue"||!t)return $y();try{const n=[];let i=t.id;for(;;){const s=await g.getCommentsPage(e.id,{after:i,limit:As});if(n.push(...s||[]),!s||s.length<As)break;i=s[s.length-1].id}D===e&&Sp(n)}catch{}}async function $y(){const e=D;let t,n;try{[t,n]=await Promise.all([dy(e.kind,e.id),$p(e.kind,e.id)])}catch{return}D===e&&(e.comments=t.sort(wa),e.events=n,Nl())}let Tp=!1;async function ky(){var s,o;const e=document.getElementById("channel-composer"),t=(e==null?void 0:e.value)??"",n=t.trim();if(!n||Tp||!D)return;const i=D;Tp=!0,(s=document.getElementById("channel-send"))==null||s.setAttribute("disabled","");try{const a=i.kind==="issue"?await g.createComment(i.id,n):await g.createDocumentComment(i.id,n);if(Ci(a),e.value=e.value.startsWith(t)?e.value.slice(t.length).trimStart():e.value,Ip(e),D===i){const r=document.getElementById("channel-log");r&&(r.scrollTop=r.scrollHeight),Sp([a])}}catch(a){I("send the message",a)}finally{Tp=!1,(o=document.getElementById("channel-send"))==null||o.removeAttribute("disabled"),e==null||e.focus()}}function _y(e){const t=document.getElementById("channel-composer");if(!t)return;const n=xA().get(e);if(!n){_("That person can no longer be mentioned here","info");return}const i=`@${n.handle}`;new RegExp(`(^|\\s)${i.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}(\\s|$)`).test(t.value)||(t.value=`${i} ${t.value.trimStart()}`),Ip(t),t.focus(),t.setSelectionRange(t.value.length,t.value.length)}ne({"open-channel":(e,t)=>{e.preventDefault(),ba(t.kind,t.ref)},"channel-back":(e,t)=>{e.preventDefault(),t.kind==="issue"?(history.pushState({identifier:t.ref},"",`/issue/${encodeURIComponent(t.ref)}`),Go(t.ref)):ke(t.ref)},"channel-jump":()=>{var t;const e=document.getElementById("channel-log");e&&(e.scrollTop=e.scrollHeight),(t=document.getElementById("channel-jump"))==null||t.classList.add("hidden"),ql()},"channel-reply":(e,t)=>_y(t.userId),"channel-address":(e,t)=>_y(t.userId),"channel-at":()=>{const e=document.getElementById("channel-composer");if(!e)return;const t=e.selectionStart??e.value.length,n=e.value.slice(0,t),i=n&&!/\s$/.test(n)?" @":"@";e.value=n+i+e.value.slice(t),e.focus(),e.setSelectionRange(t+i.length,t+i.length),e.dispatchEvent(new Event("input",{bubbles:!0}))},"channel-copy-link":async(e,t)=>{if(!D)return;const n=`${location.origin}${wi(D.kind,D.ref)}#c-${t.commentId}`;try{await navigator.clipboard.writeText(n),_("Link copied","success")}catch{_(n,"info")}}});function Ey(e,t=Date.now()){var n;if(!e)return null;if(e.lease_expires_at){const i=new Date(e.lease_expires_at)-t;if(i>0)return{kind:"held",leftMs:i}}return e.status==="in_progress"&&((n=e.assignee)!=null&&n.is_agent)?{kind:"unheld"}:null}function NA(e){const t=Math.floor(e/6e4);if(t<1)return"under a minute";const n=Math.floor(t/60),i=t%60;return n?`${n}h${i?` ${i}m`:""}`:`${i}m`}function OA(e,{now:t=Date.now(),lapsedAt:n=null}={}){const i=Ey(e,t);if((i==null?void 0:i.kind)==="held"){const s=new Date(e.lease_expires_at).toLocaleString();return`<span class="lease-chip lease-held" title="${m(`Claimed until ${s}`)}">${u(NA(i.leftMs))} left</span>`}return n?`<span class="lease-chip lease-lapsed" title="${m(`Lease ran out ${new Date(n).toLocaleString()}`)}">Lease lapsed</span>`:(i==null?void 0:i.kind)==="unheld"?'<span class="lease-chip lease-unheld" title="In progress with no live claim">Not claimed</span>':""}const $a=100,HA=15*1e3,FA=60*1e3,Lp=["in_progress","in_review","todo"];let se=null,xy=!1,Ap=0,Hl=null,ka=null;function UA(){Ap++,jp++,Bp(),Cs&&clearTimeout(Cs),Cs=null}function GA(e){return`/people/${encodeURIComponent(e)}/logbook`}function zA(){let e=document.getElementById("logbook-view");return e||(e=document.createElement("div"),e.id="logbook-view",e.className="view hidden",document.querySelector(".main-content").appendChild(e)),e}function _a(){const e=document.getElementById("logbook-view");return!!(se&&e&&!e.classList.contains("hidden"))}async function VA(e,t){const n=(PL()||[]).find(s=>s.user_id===t);return n||(await g.getTeamRoster(e,{includeIdle:!0})||[]).find(s=>s.user_id===t)||null}async function Cp(e,{push:t=!0}={}){t&&ut(),ir();const n=++Ap,i=()=>n!==Ap,s=A();if(!s)return!1;if(!t&&ka&&ka.userId===e&&ka.teamId===s.id)return se=ka,Iy(),By(),Ty(),Pp(),!0;let o,a,r,l;try{[o,a,r,l]=await Promise.all([VA(s.id,e),g.getTeamActivities(s.id,0,$a,{userId:e}),g.getTeamIssues(s.id,{assignee_id:e,status:Lp,limit:30}),g.getTeamPresence(s.id).catch(()=>null)])}catch{return i()||(t||history.replaceState({personId:e,view:"people"},"",`/people/${encodeURIComponent(e)}`),Ts(e,t)),!1}return i()?!1:o?(se={userId:e,teamId:s.id,entry:o,rows:a||[],done:(a||[]).length<$a,open:r||[],presence:Sy(l,e),startedAt:(l==null?void 0:l.server_started_at)||null},ka=se,t&&history.pushState({logbook:e,view:"people"},"",GA(e)),Iy(),By(),t&&window.scrollTo(0,0),Ty(),!0):(t||history.replaceState({view:"people"},"","/people"),O("people",t),!1)}function Iy(){if(!xy){xy=!0;for(const e of["activity","comment","issue:updated","document"])we(e,iC);we("connection:reconnected",()=>{_a()&&Pp()})}}function Sy(e,t){var n;return((n=e==null?void 0:e.entries)==null?void 0:n.find(i=>i.user_id===t))||null}function Ty(){var e;Bp(),(e=se==null?void 0:se.entry)!=null&&e.is_agent&&(Hl=setInterval(async()=>{if(!_a())return Bp();const t=se;let n;try{n=await g.getTeamPresence(t.teamId)}catch{return}if(se!==t)return;t.presence=Sy(n,t.userId),t.startedAt=(n==null?void 0:n.server_started_at)||t.startedAt;const i=document.getElementById("logbook-presence");i&&(i.outerHTML=Ly());const s=document.querySelector("#logbook-view .logbook-now");s&&(s.outerHTML=Mp())},HA))}function Bp(){Hl&&clearInterval(Hl),Hl=null}function Ly(e=Date.now()){var s;if(!((s=se==null?void 0:se.entry)!=null&&s.is_agent))return'<span id="logbook-presence"></span>';const t=se.presence;if(!t)return`<span id="logbook-presence" class="logbook-presence logbook-presence-idle">Not seen listening${se.startedAt?` since the server started ${u(Ae(se.startedAt))}`:""}</span>`;const n=e-new Date(t.seen_at)<FA;let i;return t.issue_identifier?i=`<a href="${m(wi("issue",t.issue_identifier))}" data-action="logbook-open-chat" data-ref="${m(t.issue_identifier)}"><strong>${u(t.issue_identifier)}</strong> ${u(t.issue_title||"")}</a>`:t.document_title?i=`<a href="/document/${encodeURIComponent(t.document_id)}" data-action="logbook-open-doc" data-id="${m(t.document_id)}"><strong>${u(t.document_title)}</strong></a>`:t.kind==="project"&&t.project_key?i=`<strong>${u(t.project_key)}</strong>`:t.kind==="team"?i="the whole team":i=t.kind==="document"?"a document since deleted":"a ticket since deleted",`<span id="logbook-presence" class="logbook-presence${n?" logbook-presence-live":""}">
        ${n?"Listening on":"Last listened on"} ${i}
        <span class="logbook-seen">${u(Ae(t.seen_at))}</span>
    </span>`}function KA(e,t){return new Date(e).toDateString()===new Date(t).toDateString()}function WA(e){const t=new Date(e),n=new Date,i=new Date(n);return i.setDate(n.getDate()-1),t.toDateString()===n.toDateString()?"Today":t.toDateString()===i.toDateString()?"Yesterday":t.toLocaleDateString([],{weekday:"long",month:"long",day:"numeric"})}function YA(e){return new Date(e).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}const Ay=e=>e.document_id?`d:${e.document_id}`:`i:${e.issue_id}`;function QA(e){const t=[];for(const n of e){const i=t[t.length-1];i&&i.key===Ay(n)&&KA(i.rows[0].created_at,n.created_at)?i.rows.push(n):t.push({key:Ay(n),rows:[n]})}return t}const ZA={doc_created:"Created the document",doc_updated:"Edited the document",doc_deleted:"Deleted the document",doc_commented:"Commented on the document"};function XA(e){return`<span class="chat-chip" data-who="${$i(e.id)}">${u(e.name)}</span>`}function Dp(e){return`<time class="chat-time" datetime="${m(e)}" title="${m(new Date(e).toLocaleString())}">${u(YA(e))}</time>`}function JA(e){if(e.activity_type==="commented"&&e.issue_identifier&&e.new_value!=null){const n=`${wi("issue",e.issue_identifier)}${e.comment_id?`#c-${e.comment_id}`:""}`,i=(e.recipients||[]).length?`<span class="chat-to"><span class="chat-to-arrow" aria-label="to">→</span>${e.recipients.map(XA).join("")}</span>`:"";return`
            <div class="logbook-msg">
                <div class="logbook-msg-head">
                    <a class="logbook-msg-link" href="${m(n)}" data-action="logbook-open-chat" data-ref="${m(e.issue_identifier)}" data-comment-id="${m(e.comment_id||"")}" title="Open in the chat">${Dp(e.created_at)}</a>${i}
                </div>
                <div class="chat-body markdown-body comment-content">${ti(e.new_value).trim()}</div>
            </div>`}return e.activity_type==="commented"&&!e.document_id?`
        <div class="logbook-event">
            <span class="chat-event-dot" aria-hidden="true"></span>
            <span class="logbook-event-text">Deleted a comment</span>
            ${Dp(e.created_at)}
        </div>`:`
        <div class="logbook-event">
            <span class="chat-event-dot" aria-hidden="true"></span>
            <span class="logbook-event-text">${e.document_id?u(ZA[e.activity_type]||"Changed the document"):Ho(e)}</span>
            ${Dp(e.created_at)}
        </div>`}function eC(e){const t=e.rows[0];if(t.document_id)return`
            <a class="logbook-run-head" href="/document/${encodeURIComponent(t.document_id)}" data-action="logbook-open-doc" data-id="${m(t.document_id)}">
                <span class="logbook-run-icon" aria-hidden="true">${u(t.document_icon||"📄")}</span>
                <span class="logbook-run-title">${u(t.document_title||"Untitled document")}</span>
            </a>`;const n=t.issue_identifier;return n?`
        <a class="logbook-run-head" href="${m(wi("issue",n))}" data-action="logbook-open-chat" data-ref="${m(n)}">
            <span class="logbook-run-key">${u(n)}</span>
            <span class="logbook-run-title">${u(t.issue_title||"")}</span>
        </a>`:'<div class="logbook-run-head"><span class="logbook-run-title">A deleted ticket</span></div>'}function Cy(){if(!se.rows.length)return'<p class="logbook-empty">Nothing yet.</p>';let e=null;const t=QA(se.rows).map(i=>{const s=new Date(i.rows[0].created_at).toDateString(),o=s!==e?`<div class="chat-day" role="separator"><span>${u(WA(i.rows[0].created_at))}</span></div>`:"";return e=s,`${o}
            <section class="logbook-run">
                ${eC(i)}
                <div class="logbook-run-body">${i.rows.map(JA).join("")}</div>
            </section>`}),n=se.done?"":'<button type="button" class="logbook-more" data-action="logbook-more">Older</button>';return t.join("")+n}function tC(e,t){if(e.status!=="todo")return null;const n=t.find(i=>i.issue_id===e.id);return(n==null?void 0:n.activity_type)==="lease_expired"?n.created_at:null}function Mp(e=Date.now()){if(!se.open.length)return"";const t=i=>{var s;return((s=Ey(i,e))==null?void 0:s.kind)==="held"?-1:Lp.indexOf(i.status)};return`<div class="logbook-now" aria-label="Open tickets">${[...se.open].sort((i,s)=>t(i)-t(s)).map(i=>`
        <a class="logbook-card" href="${m(wi("issue",i.identifier))}" data-action="logbook-open-chat" data-ref="${m(i.identifier)}" title="${m(Re(i.status))}">
            <span class="logbook-card-status">${Um(i.status)}</span>
            <span class="logbook-card-key">${u(i.identifier)}</span>
            <span class="logbook-card-title">${u(i.title)}</span>
            ${OA(i,{now:e,lapsedAt:tC(i,se.rows)})}
        </a>`).join("")}</div>`}function nC(e){var n;const t=String(e||"?").trim().split(/\s+/);return((((n=t[0])==null?void 0:n[0])||"?")+(t.length>1?t[t.length-1][0]:"")).toUpperCase()}function By(){const e=zA();document.querySelectorAll(".view").forEach(i=>i.classList.add("hidden")),e.classList.remove("hidden");const t=se.entry,n=$i(se.userId);e.innerHTML=`
        <div class="logbook" data-who="${n}">
            <header class="logbook-header">
                <a class="back-link" href="/people/${encodeURIComponent(se.userId)}" data-action="logbook-back" data-user-id="${m(se.userId)}" aria-label="Back to the profile">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                </a>
                <span class="chat-avatar chat-avatar-lg" data-who="${n}" aria-hidden="true">${u(nC(t.name))}</span>
                <div class="logbook-heading">
                    <h2 class="logbook-name">${u(t.name)}${t.is_agent?'<span class="chat-agent">agent</span>':""}${t.mention_handle?`<span class="logbook-handle">@${u(t.mention_handle)}</span>`:""}</h2>
                    ${Ly()}
                </div>
            </header>
            ${Mp()}
            <div class="logbook-stream" id="logbook-stream">${Cy()}</div>
        </div>`}function Rp(){const e=document.getElementById("logbook-stream");e&&(e.innerHTML=Cy())}let Cs=null,jp=0;function iC(){!_a()||Cs||(Cs=setTimeout(()=>{Cs=null,Pp()},2e3))}const sC=(e,t)=>e.created_at>t.created_at?-1:e.created_at<t.created_at?1:e.id>t.id?-1:e.id<t.id?1:0;async function Pp(){var r;if(!_a())return;const e=se,t=++jp;let n,i;try{[n,i]=await Promise.all([g.getTeamActivities(e.teamId,0,$a,{userId:e.userId}),g.getTeamIssues(e.teamId,{assignee_id:e.userId,status:Lp,limit:30})])}catch{return}if(se!==e||t!==jp||!_a())return;const s=new Map(e.rows.map(l=>[l.id,l]));for(const l of n||[])s.set(l.id,l);e.rows=[...s.values()].sort(sC),e.open=i||[];const o=document.querySelector("#logbook-view .logbook-now"),a=Mp();o?o.outerHTML=a||"":a&&((r=document.querySelector("#logbook-view .logbook-header"))==null||r.insertAdjacentHTML("afterend",a)),Rp()}async function oC(){const e=se;let t;try{t=await g.getTeamActivities(e.teamId,e.rows.length,$a,{userId:e.userId})}catch{if(se!==e)return;e.done=!0,Rp();return}if(se!==e)return;const n=new Set(e.rows.map(i=>i.id));e.rows.push(...(t||[]).filter(i=>!n.has(i.id))),e.done=(t||[]).length<$a,Rp()}ne({"open-logbook":(e,t)=>{e.preventDefault(),Cp(t.userId)},"logbook-back":(e,t)=>{e.preventDefault(),Ts(t.userId)},"logbook-open-chat":(e,t)=>{e.preventDefault(),t.commentId?(ut(),history.pushState({channel:{kind:"issue",ref:t.ref}},"",`${wi("issue",t.ref)}#c-${t.commentId}`),ba("issue",t.ref,{push:!1})):ba("issue",t.ref)},"logbook-open-doc":(e,t)=>{e.preventDefault(),ut(),history.pushState({documentId:t.id},"",`/document/${encodeURIComponent(t.id)}`),ke(t.id,!1)},"logbook-more":()=>oC()});const Un=new Map,Dy=6e4,qp=100;let Fe=null,Fl=null,Ul=null,Ea=null,My=!1;const Ry={backlog:"var(--status-backlog)",todo:"var(--status-todo)",in_progress:"var(--status-in-progress)",in_review:"var(--status-in-review)",done:"var(--status-done)",canceled:"var(--status-canceled)"},jy={urgent:"var(--priority-urgent)",high:"var(--priority-high)",medium:"var(--priority-medium)",low:"var(--priority-low)",no_priority:"var(--priority-none)"},Py={api:null};let Np={...Py};function aC(e={}){Np={...Py,...e},Fe||(Fe=document.createElement("div"),Fe.className="issue-tooltip",Fe.style.display="none",document.body.appendChild(Fe),Fe.addEventListener("mouseenter",()=>{clearTimeout(Fl)}),Fe.addEventListener("mouseleave",()=>{Op()})),My||(document.addEventListener("mouseover",rC),document.addEventListener("mouseout",lC),My=!0)}function rC(e){const t=e.target.closest(".issue-link, .activity-issue-link");if(!t)return;const n=cC(t);if(n){if(n===Ea&&Fe.style.display!=="none"){clearTimeout(Fl);return}clearTimeout(Ul),Ul=setTimeout(()=>{dC(t,n)},200)}}function lC(e){e.target.closest(".issue-link, .activity-issue-link")&&(clearTimeout(Ul),Fl=setTimeout(()=>{Op()},150))}function cC(e){const n=(e.getAttribute("href")||"").match(/\/issue\/([A-Z]{2,10}-\d+)/);if(n)return n[1];const s=e.textContent.trim().match(/^([A-Z]{2,10}-\d+)$/);return s?s[1]:null}async function dC(e,t){Ea=t;const n=e.getBoundingClientRect();Fe.style.left=`${n.left+window.scrollX}px`,Fe.style.top=`${n.bottom+window.scrollY+8}px`,Fe.innerHTML='<div class="issue-tooltip-loading">Loading...</div>',Fe.style.display="block";try{const i=await pC(t);if(Ea!==t)return;mC(i)}catch{if(Ea!==t)return;Fe.innerHTML='<div class="issue-tooltip-error">Could not load issue</div>'}}function Op(){clearTimeout(Ul),clearTimeout(Fl),Fe&&(Fe.style.display="none"),Ea=null}function uC(){const e=Date.now();for(const[t,n]of Un.entries())e-n.timestamp>=Dy&&Un.delete(t)}async function pC(e){Un.size>qp/2&&uC();const t=Un.get(e);if(t&&Date.now()-t.timestamp<Dy)return t.issue;if(!Np.api)throw new Error("API not initialized");const n=await Np.api.getIssueByIdentifier(e);if(Un.size>=qp){const i=Array.from(Un.entries());i.sort((o,a)=>o[1].timestamp-a[1].timestamp);const s=i.slice(0,qp/2);for(const[o]of s)Un.delete(o)}return Un.set(e,{issue:n,timestamp:Date.now()}),n}function mC(e){const t=Ry[e.status]||Ry.backlog,n=jy[e.priority]||jy.no_priority,i=(e.issue_type||"task").replace(/_/g," "),s=e.estimate!=null?`${e.estimate}pt`:"";Fe.innerHTML=`
        <div class="issue-tooltip-header">
            <span class="issue-tooltip-id">${u(e.identifier)}</span>
            <span class="issue-tooltip-type">${u(i)}</span>
            ${s?`<span class="issue-tooltip-estimate">${s}</span>`:""}
        </div>
        <div class="issue-tooltip-title">${u(e.title)}</div>
        <div class="issue-tooltip-meta">
            <span class="issue-tooltip-status" style="color: ${t}">${fC(e.status)}</span>
            <span class="issue-tooltip-priority" style="color: ${n}">${hC(e.priority)}</span>
        </div>
    `}function fC(e){return(e||"backlog").replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase())}function hC(e){return(e||"no_priority").replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase())}function qy(){return!!document.querySelector(".description-inline-editor")}function Hp(e){const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")}function Fp(){var e;return Hp("issue-detail-view")?((e=me())==null?void 0:e.id)??null:null}function ki(e){return!!e&&Fp()===e}function gC(){we("issue:created",kC),we("issue:updated",_C),we("issue:deleted",EC),we("comment",IC),we("relation",TC),we("attestation",LC),we("activity",CC),we("project",DC),we("sprint",MC),we("document",SC),we("inbox",AC),we("connection:reconnected",RC),we("connection:unauthorized",bC),we("connection:forbidden",yC),we("connection:superseded",vC)}function vC(){_("Live updates stopped: you signed in again in another tab. Reload this tab to continue.","warning")}function bC(){g.logout(),qt(null),Bi(null),ta(),_("Your session has ended. Please sign in again.","warning")}function yC(){_("Live updates stopped: you no longer have access to this team.","error")}function Ny(e,t){var n;return e&&e===((n=J())==null?void 0:n.id)?"You":t||"Someone"}function wC(e){var s;const t=Ny(e.creator_id,e.creator_name),n=e.title?`${t} created ${e.identifier}: ${e.title}`:`${t} created ${e.identifier}`,i=[];return e.issue_type&&i.push(Ye(e.issue_type)),e.priority&&e.priority!=="no_priority"&&i.push(`${He(e.priority)} priority`),e.estimate!=null&&i.push(`${e.estimate} pt${e.estimate===1?"":"s"}`),e.assignee_id&&i.push(e.assignee_id===((s=J())==null?void 0:s.id)?"assigned to you":`assigned to ${e.assignee_name||"someone"}`),e.parent_identifier&&i.push(`under ${e.parent_identifier}`),i.length?[n,i.join(" · ")]:[n]}function $C(e,t){const n=t?`${e.identifier}: ${t}`:e.identifier;return e.deleted_by_id||e.deleted_by_name?[`${Ny(e.deleted_by_id,e.deleted_by_name)} deleted ${n}`]:[`Issue ${n} was deleted`]}function Oy(e,t,n){const i=_(t.join(`
`),n);if(i&&(t.length>1&&i.classList.add("toast-multiline"),e!=null&&e.id)){const s=i.querySelector(".toast-message");if(s){i.classList.add("toast-clickable"),s.title=`Open ${e.identifier}`,s.setAttribute("role","button"),s.tabIndex=0;const o=()=>{var a;(a=i.querySelector(".toast-close"))==null||a.click(),Promise.resolve(ve(e.id)).catch(r=>console.error("Failed to open issue:",r))};s.addEventListener("click",o),s.addEventListener("keydown",a=>{(a.key==="Enter"||a.key===" ")&&(a.preventDefault(),o())})}}}function kC(e){var s;iv(e),bo(C(),"board","sprints","epics");const t=te(),n=t.findIndex(o=>o.id===e.id),i=t.findIndex(o=>o._isOptimistic&&o.title===e.title);if(!(n>=0))if(i>=0){const o=[...t];o[i]=e,ot(o),C()==="issues"&&$t()}else ot([e,...t]),C()==="issues"&&$t(),Oy(e,wC(e),"info");if(e.assignee_id===((s=J())==null?void 0:s.id)){const o=Ze(),a=o.findIndex(l=>l.id===e.id),r=o.findIndex(l=>l._isOptimistic&&l.title===e.title);if(a===-1&&r===-1)ai([e,...o]),C()==="my-issues"&&ri();else if(r>=0){const l=[...o];l[r]=e,ai(l),C()==="my-issues"&&ri()}}C()==="board"?yp():C()==="sprints"?xa():C()==="epics"&&On(),ki(e.parent_id)&&_i(e.parent_id),Gn(e.id,e.parent_id)}function _C(e){bo(C(),"board","sprints","epics"),lr(e);const t=te();t.some(s=>s.id===e.id)&&ot(t.map(s=>s.id===e.id?e:s));const n=Ze();n.some(s=>s.id===e.id)&&ai(n.map(s=>s.id===e.id?e:s));const i=eo();i.some(s=>s.id===e.id)&&Nt(i.map(s=>s.id===e.id?e:s)),C()==="issues"?$t():C()==="my-issues"?ri():C()==="board"?yp():C()==="sprints"?xa():C()==="epics"&&On(),ki(e.id)&&(qy()?du(e):_i(e.id)),Gn(e.id,e.parent_id)}function EC(e){var o,a,r;iv(e);const t=e.title??((o=te().find(l=>l.id===e.id))==null?void 0:o.title)??((a=Ze().find(l=>l.id===e.id))==null?void 0:a.title);bo(C(),"board","sprints","epics"),g_(e.id),ot(te().filter(l=>l.id!==e.id)),ai(Ze().filter(l=>l.id!==e.id));const n=eo();n.some(l=>l.id===e.id)&&Nt(n.filter(l=>l.id!==e.id)),C()==="issues"?$t():C()==="my-issues"?(ri(),Vi({showLoading:!1})):C()==="board"?yp():C()==="sprints"?xa():C()==="epics"&&On();const i=((r=bi())==null?void 0:r.epicId)===e.id,s=ki(e.id)||i;Oy(null,$C(e,t),s?"warning":"info"),i?O("epics"):s?O("my-issues"):Gn(e.id,e.parent_id)}const Up=250,Hy=1e3,Bs=new Map;function _i(e){qy()?du():Gp(e,Up)}function Gp(e,t){let n=Bs.get(e);if(n||(n={timer:null,inFlight:!1,again:!1},Bs.set(e,n)),n.inFlight){n.again=!0;return}n.timer||(n.timer=setTimeout(()=>xC(e),t))}async function xC(e){const t=Bs.get(e);if(!t)return;if(t.timer=null,!ki(e)){Bs.delete(e);return}t.inFlight=!0;let n;try{n=await ve(e,!1,{refresh:!0})}finally{t.inFlight=!1}Bs.get(e)===t&&(t.again?(t.again=!1,Gp(e,Up)):n==="retry"?Gp(e,Hy):Bs.delete(e))}function IC(e){C()==="my-issues"&&Vi({showLoading:!1}),ki(e.issue_id)&&_i(e.issue_id),e.document_id&&pd(e.document_id),Gn(e.issue_id)}function SC(e,{type:t}={}){var n;bo(C(),"documents"),gh(),t==="deleted"?vh(e.id,e.title):pd(e.id),e.id&&((n=bi())!=null&&n.documentIds.has(e.id))&&Ds(bi().epicId)}function TC(e){const t=Fp();t&&(e.source_issue_id===t||e.target_issue_id===t)&&_i(t),Gn(e.source_issue_id,e.target_issue_id)}function LC(e){ki(e.issue_id)&&_i(e.issue_id),Gn(e.issue_id)}function AC(e,t){var n;e.recipient_user_id===((n=J())==null?void 0:n.id)&&(Gn(e.issue_id),ds(),gS(t==null?void 0:t.type,e),C()==="inbox"&&!yS(t==null?void 0:t.type,e)&&mi({background:!0}))}function CC(e){C()==="my-issues"&&Vi({showLoading:!1}),ki(e.issue_id)&&_i(e.issue_id),Gn(e.issue_id)}const Ne={epicId:null,timer:null,inFlight:!1,again:!1};function Gn(...e){const t=bi();t&&e.some(n=>n&&t.ids.has(n))&&Ds(t.epicId)}function Ds(e,t=Up){if(Ne.epicId!==e&&(Ne.timer&&clearTimeout(Ne.timer),Object.assign(Ne,{epicId:e,timer:null,again:!1})),Ne.inFlight){Ne.again=!0;return}Ne.timer||(Ne.timer=setTimeout(()=>BC(e),t))}async function BC(e){Ne.timer=null,Ne.inFlight=!0;let t;try{t=await uL(e)}finally{Ne.inFlight=!1}if(Ne.epicId!==e){Ne.again&&(Ne.again=!1,Ds(Ne.epicId));return}Ne.again?(Ne.again=!1,Ds(e)):t==="retry"&&Ds(e,Hy)}function DC(e,{type:t}){wt().then(()=>{C()==="projects"&&Zn()}).catch(n=>console.error("Failed to reload projects:",n)),t==="created"?_(`New project: ${e.name}`,"info"):t==="deleted"&&_(`Project ${e.name} deleted`,"info")}function xa(){const e=DE();e&&Hp("sprint-detail-view")?Gi(e.id,!1).catch(t=>console.error("Failed to refresh sprint detail:",t)):Hp("sprints-view")&&In().catch(t=>console.error("Failed to reload sprints:",t))}function MC(e,{type:t}={}){if(bo(C(),"sprints"),Ih(),C()==="sprints"?xa():C()==="my-issues"&&xo(),t==="created")_(`New sprint: ${e.name}`,"info");else if(t==="closed"){const n=/^sprint\b/i.test(e.name||"")?e.name:`Sprint ${e.name}`,i=e.budget!=null&&e.points_spent!=null?` at ${e.points_spent}/${e.budget} points`:"";_(e.limbo?`${n} is closing${i}: rituals pending`:`${n} closed${i}`,"info")}}function RC(){const e=C();sd(),ds(),e==="issues"?Vt().catch(s=>console.error("Failed to resync issues:",s)):e==="my-issues"?(zi().catch(s=>console.error("Failed to resync my issues:",s)),xo().catch(s=>console.error("Failed to resync sprint status:",s)),Vi({showLoading:!1})):e==="board"?ga():e==="sprints"?xa():e==="epics"?On().catch(s=>console.error("Failed to resync epics:",s)):e==="projects"?wt().then(()=>{C()==="projects"&&Zn()}).catch(s=>console.error("Failed to resync projects:",s)):e==="documents"?gh():e==="inbox"&&mi({background:!0});const t=Fp();t&&_i(t);const n=bi();n&&Ds(n.epicId);const i=aE();i&&pd(i)}const jC='a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';function Fy(e){return Array.from(e.querySelectorAll(jC)).filter(t=>!t.closest(".hidden, [hidden]"))}function Uy(){const e=document.body.classList.contains("sidebar-open"),t=document.getElementById("hamburger-btn");t&&t.setAttribute("aria-expanded",String(e));const n=document.querySelector(".sidebar");n&&(e?(n.setAttribute("role","dialog"),n.setAttribute("aria-modal","true")):(n.removeAttribute("role"),n.removeAttribute("aria-modal")));const i=document.querySelector(".main-content");i&&(e?i.setAttribute("inert",""):i.removeAttribute("inert"))}function PC(){const e=document.body.classList.contains("sidebar-open");if(document.body.classList.toggle("sidebar-open"),Uy(),e){const t=document.getElementById("hamburger-btn");t&&t.focus()}else{const t=document.querySelector(".sidebar");if(t){const[n]=Fy(t);n&&n.focus()}}}function Ia(){const e=document.body.classList.contains("sidebar-open");if(document.body.classList.remove("sidebar-open"),Uy(),e){const t=document.getElementById("hamburger-btn");t&&t.focus()}}document.addEventListener("keydown",e=>{if(!document.body.classList.contains("sidebar-open")||e.key!=="Tab")return;const t=document.getElementById("modal-overlay");if(t&&!t.classList.contains("hidden"))return;const n=document.querySelector(".sidebar");if(!n)return;const i=Fy(n);if(i.length===0)return;const s=i[0],o=i[i.length-1];if(!n.contains(document.activeElement)){e.preventDefault(),s.focus();return}e.shiftKey&&document.activeElement===s?(e.preventDefault(),o.focus()):!e.shiftKey&&document.activeElement===o&&(e.preventDefault(),s.focus())}),window.addEventListener("resize",()=>{window.innerWidth>768&&document.body.classList.contains("sidebar-open")&&Ia()});async function qC(e){if(e.key!=="Enter")return;const t=e.target,n=t.value.trim();if(!n)return;const i=Q();if(!i){_("Please select a project first","error");return}t.disabled=!0;const s=t.placeholder;t.placeholder="Creating...";const o="temp-"+Date.now(),a=le().find(c=>c.id===i),r={id:o,title:n,identifier:`${(a==null?void 0:a.key)||"NEW"}-?`,status:"backlog",priority:"no_priority",issue_type:"task",estimate:null,_isOptimistic:!0};ot([r,...te()]),$t();const l=document.querySelector(`[data-id="${o}"]`);l&&l.classList.add("new");try{const c=await g.createIssue(i,{title:n,status:"backlog",priority:"no_priority"});t.value="";const d=te();d.some(p=>p.id===c.id)?ot(d.filter(p=>p.id!==o)):d.some(p=>p.id===o)&&ot(d.map(p=>p.id===o?c:p)),$t(),wt(),_("Issue created!","success")}catch(c){ot(te().filter(d=>d.id!==o)),$t(),I("create issue",c)}finally{t.disabled=!1,t.placeholder=s,t.focus()}}Uk({beforeScrollRestore:Hd,beforeNavigate:()=>{XI(),kA(),UA(),Sk(),Di(null),of(null),Ia(),Op(),ro()},detailRoute:e=>{if((e[0]==="issue"||e[0]==="document")&&e[1]&&e[2]==="chat")return ba(e[0],decodeURIComponent(e[1]),{push:!1})||!0;if(e[0]==="epic"&&e[1])return Db(e[1]),!0;if(e[0]==="issue"&&e[1])return Go(e[1])||!0;if(e[0]==="issues"&&e[1]){const t=e[1],n=window.location.search;return Promise.resolve(Go(t)).then(i=>{i&&history.replaceState({view:"issue",identifier:t},"",`/issue/${t}${n}`)}),!0}if(e[0]==="document"&&e[1])return YC(e[1]),!0;if(e[0]==="sprint"&&e[1])return jE(e[1]),!0;if(e[0]==="people"&&e[1]&&e[2]==="logbook")return Cp(decodeURIComponent(e[1]),{push:!1}),!0;if(e[0]==="people"&&e[1])return Ts(decodeURIComponent(e[1]),!1),!0;if(e[0]==="projects"&&e[1]&&e[2]==="settings"){const t=new URLSearchParams(window.location.search).get("tab")||void 0;return tr(decodeURIComponent(e[1]),{tab:t,replace:!0}),!0}return!1},detailPopstate:e=>e.channel?ba(e.channel.kind,e.channel.ref,{push:!1})||!0:e.epicId?(ra(e.epicId,!1),!0):e.issueId?ve(e.issueId,!1)||!0:e.identifier?Go(e.identifier)||!0:e.documentId?(ke(e.documentId,!1),!0):e.sprintId?(Gi(e.sprintId,!1),!0):e.logbook?Cp(e.logbook,{push:!1})||!0:e.personId?(Ts(e.personId,!1),!0):e.settingsProjectId?(tr(e.settingsProjectId,{tab:e.tab,replace:!0}),!0):!1,restoreProject:({fromHistory:e=!1}={})=>{const t=If();t!==Q()&&t&&le().some(n=>n.id===t)&&(e?bk(t):Tt(t))},issueNavigate:e=>Go(e,{scrollToTop:!0}),epicNavigate:e=>Db(e)}),Fk({"my-issues":()=>{xo(),zi(),Vi()},inbox:()=>{SS(),mi({focusFirst:!0})},issues:()=>{var r;n0(),r0(),d0();const e=new URLSearchParams(window.location.search),t=e.getAll("label"),n=e.getAll("exclude_label"),i=e.get("sprint"),s=t.length>0||n.length>0||!!i||!!((r=document.getElementById("sprint-filter"))!=null&&r.value)||ci().length>0||di().length>0;s||Vt();const o=Wh().then(()=>{if(t.length>0){const l=document.getElementById("label-filter-dropdown");l&&(l.querySelectorAll('input[type="checkbox"]').forEach(d=>{d.checked=t.includes(d.value)}),Br())}if(n.length>0){const l=document.getElementById("exclude-label-filter-dropdown");l&&(l.querySelectorAll('input[type="checkbox"]').forEach(d=>{d.checked=n.includes(d.value)}),Dr())}}),a=lg().then(()=>{if(i){const l=document.getElementById("sprint-filter");l&&(l.value=i)}});s?Promise.allSettled([o,a]).then(()=>Vt()):(o.catch(l=>console.error("Failed to populate label filter:",l)),a.catch(l=>console.error("Failed to update sprint filter:",l)))},query:()=>{tL()},epics:()=>{On({fromMemory:!0})},board:()=>{ga({fromMemory:!0})},projects:()=>{Zn(),wt().then(Zn)},sprints:()=>{In({fromMemory:!0})},rituals:()=>{Qf()},documents:()=>{oi(null,null,{fromMemory:!0})},people:Dl,settings:()=>{Gu(),cb(),ub(),fo()}});function NC(){const e=document.getElementById("modal-overlay");e&&e.addEventListener("click",n=>{n.target.closest(".modal")||F()});const t=document.querySelector(".modal-close");t&&t.addEventListener("click",()=>F())}function OC(){const e=document.getElementById("project-settings-view");if(!e)return;e.querySelectorAll(".settings-tab[data-tab]").forEach(s=>{s.addEventListener("click",()=>Ef(s.dataset.tab))});const t=e.querySelector("#project-settings-tab-general .btn-primary");t&&t.addEventListener("click",()=>Tk());const n=e.querySelector("#project-settings-tab-rules .btn-primary");n&&n.addEventListener("click",()=>Lk()),Object.entries({"project-settings-tab-sprint-rituals":"every_sprint","project-settings-tab-close-rituals":"ticket_close","project-settings-tab-claim-rituals":"ticket_claim"}).forEach(([s,o])=>{const a=e.querySelector(`#${s} .btn-primary`);a&&a.addEventListener("click",()=>Ck(o))})}function HC(){const e=document.getElementById("doc-view-list");e&&e.addEventListener("click",()=>mh("list"));const t=document.getElementById("doc-view-grid");t&&t.addEventListener("click",()=>mh("grid"));const n=document.getElementById("doc-select-btn");n&&n.addEventListener("click",()=>fh());const i=document.getElementById("doc-search");i&&i.addEventListener("input",()=>tE());const s=document.getElementById("doc-sort");s&&s.addEventListener("change",()=>dn())}function FC(){const e=document.getElementById("my-issues-status-filter");e&&e.addEventListener("change",()=>Ch())}function UC(){const e=document.getElementById("issue-search");e&&e.addEventListener("input",()=>c0());const t=document.getElementById("filter-menu-btn");t&&t.addEventListener("click",()=>Gx());const n=document.getElementById("display-menu-btn");n&&n.addEventListener("click",()=>zx()),document.querySelectorAll(".multi-select-btn").forEach(h=>{const v=h.parentElement;v!=null&&v.querySelector("#status-filter-dropdown")?h.addEventListener("click",()=>jr("status-filter-dropdown")):v!=null&&v.querySelector("#priority-filter-dropdown")?h.addEventListener("click",()=>jr("priority-filter-dropdown")):v!=null&&v.querySelector("#label-filter-dropdown")?h.addEventListener("click",()=>jr("label-filter-dropdown")):v!=null&&v.querySelector("#exclude-label-filter-dropdown")&&h.addEventListener("click",()=>jr("exclude-label-filter-dropdown"))});const i=document.getElementById("status-filter-dropdown");if(i){i.querySelectorAll('input[type="checkbox"]').forEach(v=>{v.addEventListener("change",()=>Pr())});const h=i.querySelector(".btn-small");h&&h.addEventListener("click",()=>qr())}const s=document.getElementById("priority-filter-dropdown");if(s){s.querySelectorAll('input[type="checkbox"]').forEach(v=>{v.addEventListener("change",()=>Pd())});const h=s.querySelector(".btn-small");h&&h.addEventListener("click",()=>qd())}const o=document.getElementById("label-filter-dropdown");if(o){const h=o.querySelector(".btn-small");h&&h.addEventListener("click",()=>Nr())}const a=document.getElementById("exclude-label-filter-dropdown");if(a){const h=a.querySelector(".btn-small");h&&h.addEventListener("click",()=>Or())}const r=document.getElementById("issue-type-filter");r&&r.addEventListener("change",()=>mt());const l=document.getElementById("assignee-filter");l&&l.addEventListener("change",()=>mt());const c=document.getElementById("sprint-filter");c&&c.addEventListener("change",()=>mt());const d=document.getElementById("sort-by-select");d&&d.addEventListener("change",()=>Vt());const p=document.getElementById("group-by-select");p&&p.addEventListener("change",()=>fg());const f=document.querySelector(".quick-create-input");f&&f.addEventListener("keydown",h=>qC(h))}function Gy(e){zc(e);for(const t of["mouseenter","focus","pointerdown","contextmenu"])e.addEventListener(t,()=>zc(e),{passive:!0})}function GC(){bt(a=>{a==="currentProject"&&Vk()});const e=document.querySelector(".team-selector");e&&e.addEventListener("click",()=>Av());const t=document.querySelector(".sidebar-create-btn");t&&t.addEventListener("click",()=>So()),document.querySelectorAll(".sidebar-nav .nav-item[data-view]").forEach(a=>{Gy(a),a.addEventListener("click",r=>{r.metaKey||r.ctrlKey||r.shiftKey||r.altKey||r.button!==0||(r.preventDefault(),O(a.dataset.view),r.detail>0&&Fb())})}),document.querySelectorAll(".issues-layout-toggle a[data-view]").forEach(a=>{Gy(a),a.addEventListener("click",r=>{var c;if(r.metaKey||r.ctrlKey||r.shiftKey||r.altKey||r.button!==0)return;r.preventDefault();const l=a.dataset.view;C()!==l&&O(l),(c=document.querySelector(`#${l}-view .issues-layout-toggle a[data-view="${l}"]`))==null||c.focus()})});const n=document.querySelector(".user-menu");n&&n.addEventListener("click",()=>n1());const i=document.querySelector(".sidebar-backdrop");i&&i.addEventListener("click",()=>Ia());const s=document.getElementById("hamburger-btn");s&&s.addEventListener("click",()=>PC());const o=document.querySelector(".mobile-fab");o&&o.addEventListener("click",()=>So())}function zC(e){Ia(),Hn()&&O(C()),C()==="query"?QT(e):e?Tt(e):hf()}function zy(){return U$(document.getElementById(Xa),{returnFocus:!0})}ne({"navigate-to":(e,t)=>{O(t.view)},"switch-project":(e,t,n)=>{e.type==="change"&&zC(n.value)},showCreateIssueModal:()=>So(),showCreateEpicModal:()=>cL(),"retry-load-epics":()=>On(),showCreateProjectModal:()=>yf(),showCreateDocumentModal:()=>yh(),showCreateTeamModal:()=>Pv(),showEditTeamModal:()=>g1(),showInviteModal:()=>Mv(),showCreateApiKeyModal:()=>gT(),showCreateAgentModal:()=>s_(),resetOnboarding:()=>Gv(),logout:()=>rb(),navigateToProjects:()=>O("projects")});async function VC(){if(!g.getToken()){await nb();return}Cf();const e=g.getMyTeams();e.catch(()=>{});const t=g.getMe(),n=await C$(Om(g.getToken()));if(n){t.then(i=>{qt(i),hl()},async i=>{if((i==null?void 0:i.status)===401||(i==null?void 0:i.status)===403){g.logout(),await $c(),window.location.reload();return}console.error("Failed to confirm the session on boot:",i),_("Showing saved data — check your connection and reload","error")}),qt(n.user),await vi({teamsRequest:e,snapshot:n});return}try{const i=await t;qt(i),await vi({teamsRequest:e})}catch(i){if((i==null?void 0:i.status)===401||(i==null?void 0:i.status)===403){g.logout(),await nb();return}console.error("Failed to load current user on boot:",i),ta(),_("Failed to load your session — check your connection and retry","error")}}document.addEventListener("DOMContentLoaded",async()=>{var e;ck(),K0(),fT(),GC(),NC(),FC(),UC(),OC(),HC(),KC(),G$(),(e=document.querySelector(`[data-picker-for="${Xa}"]`))==null||e.setAttribute("aria-keyshortcuts","P"),WC(),aC({api:g}),gC(),await VC()});function KC(){const e=document.getElementById("theme-toggle");if(!e)return;const t=f$()==="light";document.body.classList.toggle("theme-light",t),e.checked=t,e.addEventListener("change",()=>{const n=e.checked;document.body.classList.toggle("theme-light",n),h$(n?"light":"dark")})}function WC(){document.addEventListener("click",e=>{const t=e.target.closest("a.issue-link");if(!t||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;const i=(t.getAttribute("href")||"").match(/^(?:#)?\/issue\/([^/?#]+)$/);if(!i)return;let s;try{s=decodeURIComponent(i[1])}catch{return}e.preventDefault(),sr(s)})}async function YC(e){try{await ke(e,!1)}catch{O("documents",!1)}}document.addEventListener("keydown",$L({getCurrentView:C,getSelectedIndex:ef,setSelectedIndex:Yn,viewIssue:ve,showEditIssueModal:Yg,showInlineDropdown:Dd,isInlineDropdownOpen:ui,isModalOpen:Qe,isCommandPaletteOpen:Nn,isDetailViewActive:Hn,beforeNavigate:Hd})),document.addEventListener("keydown",kL({getCurrentView:C,getSelectedIndex:J$,setSelectedIndex:tf,viewDocument:ke,showEditDocumentModal:wh,isModalOpen:Qe,isCommandPaletteOpen:Nn,isDetailViewActive:Hn})),document.addEventListener("keydown",EL({getCurrentView:C,getSelectedIndex:nf,setSelectedIndex:za,viewIssue:ve,isModalOpen:Qe,isCommandPaletteOpen:Nn,isDetailViewActive:Hn})),document.addEventListener("keydown",_L({getCurrentView:C,getSelectedIndex:ek,setSelectedIndex:Va,toggleInboxExpand:YS,collapseInboxExpand:kS,archiveInboxEntry:WS,isInlineDropdownOpen:ui,isEscapeLayerAbove:()=>document.body.classList.contains("sidebar-open")||["team-dropdown","user-dropdown"].some(e=>{const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")}),isModalOpen:Qe,isCommandPaletteOpen:Nn,isDetailViewActive:Hn})),document.addEventListener("keydown",xL()),document.addEventListener("keydown",dp({view:"sprints",selector:"#sprints-list .sprint-card",open:e=>{e.dataset.sprintId&&Gi(e.dataset.sprintId)},getCurrentView:C,getSelectedIndex:tk,setSelectedIndex:sf,isModalOpen:Qe,isCommandPaletteOpen:Nn,isDetailViewActive:Hn})),document.addEventListener("keydown",dp({view:"epics",selector:"#epics-list .epic-row",open:e=>{e.dataset.identifier&&Bf(e.dataset.identifier)},getCurrentView:C,getSelectedIndex:nk,setSelectedIndex:no,isModalOpen:Qe,isCommandPaletteOpen:Nn,isDetailViewActive:Hn})),document.addEventListener("keydown",dp({view:"my-issues",selector:"#my-issues-list .issue-row",open:e=>{var t;return(t=e.querySelector(".issue-title"))==null?void 0:t.click()},getCurrentView:C,getSelectedIndex:tx,setSelectedIndex:nx,isInlineDropdownOpen:ui,isModalOpen:Qe,isCommandPaletteOpen:Nn,isDetailViewActive:Hn}));function Vy(){var e;MT(C())||(O("issues",!0,{transition:!1}),(e=document.getElementById("issue-search"))==null||e.focus())}function QC(){const e=t=>{const n=document.getElementById(t);return!!n&&!n.classList.contains("hidden")};return e("team-dropdown")||e("user-dropdown")||e("filter-menu-dropdown")||e("display-menu-dropdown")||!!document.querySelector("#issue-detail-view details.related-add[open]")||Z_()}document.addEventListener("keydown",yL({closeModal:F,closeSidebar:Ia,navigateTo:O,openProjectSwitcher:zy,showCreateIssueModal:So,showKeyboardShortcutsHelp:gb,isModalOpen:Qe,focusSearch:Vy,isInlineDropdownOpen:ui,closeInlineDropdowns:Z$,isModalDirty:Y$,focusModalField:Zm,confirmDiscardModal:()=>window.confirm(K$()),closeDropdowns:()=>{document.getElementById("team-dropdown").classList.add("hidden"),document.getElementById("user-dropdown").classList.add("hidden"),Zi()},isDetailViewActive:()=>{var e;return!((e=document.getElementById("issue-detail-view"))!=null&&e.classList.contains("hidden"))},isMenuOpen:QC,leaveDetailView:()=>{var e;return(e=document.querySelector("#issue-detail-view .back-link"))==null?void 0:e.click()}})),ST(e=>sr(e),e=>le().some(t=>typeof t.key=="string"&&t.key.toUpperCase()===e)),TT([{id:"nav-my-issues",title:"Home",subtitle:"View issues assigned to you",icon:"👤",shortcut:"M",action:()=>O("my-issues"),category:"Navigation"},{id:"nav-issues",title:"Issues",subtitle:"View all issues",icon:"📋",shortcut:"I",action:()=>O("issues"),category:"Navigation"},{id:"nav-board",title:"Board",subtitle:"Issues laid out by status",icon:"📊",shortcut:"B",action:()=>O("board"),category:"Navigation"},{id:"switch-project",title:"Switch project",subtitle:"Change the project every view shows",icon:"🔀",shortcut:"P",action:()=>zy(),category:"Navigation"},{id:"nav-projects",title:"Go to Projects",subtitle:"View all projects",icon:"📁",shortcut:"G P",action:()=>O("projects"),category:"Navigation"},{id:"nav-sprints",title:"Go to Sprints",subtitle:"View all sprints",icon:"🏃",shortcut:"G S",action:()=>O("sprints"),category:"Navigation"},{id:"nav-documents",title:"Go to Documents",subtitle:"View all documents",icon:"📄",shortcut:"G D",action:()=>O("documents"),category:"Navigation"},{id:"nav-epics",title:"Go to Epics",subtitle:"View all epics",icon:"🎯",shortcut:"G E",action:()=>O("epics"),category:"Navigation"},{id:"nav-rituals",title:"Go to Rituals",subtitle:"The rituals tabs in Project settings",icon:"🔮",shortcut:"G R",action:()=>O("rituals"),category:"Navigation"},{id:"nav-inbox",title:"Go to Inbox",subtitle:"Approvals, mentions and assignments awaiting you",icon:"📥",shortcut:"G W",action:()=>O("inbox"),category:"Navigation"},{id:"nav-team",title:"Go to People",subtitle:"Everyone on the team, people and agents",icon:"👥",shortcut:"G T",action:()=>O("people"),category:"Navigation"},{id:"nav-settings",title:"Go to Settings",subtitle:"Project and team settings",icon:"⚙️",shortcut:"G ,",action:()=>O("settings"),category:"Navigation"},{id:"create-issue",title:"Create Issue",subtitle:"Add a new issue",icon:"➕",shortcut:"C",action:()=>{O("issues"),setTimeout(So,100)},category:"Create"},{id:"create-project",title:"Create Project",subtitle:"Start a new project",icon:"📁",action:()=>{O("projects"),setTimeout(yf,100)},category:"Create"},{id:"create-document",title:"Create Document",subtitle:"Write a new document",icon:"📝",action:()=>{O("documents"),setTimeout(yh,100)},category:"Create"},{id:"create-team",title:"Create Team",subtitle:"Start a new team",icon:"👥",action:()=>Pv(),category:"Create"},{id:"search-issues",title:"Search Issues",subtitle:"Find issues by title or ID",icon:"🔍",shortcut:"/",action:Vy,category:"Actions"},{id:"invite-member",title:"Invite Team Member",subtitle:"Send an invitation",icon:"✉️",action:()=>{O("people"),setTimeout(Mv,100)},category:"Actions"},{id:"show-shortcuts",title:"Keyboard Shortcuts",subtitle:"View all shortcuts",icon:"⌨️",shortcut:"?",action:()=>gb(),category:"Help"},{id:"show-me-around",title:"Show Me Around",subtitle:"Replay the onboarding tour",icon:"🎓",action:()=>Gv(),category:"Help"},{id:"logout",title:"Sign Out",subtitle:"Log out of your account",icon:"🚪",action:()=>rb(),category:"Account"}]),document.addEventListener("keydown",wL({isModalOpen:Qe,getModalForm:()=>document.querySelector("#modal-content form"),getModalPrimaryBtn:()=>document.querySelector("#modal-content .btn-primary"),isCommandPaletteOpen:Nn,openCommandPalette:LT,closeCommandPalette:bl})),window.marked=X,window.DOMPurify=Ha,console.log("Chaotic frontend loaded via Vite")})();
