var b2=Object.defineProperty;var y2=(nn,Ve,Kn)=>Ve in nn?b2(nn,Ve,{enumerable:!0,configurable:!0,writable:!0,value:Kn}):nn[Ve]=Kn;var pe=(nn,Ve,Kn)=>y2(nn,typeof Ve!="symbol"?Ve+"":Ve,Kn);(function(){"use strict";var Qp;function nn(){return{async:!1,breaks:!1,extensions:null,gfm:!0,hooks:null,pedantic:!1,renderer:null,silent:!1,tokenizer:null,walkTokens:null}}var Ve=nn();function Kn(e){Ve=e}var Us={exec:()=>null};function ne(e,t=""){let n=typeof e=="string"?e:e.source;const i={replace:(s,o)=>{let a=typeof o=="string"?o:o.source;return a=a.replace(Ke.caret,"$1"),n=n.replace(s,a),i},getRegex:()=>new RegExp(n,t)};return i}var Ke={codeRemoveIndent:/^(?: {1,4}| {0,3}\t)/gm,outputLinkReplace:/\\([\[\]])/g,indentCodeCompensation:/^(\s+)(?:```)/,beginningSpace:/^\s+/,endingHash:/#$/,startingSpaceChar:/^ /,endingSpaceChar:/ $/,nonSpaceChar:/[^ ]/,newLineCharGlobal:/\n/g,tabCharGlobal:/\t/g,multipleSpaceGlobal:/\s+/g,blankLine:/^[ \t]*$/,doubleBlankLine:/\n[ \t]*\n[ \t]*$/,blockquoteStart:/^ {0,3}>/,blockquoteSetextReplace:/\n {0,3}((?:=+|-+) *)(?=\n|$)/g,blockquoteSetextReplace2:/^ {0,3}>[ \t]?/gm,listReplaceTabs:/^\t+/,listReplaceNesting:/^ {1,4}(?=( {4})*[^ ])/g,listIsTask:/^\[[ xX]\] /,listReplaceTask:/^\[[ xX]\] +/,anyLine:/\n.*\n/,hrefBrackets:/^<(.*)>$/,tableDelimiter:/[:|]/,tableAlignChars:/^\||\| *$/g,tableRowBlankLine:/\n[ \t]*$/,tableAlignRight:/^ *-+: *$/,tableAlignCenter:/^ *:-+: *$/,tableAlignLeft:/^ *:-+ *$/,startATag:/^<a /i,endATag:/^<\/a>/i,startPreScriptTag:/^<(pre|code|kbd|script)(\s|>)/i,endPreScriptTag:/^<\/(pre|code|kbd|script)(\s|>)/i,startAngleBracket:/^</,endAngleBracket:/>$/,pedanticHrefTitle:/^([^'"]*[^\s])\s+(['"])(.*)\2/,unicodeAlphaNumeric:/[\p{L}\p{N}]/u,escapeTest:/[&<>"']/,escapeReplace:/[&<>"']/g,escapeTestNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/,escapeReplaceNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,unescapeTest:/&(#(?:\d+)|(?:#x[0-9A-Fa-f]+)|(?:\w+));?/ig,caret:/(^|[^\[])\^/g,percentDecode:/%25/g,findPipe:/\|/g,splitPipe:/ \|/,slashPipe:/\\\|/g,carriageReturn:/\r\n|\r/g,spaceLine:/^ +$/gm,notSpaceStart:/^\S*/,endingNewline:/\n$/,listItemRegex:e=>new RegExp(`^( {0,3}${e})((?:[	 ][^\\n]*)?(?:\\n|$))`),nextBulletRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`),hrRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}((?:- *){3,}|(?:_ *){3,}|(?:\\* *){3,})(?:\\n+|$)`),fencesBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}(?:\`\`\`|~~~)`),headingBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}#`),htmlBeginRegex:e=>new RegExp(`^ {0,${Math.min(3,e-1)}}<(?:[a-z].*>|!--)`,"i")},$w=/^(?:[ \t]*(?:\n|$))+/,kw=/^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/,_w=/^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}\1[~`]* *(?=\n|$)|$)/,Gs=/^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/,Ew=/^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/,nc=/(?:[*+-]|\d{1,9}[.)])/,cm=/^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?!\s*?\n|bull |blockCode|fences|blockquote|heading|html|table))+?)\n {0,3}(=+|-+) *(?:\n+|$)/,dm=ne(cm).replace(/bull/g,nc).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}/).replace(/html/g,/ {0,3}<[^\n>]+>\n/).replace(/\|table/g,"").getRegex(),xw=ne(cm).replace(/bull/g,nc).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}/).replace(/html/g,/ {0,3}<[^\n>]+>\n/).replace(/table/g,/ {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).getRegex(),ic=/^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table| +\n)[^\n]+)*)/,Iw=/^[^\n]+/,sc=/(?!\s*\])(?:\\.|[^\[\]\\])+/,Sw=ne(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<.*?>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label",sc).replace("title",/(?:"(?:\\"?|[^"\\])*"|'[^'\n]*(?:\n[^'\n]+)*\n?'|\([^()]*\))/).getRegex(),Tw=ne(/^( {0,3}bull)([ \t][^\n]+?)?(?:\n|$)/).replace(/bull/g,nc).getRegex(),ja="address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul",oc=/<!--(?:-?>|[\s\S]*?(?:-->|$))/,Lw=ne("^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n+|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>\\n*|$)|<![A-Z][\\s\\S]*?(?:>\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>\\n*|$)|</?(tag)(?: +|\\n|/?>)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!script|pre|style|textarea)([a-z][\\w-]*)(?:attribute)*? */?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</(?!script|pre|style|textarea)[a-z][\\w-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))","i").replace("comment",oc).replace("tag",ja).replace("attribute",/ +[a-zA-Z:_][\w.:-]*(?: *= *"[^"\n]*"| *= *'[^'\n]*'| *= *[^\s"'=<>`]+)?/).getRegex(),um=ne(ic).replace("hr",Gs).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("|lheading","").replace("|table","").replace("blockquote"," {0,3}>").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",ja).getRegex(),Aw=ne(/^( {0,3}> ?(paragraph|[^\n]*)(?:\n|$))+/).replace("paragraph",um).getRegex(),ac={blockquote:Aw,code:kw,def:Sw,fences:_w,heading:Ew,hr:Gs,html:Lw,lheading:dm,list:Tw,newline:$w,paragraph:um,table:Us,text:Iw},pm=ne("^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr",Gs).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("blockquote"," {0,3}>").replace("code","(?: {4}| {0,3}	)[^\\n]").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",ja).getRegex(),Cw={...ac,lheading:xw,table:pm,paragraph:ne(ic).replace("hr",Gs).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("|lheading","").replace("table",pm).replace("blockquote"," {0,3}>").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",ja).getRegex()},Bw={...ac,html:ne(`^ *(?:comment *(?:\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1> *(?:\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?> *(?:\\n{2,}|\\s*$))`).replace("comment",oc).replace(/tag/g,"(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(),def:/^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/,heading:/^(#{1,6})(.*)(?:\n+|$)/,fences:Us,lheading:/^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/,paragraph:ne(ic).replace("hr",Gs).replace("heading",` *#{1,6} *[^
]`).replace("lheading",dm).replace("|table","").replace("blockquote"," {0,3}>").replace("|fences","").replace("|list","").replace("|html","").replace("|tag","").getRegex()},Dw=/^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/,Mw=/^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/,mm=/^( {2,}|\\)\n(?!\s*$)/,Rw=/^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/,Pa=/[\p{P}\p{S}]/u,rc=/[\s\p{P}\p{S}]/u,fm=/[^\s\p{P}\p{S}]/u,jw=ne(/^((?![*_])punctSpace)/,"u").replace(/punctSpace/g,rc).getRegex(),hm=/(?!~)[\p{P}\p{S}]/u,Pw=/(?!~)[\s\p{P}\p{S}]/u,qw=/(?:[^\s\p{P}\p{S}]|~)/u,Nw=/\[[^[\]]*?\]\((?:\\.|[^\\\(\)]|\((?:\\.|[^\\\(\)])*\))*\)|`[^`]*?`|<[^<>]*?>/g,gm=/^(?:\*+(?:((?!\*)punct)|[^\s*]))|^_+(?:((?!_)punct)|([^\s_]))/,Ow=ne(gm,"u").replace(/punct/g,Pa).getRegex(),Hw=ne(gm,"u").replace(/punct/g,hm).getRegex(),vm="^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)",Fw=ne(vm,"gu").replace(/notPunctSpace/g,fm).replace(/punctSpace/g,rc).replace(/punct/g,Pa).getRegex(),Uw=ne(vm,"gu").replace(/notPunctSpace/g,qw).replace(/punctSpace/g,Pw).replace(/punct/g,hm).getRegex(),Gw=ne("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)","gu").replace(/notPunctSpace/g,fm).replace(/punctSpace/g,rc).replace(/punct/g,Pa).getRegex(),zw=ne(/\\(punct)/,"gu").replace(/punct/g,Pa).getRegex(),Vw=ne(/^<(scheme:[^\s\x00-\x1f<>]*|email)>/).replace("scheme",/[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email",/[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex(),Kw=ne(oc).replace("(?:-->|$)","-->").getRegex(),Ww=ne("^comment|^</[a-zA-Z][\\w:-]*\\s*>|^<[a-zA-Z][\\w-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment",Kw).replace("attribute",/\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex(),qa=/(?:\[(?:\\.|[^\[\]\\])*\]|\\.|`[^`]*`|[^\[\]\\`])*?/,Yw=ne(/^!?\[(label)\]\(\s*(href)(?:(?:[ \t]*(?:\n[ \t]*)?)(title))?\s*\)/).replace("label",qa).replace("href",/<(?:\\.|[^\n<>\\])+>|[^ \t\n\x00-\x1f]*/).replace("title",/"(?:\\"?|[^"\\])*"|'(?:\\'?|[^'\\])*'|\((?:\\\)?|[^)\\])*\)/).getRegex(),bm=ne(/^!?\[(label)\]\[(ref)\]/).replace("label",qa).replace("ref",sc).getRegex(),ym=ne(/^!?\[(ref)\](?:\[\])?/).replace("ref",sc).getRegex(),Qw=ne("reflink|nolink(?!\\()","g").replace("reflink",bm).replace("nolink",ym).getRegex(),lc={_backpedal:Us,anyPunctuation:zw,autolink:Vw,blockSkip:Nw,br:mm,code:Mw,del:Us,emStrongLDelim:Ow,emStrongRDelimAst:Fw,emStrongRDelimUnd:Gw,escape:Dw,link:Yw,nolink:ym,punctuation:jw,reflink:bm,reflinkSearch:Qw,tag:Ww,text:Rw,url:Us},Zw={...lc,link:ne(/^!?\[(label)\]\((.*?)\)/).replace("label",qa).getRegex(),reflink:ne(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label",qa).getRegex()},cc={...lc,emStrongRDelimAst:Uw,emStrongLDelim:Hw,url:ne(/^((?:ftp|https?):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/,"i").replace("email",/[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![-_])/).getRegex(),_backpedal:/(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/,del:/^(~~?)(?=[^\s~])((?:\\.|[^\\])*?(?:\\.|[^\s~\\]))\1(?=[^~]|$)/,text:/^([`~]+|[^`~])(?:(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|https?:\/\/|ftp:\/\/|www\.|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)))/},Xw={...cc,br:ne(mm).replace("{2,}","*").getRegex(),text:ne(cc.text).replace("\\b_","\\b_| {2,}\\n").replace(/\{2,\}/g,"*").getRegex()},Na={normal:ac,gfm:Cw,pedantic:Bw},zs={normal:lc,gfm:cc,breaks:Xw,pedantic:Zw},Jw={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"},wm=e=>Jw[e];function Rt(e,t){if(t){if(Ke.escapeTest.test(e))return e.replace(Ke.escapeReplace,wm)}else if(Ke.escapeTestNoEncode.test(e))return e.replace(Ke.escapeReplaceNoEncode,wm);return e}function $m(e){try{e=encodeURI(e).replace(Ke.percentDecode,"%")}catch{return null}return e}function km(e,t){var o;const n=e.replace(Ke.findPipe,(a,r,l)=>{let c=!1,d=r;for(;--d>=0&&l[d]==="\\";)c=!c;return c?"|":" |"}),i=n.split(Ke.splitPipe);let s=0;if(i[0].trim()||i.shift(),i.length>0&&!((o=i.at(-1))!=null&&o.trim())&&i.pop(),t)if(i.length>t)i.splice(t);else for(;i.length<t;)i.push("");for(;s<i.length;s++)i[s]=i[s].trim().replace(Ke.slashPipe,"|");return i}function Vs(e,t,n){const i=e.length;if(i===0)return"";let s=0;for(;s<i&&e.charAt(i-s-1)===t;)s++;return e.slice(0,i-s)}function e$(e,t){if(e.indexOf(t[1])===-1)return-1;let n=0;for(let i=0;i<e.length;i++)if(e[i]==="\\")i++;else if(e[i]===t[0])n++;else if(e[i]===t[1]&&(n--,n<0))return i;return n>0?-2:-1}function _m(e,t,n,i,s){const o=t.href,a=t.title||null,r=e[1].replace(s.other.outputLinkReplace,"$1");i.state.inLink=!0;const l={type:e[0].charAt(0)==="!"?"image":"link",raw:n,href:o,title:a,text:r,tokens:i.inlineTokens(r)};return i.state.inLink=!1,l}function t$(e,t,n){const i=e.match(n.other.indentCodeCompensation);if(i===null)return t;const s=i[1];return t.split(`
`).map(o=>{const a=o.match(n.other.beginningSpace);if(a===null)return o;const[r]=a;return r.length>=s.length?o.slice(s.length):o}).join(`
`)}var Oa=class{constructor(e){pe(this,"options");pe(this,"rules");pe(this,"lexer");this.options=e||Ve}space(e){const t=this.rules.block.newline.exec(e);if(t&&t[0].length>0)return{type:"space",raw:t[0]}}code(e){const t=this.rules.block.code.exec(e);if(t){const n=t[0].replace(this.rules.other.codeRemoveIndent,"");return{type:"code",raw:t[0],codeBlockStyle:"indented",text:this.options.pedantic?n:Vs(n,`
`)}}}fences(e){const t=this.rules.block.fences.exec(e);if(t){const n=t[0],i=t$(n,t[3]||"",this.rules);return{type:"code",raw:n,lang:t[2]?t[2].trim().replace(this.rules.inline.anyPunctuation,"$1"):t[2],text:i}}}heading(e){const t=this.rules.block.heading.exec(e);if(t){let n=t[2].trim();if(this.rules.other.endingHash.test(n)){const i=Vs(n,"#");(this.options.pedantic||!i||this.rules.other.endingSpaceChar.test(i))&&(n=i.trim())}return{type:"heading",raw:t[0],depth:t[1].length,text:n,tokens:this.lexer.inline(n)}}}hr(e){const t=this.rules.block.hr.exec(e);if(t)return{type:"hr",raw:Vs(t[0],`
`)}}blockquote(e){const t=this.rules.block.blockquote.exec(e);if(t){let n=Vs(t[0],`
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
`,e=e.substring(f.length+1),l=!0),!l){const k=this.rules.other.nextBulletRegex(v),$=this.rules.other.hrRegex(v),_=this.rules.other.fencesBeginRegex(v),S=this.rules.other.headingBeginRegex(v),q=this.rules.other.htmlBeginRegex(v);for(;e;){const U=e.split(`
`,1)[0];let P;if(f=U,this.options.pedantic?(f=f.replace(this.rules.other.listReplaceNesting,"  "),P=f):P=f.replace(this.rules.other.tabCharGlobal,"    "),_.test(f)||S.test(f)||q.test(f)||k.test(f)||$.test(f))break;if(P.search(this.rules.other.nonSpaceChar)>=v||!f.trim())d+=`
`+P.slice(v);else{if(h||p.replace(this.rules.other.tabCharGlobal,"    ").search(this.rules.other.nonSpaceChar)>=4||_.test(p)||S.test(p)||$.test(p))break;d+=`
`+f}!h&&!f.trim()&&(h=!0),c+=U+`
`,e=e.substring(U.length+1),p=P.slice(v)}}s.loose||(a?s.loose=!0:this.rules.other.doubleBlankLine.test(c)&&(a=!0));let w=null,y;this.options.gfm&&(w=this.rules.other.listIsTask.exec(d),w&&(y=w[0]!=="[ ] ",d=d.replace(this.rules.other.listReplaceTask,""))),s.items.push({type:"list_item",raw:c,task:!!w,checked:y,loose:!1,text:d,tokens:[]}),s.raw+=c}const r=s.items.at(-1);if(r)r.raw=r.raw.trimEnd(),r.text=r.text.trimEnd();else return;s.raw=s.raw.trimEnd();for(let l=0;l<s.items.length;l++)if(this.lexer.state.top=!1,s.items[l].tokens=this.lexer.blockTokens(s.items[l].text,[]),!s.loose){const c=s.items[l].tokens.filter(p=>p.type==="space"),d=c.length>0&&c.some(p=>this.rules.other.anyLine.test(p.raw));s.loose=d}if(s.loose)for(let l=0;l<s.items.length;l++)s.items[l].loose=!0;return s}}html(e){const t=this.rules.block.html.exec(e);if(t)return{type:"html",block:!0,raw:t[0],pre:t[1]==="pre"||t[1]==="script"||t[1]==="style",text:t[0]}}def(e){const t=this.rules.block.def.exec(e);if(t){const n=t[1].toLowerCase().replace(this.rules.other.multipleSpaceGlobal," "),i=t[2]?t[2].replace(this.rules.other.hrefBrackets,"$1").replace(this.rules.inline.anyPunctuation,"$1"):"",s=t[3]?t[3].substring(1,t[3].length-1).replace(this.rules.inline.anyPunctuation,"$1"):t[3];return{type:"def",tag:n,raw:t[0],href:i,title:s}}}table(e){var a;const t=this.rules.block.table.exec(e);if(!t||!this.rules.other.tableDelimiter.test(t[2]))return;const n=km(t[1]),i=t[2].replace(this.rules.other.tableAlignChars,"").split("|"),s=(a=t[3])!=null&&a.trim()?t[3].replace(this.rules.other.tableRowBlankLine,"").split(`
`):[],o={type:"table",raw:t[0],header:[],align:[],rows:[]};if(n.length===i.length){for(const r of i)this.rules.other.tableAlignRight.test(r)?o.align.push("right"):this.rules.other.tableAlignCenter.test(r)?o.align.push("center"):this.rules.other.tableAlignLeft.test(r)?o.align.push("left"):o.align.push(null);for(let r=0;r<n.length;r++)o.header.push({text:n[r],tokens:this.lexer.inline(n[r]),header:!0,align:o.align[r]});for(const r of s)o.rows.push(km(r,o.header.length).map((l,c)=>({text:l,tokens:this.lexer.inline(l),header:!1,align:o.align[c]})));return o}}lheading(e){const t=this.rules.block.lheading.exec(e);if(t)return{type:"heading",raw:t[0],depth:t[2].charAt(0)==="="?1:2,text:t[1],tokens:this.lexer.inline(t[1])}}paragraph(e){const t=this.rules.block.paragraph.exec(e);if(t){const n=t[1].charAt(t[1].length-1)===`
`?t[1].slice(0,-1):t[1];return{type:"paragraph",raw:t[0],text:n,tokens:this.lexer.inline(n)}}}text(e){const t=this.rules.block.text.exec(e);if(t)return{type:"text",raw:t[0],text:t[0],tokens:this.lexer.inline(t[0])}}escape(e){const t=this.rules.inline.escape.exec(e);if(t)return{type:"escape",raw:t[0],text:t[1]}}tag(e){const t=this.rules.inline.tag.exec(e);if(t)return!this.lexer.state.inLink&&this.rules.other.startATag.test(t[0])?this.lexer.state.inLink=!0:this.lexer.state.inLink&&this.rules.other.endATag.test(t[0])&&(this.lexer.state.inLink=!1),!this.lexer.state.inRawBlock&&this.rules.other.startPreScriptTag.test(t[0])?this.lexer.state.inRawBlock=!0:this.lexer.state.inRawBlock&&this.rules.other.endPreScriptTag.test(t[0])&&(this.lexer.state.inRawBlock=!1),{type:"html",raw:t[0],inLink:this.lexer.state.inLink,inRawBlock:this.lexer.state.inRawBlock,block:!1,text:t[0]}}link(e){const t=this.rules.inline.link.exec(e);if(t){const n=t[2].trim();if(!this.options.pedantic&&this.rules.other.startAngleBracket.test(n)){if(!this.rules.other.endAngleBracket.test(n))return;const o=Vs(n.slice(0,-1),"\\");if((n.length-o.length)%2===0)return}else{const o=e$(t[2],"()");if(o===-2)return;if(o>-1){const r=(t[0].indexOf("!")===0?5:4)+t[1].length+o;t[2]=t[2].substring(0,o),t[0]=t[0].substring(0,r).trim(),t[3]=""}}let i=t[2],s="";if(this.options.pedantic){const o=this.rules.other.pedanticHrefTitle.exec(i);o&&(i=o[1],s=o[3])}else s=t[3]?t[3].slice(1,-1):"";return i=i.trim(),this.rules.other.startAngleBracket.test(i)&&(this.options.pedantic&&!this.rules.other.endAngleBracket.test(n)?i=i.slice(1):i=i.slice(1,-1)),_m(t,{href:i&&i.replace(this.rules.inline.anyPunctuation,"$1"),title:s&&s.replace(this.rules.inline.anyPunctuation,"$1")},t[0],this.lexer,this.rules)}}reflink(e,t){let n;if((n=this.rules.inline.reflink.exec(e))||(n=this.rules.inline.nolink.exec(e))){const i=(n[2]||n[1]).replace(this.rules.other.multipleSpaceGlobal," "),s=t[i.toLowerCase()];if(!s){const o=n[0].charAt(0);return{type:"text",raw:o,text:o}}return _m(n,s,n[0],this.lexer,this.rules)}}emStrong(e,t,n=""){let i=this.rules.inline.emStrongLDelim.exec(e);if(!i||i[3]&&n.match(this.rules.other.unicodeAlphaNumeric))return;if(!(i[1]||i[2]||"")||!n||this.rules.inline.punctuation.exec(n)){const o=[...i[0]].length-1;let a,r,l=o,c=0;const d=i[0][0]==="*"?this.rules.inline.emStrongRDelimAst:this.rules.inline.emStrongRDelimUnd;for(d.lastIndex=0,t=t.slice(-1*e.length+o);(i=d.exec(t))!=null;){if(a=i[1]||i[2]||i[3]||i[4]||i[5]||i[6],!a)continue;if(r=[...a].length,i[3]||i[4]){l+=r;continue}else if((i[5]||i[6])&&o%3&&!((o+r)%3)){c+=r;continue}if(l-=r,l>0)continue;r=Math.min(r,r+l+c);const p=[...i[0]][0].length,f=e.slice(0,o+i.index+p+r);if(Math.min(o,r)%2){const v=f.slice(1,-1);return{type:"em",raw:f,text:v,tokens:this.lexer.inlineTokens(v)}}const h=f.slice(2,-2);return{type:"strong",raw:f,text:h,tokens:this.lexer.inlineTokens(h)}}}}codespan(e){const t=this.rules.inline.code.exec(e);if(t){let n=t[2].replace(this.rules.other.newLineCharGlobal," ");const i=this.rules.other.nonSpaceChar.test(n),s=this.rules.other.startingSpaceChar.test(n)&&this.rules.other.endingSpaceChar.test(n);return i&&s&&(n=n.substring(1,n.length-1)),{type:"codespan",raw:t[0],text:n}}}br(e){const t=this.rules.inline.br.exec(e);if(t)return{type:"br",raw:t[0]}}del(e){const t=this.rules.inline.del.exec(e);if(t)return{type:"del",raw:t[0],text:t[2],tokens:this.lexer.inlineTokens(t[2])}}autolink(e){const t=this.rules.inline.autolink.exec(e);if(t){let n,i;return t[2]==="@"?(n=t[1],i="mailto:"+n):(n=t[1],i=n),{type:"link",raw:t[0],text:n,href:i,tokens:[{type:"text",raw:n,text:n}]}}}url(e){var n;let t;if(t=this.rules.inline.url.exec(e)){let i,s;if(t[2]==="@")i=t[0],s="mailto:"+i;else{let o;do o=t[0],t[0]=((n=this.rules.inline._backpedal.exec(t[0]))==null?void 0:n[0])??"";while(o!==t[0]);i=t[0],t[1]==="www."?s="http://"+t[0]:s=t[0]}return{type:"link",raw:t[0],text:i,href:s,tokens:[{type:"text",raw:i,text:i}]}}}inlineText(e){const t=this.rules.inline.text.exec(e);if(t){const n=this.lexer.state.inRawBlock;return{type:"text",raw:t[0],text:t[0],escaped:n}}}},sn=class rm{constructor(t){pe(this,"tokens");pe(this,"options");pe(this,"state");pe(this,"tokenizer");pe(this,"inlineQueue");this.tokens=[],this.tokens.links=Object.create(null),this.options=t||Ve,this.options.tokenizer=this.options.tokenizer||new Oa,this.tokenizer=this.options.tokenizer,this.tokenizer.options=this.options,this.tokenizer.lexer=this,this.inlineQueue=[],this.state={inLink:!1,inRawBlock:!1,top:!0};const n={other:Ke,block:Na.normal,inline:zs.normal};this.options.pedantic?(n.block=Na.pedantic,n.inline=zs.pedantic):this.options.gfm&&(n.block=Na.gfm,this.options.breaks?n.inline=zs.breaks:n.inline=zs.gfm),this.tokenizer.rules=n}static get rules(){return{block:Na,inline:zs}}static lex(t,n){return new rm(n).lex(t)}static lexInline(t,n){return new rm(n).inlineTokens(t)}lex(t){t=t.replace(Ke.carriageReturn,`
`),this.blockTokens(t,this.tokens);for(let n=0;n<this.inlineQueue.length;n++){const i=this.inlineQueue[n];this.inlineTokens(i.src,i.tokens)}return this.inlineQueue=[],this.tokens}blockTokens(t,n=[],i=!1){var s,o,a;for(this.options.pedantic&&(t=t.replace(Ke.tabCharGlobal,"    ").replace(Ke.spaceLine,""));t;){let r;if((o=(s=this.options.extensions)==null?void 0:s.block)!=null&&o.some(c=>(r=c.call({lexer:this},t,n))?(t=t.substring(r.raw.length),n.push(r),!0):!1))continue;if(r=this.tokenizer.space(t)){t=t.substring(r.raw.length);const c=n.at(-1);r.raw.length===1&&c!==void 0?c.raw+=`
`:n.push(r);continue}if(r=this.tokenizer.code(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="paragraph"||(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.at(-1).src=c.text):n.push(r);continue}if(r=this.tokenizer.fences(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.heading(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.hr(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.blockquote(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.list(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.html(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.def(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="paragraph"||(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.raw,this.inlineQueue.at(-1).src=c.text):this.tokens.links[r.tag]||(this.tokens.links[r.tag]={href:r.href,title:r.title});continue}if(r=this.tokenizer.table(t)){t=t.substring(r.raw.length),n.push(r);continue}if(r=this.tokenizer.lheading(t)){t=t.substring(r.raw.length),n.push(r);continue}let l=t;if((a=this.options.extensions)!=null&&a.startBlock){let c=1/0;const d=t.slice(1);let p;this.options.extensions.startBlock.forEach(f=>{p=f.call({lexer:this},d),typeof p=="number"&&p>=0&&(c=Math.min(c,p))}),c<1/0&&c>=0&&(l=t.substring(0,c+1))}if(this.state.top&&(r=this.tokenizer.paragraph(l))){const c=n.at(-1);i&&(c==null?void 0:c.type)==="paragraph"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=c.text):n.push(r),i=l.length!==t.length,t=t.substring(r.raw.length);continue}if(r=this.tokenizer.text(t)){t=t.substring(r.raw.length);const c=n.at(-1);(c==null?void 0:c.type)==="text"?(c.raw+=`
`+r.raw,c.text+=`
`+r.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=c.text):n.push(r);continue}if(t){const c="Infinite loop on byte: "+t.charCodeAt(0);if(this.options.silent){console.error(c);break}else throw new Error(c)}}return this.state.top=!0,n}inline(t,n=[]){return this.inlineQueue.push({src:t,tokens:n}),n}inlineTokens(t,n=[]){var r,l,c;let i=t,s=null;if(this.tokens.links){const d=Object.keys(this.tokens.links);if(d.length>0)for(;(s=this.tokenizer.rules.inline.reflinkSearch.exec(i))!=null;)d.includes(s[0].slice(s[0].lastIndexOf("[")+1,-1))&&(i=i.slice(0,s.index)+"["+"a".repeat(s[0].length-2)+"]"+i.slice(this.tokenizer.rules.inline.reflinkSearch.lastIndex))}for(;(s=this.tokenizer.rules.inline.anyPunctuation.exec(i))!=null;)i=i.slice(0,s.index)+"++"+i.slice(this.tokenizer.rules.inline.anyPunctuation.lastIndex);for(;(s=this.tokenizer.rules.inline.blockSkip.exec(i))!=null;)i=i.slice(0,s.index)+"["+"a".repeat(s[0].length-2)+"]"+i.slice(this.tokenizer.rules.inline.blockSkip.lastIndex);let o=!1,a="";for(;t;){o||(a=""),o=!1;let d;if((l=(r=this.options.extensions)==null?void 0:r.inline)!=null&&l.some(f=>(d=f.call({lexer:this},t,n))?(t=t.substring(d.raw.length),n.push(d),!0):!1))continue;if(d=this.tokenizer.escape(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.tag(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.link(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.reflink(t,this.tokens.links)){t=t.substring(d.raw.length);const f=n.at(-1);d.type==="text"&&(f==null?void 0:f.type)==="text"?(f.raw+=d.raw,f.text+=d.text):n.push(d);continue}if(d=this.tokenizer.emStrong(t,i,a)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.codespan(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.br(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.del(t)){t=t.substring(d.raw.length),n.push(d);continue}if(d=this.tokenizer.autolink(t)){t=t.substring(d.raw.length),n.push(d);continue}if(!this.state.inLink&&(d=this.tokenizer.url(t))){t=t.substring(d.raw.length),n.push(d);continue}let p=t;if((c=this.options.extensions)!=null&&c.startInline){let f=1/0;const h=t.slice(1);let v;this.options.extensions.startInline.forEach(w=>{v=w.call({lexer:this},h),typeof v=="number"&&v>=0&&(f=Math.min(f,v))}),f<1/0&&f>=0&&(p=t.substring(0,f+1))}if(d=this.tokenizer.inlineText(p)){t=t.substring(d.raw.length),d.raw.slice(-1)!=="_"&&(a=d.raw.slice(-1)),o=!0;const f=n.at(-1);(f==null?void 0:f.type)==="text"?(f.raw+=d.raw,f.text+=d.text):n.push(d);continue}if(t){const f="Infinite loop on byte: "+t.charCodeAt(0);if(this.options.silent){console.error(f);break}else throw new Error(f)}}return n}},Ha=class{constructor(e){pe(this,"options");pe(this,"parser");this.options=e||Ve}space(e){return""}code({text:e,lang:t,escaped:n}){var o;const i=(o=(t||"").match(Ke.notSpaceStart))==null?void 0:o[0],s=e.replace(Ke.endingNewline,"")+`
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
`}strong({tokens:e}){return`<strong>${this.parser.parseInline(e)}</strong>`}em({tokens:e}){return`<em>${this.parser.parseInline(e)}</em>`}codespan({text:e}){return`<code>${Rt(e,!0)}</code>`}br(e){return"<br>"}del({tokens:e}){return`<del>${this.parser.parseInline(e)}</del>`}link({href:e,title:t,tokens:n}){const i=this.parser.parseInline(n),s=$m(e);if(s===null)return i;e=s;let o='<a href="'+e+'"';return t&&(o+=' title="'+Rt(t)+'"'),o+=">"+i+"</a>",o}image({href:e,title:t,text:n,tokens:i}){i&&(n=this.parser.parseInline(i,this.parser.textRenderer));const s=$m(e);if(s===null)return Rt(n);e=s;let o=`<img src="${e}" alt="${n}"`;return t&&(o+=` title="${Rt(t)}"`),o+=">",o}text(e){return"tokens"in e&&e.tokens?this.parser.parseInline(e.tokens):"escaped"in e&&e.escaped?e.text:Rt(e.text)}},dc=class{strong({text:e}){return e}em({text:e}){return e}codespan({text:e}){return e}del({text:e}){return e}html({text:e}){return e}text({text:e}){return e}link({text:e}){return""+e}image({text:e}){return""+e}br(){return""}},on=class lm{constructor(t){pe(this,"options");pe(this,"renderer");pe(this,"textRenderer");this.options=t||Ve,this.options.renderer=this.options.renderer||new Ha,this.renderer=this.options.renderer,this.renderer.options=this.options,this.renderer.parser=this,this.textRenderer=new dc}static parse(t,n){return new lm(n).parse(t)}static parseInline(t,n){return new lm(n).parseInline(t)}parse(t,n=!0){var s,o;let i="";for(let a=0;a<t.length;a++){const r=t[a];if((o=(s=this.options.extensions)==null?void 0:s.renderers)!=null&&o[r.type]){const c=r,d=this.options.extensions.renderers[c.type].call({parser:this},c);if(d!==!1||!["space","hr","heading","code","table","blockquote","list","html","paragraph","text"].includes(c.type)){i+=d||"";continue}}const l=r;switch(l.type){case"space":{i+=this.renderer.space(l);continue}case"hr":{i+=this.renderer.hr(l);continue}case"heading":{i+=this.renderer.heading(l);continue}case"code":{i+=this.renderer.code(l);continue}case"table":{i+=this.renderer.table(l);continue}case"blockquote":{i+=this.renderer.blockquote(l);continue}case"list":{i+=this.renderer.list(l);continue}case"html":{i+=this.renderer.html(l);continue}case"paragraph":{i+=this.renderer.paragraph(l);continue}case"text":{let c=l,d=this.renderer.text(c);for(;a+1<t.length&&t[a+1].type==="text";)c=t[++a],d+=`
`+this.renderer.text(c);n?i+=this.renderer.paragraph({type:"paragraph",raw:d,text:d,tokens:[{type:"text",raw:d,text:d,escaped:!0}]}):i+=d;continue}default:{const c='Token with "'+l.type+'" type was not found.';if(this.options.silent)return console.error(c),"";throw new Error(c)}}}return i}parseInline(t,n=this.renderer){var s,o;let i="";for(let a=0;a<t.length;a++){const r=t[a];if((o=(s=this.options.extensions)==null?void 0:s.renderers)!=null&&o[r.type]){const c=this.options.extensions.renderers[r.type].call({parser:this},r);if(c!==!1||!["escape","html","link","image","strong","em","codespan","br","del","text"].includes(r.type)){i+=c||"";continue}}const l=r;switch(l.type){case"escape":{i+=n.text(l);break}case"html":{i+=n.html(l);break}case"link":{i+=n.link(l);break}case"image":{i+=n.image(l);break}case"strong":{i+=n.strong(l);break}case"em":{i+=n.em(l);break}case"codespan":{i+=n.codespan(l);break}case"br":{i+=n.br(l);break}case"del":{i+=n.del(l);break}case"text":{i+=n.text(l);break}default:{const c='Token with "'+l.type+'" type was not found.';if(this.options.silent)return console.error(c),"";throw new Error(c)}}}return i}},Fa=(Qp=class{constructor(e){pe(this,"options");pe(this,"block");this.options=e||Ve}preprocess(e){return e}postprocess(e){return e}processAllTokens(e){return e}provideLexer(){return this.block?sn.lex:sn.lexInline}provideParser(){return this.block?on.parse:on.parseInline}},pe(Qp,"passThroughHooks",new Set(["preprocess","postprocess","processAllTokens"])),Qp),n$=class{constructor(...e){pe(this,"defaults",nn());pe(this,"options",this.setOptions);pe(this,"parse",this.parseMarkdown(!0));pe(this,"parseInline",this.parseMarkdown(!1));pe(this,"Parser",on);pe(this,"Renderer",Ha);pe(this,"TextRenderer",dc);pe(this,"Lexer",sn);pe(this,"Tokenizer",Oa);pe(this,"Hooks",Fa);this.use(...e)}walkTokens(e,t){var i,s;let n=[];for(const o of e)switch(n=n.concat(t.call(this,o)),o.type){case"table":{const a=o;for(const r of a.header)n=n.concat(this.walkTokens(r.tokens,t));for(const r of a.rows)for(const l of r)n=n.concat(this.walkTokens(l.tokens,t));break}case"list":{const a=o;n=n.concat(this.walkTokens(a.items,t));break}default:{const a=o;(s=(i=this.defaults.extensions)==null?void 0:i.childTokens)!=null&&s[a.type]?this.defaults.extensions.childTokens[a.type].forEach(r=>{const l=a[r].flat(1/0);n=n.concat(this.walkTokens(l,t))}):a.tokens&&(n=n.concat(this.walkTokens(a.tokens,t)))}}return n}use(...e){const t=this.defaults.extensions||{renderers:{},childTokens:{}};return e.forEach(n=>{const i={...n};if(i.async=this.defaults.async||i.async||!1,n.extensions&&(n.extensions.forEach(s=>{if(!s.name)throw new Error("extension name required");if("renderer"in s){const o=t.renderers[s.name];o?t.renderers[s.name]=function(...a){let r=s.renderer.apply(this,a);return r===!1&&(r=o.apply(this,a)),r}:t.renderers[s.name]=s.renderer}if("tokenizer"in s){if(!s.level||s.level!=="block"&&s.level!=="inline")throw new Error("extension level must be 'block' or 'inline'");const o=t[s.level];o?o.unshift(s.tokenizer):t[s.level]=[s.tokenizer],s.start&&(s.level==="block"?t.startBlock?t.startBlock.push(s.start):t.startBlock=[s.start]:s.level==="inline"&&(t.startInline?t.startInline.push(s.start):t.startInline=[s.start]))}"childTokens"in s&&s.childTokens&&(t.childTokens[s.name]=s.childTokens)}),i.extensions=t),n.renderer){const s=this.defaults.renderer||new Ha(this.defaults);for(const o in n.renderer){if(!(o in s))throw new Error(`renderer '${o}' does not exist`);if(["options","parser"].includes(o))continue;const a=o,r=n.renderer[a],l=s[a];s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d||""}}i.renderer=s}if(n.tokenizer){const s=this.defaults.tokenizer||new Oa(this.defaults);for(const o in n.tokenizer){if(!(o in s))throw new Error(`tokenizer '${o}' does not exist`);if(["options","rules","lexer"].includes(o))continue;const a=o,r=n.tokenizer[a],l=s[a];s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d}}i.tokenizer=s}if(n.hooks){const s=this.defaults.hooks||new Fa;for(const o in n.hooks){if(!(o in s))throw new Error(`hook '${o}' does not exist`);if(["options","block"].includes(o))continue;const a=o,r=n.hooks[a],l=s[a];Fa.passThroughHooks.has(o)?s[a]=c=>{if(this.defaults.async)return Promise.resolve(r.call(s,c)).then(p=>l.call(s,p));const d=r.call(s,c);return l.call(s,d)}:s[a]=(...c)=>{let d=r.apply(s,c);return d===!1&&(d=l.apply(s,c)),d}}i.hooks=s}if(n.walkTokens){const s=this.defaults.walkTokens,o=n.walkTokens;i.walkTokens=function(a){let r=[];return r.push(o.call(this,a)),s&&(r=r.concat(s.call(this,a))),r}}this.defaults={...this.defaults,...i}}),this}setOptions(e){return this.defaults={...this.defaults,...e},this}lexer(e,t){return sn.lex(e,t??this.defaults)}parser(e,t){return on.parse(e,t??this.defaults)}parseMarkdown(e){return(n,i)=>{const s={...i},o={...this.defaults,...s},a=this.onError(!!o.silent,!!o.async);if(this.defaults.async===!0&&s.async===!1)return a(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));if(typeof n>"u"||n===null)return a(new Error("marked(): input parameter is undefined or null"));if(typeof n!="string")return a(new Error("marked(): input parameter is of type "+Object.prototype.toString.call(n)+", string expected"));o.hooks&&(o.hooks.options=o,o.hooks.block=e);const r=o.hooks?o.hooks.provideLexer():e?sn.lex:sn.lexInline,l=o.hooks?o.hooks.provideParser():e?on.parse:on.parseInline;if(o.async)return Promise.resolve(o.hooks?o.hooks.preprocess(n):n).then(c=>r(c,o)).then(c=>o.hooks?o.hooks.processAllTokens(c):c).then(c=>o.walkTokens?Promise.all(this.walkTokens(c,o.walkTokens)).then(()=>c):c).then(c=>l(c,o)).then(c=>o.hooks?o.hooks.postprocess(c):c).catch(a);try{o.hooks&&(n=o.hooks.preprocess(n));let c=r(n,o);o.hooks&&(c=o.hooks.processAllTokens(c)),o.walkTokens&&this.walkTokens(c,o.walkTokens);let d=l(c,o);return o.hooks&&(d=o.hooks.postprocess(d)),d}catch(c){return a(c)}}}onError(e,t){return n=>{if(n.message+=`
Please report this to https://github.com/markedjs/marked.`,e){const i="<p>An error occurred:</p><pre>"+Rt(n.message+"",!0)+"</pre>";return t?Promise.resolve(i):i}if(t)return Promise.reject(n);throw n}}},Wn=new n$;function J(e,t){return Wn.parse(e,t)}J.options=J.setOptions=function(e){return Wn.setOptions(e),J.defaults=Wn.defaults,Kn(J.defaults),J},J.getDefaults=nn,J.defaults=Ve,J.use=function(...e){return Wn.use(...e),J.defaults=Wn.defaults,Kn(J.defaults),J},J.walkTokens=function(e,t){return Wn.walkTokens(e,t)},J.parseInline=Wn.parseInline,J.Parser=on,J.parser=on.parse,J.Renderer=Ha,J.TextRenderer=dc,J.Lexer=sn,J.lexer=sn.lex,J.Tokenizer=Oa,J.Hooks=Fa,J.parse=J,J.options,J.setOptions,J.use,J.walkTokens,J.parseInline,on.parse,sn.lex;/*! @license DOMPurify 3.3.1 | (c) Cure53 and other contributors | Released under the Apache license 2.0 and Mozilla Public License 2.0 | github.com/cure53/DOMPurify/blob/3.3.1/LICENSE */const{entries:Em,setPrototypeOf:xm,isFrozen:i$,getPrototypeOf:s$,getOwnPropertyDescriptor:o$}=Object;let{freeze:We,seal:ht,create:uc}=Object,{apply:pc,construct:mc}=typeof Reflect<"u"&&Reflect;We||(We=function(t){return t}),ht||(ht=function(t){return t}),pc||(pc=function(t,n){for(var i=arguments.length,s=new Array(i>2?i-2:0),o=2;o<i;o++)s[o-2]=arguments[o];return t.apply(n,s)}),mc||(mc=function(t){for(var n=arguments.length,i=new Array(n>1?n-1:0),s=1;s<n;s++)i[s-1]=arguments[s];return new t(...i)});const Ua=Qe(Array.prototype.forEach),a$=Qe(Array.prototype.lastIndexOf),Im=Qe(Array.prototype.pop),Ks=Qe(Array.prototype.push),r$=Qe(Array.prototype.splice),Ga=Qe(String.prototype.toLowerCase),fc=Qe(String.prototype.toString),hc=Qe(String.prototype.match),Ws=Qe(String.prototype.replace),l$=Qe(String.prototype.indexOf),c$=Qe(String.prototype.trim),St=Qe(Object.prototype.hasOwnProperty),Ye=Qe(RegExp.prototype.test),Ys=d$(TypeError);function Qe(e){return function(t){t instanceof RegExp&&(t.lastIndex=0);for(var n=arguments.length,i=new Array(n>1?n-1:0),s=1;s<n;s++)i[s-1]=arguments[s];return pc(e,t,i)}}function d$(e){return function(){for(var t=arguments.length,n=new Array(t),i=0;i<t;i++)n[i]=arguments[i];return mc(e,n)}}function V(e,t){let n=arguments.length>2&&arguments[2]!==void 0?arguments[2]:Ga;xm&&xm(e,null);let i=t.length;for(;i--;){let s=t[i];if(typeof s=="string"){const o=n(s);o!==s&&(i$(t)||(t[i]=o),s=o)}e[s]=!0}return e}function u$(e){for(let t=0;t<e.length;t++)St(e,t)||(e[t]=null);return e}function jt(e){const t=uc(null);for(const[n,i]of Em(e))St(e,n)&&(Array.isArray(i)?t[n]=u$(i):i&&typeof i=="object"&&i.constructor===Object?t[n]=jt(i):t[n]=i);return t}function Qs(e,t){for(;e!==null;){const i=o$(e,t);if(i){if(i.get)return Qe(i.get);if(typeof i.value=="function")return Qe(i.value)}e=s$(e)}function n(){return null}return n}const Sm=We(["a","abbr","acronym","address","area","article","aside","audio","b","bdi","bdo","big","blink","blockquote","body","br","button","canvas","caption","center","cite","code","col","colgroup","content","data","datalist","dd","decorator","del","details","dfn","dialog","dir","div","dl","dt","element","em","fieldset","figcaption","figure","font","footer","form","h1","h2","h3","h4","h5","h6","head","header","hgroup","hr","html","i","img","input","ins","kbd","label","legend","li","main","map","mark","marquee","menu","menuitem","meter","nav","nobr","ol","optgroup","option","output","p","picture","pre","progress","q","rp","rt","ruby","s","samp","search","section","select","shadow","slot","small","source","spacer","span","strike","strong","style","sub","summary","sup","table","tbody","td","template","textarea","tfoot","th","thead","time","tr","track","tt","u","ul","var","video","wbr"]),gc=We(["svg","a","altglyph","altglyphdef","altglyphitem","animatecolor","animatemotion","animatetransform","circle","clippath","defs","desc","ellipse","enterkeyhint","exportparts","filter","font","g","glyph","glyphref","hkern","image","inputmode","line","lineargradient","marker","mask","metadata","mpath","part","path","pattern","polygon","polyline","radialgradient","rect","stop","style","switch","symbol","text","textpath","title","tref","tspan","view","vkern"]),vc=We(["feBlend","feColorMatrix","feComponentTransfer","feComposite","feConvolveMatrix","feDiffuseLighting","feDisplacementMap","feDistantLight","feDropShadow","feFlood","feFuncA","feFuncB","feFuncG","feFuncR","feGaussianBlur","feImage","feMerge","feMergeNode","feMorphology","feOffset","fePointLight","feSpecularLighting","feSpotLight","feTile","feTurbulence"]),p$=We(["animate","color-profile","cursor","discard","font-face","font-face-format","font-face-name","font-face-src","font-face-uri","foreignobject","hatch","hatchpath","mesh","meshgradient","meshpatch","meshrow","missing-glyph","script","set","solidcolor","unknown","use"]),bc=We(["math","menclose","merror","mfenced","mfrac","mglyph","mi","mlabeledtr","mmultiscripts","mn","mo","mover","mpadded","mphantom","mroot","mrow","ms","mspace","msqrt","mstyle","msub","msup","msubsup","mtable","mtd","mtext","mtr","munder","munderover","mprescripts"]),m$=We(["maction","maligngroup","malignmark","mlongdiv","mscarries","mscarry","msgroup","mstack","msline","msrow","semantics","annotation","annotation-xml","mprescripts","none"]),Tm=We(["#text"]),Lm=We(["accept","action","align","alt","autocapitalize","autocomplete","autopictureinpicture","autoplay","background","bgcolor","border","capture","cellpadding","cellspacing","checked","cite","class","clear","color","cols","colspan","controls","controlslist","coords","crossorigin","datetime","decoding","default","dir","disabled","disablepictureinpicture","disableremoteplayback","download","draggable","enctype","enterkeyhint","exportparts","face","for","headers","height","hidden","high","href","hreflang","id","inert","inputmode","integrity","ismap","kind","label","lang","list","loading","loop","low","max","maxlength","media","method","min","minlength","multiple","muted","name","nonce","noshade","novalidate","nowrap","open","optimum","part","pattern","placeholder","playsinline","popover","popovertarget","popovertargetaction","poster","preload","pubdate","radiogroup","readonly","rel","required","rev","reversed","role","rows","rowspan","spellcheck","scope","selected","shape","size","sizes","slot","span","srclang","start","src","srcset","step","style","summary","tabindex","title","translate","type","usemap","valign","value","width","wrap","xmlns","slot"]),yc=We(["accent-height","accumulate","additive","alignment-baseline","amplitude","ascent","attributename","attributetype","azimuth","basefrequency","baseline-shift","begin","bias","by","class","clip","clippathunits","clip-path","clip-rule","color","color-interpolation","color-interpolation-filters","color-profile","color-rendering","cx","cy","d","dx","dy","diffuseconstant","direction","display","divisor","dur","edgemode","elevation","end","exponent","fill","fill-opacity","fill-rule","filter","filterunits","flood-color","flood-opacity","font-family","font-size","font-size-adjust","font-stretch","font-style","font-variant","font-weight","fx","fy","g1","g2","glyph-name","glyphref","gradientunits","gradienttransform","height","href","id","image-rendering","in","in2","intercept","k","k1","k2","k3","k4","kerning","keypoints","keysplines","keytimes","lang","lengthadjust","letter-spacing","kernelmatrix","kernelunitlength","lighting-color","local","marker-end","marker-mid","marker-start","markerheight","markerunits","markerwidth","maskcontentunits","maskunits","max","mask","mask-type","media","method","mode","min","name","numoctaves","offset","operator","opacity","order","orient","orientation","origin","overflow","paint-order","path","pathlength","patterncontentunits","patterntransform","patternunits","points","preservealpha","preserveaspectratio","primitiveunits","r","rx","ry","radius","refx","refy","repeatcount","repeatdur","restart","result","rotate","scale","seed","shape-rendering","slope","specularconstant","specularexponent","spreadmethod","startoffset","stddeviation","stitchtiles","stop-color","stop-opacity","stroke-dasharray","stroke-dashoffset","stroke-linecap","stroke-linejoin","stroke-miterlimit","stroke-opacity","stroke","stroke-width","style","surfacescale","systemlanguage","tabindex","tablevalues","targetx","targety","transform","transform-origin","text-anchor","text-decoration","text-rendering","textlength","type","u1","u2","unicode","values","viewbox","visibility","version","vert-adv-y","vert-origin-x","vert-origin-y","width","word-spacing","wrap","writing-mode","xchannelselector","ychannelselector","x","x1","x2","xmlns","y","y1","y2","z","zoomandpan"]),Am=We(["accent","accentunder","align","bevelled","close","columnsalign","columnlines","columnspan","denomalign","depth","dir","display","displaystyle","encoding","fence","frame","height","href","id","largeop","length","linethickness","lspace","lquote","mathbackground","mathcolor","mathsize","mathvariant","maxsize","minsize","movablelimits","notation","numalign","open","rowalign","rowlines","rowspacing","rowspan","rspace","rquote","scriptlevel","scriptminsize","scriptsizemultiplier","selection","separator","separators","stretchy","subscriptshift","supscriptshift","symmetric","voffset","width","xmlns"]),za=We(["xlink:href","xml:id","xlink:title","xml:space","xmlns:xlink"]),f$=ht(/\{\{[\w\W]*|[\w\W]*\}\}/gm),h$=ht(/<%[\w\W]*|[\w\W]*%>/gm),g$=ht(/\$\{[\w\W]*/gm),v$=ht(/^data-[\-\w.\u00B7-\uFFFF]+$/),b$=ht(/^aria-[\-\w]+$/),Cm=ht(/^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i),y$=ht(/^(?:\w+script|data):/i),w$=ht(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g),Bm=ht(/^html$/i),$$=ht(/^[a-z][.\w]*(-[.\w]+)+$/i);var Dm=Object.freeze({__proto__:null,ARIA_ATTR:b$,ATTR_WHITESPACE:w$,CUSTOM_ELEMENT:$$,DATA_ATTR:v$,DOCTYPE_NAME:Bm,ERB_EXPR:h$,IS_ALLOWED_URI:Cm,IS_SCRIPT_OR_DATA:y$,MUSTACHE_EXPR:f$,TMPLIT_EXPR:g$});const Zs={element:1,text:3,progressingInstruction:7,comment:8,document:9},k$=function(){return typeof window>"u"?null:window},_$=function(t,n){if(typeof t!="object"||typeof t.createPolicy!="function")return null;let i=null;const s="data-tt-policy-suffix";n&&n.hasAttribute(s)&&(i=n.getAttribute(s));const o="dompurify"+(i?"#"+i:"");try{return t.createPolicy(o,{createHTML(a){return a},createScriptURL(a){return a}})}catch{return console.warn("TrustedTypes policy "+o+" could not be created."),null}},Mm=function(){return{afterSanitizeAttributes:[],afterSanitizeElements:[],afterSanitizeShadowDOM:[],beforeSanitizeAttributes:[],beforeSanitizeElements:[],beforeSanitizeShadowDOM:[],uponSanitizeAttribute:[],uponSanitizeElement:[],uponSanitizeShadowNode:[]}};function Rm(){let e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:k$();const t=N=>Rm(N);if(t.version="3.3.1",t.removed=[],!e||!e.document||e.document.nodeType!==Zs.document||!e.Element)return t.isSupported=!1,t;let{document:n}=e;const i=n,s=i.currentScript,{DocumentFragment:o,HTMLTemplateElement:a,Node:r,Element:l,NodeFilter:c,NamedNodeMap:d=e.NamedNodeMap||e.MozNamedAttrMap,HTMLFormElement:p,DOMParser:f,trustedTypes:h}=e,v=l.prototype,w=Qs(v,"cloneNode"),y=Qs(v,"remove"),k=Qs(v,"nextSibling"),$=Qs(v,"childNodes"),_=Qs(v,"parentNode");if(typeof a=="function"){const N=n.createElement("template");N.content&&N.content.ownerDocument&&(n=N.content.ownerDocument)}let S,q="";const{implementation:U,createNodeIterator:P,createDocumentFragment:ee,getElementsByTagName:Z}=n,{importNode:T}=i;let G=Mm();t.isSupported=typeof Em=="function"&&typeof _=="function"&&U&&U.createHTMLDocument!==void 0;const{MUSTACHE_EXPR:x,ERB_EXPR:M,TMPLIT_EXPR:R,DATA_ATTR:fe,ARIA_ATTR:nt,IS_SCRIPT_OR_DATA:it,ATTR_WHITESPACE:It,CUSTOM_ELEMENT:wn}=Dm;let{IS_ALLOWED_URI:Xt}=Dm,ue=null;const de=V({},[...Sm,...gc,...vc,...bc,...Tm]);let Te=null;const Jt=V({},[...Lm,...yc,...Am,...za]);let ae=Object.seal(uc(null,{tagNameCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},attributeNameCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},allowCustomizedBuiltInElements:{writable:!0,configurable:!1,enumerable:!0,value:!1}})),Ii=null,B=null;const he=Object.seal(uc(null,{tagCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},attributeCheck:{writable:!0,configurable:!1,enumerable:!0,value:null}}));let js=!0,Ps=!0,Ba=!1,Da=!0,$n=!1,Yl=!0,Si=!1,Zp=!1,Xp=!1,qs=!1,Ql=!1,Zl=!1,sw=!0,ow=!1;const d2="user-content-";let Jp=!0,Ma=!1,Ns={},en=null;const em=V({},["annotation-xml","audio","colgroup","desc","foreignobject","head","iframe","math","mi","mn","mo","ms","mtext","noembed","noframes","noscript","plaintext","script","style","svg","template","thead","title","video","xmp"]);let aw=null;const rw=V({},["audio","video","img","source","image","track"]);let tm=null;const lw=V({},["alt","class","for","id","label","name","pattern","placeholder","role","summary","title","value","style","xmlns"]),Xl="http://www.w3.org/1998/Math/MathML",Jl="http://www.w3.org/2000/svg",kn="http://www.w3.org/1999/xhtml";let Os=kn,nm=!1,im=null;const u2=V({},[Xl,Jl,kn],fc);let ec=V({},["mi","mo","mn","ms","mtext"]),tc=V({},["annotation-xml"]);const p2=V({},["title","style","font","a","script"]);let Ra=null;const m2=["application/xhtml+xml","text/html"],f2="text/html";let Ce=null,Hs=null;const h2=n.createElement("form"),cw=function(b){return b instanceof RegExp||b instanceof Function},sm=function(){let b=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};if(!(Hs&&Hs===b)){if((!b||typeof b!="object")&&(b={}),b=jt(b),Ra=m2.indexOf(b.PARSER_MEDIA_TYPE)===-1?f2:b.PARSER_MEDIA_TYPE,Ce=Ra==="application/xhtml+xml"?fc:Ga,ue=St(b,"ALLOWED_TAGS")?V({},b.ALLOWED_TAGS,Ce):de,Te=St(b,"ALLOWED_ATTR")?V({},b.ALLOWED_ATTR,Ce):Jt,im=St(b,"ALLOWED_NAMESPACES")?V({},b.ALLOWED_NAMESPACES,fc):u2,tm=St(b,"ADD_URI_SAFE_ATTR")?V(jt(lw),b.ADD_URI_SAFE_ATTR,Ce):lw,aw=St(b,"ADD_DATA_URI_TAGS")?V(jt(rw),b.ADD_DATA_URI_TAGS,Ce):rw,en=St(b,"FORBID_CONTENTS")?V({},b.FORBID_CONTENTS,Ce):em,Ii=St(b,"FORBID_TAGS")?V({},b.FORBID_TAGS,Ce):jt({}),B=St(b,"FORBID_ATTR")?V({},b.FORBID_ATTR,Ce):jt({}),Ns=St(b,"USE_PROFILES")?b.USE_PROFILES:!1,js=b.ALLOW_ARIA_ATTR!==!1,Ps=b.ALLOW_DATA_ATTR!==!1,Ba=b.ALLOW_UNKNOWN_PROTOCOLS||!1,Da=b.ALLOW_SELF_CLOSE_IN_ATTR!==!1,$n=b.SAFE_FOR_TEMPLATES||!1,Yl=b.SAFE_FOR_XML!==!1,Si=b.WHOLE_DOCUMENT||!1,qs=b.RETURN_DOM||!1,Ql=b.RETURN_DOM_FRAGMENT||!1,Zl=b.RETURN_TRUSTED_TYPE||!1,Xp=b.FORCE_BODY||!1,sw=b.SANITIZE_DOM!==!1,ow=b.SANITIZE_NAMED_PROPS||!1,Jp=b.KEEP_CONTENT!==!1,Ma=b.IN_PLACE||!1,Xt=b.ALLOWED_URI_REGEXP||Cm,Os=b.NAMESPACE||kn,ec=b.MATHML_TEXT_INTEGRATION_POINTS||ec,tc=b.HTML_INTEGRATION_POINTS||tc,ae=b.CUSTOM_ELEMENT_HANDLING||{},b.CUSTOM_ELEMENT_HANDLING&&cw(b.CUSTOM_ELEMENT_HANDLING.tagNameCheck)&&(ae.tagNameCheck=b.CUSTOM_ELEMENT_HANDLING.tagNameCheck),b.CUSTOM_ELEMENT_HANDLING&&cw(b.CUSTOM_ELEMENT_HANDLING.attributeNameCheck)&&(ae.attributeNameCheck=b.CUSTOM_ELEMENT_HANDLING.attributeNameCheck),b.CUSTOM_ELEMENT_HANDLING&&typeof b.CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements=="boolean"&&(ae.allowCustomizedBuiltInElements=b.CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements),$n&&(Ps=!1),Ql&&(qs=!0),Ns&&(ue=V({},Tm),Te=[],Ns.html===!0&&(V(ue,Sm),V(Te,Lm)),Ns.svg===!0&&(V(ue,gc),V(Te,yc),V(Te,za)),Ns.svgFilters===!0&&(V(ue,vc),V(Te,yc),V(Te,za)),Ns.mathMl===!0&&(V(ue,bc),V(Te,Am),V(Te,za))),b.ADD_TAGS&&(typeof b.ADD_TAGS=="function"?he.tagCheck=b.ADD_TAGS:(ue===de&&(ue=jt(ue)),V(ue,b.ADD_TAGS,Ce))),b.ADD_ATTR&&(typeof b.ADD_ATTR=="function"?he.attributeCheck=b.ADD_ATTR:(Te===Jt&&(Te=jt(Te)),V(Te,b.ADD_ATTR,Ce))),b.ADD_URI_SAFE_ATTR&&V(tm,b.ADD_URI_SAFE_ATTR,Ce),b.FORBID_CONTENTS&&(en===em&&(en=jt(en)),V(en,b.FORBID_CONTENTS,Ce)),b.ADD_FORBID_CONTENTS&&(en===em&&(en=jt(en)),V(en,b.ADD_FORBID_CONTENTS,Ce)),Jp&&(ue["#text"]=!0),Si&&V(ue,["html","head","body"]),ue.table&&(V(ue,["tbody"]),delete Ii.tbody),b.TRUSTED_TYPES_POLICY){if(typeof b.TRUSTED_TYPES_POLICY.createHTML!="function")throw Ys('TRUSTED_TYPES_POLICY configuration option must provide a "createHTML" hook.');if(typeof b.TRUSTED_TYPES_POLICY.createScriptURL!="function")throw Ys('TRUSTED_TYPES_POLICY configuration option must provide a "createScriptURL" hook.');S=b.TRUSTED_TYPES_POLICY,q=S.createHTML("")}else S===void 0&&(S=_$(h,s)),S!==null&&typeof q=="string"&&(q=S.createHTML(""));We&&We(b),Hs=b}},dw=V({},[...gc,...vc,...p$]),uw=V({},[...bc,...m$]),g2=function(b){let L=_(b);(!L||!L.tagName)&&(L={namespaceURI:Os,tagName:"template"});const j=Ga(b.tagName),ye=Ga(L.tagName);return im[b.namespaceURI]?b.namespaceURI===Jl?L.namespaceURI===kn?j==="svg":L.namespaceURI===Xl?j==="svg"&&(ye==="annotation-xml"||ec[ye]):!!dw[j]:b.namespaceURI===Xl?L.namespaceURI===kn?j==="math":L.namespaceURI===Jl?j==="math"&&tc[ye]:!!uw[j]:b.namespaceURI===kn?L.namespaceURI===Jl&&!tc[ye]||L.namespaceURI===Xl&&!ec[ye]?!1:!uw[j]&&(p2[j]||!dw[j]):!!(Ra==="application/xhtml+xml"&&im[b.namespaceURI]):!1},tn=function(b){Ks(t.removed,{element:b});try{_(b).removeChild(b)}catch{y(b)}},Ti=function(b,L){try{Ks(t.removed,{attribute:L.getAttributeNode(b),from:L})}catch{Ks(t.removed,{attribute:null,from:L})}if(L.removeAttribute(b),b==="is")if(qs||Ql)try{tn(L)}catch{}else try{L.setAttribute(b,"")}catch{}},pw=function(b){let L=null,j=null;if(Xp)b="<remove></remove>"+b;else{const Le=hc(b,/^[\r\n\t ]+/);j=Le&&Le[0]}Ra==="application/xhtml+xml"&&Os===kn&&(b='<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>'+b+"</body></html>");const ye=S?S.createHTML(b):b;if(Os===kn)try{L=new f().parseFromString(ye,Ra)}catch{}if(!L||!L.documentElement){L=U.createDocument(Os,"template",null);try{L.documentElement.innerHTML=nm?q:ye}catch{}}const ze=L.body||L.documentElement;return b&&j&&ze.insertBefore(n.createTextNode(j),ze.childNodes[0]||null),Os===kn?Z.call(L,Si?"html":"body")[0]:Si?L.documentElement:ze},mw=function(b){return P.call(b.ownerDocument||b,b,c.SHOW_ELEMENT|c.SHOW_COMMENT|c.SHOW_TEXT|c.SHOW_PROCESSING_INSTRUCTION|c.SHOW_CDATA_SECTION,null)},om=function(b){return b instanceof p&&(typeof b.nodeName!="string"||typeof b.textContent!="string"||typeof b.removeChild!="function"||!(b.attributes instanceof d)||typeof b.removeAttribute!="function"||typeof b.setAttribute!="function"||typeof b.namespaceURI!="string"||typeof b.insertBefore!="function"||typeof b.hasChildNodes!="function")},fw=function(b){return typeof r=="function"&&b instanceof r};function _n(N,b,L){Ua(N,j=>{j.call(t,b,L,Hs)})}const hw=function(b){let L=null;if(_n(G.beforeSanitizeElements,b,null),om(b))return tn(b),!0;const j=Ce(b.nodeName);if(_n(G.uponSanitizeElement,b,{tagName:j,allowedTags:ue}),Yl&&b.hasChildNodes()&&!fw(b.firstElementChild)&&Ye(/<[/\w!]/g,b.innerHTML)&&Ye(/<[/\w!]/g,b.textContent)||b.nodeType===Zs.progressingInstruction||Yl&&b.nodeType===Zs.comment&&Ye(/<[/\w]/g,b.data))return tn(b),!0;if(!(he.tagCheck instanceof Function&&he.tagCheck(j))&&(!ue[j]||Ii[j])){if(!Ii[j]&&vw(j)&&(ae.tagNameCheck instanceof RegExp&&Ye(ae.tagNameCheck,j)||ae.tagNameCheck instanceof Function&&ae.tagNameCheck(j)))return!1;if(Jp&&!en[j]){const ye=_(b)||b.parentNode,ze=$(b)||b.childNodes;if(ze&&ye){const Le=ze.length;for(let dt=Le-1;dt>=0;--dt){const En=w(ze[dt],!0);En.__removalCount=(b.__removalCount||0)+1,ye.insertBefore(En,k(b))}}}return tn(b),!0}return b instanceof l&&!g2(b)||(j==="noscript"||j==="noembed"||j==="noframes")&&Ye(/<\/no(script|embed|frames)/i,b.innerHTML)?(tn(b),!0):($n&&b.nodeType===Zs.text&&(L=b.textContent,Ua([x,M,R],ye=>{L=Ws(L,ye," ")}),b.textContent!==L&&(Ks(t.removed,{element:b.cloneNode()}),b.textContent=L)),_n(G.afterSanitizeElements,b,null),!1)},gw=function(b,L,j){if(sw&&(L==="id"||L==="name")&&(j in n||j in h2))return!1;if(!(Ps&&!B[L]&&Ye(fe,L))){if(!(js&&Ye(nt,L))){if(!(he.attributeCheck instanceof Function&&he.attributeCheck(L,b))){if(!Te[L]||B[L]){if(!(vw(b)&&(ae.tagNameCheck instanceof RegExp&&Ye(ae.tagNameCheck,b)||ae.tagNameCheck instanceof Function&&ae.tagNameCheck(b))&&(ae.attributeNameCheck instanceof RegExp&&Ye(ae.attributeNameCheck,L)||ae.attributeNameCheck instanceof Function&&ae.attributeNameCheck(L,b))||L==="is"&&ae.allowCustomizedBuiltInElements&&(ae.tagNameCheck instanceof RegExp&&Ye(ae.tagNameCheck,j)||ae.tagNameCheck instanceof Function&&ae.tagNameCheck(j))))return!1}else if(!tm[L]){if(!Ye(Xt,Ws(j,It,""))){if(!((L==="src"||L==="xlink:href"||L==="href")&&b!=="script"&&l$(j,"data:")===0&&aw[b])){if(!(Ba&&!Ye(it,Ws(j,It,"")))){if(j)return!1}}}}}}}return!0},vw=function(b){return b!=="annotation-xml"&&hc(b,wn)},bw=function(b){_n(G.beforeSanitizeAttributes,b,null);const{attributes:L}=b;if(!L||om(b))return;const j={attrName:"",attrValue:"",keepAttr:!0,allowedAttributes:Te,forceKeepAttr:void 0};let ye=L.length;for(;ye--;){const ze=L[ye],{name:Le,namespaceURI:dt,value:En}=ze,Fs=Ce(Le),am=En;let Oe=Le==="value"?am:c$(am);if(j.attrName=Fs,j.attrValue=Oe,j.keepAttr=!0,j.forceKeepAttr=void 0,_n(G.uponSanitizeAttribute,b,j),Oe=j.attrValue,ow&&(Fs==="id"||Fs==="name")&&(Ti(Le,b),Oe=d2+Oe),Yl&&Ye(/((--!?|])>)|<\/(style|title|textarea)/i,Oe)){Ti(Le,b);continue}if(Fs==="attributename"&&hc(Oe,"href")){Ti(Le,b);continue}if(j.forceKeepAttr)continue;if(!j.keepAttr){Ti(Le,b);continue}if(!Da&&Ye(/\/>/i,Oe)){Ti(Le,b);continue}$n&&Ua([x,M,R],ww=>{Oe=Ws(Oe,ww," ")});const yw=Ce(b.nodeName);if(!gw(yw,Fs,Oe)){Ti(Le,b);continue}if(S&&typeof h=="object"&&typeof h.getAttributeType=="function"&&!dt)switch(h.getAttributeType(yw,Fs)){case"TrustedHTML":{Oe=S.createHTML(Oe);break}case"TrustedScriptURL":{Oe=S.createScriptURL(Oe);break}}if(Oe!==am)try{dt?b.setAttributeNS(dt,Le,Oe):b.setAttribute(Le,Oe),om(b)?tn(b):Im(t.removed)}catch{Ti(Le,b)}}_n(G.afterSanitizeAttributes,b,null)},v2=function N(b){let L=null;const j=mw(b);for(_n(G.beforeSanitizeShadowDOM,b,null);L=j.nextNode();)_n(G.uponSanitizeShadowNode,L,null),hw(L),bw(L),L.content instanceof o&&N(L.content);_n(G.afterSanitizeShadowDOM,b,null)};return t.sanitize=function(N){let b=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},L=null,j=null,ye=null,ze=null;if(nm=!N,nm&&(N="<!-->"),typeof N!="string"&&!fw(N))if(typeof N.toString=="function"){if(N=N.toString(),typeof N!="string")throw Ys("dirty is not a string, aborting")}else throw Ys("toString is not a function");if(!t.isSupported)return N;if(Zp||sm(b),t.removed=[],typeof N=="string"&&(Ma=!1),Ma){if(N.nodeName){const En=Ce(N.nodeName);if(!ue[En]||Ii[En])throw Ys("root node is forbidden and cannot be sanitized in-place")}}else if(N instanceof r)L=pw("<!---->"),j=L.ownerDocument.importNode(N,!0),j.nodeType===Zs.element&&j.nodeName==="BODY"||j.nodeName==="HTML"?L=j:L.appendChild(j);else{if(!qs&&!$n&&!Si&&N.indexOf("<")===-1)return S&&Zl?S.createHTML(N):N;if(L=pw(N),!L)return qs?null:Zl?q:""}L&&Xp&&tn(L.firstChild);const Le=mw(Ma?N:L);for(;ye=Le.nextNode();)hw(ye),bw(ye),ye.content instanceof o&&v2(ye.content);if(Ma)return N;if(qs){if(Ql)for(ze=ee.call(L.ownerDocument);L.firstChild;)ze.appendChild(L.firstChild);else ze=L;return(Te.shadowroot||Te.shadowrootmode)&&(ze=T.call(i,ze,!0)),ze}let dt=Si?L.outerHTML:L.innerHTML;return Si&&ue["!doctype"]&&L.ownerDocument&&L.ownerDocument.doctype&&L.ownerDocument.doctype.name&&Ye(Bm,L.ownerDocument.doctype.name)&&(dt="<!DOCTYPE "+L.ownerDocument.doctype.name+`>
`+dt),$n&&Ua([x,M,R],En=>{dt=Ws(dt,En," ")}),S&&Zl?S.createHTML(dt):dt},t.setConfig=function(){let N=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};sm(N),Zp=!0},t.clearConfig=function(){Hs=null,Zp=!1},t.isValidAttribute=function(N,b,L){Hs||sm({});const j=Ce(N),ye=Ce(b);return gw(j,ye,L)},t.addHook=function(N,b){typeof b=="function"&&Ks(G[N],b)},t.removeHook=function(N,b){if(b!==void 0){const L=a$(G[N],b);return L===-1?void 0:r$(G[N],L,1)[0]}return Im(G[N])},t.removeHooks=function(N){G[N]=[]},t.removeAllHooks=function(){G=Mm()},t}var Va=Rm();const wc="chaotic_";function st(e){try{return localStorage.getItem(wc+e)}catch{return null}}function gt(e,t){try{localStorage.setItem(wc+e,t)}catch{}}function Pt(e){try{localStorage.removeItem(wc+e)}catch{}}function $c(){return st("token")}function E$(e){e?gt("token",e):Pt("token")}function x$(){return st("theme")}function I$(e){gt("theme",e)}function jm(){return st("last_project")}function kc(e){gt("last_project",e)}function S$(){return st("onboarding_complete")==="true"}function T$(){gt("onboarding_complete","true")}function L$(){Pt("onboarding_complete")}function Pm(e){return e?st(`issues_filters_${e}`):null}function A$(e,t){e&&(t?gt(`issues_filters_${e}`,t):Pt(`issues_filters_${e}`))}function qm(e){return st(`comment_draft_${e}`)}function Ka(e,t){t?gt(`comment_draft_${e}`,t):Pt(`comment_draft_${e}`)}function Nm(e){try{const t=JSON.parse(e);return t&&typeof t=="object"&&typeof t.draft=="string"?t:null}catch{return null}}function Li(e){const t=st(`description_draft_${e}`);if(!t)return null;const n=Nm(t);return n?n.draft:t}function Om(e){const t=st(`description_draft_${e}`);if(!t)return null;const n=Nm(t);return n&&typeof n.basedOn=="string"?n.basedOn:null}function xn(e,t,n=""){t?gt(`description_draft_${e}`,JSON.stringify({draft:t,basedOn:n})):Pt(`description_draft_${e}`)}function Hm(e){try{const t=JSON.parse(e);return t&&typeof t=="object"&&t.draft&&typeof t.draft=="object"?t:null}catch{return null}}function Fm(e){var n;const t=st(`document_draft_${e}`);return t?((n=Hm(t))==null?void 0:n.draft)??null:null}function C$(e){const t=st(`document_draft_${e}`);if(!t)return null;const n=Hm(t);return n&&n.basedOn&&typeof n.basedOn=="object"?n.basedOn:null}function Wa(e,t,n=null){t&&(t.title||t.content||t.icon)?gt(`document_draft_${e}`,JSON.stringify({draft:t,basedOn:n})):Pt(`document_draft_${e}`)}function B$(){return{title:st("create_issue_title"),description:st("create_issue_description")}}function Um(e,t){e?gt("create_issue_title",e):Pt("create_issue_title"),t?gt("create_issue_description",t):Pt("create_issue_description")}function D$(){Pt("create_issue_title"),Pt("create_issue_description")}function M$(){return st("doc_view_mode")}function R$(e){gt("doc_view_mode",e)}function j$(){return st("composer_mode")==="markdown"?"markdown":"rich"}function Gm(e){gt("composer_mode",e==="markdown"?"markdown":"rich")}const P$="chaotic-boot-cache",_c="snapshot",Ec="last",zm=1,q$=336*60*60*1e3,N$=250;let Yn=null;function O$(){return Yn||(Yn=new Promise((e,t)=>{var i;let n;try{n=(i=globalThis.indexedDB)==null?void 0:i.open(P$,1)}catch(s){t(s);return}if(!n){t(new Error("IndexedDB unavailable"));return}n.onupgradeneeded=()=>n.result.createObjectStore(_c),n.onsuccess=()=>{const s=n.result;s.onversionchange=()=>{s.close(),Yn=null},e(s)},n.onerror=()=>t(n.error),n.onblocked=()=>t(new Error("IndexedDB blocked"))}),Yn.catch(()=>{Yn=null}),Yn)}function xc(e,t){return O$().then(n=>new Promise((i,s)=>{const o=n.transaction(_c,e),a=t(o.objectStore(_c));o.oncomplete=()=>i(a==null?void 0:a.result),o.onerror=()=>s(o.error),o.onabort=()=>s(o.error)}))}function Vm(e){var t;try{const n=String(e).split(".")[1];if(!n)return null;const i=atob(n.replace(/-/g,"+").replace(/_/g,"/")),s=(t=JSON.parse(i))==null?void 0:t.sub;return typeof s=="string"&&s?s:null}catch{return null}}function H$(e){if(!e)return Promise.resolve(null);const t=xc("readonly",i=>i.get(Ec)).then(i=>!i||i.version!==zm||i.userId!==e||!(Date.now()-i.savedAt<q$)?null:i).catch(()=>null),n=new Promise(i=>setTimeout(()=>i(null),N$));return Promise.race([t,n])}function F$(e,t){if(!e)return Promise.resolve();const n={...t,version:zm,userId:e,savedAt:Date.now()};return xc("readwrite",i=>i.put(n,Ec)).then(()=>{},()=>{})}function Ic(){return xc("readwrite",e=>e.delete(Ec)).then(()=>{},()=>{})}const Xs=/^[0-9a-f-]{36}$/,U$=/^\/api\/attachments\/([0-9a-f-]{36})\/content$/;function Km(e){if(typeof e!="string"||e==="")return null;const t=window.location.origin;let n;try{n=new URL(e,t)}catch{return null}if(n.origin!==t||n.search!==""||n.hash!==""||n.username||n.password)return null;const i=U$.exec(n.pathname);return i?i[1]:null}function G$(e){for(const t of e.querySelectorAll("img[src]")){const n=Km(t.getAttribute("src"));n&&(t.removeAttribute("src"),t.removeAttribute("srcset"),t.setAttribute("data-attachment-id",n),t.classList.add("attachment-inline"),!t.closest("a[href]")&&(t.setAttribute("data-action","open-attachment"),t.setAttribute("tabindex","0"),t.setAttribute("role","button"),t.setAttribute("aria-label",`View ${t.getAttribute("alt")||"image"}`)))}for(const t of e.querySelectorAll("a[href]")){const n=Km(t.getAttribute("href"));n&&(t.setAttribute("data-attachment-ref",n),t.setAttribute("data-action","open-attachment"),t.classList.add("attachment-link"))}}let Wm=0;function z$(e,t=Date.now()){const n=e?Date.parse(e):NaN;if(Number.isNaN(n))return;const i=n-t;Wm=Math.abs(i)<1e3?0:i}function Js(){return Date.now()+Wm}const Ym="/api";class V${constructor(){this.token=$c()}setToken(t){this.token=t,E$(t)}getToken(){return this.token}async request(t,n,i=null,{headers:s=null}={}){var d,p;const o={"Content-Type":"application/json","X-Chaotic-Interactive":"1"};this.token&&(o.Authorization=`Bearer ${this.token}`),s&&Object.assign(o,s);const a={method:t,headers:o},r=typeof Blob<"u"&&i instanceof Blob;r&&(o["Content-Type"]=i.type||"application/octet-stream"),i&&(t==="POST"||t==="PATCH"||t==="PUT")&&(a.body=r?i:JSON.stringify(i));let l;try{l=await fetch(`${Ym}${n}`,a),z$((p=(d=l.headers)==null?void 0:d.get)==null?void 0:p.call(d,"Date"))}catch(f){const h=new Error("Network error - check your connection");throw h.isNetworkError=!0,h.cause=f,h}if(l.status===204)return null;let c;try{c=await l.json()}catch{const f=l.headers.get("content-type")||"unknown";throw l.ok?new Error(`Invalid response from server (expected JSON, got ${f})`):new Error(`Request failed (${l.status})`)}if(!l.ok){let f;typeof c.detail=="string"?f=c.detail:c.detail&&typeof c.detail=="object"&&c.detail.message?f=c.detail.message:f="An error occurred";const h=new Error(f);throw h.status=l.status,h.detail=c.detail,h}return c}async signup(t,n,i){return this.request("POST","/auth/signup",{name:t,email:n,password:i})}async login(t,n){const i=await this.request("POST","/auth/login",{email:t,password:n,client:"web"});return this.setToken(i.access_token),i}async getMe(){return this.request("GET","/auth/me")}async requestEmailVerification(){return this.request("POST","/auth/email-verification")}async confirmEmailVerification(t){return this.request("POST","/auth/email-verification/confirm",{code:t})}async changePassword(t,n){return this.request("POST","/auth/password",{current_password:t,new_password:n})}async getOAuthRequest(t){return this.request("GET",`/oauth/requests/${encodeURIComponent(t)}`)}async approveOAuthRequest(t,n){return this.request("POST",`/oauth/requests/${encodeURIComponent(t)}/approve`,n)}async denyOAuthRequest(t){return this.request("POST",`/oauth/requests/${encodeURIComponent(t)}/deny`,{})}logout(){this.setToken(null),Ic()}async getUser(t){return this.request("GET",`/users/${t}`)}async updateMe(t){return this.request("PATCH","/users/me",t)}async uploadAvatar(t){return this.request("PUT","/users/me/avatar",t)}async deleteAvatar(){return this.request("DELETE","/users/me/avatar")}async uploadAgentAvatar(t,n){return this.request("PUT",`/agents/${t}/avatar`,n)}async deleteAgentAvatar(t){return this.request("DELETE",`/agents/${t}/avatar`)}async createTeam(t){return this.request("POST","/teams",t)}async getMyTeams(){return this.request("GET","/teams")}async getTeam(t){return this.request("GET",`/teams/${t}`)}async updateTeam(t,n){return this.request("PATCH",`/teams/${t}`,n)}async deleteTeam(t){return this.request("DELETE",`/teams/${t}`)}async getTeamMembers(t){return this.request("GET",`/teams/${t}/members`)}async updateMemberRole(t,n,i){return this.request("PATCH",`/teams/${t}/members/${n}`,{role:i})}async removeMember(t,n){return this.request("DELETE",`/teams/${t}/members/${n}`)}async createInvitation(t,n,i="member"){return this.request("POST",`/teams/${t}/invitations`,{email:n,role:i})}async getTeamInvitations(t){return this.request("GET",`/teams/${t}/invitations`)}async getInvitation(t){return this.request("GET",`/teams/invitations/${encodeURIComponent(t)}`)}async acceptInvitation(t,n){const i=`/teams/invitations/${encodeURIComponent(t)}/accept`;return n===void 0?this.request("POST",i):this.request("POST",i,{code:n})}async deleteInvitation(t,n){return this.request("DELETE",`/teams/${t}/invitations/${n}`)}async issueInvitationVerificationCode(t,n){return this.request("POST",`/teams/${t}/invitations/${encodeURIComponent(n)}/verification-code`)}async createProject(t,n){return this.request("POST",`/teams/${t}/projects`,n)}async getProjects(t){return this.request("GET",`/teams/${t}/projects`)}async getProject(t){return this.request("GET",`/projects/${t}`)}async updateProject(t,n){return this.request("PATCH",`/projects/${t}`,n)}async deleteProject(t){return this.request("DELETE",`/projects/${t}`)}async createIssue(t,n){return this.request("POST",`/projects/${t}/issues`,n)}async getIssues(t={}){const n=new URLSearchParams;return Object.entries(t).forEach(([i,s])=>{s==null||s===""||(Array.isArray(s)?s.forEach(o=>n.append(i,o)):n.append(i,s))}),this.request("GET",`/issues?${n.toString()}`)}async queryIssues({projectId:t=null,teamId:n=null,where:i=null,filter:s=null,order:o=null,skip:a=0,limit:r=100}={}){let l;if(t)l=`/projects/${encodeURIComponent(t)}/issues/query`;else if(n)l=`/teams/${encodeURIComponent(n)}/issues/query`;else throw new Error("queryIssues needs a projectId or a teamId");const c=new URLSearchParams;return i!=null&&i!==""&&c.set("where",i),s&&c.set("filter",typeof s=="string"?s:JSON.stringify(s)),o&&c.set("order",o),c.set("skip",String(a)),c.set("limit",String(r)),this.request("GET",`${l}?${c.toString()}`)}async searchIssues(t,n,i=null,s=0,o=50){let a=`/issues/search?team_id=${t}&q=${encodeURIComponent(n)}&skip=${s}&limit=${o}`;return i&&(a+=`&project_id=${i}`),this.request("GET",a)}async getTeamIssues(t,n={}){const i=new URLSearchParams({team_id:t});return Object.entries(n).forEach(([s,o])=>{o==null||o===""||(Array.isArray(o)?o.forEach(a=>i.append(s,a)):i.append(s,o))}),this.request("GET",`/issues?${i.toString()}`)}async getIssue(t){return this.request("GET",`/issues/${t}`)}async getIssueByIdentifier(t){return this.request("GET",`/issues/identifier/${t}`)}async updateIssue(t,n){return this.request("PATCH",`/issues/${t}`,n)}async deleteIssue(t){return this.request("DELETE",`/issues/${t}`)}async getIssueDescriptionRevisions(t){return this.request("GET",`/issues/${t}/description-revisions`)}async getIssueDescriptionRevision(t,n){return this.request("GET",`/issues/${t}/description-revisions/${n}`)}async createComment(t,n){return this.request("POST",`/issues/${t}/comments`,{content:n})}async getComments(t){return this.request("GET",`/issues/${t}/comments`)}async getCommentsPage(t,{skip:n,limit:i,after:s}={}){const o=new URLSearchParams;return n!==void 0&&o.set("skip",n),i!==void 0&&o.set("limit",i),s&&o.set("after",s),this.request("GET",`/issues/${t}/comments?${o}`)}async updateComment(t,n,i){return this.request("PATCH",`/issues/${t}/comments/${n}`,{content:i})}async deleteComment(t,n){return this.request("DELETE",`/issues/${t}/comments/${n}`)}async getActivities(t,n=0,i=50){return this.request("GET",`/issues/${t}/activities?skip=${n}&limit=${i}`)}async getTeamActivities(t,n=0,i=20,{projectId:s,userId:o}={}){let a=`/issues/activities?team_id=${t}&skip=${n}&limit=${i}`;return s&&(a+=`&project_id=${s}`),o&&(a+=`&user_id=${encodeURIComponent(o)}`),this.request("GET",a)}async getTeamPresence(t){return this.request("GET",`/teams/${t}/presence`)}async getProjectEpicProgress(t){return this.request("GET",`/projects/${t}/epics`)}async getEpicOverview(t,{activitySkip:n=0,activityLimit:i=50}={}){const s=new URLSearchParams({activity_skip:n,activity_limit:i});return this.request("GET",`/issues/${t}/epic-overview?${s.toString()}`)}async getTeamEpicProgress(t){return this.request("GET",`/teams/${t}/epics`)}async getSubIssues(t){return this.request("GET",`/issues/${t}/sub-issues`)}async getRelations(t){return this.request("GET",`/issues/${t}/relations`)}async createRelation(t,n,i="blocks"){return this.request("POST",`/issues/${t}/relations`,{related_issue_id:n,relation_type:i})}async deleteRelation(t,n){return this.request("DELETE",`/issues/${t}/relations/${n}`)}async getAttachments(t){return this.request("GET",`/issues/${t}/attachments`)}async uploadAttachment(t,n,{idempotencyKey:i}={}){const s=encodeURIComponent(n.name||"file"),o=i?{"Idempotency-Key":i}:null;return this.request("POST",`/issues/${t}/attachments?filename=${s}`,n,{headers:o})}async deleteAttachment(t){return this.request("DELETE",`/attachments/${encodeURIComponent(t)}`)}async fetchAttachmentContent(t){if(!Xs.test(t))throw new Error("Not an attachment id");const n={};this.token&&(n.Authorization=`Bearer ${this.token}`);let i;try{i=await fetch(`${Ym}/attachments/${t}/content`,{headers:n,credentials:"same-origin",redirect:"error"})}catch(s){const o=new Error("Network error - check your connection");throw o.isNetworkError=!0,o.cause=s,o}if(!i.ok){let s=null;try{s=(await i.json()).detail}catch{}const o=typeof s=="string"?s:(s==null?void 0:s.message)||`Request failed (${i.status})`,a=new Error(o);throw a.status=i.status,a.detail=s,a}return i.blob()}async getSprints(t,n=null){let i=`/projects/${t}/sprints`;return n&&(i+=`?sprint_status=${n}`),this.request("GET",i)}async getSprint(t){return this.request("GET",`/sprints/${t}`)}async updateSprint(t,n){return this.request("PATCH",`/sprints/${t}`,n)}async closeSprint(t){return this.request("POST",`/sprints/${t}/close`)}async getCurrentSprint(t){return this.request("GET",`/sprints/current?project_id=${t}`)}async getSprintTransactions(t){return this.request("GET",`/sprints/${t}/transactions`)}async createRitual(t,n){return this.request("POST",`/projects/${t}/rituals`,n)}async getRituals(t){return this.request("GET",`/projects/${t}/rituals`)}async getRitual(t){return this.request("GET",`/rituals/${t}`)}async updateRitual(t,n){return this.request("PATCH",`/rituals/${t}`,n)}async deleteRitual(t){return this.request("DELETE",`/rituals/${t}`)}async getLimboStatus(t){return this.request("GET",`/rituals/limbo?project_id=${t}`)}attestationBody(t,n){const i={};return t&&(i.note=t),n&&n.document_id&&(i.document_id=n.document_id),n&&n.url&&(i.url=n.url),i}async attestRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/attest?project_id=${n}`,this.attestationBody(i,s))}async approveAttestation(t,n){return this.request("POST",`/rituals/${t}/approve?project_id=${n}`,{})}async completeGateRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/complete?project_id=${n}`,this.attestationBody(i,s))}async getRitualGroups(t){return this.request("GET",`/rituals/groups?project_id=${t}`)}async createRitualGroup(t,n){return this.request("POST",`/rituals/groups?project_id=${t}`,n)}async updateRitualGroup(t,n){return this.request("PATCH",`/rituals/groups/${t}`,n)}async deleteRitualGroup(t){return this.request("DELETE",`/rituals/groups/${t}`)}async getTicketRitualsStatus(t){return this.request("GET",`/rituals/issue/${t}/pending`)}async attestTicketRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/attest-issue/${n}`,this.attestationBody(i,s))}async completeTicketGateRitual(t,n,i=null,s=null){return this.request("POST",`/rituals/${t}/complete-issue/${n}`,this.attestationBody(i,s))}async approveTicketRitual(t,n){return this.request("POST",`/rituals/${t}/approve-issue/${n}`,{})}async rejectTicketRitual(t,n,i){return this.request("POST",`/rituals/${t}/reject-issue/${n}`,{note:i})}async createDocument(t,n){return this.request("POST",`/teams/${t}/documents`,n)}async getDocuments(t,n=null,i=null,s=null,o=null){let a=`/teams/${t}/documents`;const r=[];return n&&r.push(`project_id=${n}`),s&&r.push(`sprint_id=${s}`),i&&r.push(`search=${encodeURIComponent(i)}`),o&&r.push(`limit=${encodeURIComponent(o)}`),r.length&&(a+=`?${r.join("&")}`),this.request("GET",a)}async getDocument(t){return this.request("GET",`/documents/${encodeURIComponent(t)}`)}async updateDocument(t,n){return this.request("PATCH",`/documents/${encodeURIComponent(t)}`,n)}async deleteDocument(t){return this.request("DELETE",`/documents/${encodeURIComponent(t)}`)}async getDocumentRevisions(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/revisions`)}async getDocumentRevision(t,n){return this.request("GET",`/documents/${encodeURIComponent(t)}/revisions/${n}`)}async getDocumentIssues(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/issues`)}async linkDocumentToIssue(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/issues/${n}`)}async unlinkDocumentFromIssue(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/issues/${n}`)}async getIssueDocuments(t){return this.request("GET",`/issues/${t}/documents`)}async getDocumentComments(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/comments`)}async getDocumentCommentsPage(t,{skip:n=0,limit:i=100}={}){return this.request("GET",`/documents/${encodeURIComponent(t)}/comments?skip=${n}&limit=${i}`)}async createDocumentComment(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/comments`,{content:n})}async updateDocumentComment(t,n,i){return this.request("PATCH",`/documents/${encodeURIComponent(t)}/comments/${n}`,{content:i})}async deleteDocumentComment(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/comments/${n}`)}async getDocumentLabels(t){return this.request("GET",`/documents/${encodeURIComponent(t)}/labels`)}async addLabelToDocument(t,n){return this.request("POST",`/documents/${encodeURIComponent(t)}/labels/${n}`)}async removeLabelFromDocument(t,n){return this.request("DELETE",`/documents/${encodeURIComponent(t)}/labels/${n}`)}async createLabel(t,n){return this.request("POST",`/teams/${t}/labels`,n)}async getLabels(t){return this.request("GET",`/teams/${t}/labels`)}async getLabel(t){return this.request("GET",`/labels/${t}`)}async updateLabel(t,n){return this.request("PATCH",`/labels/${t}`,n)}async deleteLabel(t){return this.request("DELETE",`/labels/${t}`)}async createApiKey(t){return this.request("POST","/api-keys",{name:t})}async getApiKeys(){return this.request("GET","/api-keys")}async revokeApiKey(t){return this.request("DELETE",`/api-keys/${t}`)}async getConnections(){return this.request("GET","/oauth/connections")}async revokeConnection(t){return this.request("DELETE",`/oauth/connections/${encodeURIComponent(t)}`)}async getPushDevices(){return this.request("GET","/push/devices")}async deletePushDevice(t){return this.request("DELETE",`/push/devices/${encodeURIComponent(t)}`)}async createTeamAgent(t,n,i=null,s=!1){const o={name:n,avatar_url:i};return s&&(o.can_register=!0),this.request("POST",`/teams/${t}/agents`,o)}async createProjectAgent(t,n,i=null,s=!1){const o={name:n,avatar_url:i};return s&&(o.can_register=!0),this.request("POST",`/projects/${t}/agents`,o)}async getTeamRoster(t,{includeIdle:n=!1}={}){const i=n?"?include_idle=true":"";return this.request("GET",`/teams/${t}/roster${i}`)}async getTeamAgents(t){return this.request("GET",`/teams/${t}/agents`)}async getAgent(t){return this.request("GET",`/agents/${t}`)}async updateAgent(t,n){return this.request("PATCH",`/agents/${t}`,n)}async deleteAgent(t){return this.request("DELETE",`/agents/${t}`)}async createAgentKey(t){return this.request("POST",`/agents/${t}/keys`)}async getAgentKeys(t){return this.request("GET",`/agents/${encodeURIComponent(t)}/keys`)}async getInbox(t,{unread:n=!1,kinds:i=null,includeArchived:s=!1,skip:o=0,limit:a=50}={}){const r=new URLSearchParams({team_id:t,skip:o,limit:a});n&&r.set("unread","true"),s&&r.set("include_archived","true");for(const l of i||[])r.append("kind",l);return this.request("GET",`/inbox?${r.toString()}`)}async getInboxUnreadCount(t){return this.request("GET",`/inbox/unread-count?team_id=${t}`)}async markInboxRead(t){return this.request("POST",`/inbox/${t}/read`,{})}async archiveInbox(t){return this.request("POST",`/inbox/${t}/archive`,{})}async markAllInboxRead(t){return this.request("POST",`/inbox/mark-all-read?team_id=${t}`,{})}}const g=new V$;function Re(e){return e?e.replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase()):""}function He(e){return e?e==="no_priority"?"No Priority":e.replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase()):""}function Be(e){if(!e)return"";const t=new Date(e);return isNaN(t.getTime())?"":t.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}function re(e){if(typeof e!="string"||!/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(e))return"#888888";if(e.length===4){const[,t,n,i]=e;return`#${t}${t}${n}${n}${i}${i}`}return e}function u(e){if(!e)return"";const t={"&":"&amp;","<":"&lt;",">":"&gt;"};return String(e).replace(/[&<>]/g,n=>t[n])}function m(e){return u(e).replace(/'/g,"&#39;").replace(/"/g,"&quot;")}function K$(e,t=300){let n;const i=function(...s){clearTimeout(n),n=setTimeout(()=>e.apply(this,s),t)};return i.cancel=function(){clearTimeout(n)},i}function Qm(e){const t={backlog:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-backlog"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>',todo:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-todo"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',in_progress:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-progress"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 0 12" fill="currentColor"/></svg>',in_review:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-review"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 6 6 6 6 0 0 1-6 6" fill="currentColor"/></svg>',done:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-done"><circle cx="8" cy="8" r="6" fill="currentColor"/><path d="M5 8l2 2 4-4" stroke="var(--bg-primary)" stroke-width="1.5" fill="none"/></svg>',canceled:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-canceled"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" stroke-width="1.5"/></svg>'};return t[e]||t.backlog}function Ae(e){if(!e)return"";const t=new Date(e);if(isNaN(t.getTime()))return"";const i=new Date-t;if(i<0)return"in the future";const s=Math.floor(i/6e4),o=Math.floor(i/36e5),a=Math.floor(i/864e5);return s<1?"just now":s<60?`${s}m ago`:o<24?`${o}h ago`:a<7?`${a}d ago`:t.toLocaleDateString()}function Ze(e){return{task:"Task",bug:"Bug",feature:"Feature",chore:"Chore",docs:"Docs",tech_debt:"Tech Debt",refactor:"Refactor",epic:"Epic"}[e]||"Task"}const Sc=/^\/api\/avatars\/[0-9a-f]{64}$/,W$=/^data:image\/(?:png|jpeg|webp|gif);base64,/;function Tc(e){return typeof e=="string"&&(e.startsWith("https://")||W$.test(e)||Sc.test(e))}function Zm(e){return typeof e!="string"||!e?null:Tc(e)?e:/^[a-z][a-z0-9+.-]*:[\\/]{2}/i.test(e)||/^data:/i.test(e)||/^[\\/]/.test(e)?null:e}function vt(e,t="avatar-small"){const n=(e==null?void 0:e.name)||(e==null?void 0:e.email)||"User",i=Zm(e==null?void 0:e.avatar_url);return i?Tc(i)?`<img class="${t} avatar-img" src="${m(i)}" alt="${m(n)}">`:`<div class="${t} avatar-emoji">${u(i)}</div>`:`<div class="${t}">${n.charAt(0).toUpperCase()}</div>`}function Xm(e,t=null){if(!e)return"";const n=t?`AI agent of ${t}`:"AI agent";return`<span class="badge badge-agent" title="${m(n)}">agent</span>`}function Ya(e){if(e!=null&&e.is_agent&&(e==null?void 0:e.kind)==="session"){const t=e.registered_by_name,n=t?`session · via ${t}`:"session",i=e.owner_name?`AI session identity of ${e.owner_name}`:"AI session identity";return`<span class="badge badge-agent" title="${m(i)}">${u(n)}</span>`}return Xm(e==null?void 0:e.is_agent,e==null?void 0:e.owner_name)}const Y$=7,Lc=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value"),Jm=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"selectedIndex"),Q$='<svg class="picker-chevron" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>',Z$='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';let ef=!1;function X$(){ef||(ef=!0,Object.defineProperty(HTMLSelectElement.prototype,"value",{...Lc,set(e){var t;Lc.set.call(this,e),(t=this._picker)==null||t.sync()}}),Object.defineProperty(HTMLSelectElement.prototype,"selectedIndex",{...Jm,set(e){var t;Jm.set.call(this,e),(t=this._picker)==null||t.sync()}}))}let _e=null,J$=0;function Ac({restoreFocus:e=!0}={}){return _e?(_e.close(e),!0):!1}function ek(e,{returnFocus:t=!1}={}){var i;const n=(i=e==null?void 0:e._picker)==null?void 0:i.button;if(!n||n.disabled||!n.isConnected||typeof n.checkVisibility=="function"&&!n.checkVisibility({visibilityProperty:!0}))return!1;if((_e==null?void 0:_e.select)!==e){const s=document.activeElement;Cc(e,n,t?s&&s!==document.body?s:null:void 0)}return!0}function tk(e=document){e.querySelectorAll("select[data-picker]").forEach(tf)}function tf(e){var i;if(!e||e._picker)return((i=e==null?void 0:e._picker)==null?void 0:i.button)||null;const t=document.createElement("button");t.type="button",t.className="picker-btn",t.setAttribute("aria-haspopup","listbox"),t.setAttribute("aria-expanded","false"),e.id&&(t.dataset.pickerFor=e.id),t.innerHTML=`<span class="picker-label"></span>${Q$}`,e.classList.add("picker-native"),e.setAttribute("aria-hidden","true"),e.tabIndex=-1,e.insertAdjacentElement("afterend",t);const n=()=>{nf(e,t),(_e==null?void 0:_e.select)===e&&_e.refresh()};return e._picker={button:t,sync:n},X$(),e.addEventListener("change",n),typeof MutationObserver<"u"&&new MutationObserver(n).observe(e,{childList:!0,subtree:!0,characterData:!0,attributes:!0,attributeFilter:["disabled","selected","hidden"]}),t.addEventListener("click",s=>{s.preventDefault(),(_e==null?void 0:_e.select)===e?Ac():Cc(e,t)}),t.addEventListener("keydown",s=>{s.metaKey||s.ctrlKey||s.altKey||(["ArrowDown","ArrowUp","Enter"," "].includes(s.key)?(s.preventDefault(),s.stopPropagation(),(_e==null?void 0:_e.select)!==e&&Cc(e,t)):s.key.length===1&&e.dataset.pickerKeys!=="pass"&&s.stopPropagation())}),n(),t}function nf(e,t){const n=e.options[e.selectedIndex],i=n?n.textContent.trim():"",s=(n==null?void 0:n.dataset.hint)||"",o=t.querySelector(".picker-label");o.textContent=i,s&&o.insertAdjacentHTML("afterbegin",`<span class="picker-label-hint">${u(s)}</span>`),t.disabled=e.disabled,t.title=i;const a=e.getAttribute("aria-label");a&&t.setAttribute("aria-label",i?`${a}: ${i}`:a)}function sf(e){return[...e.options].filter(t=>!t.hidden).map(t=>({value:t.value,text:t.textContent.trim(),hint:t.dataset.hint||"",disabled:t.disabled}))}function nk(){const e=t=>{t.preventDefault(),t.stopPropagation()};document.addEventListener("click",e,{capture:!0,once:!0}),setTimeout(()=>document.removeEventListener("click",e,!0),1e3)}function Cc(e,t,n){Ac({restoreFocus:!1});const i=sf(e),s=`picker-list-${++J$}`,o=i.length>=Y$,a=e.getAttribute("aria-label")||"Options",r=document.createElement("div");r.className="picker-popover",r.tabIndex=-1,r.innerHTML=`
        ${o?`<input type="text" class="picker-search" placeholder="Filter…" aria-label="Filter ${m(a)}"
            role="combobox" aria-expanded="true" aria-controls="${s}" aria-autocomplete="list" autocomplete="off" spellcheck="false">`:""}
        <ul class="picker-list" role="listbox" id="${s}" tabindex="-1" aria-label="${m(a)}"></ul>
    `,document.body.appendChild(r);const l=r.querySelector(".picker-list"),c=r.querySelector(".picker-search"),d=x=>Math.max(0,x.findIndex(M=>!M.disabled));let p=i.findIndex(x=>x.value===e.value&&!x.disabled);p===-1&&(p=d(i));let f=i;const h=()=>{var M;l.innerHTML=f.length?f.map((R,fe)=>`
                <li role="option" id="${s}-${fe}" class="picker-option${fe===p?" active":""}${R.disabled?" disabled":""}"
                    data-index="${fe}" data-value="${m(R.value)}"
                    aria-selected="${R.value===e.value?"true":"false"}"${R.disabled?' aria-disabled="true"':""}>
                    <span class="picker-option-text">${u(R.text)}</span>
                    ${R.hint?`<span class="picker-option-hint">${u(R.hint)}</span>`:""}
                    ${R.value===e.value?`<span class="picker-check">${Z$}</span>`:""}
                </li>`).join(""):'<li class="picker-empty" role="presentation">No matches</li>';const x=l.querySelector(".picker-option.active");x?(c||l).setAttribute("aria-activedescendant",x.id):(c||l).removeAttribute("aria-activedescendant"),(M=x==null?void 0:x.scrollIntoView)==null||M.call(x,{block:"nearest"})},v=()=>{var Xt,ue;const x=l.scrollTop,M=t.getBoundingClientRect(),R=((Xt=window.visualViewport)==null?void 0:Xt.width)||window.innerWidth,fe=((ue=window.visualViewport)==null?void 0:ue.height)||window.innerHeight;r.style.minWidth=`${Math.min(Math.max(M.width,220),R-16)}px`,r.style.maxHeight="",r.style.top="0px";const nt=r.offsetWidth||Math.max(M.width,220),it=r.offsetHeight;r.style.left=`${Math.max(8,Math.min(M.left,R-nt-8))}px`;const It=fe-M.bottom-12,wn=M.top-12;if(it>It&&wn>It){const de=Math.max(120,wn);r.style.maxHeight=`${de}px`,r.style.top=`${Math.max(8,M.top-4-Math.min(it,de))}px`}else r.style.maxHeight=`${Math.max(120,It)}px`,r.style.top=`${M.bottom+4}px`;l.scrollTop=x},w=x=>{if(!x||x.disabled||e.disabled)return;if(![...e.options].some(R=>R.value===x.value&&!R.disabled)){T(!0);return}const M=x.value!==e.value;Lc.set.call(e,x.value),nf(e,t),T(!0),M&&e.dispatchEvent(new Event("change",{bubbles:!0}))},y=x=>{let M=p+x;for(;M>=0&&M<f.length&&f[M].disabled;)M+=x;M<0||M>=f.length||(p=M,h())},k=(x,M)=>{let R=x;for(;R>=0&&R<f.length&&f[R].disabled;)R+=M;R>=0&&R<f.length&&(p=R,h())},$=x=>{if(!(x.metaKey||x.ctrlKey))switch(x.stopPropagation(),x.key){case"ArrowDown":x.preventDefault(),y(1);break;case"ArrowUp":x.preventDefault(),y(-1);break;case"Home":c||(x.preventDefault(),k(0,1));break;case"End":c||(x.preventDefault(),k(f.length-1,-1));break;case"PageDown":x.preventDefault(),k(Math.min(f.length-1,p+8),-1);break;case"PageUp":x.preventDefault(),k(Math.max(0,p-8),1);break;case"Enter":x.preventDefault(),w(f[p]);break;case"Escape":x.preventDefault(),T(!0);break;case"Tab":T(!0);break;case" ":c||(x.preventDefault(),w(f[p]));break;default:if(!c&&x.key.length===1&&!x.metaKey&&!x.ctrlKey&&!x.altKey){_=(Date.now()-S<700?_:"")+x.key.toLowerCase(),S=Date.now();const M=f.findIndex(R=>!R.disabled&&R.text.toLowerCase().startsWith(_));M!==-1&&(p=M,h())}}};let _="",S=0;const q=()=>{const x=c.value.trim().toLowerCase();f=x?i.filter(R=>R.text.toLowerCase().includes(x)||R.hint.toLowerCase().includes(x)):i;const M=f.findIndex(R=>R.value===e.value&&!R.disabled);p=!x&&M!==-1?M:d(f),h()},U=x=>{if(r.contains(x.target)||t.contains(x.target))return;const M=t.closest("#modal-overlay");M&&M.contains(x.target)&&!x.target.closest(".modal")&&nk(),T(!1)},P=x=>{(x==null?void 0:x.type)==="scroll"&&x.target instanceof Node&&r.contains(x.target)||v()},ee=x=>{x.key!=="Escape"||r.contains(x.target)||(x.preventDefault(),x.stopPropagation(),T(!0))},Z=()=>T(!1);function T(x){var M,R;(_e==null?void 0:_e.popover)===r&&(_e=null,r.remove(),t.setAttribute("aria-expanded","false"),t.classList.remove("open"),t.removeAttribute("aria-controls"),document.removeEventListener("pointerdown",U,!0),document.removeEventListener("keydown",ee,!0),window.removeEventListener("popstate",Z),window.removeEventListener("resize",P),window.removeEventListener("scroll",P,!0),x&&(n===void 0?t.focus({preventScroll:!0}):n!=null&&n.isConnected?n.focus({preventScroll:!0}):(R=(M=document.activeElement)==null?void 0:M.blur)==null||R.call(M)))}l.addEventListener("click",x=>{const M=x.target.closest(".picker-option");M&&w(f[Number(M.dataset.index)])}),l.addEventListener("mousemove",x=>{const M=x.target.closest(".picker-option");if(!M)return;const R=Number(M.dataset.index);R!==p&&(p=R,h())}),r.addEventListener("keydown",$),c&&c.addEventListener("input",q),document.addEventListener("pointerdown",U,!0),document.addEventListener("keydown",ee,!0),window.addEventListener("popstate",Z),window.addEventListener("resize",P),window.addEventListener("scroll",P,!0),_e={select:e,button:t,popover:r,close:T,refresh:()=>{const x=sf(e);!(x.length===i.length&&x.every((R,fe)=>R.value===i[fe].value&&R.text===i[fe].text&&R.hint===i[fe].hint&&R.disabled===i[fe].disabled))||e.disabled?T(!1):h()}},t.setAttribute("aria-expanded","true"),t.setAttribute("aria-controls",s),t.classList.add("open"),h(),v(),(c||l).focus({preventScroll:!0})}let Ai=null;const ik='a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';let Ci=null,eo=!1,Bi=null;function Bc(e){Bi=e||null}function sk(){return Bi?`Close this dialog? ${Bi[0].toUpperCase()}${Bi.slice(1)} will be kept as a draft; anything else you changed will be lost.`:"Close this dialog? Your changes will be lost."}function Dc(){eo=!0}function ok(){eo=!1}function of(){var e;(e=document.querySelector('#modal-content input:not([type="hidden"]), #modal-content textarea')||document.querySelector("#modal-content select"))==null||e.focus()}function ak(){if(eo)return!0;const e=document.getElementById("modal-content");if(!e)return!1;for(const t of e.querySelectorAll("input, textarea, select"))if(t.tagName==="SELECT"){const n=Array.from(t.options);if(t.multiple){if(n.some(i=>i.selected!==i.defaultSelected))return!0}else{const i=Math.max(0,n.findIndex(s=>s.defaultSelected));if(n.length&&t.selectedIndex!==i)return!0}}else{if(t.type==="hidden")continue;if(t.type==="checkbox"||t.type==="radio"){if(t.checked!==t.defaultChecked)return!0}else if(t.value!==t.defaultValue)return!0}return!1}function z(){Bi=null,Ci=document.activeElement,eo=!1,document.getElementById("modal-overlay").classList.remove("hidden"),setTimeout(()=>{try{const e=document.querySelector("#modal-content input, #modal-content textarea");e&&e.focus()}catch{}},50)}function F(){var e;Bi=null,an(),Ac({restoreFocus:!1}),eo=!1,document.getElementById("modal-overlay").classList.add("hidden"),(e=document.querySelector(".modal"))==null||e.classList.remove("modal-wide"),Ci&&document.contains(Ci)&&typeof Ci.focus=="function"&&Ci.focus(),Ci=null}document.addEventListener("keydown",e=>{if(e.key!=="Tab")return;const t=document.getElementById("modal-overlay");if(!t||t.classList.contains("hidden"))return;const n=t.querySelector(".modal")||t,i=n.querySelectorAll(ik);if(i.length===0)return;const s=i[0],o=i[i.length-1];if(!n.contains(document.activeElement)){e.preventDefault(),s.focus();return}e.shiftKey&&document.activeElement===s?(e.preventDefault(),o.focus()):!e.shiftKey&&document.activeElement===o&&(e.preventDefault(),s.focus())});function Xe(){const e=document.getElementById("modal-overlay");return e?!e.classList.contains("hidden"):!1}function E(e,t="success"){const n=document.getElementById("toast-container"),i=document.createElement("div");i.className=`toast toast-${t}`,t==="error"&&i.setAttribute("role","alert");const s=document.createElement("span");s.className="toast-message",s.textContent=e,i.appendChild(s);const o=document.createElement("button");o.type="button",o.className="toast-close",o.setAttribute("aria-label","Dismiss"),o.textContent="×",i.appendChild(o),n.appendChild(i);const a=()=>{i.classList.add("toast-exit"),i.addEventListener("animationend",()=>i.remove(),{once:!0}),setTimeout(()=>{i.parentNode&&i.remove()},500)},l=Math.min(1e4,Math.max(t==="error"||t==="warning"?5e3:3e3,e.length*50));let c=l,d=Date.now(),p=setTimeout(a,l);return o.addEventListener("click",()=>{clearTimeout(p),a()}),i.addEventListener("mouseenter",()=>{clearTimeout(p),c-=Date.now()-d}),i.addEventListener("mouseleave",()=>{d=Date.now(),p=setTimeout(a,Math.max(c,500))}),i}function Qn(e){const n=(Array.isArray(e==null?void 0:e.warnings)?e.warnings:[]).filter(s=>typeof s=="string"&&s);if(n.length===0)return 0;const i=E(n.join(`
`),"warning");return i==null||i.classList.add("toast-multiline"),n.length}function rk(e){if(!e)return"An unknown error occurred";if(Array.isArray(e.detail)){const n=e.detail.map(i=>i&&typeof i.msg=="string"?i.msg.replace(/^Value error, /,""):"").filter(Boolean);if(n.length)return n.join("; ")}if(typeof e.message=="string"&&e.message)return e.message;const t=e.detail;if(t){if(typeof t=="string")return t;if(typeof t=="object"&&t.message)return t.message}return"An unknown error occurred"}function I(e,t){const n=rk(t),i=t!=null&&t.isNetworkError?" (network)":(t==null?void 0:t.status)>=500?" (server)":"";E(`Failed to ${e}: ${n}${i}`,"error")}function an(){document.querySelectorAll(".inline-dropdown").forEach(e=>e.remove()),Ai&&(document.removeEventListener("keydown",Ai),Ai=null)}function lk(){var n;const e=document.activeElement,t=!!((n=e==null?void 0:e.closest)!=null&&n.call(e,".inline-dropdown"));an(),t&&Xe()&&of()}function to(e){Ai&&document.removeEventListener("keydown",Ai),Ai=e,e&&document.addEventListener("keydown",e)}function no(e,t={}){const{multiSelect:n=!1}=t,i=s=>{n&&e.contains(s.target)||(an(),document.removeEventListener("click",i,!0))};return setTimeout(()=>document.addEventListener("click",i,!0),0),()=>document.removeEventListener("click",i,!0)}let ge={...{currentUser:null,currentView:"my-issues",issues:[],detailNavContext:[],assignees:[],labels:[],activeFilterCategory:"status",selectedIssueIndex:-1,selectedDocIndex:-1,selectedBoardIndex:-1,selectedInboxIndex:-1,selectedSprintIndex:-1,selectedEpicIndex:-1,inboxEntries:[],inboxUnreadCount:0,searchDebounceTimer:null,websocket:null,currentTeam:null,currentProject:null,currentDetailIssue:null,currentDetailSprints:null}};const Mc=new Set;function Ee(e,t){if(typeof e=="string"){const n=ge[e];ge[e]=t,af(e,t,n)}else if(typeof e=="object"){const n=[];for(const[i,s]of Object.entries(e)){const o=ge[i];ge[i]=s,n.push({key:i,value:s,oldValue:o})}n.forEach(({key:i,value:s,oldValue:o})=>{af(i,s,o)})}}function bt(e){return Mc.add(e),()=>Mc.delete(e)}function af(e,t,n){t!==n&&Mc.forEach(i=>{try{i(e,t,n)}catch(s){console.error("State subscriber error:",s)}})}const te=()=>ge.currentUser,qt=e=>Ee("currentUser",e),C=()=>ge.currentView,Zn=e=>Ee("currentView",e),ie=()=>ge.issues,ot=e=>Ee("issues",e),io=()=>ge.detailNavContext,Nt=e=>Ee("detailNavContext",e),Rc=()=>ge.labels,so=e=>Ee("labels",e),rf=()=>ge.activeFilterCategory,ck=e=>Ee("activeFilterCategory",e),lf=()=>ge.selectedIssueIndex,Xn=e=>Ee("selectedIssueIndex",e),dk=()=>ge.selectedDocIndex,cf=e=>Ee("selectedDocIndex",e),df=()=>ge.selectedBoardIndex,Qa=e=>Ee("selectedBoardIndex",e),uk=()=>ge.selectedInboxIndex,Za=e=>Ee("selectedInboxIndex",e),pk=()=>ge.selectedSprintIndex,uf=e=>Ee("selectedSprintIndex",e),mk=()=>ge.selectedEpicIndex,oo=e=>Ee("selectedEpicIndex",e),ce=()=>ge.inboxEntries,Ot=e=>Ee("inboxEntries",e),Xa=()=>ge.inboxUnreadCount,ao=e=>Ee("inboxUnreadCount",e),fk=()=>ge.searchDebounceTimer,hk=e=>Ee("searchDebounceTimer",e),gk=()=>ge.websocket,jc=e=>Ee("websocket",e),A=()=>ge.currentTeam,Di=e=>Ee("currentTeam",e),Y=()=>ge.currentProject,Tt=e=>Ee("currentProject",e||null),vk=e=>{ge.currentProject=e||null},me=()=>ge.currentDetailIssue,Mi=e=>Ee("currentDetailIssue",e),bk=()=>ge.currentDetailSprints,pf=e=>Ee("currentDetailSprints",e),Pc=["backlog","todo","in_progress","in_review","done","canceled"],ro=["backlog","todo","in_progress","in_review"],mf=["urgent","high","medium","low","no_priority"],qc=["no_priority","urgent","high","medium","low"],ff=["backlog","todo","in_progress","in_review","done"],Ja="#issues-list > .issue-row, #issues-list .issue-group:not(.collapsed) .issue-row";function Jn(e){if(!e)return!1;const t=e.tagName;return t==="INPUT"||t==="TEXTAREA"||t==="SELECT"||!!e.isContentEditable}const Nc={};function se(e){Object.assign(Nc,e)}function yk(e){var o;const t=e.target.closest("[data-action]");if(!t||t.tagName==="FORM")return;const n=e.type;if((n==="keydown"||n==="input")&&t!==e.target&&Jn(e.target)||n==="keydown"&&e.key!=="Enter"&&e.key!==" ")return;const i=t.dataset.action,s=Nc[i];if(!s){typeof process<"u"&&((o=process.env)==null?void 0:o.NODE_ENV)!=="production"&&console.warn(`[event-delegation] No handler registered for action "${i}"`);return}s(e,t.dataset,t)}let hf=!1;function wk(){if(!hf){hf=!0;for(const e of["click","change","input","keydown","dragstart","dragend","dragover","dragleave","drop"])document.addEventListener(e,yk);document.addEventListener("submit",e=>{const t=e.target;if(!t.dataset||!t.dataset.action)return;const n=Nc[t.dataset.action];n&&(e.preventDefault(),n(e,t.dataset,t))})}}function $k(e){const t=document.createElement("template");return t.innerHTML=e,G$(t.content),t.innerHTML}const kk=["for","form","formaction","list","headers","usemap","popovertarget","popovertargetaction","commandfor","command","anchor","itemref"];function gf(e,t){t.tagName==="input"&&((e.getAttribute("type")||"").toLowerCase()!=="checkbox"?e.remove():e.setAttribute("disabled",""))}function yt(e){if(!e)return"";try{J.setOptions({breaks:!0,gfm:!0});const n=J.parse(e).replace(/<(\/?)(?:title|style|textarea|xmp)\b[^>]*>/gi,s=>s.replace(/</g,"&lt;").replace(/>/g,"&gt;"));Va.addHook("uponSanitizeElement",gf);let i;try{i=Va.sanitize(n,{FORCE_BODY:!0,ALLOW_DATA_ATTR:!1,SANITIZE_NAMED_PROPS:!0,FORBID_TAGS:["form","button","select","option","optgroup","datalist","fieldset","output"],FORBID_ATTR:kk,ALLOW_ARIA_ATTR:!1})}finally{Va.removeHook("uponSanitizeElement",gf)}return i.includes("/api/attachments/")?$k(i):i}catch(t){return console.error("Markdown parsing error:",t),e.replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\n/g,"<br>")}}function _k(e){if(!e)return"";const t=new Date(e);if(isNaN(t.getTime()))return"";const i=new Date-t;if(i<0)return"just now";const s=Math.floor(i/1e3),o=Math.floor(s/60),a=Math.floor(o/60),r=Math.floor(a/24);return s<60?"just now":o<60?`${o}m ago`:a<24?`${a}h ago`:r===1?"yesterday":r<7?`${r}d ago`:t.toLocaleDateString()}function X({icon:e,heading:t,description:n,cta:i,variant:s}){const o=i?`
        <button class="btn btn-primary empty-state-cta" data-action="${m(i.action)}"${i.data?Object.entries(i.data).map(([r,l])=>` data-${m(r)}="${m(l)}"`).join(""):""}>${u(i.label)}</button>
    `:"";return`
        <div class="empty-state${s==="error"?" empty-state-error":""}">
            <div class="empty-state-icon">${e}</div>
            <h3>${u(t)}</h3>
            <p>${u(n)}</p>
            ${o}
        </div>
    `}const W={issues:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',board:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>',sprints:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>',documents:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>',projects:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',dashboard:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>',epics:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',activity:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',search:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',rituals:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2v4"/><path d="m6.4 6.4 2.8 2.8"/><path d="M2 12h4"/><path d="m6.4 17.6 2.8-2.8"/><path d="M12 18v4"/><path d="m14.8 14.8 2.8 2.8"/><path d="M18 12h4"/><path d="m14.8 9.2 2.8-2.8"/></svg>',team:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',inbox:'<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>'},er={estimate:["gte","lte","eq","isnull"],priority:["eq","in","isnull"],issue_type:["eq","in","isnull"],status:["eq","in","isnull"],labels:["contains","isnull"]},tr={eq:"equals",in:"in (comma-separated)",gte:">=",lte:"<=",contains:"contains",isnull:"is empty"};let vf=0;function bf(e){vf=0;let t="";if(e&&typeof e=="object")for(const[n,i]of Object.entries(e)){const[s,o]=n.split("__");t+=yf(s,o,i)}return`
        <div class="form-group">
            <label>Conditions (optional)</label>
            <div id="condition-rows">
                ${t}
            </div>
            <button type="button" class="btn btn-secondary btn-small" data-action="add-condition-row">+ Add Condition</button>
            <p class="form-help">Filter which tickets this ritual applies to.</p>
            <p id="condition-error" class="form-error" style="display: none; color: #e53e3e;"></p>
        </div>
    `}function yf(e="",t="",n=""){const i=vf++,s=Object.keys(er).map(c=>`<option value="${c}" ${c===e?"selected":""}>${c}</option>`).join(""),a=(e?er[e]:er.estimate).map(c=>`<option value="${c}" ${c===t?"selected":""}>${tr[c]}</option>`).join(""),r=n===!0?"":Array.isArray(n)?n.join(","):n??"",l=t==="isnull";return`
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
    `}function Ek(){const e=document.getElementById("condition-rows");e&&e.insertAdjacentHTML("beforeend",yf()),nr()}function xk(e){const t=document.getElementById(`condition-row-${e}`);t&&t.remove(),nr()}function Ik(e){const t=document.getElementById(`condition-row-${e}`);if(!t)return;const n=t.querySelector(".condition-field"),i=t.querySelector(".condition-operator"),s=n.value;if(!s)return;const o=er[s]||[];i.innerHTML=o.map(a=>`<option value="${a}">${tr[a]}</option>`).join(""),wf(e),nr()}function wf(e){const t=document.getElementById(`condition-operator-${e}`),n=document.getElementById(`condition-value-${e}`);t&&n&&(n.style.display=t.value==="isnull"?"none":"")}function lo(e){const t=document.getElementById("condition-error");t&&(t.textContent=e,t.style.display="block")}function nr(){const e=document.getElementById("condition-error");e&&(e.style.display="none")}function $f(){var i,s,o;const e=document.querySelectorAll(".condition-row"),t={},n=new Set;for(const a of e){const r=(i=a.querySelector(".condition-field"))==null?void 0:i.value,l=(s=a.querySelector(".condition-operator"))==null?void 0:s.value,c=a.querySelector(".condition-value");let d=(o=c==null?void 0:c.value)==null?void 0:o.trim();if(!r&&!l)continue;if(!r)throw lo("Please select a field for all condition rows, or remove empty rows."),new Error("Incomplete condition row: missing field");if(!l)throw lo("Please select an operator for all condition rows."),new Error("Incomplete condition row: missing operator");const p=`${r}__${l}`;if(n.has(p))throw lo(`Duplicate condition: ${r} ${tr[l]}. Each field+operator combination can only be used once.`),new Error(`Duplicate condition key: ${p}`);if(n.add(p),l==="isnull")t[p]=!0;else if(l==="in"||l==="contains")t[p]=d?d.split(",").map(f=>f.trim()).filter(f=>f):[];else if(l==="gte"||l==="lte"||r==="estimate"){if(!d)throw lo(`Please enter a numeric value for ${r} ${tr[l]}.`),new Error(`Missing numeric value for ${p}`);const f=parseInt(d,10);if(isNaN(f))throw lo(`Invalid number "${d}" for ${r}. Please enter a valid integer.`),new Error(`Invalid numeric value for ${p}: ${d}`);t[p]=f}else t[p]=d}return nr(),Object.keys(t).length>0?t:null}se({"add-condition-row":()=>{Ek()},"remove-condition-row":(e,t)=>{xk(Number(t.rowId))},"update-operator-options":(e,t)=>{Ik(Number(t.rowId))},"toggle-value-input":(e,t)=>{wf(Number(t.rowId))}});let xe=[];const ir="project-switcher",Oc="all";function Ri(e){var t;return e&&(((t=xe.find(n=>n.id===e))==null?void 0:t.key)||e)}function Sk(e){return typeof e=="string"&&Tk.test(e)}const Tk=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;function co(e){var n;if(!e)return e||null;if(xe.some(i=>i.id===e))return e;const t=e.toUpperCase();return((n=xe.find(i=>typeof i.key=="string"&&i.key.toUpperCase()===t))==null?void 0:n.id)||e}function uo(e=Y()){const t=document.getElementById(ir);t&&(t.value=e||"")}function Lk(e){vk(e),e&&kc(e),uo(e)}bt((e,t)=>{e==="currentProject"&&(t&&kc(t),uo(t),Zk(t||""))});function kf(){kc(Oc),Tt(null)}const Ak=Object.freeze({value:0,label:"0 points"}),Hc='Charges nothing when the issue closes. "No estimate" counts as 1 point.',sr={fibonacci:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:3,label:"3 points"},{value:5,label:"5 points"},{value:8,label:"8 points"},{value:13,label:"13 points"},{value:21,label:"21 points"}],linear:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:3,label:"3 points"},{value:4,label:"4 points"},{value:5,label:"5 points"},{value:6,label:"6 points"},{value:7,label:"7 points"},{value:8,label:"8 points"},{value:9,label:"9 points"},{value:10,label:"10 points"}],powers_of_2:[{value:null,label:"No estimate"},{value:1,label:"1 point"},{value:2,label:"2 points"},{value:4,label:"4 points"},{value:8,label:"8 points"},{value:16,label:"16 points"},{value:32,label:"32 points"},{value:64,label:"64 points"}],tshirt:[{value:null,label:"No estimate"},{value:1,label:"XS"},{value:2,label:"S"},{value:3,label:"M"},{value:5,label:"L"},{value:8,label:"XL"}]};function le(){return xe}function Ck(e){xe=e}function ji(e){const t=xe.find(i=>i.id===e),n=(t==null?void 0:t.estimate_scale)||"fibonacci";return[...sr[n]||sr.fibonacci,Ak]}function In(e,t){if(e==null)return"No estimate";const i=ji(t).find(s=>s.value===e);return i?i.label:`${e} points`}function or(e,t){return e==null||e===0?!1:!ji(t).some(i=>i.value===e)}function Bk(e){const t=xe.find(a=>a.id===e),n=(t==null?void 0:t.estimate_scale)||"fibonacci",i=(sr[n]||sr.fibonacci).filter(a=>a.value!==null);if(n==="tshirt")return`This project uses t-shirt estimates (${i.map(r=>`${r.label}=${r.value}pt`).join(", ")}). Budget is in points.`;const s=i.map(a=>a.value).join(", ");return`${{fibonacci:"Fibonacci",linear:"Linear",powers_of_2:"Powers of 2"}[n]||n} scale: ${s}`}async function wt(){var t,n;const e=(t=A())==null?void 0:t.id;if(e)try{const i=await g.getProjects(e);if(((n=A())==null?void 0:n.id)!==e)return;xe=i,Ef(),_f()}catch(i){I("load projects",i)}}function _f(){Qk();const e=Y();if(e&&xe.some(s=>s.id===e))return;const t=new URLSearchParams(window.location.search),n=co(t.get("project"));if(n&&xe.some(s=>s.id===n)){Tt(n);return}const i=jm();if(i===Oc){e&&Tt(null);return}if(i&&xe.some(s=>s.id===i)){Tt(i);return}xe.length>0&&Tt(xe[0].id)}function Ef(){const e=document.getElementById(ir);e&&(e.innerHTML='<option value="">All projects</option>'+xe.map(t=>`<option value="${m(t.id)}" data-hint="${m(t.key||"")}">${u(t.name)}</option>`).join(""),uo())}function xf(){const e=jm();return e===Oc?null:e}function ei(){const e=document.getElementById("projects-list");if(xe.length===0){e.innerHTML=X({icon:W.projects,heading:"No projects yet",description:"Create your first project to get started",cta:{label:"Create project",action:"showCreateProjectModal"}});return}e.innerHTML=xe.map(t=>`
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
    `).join("")}function Dk(e){Tt(e),O("issues")}function If(){document.getElementById("modal-title").textContent="Create Project",document.getElementById("modal-content").innerHTML=`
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
    `,z()}async function Mk(e){e.preventDefault();const t=A();if(!t){E("Create a team first before creating a project.","error");return}const n={name:document.getElementById("project-name").value,key:document.getElementById("project-key").value.toUpperCase(),description:document.getElementById("project-description").value,color:document.getElementById("project-color").value,estimate_scale:document.getElementById("project-estimate-scale").value,human_rituals_required:document.getElementById("project-human-rituals-required").checked};try{await g.createProject(t.id,n),await wt(),ei(),F(),E("Project created!","success")}catch(i){I("create project",i)}return!1}async function Rk(e,t){e.preventDefault();const n={name:document.getElementById("project-name").value,description:document.getElementById("project-description").value,color:document.getElementById("project-color").value,estimate_scale:document.getElementById("project-estimate-scale").value,human_rituals_required:document.getElementById("project-human-rituals-required").checked};try{await g.updateProject(t,n),await wt(),ei(),F(),E("Project updated!","success")}catch(i){I("update project",i)}return!1}async function jk(e){const t=xe.find(n=>n.id===e);if(t&&confirm(`Are you sure you want to delete "${t.name}"? This will delete all issues in this project.`))try{await g.deleteProject(e),await wt(),ei(),F(),E("Project deleted","success")}catch(n){I("delete project",n)}}let je=null;function Sf(e,t){const n=document.getElementById(e);n&&(n.checked=t)}async function Pk(e){const t=document.getElementById("ps-default-epic");if(!t)return;t.disabled=!0,t.innerHTML='<option value="">None</option>';let n;try{n=await g.getIssues({project_id:e.id,issue_type:"epic",limit:500})||[]}catch{return}if(je!==e.id)return;const i=n.filter(o=>o.id===e.default_epic_id||o.status!=="done"&&o.status!=="canceled"),s=e.default_epic_id&&!i.some(o=>o.id===e.default_epic_id)?`<option value="${m(e.default_epic_id)}">Current default (not an open epic)</option>`:"";t.innerHTML='<option value="">None</option>'+s+i.map(o=>`<option value="${m(o.id)}">${u(o.identifier)} ${u(o.title)}</option>`).join(""),t.value=e.default_epic_id||"",t.disabled=!1}async function ar(e,{tab:t="general",replace:n=!1,onlyIfView:i}={}){if(n||ut(),xe.length===0&&(await wt(),i&&C()!==i))return;e!==je&&(Ht=[]),je=e,Zn("projects");const s=xe.find(r=>r.id===e);if(!s){E("Project not found","error"),O("projects");return}document.getElementById("project-settings-title").textContent=`${s.name} Settings`,document.getElementById("ps-name").value=s.name||"",document.getElementById("ps-key").value=s.key||"",document.getElementById("ps-description").value=s.description||"",document.getElementById("ps-color").value=s.color||"#6366f1",document.getElementById("ps-estimate-scale").value=s.estimate_scale||"fibonacci",document.getElementById("ps-default-sprint-budget").value=s.default_sprint_budget||"",document.getElementById("ps-unestimated-handling").value=s.unestimated_handling||"default_one_point",document.getElementById("ps-human-rituals-required").checked=s.human_rituals_required===!0,document.getElementById("ps-require-estimate-on-claim").checked=s.require_estimate_on_claim===!0,Sf("ps-require-assignee-on-claim",s.require_assignee_on_claim===!0),Sf("ps-require-epic-on-close",s.require_epic_on_close===!0),Pk(s),document.querySelectorAll(".view").forEach(r=>r.classList.add("hidden")),document.getElementById("project-settings-view").classList.remove("hidden");const o=Lf(e,t),a=Af(e,o.tab);n?window.history.replaceState(o,"",a):window.history.pushState(o,"",a),Cf(t)}const Tf=["general","rules","sprint-rituals","close-rituals","claim-rituals"];function Lf(e,t){return{view:"project-settings",settingsProjectId:e,tab:Tf.includes(t)?t:"general"}}function Af(e,t){const n=`/projects/${encodeURIComponent(e)}/settings`;return t==="general"?n:`${n}?tab=${t}`}function Cf(e){Tf.includes(e)||(e="general");const t=je;t&&window.location.pathname===`/projects/${encodeURIComponent(t)}/settings`&&window.history.replaceState(Lf(t,e),"",Af(t,e)),document.querySelectorAll(".settings-tab").forEach(i=>{i.classList.toggle("active",i.dataset.tab===e)}),document.querySelectorAll(".settings-tab-content").forEach(i=>{i.classList.add("hidden")});const n=document.getElementById(`project-settings-tab-${e}`);n&&n.classList.remove("hidden"),e.endsWith("-rituals")&&(!Ht||Ht.length===0)&&rr()}function qk(){je=null,Ht=[]}async function Nk(){if(!je)return;const e=document.getElementById("ps-name").value.trim();if(!e){E("Project name is required","error");return}const t={name:e,description:document.getElementById("ps-description").value,color:document.getElementById("ps-color").value};try{await g.updateProject(je,t),await wt(),E("Settings saved","success");const n=xe.find(i=>i.id===je);n&&(document.getElementById("project-settings-title").textContent=`${n.name} Settings`)}catch(n){I("save project settings",n)}}async function Ok(){if(!je)return;const e=document.getElementById("ps-default-sprint-budget").value,t=e?parseInt(e):null,n={estimate_scale:document.getElementById("ps-estimate-scale").value,default_sprint_budget:t,unestimated_handling:document.getElementById("ps-unestimated-handling").value,human_rituals_required:document.getElementById("ps-human-rituals-required").checked,require_estimate_on_claim:document.getElementById("ps-require-estimate-on-claim").checked},i=document.getElementById("ps-require-assignee-on-claim");i&&(n.require_assignee_on_claim=i.checked);const s=document.getElementById("ps-require-epic-on-close");s&&(n.require_epic_on_close=s.checked);const o=document.getElementById("ps-default-epic");o&&!o.disabled&&(n.default_epic_id=o.value||null);try{await g.updateProject(je,n),await wt(),E("Settings saved","success")}catch(a){I("save settings",a)}}let Ht=[];async function rr(){const e=je;if(!e)return!1;try{const t=await g.getRituals(e);return e!==je?!1:(Ht=t,Hk(),!0)}catch(t){return I("load rituals",t),!1}}function Hk(){if(!document.getElementById("ps-sprint-rituals-list"))return;const e=Ht.filter(i=>!i.trigger||i.trigger==="every_sprint"),t=Ht.filter(i=>i.trigger==="ticket_close"),n=Ht.filter(i=>i.trigger==="ticket_claim");Fc("ps-sprint-rituals-list",e,"sprint"),Fc("ps-close-rituals-list",t,"close"),Fc("ps-claim-rituals-list",n,"claim")}function Fc(e,t,n){const i=document.getElementById(e);if(!i)return;if(t.length===0){const o={sprint:"sprint close",close:"ticket close",claim:"ticket claim"};i.innerHTML=`<p class="empty-state">No ${o[n]} rituals configured.</p>`;return}const s=o=>m(o||"auto");i.innerHTML=t.map(o=>{let a="";if(o.group_name){const r=o.weight!=null&&o.weight!==1?` w:${o.weight}`:o.percentage!=null?` ${o.percentage}%`:"";a=`<span class="badge badge-ritual-group">${u(o.group_name)}${r}</span>`}return`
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
  `}).join("")}async function Fk(e){if(!je)return;let t=[];try{t=await g.getRitualGroups(je)}catch{}document.getElementById("modal-title").textContent="Create Ritual",document.getElementById("modal-content").innerHTML=`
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
        ${bf(null)}
      </div>
      <button type="submit" class="btn btn-primary">Create Ritual</button>
    </form>
  `,z()}function Uk(){var n;const e=(n=document.getElementById("ritual-trigger"))==null?void 0:n.value,t=document.getElementById("ritual-conditions-section");t&&(t.style.display=e==="every_sprint"?"none":"")}function Gk(){const e=document.getElementById("ritual-group"),t=document.getElementById("ritual-group-create-inline"),n=document.getElementById("ritual-weight-group"),i=document.getElementById("ritual-percentage-group");if(e.value==="__create__")t.classList.remove("hidden"),n.classList.add("hidden"),i.classList.add("hidden");else if(t.classList.add("hidden"),e.value){const o=e.options[e.selectedIndex].dataset.mode;n.classList.toggle("hidden",o!=="random_one"),i.classList.toggle("hidden",o!=="percentage")}else n.classList.add("hidden"),i.classList.add("hidden")}async function Bf(){const e=document.getElementById("ritual-group");if(e.value==="__create__"){const t=document.getElementById("ritual-new-group-name").value.trim();if(!t)throw E("Group name is required","error"),new Error("Group name required");const n=document.getElementById("ritual-new-group-mode").value;return(await g.createRitualGroup(je,{name:t,selection_mode:n})).id}return e.value||null}async function zk(e){var s;e.preventDefault();let t;try{t=$f()}catch{return!1}let n;try{n=await Bf()}catch{return!1}const i={name:document.getElementById("ritual-name").value,prompt:document.getElementById("ritual-prompt").value,trigger:document.getElementById("ritual-trigger").value,approval_mode:document.getElementById("ritual-mode").value,note_required:document.getElementById("ritual-note-required").checked,artifact:((s=document.getElementById("ritual-artifact"))==null?void 0:s.value)||null,conditions:t};if(n){i.group_id=n;const o=document.getElementById("ritual-weight"),a=document.getElementById("ritual-percentage");!document.getElementById("ritual-weight-group").classList.contains("hidden")&&o.value&&(i.weight=parseFloat(o.value)),!document.getElementById("ritual-percentage-group").classList.contains("hidden")&&a.value&&(i.percentage=parseFloat(a.value))}try{await g.createRitual(je,i),await rr(),F(),E("Ritual created!","success")}catch(o){I("create ritual",o)}return!1}async function Vk(e){const t=Ht.find(a=>a.id===e);if(!t)return;let n=[];try{n=await g.getRitualGroups(je)}catch{}const i=n.find(a=>a.id===t.group_id),s=i&&i.selection_mode==="random_one",o=i&&i.selection_mode==="percentage";document.getElementById("modal-title").textContent="Edit Ritual",document.getElementById("modal-content").innerHTML=`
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
        ${bf(t.conditions)}
      </div>
      <button type="submit" class="btn btn-primary">Save Changes</button>
    </form>
  `,z()}function Kk(e,t){const n=i=>i&&Object.keys(i).length?JSON.stringify(Object.keys(i).sort().map(s=>[s,i[s]])):"";return n(e)===n(t)}async function Wk(e,t){var a,r;e.preventDefault();let n;try{n=$f()}catch{return!1}let i;try{i=await Bf()}catch{return!1}const s={name:document.getElementById("ritual-name").value,prompt:document.getElementById("ritual-prompt").value,trigger:document.getElementById("ritual-trigger").value,approval_mode:document.getElementById("ritual-mode").value,note_required:document.getElementById("ritual-note-required").checked,artifact:((a=document.getElementById("ritual-artifact"))==null?void 0:a.value)||null,conditions:n,group_id:i||""},o=((r=Ht.find(l=>l.id===t))==null?void 0:r.conditions)??null;if(Kk(o,n)&&delete s.conditions,i){const l=document.getElementById("ritual-weight"),c=document.getElementById("ritual-percentage");!document.getElementById("ritual-weight-group").classList.contains("hidden")&&l.value&&(s.weight=parseFloat(l.value)),!document.getElementById("ritual-percentage-group").classList.contains("hidden")&&c.value&&(s.percentage=parseFloat(c.value))}try{await g.updateRitual(t,s),await rr(),F(),E("Ritual updated!","success")}catch(l){I("update ritual",l)}return!1}async function Yk(e,t){if(confirm(`Delete ritual "${t}"? This cannot be undone.`))try{await g.deleteRitual(e),await rr(),E("Ritual deleted","success")}catch(n){I("delete ritual",n)}}se({"view-project":(e,t)=>{Dk(t.projectId)},"view-project-settings":(e,t)=>{ar(t.projectId)},"create-project":e=>{Mk(e)},"update-project":(e,t)=>{Rk(e,t.projectId)},"confirm-delete-project":(e,t)=>{jk(t.projectId)},"edit-project-ritual":(e,t)=>{Vk(t.ritualId)},"delete-project-ritual":(e,t)=>{Yk(t.ritualId,t.ritualName)},"create-project-ritual":e=>{zk(e)},"update-project-ritual":(e,t)=>{Wk(e,t.ritualId)},"toggle-ritual-conditions":()=>{Uk()},"ritual-group-change":()=>{Gk()}});function Df(){const t=new URLSearchParams(window.location.search).get("project");return t?co(t):xf()}function Qk(){const e=new URLSearchParams(window.location.search),t=e.get("project");if(!t)return;const n=Ri(co(t));!n||n===t||(e.set("project",n),history.replaceState(history.state,"",`${window.location.pathname}?${e.toString()}${window.location.hash}`))}function Zk(e){const t=new URLSearchParams(window.location.search);e?t.set("project",Ri(e)):t.delete("project");const n=t.toString(),i=n?`${window.location.pathname}?${n}`:window.location.pathname;history.replaceState(history.state,"",i)}const Uc={},Pi=new Map;let Gc=null,zc=null,Vc=null,po=null,Kc=null,Wc=null,Yc=null,Mf=!1,ti=!1,rn=0;const Xk=200;function Jk(e){Object.assign(Uc,e)}function e_({beforeNavigate:e,detailRoute:t,detailPopstate:n,restoreProject:i,issueNavigate:s,epicNavigate:o,beforeScrollRestore:a}={}){e&&(Gc=e),t&&(zc=t),n&&(Vc=n),i&&(po=i),s&&(Kc=s),o&&(Wc=o),a&&(Yc=a)}function Rf(){return Object.keys(Uc)}const jf=["issues","query","board","sprints","epics","documents","rituals","my-issues"],Pf={issue:"issues",issues:"issues",epic:"epics",sprint:"sprints",document:"documents",projects:"projects",people:"people"},t_={board:"issues",rituals:"projects"};function n_(e){const t=e==="my-issues"?"/":`/${e}`,n=jf.includes(e)?Y():null;return n?`${t}?project=${encodeURIComponent(Ri(n))}`:t}function i_(){document.querySelectorAll(".sidebar-nav .nav-item[data-view], .issues-layout-toggle a[data-view]").forEach(Qc)}function Qc(e){var i;const t=(i=e==null?void 0:e.dataset)==null?void 0:i.view;if(!t)return;const n=n_(t);e.getAttribute("href")!==n&&e.setAttribute("href",n)}function mo(e){const t=t_[e]||e;document.querySelectorAll(".nav-item").forEach(n=>{n.classList.toggle("active",n.dataset.view===t)})}function lr(){Gc&&Gc()}function O(e,t=!0,{transition:n=!1}={}){if(t&&ut(),Zn(e),t){let o;const a=Df(),r=a?encodeURIComponent(Ri(a)):null;e==="my-issues"?o=a?`/?project=${r}`:"/":e==="issues"&&window.location.search?o=`/issues${window.location.search}`:jf.includes(e)&&a?o=`/${e}?project=${r}`:o=`/${e}`,history.pushState({view:e},"",o)}mo(e),lr();const i=()=>{document.querySelectorAll(".view").forEach(a=>a.classList.add("hidden"));const o=document.getElementById(`${e}-view`);o&&o.classList.remove("hidden")};n&&document.startViewTransition?document.startViewTransition(i):i();const s=Uc[e];s&&s(),t&&window.scrollTo(0,0)}const fo={"gate-approvals":"inbox",approvals:"inbox",team:"people"},s_=new Set(["team","approvals","gate-approvals"]),o_={approvals:"kind=approvals","gate-approvals":"kind=approvals"};function qf(){var i;Zn(null);const e=window.location.pathname.split("/").filter(Boolean),t=e.length===0?"my-issues":fo[e[0]]||e[0],n=e.length<=1&&Rf().includes(t);document.querySelectorAll(".view").forEach(s=>s.classList.add("hidden")),n?((i=document.getElementById(`${t}-view`))==null||i.classList.remove("hidden"),mo(t)):mo(Pf[e[0]]||null)}function Zc(){var s;const t=window.location.pathname.split("/").filter(Boolean);po&&po(),C()||Zn("my-issues");let n="my-issues",i;if(t.length===0||t[0]==="")O("my-issues",!1);else if(zc&&(i=zc(t))){const o=Pf[t[0]];return o&&mo(o),i}else{if(n=t[0],fo[n]){if(t.length===1&&s_.has(n)){const a=o_[n]||window.location.search.slice(1);history.replaceState({view:fo[n]},"",`/${fo[n]}${a?`?${a}`:""}`)}n=fo[n]}Rf().includes(n)?O(n,!1):(n="my-issues",O("my-issues",!1))}(s=history.state)!=null&&s.view||history.replaceState({...history.state||{},view:n},"",window.location.href)}function ut(){ti=!1,rn++,Of(window.scrollY)}function cr(e){ut(),history.pushState({view:"issue",identifier:e},"",`/issue/${e}`),Kc&&Kc(e)}function Nf(e){ut(),history.pushState({view:"epic",identifier:e},"",`/epic/${e}`),Wc&&Wc(e)}function Xc(e=Jc(),t=rn){const n=e.map(i=>Pi.get(i)).find(i=>i!==void 0);n!==void 0?requestAnimationFrame(()=>{t===rn&&(Yc&&Yc(),window.scrollTo(0,n),ti=!1)}):t===rn&&(ti=!1)}let a_=0;function Jc(e=!1){var i;const t=window.location.href;let n=(i=history.state)==null?void 0:i.scrollKey;if(!n&&e){n=`s${Date.now().toString(36)}${++a_}`;try{history.replaceState({...history.state||{},scrollKey:n},"",t)}catch{n=null}}return n?[`entry:${n}`,t]:[t]}function Of(e){for(const t of Jc(!0))Pi.delete(t),Pi.set(t,e);for(;Pi.size>Xk;)Pi.delete(Pi.keys().next().value)}function Hf(e){const t=rn,n=Jc();if(e&&typeof e.then=="function"){const i=()=>{t===rn&&Xc(n,t)};e.then(i,()=>{t===rn&&(ti=!1)}),setTimeout(()=>{t===rn&&(ti=!1)},r_)}else Xc(n,t)}const r_=1e4;function Ff(){Mf||(Mf=!0,window.addEventListener("scroll",()=>{ti||Of(window.scrollY)},{passive:!0}),window.addEventListener("popstate",e=>{var n;ti=!0,rn++,po&&po({fromHistory:!0});const t=e.state&&Vc?Vc(e.state):!1;if(t){Hf(t);return}(n=e.state)!=null&&n.view?(O(e.state.view,!1),Xc()):Hf(Zc())}))}let ed=[];function l_(e){const t=e.user_name||e.name||e.user_email||e.email||"Unknown";return{id:e.user_id||e.id,name:t,email:e.user_email||e.email||null,is_agent:!1,parent_user_id:null,parent_user_name:null}}function c_(e){return{id:e.id,name:e.name,email:null,is_agent:!0,parent_user_id:e.parent_user_id||null,parent_user_name:e.parent_user_name||null,avatar_url:e.avatar_url||null,kind:e.kind||null,registered_by_id:e.registered_by_id||null,idle:e.idle===!0}}function ho(e,t){const n=e().map(l_),i=t().map(c_);ed=[...n,...i]}function Ft(e){return e&&ed.find(t=>t.id===e)||null}function Lt(e){return e?e.is_agent?e.name||"Agent":e.name||e.email||"User":null}function dr(e,t=!1){const n=u(e.name||e.email||"Unknown");if(!e.is_agent)return n;const i=e.parent_user_name?` (${u(e.parent_user_name)})`:" (agent)",s=t===!0?1:Number(t)||0;return`${s?`${"&nbsp;&nbsp;".repeat(s)}- `:""}${n}${i}`}function go({includeIdle:e=!1,keepId:t=null}={}){const n=ed.filter(v=>e||!v.idle||v.id===t),i=n.filter(v=>!v.is_agent),s=new Set(i.map(v=>v.id)),o=n.filter(v=>v.is_agent),a=new Set(o.map(v=>v.id)),r=(v,w)=>v.name.localeCompare(w.name),l=v=>v.registered_by_id&&a.has(v.registered_by_id),c=new Map,d=new Map;o.forEach(v=>{const[w,y]=l(v)?[c,v.registered_by_id]:[d,v.parent_user_id];w.has(y)||w.set(y,[]),w.get(y).push(v)});const p=[],f=(v,w)=>{p.push({assignee:v,indent:w}),(c.get(v.id)||[]).sort(r).forEach(k=>p.push({assignee:k,indent:2}))};return i.forEach(v=>{p.push({assignee:v,indent:!1}),(d.get(v.id)||[]).sort(r).forEach(w=>f(w,!0))}),o.filter(v=>!l(v)&&!s.has(v.parent_user_id)).sort(r).forEach(v=>f(v,!1)),p}function qi({keepId:e=null}={}){const t=document.getElementById("assignee-filter");if(!t)return;const n=e||t.value;let i=`
        <option value="">All Assignees</option>
        <option value="me">Assigned to me</option>
        <option value="unassigned">Unassigned</option>
    `;go({keepId:n}).forEach(({assignee:s,indent:o})=>{i+=`<option value="${m(s.id)}">${dr(s,o)}</option>`}),t.innerHTML=i,n&&(t.value=n)}function d_(e){const t=document.getElementById("assignee-filter");if(!t||!e)return;!Array.from(t.options).some(i=>i.value===e)&&Ft(e)&&qi({keepId:e}),t.value=e}let Ni=[];function pt(){return Ni}function u_(e){Ni=Array.isArray(e)?e:[]}function p_(e){const t=Zm(e==null?void 0:e.avatar_url),n=m((e==null?void 0:e.name)||"Agent");return t?Tc(t)?`
        <div class="agent-avatar agent-avatar-purple">
          <img class="avatar-img" src="${m(t)}" alt="${n}">
        </div>
      `:`<div class="agent-avatar agent-avatar-purple avatar-emoji">${u(t)}</div>`:`
    <div class="agent-avatar agent-avatar-purple">
      <span class="agent-emoji">🤖</span>
      <span class="agent-initial">${n.charAt(0).toUpperCase()}</span>
    </div>
  `}async function m_(e){var t,n;if(e||(e=(t=A())==null?void 0:t.id),!!e)try{const i=await g.getTeamAgents(e);if(((n=A())==null?void 0:n.id)!==e)return;Ni=i,ho(Et,pt),qi()}catch(i){console.error("Failed to load team agents:",i),I("load team agents",i)}}async function vo(e){var t;if(e||(e=(t=A())==null?void 0:t.id),!!e)try{Ni=await g.getTeamAgents(e),ho(Et,pt),qi(),f_()}catch(n){I("load agents",n)}}function f_(){var o;const e=document.getElementById("agents-list");if(!e)return;const t=(o=te())==null?void 0:o.id,n=Ni.filter(a=>a.parent_user_id===t&&a.kind!=="session");if(n.length===0){e.innerHTML=X({icon:W.dashboard,heading:"No agents yet",description:"Create an agent to give CLI automation its own identity"});return}const i=le(),s=a=>{if(!a)return"Team-wide";const r=i.find(l=>l.id===a);return r?`Project ${r.key}`:"One project"};e.innerHTML=n.map(a=>{const r=m(a.id),l=Ni.filter(d=>d.registered_by_id===a.id).length,c=[s(a.agent_project_id),a.can_register?`Registrar · ${l} session${l===1?"":"s"}`:null,`Created ${Be(a.created_at)}`].filter(Boolean).join(" · ");return`
      <a class="list-row-2line agent-link-row" href="/people/${r}" data-action="view-person" data-user-id="${r}">
        <div class="agent-link-avatar" aria-hidden="true">${p_(a)}</div>
        <div class="list-row-main">
          <div class="list-row-title">${u(a.name)}${a.is_active===!1?' <span class="badge badge-neutral">Deactivated</span>':""}</div>
          <div class="list-row-sub">${u(c)}</div>
        </div>
        <span class="list-row-right list-row-sub">Open profile</span>
      </a>`}).join("")}function h_(){const e=le();document.getElementById("modal-title").textContent="Create Agent",document.getElementById("modal-content").innerHTML=`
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
  `;const t=document.getElementById("agent-project-scoped");t&&t.addEventListener("change",function(){document.getElementById("agent-project-select").style.display=this.checked?"block":"none"}),z()}function Uf(e,t,n=!1){const i=u(t),s=n?`<p>Then give each Claude Code session its own identity:</p>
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
  `,z()}async function g_(e){var r,l,c,d;e.preventDefault();const t=(r=A())==null?void 0:r.id;if(!t)return E("No team selected","error"),!1;const n=document.getElementById("agent-name").value.trim(),i=((l=document.getElementById("agent-avatar"))==null?void 0:l.value.trim())||null,s=document.getElementById("agent-project-scoped").checked,o=(c=document.getElementById("agent-project"))==null?void 0:c.value,a=!!((d=document.getElementById("agent-registrar"))!=null&&d.checked);try{let p;s&&o?p=await g.createProjectAgent(o,n,i,a):p=await g.createTeamAgent(t,n,i,a),F(),Uf("Agent Created",p.api_key,!!p.can_register),await vo(),ur(p.id,{created:!0})}catch(p){I("create agent",p)}return!1}async function v_(e,t){if(confirm(`Generate a new API key for "${t}"? Existing keys will keep working.`))try{const n=await g.createAgentKey(e);Uf("New Agent Key",n.key),ur(e,{credentials:!0})}catch(n){I("generate agent key",n)}}async function b_(e,t,n){const i=n?`Make "${t}" a registrar? Its keys will only be able to register session identities and read; it will no longer be able to write as itself.`:`Stop "${t}" being a registrar? It will write as itself again; the session identities it registered keep working until their keys expire, and cannot be renewed.`;if(confirm(i))try{await g.updateAgent(e,{can_register:n}),E(n?"Agent is now a registrar":"Agent is no longer a registrar","success"),await vo(),ur(e)}catch(s){I("change registrar",s)}}function ur(e,{deleted:t=!1,created:n=!1,credentials:i=!1}={}){window.dispatchEvent(new CustomEvent("chaotic:agent-changed",{detail:{agentId:e,deleted:t,created:n,credentials:i}}))}function y_(){const e=document.getElementById("new-agent-key").textContent;navigator.clipboard.writeText(e).then(()=>{E("Agent API key copied to clipboard","success")}).catch(()=>{E("Failed to copy","error")})}async function w_(e,t){if(confirm(`Delete agent "${t}"? This will revoke all its API keys and cannot be undone.`))try{await g.deleteAgent(e),E("Agent deleted","success"),await vo(),ur(e,{deleted:!0})}catch(n){I("delete agent",n)}}se({"create-agent":e=>{g_(e)},"copy-agent-key":()=>{y_()},"dismiss-agent-modal":()=>{F(),vo()},"delete-agent":(e,t)=>{e!=null&&e.type&&e.type!=="click"||w_(t.agentId,t.agentName)},"generate-agent-key":(e,t)=>{e!=null&&e.type&&e.type!=="click"||v_(t.agentId,t.agentName)},"toggle-agent-registrar":(e,t)=>{e!=null&&e.type&&e.type!=="click"||b_(t.agentId,t.agentName,t.canRegister!=="true")}});const Gf=24,at=new Map,Ie=new Map,At=new Map;let ln=null;function $_(e){return Array.isArray(e)?[...e].map(String).sort():e}function zf(e){const t=Object.entries(e||{}).filter(([,n])=>n!=null&&n!==""&&!(Array.isArray(n)&&n.length===0)).map(([n,i])=>[n,$_(i)]).sort(([n],[i])=>n<i?-1:n>i?1:0);return JSON.stringify(t)}function pr(e,t){for(Ie.delete(e),Ie.set(e,t);Ie.size>Gf;){const n=Ie.keys().next().value;Ie.delete(n)}Vf()}function Vf(){if(at.size===0)return;const e=new Set;Ie.forEach(t=>t.ids.forEach(n=>e.add(n))),at.forEach((t,n)=>{e.has(n)||at.delete(n)})}function k_(e){return(e||[]).filter(t=>t&&t.id&&!t._isOptimistic)}function Kf(e){const t=Ie.get(e);return t?(pr(e,t),t.ids.map(n=>at.get(n)).filter(Boolean)):null}function bo(e){return at.get(e)}function __(e){var t;return((t=Ie.get(e))==null?void 0:t.meta)||{}}function Wf(e,t){if(!e||!t)return!1;const n=Date.parse(e),i=Date.parse(t);return Number.isNaN(n)||Number.isNaN(i)?e>t:n>i}function td(e){const t=at.get(e.id);if(!Wf(t==null?void 0:t.updated_at,e.updated_at)){if(e.description==null&&(t==null?void 0:t.description)!=null&&t.updated_at===e.updated_at){at.set(e.id,{...e,description:t.description});return}at.set(e.id,e)}}const nd=new Set;function E_(e){return nd.add(e),()=>nd.delete(e)}function Yf(e,t,n){if(!Array.isArray(t))return;const i=k_(t);i.forEach(td);const s=Ie.get(e);pr(e,{ids:i.map(o=>o.id),meta:n??(s==null?void 0:s.meta)??{}}),nd.forEach(o=>{try{o(e)}catch(a){console.error(a)}})}function x_(e,t){const n=Ie.get(e);n&&(n.meta=t)}function mr(e){e!=null&&e.id&&at.has(e.id)&&td(e)}function I_(e){Ie.delete(e),At.forEach((t,n)=>{t===e&&At.delete(n)}),ln===e&&(ln=null),Vf()}function S_(e){at.delete(e),Ie.forEach(t=>{t.ids.includes(e)&&(t.ids=t.ids.filter(n=>n!==e))})}function fr(e){ln=e}function T_(){return ln}function Qf(e,t){for(At.delete(e),At.set(e,t);At.size>Gf;)At.delete(At.keys().next().value)}function L_(e){const t=At.get(e);return t&&Ie.has(t)?t:null}function A_({maxQueries:e=3}={}){const t=[...Ie.entries()].slice(-e),n=new Set(t.map(([s])=>s)),i=new Set;return t.forEach(([,s])=>s.ids.forEach(o=>i.add(o))),{queries:t.map(([s,o])=>[s,{ids:[...o.ids],meta:o.meta||{}}]),entities:[...i].map(s=>at.get(s)).filter(Boolean),views:[...At.entries()].filter(([,s])=>n.has(s))}}function C_(e){if(!e||!Array.isArray(e.queries))return;const t=new Map((e.entities||[]).filter(n=>n==null?void 0:n.id).map(n=>[n.id,n]));e.queries.forEach(([n,i])=>{Ie.has(n)||!Array.isArray(i==null?void 0:i.ids)||(i.ids.forEach(s=>{t.has(s)&&td(t.get(s))}),pr(n,{ids:i.ids.filter(s=>at.has(s)),meta:i.meta||{}}))}),(e.views||[]).forEach(([n,i])=>{!At.has(n)&&Ie.has(i)&&Qf(n,i)})}function Zf(e){const t=(e.labels||[]).map(i=>`${i.id}:${i.name}:${i.color}`).join(","),n=[e.status,e.priority,e.estimate,e.assignee_id,e.issue_type,e.title].map(i=>i??"").join("|");return`${e.id}|${e.updated_at}|${e.sprint_id??""}|${t}|${e.description==null?0:1}|${n}`}function Xf(e,t){if(!Array.isArray(e)||!Array.isArray(t)||e.length!==t.length)return!1;for(let n=0;n<e.length;n++)if(Zf(e[n])!==Zf(t[n]))return!1;return!0}const Jf=["status","priority"],eh=["assignee_id","sprint_id","issue_type"],B_={assignee_id:"unassigned",sprint_id:"no_sprint"},D_=["scope","project_id","sort_by","order","limit"],ni=e=>(e||[]).map(t=>String(t).toLowerCase());function M_(e,t){if(e.search||t.search||t.sort_by==="random"||D_.some(n=>(e[n]??null)!==(t[n]??null))||t.label!==void 0&&t.label_match!=="any")return!1;for(const n of Jf)if(e[n]!==void 0&&(t[n]===void 0||!t[n].every(i=>e[n].includes(i))))return!1;for(const n of eh)if(e[n]!==void 0&&e[n]!==t[n])return!1;if(e.label!==void 0){if(t.label===void 0||e.label_match!==t.label_match)return!1;const n=ni(e.label);if(!ni(t.label).every(i=>n.includes(i)))return!1}if(e.exclude_label!==void 0){const n=ni(t.exclude_label);if(!ni(e.exclude_label).every(i=>n.includes(i)))return!1}return!0}function th(e){const t=e.label===void 0?null:ni(e.label),n=e.exclude_label===void 0?null:ni(e.exclude_label);return i=>{for(const s of Jf)if(e[s]!==void 0&&!e[s].includes(i[s]))return!1;for(const s of eh){if(e[s]===void 0)continue;const o=e[s]===B_[s]?null:e[s];if((i[s]??null)!==o)return!1}if(t||n){const s=ni((i.labels||[]).map(o=>o.name));if(t&&!t.some(o=>s.includes(o))||n&&n.some(o=>s.includes(o)))return!1}return!0}}function R_(e){if(e!=null&&e.search)return null;const t=Object.fromEntries(JSON.parse(zf(e)));let n=null,i=null;if(Ie.forEach((r,l)=>{if(n&&r.ids.length>=n.ids.length)return;let c;try{c=Object.fromEntries(JSON.parse(l))}catch{return}M_(c,t)&&(n=r,i=l)}),!n)return null;pr(i,n);const s=th(t),o=n.ids.map(r=>at.get(r)).filter(r=>r&&s(r)),a=t.limit;return{rows:o,complete:!(typeof a=="number"&&n.ids.length>=a)}}function j_(){at.clear(),Ie.clear(),At.clear(),ln=null}bt((e,t,n)=>{if(e==="currentTeam"){((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&j_();return}if(e!=="issues"||ln===null||!Ie.has(ln)||C()!=="issues")return;const i=Ie.get(ln);Yf(ln,ie(),i.meta)});let cn=0,Oi=!1,yo=null,hr=null,wo=0;const ii=new Map;function gr(){const e=document.getElementById("ws-status-badge");e&&(e.classList.toggle("hidden",cn===0&&!Oi),e.textContent=Oi?"Stopped":"Offline",e.title=Oi?"Live updates stopped — reload to try again":"Live updates disconnected — reconnecting")}function we(e,t){return ii.has(e)||ii.set(e,new Set),ii.get(e).add(t),()=>{var n;return(n=ii.get(e))==null?void 0:n.delete(t)}}function P_(e){const t=Math.min(1e3*Math.pow(2,e),3e4),n=t*.25*(Math.random()*2-1);return Math.max(500,Math.round(t+n))}const q_=1e3;function vr(){hr&&(clearTimeout(hr),hr=null)}const N_="chaotic",id=4001,O_=4003,H_="chaotic.bearer.";function F_(e){return[N_,H_+e]}function nh(e,{isReconnect:t=!1}={}){yo&&(clearTimeout(yo),yo=null),vr();const n=gk();n&&(n.onopen=null,n.onmessage=null,n.onclose=null,n.onerror=null,n.close(),jc(null)),!t&&(cn>0||Oi)&&(cn=0,Oi=!1,gr());const i=g.getToken();if(!i)return;const s=++wo,a=`${window.location.protocol==="https:"?"wss:":"ws:"}//${window.location.host}/ws?team_id=${encodeURIComponent(e)}`;try{const r=new WebSocket(a,F_(i));jc(r);let l=!1;const c=()=>{if(l||s!==wo)return;l=!0,vr();const d=cn>0;d&&E("Live updates reconnected","success"),cn=0,gr(),d&&sd({type:"reconnected",entity:"connection",data:{}})};r.onopen=()=>{s===wo&&(console.log("WebSocket connected"),vr(),hr=setTimeout(c,q_))},r.onmessage=d=>{if(s!==wo)return;c();let p;try{p=JSON.parse(d.data)}catch(f){console.error("WebSocket: malformed message",f);return}sd(p)},r.onclose=d=>{if(s!==wo)return;console.log("WebSocket disconnected"),vr();const p=d==null?void 0:d.code;if(p===id||p===O_){jc(null),cn=0;const h=p===id&&$c()===i;Oi=!h,gr();let v="forbidden";p===id&&(v=h?"unauthorized":"superseded"),sd({type:v,entity:"connection",data:{code:p,teamId:e}});return}cn++,cn===1&&E("Live updates disconnected. Reconnecting...","warning"),gr();const f=P_(cn-1);yo=setTimeout(()=>{yo=null,A()&&A().id===e&&nh(e,{isReconnect:!0})},f)},r.onerror=d=>{console.error("WebSocket error:",d)}}catch(r){console.error("Failed to connect WebSocket:",r)}}function sd(e){const{type:t,entity:n,data:i}=e;if(!t||!n){console.warn("WebSocket: ignoring message with missing type/entity",e);return}const s={type:t,entity:n},o=ii.get(`${n}:${t}`);if(o)for(const l of o)try{l(i,s)}catch(c){console.error(`WebSocket handler error (${n}:${t}):`,c)}const a=ii.get(n);if(a)for(const l of a)try{l(i,s)}catch(c){console.error(`WebSocket handler error (${n}):`,c)}const r=ii.get("*");if(r)for(const l of r)try{l(i,s)}catch(c){console.error("WebSocket handler error (*):",c)}}function $o(e,t=Js()){var n;if(!e)return null;if(e.lease_expires_at){const i=new Date(e.lease_expires_at)-t;if(i>0)return{kind:"held",leftMs:i}}return e.status==="in_progress"&&((n=e.assignee)!=null&&n.is_agent)?{kind:"unheld"}:null}function U_(e){const t=Math.floor(e/6e4);if(t<1)return"under a minute";const n=Math.floor(t/60),i=t%60;return n?`${n}h${i?` ${i}m`:""}`:`${i}m`}function od(e,{now:t=Js(),lapsedAt:n=null}={}){const i=$o(e,t);if((i==null?void 0:i.kind)==="held"){const s=new Date(e.lease_expires_at).toLocaleString();return`<span class="lease-chip lease-held" title="${m(`Claimed until ${s}`)}">${u(U_(i.leftMs))} left</span>`}return n?`<span class="lease-chip lease-lapsed" title="${m(`Lease ran out ${new Date(n).toLocaleString()}`)}">Lease lapsed</span>`:(i==null?void 0:i.kind)==="unheld"?'<span class="lease-chip lease-unheld" title="In progress with no live lease">No lease</span>':""}bt(e=>{e==="currentProject"&&C()==="rituals"&&queueMicrotask(()=>ih())});async function ih(){const e=Y();if(e){Zn("projects"),await ar(e,{tab:"sprint-rituals",replace:!0,onlyIfView:"projects"});return}const t=document.getElementById("rituals-content");t&&(t.innerHTML=X({icon:W.projects,heading:"Select a project",description:"Rituals live in each project's settings. Pick a project in the sidebar switcher, or press P."}))}async function G_(e,t){try{await g.approveAttestation(e,t),E("Ritual approved!","success"),await To(),Ad()}catch(n){I("approve ritual",n)}}function ad(e){return e==="document"?`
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
        `:""}function rd(e){var t,n;if(e==="document"){const i=(((t=document.getElementById("ritual-artifact-document"))==null?void 0:t.value)||"").trim();if(!i){E("This ritual requires the document you wrote for it.","error");return}return{document_id:i}}if(e==="url"){const i=(((n=document.getElementById("ritual-artifact-url"))==null?void 0:n.value)||"").trim();if(!i){E("This ritual requires a link to the artifact.","error");return}return{url:i}}return null}async function sh(e,t,n,i="",s=null,o=!1,a=null){document.getElementById("modal-title").textContent=`Sign off: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="complete-gate-ritual-form">
            <div class="form-group">
                <label for="gate-note">Note${o?" (required)":""}</label>
                <textarea id="gate-note" placeholder="Describe what was done..." ${o?"required":""}></textarea>
            </div>
            ${ad(i)}
            <button type="submit" class="btn btn-primary">Sign off</button>
        </form>
    `,document.getElementById("complete-gate-ritual-form").addEventListener("submit",r=>{z_(r,e,t,i,s,n,o,a)}),z()}async function z_(e,t,n,i="",s=null,o="",a=!1,r=null){var p,f;e.preventDefault();const l=document.getElementById("gate-note").value.trim();if(a&&!l)return E("This sign-off needs a note.","error"),document.getElementById("gate-note").focus(),!1;const c=rd(i);if(c===void 0)return!1;const d=(f=(p=e.target)==null?void 0:p.querySelector)==null?void 0:f.call(p,'button[type="submit"]');if(d!=null&&d.disabled)return!1;d&&(d.disabled=!0);try{await g.completeGateRitual(t,n,l||null,c)}catch(h){return d&&(d.disabled=!1),I("complete gate ritual",h),r&&r(),!1}try{if(E(o?`Signed off on ${o}.`:"Signed off.","success"),await To(),s)return F(),await s(),!1;const h=VE();h&&!h.in_limbo?(F(),E("Limbo cleared! Next sprint is now active.","success")):Ad()}catch(h){console.error("Failed to refresh after a sign-off:",h)}return!1}function V_(e,t,n,i,s="",o=!0){document.getElementById("modal-title").textContent=`Attest: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="attest-ticket-ritual-form">
            ${i?`<p class="ritual-prompt-hint">${u(i)}</p>`:""}
            <div class="form-group">
                <label for="attest-ritual-note">Note (${o?"required":"optional"})</label>
                <textarea id="attest-ritual-note" placeholder="Describe what was done..." ${o?"required":""}></textarea>
            </div>
            ${ad(s)}
            <button type="submit" class="btn btn-primary">Attest</button>
        </form>
    `,document.getElementById("attest-ticket-ritual-form").addEventListener("submit",a=>{K_(a,e,t,s,o)}),z()}async function K_(e,t,n,i="",s=!0){e.preventDefault();const o=document.getElementById("attest-ritual-note").value.trim();if(s&&!o)return E("A note is required for this attestation.","error"),!1;const a=rd(i);if(a===void 0)return!1;try{await g.attestTicketRitual(t,n,o||null,a),E("Ritual attested!","success"),F(),await Wo(n)}catch(r){I("attest ticket ritual",r)}return!1}async function W_(e,t){try{await g.attestTicketRitual(e,t),E("Ritual attested!","success"),await Wo(t)}catch(n){I("attest ticket ritual",n)}}async function Y_(e,t){try{await g.approveTicketRitual(e,t),E("Ritual approved!","success"),await Wo(t)}catch(n){I("approve ticket ritual",n)}}function oh(e,t,n,i=null){document.getElementById("modal-title").textContent=`Reject: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="reject-ticket-ritual-form">
            <p class="ritual-prompt-hint">The gate stays pending and the ticket does not move. The attester is told why and can try again.</p>
            <div class="form-group">
                <label for="reject-ritual-note">Reason (required)</label>
                <textarea id="reject-ritual-note" placeholder="What has to change before this can pass?" required></textarea>
            </div>
            <button type="submit" class="btn btn-danger">Reject</button>
        </form>
    `,document.getElementById("reject-ticket-ritual-form").addEventListener("submit",s=>{Q_(s,e,t,n,i)}),z()}async function Q_(e,t,n,i,s=null){e.preventDefault();const o=document.getElementById("reject-ritual-note").value.trim();if(!o)return E("A rejection needs a reason.","error"),!1;try{await g.rejectTicketRitual(t,n,o),E(`"${i}" rejected. The attester has been told why.`,"success"),F(),s&&await s()}catch(a){I("reject ritual",a)}return!1}function ah(e,t,n,i="",s=null,o=!1,a=null){document.getElementById("modal-title").textContent=`Sign off: ${n}`,document.getElementById("modal-content").innerHTML=`
        <form id="complete-ticket-ritual-form">
            <div class="form-group">
                <label for="ticket-ritual-note">Note${o?" (required)":""}</label>
                <textarea id="ticket-ritual-note" placeholder="Describe what was done..." ${o?"required":""}></textarea>
            </div>
            ${ad(i)}
            <button type="submit" class="btn btn-primary">Sign off</button>
        </form>
    `,document.getElementById("complete-ticket-ritual-form").addEventListener("submit",r=>{Z_(r,e,t,i,s,o,a)}),z()}async function Z_(e,t,n,i="",s=null,o=!1,a=null){var d,p;e.preventDefault();const r=document.getElementById("ticket-ritual-note").value.trim();if(o&&!r)return E("This sign-off needs a note.","error"),document.getElementById("ticket-ritual-note").focus(),!1;const l=rd(i);if(l===void 0)return!1;const c=(p=(d=e.target)==null?void 0:d.querySelector)==null?void 0:p.call(d,'button[type="submit"]');if(c!=null&&c.disabled)return!1;c&&(c.disabled=!0);try{await g.completeTicketGateRitual(t,n,r||null,l)}catch(f){return c&&(c.disabled=!1),I("complete ticket ritual",f),a&&a(),!1}E("Signed off.","success"),F();try{s?await s():await Wo(n)}catch(f){console.error("Failed to refresh after a sign-off:",f)}return!1}se({"approve-ticket-ritual":(e,t)=>{Y_(t.ritualId,t.issueId)},"reject-ticket-ritual":(e,t)=>{oh(t.ritualId,t.issueId,t.ritualName,()=>Wo(t.issueId))},"complete-ticket-ritual":(e,t)=>{ah(t.ritualId,t.issueId,t.ritualName,t.ritualArtifact||"",null,t.ritualNoteRequired==="1")},"attest-ticket-ritual-modal":(e,t)=>{V_(t.ritualId,t.issueId,t.ritualName,t.ritualPrompt,t.ritualArtifact||"",t.ritualNoteRequired!=="")},"attest-ticket-ritual":(e,t)=>{W_(t.ritualId,t.issueId)}});const ld=/\[\[([^[\]\n]{0,80})$/;function X_(e){return String(e||"").replace(/\s+/g," ").trim().replace(/[\\[\]`*_~<>&!|]/g,"\\$&")}function rh(e){return`/document/${encodeURIComponent(e)}`}function J_(e){return`[${X_(e.title)||"Untitled"}](${rh(e.id)})`}function eE(e,t=(n=>(n=globalThis.location)==null?void 0:n.origin)()){if(!e||typeof e!="string")return null;let i;try{i=new URL(e,t||"http://localhost")}catch{return null}if(t&&i.origin!==t||!/^(\/|https?:\/\/)/i.test(e)||e.startsWith("//"))return null;const s=i.pathname.match(/^\/document\/([^/]+)\/?$/);if(!s)return null;let o;try{o=decodeURIComponent(s[1])}catch{return null}return tE.test(o)?o:null}const tE=/^[A-Za-z0-9_-]{1,64}$/;function nE(e){for(const t of e.querySelectorAll("a")){const n=eE(t.getAttribute("href"));if(!n){t.classList.remove("doc-link"),t.classList.length||t.removeAttribute("class");continue}t.classList.add("doc-link"),t.dataset.action="open-linked-document",t.dataset.documentId=n}}const lh=6;async function ch(e){const t=A();if(!t)return[];const n=(e||"").trim();try{const i=await g.getDocuments(t.id,null,n||null,null,lh);return(Array.isArray(i)?i:[]).slice(0,lh).map(s=>({id:s.id,title:String(s.title||"").replace(/\s+/g," ").trim()||"Untitled",icon:s.icon||null}))}catch{return[]}}function dh(e){const t=yt(e),n=document.createElement("template");return n.innerHTML=t,sE(n.content,oE),nE(n.content),n.innerHTML}function iE(e){return`/issue/${encodeURIComponent(e)}`}function sE(e,t){const n=document.createTreeWalker(e,NodeFilter.SHOW_TEXT,{acceptNode:function(o){let a=o.parentElement;for(;a&&a!==e;){if(a.tagName==="CODE"||a.tagName==="PRE"||a.tagName==="A")return NodeFilter.FILTER_REJECT;a=a.parentElement}return NodeFilter.FILTER_ACCEPT}},!1),i=[];let s;for(;s=n.nextNode();)i.push(s);i.forEach(o=>{t(o)})}function oE(e){const t=e.textContent;if(!t)return;const n=/\b([A-Z]{2,10}-\d+)\b/g,i=/(^|\s)@([a-zA-Z0-9._-]+)/g,s=n.test(t),o=i.test(t);if(!s&&!o)return;const a=document.createDocumentFragment();let r=0,l=!1;const c=/\b([A-Z]{2,10}-\d+)\b|(^|\s)@([a-zA-Z0-9._-]+)/g;let d;for(;(d=c.exec(t))!==null;)if(l=!0,d.index>r&&a.appendChild(document.createTextNode(t.slice(r,d.index))),d[1]){const p=d[1],f=document.createElement("a");f.href=iE(p),f.className="issue-link",f.textContent=p,a.appendChild(f),r=d.index+d[0].length}else if(d[3]){d[2]&&a.appendChild(document.createTextNode(d[2]));const p=document.createElement("span");p.className="mention",p.textContent="@"+d[3],a.appendChild(p),r=d.index+d[0].length}l&&(r<t.length&&a.appendChild(document.createTextNode(t.slice(r))),e.parentNode.replaceChild(a,e))}function si(e){return e?dh(e):""}function oi(e){return e?dh(e):""}const br=new Map;function cd(){var e;return`${((e=A())==null?void 0:e.id)??""}|${Y()??""}`}function Hi(e,t,n){br.set(e,{key:t,value:n})}function yr(e,t){const n=br.get(e);return n&&n.key===t?n.value:void 0}function ko(e,...t){for(const n of t)n!==e&&br.delete(n)}function dd(){br.clear()}function wr(e,t){if(e===t)return!0;try{return JSON.stringify(e)===JSON.stringify(t)}catch{return!1}}bt((e,t,n)=>{e==="currentTeam"&&((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&dd(),e==="currentUser"&&((t==null?void 0:t.id)??null)!==((n==null?void 0:n.id)??null)&&dd()});function aE(e){if(e.mention_handle)return e.mention_handle;const t=e.user_name||e.name,n=e.user_email||e.email;return t?t.split(" ")[0].toLowerCase():n?n.split("@")[0].toLowerCase():"user"}function uh(e=[],t=[],{projectId:n}={}){const i=new Set,s=[];for(const o of e){const a=o.user_id||o.id;i.has(a)||(i.add(a),s.push({id:a,name:o.user_name||o.name||o.user_email||o.email||"User",email:o.user_email||o.email||"",handle:aE(o),isAgent:!1}))}for(const o of t)!o.mention_handle||o.is_active===!1||o.idle||i.has(o.id)||n!==void 0&&o.agent_project_id&&o.agent_project_id!==n||(i.add(o.id),s.push({id:o.id,name:o.name||"Agent",email:"",handle:o.mention_handle,isAgent:!0}));return s}function ph(e,t={},n=6){const i=(e||"").toLowerCase();return uh(Et(),pt(),t).filter(s=>!i||s.handle.includes(i)||s.name.toLowerCase().includes(i)||s.email.toLowerCase().includes(i)).slice(0,n)}function rE(e,t){return!(e.slice(0,t)+"\0"+e.slice(t)).replace(/(`{3,})[\s\S]*?(?:\1|$)/g,"").replace(/(`{1,2})[\s\S]*?\1/g,"").includes("\0")}function $r(e="new-comment",t="mention-suggestions",n={}){const i=document.getElementById(e),s=document.getElementById(t);if(!i||!s||(i.mentionContext=n,i.dataset.mentionsBound==="true"))return;i.dataset.mentionsBound="true";let o=-1,a=null,r=0,l=null,c=null;const d=()=>{s.classList.add("hidden"),s.innerHTML="",o=-1,a=null,c=null,r++,clearTimeout(l)},p=k=>{var _,S;const $=s.querySelectorAll(".mention-suggestion");$.length!==0&&(o=(k%$.length+$.length)%$.length,$.forEach((q,U)=>q.classList.toggle("highlighted",U===o)),(S=(_=$[o]).scrollIntoView)==null||S.call(_,{block:"nearest"}))},f=k=>{const $=i.selectionStart||0,_=i.value.slice(0,$).replace(/@([a-zA-Z0-9._-]*)$/,`@${k} `),S=i.value.slice($);i.value=_+S,i.focus(),d()},h=k=>{const $=i.selectionStart||0,_=i.value.slice(0,$),S=_.match(ld);if(!S){d();return}const q=_.slice(0,S.index)+J_(k);i.value=q+i.value.slice($),i.focus(),i.setSelectionRange(q.length,q.length),d(),i.dispatchEvent(new Event("input",{bubbles:!0}))},v=(k,$)=>{if(!k.length){d();return}c=$,s.innerHTML=k.map(_=>`
            <button type="button" class="mention-suggestion doc-ref-suggestion">
                <span class="mention-name">${_.icon?`${u(_.icon)} `:""}${u(_.title)}</span>
                <span class="mention-handle">document</span>
            </button>
        `).join(""),s.classList.remove("hidden"),a=_=>h(k[_]),s.querySelectorAll(".mention-suggestion").forEach((_,S)=>{_.addEventListener("click",()=>h(k[S])),_.addEventListener("mouseenter",()=>p(S))}),p(0)},w=k=>{const $=++r;clearTimeout(l),l=setTimeout(async()=>{const _=await ch(k);if($!==r)return;const S=i.selectionStart||0,q=i.value.slice(0,S).match(ld);!q||q[1]!==k||i.hidden||document.activeElement===i&&v(_,k)},150)},y=()=>{if(r++,clearTimeout(l),i.hidden){d();return}const k=i.selectionStart||0;if(rE(i.value,k)){d();return}const $=i.value.slice(0,k),_=$.match(ld);if(_){c!==_[1]&&d(),c===null&&w(_[1]);return}const S=$.match(/(^|\s)@([a-zA-Z0-9._-]*)$/);if(!S){d();return}const q=S[2].toLowerCase(),U=ph(q,i.mentionContext||{});if(!U.length){d();return}s.innerHTML=U.map(P=>`
            <button type="button" class="mention-suggestion" data-handle="${m(P.handle)}">
                <span class="mention-name">${u(P.name)}${P.isAgent?' <span class="mention-kind">agent</span>':""}</span>
                <span class="mention-handle">@${u(P.handle)}</span>
            </button>
        `).join(""),s.classList.remove("hidden"),a=P=>f(U[P].handle),s.querySelectorAll(".mention-suggestion").forEach((P,ee)=>{P.addEventListener("click",()=>f(P.dataset.handle)),P.addEventListener("mouseenter",()=>p(ee))}),p(0)};i.addEventListener("input",y),i.addEventListener("click",y),i.addEventListener("keydown",k=>{const $=!s.classList.contains("hidden");if(k.key==="Escape"&&$){k.preventDefault(),k.stopPropagation(),d();return}$&&(k.key==="ArrowDown"?(k.preventDefault(),p(o+1)):k.key==="ArrowUp"?(k.preventDefault(),p(o-1)):(k.key==="Enter"||k.key==="Tab")&&s.querySelectorAll(".mention-suggestion")[o]&&a&&(k.preventDefault(),a(o)))}),i.addEventListener("blur",()=>{setTimeout(d,150)})}let Pe=null,mh=!1,ai=!1,fh="new-comment";function lE(){return Pe||(Pe=document.createElement("div"),Pe.className="quote-tooltip",Pe.setAttribute("role","button"),Pe.setAttribute("tabindex","0"),Pe.setAttribute("aria-label","Quote selection in comment"),Pe.textContent="Quote",Pe.addEventListener("keydown",e=>{(e.key==="Enter"||e.key===" ")&&(e.preventDefault(),e.stopPropagation(),kr())}),Pe.addEventListener("mousedown",e=>{e.preventDefault(),e.stopPropagation()}),Pe.addEventListener("click",e=>{e.preventDefault(),e.stopPropagation(),kr()}),document.body.appendChild(Pe),Pe)}function hh(e,t){const n=lE();n.style.display="flex",ai=!0,n.style.left=`${e}px`,n.style.top=`${t-8}px`,n.style.transform="translate(-50%, -100%)",requestAnimationFrame(()=>{if(!ai)return;const i=n.getBoundingClientRect();i.left<4&&(n.style.left=`${4+i.width/2}px`),i.right>window.innerWidth-4&&(n.style.left=`${window.innerWidth-4-i.width/2}px`),i.top<4&&(n.style.top=`${t+8}px`,n.style.transform="translate(-50%, 0)")})}function _o(){Pe&&(Pe.style.display="none"),ai=!1}function cE(){return ai}function gh(e){if(!e)return null;const t=e.nodeType===Node.TEXT_NODE?e.parentElement:e;return t&&(t.closest(".description-content")||t.closest(".comment-content")||t.closest(".document-content"))||null}function ud(){const e=window.getSelection();if(!e||e.isCollapsed||!e.rangeCount)return null;const t=e.getRangeAt(0),n=gh(t.startContainer),i=gh(t.endContainer);return!n||!i||n!==i?null:e.toString().trim()||null}function dE(e){return e.split(`
`).map(t=>`> ${t}`).join(`
`)}function kr(e=fh){const t=ud();if(!t)return!1;const n=document.getElementById(e);if(!n)return!1;const i=dE(t),s=n.value,o=s&&!s.endsWith(`

`)?s.endsWith(`
`)?`
`:`

`:"";return n.value=s+o+i+`

`,n.dispatchEvent(new Event("input",{bubbles:!0})),window.getSelection().removeAllRanges(),_o(),n.focus(),n.setSelectionRange(n.value.length,n.value.length),n.scrollIntoView&&n.scrollIntoView({behavior:"smooth",block:"nearest"}),!0}function uE(){var i;if(!ud())return!1;const t=window.getSelection().getRangeAt(0),n=((i=t.getBoundingClientRect)==null?void 0:i.call(t))??{left:0,width:0,top:0};return hh(n.left+n.width/2,n.top),!0}function pE(e){const t=e.clientX,n=e.clientY;setTimeout(()=>{if(!ud()){_o();return}hh(t,n)},10)}function vh({containerId:e="issue-detail-content",textareaId:t="new-comment",signal:n}={}){const i=document.getElementById(e);i&&(fh=t,i.addEventListener("mouseup",pE,n?{signal:n}:void 0),mh||(mh=!0,document.addEventListener("mousedown",s=>{ai&&Pe&&!Pe.contains(s.target)&&_o()}),document.addEventListener("selectionchange",()=>{ai&&setTimeout(()=>{const s=window.getSelection();(!s||s.isCollapsed)&&_o()},50)}),document.addEventListener("keydown",s=>{s.key==="Escape"&&ai&&(s.stopImmediatePropagation(),_o())}),document.addEventListener("keyup",s=>{s.key!=="Escape"&&uE()})))}function bh(e){return e?e.replace(/^#{1,6}\s+/gm,"").replace(/\*\*([^*]+)\*\*/g,"$1").replace(/\*([^*]+)\*/g,"$1").replace(/__([^_]+)__/g,"$1").replace(/_([^_]+)_/g,"$1").replace(/`([^`]+)`/g,"$1").replace(/\[([^\]]+)\]\([^)]+\)/g,"$1").replace(/^[-*+]\s+/gm,"").replace(/^\d+\.\s+/gm,"").replace(/^>\s+/gm,"").replace(/\n+/g," ").trim():""}let Sn=[],Eo=[],_r=null,be=new Set,Fi="list",ri=!1,pd=null,Er=null,md=null,fd=null,xo=null,hd=0,yh=0;function xr(e){if(xo!==e)return!1;const t=document.getElementById("document-detail-view");return!!t&&!t.classList.contains("hidden")}const gd=M$();(gd==="list"||gd==="grid")&&(Fi=gd);function wh(e){if(e!=="list"&&e!=="grid")return;Fi=e,e==="grid"&&ri&&vd(),R$(e);const t=document.getElementById("doc-view-list"),n=document.getElementById("doc-view-grid");t&&n&&(t.classList.toggle("active",e==="list"),n.classList.toggle("active",e==="grid"));const i=document.getElementById("doc-select-btn");i&&i.classList.toggle("hidden",e==="grid"),dn()}function $h(){if(Fi!=="list")return;ri=!0,be.clear();const e=document.getElementById("doc-select-btn");e&&(e.textContent="Cancel",e.dataset.action="exit-selection-mode"),dn(),Gi()}function vd(){ri=!1,be.clear();const e=document.getElementById("doc-select-btn");e&&(e.textContent="Select",e.dataset.action="enter-selection-mode"),dn(),Gi()}function mE(){pd&&clearTimeout(pd),pd=setTimeout(()=>{dn()},300)}function kh(){const e=document.getElementById("doc-search");e&&(e.value=""),dn()}async function fE(){kh()}function hE(){var i;const e=document.getElementById("doc-filter-chips");if(!e)return;const t=((i=document.getElementById("doc-search"))==null?void 0:i.value)||"",n=[];if(t&&n.push(`<span class="filter-chip">Search: "${u(t)}" <button class="chip-clear" data-action="clear-doc-search">×</button></span>`),n.length>0){let s=n.join(" ");n.length>1&&(s+=' <button class="btn btn-secondary btn-tiny" data-action="clear-all-doc-filters">Clear all</button>'),e.innerHTML=s,e.classList.remove("hidden")}else e.innerHTML="",e.classList.add("hidden")}function gE(){return Sn}function dn(){var n,i,s;const e=((i=(n=document.getElementById("doc-search"))==null?void 0:n.value)==null?void 0:i.toLowerCase())||"",t=((s=document.getElementById("doc-sort"))==null?void 0:s.value)||"updated_desc";hE(),Eo=Sn.filter(o=>{var a,r;if(e){const l=(a=o.title)==null?void 0:a.toLowerCase().includes(e),c=(r=o.content)==null?void 0:r.toLowerCase().includes(e);if(!l&&!c)return!1}return!0}),Eo.sort((o,a)=>{switch(t){case"title_asc":return(o.title||"").localeCompare(a.title||"");case"title_desc":return(a.title||"").localeCompare(o.title||"");case"updated_asc":return new Date(o.updated_at)-new Date(a.updated_at);case"updated_desc":default:return new Date(a.updated_at)-new Date(o.updated_at)}}),kE("",Fi)}let Ui=0;async function vE(){var i;const e=_r||((i=A())==null?void 0:i.id);if(!e)return;const t=++Ui,n=Y()||null;try{const s=await g.getDocuments(e,n);if(t!==Ui)return;Hi("documents",`${e}|${n??""}`,s),Sn=s,dn()}catch(s){if(t!==Ui)return;const o=document.getElementById("documents-list");o&&(o.innerHTML=X({icon:W.documents,heading:"Failed to load documents",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-documents"},variant:"error"})),I("load documents",s)}}bt(e=>{e==="currentProject"&&C()==="documents"&&vE()});async function li(e,t=null,{fromMemory:n=!1}={}){var r;if(e||(e=(r=A())==null?void 0:r.id),!e)return;_r=e,cf(-1);const i=++Ui;t===null&&(t=Y()||null);const s=`${e}|${t??""}`,o=n?yr("documents",s):void 0,a=document.getElementById("documents-list");o?(Sn=o,dn()):a&&(a.innerHTML=Array(4).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="width: 24px"><div class="skeleton" style="width: 24px; height: 24px; border-radius: 4px;"></div></div>
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div class="skeleton skeleton-meta" style="margin-top: 6px;"></div>
            </div>
        </div>
    `).join(""));try{const l=await g.getDocuments(e,t);if(i!==Ui)return;Hi("documents",s,l);const c=o&&wr(Sn,l);Sn=l;const d=document.getElementById("doc-view-list"),p=document.getElementById("doc-view-grid");d&&p&&(d.classList.toggle("active",Fi==="list"),p.classList.toggle("active",Fi==="grid")),c||dn()}catch(l){if(i!==Ui)return;const c=document.getElementById("documents-list");c&&(c.innerHTML=X({icon:W.documents,heading:"Failed to load documents",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-documents"},variant:"error"})),I("load documents",l)}}function _h(){var t,n;if(C()!=="documents"||!((t=document.getElementById("document-detail-view"))!=null&&t.classList.contains("hidden")))return;const e=_r||((n=A())==null?void 0:n.id);e&&li(e).catch(i=>console.error("Failed to refresh documents list:",i))}function bE(){return xo&&xr(xo)?xo:null}function bd(e){xr(e)&&ke(e,!1,{refresh:!0})}function Eh(e,t){xr(e)&&(E(t?`Document "${t}" was deleted`:"This document was deleted, or you can no longer see it","warning"),O("documents"))}function yE(e){return!e||e.length===0?"":e.slice(0,2).map(t=>`<span class="issue-label" style="background: ${re(t.color)}20; color: ${re(t.color)}">${u(t.name)}</span>`).join(" ")+(e.length>2?` <span class="text-muted">+${e.length-2}</span>`:"")}function wE(e){const t=e.labels&&e.labels.length>0?`<div class="grid-item-labels">${yE(e.labels)}</div>`:"";return`
    <div class="grid-item" data-doc-id="${m(e.id)}" data-action="view-document" data-document-id="${m(e.id)}">
      <div class="grid-item-header">
        <div class="grid-item-icon" style="background: var(--bg-tertiary)">
          ${u(e.icon)||"📄"}
        </div>
        <div class="grid-item-title">${u(e.title)}</div>
      </div>
      ${t}
      <div class="grid-item-description">${e.content?u(bh(e.content).substring(0,100))+"...":"No content"}</div>
      <div class="grid-item-footer">
        <span>${e.project_id?"":'<span class="badge badge-secondary" title="Team-wide document">Global</span> '}${e.sprint_id?'<span class="badge badge-info" title="Sprint document">Sprint</span> ':""}${e.author_name?`By ${u(e.author_name)} · `:""}Updated ${new Date(e.updated_at).toLocaleDateString()}</span>
      </div>
    </div>
  `}function $E(e){const t=e.labels&&e.labels.length>0?e.labels.slice(0,2).map(r=>`<span class="issue-label" style="background: ${re(r.color)}20; color: ${re(r.color)}">${u(r.name)}</span>`).join(" ")+(e.labels.length>2?` <span class="text-muted">+${e.labels.length-2}</span>`:""):"",n=[];e.project_id||n.push('<span class="badge badge-secondary badge-small">Global</span>'),e.sprint_id&&n.push('<span class="badge badge-info badge-small">Sprint</span>');const i=e.content?bh(e.content).substring(0,80):"No content",s=ri?`<div class="document-list-checkbox" data-action="toggle-doc-selection" data-doc-id="${m(e.id)}">
         <input type="checkbox" id="doc-check-${e.id}" ${be.has(e.id)?"checked":""}>
       </div>`:"";return`
    <div class="list-item document-list-item${ri&&be.has(e.id)?" selected":""}" data-action="${ri?"toggle-doc-selection":"view-document"}" data-document-id="${m(e.id)}" data-doc-id="${m(e.id)}">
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
  `}function kE(e="",t="list"){var c;const n=document.getElementById("documents-list");if(!n)return;be.clear(),Gi();const i=Eo;if(i.length===0){const d=(c=document.getElementById("doc-search"))==null?void 0:c.value,p=Y(),f=d||p;n.innerHTML=X({icon:f?W.search:W.documents,heading:f?"No documents match your filters":"No documents yet",description:f?"Try different search terms or filters":"Create your first document to get started",...!f&&{cta:{label:"Create document",action:"showCreateDocumentModal"}}});return}const s=t==="grid"?wE:$E,o=t==="grid"?"documents-grid":"documents-list-view";if(!e){n.innerHTML=`<div class="${o}">${i.map(s).join("")}</div>`;return}const a={},r=le();i.forEach(d=>{let p,f;if(e==="project")if(p=d.project_id||"__global__",p==="__global__")f="Global (Team-wide)";else{const h=r.find(v=>v.id===d.project_id);f=h?h.name:"Unknown Project"}else e==="sprint"&&(p=d.sprint_id||"__no_sprint__",f=d.sprint_id?"Sprint":"No Sprint");a[p]||(a[p]={label:f,docs:[]}),a[p].docs.push(d)});let l="";for(const[d,p]of Object.entries(a)){const f=t==="grid"?"doc-group-content grid":"doc-group-content";l+=`
      <div class="doc-group">
        <div class="doc-group-header">
          <span class="doc-group-title">${u(p.label)}</span>
          <span class="doc-group-count">${p.docs.length}</span>
        </div>
        <div class="${f}">
          ${p.docs.map(s).join("")}
        </div>
      </div>
    `}n.innerHTML=l}function _E(e){be.has(e)?be.delete(e):be.add(e);const t=document.getElementById(`doc-check-${e}`);t&&(t.checked=be.has(e));const n=document.querySelector(`.grid-item[data-doc-id="${e}"]`);n&&n.classList.toggle("selected",be.has(e)),Gi()}function EE(){Eo.forEach(e=>be.add(e.id)),Eo.forEach(e=>{const t=document.getElementById(`doc-check-${e.id}`);t&&(t.checked=!0);const n=document.querySelector(`.grid-item[data-doc-id="${e.id}"]`);n&&n.classList.add("selected")}),Gi()}function xh(){be.forEach(e=>{const t=document.getElementById(`doc-check-${e}`);t&&(t.checked=!1);const n=document.querySelector(`.grid-item[data-doc-id="${e}"]`);n&&n.classList.remove("selected")}),be.clear(),Gi()}function Gi(){const e=document.getElementById("doc-bulk-actions");e&&(ri?(e.classList.remove("hidden"),be.size>0?e.innerHTML=`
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
      `):(e.classList.add("hidden"),e.innerHTML=""))}async function xE(){if(be.size===0){E("No documents selected","error");return}const t=le().map(n=>`<option value="${n.id}">${u(n.name)}</option>`).join("");document.getElementById("modal-title").textContent=`Move ${be.size} Document${be.size>1?"s":""}`,document.getElementById("modal-content").innerHTML=`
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
  `,z()}async function IE(e){var a,r;e.preventDefault();const t=document.getElementById("bulk-move-project").value||null,n=Array.from(be);let i=0;const s=[];for(const l of n)try{await g.updateDocument(l,{project_id:t}),i++}catch(c){console.error(`Failed to move document ${l}:`,c),s.push(((a=Sn.find(d=>d.id===l))==null?void 0:a.title)||l)}F(),xh(),s.length===0?E(`Moved ${i} document${i>1?"s":""}!`,"success"):E(`Moved ${i}, failed to move: ${s.join(", ")}`,"warning");const o=(r=A())==null?void 0:r.id;return await li(o),!1}async function SE(){var o,a;if(be.size===0){E("No documents selected","error");return}const e=be.size;if(!confirm(`Are you sure you want to delete ${e} document${e>1?"s":""}? This cannot be undone.`))return;const t=Array.from(be);let n=0;const i=[];for(const r of t)try{await g.deleteDocument(r),n++}catch(l){console.error(`Failed to delete document ${r}:`,l),i.push(((o=Sn.find(c=>c.id===r))==null?void 0:o.title)||r)}vd(),i.length===0?E(`Deleted ${n} document${n>1?"s":""}!`,"success"):E(`Deleted ${n}, failed to delete: ${i.join(", ")}`,"warning");const s=(a=A())==null?void 0:a.id;await li(s)}async function TE(e){const t=/Mac|iPhone|iPad/.test(navigator.userAgent)?"⌘":"Ctrl";try{const n=await g.getDocumentComments(e.id);return`
      <div class="comments-section" id="doc-comments-section">
        <h3>Comments</h3>
        <div class="comments-list">${n.length===0?'<div class="comments-empty">No comments yet</div>':n.map(s=>{var o,a;return`
          <div class="comment" data-comment-id="${m(s.id)}">
            <div class="comment-avatar">${((a=(o=s.author_name)==null?void 0:o.charAt(0))==null?void 0:a.toUpperCase())||"U"}</div>
            <div class="comment-body">
              <div class="comment-header">
                <span class="comment-author">${u(s.author_name||"Unknown")}</span>
                ${Ya(s.author)}
                <span class="comment-date">${Ae(s.created_at)}</span>
              </div>
              <div class="comment-content markdown-body">${si(s.content)}</div>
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
    `}}function LE(e,t,n=null){const i=document.getElementById("new-doc-comment");if(!i)return;const s=qm(e);s&&(i.value=s),i.addEventListener("input",()=>{Ka(e,i.value)},{signal:t}),i.addEventListener("keydown",o=>{var a;o.key==="Enter"&&(o.metaKey||o.ctrlKey)&&(o.preventDefault(),(a=i.closest("form"))==null||a.requestSubmit())},{signal:t}),$r("new-doc-comment","doc-mention-suggestions",{projectId:n})}async function ke(e,t=!0,{refresh:n=!1}={}){const i=n?hd:++hd,s=++yh,o=()=>i!==hd||n&&(s!==yh||!xr(e));try{t&&ut();const a=await g.getDocument(e);if(o())return;xo=a.id,t&&history.pushState({documentId:e},"",`/document/${e}`);const r=document.getElementById("document-detail-view");n||(document.querySelectorAll(".view").forEach(T=>T.classList.add("hidden")),r.classList.remove("hidden"));const l=await TE(a);let c=null,d=null,p=!1;if(a.project_id){const G=le().find(x=>x.id===a.project_id);if(c=G?G.name:null,a.sprint_id)try{const x=await g.getSprint(a.sprint_id);d=x?x.name:null}catch(x){console.error("Failed to load sprint name:",x),p=!0}}let f=a.content||"";const h=J.lexer(f);a.title&&h.length>0&&h[0].type==="heading"&&h[0].depth===1&&h[0].text.trim()===a.title.trim()&&(f=f.slice(h[0].raw.length).trimStart());const v=gE(),w=v.findIndex(T=>T.id===a.id),y=w>0?v[w-1]:null,k=w>=0&&w<v.length-1?v[w+1]:null,$=w>=0,_=C()||"documents",S=a.labels&&a.labels.length>0?a.labels.map(T=>`
          <span class="issue-label" style="background: ${re(T.color)}20; color: ${re(T.color)}">
            ${u(T.name)}
            <button class="btn-remove-label" data-action="remove-label-from-doc" data-document-id="${m(a.id)}" data-label-id="${m(T.id)}" title="Remove label">&times;</button>
          </span>
        `).join(""):'<span class="text-muted">No Labels</span>';let q='<span class="text-muted">None</span>';try{const T=await g.getDocumentIssues(a.id);T.length>0&&(q=T.map(G=>`
          <div class="linked-item">
            <span class="linked-item-id">${u(G.identifier)}</span>
            <span class="linked-item-title">${u(G.title)}</span>
            <button class="btn btn-danger btn-tiny" data-action="unlink-document-issue" data-document-id="${m(a.id)}" data-issue-id="${m(G.id)}" title="Unlink">&times;</button>
          </div>
        `).join(""))}catch(T){console.error("Failed to load linked issues:",T),q=`<span class="sidebar-load-error">Couldn't load linked issues</span>`}if(o())return;r.querySelector("#document-detail-content").innerHTML=`
      <div class="detail-layout">
        <div class="detail-main">
          <div class="issue-detail-nav">
            <button class="back-link" data-action="navigate-to" data-view="${m(_)}">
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

          <div class="document-content markdown-body">${f?oi(f):'<p class="text-muted">No content</p>'}</div>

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
                ${S}
                <button class="btn btn-secondary btn-tiny" data-action="show-add-label-to-doc-modal" data-document-id="${m(a.id)}" title="Add label">+</button>
              </div>
            </div>

            <div class="property-row">
              <span class="property-label">Author</span>
              <span class="property-value-static">${u(a.author_name||"Unknown")} ${Ya(a.author)}</span>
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
    `,Er&&Er.abort(),Er=new AbortController;const{signal:U}=Er,P=r.querySelector(".sidebar-overflow-trigger"),ee=r.querySelector(".overflow-menu-dropdown");if(P&&ee){const T=()=>{ee.classList.add("hidden"),P.setAttribute("aria-expanded","false")},G=()=>{const x=ee.classList.toggle("hidden");P.setAttribute("aria-expanded",String(!x))};P.addEventListener("click",G,{signal:U}),document.addEventListener("click",x=>{!P.contains(x.target)&&!ee.contains(x.target)&&T()},{signal:U}),ee.addEventListener("keydown",x=>{x.key==="Escape"&&(T(),P.focus())},{signal:U})}LE(a.id,U,a.project_id||null),vh({containerId:"document-detail-content",textareaId:"new-doc-comment",signal:U}),md=y?y.id:null,fd=k?k.id:null;const Z=T=>{if((T.metaKey||T.ctrlKey)&&T.shiftKey&&(T.key===">"||T.key==="."||T.code==="Period")&&kr("new-doc-comment")){T.preventDefault();return}T.metaKey||T.ctrlKey||T.altKey||document.getElementById("document-detail-view").classList.contains("hidden")||T.target.tagName==="INPUT"||T.target.tagName==="TEXTAREA"||T.target.tagName==="SELECT"||T.target.isContentEditable||document.querySelector(".modal-overlay:not(.hidden)")||(T.key==="ArrowLeft"&&md?(T.preventDefault(),ke(md)):T.key==="ArrowRight"&&fd&&(T.preventDefault(),ke(fd)))};document.addEventListener("keydown",Z,{signal:U})}catch(a){o()||(n?(a==null?void 0:a.status)===404?Eh(e):console.error("Failed to refresh document detail:",a):I("load document",a))}}async function Ir(e,t,n=null,i=!1){const s=document.getElementById(e);if(s){if(!t){s.innerHTML='<option value="">Select project first</option>',s.disabled=!0;return}try{const o=await g.getSprints(t);let a=n;if(i&&!n){const l=o.find(c=>c.status==="active");l&&(a=l.id)}const r=o.map(l=>`<option value="${l.id}" ${l.id===a?"selected":""}>${u(l.name)}</option>`).join("");s.innerHTML=`<option value="">None</option>${r}`,s.disabled=!1}catch{s.innerHTML='<option value="">Error loading sprints</option>',s.disabled=!0}}}function yd(e,t=""){return`
    <div class="form-group">
      <label for="${e}">Content</label>
      <div class="editor-tabs">
        <button type="button" class="editor-tab active" id="${e}-tab-write" data-action="set-doc-editor-mode" data-target="${e}" data-mode="write">Write</button>
        <button type="button" class="editor-tab" id="${e}-tab-preview" data-action="set-doc-editor-mode" data-target="${e}" data-mode="preview">Preview</button>
      </div>
      <textarea id="${e}" style="min-height: 200px">${u(t)}</textarea>
      <div id="${e}-preview" class="markdown-body editor-preview" style="display: none;"></div>
    </div>
  `}function AE(e,t){const n=document.getElementById(`${e}-tab-write`),i=document.getElementById(`${e}-tab-preview`),s=document.getElementById(e),o=document.getElementById(`${e}-preview`);if(!n||!i||!s||!o)return;const a=t==="preview";if(n.classList.toggle("active",!a),i.classList.toggle("active",a),s.style.display=a?"none":"block",o.style.display=a?"block":"none",a){const r=s.value.trim();o.innerHTML=r?oi(r):'<span class="text-muted">Nothing to preview.</span>'}}function wd(e,t={title:"doc-title",content:"doc-content",icon:"doc-icon"},n=null){Bc("the title, content and icon");const i=document.getElementById(t.title),s=document.getElementById(t.content),o=document.getElementById(t.icon),a=Fm(e);if(a){const l=C$(e),c=n!==null&&l!==null&&l.title===n.title&&l.content===n.content&&l.icon===n.icon,d=document.getElementById(`${t.content}-draft-warning`);n===null?(a.title&&i&&(i.value=a.title),a.content&&s&&(s.value=a.content),a.icon&&o&&(o.value=a.icon)):c?(i&&(i.value=a.title||""),s&&(s.value=a.content||""),o&&(o.value=a.icon||""),d&&(d.textContent="Restored your unsaved draft.",d.classList.remove("hidden"))):d&&(d.textContent="You have an unsaved draft from an older version of this document — it was not loaded here, to avoid overwriting newer changes.",d.classList.remove("hidden"))}const r=()=>{const l={title:(i==null?void 0:i.value)||"",content:(s==null?void 0:s.value)||"",icon:(o==null?void 0:o.value)||""};if(n!==null&&l.title===n.title&&l.content===n.content&&l.icon===n.icon){Wa(e,null);return}Wa(e,l,n)};[i,s,o].forEach(l=>l==null?void 0:l.addEventListener("input",r))}async function Ih(){Io=null;const e=le(),t=xf()||"",n=e.map(i=>`<option value="${i.id}" ${i.id===t?"selected":""}>${u(i.name)}</option>`).join("");document.getElementById("modal-title").textContent="Create Document",document.getElementById("modal-content").innerHTML=`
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
      ${yd("doc-content")}
      <div class="form-group">
        <label for="doc-icon">Icon (emoji)</label>
        <input type="text" id="doc-icon" placeholder="📄" maxlength="2">
      </div>
      <button type="submit" class="btn btn-primary">Create Document</button>
    </form>
  `,z(),wd("new"),t&&await Ir("doc-sprint",t,null,!0)}let Io=null;async function CE(e,t,n){Io=n||null;const s=le().map(o=>`<option value="${m(o.id)}" ${o.id===t?"selected":""}>${u(o.name)}</option>`).join("");document.getElementById("modal-title").textContent="Create Sprint Document",document.getElementById("modal-content").innerHTML=`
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
      ${yd("doc-content")}
      <div class="form-group">
        <label for="doc-icon">Icon (emoji)</label>
        <input type="text" id="doc-icon" placeholder="📄" maxlength="2">
      </div>
      <button type="submit" class="btn btn-primary">Create Document</button>
    </form>
  `,z(),wd("new"),t&&await Ir("doc-sprint",t,e)}async function BE(e){var o;e.preventDefault();const t=(o=A())==null?void 0:o.id;if(!t)return E("No team selected","error"),!1;const n=document.getElementById("doc-project").value||null,i=document.getElementById("doc-sprint").value||null,s={title:document.getElementById("doc-title").value,content:document.getElementById("doc-content").value,icon:document.getElementById("doc-icon").value||null,project_id:n,sprint_id:i};try{if(await g.createDocument(t,s),Wa("new",null),await li(t),F(),E("Document created!","success"),Io){const a=Io;Io=null,a()}}catch(a){I("create document",a)}return!1}let Sr=null,$d=null,kd=null,_d=!1;async function Sh(e){try{const t=await g.getDocument(e);Sr=e,$d={title:t.title||"",content:t.content||""},kd=null;const i=le().map(s=>`<option value="${s.id}" ${s.id===t.project_id?"selected":""}>${u(s.name)}</option>`).join("");document.getElementById("modal-title").textContent="Edit Document",document.getElementById("modal-content").innerHTML=`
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
        ${yd("edit-doc-content",t.content||"")}
        <div class="form-group">
          <label for="edit-doc-icon">Icon (emoji)</label>
          <input type="text" id="edit-doc-icon" value="${m(t.icon||"")}" maxlength="2">
        </div>
        <button type="submit" class="btn btn-primary">Update Document</button>
      </form>
    `,z(),wd(e,{title:"edit-doc-title",content:"edit-doc-content",icon:"edit-doc-icon"},{title:t.title||"",content:t.content||"",icon:t.icon||""}),t.project_id&&await Ir("edit-doc-sprint",t.project_id,t.sprint_id)}catch(t){I("load document",t)}}async function DE(e,t){var a,r;e.preventDefault();const n=document.getElementById("edit-doc-project").value||null,i=document.getElementById("edit-doc-sprint").value||null,s={title:document.getElementById("edit-doc-title").value,content:document.getElementById("edit-doc-content").value,icon:document.getElementById("edit-doc-icon").value||null,project_id:n,sprint_id:i};if(_d)return!1;_d=!0;const o=(r=(a=e==null?void 0:e.target)==null?void 0:a.querySelector)==null?void 0:r.call(a,'button[type="submit"]');o&&(o.disabled=!0);try{return await ME(t,s)}finally{_d=!1,o&&(o.disabled=!1)}}async function ME(e,t){var o;const n=document.getElementById("edit-doc-content-draft-warning"),i=Sr===e?$d:null,s=kd;if(n&&i){let a=null;try{a=await g.getDocument(e)}catch{}const r=a&&{title:a.title||"",content:a.content||""},l=(d,p)=>d.title!==p.title||d.content!==p.content,c={title:t.title||"",content:t.content||""};if(Sr!==e)return!1;if(r&&l(r,i)&&l(r,c)&&(!s||l(r,s))){const d=s!==null;return kd=r,n.textContent=d?'This document was changed AGAIN by someone else since the last warning, so nothing was saved. Review your title and text, then save again to overwrite their newer version. It will stay recoverable via "View history".':'This document was changed by someone else while you were editing, so nothing was saved. Review your title and text, then save again to overwrite their version. It will stay recoverable via "View history".',(o=n.scrollIntoView)==null||o.call(n,{block:"nearest"}),n.classList.remove("hidden"),!1}}try{await g.updateDocument(e,t),Sr=null,$d=null;const a=Fm(e);a&&a.title===t.title&&a.content===t.content&&(a.icon||"")===(t.icon||"")&&Wa(e,null),F(),await ke(e),E("Document updated!","success")}catch(a){I("update document",a)}return!1}async function RE(e){var t;if(confirm("Are you sure you want to delete this document?"))try{await g.deleteDocument(e);const n=(t=A())==null?void 0:t.id;await li(n),O("documents"),E("Document deleted!","success")}catch(n){I("delete document",n)}}function jE(e,t){Ir(e,t)}async function PE(e){document.getElementById("modal-title").textContent="Link Issue",document.getElementById("modal-content").innerHTML=`
    <form>
      <div class="form-group">
        <label for="link-issue-search">Search Issues</label>
        <input type="text" id="link-issue-search" placeholder="Search by title or ID..." data-action="search-issues-to-link" data-document-id="${m(e)}">
      </div>
      <div id="link-issue-results" class="link-results">
        <p class="empty-state-small">Enter a search term to find issues</p>
      </div>
    </form>
  `,z()}async function qE(e,t){var i;const n=document.getElementById("link-issue-results");if(!e||e.length<2){n.innerHTML='<p class="empty-state-small">Enter a search term to find issues</p>';return}try{const s=(i=A())==null?void 0:i.id,o=await g.searchIssues(s,e);if(o.length===0){n.innerHTML='<p class="empty-state-small">No issues found</p>';return}n.innerHTML=o.map(a=>`
      <div class="link-result-item" data-action="link-to-issue" data-document-id="${m(t)}" data-issue-id="${m(a.id)}">
        <span class="link-result-id">${u(a.identifier)}</span>
        <span class="link-result-title">${u(a.title)}</span>
      </div>
    `).join("")}catch{n.innerHTML='<p class="empty-state-small error">Error searching issues</p>'}}async function NE(e,t){try{await g.linkDocumentToIssue(e,t),F(),E("Issue linked!","success"),await ke(e,!1)}catch(n){I("link issue",n)}}async function OE(e,t){if(confirm("Unlink this issue from the document?"))try{await g.unlinkDocumentFromIssue(e,t),E("Issue unlinked!","success"),await ke(e,!1)}catch(n){I("unlink issue",n)}}let Ed=!1;async function HE(e,t){if(e.preventDefault(),Ed)return!1;const n=document.getElementById("new-doc-comment"),i=n.value.trim();if(!i)return E("Please enter a comment","error"),!1;Ed=!0;try{const s=await g.createDocumentComment(t,i);n.value="",E("Comment added!","success"),Qn(s),await ke(t,!1)}catch(s){I("add comment",s)}finally{Ed=!1}return!1}async function FE(e){var n;const t=(n=A())==null?void 0:n.id;if(!t){E("No team selected","error");return}try{const i=await g.getLabels(t);if(i.length===0){document.getElementById("modal-title").textContent="Add Label",document.getElementById("modal-content").innerHTML=`
        <p class="empty-state-small">No labels available. Create labels in Settings.</p>
      `,z();return}const s=i.map(o=>`
      <div class="label-select-item" data-action="add-label-to-doc" data-document-id="${m(e)}" data-label-id="${m(o.id)}" style="cursor: pointer; padding: 0.5rem; border-radius: 4px; margin-bottom: 0.5rem; display: flex; align-items: center; gap: 0.5rem;">
        <span class="badge" style="background-color: ${re(o.color)}; color: white;">${u(o.name)}</span>
        ${o.description?`<span class="text-muted">${u(o.description)}</span>`:""}
      </div>
    `).join("");document.getElementById("modal-title").textContent="Add Label",document.getElementById("modal-content").innerHTML=`
      <div class="label-select-list">${s}</div>
    `,z()}catch(i){I("load labels",i)}}async function UE(e,t){try{await g.addLabelToDocument(e,t),F(),E("Label added!","success"),await ke(e,!1)}catch(n){I("add label",n)}}async function GE(e,t){try{await g.removeLabelFromDocument(e,t),E("Label removed!","success"),await ke(e,!1)}catch(n){I("remove label",n)}}se({"view-document":(e,t)=>{e.preventDefault(),ke(t.documentId)},"set-doc-editor-mode":(e,t)=>{AE(t.target,t.mode)},"retry-load-documents":()=>{li(_r)},"retry-document-comments":(e,t)=>{ke(t.documentId,!1)},"toggle-doc-selection":(e,t)=>{_E(t.docId)},"clear-doc-search":()=>{kh()},"clear-all-doc-filters":()=>{fE()},"show-bulk-move-modal":()=>{xE()},"bulk-delete-documents":()=>{SE()},"select-all-docs":()=>{EE()},"clear-doc-selection":()=>{xh()},"exit-selection-mode":()=>{vd()},"enter-selection-mode":()=>{$h()},"handle-bulk-move":e=>{IE(e)},"unlink-document-issue":(e,t)=>{OE(t.documentId,t.issueId)},"show-link-issue-modal":(e,t)=>{PE(t.documentId)},"add-document-comment":(e,t)=>{HE(e,t.documentId)},"remove-label-from-doc":(e,t)=>{GE(t.documentId,t.labelId)},"show-add-label-to-doc-modal":(e,t)=>{FE(t.documentId)},"show-edit-document-modal":(e,t)=>{Sh(t.documentId)},"delete-document":(e,t)=>{RE(t.documentId)},"create-document":e=>{BE(e)},"update-doc-sprint-dropdown":(e,t,n)=>{jE(t.sprintSelect,n.value)},"update-document":(e,t)=>{DE(e,t.documentId)},"search-issues-to-link":(e,t,n)=>{qE(n.value,t.documentId)},"link-to-issue":(e,t)=>{NE(t.documentId,t.issueId)},"add-label-to-doc":(e,t)=>{UE(t.documentId,t.labelId)}});let Ut=[],Tr={},Lr=new Set,un=null,xd=null,Ar=[],So=[],Id=[];function Cr(){return Tr}function zE(){return xd}function VE(){return un}bt(e=>{e==="currentProject"&&C()==="sprints"&&Tn()});let Sd=0;async function Tn({fromMemory:e=!1}={}){uf(-1);const t=Y();if(!t){const a=document.getElementById("sprints-list");a&&(a.innerHTML=`
                <div class="empty-state">
                    <h3>Select a project</h3>
                    <p>Sprints belong to one project. Pick one in the sidebar switcher, or press P.</p>
                </div>
            `);return}const n=++Sd;cx();const i=document.getElementById("sprints-list"),s=cd(),o=e?yr("sprints",s):void 0;o?(Ut=o,Th()):i&&(i.innerHTML=Array(3).fill(0).map(()=>`
            <div class="skeleton-list-item">
                <div style="flex: 1">
                    <div class="skeleton skeleton-title"></div>
                    <div class="skeleton skeleton-meta" style="margin-top: 6px;"></div>
                </div>
            </div>
        `).join(""));try{const[,a]=await Promise.all([g.getCurrentSprint(t),g.getSprints(t)]),r=a.some(c=>c.status==="active")?a:await g.getSprints(t);if(n!==Sd)return;const l=o&&wr(Ut,r);Ut=r,Hi("sprints",s,r),l||Th(),await To()}catch(a){return n!==Sd?void 0:(i&&(i.innerHTML=X({icon:W.sprints,heading:"Failed to load sprints",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-sprints"},variant:"error"})),I("load sprints",a),!1)}return!0}function Th(){const e=document.getElementById("sprints-list");if(!e)return;const t=Ut.find(o=>o.status==="active"),n=Ut.find(o=>o.status==="planned"),i=Ut.filter(o=>o.status==="completed");let s="";if(t){const o=t.budget?`${t.points_spent||0} / ${t.budget} points`:"No budget set",a=t.budget&&(t.points_spent||0)>t.budget;s+=`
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
        `,s+=KE(t)}if(n){const o=n.budget_explicit===!0?"set by hand":n.budget_explicit===!1?"follows project default":"",a=(n.budget?`${n.budget} point budget`:"No budget set")+(o?` <span class="text-muted">· ${o}</span>`:"");s+=`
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
        `),e.innerHTML=s||X({icon:W.sprints,heading:"No sprints yet",description:"Sprints are created automatically when you close the current one, or you can create one from the project settings."})}function Lh(e){if(!e.activated_at)return"";const t=new Date(e.activated_at),n=e.closed_at?new Date(e.closed_at):new Date,i=Math.max(1,Math.round((n-t)/864e5));return e.closed_at?`activated ${Bd(e.activated_at)}, closed ${Bd(e.closed_at)} (${i} day${i===1?"":"s"})`:`activated ${Bd(e.activated_at)}, ${i} day${i===1?"":"s"} so far`}function KE(e){if(!(e.budget!==null&&e.budget!==void 0))return`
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
                    <span>${u(Lh(e))||"not yet activated"}</span>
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
    `}let Td=0;async function zi(e,t=!0){var n;try{t&&ut();const i=++Td,s=C(),o=await g.getSprint(e);if(i!==Td)return;if(!o){E("Sprint not found","error"),O("sprints");return}xd=o;const a=(n=A())==null?void 0:n.id,[r,l,c]=await Promise.all([g.getIssues({sprint_id:e,limit:500}),g.getSprintTransactions(e).catch(d=>(console.error("Failed to load sprint transactions:",d),[])),a?g.getDocuments(a,o.project_id,null,e).catch(d=>(console.error("Failed to load sprint documents:",d),[])):[]]);if(i!==Td)return;Ar=r,Id=l,So=c,C()===s&&Nt(Ar),t&&history.pushState({sprintId:e,view:"sprint"},"",`/sprint/${e}`),YE()}catch(i){console.error("Failed to load sprint:",i),E("Failed to load sprint","error"),O("sprints")}}async function WE(e){if(!e||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(e)){E("Invalid sprint ID","error"),O("sprints",!1);return}try{await zi(e,!1)}catch{O("sprints",!1)}}function YE(){const e=xd,t=Ar;document.querySelectorAll(".view").forEach(h=>h.classList.add("hidden"));let n=document.getElementById("sprint-detail-view");n||(n=document.createElement("div"),n.id="sprint-detail-view",n.className="view",document.querySelector(".main-content").appendChild(n)),n.classList.remove("hidden");const i=C()||"sprints",s=t.filter(h=>ro.includes(h.status)),o=t.filter(h=>h.status==="done"),a=t.filter(h=>h.status==="canceled"),r=h=>h.reduce((v,w)=>v+(w.estimate||0),0),l=r(t.filter(h=>h.status!=="canceled")),c=r(o),d=a.length>0?`<div class="stat-note">${a.length} canceled not counted</div>`:"";let p="";e.status==="active"?p='<span class="badge badge-status-active">Active</span>':e.status==="planned"?p='<span class="badge badge-status-planned">Planned</span>':e.status==="completed"&&(p='<span class="badge badge-status-completed">Completed</span>');const f=e.budget?`${e.points_spent||0} / ${e.budget} points`:`${e.points_spent||0} points spent`;n.innerHTML=`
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
                    ${u(Lh(e))}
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
                <h3>Open Issues (${s.length})${QE(s)}</h3>
                ${s.length===0?X({icon:W.issues,heading:"No open issues",description:"All issues in this sprint are completed"}):`
                    <div class="sprint-issues-list">
                        ${s.map(h=>Ld(h)).join("")}
                    </div>
                `}
            </div>

            <details class="sprint-detail-section" ${o.length>0?"open":""}>
                <summary><h3>Completed Issues (${o.length})</h3></summary>
                ${o.length===0?X({icon:W.issues,heading:"No completed issues",description:"Issues will appear here once marked done"}):`
                    <div class="sprint-issues-list">
                        ${o.map(h=>Ld(h)).join("")}
                    </div>
                `}
            </details>

            ${a.length>0?`
                <details class="sprint-detail-section">
                    <summary><h3>Canceled Issues (${a.length})</h3></summary>
                    <div class="sprint-issues-list">
                        ${a.map(h=>Ld(h)).join("")}
                    </div>
                </details>
            `:""}

            <div class="sprint-detail-section sprint-budget-section" id="sprint-budget-ledger">
                <h3>Budget Ledger</h3>
                ${XE()}
            </div>

            <div class="sprint-detail-section">
                <div class="sprint-section-header">
                    <h3>Documents (${So.length})</h3>
                    <button class="btn btn-secondary btn-small" data-action="create-sprint-document"
                        data-sprint-id="${m(e.id)}"
                        data-project-id="${m(e.project_id)}">
                        + New Document
                    </button>
                </div>
                ${So.length>0?`
                    <div class="sprint-issues-list">
                        ${So.map(h=>ZE(h)).join("")}
                    </div>
                `:X({icon:W.documents,heading:"No documents yet",description:"Create a sprint document to get started"})}
            </div>
        </div>
    `}function QE(e,t=Js()){const n=e.filter(i=>{var s;return((s=$o(i,t))==null?void 0:s.kind)==="held"}).length;return n?`<span class="sprint-held-note">, ${n} held</span>`:""}function Ld(e){const n=["urgent","high","medium","low"].includes(e.priority)?e.priority:"",i=[...ff,"canceled"].includes(e.status)?e.status:"backlog",s=n?`badge-priority-${n}`:"",o=`status-dot-${i}`;return`
        <div class="sprint-issue-row" data-action="navigate-sprint-issue" data-issue-id="${m(e.id)}" data-issue-url="/issue/${encodeURIComponent(e.identifier)}">
            <span class="status-dot ${o}"></span>
            <span class="sprint-issue-identifier">${u(e.identifier)}</span>
            <span class="sprint-issue-title">${u(e.title)}</span>
            <span class="sprint-issue-meta">
                ${n?`<span class="badge ${s}">${px(n)}</span>`:""}
                ${e.estimate!=null?`<span class="badge badge-estimate">${e.estimate}pt</span>`:""}
                ${od(e)}
            </span>
        </div>
    `}function ZE(e){const t=u(e.icon)||"📄";return`
        <div class="sprint-issue-row" data-action="navigate-sprint-document" data-document-id="${m(e.id)}" data-document-url="/document/${m(encodeURIComponent(e.id))}">
            <span class="sprint-issue-identifier">${t}</span>
            <span class="sprint-issue-title">${u(e.title||"Untitled")}</span>
            <span class="sprint-issue-meta">
                <span class="text-muted">${Ae(e.created_at)}</span>
            </span>
        </div>
    `}function XE(){const e=Id;if(!e||e.length===0)return`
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
                            <span class="ledger-item-date">${JE(n.created_at)}</span>
                        </div>
                    </div>
                `).join("")}
            </div>
        </div>
    `}function JE(e){return e?new Date(e).toLocaleDateString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}):""}function ex(e,t,n,i){const s=i?Bk(i):"";document.getElementById("modal-title").textContent=`Edit Sprint: ${t}`,document.getElementById("modal-content").innerHTML=`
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
    `,z()}async function tx(e,t,n){var p,f,h,v;e.preventDefault();const i=(f=(p=document.getElementById("sprint-name"))==null?void 0:p.value)==null?void 0:f.trim(),s=document.getElementById("sprint-budget").value,o=s?parseInt(s):null,a=((h=document.querySelector('input[name="budget-scope"]:checked'))==null?void 0:h.value)||"this",r=(v=document.querySelector('form[data-action="handle-update-budget"]'))==null?void 0:v.dataset.currentBudget,l=r?parseInt(r):null,c=o!==l,d=Ut.find(w=>w.id===t);try{const w={};i&&(w.name=i);const y=a==="default"&&(d==null?void 0:d.status)==="planned"&&(d==null?void 0:d.budget_explicit)===!1;if(c&&!y&&(w.budget=o),Object.keys(w).length&&await g.updateSprint(t,w),a==="planned"){const $=Ut.filter(_=>_.status==="planned"&&_.id!==t);for(const _ of $)await g.updateSprint(_.id,{budget:o})}a==="default"&&n&&await g.updateProject(n,{default_sprint_budget:o}),await Tn(),F(),E(`Budget updated${a==="planned"?" (and planned sprints)":a==="default"?" (and set as project default)":""}!`,"success")}catch(w){I("update budget",w)}return!1}const Ah="The project has no default sprint budget, so this sprint (and later sprints that follow the default) will have no budget and arrears will not apply. Set a default in the project settings.";async function nx(e,t=null){const n=Ut.find(c=>c.id===e),i=n?le().find(c=>c.id===n.project_id):null;if(i&&i.default_sprint_budget===null&&!confirm(`${Ah}

Follow the project default anyway?`))return;const s=c=>c==null?"unlimited":`${c} points`;t&&(t.disabled=!0);let o;try{o=await g.updateSprint(e,{budget_follows_default:!0})}catch(c){I("reset budget to project default",c),t&&(t.disabled=!1);try{await Tn()}catch{}return}const a=(o==null?void 0:o.name)||(n==null?void 0:n.name)||"Sprint",r=n&&"budget"in n?` (was ${s(n.budget)})`:"";let l;try{l=await Tn()!==!1}catch{l=!1}E(`'${a}' follows the project default budget again: ${s(o==null?void 0:o.budget)}${r}.`+(l?"":" Refresh to see it."),"success"),((o==null?void 0:o.budget)===null||(o==null?void 0:o.budget)===void 0)&&E(Ah,"warning")}async function ix(e){const t=Ut.find(l=>l.id===e);if(!t)return;document.getElementById("modal-title").textContent="Close Sprint",document.getElementById("modal-content").innerHTML=`
        <div style="text-align: center; padding: 12px 0;">
            <p style="color: var(--text-secondary); margin-bottom: 16px;">Loading sprint details...</p>
        </div>
    `,z();const n=ro;let i=0,s=!1,o=!1;try{const[l,c]=await Promise.all([g.getIssues({sprint_id:e,limit:500}),g.getRituals(t.project_id)]);i=l.filter(d=>n.includes(d.status)).length,s=c.some(d=>d.is_active&&d.trigger==="every_sprint")}catch(l){console.error("Failed to load sprint details:",l),o=!0}const a=t.points_spent||0,r=t.budget!==null&&t.budget!==void 0?`<strong>${a}</strong> / <strong>${t.budget}</strong> points spent`:`<strong>${a}</strong> points spent (no budget)`;document.getElementById("modal-content").innerHTML=`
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
    `}async function sx(e){try{const t=await g.closeSprint(e);await Tn(),Dh(),t.limbo?ax(t):E("Sprint completed!","success")}catch(t){I("complete sprint",t)}}async function To(){const e=Y();if(e)try{un=await g.getLimboStatus(e),ox()}catch(t){console.error("Failed to load limbo status:",t)}}function ox(){const e=document.getElementById("limbo-banner");if(e&&e.remove(),!un||!un.in_limbo)return;const t=document.createElement("div");t.id="limbo-banner",t.className="limbo-banner",t.innerHTML=`
        <div class="limbo-banner-content">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
            <span><strong>Sprint in Limbo</strong> - ${un.pending_rituals.length} ritual(s) pending</span>
            <button class="btn btn-small" data-action="show-limbo-details-modal">View Details</button>
        </div>
    `;const n=document.querySelector(".main-content");n&&n.insertBefore(t,n.firstChild)}function ax(e){const t=Y();document.getElementById("modal-title").textContent="Sprint In Limbo",document.getElementById("modal-content").innerHTML=`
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
    `,z(),rx(t)}async function rx(e){try{const t=await g.getLimboStatus(e),n=document.getElementById("limbo-rituals-list");if(!n)return;if(t.pending_rituals.length===0){n.innerHTML="<p>No pending rituals.</p>";return}n.innerHTML=t.pending_rituals.map(i=>`
            <div class="limbo-ritual-item">
                <div class="ritual-status">
                    ${i.attestation?i.attestation.approved_at?'<span class="ritual-done">✓</span>':'<span class="ritual-pending">⏳</span>':'<span class="ritual-todo">○</span>'}
                </div>
                <div class="ritual-info">
                    <div class="ritual-name">${u(i.name)} <span class="ritual-mode">(${u(i.approval_mode)})</span></div>
                    <div class="ritual-prompt markdown-body">${yt(i.prompt)}</div>
                    ${Cd(i.attestation)}
                </div>
            </div>
        `).join("")}catch(t){console.error("Failed to load limbo rituals:",t)}}function Ad(){var t,n;if(!un)return;const e=Y();document.getElementById("modal-title").textContent="Limbo Status",(t=document.querySelector(".modal"))==null||t.classList.add("modal-wide"),document.getElementById("modal-content").innerHTML=`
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
                        ${Cd(i.attestation)}
                        ${lx(i,e)}
                    </div>
                `).join("")}
            </div>
            ${((n=un.completed_rituals)==null?void 0:n.length)>0?`
                <h4>Completed</h4>
                <div class="completed-rituals">
                    ${un.completed_rituals.map(i=>`
                        <div class="completed-ritual">
                            <div class="completed-ritual-header">✓ ${u(i.name)}</div>
                            ${Cd(i.attestation)}
                        </div>
                    `).join("")}
                </div>
            `:""}
        </div>
    `,z()}function Cd(e){return!e||!e.note?"":`
        <div class="ritual-attestation-note">
            <div class="attestation-note-header">
                <span class="attestation-by">${u(e.attested_by_name||"Unknown")}</span>
                ${e.attested_at?`<span class="attestation-time">${u(Ae(e.attested_at))}</span>`:""}
            </div>
            <div class="attestation-note-content markdown-body">${yt(e.note)}</div>
        </div>
    `}function lx(e,t){return e.attestation&&e.attestation.approved_at?'<div class="ritual-actions"><span class="text-success">Completed</span></div>':e.attestation&&!e.attestation.approved_at?`
            <div class="ritual-actions">
                <span class="text-warning">Pending approval</span>
                <button class="btn btn-small btn-primary" data-action="approve-ritual" data-ritual-id="${m(e.id)}" data-project-id="${m(t)}">Approve</button>
            </div>
        `:e.approval_mode==="gate"?`
            <div class="ritual-actions">
                <button class="btn btn-small btn-primary" data-action="complete-gate-ritual" data-ritual-id="${m(e.id)}" data-project-id="${m(t)}" data-ritual-name="${m(e.name)}" data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Complete</button>
            </div>
        `:'<div class="ritual-actions"><span class="text-muted">Awaiting agent attestation</span></div>'}async function Ch(e){for(const t of e)if(!Lr.has(t))try{(await g.getSprints(t)).forEach(i=>{Tr[i.id]=i}),Lr.add(t)}catch(n){console.error("Failed to load sprints for project",t,n)}}function cx(){Tr={},Lr=new Set,Ar=[],Id=[],So=[],Br={}}function dx(e,t){t.forEach(n=>{Tr[n.id]=n}),Lr.add(e)}let Br={};function ux(e){return Br[e]}function Bh(e,t){Br[e]=t??null}function Dh(){Br={}}se({"retry-load-sprints":()=>Tn(),"view-sprint":(e,t,n)=>{if(!(e.type==="keydown"&&(n==null?void 0:n.tagName)==="BUTTON")){if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.sprintUrl,"_blank");return}zi(t.sprintId)}},"stop-propagation":()=>{},"show-edit-budget-modal":(e,t)=>{const n=t.budget?parseFloat(t.budget):null;ex(t.sprintId,t.sprintName,n,t.projectId)},"follow-default-budget":(e,t,n)=>{nx(t.sprintId,n)},"show-limbo-details-modal":()=>{Ad()},"show-close-sprint-confirmation":(e,t)=>{ix(t.sprintId)},"handle-update-budget":(e,t)=>{tx(e,t.sprintId,t.projectId)},"close-modal":()=>{F()},"confirm-close-sprint":(e,t,n)=>{n.disabled=!0,F(),sx(t.sprintId)},"dismiss-limbo-modal":()=>{F(),To()},"approve-ritual":(e,t)=>{G_(t.ritualId,t.projectId)},"complete-gate-ritual":(e,t)=>{sh(t.ritualId,t.projectId,t.ritualName,t.ritualArtifact||"",null,t.ritualNoteRequired==="1")},"scroll-to-budget-ledger":()=>{var e;(e=document.getElementById("sprint-budget-ledger"))==null||e.scrollIntoView({behavior:"smooth",block:"start"})},"navigate-sprint-issue":(e,t)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.issueUrl,"_blank");return}ve(t.issueId)},"create-sprint-document":async(e,t)=>{await CE(t.sprintId,t.projectId,()=>{zi(t.sprintId,!1)})},"navigate-sprint-document":(e,t)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){window.open(t.documentUrl,"_blank");return}ke(t.documentId)}});function Bd(e){return e?new Date(e).toLocaleDateString("en-US",{month:"short",day:"numeric"}):""}function px(e){return{urgent:"Urgent",high:"High",medium:"Medium",low:"Low"}[e]||e}let Gt=[],Dd=[],Dr=-1,Md=null;const Mh=5,mx=new Set(["done","canceled"]),Rh=new Set;function fx(){return Dr}function hx(e){Dr=e;const t=e>=0?document.querySelectorAll("#my-issues-list .issue-row")[e]:null;Md=(t==null?void 0:t.dataset.issueId)??null}const jh=[{status:"in_progress",label:"In progress"},{status:"in_review",label:"In review"},{status:"todo",label:"Todo"},{status:"backlog",label:"Backlog"},{status:"done",label:"Done"},{status:"canceled",label:"Canceled"}];function Ph(e){const t=new Set(jh.map(s=>s.status)),n=jh.map(s=>({...s,issues:e.filter(o=>o.status===s.status)})),i=e.filter(s=>!t.has(s.status));return i.length&&n.push({status:"other",label:"Other",issues:i}),n.filter(s=>s.issues.length)}bt(e=>{e==="currentProject"&&C()==="my-issues"&&(Vi(),Lo(),Ki())});function Je(){return Gt}function ci(e){Gt=e}let Rd=0;async function Vi(){var o;const e=A(),t=te();if(!e||!t)return;const n=++Rd,i=(o=document.getElementById("my-issues-status-filter"))==null?void 0:o.value,s=Y();vx();try{const a={assignee_id:t.id,status:i||void 0,limit:1e3};let r;if(s?r=await g.getIssues({...a,project_id:s}):r=await g.getTeamIssues(e.id,a),n!==Rd)return;Gt=Ph(r).flatMap(l=>l.issues),C()==="my-issues"&&Nt(Gt),di()}catch(a){if(n!==Rd)return;const r=document.getElementById("my-issues-list");r&&(r.innerHTML=X({icon:W.dashboard,heading:"Failed to load issues",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-my-issues"},variant:"error"})),I("load issues",a)}}async function Ki({showLoading:e=!0}={}){const t=A();if(!t)return;const n=document.getElementById("dashboard-activity-list");e&&n&&(n.innerHTML=`
            <div class="activity-item">
                <div class="activity-icon">⏳</div>
                <div class="activity-content">
                    <span class="activity-text">Loading activity...</span>
                </div>
            </div>
        `);try{const i=Y();Dd=await g.getTeamActivities(t.id,0,10,{projectId:i}),gx()}catch{n&&(n.innerHTML=X({icon:W.activity,heading:"Failed to load activity",description:"Check your connection and try again",variant:"error"}))}}function gx(){const e=document.getElementById("dashboard-activity-list");if(e){if(!Dd.length){e.innerHTML=X({icon:W.activity,heading:"No recent activity",description:"Create or update issues to see activity here"});return}e.innerHTML=Dd.map(t=>{let n="";if(t.issue_identifier)n=` on <a href="#" class="activity-issue-link" data-action="navigate-to-issue-by-identifier" data-identifier="${m(t.issue_identifier)}"><strong>${u(t.issue_identifier)}</strong></a>`;else if(t.document_id&&t.document_title){const s=t.document_icon||"📄";n=` <a href="#" class="activity-doc-link" data-action="view-document" data-document-id="${m(t.document_id)}"><strong>${s} ${u(t.document_title)}</strong></a>`}else t.document_title&&(n=` <strong>${t.document_icon||"📄"} ${u(t.document_title)}</strong>`);const i=nl(t);return`
        <div class="activity-item">
            <div class="activity-icon" aria-hidden="true">${rv(t.activity_type)}</div>
            <div class="activity-content">
                <span class="activity-text">${Ko(t)}${n}</span>
                <span class="activity-actor">by ${u(i)}</span>
                <time class="activity-time" datetime="${m(t.created_at||"")}">${Ae(t.created_at)}</time>
            </div>
        </div>
    `}).join("")}}function vx(){const e=document.getElementById("my-issues-list");e&&(e.innerHTML=Array(5).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge"></div>
                </div>
            </div>
        </div>
    `).join(""))}function qh(){Vi()}function di(){var a,r;const e=document.getElementById("my-issues-list");if(!e)return;e.classList.add("issue-list-linear");const t=Ph(Gt);Gt=t.flatMap(l=>l.issues),C()==="my-issues"&&Nt(Gt),Dr=-1;const n=document.getElementById("my-issues-count");if(n&&(n.textContent=Gt.length?String(Gt.length):""),Gt.length===0){e.innerHTML=X({icon:W.dashboard,heading:"No issues assigned to you",description:"Issues assigned to you will appear here"});return}const i=document.activeElement,s=e.contains(i)?(a=i.closest(".issue-row"))==null?void 0:a.dataset.issueId:null,o=s?(r=i.dataset)==null?void 0:r.dropdownType:null;if(e.innerHTML=t.map(l=>{const c=mx.has(l.status)&&!Rh.has(l.status)&&l.issues.length>Mh,d=c?l.issues.slice(0,Mh):l.issues;return`
        <div class="dash-group" role="group" aria-labelledby="dash-group-${l.status}">
            <h4 class="dash-group-header" id="dash-group-${l.status}">
                <span class="dash-group-dot status-${l.status}" aria-hidden="true"></span>
                ${u(l.label)} <span class="dash-group-count">${l.issues.length}</span>
            </h4>
            ${d.map(p=>mi(p)).join("")}
            ${c?`<button type="button" class="dash-group-more" data-action="dash-show-all" data-status="${l.status}">Show all ${l.issues.length}</button>`:""}
        </div>`}).join(""),s){const l=[...e.querySelectorAll(".issue-row")].find(d=>d.dataset.issueId===s),c=l&&(o?l.querySelector(`[data-dropdown-type="${o}"]`):l.querySelector(".issue-title"));c==null||c.focus({preventScroll:!0})}if(Md){const l=[...e.querySelectorAll(".issue-row")],c=l.findIndex(d=>d.dataset.issueId===Md);c!==-1&&(l[c].classList.add("keyboard-selected"),Dr=c)}}let jd=0,Mr=[],Nh=null;async function Lo(){var a;const e=document.getElementById("dashboard-sprint-status");if(!e)return;const t=++jd,n=Y(),i=`${((a=A())==null?void 0:a.id)??""}:${n??""}`;i!==Nh&&(Nh=i,Ao=!1),Mr=[];const s=le(),o=n?s.filter(r=>r.id===n):s;if(!o.length){e.innerHTML="";return}try{const r=o.map(async c=>{try{const d=await g.getCurrentSprint(c.id);if(!d)return null;let p={},f=!1;if(!n)return{project:c,sprint:d,statusCounts:p};try{const h=await g.getIssues({sprint_id:d.id,project_id:c.id,limit:500});for(const v of h)p[v.status]=(p[v.status]||0)+1}catch(h){console.error(`Failed to load issue counts for sprint ${d.id}:`,h),f=!0}return{project:c,sprint:d,statusCounts:p,countsFailed:f}}catch(d){return console.error(`Failed to load current sprint for project ${c.id}:`,d),null}}),l=(await Promise.all(r)).filter(Boolean);if(t!==jd)return;Mr=l,zh(l,{single:!!n})}catch(r){if(t!==jd)return;console.error("Failed to load sprint status:",r),e.innerHTML=X({icon:W.dashboard,heading:"Couldn't load sprint status",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-sprint-status"},variant:"error"})}}const Oh=5;let Ao=!1;const Hh=["done","in_review","in_progress","todo","backlog"];function Rr(e){const t=e.points_spent||0,n=e.budget!==null&&e.budget!==void 0,i=n?e.budget:null,s=n&&t>i,o=n?i>0?Math.min(100,Math.round(t/i*100)):t>0?100:0:null,a=e.limbo?"limbo":s?"arrears":n&&o>=80?"near":"";return{spent:t,budget:i,hasBudget:n,overBudget:s,pct:o,state:a}}function bx(e){const t=({sprint:n})=>{const i=Rr(n);return n.limbo?[0,0]:i.overBudget?[1,-(i.spent-i.budget)]:i.hasBudget?[2,-i.pct]:[3,-i.spent]};return e.map((n,i)=>({d:n,r:t(n),i})).sort((n,i)=>n.r[0]-i.r[0]||n.r[1]-i.r[1]||n.i-i.i).map(n=>n.d)}function yx(e){if(!e.activated_at)return null;const t=Date.now()-new Date(e.activated_at);return Number.isFinite(t)?Math.max(0,Math.floor(t/864e5))+1:null}function wx(e){return e.hasBudget?e.overBudget?`<strong>${e.spent-e.budget}</strong> pts over budget <span class="sprint-focus-muted">· ${e.spent}/${e.budget}</span>`:`<strong>${e.budget-e.spent}</strong> pts left <span class="sprint-focus-muted">· ${e.spent}/${e.budget}</span>`:`<strong>${e.spent}</strong> pts spent <span class="sprint-focus-muted">· no budget</span>`}function $x(e,t){return e.limbo?'<span class="badge badge-warning" title="Closed, waiting on sprint rituals">Limbo</span>':t.overBudget?'<span class="badge badge-danger" title="Over budget: close the sprint to keep working">Arrears</span>':""}const kx={near:"is-near",arrears:"is-over",limbo:"is-limbo"};function Fh(e){return kx[e.state]||""}function Uh(e){return`<span class="meter ${Fh(e)}" aria-hidden="true"><span class="meter-fill" style="width: ${e.pct}%"></span></span>`}function _x(e,t){return e.limbo?"in limbo":t.overBudget?"in arrears":t.state==="near"?"nearly spent":""}function Gh(e){return`data-action="view-sprint" data-sprint-id="${m(e.id)}" data-sprint-url="/sprint/${m(e.id)}"`}function Ex({sprint:e,statusCounts:t,countsFailed:n}){const i=Rr(e),s=t||{},o=Object.values(s).reduce((d,p)=>d+p,0),a=yx(e),r=n?"Issue counts unavailable":o?`${o} issue${o===1?"":"s"}`:"No issues planned",l=[a?`Day ${a}`:"",r].filter(Boolean).join(" · ");let c="";return e.limbo?c="Closed and waiting on sprint rituals before the next sprint starts.":i.overBudget&&(c="Over budget. Close the sprint to keep moving tickets."),`
        <button type="button" class="sprint-focus ${i.state}" ${Gh(e)}>
            <span class="sprint-focus-top">
                <span class="sprint-focus-name">${u(e.name)}</span>
                ${$x(e,i)}
                <span class="sprint-focus-meta">${u(l)}</span>
            </span>
            <span class="sprint-focus-headline">${wx(i)}</span>
            ${i.hasBudget?Uh(i):""}
            ${o?`
                <span class="sprint-issue-breakdown">
                    <span class="sprint-stacked-bar" aria-hidden="true">
                        ${Hh.filter(d=>s[d]).map(d=>`<span class="sprint-stacked-segment status-${d}" style="width: ${s[d]/o*100}%"></span>`).join("")}
                    </span>
                    <span class="sprint-status-counts">
                        ${Hh.filter(d=>s[d]).map(d=>`<span class="sprint-count-label status-${d}">${s[d]} ${Re(d)}</span>`).join("")}
                    </span>
                </span>
            `:""}
            ${c?`<span class="sprint-focus-note ${i.state}">${c}</span>`:""}
        </button>
    `}function xx({project:e,sprint:t}){const n=Rr(t),i=n.hasBudget?`${n.spent}/${n.budget}`:`${n.spent}`,s=_x(t,n),o=`${e.name}: ${t.name}, ${n.hasBudget?`${n.spent} of ${n.budget} pts`:`${n.spent} pts, no budget`}${s?`, ${s}`:""}`;return`
        <li>
            <button type="button" class="sprint-row ${n.state}" ${Gh(t)} title="${m(o)}">
                <span class="state-dot ${Fh(n)}" aria-hidden="true"></span>
                <span class="sprint-row-project">${u(e.name)}</span>
                <span class="sprint-row-sprint">${u(t.name)}</span>
                ${n.hasBudget?Uh(n):'<span class="sprint-row-nometer" aria-hidden="true"></span>'}
                <span class="meter-label">${i}<span class="sprint-row-unit"> pts</span>${n.hasBudget?"":'<span class="sr-only">, no budget</span>'}</span>
                ${s?`<span class="sr-only">, ${s}</span>`:""}
            </button>
        </li>
    `}function zh(e,{single:t=e.length===1&&!!Y()}={}){const n=document.getElementById("dashboard-sprint-status");if(!n)return;if(!e.length){n.innerHTML="";return}if(t){n.innerHTML=`
            <div class="section-header">
                <h3>Current sprint</h3>
            </div>
            ${Ex(e[0])}
        `;return}const i=bx(e),s=i.filter(({sprint:d})=>d.limbo).length,o=i.filter(({sprint:d})=>!d.limbo&&Rr(d).overBudget).length,a=[o?`${o} in arrears`:"",s?`${s} in limbo`:""].filter(Boolean).join(" · "),r=i.length>Oh,l=Ao?i:i.slice(0,Oh),c=i.length-l.length;n.innerHTML=`
        <div class="section-header">
            <h3>Active sprints</h3>
            <span class="section-count">${i.length}</span>
            ${a?`<span class="sprint-attention">${a}</span>`:""}
        </div>
        <ul class="sprint-rows" id="dashboard-sprint-rows">
            ${l.map(xx).join("")}
        </ul>
        ${r?`<button type="button" class="dash-group-more sprint-rows-more" data-action="dash-sprints-toggle" aria-expanded="${Ao}" aria-controls="dashboard-sprint-rows">${c>0?`Show all ${i.length}`:"Show fewer"}</button>`:""}
    `}se({"filter-my-issues":()=>qh(),"navigate-to-issue-by-identifier":(e,t)=>{e.preventDefault(),cr(t.identifier)},"retry-load-my-issues":()=>Vi(),"dash-show-all":(e,t)=>{Rh.add(t.status),di()},"retry-load-sprint-status":()=>Lo(),"dash-sprints-toggle":()=>{var e;Mr.length&&(Ao=!Ao,zh(Mr,{single:!1}),(e=document.querySelector('#dashboard-sprint-status [data-action="dash-sprints-toggle"]'))==null||e.focus())}});const Vh=[{id:"none",label:"No template",title:"",description:""},{id:"bug",label:"Bug report",title:"Bug: ",description:`## Summary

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
`}];function Co(e=null){const t=e||Y()||"";ag([]);const n=le().map(a=>`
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
                                ${Vh.map(a=>`<option value="${a.id}">${a.label}</option>`).join("")}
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
    `,tf(document.getElementById("create-issue-project")),z(),qr(),Bc("the title and description");const i=document.getElementById("create-issue-title"),s=document.getElementById("create-issue-description"),o=B$();o.title&&(i.value=o.title),o.description&&(s.value=o.description),i.addEventListener("input",()=>{Um(i.value,s.value)}),s.addEventListener("input",()=>{Um(i.value,s.value)}),i.focus()}function Ix(){const e=document.getElementById("create-issue-options-panel"),t=document.getElementById("more-options-toggle");if(e&&t){const n=e.classList.toggle("collapsed");t.classList.toggle("expanded"),e.toggleAttribute("inert",n),t.setAttribute("aria-expanded",String(!n))}}function Sx(e){const t=Vh.find(s=>s.id===e);if(!t)return;const n=document.getElementById("create-issue-title"),i=document.getElementById("create-issue-description");n&&t.title!==void 0&&(n.value=t.title),i&&t.description!==void 0&&(i.value=t.description)}function Kh(e,t){const n=le().find(i=>i.id===t);ag([]),document.getElementById("modal-title").textContent="",document.getElementById("modal-content").innerHTML=`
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
    `,z(),qr(),document.getElementById("create-issue-title").focus()}async function Tx(e,t){const n=document.getElementById("create-issue-title").value.trim(),i=document.getElementById("create-issue-description").value.trim(),s=document.getElementById("create-issue-status").value,o=document.getElementById("create-issue-priority").value,a=document.getElementById("create-issue-type").value||"task",r=document.getElementById("create-issue-assignee").value||null,l=document.getElementById("create-issue-estimate").value,c=l?parseInt(l):null;if(!n){E("Please enter a title","error");return}try{const d=await g.createIssue(t,{title:n,description:i||null,status:s,priority:o,issue_type:a,assignee_id:r,estimate:c,label_ids:og(),parent_id:e});F(),E(`Created sub-issue ${d.identifier}`,"success"),ve(e)}catch(d){I("create sub-issue",d)}}async function Lx(e,t,n){var a,r;an();const s=(n||t.currentTarget).getBoundingClientRect(),o=document.createElement("div");if(o.className="inline-dropdown dropdown-positioning",o.style.top=`${s.top-8}px`,o.style.left=`${s.left}px`,o.style.transform="translateY(-100%)",o.style.animation="none",e==="status"){const l=document.getElementById("create-issue-status").value;o.innerHTML=`
            <div class="dropdown-header">Status</div>
            ${ff.map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="status" data-value="${c}" data-label="${m(Re(c))}">
                    ${ft(c)}
                    <span>${Re(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="priority"){const l=document.getElementById("create-issue-priority").value;o.innerHTML=`
            <div class="dropdown-header">Priority</div>
            ${qc.map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="priority" data-value="${c}" data-label="${m(He(c))}">
                    ${kt(c)}
                    <span>${He(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="type"){const l=document.getElementById("create-issue-type").value;o.innerHTML=`
            <div class="dropdown-header">Type</div>
            ${["task","bug","feature","chore","docs","tech_debt","refactor","epic"].map(c=>`
                <button class="dropdown-option ${c===l?"selected":""}" data-action="set-create-field" data-field="type" data-value="${c}" data-label="${m(Ze(c))}">
                    <span class="issue-type-badge type-${c}">${Ze(c)}</span>
                </button>
            `).join("")}
        `}else if(e==="labels")if(!A())o.innerHTML='<div class="dropdown-header">Select a team first</div>';else{let l=Rc(),c=!1;if(l.length===0)try{l=await g.getLabels(A().id),so(l)}catch(d){console.error("Failed to load labels:",d),c=!0}Hd(o,{failed:c}),document.body.appendChild(o),requestAnimationFrame(()=>{requestAnimationFrame(()=>{o.classList.remove("dropdown-positioning")})}),no(o,{multiSelect:!0});return}else if(e==="assignee"){const l=document.getElementById("create-issue-assignee").value,c=go({keepId:l});o.innerHTML=`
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
                    <span>${dr(d,p)}</span>
                </button>
            `}).join("")}
        `}else if(e==="estimate"){const l=document.getElementById("create-issue-estimate").value,c=(a=document.getElementById("create-issue-project"))==null?void 0:a.value,d=ji(c);o.innerHTML=`
            <div class="dropdown-header">Estimate</div>
            ${d.map(p=>{const f=p.value===null?"":String(p.value);return`
                <button class="dropdown-option ${f===l?"selected":""}${p.value===0?" dropdown-option-zero-estimate":""}" data-action="set-create-field" data-field="estimate" data-value="${m(f)}" data-label="${m(p.value!==null?p.label:"Estimate")}"${p.value===0?` title="${m(Hc)}"`:""}>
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
                `}catch{o.innerHTML='<div class="dropdown-header">Failed to load sprints</div>'}}document.body.appendChild(o),requestAnimationFrame(()=>{requestAnimationFrame(()=>{o.classList.remove("dropdown-positioning")})}),no(o)}function Ax(){const e=document.getElementById("create-issue-sprint"),t=document.getElementById("create-issue-sprint-label");e&&(e.value=""),t&&(t.textContent="Sprint")}function Cx(e,t,n){document.getElementById(`create-issue-${e}`).value=t,document.getElementById(`create-issue-${e}-label`).textContent=n,Dc();const i=u(n),s=document.querySelector(`.create-issue-modal .toolbar-btn[data-action="toggle-create-dropdown"][data-dropdown-type="${e}"]`);if(e==="status")s&&(s.innerHTML=`${ft(t)}<span id="create-issue-status-label">${i}</span>`);else if(e==="priority")s&&(s.innerHTML=`${kt(t)}<span id="create-issue-priority-label">${i}</span>`);else if(e==="type"){const o=document.getElementById("create-issue-type-btn");o&&(o.innerHTML=`<span class="issue-type-badge type-${t}">${Ze(t)}</span><span id="create-issue-type-label">${i}</span>`)}an(),s==null||s.focus()}async function Wh({keepOpen:e=!1}={}){var w,y;const t=document.getElementById("create-issue-project").value,n=document.getElementById("create-issue-title").value.trim(),i=document.getElementById("create-issue-description").value.trim(),s=document.getElementById("create-issue-status").value,o=document.getElementById("create-issue-priority").value,a=document.getElementById("create-issue-type").value||"task",r=document.getElementById("create-issue-assignee").value||null,l=document.getElementById("create-issue-estimate").value,c=l?parseInt(l):null,d=((w=document.getElementById("create-issue-sprint"))==null?void 0:w.value)||null,p=(y=document.getElementById("create-issue-due-date"))==null?void 0:y.value,f=p?new Date(`${p}T00:00:00Z`).toISOString():null;if(!t){E("Please select a project","error");return}if(!n){E("Please enter a title","error");return}const h=document.getElementById("btn-create-issue"),v=document.getElementById("btn-create-and-new");h&&(h.disabled=!0),v&&(v.disabled=!0);try{const k=await g.createIssue(t,{title:n,description:i||null,status:s,priority:o,issue_type:a,assignee_id:r,estimate:c,sprint_id:d,label_ids:og(),due_date:f});E(`Created ${k.identifier}`,"success"),D$(),C()==="issues"?Vt():C()==="my-issues"&&Vi(),e?(document.getElementById("create-issue-title").value="",document.getElementById("create-issue-description").value="",ok(),document.getElementById("create-issue-title").focus()):(F(),ve(k.id))}catch(k){I("create issue",k)}finally{h&&(h.disabled=!1),v&&(v.disabled=!1)}}async function Bx(){await Wh({keepOpen:!1})}async function Dx(){await Wh({keepOpen:!0})}se({"toggle-create-dropdown":(e,t,n)=>{Lx(t.dropdownType,e,n)},"set-create-field":(e,t)=>{Cx(t.field,t.value,t.label)},"create-issue-submit":()=>{Bx()},"create-issue-and-new":()=>{Dx()},"update-create-project":()=>{Ax()},"apply-template":e=>{Sx(e.target.value)},"toggle-create-options":()=>{Ix()},"create-sub-issue-submit":(e,t)=>{Tx(t.parentId,t.projectId)}});function Bo(e){if(!e||typeof e!="object")return!1;let t=!1;e.open_children&&e.open_children.message&&(E(e.open_children.message,"warning"),t=!0);const n=e.parent_prompt;return n&&n.id&&(Mx(n,e.project_id),t=!0),t}function Mx(e,t){const n=document.getElementById("modal-title"),i=document.getElementById("modal-content");!n||!i||(n.textContent=`Close ${e.identifier}?`,i.innerHTML=`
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
    `,z())}async function Rx(e,t){try{const n=await g.updateIssue(e,{status:"done"});F(),E(`${t} closed`,"success"),Bo(n)}catch(n){I(`close ${t}`,n)}}se({"parent-prompt-dismiss":()=>F(),"parent-prompt-close":(e,t)=>Rx(t.parentId,t.identifier),"parent-prompt-add":(e,t)=>{F(),Kh(t.parentId,t.projectId)}});function Ln(){const e=document.getElementById("status-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function ui(){const e=document.getElementById("priority-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function pn(){const e=document.getElementById("label-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function mn(){const e=document.getElementById("exclude-label-filter-dropdown");if(!e)return[];const t=e.querySelectorAll('input[type="checkbox"]:checked');return Array.from(t).map(n=>n.value)}function jr(){const e=document.getElementById("group-by-select");return e?e.value:""}const Yh=[{key:"status",label:"Status"},{key:"priority",label:"Priority"},{key:"type",label:"Type"},{key:"assignee",label:"Assignee"},{key:"sprint",label:"Sprint"},{key:"labels",label:"Labels"},{key:"exclude_labels",label:"Exclude Labels"}],Pd=["done","canceled"],jx=ro,Px="all";function Qh(e,t){return e.length===t.length&&t.every(n=>e.includes(n))}function Wi(e=Ln()){return e.length===0?"all":Qh(e,ro)?"open":Qh(e,Pd)?"closed":null}function Zh(e){var t,n,i;switch(e){case"status":{const s=Wi();return s==="all"?0:s?1:Ln().length}case"priority":return ui().length;case"type":return(t=document.getElementById("issue-type-filter"))!=null&&t.value?1:0;case"assignee":return(n=document.getElementById("assignee-filter"))!=null&&n.value?1:0;case"sprint":return(i=document.getElementById("sprint-filter"))!=null&&i.value?1:0;case"labels":return pn().length;case"exclude_labels":return mn().length;default:return 0}}function qd(){let e=0;return Yh.forEach(t=>{e+=Zh(t.key)}),e}function Nd(){var v,w,y,k,$,_;const e=new URLSearchParams,t=Ln(),n=ui(),i=pn(),s=mn(),o=(v=document.getElementById("assignee-filter"))==null?void 0:v.value,a=Y()||"",r=(w=document.getElementById("sprint-filter"))==null?void 0:w.value,l=(y=document.getElementById("issue-type-filter"))==null?void 0:y.value,c=(k=document.getElementById("group-by-select"))==null?void 0:k.value,d=($=document.getElementById("sort-by-select"))==null?void 0:$.value,p=Wi(t);p==="all"?e.append("status",Px):p!=="open"&&t.forEach(S=>e.append("status",S)),n.forEach(S=>e.append("priority",S)),i.forEach(S=>e.append("label",S)),s.forEach(S=>e.append("exclude_label",S)),o&&e.set("assignee",o),a&&e.set("project",Ri(a)),r&&e.set("sprint",r),l&&e.set("issue_type",l),c&&e.set("groupBy",c),d&&d!=="created-desc"&&e.set("sort",d);const f=e.toString(),h=f?`/issues?${f}`:"/issues";history.replaceState({...history.state||{},view:"issues"},"",h),A$((_=A())==null?void 0:_.id,f)}function qx(e){var y;let t=new URLSearchParams(window.location.search);if(!["status","priority","label","exclude_label","assignee","sprint","issue_type","groupBy","sort","project"].some(k=>t.has(k))){const k=Pm((y=A())==null?void 0:y.id);if(k){t=new URLSearchParams(k);const $=`/issues?${t.toString()}`;history.replaceState({...history.state||{},view:"issues"},"",$)}}const s=t.getAll("status"),o=document.getElementById("status-filter-dropdown");if(o&&(s.length>0||!o.dataset.statusApplied)){const k=s.length>0?s:jx;o.querySelectorAll('input[type="checkbox"]').forEach(_=>{_.checked=k.includes(_.value)}),o.dataset.statusApplied="true",Xh()}const a=t.getAll("priority");if(a.length>0){const k=document.getElementById("priority-filter-dropdown");k&&(k.querySelectorAll('input[type="checkbox"]').forEach(_=>{_.checked=a.includes(_.value)}),Jh())}const r=t.get("assignee");r&&d_(r);const l=co(t.get("project")),c=le();l&&(c.length?c.some(k=>k.id===l):Sk(l))&&(e(!0),Tt(l),e(!1));const d=t.get("sprint");if(d){const k=document.getElementById("sprint-filter");k&&(k.value=d)}const p=t.get("issue_type");if(p){const k=document.getElementById("issue-type-filter");k&&(k.value=p)}const f=t.getAll("label");if(f.length>0){const k=document.getElementById("label-filter-dropdown");k&&(k.querySelectorAll('input[type="checkbox"]').forEach(_=>{_.checked=f.includes(_.value)}),Do())}const h=t.getAll("exclude_label");if(h.length>0){const k=document.getElementById("exclude-label-filter-dropdown");k&&(k.querySelectorAll('input[type="checkbox"]').forEach(_=>{_.checked=h.includes(_.value)}),Mo())}const v=t.get("groupBy");if(v){const k=document.getElementById("group-by-select");k&&(k.value=v)}const w=t.get("sort");if(w){const k=document.getElementById("sort-by-select");k&&(k.value=w)}}function Xh(){const e=Ln(),t=document.getElementById("status-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(!n)return;const i=Wi(e);i==="all"?n.textContent="All Statuses":i==="open"||i==="closed"?n.textContent=i==="open"?"Open":"Closed":e.length===1?n.textContent=Re(e[0]):n.innerHTML=`${e.length} statuses<span class="multi-select-badge">${e.length}</span>`}function Jh(){const e=ui(),t=document.getElementById("priority-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");n&&(e.length===0?n.textContent="All Priorities":e.length===1?n.textContent=He(e[0]):n.innerHTML=`${e.length} priorities<span class="multi-select-badge">${e.length}</span>`)}function Do(){var i,s;const e=pn(),t=document.getElementById("label-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(n)if(e.length===0)n.textContent="All Labels";else if(e.length===1){const o=t.querySelector(`input[value="${e[0]}"]`),a=((s=(i=o==null?void 0:o.closest("label"))==null?void 0:i.querySelector(".label-name"))==null?void 0:s.textContent)||"1 Label";n.textContent=a}else n.textContent=`${e.length} Labels`}function Mo(){var i,s;const e=mn(),t=document.getElementById("exclude-label-filter-dropdown"),n=t==null?void 0:t.querySelector(".multi-select-label");if(n)if(e.length===0)n.textContent="Exclude Labels";else if(e.length===1){const o=t.querySelector(`input[value="${e[0]}"]`),a=((s=(i=o==null?void 0:o.closest("label"))==null?void 0:i.querySelector(".label-name"))==null?void 0:s.textContent)||"1 Label";n.textContent=`Excl: ${a}`}else n.textContent=`Excl: ${e.length} Labels`}async function eg(){if(!A())return!1;let e;try{e=await g.getLabels(A().id)}catch(t){return console.error("Failed to load labels for filter:",t),!1}return tg("label-filter-dropdown",e,"update-label-filter","clear-label-filter",pn()),tg("exclude-label-filter-dropdown",e,"update-exclude-label-filter","clear-exclude-label-filter",mn()),Do(),Mo(),!0}function tg(e,t,n,i,s=[]){const o=document.getElementById(e);if(!o)return;const a=o.querySelector(".multi-select-options");a.innerHTML="",t.length===0?a.innerHTML='<div class="multi-select-empty">No labels available</div>':t.forEach(l=>{const c=document.createElement("label");c.className="multi-select-option",c.innerHTML=`
                <input type="checkbox" value="${l.id}" data-action="${n}">
                <span class="label-badge" style="background: ${re(l.color)}; color: white; padding: 2px 6px; border-radius: 4px; font-size: 12px;">
                    <span class="label-name">${u(l.name)}</span>
                </span>
            `,c.querySelector("input").checked=s.includes(String(l.id)),a.appendChild(c)});const r=document.createElement("div");r.className="multi-select-actions",r.innerHTML=`<button type="button" class="btn btn-small" data-action="${i}">Clear</button>`,a.appendChild(r)}const ng=Pc,Nx=["task","bug","feature","chore","docs","tech_debt","refactor","epic"];let zt=[],ig=Promise.resolve();const Ox={status:"status",priority:"priority",type:"issue_type",assignee:"assignee_id",sprint:"sprint_id"};let Yi=null;function Hx(e){Yi=e}function fn(e){return Yi==null?void 0:Yi.get(e)}function Pr(e){const t=document.querySelectorAll(`.issue-row[data-issue-id="${e}"]`);for(const n of t)if(!n.closest(".view.hidden"))return n;return t[0]||null}const Fx={status:"status",priority:"priority",assignee_id:"assignee",estimate:"estimate",sprint_id:"sprint"};function sg(e,t){const n={ArrowDown:1,ArrowUp:-1,Home:"first",End:"last"}[e.key];if(n===void 0)return!1;const i=Array.from(t.querySelectorAll(".dropdown-option[data-action]"));if(i.length===0)return!1;e.preventDefault();const s=i.indexOf(document.activeElement);let o;return n==="first"?o=i[0]:n==="last"?o=i[i.length-1]:n===1?o=i[s<0?0:Math.min(i.length-1,s+1)]:o=i[s<0?i.length-1:Math.max(0,s-1)],o&&o.focus(),!0}function pi(){return!!document.querySelector(".inline-dropdown")}function og(){return zt}function ag(e){zt=e}async function Od(e,t,n,i){var p,f,h,v;e.preventDefault(),an();const o=(i||e.currentTarget).getBoundingClientRect(),a=document.createElement("div");if(a.className="inline-dropdown",t==="status")a.innerHTML=`
            <div class="dropdown-header">Change status...</div>
            ${ng.map((w,y)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="status" data-value="${w}">
                    ${ft(w)}
                    <span>${Re(w)}</span>
                    <span class="dropdown-shortcut">${y+1}</span>
                </button>
            `).join("")}
        `;else if(t==="priority")a.innerHTML=`
            <div class="dropdown-header">Change priority...</div>
            ${qc.map((w,y)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="priority" data-value="${w}">
                    ${kt(w)}
                    <span>${He(w)}</span>
                    <span class="dropdown-shortcut">${y}</span>
                </button>
            `).join("")}
        `;else if(t==="type")a.innerHTML=`
            <div class="dropdown-header">Change type...</div>
            ${Nx.map(w=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="issue_type" data-value="${w}">
                    <span class="issue-type-badge type-${w}">${Ze(w)}</span>
                </button>
            `).join("")}
        `;else if(t==="assignee"){const w=me(),y=ie().find($=>$.id===n)||Je().find($=>$.id===n)||((w==null?void 0:w.id)===n?w:null)||fn(n),k=go({keepId:(y==null?void 0:y.assignee_id)||null});a.innerHTML=`
            <div class="dropdown-header">Assign to...</div>
            <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="assignee_id" data-value="__null__">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>
                <span>Unassigned</span>
                <span class="dropdown-shortcut">0</span>
            </button>
            ${k.length===0?`
                <div class="dropdown-empty">No team members or agents found</div>
            `:k.map(({assignee:$,indent:_},S)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="assignee_id" data-value="${m($.id)}">
                    ${vt($,"avatar-small")}
                    <span>${dr($,_)}</span>
                    ${S<9?`<span class="dropdown-shortcut">${S+1}</span>`:""}
                </button>
            `).join("")}
        `}else if(t==="estimate"){const w=document.querySelector(`.issue-row[data-issue-id="${n}"]`),y=(w==null?void 0:w.dataset.projectId)||((p=me())==null?void 0:p.project_id),k=ji(y);a.innerHTML=`
            <div class="dropdown-header">Set estimate...</div>
            ${k.map(($,_)=>`
                <button class="dropdown-option${$.value===0?" dropdown-option-zero-estimate":""}" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="estimate" data-value="${$.value}"${$.value===0?` title="${m(Hc)}"`:""}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                    <span>${$.label}</span>
                    ${_<9&&$.value!==0?`<span class="dropdown-shortcut">${_}</span>`:""}
                </button>
            `).join("")}
        `}else if(t==="labels"){const w=ie(),y=Je(),k=me(),$=w.find(x=>x.id===n)||y.find(x=>x.id===n)||fn(n)||k,_=new Set((($==null?void 0:$.labels)||[]).map(x=>x.id));a.innerHTML='<div class="dropdown-header">Loading labels...</div>',a.classList.add("dropdown-positioning"),document.body.appendChild(a);const S=a.getBoundingClientRect();let q=o.bottom+4,U=o.left;U+S.width>window.innerWidth-8&&(U=o.right-S.width),q+S.height>window.innerHeight-8&&(q=o.top-S.height-4),a.style.top=`${q}px`,a.style.left=`${Math.max(8,U)}px`,no(a,{multiSelect:!0});let P=[];const ee=A();if(ee)try{P=await g.getLabels(ee.id)}catch(x){console.error("Failed to load labels:",x)}if(!a.parentNode)return;lg(a,n,P,_);const Z=a.getBoundingClientRect();let T=o.bottom+4,G=o.left;G+Z.width>window.innerWidth-8&&(G=o.right-Z.width),T+Z.height>window.innerHeight-8&&(T=o.top-Z.height-4),a.style.top=`${T}px`,a.style.left=`${Math.max(8,G)}px`,a.classList.remove("dropdown-positioning");return}else if(t==="sprint"){const w=ie(),y=Je(),k=me(),$=w.find(M=>M.id===n)||y.find(M=>M.id===n)||fn(n)||k,_=($==null?void 0:$.project_id)||((f=document.querySelector(`.issue-row[data-issue-id="${n}"]`))==null?void 0:f.dataset.projectId);a.innerHTML='<div class="dropdown-header">Loading sprints...</div>',a.classList.add("dropdown-positioning"),document.body.appendChild(a);const S=a.getBoundingClientRect();let q=o.bottom+4,U=o.left;U+S.width>window.innerWidth-8&&(U=o.right-S.width),q+S.height>window.innerHeight-8&&(q=o.top-S.height-4),a.style.top=`${q}px`,a.style.left=`${Math.max(8,U)}px`,no(a);let P=[];if(_)try{P=await g.getSprints(_),dx(_,P)}catch(M){console.error("Failed to load sprints:",M)}if(!a.parentNode)return;const ee=P.filter(M=>M.status!=="completed"||M.id===($==null?void 0:$.sprint_id));a.innerHTML=`
            <div class="dropdown-header">Assign to sprint...</div>
            <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="sprint_id" data-value="__null__">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                <span>No Sprint</span>
                <span class="dropdown-shortcut">0</span>
            </button>
            ${ee.map((M,R)=>`
                <button class="dropdown-option" data-action="update-issue-field" data-issue-id="${m(n)}" data-field="sprint_id" data-value="${m(M.id)}">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                    <span>${u(M.name)}${M.status==="active"?" (Active)":""}</span>
                    ${R<9?`<span class="dropdown-shortcut">${R+1}</span>`:""}
                </button>
            `).join("")}
        `;const Z=a.getBoundingClientRect();let T=o.bottom+4,G=o.left;G+Z.width>window.innerWidth-8&&(G=o.right-Z.width),T+Z.height>window.innerHeight-8&&(T=o.top-Z.height-4),a.style.top=`${T}px`,a.style.left=`${Math.max(8,G)}px`,a.classList.remove("dropdown-positioning");const x=M=>{const R=M.key;if(R==="Escape"||R==="Tab"){an(),document.removeEventListener("keydown",x),to(null);return}if(sg(M,a))return;const fe=parseInt(R);if(isNaN(fe))return;const nt=a.querySelectorAll(".dropdown-option");let it=!1;fe===0?(Qi(n,"sprint_id",null),it=!0):fe>=1&&fe<nt.length&&(nt[fe].click(),it=!0),it&&(document.removeEventListener("keydown",x),to(null))};to(x),document.addEventListener("keydown",x),(h=a.querySelector(".dropdown-option[data-action]"))==null||h.focus();return}a.classList.add("dropdown-positioning"),document.body.appendChild(a);const r=a.getBoundingClientRect();let l=o.bottom+4,c=o.left;c+r.width>window.innerWidth-8&&(c=o.right-r.width),l+r.height>window.innerHeight-8&&(l=o.top-r.height-4),a.style.top=`${l}px`,a.style.left=`${Math.max(8,c)}px`,a.classList.remove("dropdown-positioning");const d=w=>{var _;const y=w.key;if(y==="Escape"||y==="Tab"){an(),document.removeEventListener("keydown",d);return}if(sg(w,a))return;const k=parseInt(y);if(isNaN(k))return;let $=!1;if(t==="status"&&k>=1&&k<=6)Qi(n,"status",ng[k-1]),$=!0;else if(t==="priority"&&k>=0&&k<=4)Qi(n,"priority",qc[k]),$=!0;else if(t==="estimate"){const S=document.querySelector(`.issue-row[data-issue-id="${n}"]`),q=ji((S==null?void 0:S.dataset.projectId)||((_=me())==null?void 0:_.project_id));k>=0&&k<q.length&&q[k].value!==0&&(Qi(n,"estimate",q[k].value),$=!0)}$&&(document.removeEventListener("keydown",d),to(null))};to(d),document.addEventListener("keydown",d),(v=a.querySelector(".dropdown-option[data-action]"))==null||v.focus(),no(a)}function Ux(e,t,n,i){Od(e,t,n,i)}function Gx(e,t,n){ig=ig.then(()=>rg(e,t,n))}async function rg(e,t,n){const i=ie(),s=Je(),o=me(),a=i.find(d=>d.id===e)||s.find(d=>d.id===e)||fn(e)||o;if(!a)return;const r=(a.labels||[]).map(d=>d.id),l=r.indexOf(t);let c;if(l>=0?c=r.filter(d=>d!==t):c=[...r,t],n){const d=l<0;n.classList.toggle("selected",d),n.querySelector(".label-check").textContent=d?"✓":""}try{const d=await g.updateIssue(e,{label_ids:c}),p=d.labels||[],f=$=>({...$,labels:p,updated_at:d.updated_at??$.updated_at}),h=ie();h.some($=>$.id===e)&&ot(h.map($=>$.id===e?f($):$));const v=Je();v.some($=>$.id===e)&&ci(v.map($=>$.id===e?f($):$));const w=me();(w==null?void 0:w.id)===e&&Mi(f(w));const y=Pr(e);if(y&&y.parentNode){const $=ie().find(_=>_.id===e)||Je().find(_=>_.id===e);$&&(y.outerHTML=mi($))}const k=document.querySelector(".property-labels-btn");k&&(k.innerHTML=p.length>0?p.map($=>`
                    <span class="issue-label" style="background: ${re($.color)}20; color: ${re($.color)}">${u($.name)}</span>
                `).join(""):'<span class="text-muted">No Labels</span>')}catch(d){if(I("update labels",d),n){const p=l>=0;n.classList.toggle("selected",p),n.querySelector(".label-check").textContent=p?"✓":""}}}function lg(e,t,n,i){e.dataset.dropdownType="labels",e.dataset.issueId=t,e.innerHTML=`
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
    `}async function cg(e){const t=document.querySelector(`.inline-dropdown[data-dropdown-type="labels"][data-issue-id="${e}"]`),n=t==null?void 0:t.querySelector(".label-create-input"),i=A();if(!n||!i)return;const s=n.value.trim();if(s){n.disabled=!0;try{const o=await g.createLabel(i.id,{name:s}),a=await g.getLabels(i.id);so(a),o!=null&&o.id&&await rg(e,o.id,null);const r=ie(),l=Je(),c=me(),d=r.find(f=>f.id===e)||l.find(f=>f.id===e)||fn(e)||c,p=new Set(((d==null?void 0:d.labels)||[]).map(f=>f.id));t&&lg(t,e,a,p),n.value=""}catch(o){I("create label",o)}finally{n.disabled=!1,n.focus()}}}function qr(){const e=document.getElementById("create-issue-labels-label");e&&(zt.length===0?e.textContent="Labels":e.textContent=`Labels (${zt.length})`)}function Hd(e,{failed:t=!1}={}){const n=Rc();e.dataset.dropdownType="create-labels",e.innerHTML=`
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
    `}function zx(e){const t=zt.indexOf(e);t>=0?zt.splice(t,1):zt.push(e),Dc(),qr();const n=document.querySelector('.inline-dropdown[data-dropdown-type="create-labels"]');n&&Hd(n)}async function dg(){const e=A();if(!e)return;const t=document.querySelector('.inline-dropdown[data-dropdown-type="create-labels"]'),n=t==null?void 0:t.querySelector(".label-create-input");if(!n)return;const i=n.value.trim();if(i){n.disabled=!0;try{const s=await g.createLabel(e.id,{name:i}),o=await g.getLabels(e.id);so(o),s!=null&&s.id&&!zt.includes(s.id)&&(zt.push(s.id),Dc()),qr(),t&&Hd(t),n.value=""}catch(s){I("create label",s)}finally{n.disabled=!1,n.focus()}}}async function Qi(e,t,n){var r;an();const i=Yx(e,t,n),s=Xx(e,t),o=(r=bo(e))==null?void 0:r[t],a=pg(e,t,()=>n);a&&Fd(e,t,{focus:!0});try{const l={};l[t]=n;const c=await g.updateIssue(e,l);if(!c||!c.id)throw new Error("Invalid response from server");if(Bo(c),ug(e,t,i)){const d={...c,...Zx(e,t)};Jx(e,{issue:d,myIssue:d,detail:d}),mr(d),Fd(e,t,{focus:!a})}}catch(l){if(I("update issue",l),ug(e,t,i)){pg(e,t,(d,p)=>d[t]===n?s[p]:d[t]);const c=bo(e);c&&c[t]===n&&mr({...c,[t]:o}),Fd(e,t,{focus:!1})}return}finally{Qx(e,t,i)}if(E("Issue updated","success"),t==="status")try{const l=Y();if(l){const d=(await g.getSprints(l)).find(p=>p.status==="active");Ud(d||null)}}catch{}}const Vx=new Set(["sprint_id","status","priority","assignee_id","estimate","issue_type"]),An=new Map;function Kx(e){const t=e&&An.get(e.id);if(!(t!=null&&t.size))return e;const n={...e};return t.forEach((i,s)=>{n[s]=i.value}),n}let Wx=0;function Yx(e,t,n){const i=++Wx;return An.has(e)||An.set(e,new Map),An.get(e).set(t,{seq:i,value:n}),i}function ug(e,t,n){var i,s;return((s=(i=An.get(e))==null?void 0:i.get(t))==null?void 0:s.seq)===n}function Qx(e,t,n){var s;const i=An.get(e);((s=i==null?void 0:i.get(t))==null?void 0:s.seq)===n&&(i.delete(t),i.size===0&&An.delete(e))}function Zx(e,t){var i;const n={};return(i=An.get(e))==null||i.forEach((s,o)=>{o!==t&&(n[o]=s.value)}),n}function Xx(e,t){var i,s,o;const n=me();return{issue:(i=ie().find(a=>a.id===e))==null?void 0:i[t],myIssue:(s=Je().find(a=>a.id===e))==null?void 0:s[t],detail:(n==null?void 0:n.id)===e?n[t]:void 0,extra:(o=fn(e))==null?void 0:o[t]}}function pg(e,t,n){const i=(c,d)=>({...c,[t]:n(c,d)});let s=!1;const o=ie();o.some(c=>c.id===e)&&(s=!0,ot(o.map(c=>c.id===e?i(c,"issue"):c)));const a=Je();a.some(c=>c.id===e)&&(s=!0,ci(a.map(c=>c.id===e?i(c,"myIssue"):c)));const r=me();(r==null?void 0:r.id)===e&&(s=!0,Mi(i(r,"detail")));const l=fn(e);return l&&(s=!0,Yi.set(i(l,"extra"))),s}function Jx(e,t){var s;const n=ie();t.issue&&n.some(o=>o.id===e)&&ot(n.map(o=>o.id===e?t.issue:o));const i=Je();t.myIssue&&i.some(o=>o.id===e)&&ci(i.map(o=>o.id===e?t.myIssue:o)),t.detail&&((s=me())==null?void 0:s.id)===e&&Mi(t.detail),t.issue&&fn(e)&&Yi.set(t.issue)}function e0(e){return e==="estimate"||Ox[jr()]===e}function t0(e,t,n,{focus:i}){var d;const s=Pr(e);if(!s||!s.parentNode||!n)return;const o=s.contains(document.activeElement);if(s.closest("#issues-list")&&!s.closest(".view.hidden")&&e0(t)&&ie().some(p=>p.id===e))$t();else if(t==="status"&&s.closest("#my-issues-list"))di();else{const p=s.classList.contains("keyboard-selected");s.outerHTML=mi(n),p&&((d=Pr(e))==null||d.classList.add("keyboard-selected"))}if(!i&&!o)return;const r=Pr(e),l=Fx[t],c=l&&(r==null?void 0:r.querySelector(`[data-dropdown-type="${l}"]`));c&&c.focus({preventScroll:!0})}function Fd(e,t,{focus:n}){const i=ie().find(o=>o.id===e)||Je().find(o=>o.id===e)||fn(e);i&&mr(i),t0(e,t,i,{focus:n});const s=me();(s==null?void 0:s.id)===e&&Vx.has(t)&&n0(t,s)}function n0(e,t){const n=document.getElementById("issue-detail-view");if(!n||n.classList.contains("hidden"))return;let i=e;e==="assignee_id"&&(i="assignee"),e==="sprint_id"&&(i="sprint"),e==="issue_type"&&(i="type");const s=n.querySelector(`.property-row[data-field="${i}"]`);if(!s)return;const o=s.querySelector(".property-value");if(o){if(e==="status")o.innerHTML=`
            ${ft(t.status)}
            <span>${Re(t.status)}</span>
        `;else if(e==="priority")o.innerHTML=`
            ${kt(t.priority)}
            <span>${He(t.priority)}</span>
        `;else if(e==="issue_type")o.innerHTML=`
            <span class="issue-type-badge type-${t.issue_type||"task"}">${Ze(t.issue_type)}</span>
        `;else if(e==="assignee_id"){const a=t.assignee_id?Ft(t.assignee_id):null,r=a?Lt(a):null;o.innerHTML=r?`${vt(a,"avatar-small")}<span>${u(r)}</span>`:'<span class="text-muted">Unassigned</span>'}else if(e==="sprint_id"){const a=bk(),r=t.sprint_id&&a?a.find(l=>l.id===t.sprint_id):null;o.innerHTML=`
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
            <span>${r?u(r.name):'<span class="text-muted">No Sprint</span>'}</span>
        `}else e==="estimate"&&(o.innerHTML=`
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            <span>${In(t.estimate,t.project_id)}</span>
        `);o.classList.add("updated"),setTimeout(()=>o.classList.remove("updated"),500),o==null||o.focus()}}se({"update-issue-field":(e,t)=>{e.type==="keydown"&&e.preventDefault();const n=t.value==="__null__"?null:t.value,i=t.field;i==="estimate"?Qi(t.issueId,i,n==="null"?null:Number(n)):Qi(t.issueId,i,n)},"toggle-issue-label":(e,t,n)=>{e.type==="keydown"&&e.preventDefault(),Gx(t.issueId,t.labelId,n)},"create-label-from-dropdown":(e,t)=>{cg(t.issueId)},"toggle-create-issue-label":(e,t)=>{zx(t.labelId)},"create-label-for-create-issue":()=>{dg()},"label-create-key":(e,t)=>{e.key==="Enter"&&(e.preventDefault(),cg(t.issueId))},"create-issue-label-key":e=>{e.key==="Enter"&&(e.preventDefault(),dg())}});function Nr(e){const n=document.getElementById(e).querySelector(".multi-select-options"),i=!n.classList.contains("hidden");document.querySelectorAll(".multi-select-options").forEach(s=>{s.classList.add("hidden")}),i||(n.classList.remove("hidden"),setTimeout(()=>{document.addEventListener("click",mg)},0))}function mg(e){e.target.closest(".multi-select-dropdown")||(document.querySelectorAll(".multi-select-options").forEach(t=>{t.classList.add("hidden")}),document.removeEventListener("click",mg))}function i0(){const e=document.getElementById("filter-menu-dropdown"),t=document.getElementById("display-menu-dropdown");if(!e)return;t&&!t.classList.contains("hidden")&&t.classList.add("hidden"),!e.classList.contains("hidden")?(e.classList.add("hidden"),document.removeEventListener("click",Zi)):(e.classList.remove("hidden"),e.classList.remove("show-options"),et(),rt(rf()),setTimeout(()=>{document.addEventListener("click",Zi)},0))}function s0(){const e=document.getElementById("display-menu-dropdown"),t=document.getElementById("filter-menu-dropdown");if(!e)return;t&&!t.classList.contains("hidden")&&t.classList.add("hidden"),!e.classList.contains("hidden")?(e.classList.add("hidden"),document.removeEventListener("click",Zi)):(e.classList.remove("hidden"),m0(),setTimeout(()=>{document.addEventListener("click",Zi)},0))}function Zi(e){const t=document.getElementById("filter-menu-dropdown"),n=document.getElementById("display-menu-dropdown"),i=e.composedPath(),s=document.querySelector(".filter-menu-container"),o=document.querySelector(".display-menu-container"),a=s&&i.includes(s),r=o&&i.includes(o);!a&&!r&&(t&&t.classList.add("hidden"),n&&n.classList.add("hidden"),document.removeEventListener("click",Zi))}function Xi(){const e=document.getElementById("filter-menu-dropdown"),t=document.getElementById("display-menu-dropdown");e&&e.classList.add("hidden"),t&&t.classList.add("hidden"),document.removeEventListener("click",Zi)}function et(){const e=document.getElementById("filter-menu-categories");if(!e)return;const t=Y();e.innerHTML=Yh.map(n=>{const i=Zh(n.key),s=rf()===n.key,o=n.key==="sprint"&&!t;return`
            <div class="filter-menu-category ${s?"active":""} ${o?"disabled":""}"
                 data-action="show-filter-category" data-category="${m(n.key)}" tabindex="-1">
                <span>${n.label}</span>
                ${i>0?`<span class="filter-menu-category-count">${i}</span>`:""}
                <span class="filter-menu-category-arrow">→</span>
            </div>
        `}).join("")}function rt(e){ck(e),et();const t=document.getElementById("filter-menu-options");if(!t)return;switch(e){case"status":a0(t);break;case"priority":r0(t);break;case"type":l0(t);break;case"assignee":c0(t);break;case"sprint":d0(t);break;case"labels":u0(t);break;case"exclude_labels":p0(t);break}const n=t.querySelector(".filter-options-header");if(n){const i=document.createElement("button");i.type="button",i.className="filter-options-back",i.dataset.action="filter-menu-back",i.setAttribute("aria-label","Back to filter categories"),i.textContent="←",n.prepend(i)}}function o0(){const e=document.getElementById("filter-menu-dropdown");e&&e.classList.remove("show-options"),et()}function a0(e){const t=Ln(),n=[{value:"backlog",label:"Backlog",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-backlog"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>'},{value:"todo",label:"Todo",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-todo"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>'},{value:"in_progress",label:"In Progress",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-in-progress"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 0 12" fill="currentColor"/></svg>'},{value:"in_review",label:"In Review",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-in-review"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 6 6 6 6 0 0 1-6 6" fill="currentColor"/></svg>'},{value:"done",label:"Done",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-done"><circle cx="8" cy="8" r="6" fill="currentColor"/><path d="M5 8l2 2 4-4" stroke="var(--bg-primary)" stroke-width="1.5" fill="none"/></svg>'},{value:"canceled",label:"Canceled",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="status-canceled"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" stroke-width="1.5"/></svg>'}],i=Wi(t);let s=`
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
        `}),e.innerHTML=s}function r0(e){const t=ui(),n=[{value:"urgent",label:"Urgent",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="priority-urgent"><rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor"/><text x="8" y="11.5" text-anchor="middle" fill="var(--bg-primary)" font-size="10" font-weight="bold">!</text></svg>'},{value:"high",label:"High",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-high"><rect x="1" y="3" width="3" height="12" rx="1"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"medium",label:"Medium",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-medium"><rect x="1" y="6" width="3" height="9" rx="1" opacity="0.3"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"low",label:"Low",icon:'<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" class="priority-low"><rect x="1" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="6" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>'},{value:"no_priority",label:"No Priority",icon:'<svg width="14" height="14" viewBox="0 0 16 16" class="priority-none"><line x1="3" y1="8" x2="13" y2="8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/><line x1="3" y1="11" x2="13" y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/></svg>'}];let i=`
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
        `}),e.innerHTML=i}function l0(e){const t=document.getElementById("issue-type-filter"),n=(t==null?void 0:t.value)||"",i=[{value:"",label:"All Types"},{value:"task",label:"Task"},{value:"bug",label:"Bug"},{value:"feature",label:"Feature"},{value:"chore",label:"Chore"},{value:"docs",label:"Docs"},{value:"tech_debt",label:"Tech Debt"},{value:"refactor",label:"Refactor"},{value:"epic",label:"Epic"}];let s=`
        <div class="filter-options-header">
            <span class="filter-options-title">Type</span>
            ${n?'<button class="filter-options-clear" data-action="set-type-filter" data-value="">Clear</button>':""}
        </div>
    `;i.forEach(o=>{s+=`
            <label class="filter-option" data-action="set-type-filter" data-value="${m(o.value)}">
                <input type="radio" name="type-filter-radio" value="${o.value}" ${n===o.value?"checked":""}>
                <span class="filter-option-label">${o.label}</span>
            </label>
        `}),e.innerHTML=s}function c0(e){const t=document.getElementById("assignee-filter"),n=(t==null?void 0:t.value)||"";let i=`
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
    `;go({keepId:n||null}).forEach(({assignee:s,indent:o})=>{i+=`
            <label class="filter-option" data-action="set-assignee-filter" data-value="${m(s.id)}">
                <input type="radio" name="assignee-filter-radio" value="${m(s.id)}" ${n===s.id?"checked":""}>
                <span class="filter-option-label">${dr(s,o)}</span>
            </label>
        `}),e.innerHTML=i}function d0(e){if(!Y()){e.innerHTML=`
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
        `}),e.innerHTML=o}function u0(e){const t=pn(),n=document.getElementById("label-filter-dropdown"),i=(n==null?void 0:n.querySelectorAll('.multi-select-option input[type="checkbox"]'))||[];let s=`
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
            `}),e.innerHTML=s}function p0(e){const t=mn(),n=document.getElementById("exclude-label-filter-dropdown"),i=(n==null?void 0:n.querySelectorAll('.multi-select-option input[type="checkbox"]'))||[];let s=`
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
            `}),e.innerHTML=s}function m0(){const e=document.getElementById("display-menu-dropdown");if(!e)return;const t=document.getElementById("sort-by-select"),n=document.getElementById("group-by-select"),i=(t==null?void 0:t.value)||"created-desc",s=(n==null?void 0:n.value)||"",o=[{value:"created-desc",label:"Newest"},{value:"created-asc",label:"Oldest"},{value:"updated-desc",label:"Recently Updated"},{value:"updated-asc",label:"Least Recently Updated"},{value:"priority-asc",label:"Priority ↑"},{value:"priority-desc",label:"Priority ↓"},{value:"title-asc",label:"Title A-Z"},{value:"title-desc",label:"Title Z-A"},{value:"random",label:"Random"}],a=[{value:"",label:"No grouping"},{value:"status",label:"Status"},{value:"priority",label:"Priority"},{value:"type",label:"Type"},{value:"assignee",label:"Assignee"},{value:"sprint",label:"Sprint"}];let r=`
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
    `;e.innerHTML=r}function Fe(){const e=document.getElementById("filter-chips-row");if(!e)return;const t=[],n=Ln();if(n.length>0){const d=Wi(n),p=d==="open"?"Open":d==="closed"?"Closed":n.map(f=>Re(f)).join(", ");t.push({category:"status",label:"Status",value:p,clearAction:"clear-status-filter-new"})}const i=ui();if(i.length>0){const d=i.map(p=>He(p)).join(", ");t.push({category:"priority",label:"Priority",value:d,clearAction:"clear-priority-filter-new"})}const s=document.getElementById("issue-type-filter");if(s!=null&&s.value){const d=s.options[s.selectedIndex];t.push({category:"type",label:"Type",value:d?d.text:s.value,clearAction:"clear-type-filter"})}const o=document.getElementById("assignee-filter");if(o!=null&&o.value){let d;o.value==="me"?d="Me":o.value==="unassigned"?d="Unassigned":d=Lt(Ft(o.value))||"Unknown",t.push({category:"assignee",label:"Assignee",value:d,clearAction:"clear-assignee-filter"})}const a=document.getElementById("sprint-filter");if(a!=null&&a.value){const d=a.options[a.selectedIndex];t.push({category:"sprint",label:"Sprint",value:(d==null?void 0:d.text)||a.value,clearAction:"clear-sprint-filter"})}const r=pn();if(r.length>0){const d=document.getElementById("label-filter-dropdown"),p=r.map(f=>{var w;const h=d==null?void 0:d.querySelector(`input[value="${f}"]`),v=(w=h==null?void 0:h.closest("label"))==null?void 0:w.querySelector(".label-name");return(v==null?void 0:v.textContent)||"Label"}).join(", ");t.push({category:"labels",label:"Labels",value:p,clearAction:"clear-label-filter-new"})}const l=mn();if(l.length>0){const d=document.getElementById("exclude-label-filter-dropdown"),p=l.map(f=>{var w;const h=d==null?void 0:d.querySelector(`input[value="${f}"]`),v=(w=h==null?void 0:h.closest("label"))==null?void 0:w.querySelector(".label-name");return(v==null?void 0:v.textContent)||"Label"}).join(", ");t.push({category:"labels",label:"Excluded Labels",value:p,clearAction:"clear-exclude-label-filter-new"})}if(t.length===0){e.classList.add("hidden"),e.innerHTML="";return}e.classList.remove("hidden");let c=t.map(d=>`
        <span class="filter-chip" title="${m(d.label)}: ${m(d.value)}">
            <span class="filter-chip-label">${d.label}:</span>
            <span class="filter-chip-value">${u(d.value)}</span>
            <button class="filter-chip-remove" data-action="${d.clearAction}" title="Remove filter">×</button>
        </span>
    `).join("");t.length>1&&(c+='<button class="filter-chips-clear-all" data-action="clear-all-filters">Clear all</button>'),e.innerHTML=c}function Ue(){const e=document.getElementById("filter-count-badge");if(!e)return;const t=qd();t===0?e.classList.add("hidden"):(e.textContent=t,e.classList.remove("hidden"))}async function fg(){const e=document.getElementById("sprint-filter");if(!e)return!0;const t=Y();if(!t)return e.innerHTML='<option value="">All Sprints</option>',e.value="",Ud(null),!0;let n=`
        <option value="">All Sprints</option>
        <option value="no_sprint">No Sprint</option>
    `,i=!1;try{const o=await g.getSprints(t),a=o.find(r=>r.status==="active");a&&(n+=`<option value="current">Current Sprint (${u(a.name)})</option>`),Bh(t,a==null?void 0:a.id),Ud(a||null),o.forEach(r=>{const l=r.status==="active"?" (Active)":r.status==="completed"?" (Done)":"";n+=`<option value="${r.id}">${u(r.name)}${l}</option>`}),i=!0}catch(o){console.error("Failed to load sprints:",o)}const s=e.value;return e.innerHTML=n,s&&Array.from(e.options).some(a=>a.value===s)&&(e.value=s),i}function Ud(e){const t=document.getElementById("sprint-budget-bar");if(!t)return;if(!e){t.classList.add("hidden");return}const n=e.points_spent||0,i=e.budget;if(i==null){t.classList.remove("hidden","arrears"),t.innerHTML=`
            <span class="budget-label">${u(e.name)}</span>
            <span class="budget-text">${n} points spent (no budget)</span>
        `;return}const s=i>0?Math.min(n/i*100,100):0,o=n>i,a=s>=80&&!o,r=o?"budget-over":a?"budget-warning":"";t.classList.remove("hidden"),t.classList.toggle("arrears",o),t.innerHTML=`
        <span class="budget-label">${u(e.name)}</span>
        <div class="budget-progress">
            <div class="budget-progress-fill ${r}" style="width: ${s}%"></div>
        </div>
        <span class="budget-text">${n} / ${i} points</span>
        ${o?'<span class="arrears-badge">In Arrears</span>':""}
    `}function f0(){const e=document.getElementById("issues-list");e.innerHTML=Array(5).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge"></div>
                </div>
            </div>
        </div>
    `).join("")}let hg=!1;bt(e=>{if(e!=="currentProject"||C()!=="issues"||hg)return;const t=document.getElementById("sprint-filter");t&&(t.value=""),Promise.all([fg(),eg()]).then(()=>{const n=document.getElementById("label-filter-dropdown");n==null||n.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=!1});const i=document.getElementById("exclude-label-filter-dropdown");i==null||i.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=!1}),Do(),Mo(),mt(),Fe(),Ue()}).catch(n=>{console.error("Failed to update filters on project switch:",n),mt(),Fe(),Ue()})});function h0(){qx(e=>{hg=e})}function Or(){Xh(),mt(),Fe(),Ue()}function Hr(){const e=document.getElementById("status-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),Or()}function Gd(){Jh(),mt(),Fe(),Ue()}function zd(){const e=document.getElementById("priority-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),Gd()}function Vd(){Do(),mt(),Fe(),Ue()}function Fr(){const e=document.getElementById("label-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),Vd()}function Kd(){Mo(),mt(),Fe(),Ue()}function Ur(){const e=document.getElementById("exclude-label-filter-dropdown");e==null||e.querySelectorAll('input[type="checkbox"]').forEach(t=>t.checked=!1),Kd()}function g0(e){return e.replace(/\\/g,"\\\\").replace(/"/g,'\\"')}function gg(e,t){if(e.length===0)return[];const n=document.getElementById(t);return e.map(i=>{var s,o,a;return(a=(o=(s=n==null?void 0:n.querySelector(`input[value="${g0(i)}"]`))==null?void 0:s.closest("label"))==null?void 0:o.querySelector(".label-name"))==null?void 0:a.textContent}).filter(Boolean)}let Ro=0;function jo(e){const t=document.getElementById("issues-hidden-closed-hint");if(t){if(!e){t.classList.add("hidden"),t.innerHTML="";return}t.innerHTML=`<span>${e} closed match${e===1?"":"es"} hidden by the Open filter</span> · <button type="button" class="btn-link" data-action="show-all-statuses">Show all statuses</button>`,t.classList.remove("hidden")}}function vg(){var t,n,i,s,o,a;const e=new URLSearchParams(window.location.search);return JSON.stringify({team:((t=A())==null?void 0:t.id)||"",project:Y()||"",status:[...Ln()].sort(),priority:[...ui()].sort(),assignee:((n=document.getElementById("assignee-filter"))==null?void 0:n.value)||"",type:((i=document.getElementById("issue-type-filter"))==null?void 0:i.value)||"",sort:((s=document.getElementById("sort-by-select"))==null?void 0:s.value)||"",sprint:e.get("sprint")||"",label:e.getAll("label").sort(),excludeLabel:e.getAll("exclude_label").sort(),search:((a=(o=document.getElementById("issue-search"))==null?void 0:o.value)==null?void 0:a.trim())||""})}let Cn=null;function v0(){document.querySelectorAll("#issues-list .keyboard-selected").forEach(e=>e.classList.remove("keyboard-selected"))}function Ji(e){var t;(t=document.getElementById("issues-list"))==null||t.classList.toggle("is-refreshing",!!e)}function bg(e,t){Ji(!1),fr(e),ot(t),C()==="issues"&&Nt(t),$t(),Cn=e,jo(__(e).hiddenClosed||0)}function b0(e,t,{loading:n}){fr(null),ot(t),C()==="issues"&&Nt(t),$t(),Ji(n),Cn=e,jo(0)}function yg(){fr(null),Cn=null,Ji(!1),f0(),jo(0)}function y0(){const e=document.getElementById("issues-list");jo(0),e!=null&&e.querySelector(".issue-row")?Ji(!0):yg()}function w0(){const e=L_(vg()),t=e?Kf(e):null;return t?(Xn(-1),bg(e,t),!0):(yg(),!1)}function $0(e,t,n,i=()=>!0){if(!Array.isArray(t))return t;const s=new Map(e.map(c=>[c.id,c])),o=new Set(t.map(c=>c.id)),a=new Set(t.filter(c=>!n.has(c.id)).map(c=>c.title)),r=e.filter(c=>!n.has(c.id)&&!o.has(c.id)&&!(c._isOptimistic&&a.has(c.title))&&(c._isOptimistic||i(c))),l=[];for(const c of t){const d=s.get(c.id);if(!d&&n.has(c.id))continue;const p=d&&Wf(d.updated_at,c.updated_at)?d:c;l.push(Kx(p))}return r.length?[...r,...l]:l}async function Vt(){var y,k,$,_,S,q,U;Xn(-1),v0();const e=++Ro;if(!A())return;const t=Y()||"",n=Ln(),i=ui(),s=(y=document.getElementById("assignee-filter"))==null?void 0:y.value,o=($=(k=document.getElementById("issue-search"))==null?void 0:k.value)==null?void 0:$.trim();if(!t&&le().length===0){Cn=null,document.getElementById("issues-list").innerHTML=X({icon:W.projects,heading:"No projects yet",description:"Create a project first to add issues",cta:{label:"Create project",action:"showCreateProjectModal"}});return}const a=vg(),r={limit:1e3},l=((_=document.getElementById("sort-by-select"))==null?void 0:_.value)||"created-desc",[c,d]=l.includes("-")?l.split("-"):[l,null];r.sort_by=c,d&&(r.order=d),n.length>0&&(r.status=n),i.length>0&&(r.priority=i),s&&(s==="me"?r.assignee_id=(S=te())==null?void 0:S.id:r.assignee_id=s);const p=(q=document.getElementById("sprint-filter"))==null?void 0:q.value;if(p)if(p==="current"){if(t){const P=ux(t);if(P!==void 0)P&&(r.sprint_id=P);else try{const Z=(await g.getSprints(t)).find(T=>T.status==="active");Bh(t,Z==null?void 0:Z.id),Z&&(r.sprint_id=Z.id)}catch(ee){console.error("Failed to resolve current sprint:",ee)}}}else r.sprint_id=p;const f=(U=document.getElementById("issue-type-filter"))==null?void 0:U.value;f&&(r.issue_type=f),o&&o.length>=1?r.search=o:r.fields="list";let h=!1,v=!1,w=null;try{const P=gg(pn(),"label-filter-dropdown");P.length>0&&(r.label=P,r.label_match="any");const ee=gg(mn(),"exclude-label-filter-dropdown");ee.length>0&&(r.exclude_label=ee),t&&(r.project_id=t);const Z=t||`team:${A().id}`;w=zf({...r,scope:Z});const T=Kf(w);if(T)h=!0,Cn===w&&T_()===w&&Xf(ie(),T)||bg(w,T);else{const de=R_({...r,scope:Z});de&&(de.complete||de.rows.length>0)?(v=!0,b0(w,de.rows,{loading:!de.complete})):y0()}const G=de=>t?g.getIssues(de):le().length>0?g.getTeamIssues(A().id,de):Promise.resolve(void 0),x=r.search&&Wi(n)==="open"?G({...r,status:Pd}).then(de=>Array.isArray(de)?de.length:0).catch(de=>(console.error("Failed to count closed search matches:",de),0)):Promise.resolve(0),M=new Set(ie().map(de=>de.id)),R=await G(r);if(Yf(w,R),e!==Ro)return;Qf(a,w);const fe=(h||v)&&Cn===w,nt=fe?$0(ie(),R,M,th(r)):R,it=fe&&Xf(ie(),nt);fr(w),ot(nt),C()==="issues"&&Nt(Array.isArray(nt)?nt.filter(de=>!de._isOptimistic):nt);const It=[...new Set(nt.map(de=>de.project_id).filter(Boolean))],wn=Object.keys(Cr()).length;if(await Ch(It),e!==Ro)return;const Xt=Object.keys(Cr()).length!==wn;(!it||Xt)&&$t(),Cn=w,Ji(!1);const ue=await x;if(x_(w,{hiddenClosed:ue}),e!==Ro)return;jo(ue)}catch(P){if(e!==Ro)return;Ji(!1);const ee=(P==null?void 0:P.status)===403||(P==null?void 0:P.status)===404;if(h&&!ee){I("refresh issues",P);return}ee&&w&&I_(w),Cn=null;const Z=document.getElementById("issues-list");Z&&(Z.innerHTML=X({icon:W.issues,heading:"Failed to load issues",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-issues"},variant:"error"})),I("load issues",P)}}function k0(){clearTimeout(fk()),hk(setTimeout(()=>{Vt()},300))}function mt(){Nd(),Vt()}async function wg(){if(Nd(),jr()==="sprint"){const e=ie(),t=[...new Set(e.map(n=>n.project_id))];await Ch(t)}$t()}function _0(){Fe(),Ue()}let $g=0;function E0(e,t){return e.length===t.length&&e.every(n=>t.includes(n))}function kg(e,t,n){var s;const i=new Set([...((s=document.getElementById(e))==null?void 0:s.querySelectorAll('input[type="checkbox"]'))||[]].map(o=>o.value));return!E0(t.filter(o=>i.has(o)),n)}function _g(e,t){const n=document.getElementById(e);n==null||n.querySelectorAll('input[type="checkbox"]').forEach(i=>{i.checked=t.includes(i.value)})}function x0(){var $;h0(),w0(),_0();const e=new URLSearchParams(window.location.search),t=e.getAll("label"),n=e.getAll("exclude_label"),i=e.get("sprint"),s=e.get("assignee"),o=()=>{var _;return((_=document.getElementById("sprint-filter"))==null?void 0:_.value)||""},a=()=>{var _;return((_=document.getElementById("assignee-filter"))==null?void 0:_.value)||""},r=pn(),l=mn(),c=o(),d=a(),p=($=A())==null?void 0:$.id,f=Y(),h=++$g,v=()=>{var _;return h===$g&&C()==="issues"&&((_=A())==null?void 0:_.id)===p&&Y()===f},w=t.length>0||n.length>0||!!i||!!c||r.length>0||l.length>0;w||Vt();const y=eg().then(_=>(v()&&(t.length>0&&!kg("label-filter-dropdown",r,pn())&&(_g("label-filter-dropdown",t),Do()),n.length>0&&!kg("exclude-label-filter-dropdown",l,mn())&&(_g("exclude-label-filter-dropdown",n),Mo())),_)),k=fg().then(_=>{if(v()&&i&&o()===c){const S=document.getElementById("sprint-filter");S&&(S.value=i)}return _});return Promise.allSettled([y,k]).then(([_,S])=>{if(_.status==="rejected"&&console.error("Failed to populate label filter:",_.reason),S.status==="rejected"&&console.error("Failed to update sprint filter:",S.reason),!v())return;Fe(),Ue();const q=_.status==="fulfilled"&&_.value===!0,U=S.status==="fulfilled"&&S.value===!0,P=new URLSearchParams(Pm(p)||"").get("sprint"),ee=!!(i||c||P),Z=!!i&&o()!==i&&o()===c,T=!!s&&a()!==s&&a()===d;window.location.pathname==="/issues"&&q&&(U||!ee)&&!Z&&!T&&Nd(),w&&Vt()})}function I0(e){const t=e==="open"?ro:e==="closed"?Pd:[],n=document.getElementById("status-filter-dropdown");if(!n)return;n.querySelectorAll('input[type="checkbox"]').forEach(s=>{s.checked=t.includes(s.value)}),Or(),et(),rt("status")}function S0(e,t){const n=document.getElementById("status-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,Or()),et(),rt("status")}function T0(){Hr(),et(),rt("status"),Fe(),Ue()}function L0(e,t){const n=document.getElementById("priority-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,Gd()),et(),rt("priority")}function A0(){zd(),et(),rt("priority"),Fe(),Ue()}function Eg(e){const t=document.getElementById("issue-type-filter");t&&(t.value=e,mt()),et(),rt("type"),Fe(),Ue(),Xi()}function C0(){Eg("")}function xg(e){const t=document.getElementById("assignee-filter");t&&(t.value=e,mt()),et(),rt("assignee"),Fe(),Ue(),Xi()}function B0(){xg("")}function Ig(e){const t=document.getElementById("sprint-filter");t&&(t.value=e,mt()),et(),rt("sprint"),Fe(),Ue(),Xi()}function D0(){Ig("")}function M0(e,t){const n=document.getElementById("label-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,Vd()),et(),rt("labels")}function R0(){Fr(),et(),rt("labels"),Fe(),Ue()}function j0(e,t){const n=document.getElementById("exclude-label-filter-dropdown"),i=n==null?void 0:n.querySelector(`input[value="${e}"]`),s=(t==null?void 0:t.target)||document.querySelector(`#filter-menu-options input[value="${e}"]`);i&&s&&(i.checked=s.checked,Kd()),et(),rt("exclude_labels")}function P0(){Ur(),et(),rt("exclude_labels"),Fe(),Ue()}function q0(e){const t=document.getElementById("sort-by-select");t&&(t.value=e,Vt()),Xi()}function N0(e){const t=document.getElementById("group-by-select");t&&(t.value=e,wg()),Xi()}function O0(){Hr(),zd();const e=document.getElementById("issue-type-filter");e&&(e.value="");const t=document.getElementById("assignee-filter");t&&(t.value="");const n=document.getElementById("sprint-filter");n&&(n.value="");const i=document.getElementById("issue-search");i&&(i.value=""),Fr(),Ur(),mt(),Fe(),Ue()}se({"update-label-filter":()=>Vd(),"clear-label-filter":()=>Fr(),"update-exclude-label-filter":()=>Kd(),"clear-exclude-label-filter":()=>Ur(),"show-filter-category":(e,t)=>{var n,i;rt(t.category),(n=document.getElementById("filter-menu-dropdown"))==null||n.classList.add("show-options"),(i=document.querySelector("#filter-menu-options .filter-options-back"))==null||i.focus()},"filter-menu-back":()=>{o0();const e=document.getElementById("filter-menu-categories"),t=(e==null?void 0:e.querySelector(".filter-menu-category.active"))||(e==null?void 0:e.querySelector(".filter-menu-category"));t==null||t.focus()},"clear-status-filter-new":()=>T0(),"set-status-preset":(e,t)=>I0(t.value),"show-all-statuses":()=>Hr(),"toggle-status-option":(e,t)=>S0(t.filterValue,e),"clear-priority-filter-new":()=>A0(),"toggle-priority-option":(e,t)=>L0(t.filterValue,e),"set-type-filter":(e,t)=>Eg(t.value),"clear-type-filter":()=>C0(),"set-assignee-filter":(e,t)=>xg(t.value),"clear-assignee-filter":()=>B0(),"set-sprint-filter":(e,t)=>Ig(t.value),"clear-sprint-filter":()=>D0(),"clear-label-filter-new":()=>R0(),"toggle-label-option":(e,t)=>M0(t.filterValue,e),"clear-exclude-label-filter-new":()=>P0(),"toggle-exclude-label-option":(e,t)=>j0(t.filterValue,e),"set-sort":(e,t)=>q0(t.value),"set-group-by":(e,t)=>N0(t.value),"clear-all-filters":()=>O0(),"retry-load-issues":()=>Vt()});const Sg=["task","bug","feature","chore","docs","tech_debt","refactor","epic"];function Bn(e){return e.reduce((t,n)=>t+(n.estimate||0),0)}function es(e){const t=Bn(e);return`<div class="issue-list-summary">${e.length} issues · ${t}pt</div>`}const H0=60,F0=150;let tt=[],Po=1/0,Dn=null,Gr=null,qo=null;const zr=new Map;let ts=null,Vr=[],No=null;const Tg=e=>{var t;return`${((t=te())==null?void 0:t.id)??""}|${e}`},U0=24;function G0(){const e=typeof window.scrollY=="number"?window.scrollY:0,t=window.innerHeight||0;return Math.max(H0,Math.ceil((e+2*t)/U0))}function Mn(e,t){if(e!==null&&(ts!=null&&ts.has(String(e))))return Vr.push({groupKey:e,ids:t.map(i=>i.id)}),"";const n=t.slice(0,Math.max(0,Po));return Po-=n.length,n.length<t.length&&tt.push({groupKey:e,ids:t.slice(n.length).map(i=>i.id)}),n.map(i=>mi(i)).join("")}function Lg(e,t){if(t===null)return e;const n=Array.prototype.find.call(e.querySelectorAll(".issue-group"),i=>i.dataset.group===String(t));return(n==null?void 0:n.querySelector(".issue-group-content"))||null}function Ag(){clearTimeout(Dn),Dn=null,Yd++,tt=[],Gr=null,No=null,qo=null}function Wd(e=1/0){if(tt.length===0)return;const t=document.getElementById("issues-list");if(!t||!(qo!=null&&qo.isConnected)){Ag();return}const n=new Map(ie().map(s=>[s.id,s]));let i=e;for(;tt.length>0&&i>0;){const s=tt[0],o=s.ids.slice(0,i),a=Lg(t,s.groupKey),r=o.map(l=>n.get(l)).filter(Boolean).map(l=>mi(l)).join("");a==null||a.insertAdjacentHTML("beforeend",r),i-=o.length,o.length===s.ids.length?tt.shift():s.ids=s.ids.slice(o.length)}if(No){const s=No;Kr(t,s.issueId)&&(No=null,Rg(t,s))}if(tt.length===0){clearTimeout(Dn),Dn=null;const s=Gr;Gr=null,s&&!t.querySelector(".issue-row.keyboard-selected")&&Cg(s)}}const z0=e=>typeof requestAnimationFrame=="function"?requestAnimationFrame(()=>{Dn=setTimeout(e,0)}):Dn=setTimeout(e,16);let Yd=0;function V0(){if(clearTimeout(Dn),tt.length===0)return;const e=++Yd;z0(function t(){e===Yd&&(Wd(F0),tt.length>0&&(Dn=setTimeout(t,0)))})}function $t(){var d,p;const e=document.getElementById("issues-list");if(!e)return;const t=e.querySelector(".issue-row.keyboard-selected"),n=t==null?void 0:t.dataset.issueId,i=nI(e),s=f=>{var h;return((h=f==null?void 0:f.closest(".issue-group"))==null?void 0:h.dataset.group)??null},o=[[n,s(t)],[i==null?void 0:i.issueId,s(i==null?void 0:i.row)]];e.classList.add("issue-list-linear"),Ag(),Po=G0();const a=ie();if(a.length===0){const f=(p=(d=document.getElementById("issue-search"))==null?void 0:d.value)==null?void 0:p.trim(),h=qd()>0,v=f&&f.length>=2;if(h||v){const w=qd(),y=[];v&&y.push(`search "${f}"`),h&&y.push(`${w} active filter${w>1?"s":""}`),e.innerHTML=X({icon:W.issues,heading:"No matching issues",description:`No issues match your ${y.join(" and ")}`,cta:{label:"Clear all",action:"clear-all-filters"}})}else e.innerHTML=X({icon:W.issues,heading:"No issues found",description:"Create your first issue to get started",cta:{label:"Create issue",action:"showCreateIssueModal"}});Xn(-1),Po=1/0;return}const r=jr();ts=zr.get(Tg(r))||null,Vr=[],r==="status"?K0(e,a):r==="priority"?W0(e,a):r==="type"?Y0(e,a):r==="assignee"?Q0(e,a):r==="sprint"?Z0(e,a):e.innerHTML=es(a)+Mn(null,a),Po=1/0,qo=e.firstElementChild,tt.push(...Vr),Vr=[];const l=ts;ts=null,l!=null&&l.size&&(e.querySelectorAll(".issue-group").forEach(f=>{l.has(f.dataset.group)&&Dg(f,!0)}),o.forEach(([f,h])=>{f&&tI(f,e,h)})),i&&(Kr(e,i.issueId)?Rg(e,i):tt.length>0&&(No=i));const c=!!n&&Array.prototype.some.call(e.querySelectorAll(".issue-row"),f=>f.dataset.issueId===n);n&&tt.length>0&&!c?Gr=n:Cg(n),V0()}function Cg(e){const t=lf();if(t<0)return;const n=document.querySelectorAll(Ja);if(n.length===0){Xn(-1);return}let i=e?Array.prototype.findIndex.call(n,s=>s.dataset.issueId===e):-1;i<0&&(i=Math.min(t,n.length-1)),Xn(i),n[i].classList.add("keyboard-selected")}function K0(e,t){const n={};Pc.forEach(s=>n[s]=[]),t.forEach(s=>{n[s.status]&&n[s.status].push(s)});let i=es(t);Pc.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${ft(s)}</span>
                    <span class="group-title">${Re(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${Bn(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Mn(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function W0(e,t){const n={};mf.forEach(s=>n[s]=[]),t.forEach(s=>{n[s.priority]&&n[s.priority].push(s)});let i=es(t);mf.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon">${kt(s)}</span>
                    <span class="group-title">${He(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${Bn(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Mn(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function Y0(e,t){const n={};Sg.forEach(s=>n[s]=[]),t.forEach(s=>{const o=s.issue_type||"task";n[o]&&n[o].push(s)});let i=es(t);Sg.forEach(s=>{const o=n[s];o.length!==0&&(i+=`
            <div class="issue-group" data-group="${s}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${s}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon"><span class="issue-type-badge type-${s}">${Ze(s)}</span></span>
                    <span class="group-title">${Ze(s)}</span>
                    <span class="group-count">${o.length}</span>
                    <span class="group-points">${Bn(o)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Mn(s,o)}
                </div>
            </div>
        `)}),e.innerHTML=i}function Q0(e,t){const n={},i="__unassigned__";n[i]=[];const s=go({includeIdle:!0});s.forEach(({assignee:a})=>{n[a.id]=[]}),t.forEach(a=>{a.assignee_id&&n[a.assignee_id]?n[a.assignee_id].push(a):n[i].push(a)});let o=es(t);n[i].length>0&&(o+=`
            <div class="issue-group" data-group="${i}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${i}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg></span>
                    <span class="group-title">Unassigned</span>
                    <span class="group-count">${n[i].length}</span>
                    <span class="group-points">${Bn(n[i])}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Mn(i,n[i])}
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
                    <span class="group-points">${Bn(r)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Mn(a.id,r)}
                </div>
            </div>
        `}),e.innerHTML=o}function Z0(e,t){const n="__no_sprint__",i={};i[n]=[];const s=[];t.forEach(l=>{l.sprint_id?(i[l.sprint_id]||(i[l.sprint_id]=[],s.push(l.sprint_id)),i[l.sprint_id].push(l)):i[n].push(l)});const o={active:0,planned:1,completed:2},a=Cr();s.sort((l,c)=>{const d=a[l],p=a[c],f=d?o[d.status]??3:3,h=p?o[p.status]??3:3;return f-h});let r=es(t);s.forEach(l=>{const c=i[l];if(c.length===0)return;const d=a[l],p=d?d.name:l,f=d?d.status==="active"?" (Active)":d.status==="completed"?" (Done)":"":"",h=l.replace(/[^a-zA-Z0-9_-]/g,"_");r+=`
            <div class="issue-group" data-group="${h}">
                <div class="issue-group-header" role="button" tabindex="0" aria-expanded="true" data-action="toggle-group" data-group="${h}">
                    <svg class="group-toggle-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 6l4 4 4-4"/>
                    </svg>
                    <span class="group-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg></span>
                    <span class="group-title">${u(p)}${f}</span>
                    <span class="group-count">${c.length}</span>
                    <span class="group-points">${Bn(c)}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Mn(h,c)}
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
                    <span class="group-points">${Bn(i[n])}pt</span>
                </div>
                <div class="issue-group-content">
                    ${Mn(n,i[n])}
                </div>
            </div>
        `),e.innerHTML=r}function Bg(e,t){return Array.prototype.find.call(e.querySelectorAll(".issue-group"),n=>n.dataset.group===String(t))||null}function Kr(e,t){return Array.prototype.find.call(e.querySelectorAll(".issue-row"),n=>n.dataset.issueId===t)||null}function X0(e,t){const n=Lg(e,t);if(!n)return;const i=new Map(ie().map(s=>[s.id,s]));tt=tt.filter(s=>{if(String(s.groupKey)!==String(t))return!0;const o=s.ids.map(a=>i.get(a)).filter(Boolean).map(a=>mi(a)).join("");return n.insertAdjacentHTML("beforeend",o),!1})}function Dg(e,t){var n;e.classList.toggle("collapsed",t),(n=e.querySelector(".issue-group-header"))==null||n.setAttribute("aria-expanded",String(!t))}function J0(e,t){const n=Array.from(document.querySelectorAll(Ja)),i=e.querySelector(".issue-row.keyboard-selected");if(!i)return;let s=n.indexOf(i);s<0&&(i.classList.remove("keyboard-selected"),s=n.findIndex(o=>t.compareDocumentPosition(o)&Node.DOCUMENT_POSITION_FOLLOWING&&!t.contains(o)),s<0&&(s=n.length-1),s>=0&&n[s].classList.add("keyboard-selected")),Xn(s)}function Mg(e,t,n){Dg(t,n);const i=Tg(jr());zr.has(i)||zr.set(i,new Set);const s=zr.get(i);n?s.add(t.dataset.group):(s.delete(t.dataset.group),X0(e,t.dataset.group)),J0(e,t)}function eI(e){const t=document.getElementById("issues-list"),n=t&&Bg(t,e);n&&Mg(t,n,!n.classList.contains("collapsed"))}function tI(e,t=document.getElementById("issues-list"),n=void 0){var o;if(!e||!t)return;const i=tt.find(a=>a.ids.includes(e)),s=i?i.groupKey===null?null:Bg(t,i.groupKey):(o=Kr(t,e))==null?void 0:o.closest(".issue-group");s!=null&&s.classList.contains("collapsed")&&(n!==void 0&&s.dataset.group===n||Mg(t,s,!1))}function nI(e){var i;const t=document.activeElement;if(!t||t===e||!e.contains(t))return null;const n=t.closest(".issue-row");return n!=null&&n.dataset.issueId?{issueId:n.dataset.issueId,row:n,dropdownType:((i=t.dataset)==null?void 0:i.dropdownType)||null,isTitle:t.classList.contains("issue-title")}:null}function Rg(e,{issueId:t,dropdownType:n,isTitle:i}){if(e.contains(document.activeElement))return;const s=Kr(e,t);if(!s)return;const o=n?s.querySelector(`[data-dropdown-type="${n}"]`):i?s.querySelector(".issue-title"):s.querySelector("a[href], button");o==null||o.focus({preventScroll:!0})}function jg(e,t){if(!e)return"";if(!t)return u(e);const n=e.toLowerCase().indexOf(t.toLowerCase());if(n===-1)return u(e);const i=e.slice(0,n),s=e.slice(n,n+t.length),o=e.slice(n+t.length);return`${u(i)}<mark class="search-match">${u(s)}</mark>${u(o)}`}function iI(e,t,n=40){if(!e||!t)return null;const i=e.toLowerCase().indexOf(t.toLowerCase());if(i===-1)return null;const s=Math.max(0,i-n),o=Math.min(e.length,i+t.length+n),a=e.slice(s,o),r=jg(a,t);return`${s>0?"…":""}${r}${o<e.length?"…":""}`}const sI=new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric"});function mi(e){var f,h,v;const t=e.assignee_id?Ft(e.assignee_id):null,n=t?Lt(t):null,i=new Date(e.created_at),s=Number.isNaN(i.getTime())?"":sI.format(i),o=e.estimate!=null?In(e.estimate,e.project_id):"",a=or(e.estimate,e.project_id),r=e.sprint_id?Cr()[e.sprint_id]:null,l=r?r.name:null,c=(h=(f=document.getElementById("issue-search"))==null?void 0:f.value)==null?void 0:h.trim(),d=!!c&&((v=e.title)==null?void 0:v.toLowerCase().includes(c.toLowerCase())),p=c&&!d?iI(e.description,c):null;return`
        <div class="issue-row" data-issue-id="${m(e.id)}" data-status="${e.status}" data-priority="${e.priority}" data-issue-type="${e.issue_type||"task"}" data-project-id="${m(e.project_id)}">
            <div class="issue-row-left">
                <button class="issue-icon-btn priority-btn" data-action="show-inline-dropdown" data-dropdown-type="priority" data-issue-id="${m(e.id)}" title="Priority: ${He(e.priority)}">
                    ${kt(e.priority)}
                </button>
                <button class="issue-icon-btn status-btn" data-action="show-inline-dropdown" data-dropdown-type="status" data-issue-id="${m(e.id)}" title="Status: ${Re(e.status)}">
                    ${ft(e.status)}
                </button>
                <span class="issue-identifier">${e.identifier}</span>
                <span class="issue-type-badge type-${e.issue_type||"task"}">${Ze(e.issue_type)}</span>
                <a class="issue-title" href="/issue/${encodeURIComponent(e.identifier)}" data-action="navigate-issue" data-issue-id="${m(e.id)}">${jg(e.title,c)}${p?` <span class="issue-search-snippet" title="Matched in description">— ${p}</span>`:""}</a>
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
    `}function kt(e){const t={urgent:'<svg width="16" height="16" viewBox="0 0 16 16" class="priority-urgent"><rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor"/><text x="8" y="11.5" text-anchor="middle" fill="var(--bg-primary)" font-size="10" font-weight="bold">!</text></svg>',high:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-high"><rect x="1" y="3" width="3" height="12" rx="1"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',medium:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-medium"><rect x="1" y="6" width="3" height="9" rx="1" opacity="0.3"/><rect x="6" y="6" width="3" height="9" rx="1"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',low:'<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="priority-low"><rect x="1" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="6" y="9" width="3" height="6" rx="1" opacity="0.3"/><rect x="11" y="9" width="3" height="6" rx="1"/></svg>',no_priority:'<svg width="16" height="16" viewBox="0 0 16 16" class="priority-none"><line x1="3" y1="8" x2="13" y2="8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/><line x1="3" y1="11" x2="13" y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.4"/></svg>'};return t[e]||t.no_priority}function ft(e){const t={backlog:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-backlog"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>',todo:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-todo"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',in_progress:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-progress"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 0 12" fill="currentColor"/></svg>',in_review:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-in-review"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2a6 6 0 0 1 6 6 6 6 0 0 1-6 6" fill="currentColor"/></svg>',done:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-done"><circle cx="8" cy="8" r="6" fill="currentColor"/><path d="M5 8l2 2 4-4" stroke="var(--bg-primary)" stroke-width="1.5" fill="none"/></svg>',canceled:'<svg width="16" height="16" viewBox="0 0 16 16" class="status-canceled"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" stroke-width="1.5"/></svg>'};return t[e]||t.backlog}se({"toggle-group":(e,t)=>{if((e==null?void 0:e.type)==="keydown"){if(e.repeat)return;e.preventDefault()}eI(t.group)},"show-inline-dropdown":(e,t,n)=>{Od(e,t.dropdownType,t.issueId,n)},"navigate-issue":(e,t)=>{e.metaKey||e.ctrlKey||e.shiftKey||e.button===1||(e.preventDefault(),ve(t.issueId))}});const Oo=new Set(["image/png","image/jpeg","image/gif","image/webp"]),Qd={file:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',clip:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',remove:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>'},Ho=new Map,Rn=new Map;function Zd(e){for(const t of e||[])t&&Xs.test(t.id)&&Ho.set(t.id,t)}function Fo(e){return String(e||"").split(";")[0].trim().toLowerCase()}function Pg(e){let t=Rn.get(e);return t||(t={promise:null,url:null,type:null},Rn.set(e,t),t.promise=g.fetchAttachmentContent(e).then(n=>(t.type=Fo(n.type),Rn.get(e)===t&&Oo.has(t.type)&&(t.url=URL.createObjectURL(n)),t)),t.promise.catch(()=>{Rn.get(e)===t&&Rn.delete(e)})),t.promise}function oI(e){const t=Rn.get(e);t!=null&&t.url&&URL.revokeObjectURL(t.url),Rn.delete(e)}function qg(){for(const e of[...Rn.keys()])document.querySelector(`img[data-attachment-id="${e}"]`)||oI(e)}function aI(e){return`/api/attachments/${e}/content`}function Ng(e,t){const n=document.createElement("a");return n.className="attachment-link",n.href=aI(e),n.setAttribute("data-action","open-attachment"),n.setAttribute("data-attachment-ref",e),t&&n.setAttribute("data-filename",t),n.innerHTML=Qd.clip,n.append(` ${t||"Download attachment"}`),n}function rI(e,t){const n=document.createElement("span");n.className="attachment-unavailable";const i=(e==null?void 0:e.status)===410?"file no longer stored":(e==null?void 0:e.status)===404?"not found":"could not be loaded";return n.textContent=`${t||"Attachment"}: ${i}`,n}function Wr(e=document){var n;const t=e.querySelectorAll("img[data-attachment-id]:not([data-attachment-state])");for(const i of t){const s=i.getAttribute("data-attachment-id");if(!Xs.test(s)){i.setAttribute("data-attachment-state","invalid");continue}const o=i.getAttribute("alt")||((n=Ho.get(s))==null?void 0:n.filename)||"",a=Ho.get(s);if(a&&!Oo.has(Fo(a.content_type))){i.replaceWith(Ng(s,a.filename||o));continue}i.setAttribute("data-attachment-state","loading"),Pg(s).then(r=>{r.url?(i.src=r.url,i.setAttribute("data-attachment-state","loaded")):i.isConnected&&i.replaceWith(Ng(s,o))},r=>{i.setAttribute("data-attachment-state","failed"),i.isConnected&&!i.closest(".attachment-thumb")&&i.replaceWith(rI(r,o))}).finally(Jd)}}let Xd=!1;function Jd(){Xd||(Xd=!0,queueMicrotask(()=>{Xd=!1,!(typeof document>"u")&&(Wr(document),qg())}))}let eu=null;function lI(){eu||typeof MutationObserver>"u"||!document.body||(eu=new MutationObserver(Jd),eu.observe(document.body,{childList:!0,subtree:!0}),document.addEventListener("auxclick",II),Jd())}async function Og(e,t){try{const n=await g.fetchAttachmentContent(e),i=URL.createObjectURL(n),s=document.createElement("a");s.href=i,s.download=t||"attachment",s.rel="noopener",s.style.display="none",document.body.appendChild(s),s.click(),s.remove(),setTimeout(()=>URL.revokeObjectURL(i),1e4)}catch(n){I("download attachment",n)}}let jn=null;function cI(){jn==null||jn.disconnect(),jn=null;const e=document.getElementById("modal-overlay");!e||typeof MutationObserver>"u"||(jn=new MutationObserver(()=>{var t;e.classList.contains("hidden")&&(jn.disconnect(),jn=null,(t=document.querySelector("#modal-content .attachment-viewer"))==null||t.remove(),qg())}),jn.observe(e,{attributes:!0,attributeFilter:["class"]}))}function dI(e,t){var n,i;document.getElementById("modal-title").textContent=t||"Attachment",document.getElementById("modal-content").innerHTML=`
        <figure class="attachment-viewer">
            <img data-attachment-id="${m(e)}" alt="${m(t||"")}">
            <figcaption class="attachment-viewer-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-action="download-attachment" data-attachment-id="${m(e)}" data-filename="${m(t||"")}">Download</button>
            </figcaption>
        </figure>`,(n=document.querySelector(".modal"))==null||n.classList.add("modal-wide"),z(),cI(),(i=document.querySelector("#modal-content .attachment-viewer-actions button"))==null||i.focus(),Wr(document.getElementById("modal-content"))}async function uI(e,{filename:t="",contentType:n=""}={}){if(!Xs.test(e||""))return;const i=Ho.get(e),s=t||(i==null?void 0:i.filename)||"";let o=Fo(n||(i==null?void 0:i.content_type));if(!o)try{o=(await Pg(e)).type}catch(a){I("open attachment",a);return}Oo.has(o)?dI(e,s):Og(e,s)}let oe=null;function tu(e){const t=Number(e)||0;return t<1024?`${t} B`:t<1024*1024?`${(t/1024).toFixed(t<10*1024?1:0)} KB`:`${(t/(1024*1024)).toFixed(1)} MB`}function pI(e,{userId:t,isAdmin:n}){return n!==!1||!!t&&e.uploader_id===t}function mI(e,t){const n=Oo.has(Fo(e.content_type)),i=e.filename||"attachment",s=[tu(e.size),e.uploader_name||"Unknown",Ae(e.created_at)].filter(Boolean).map(u).join(" · ");return`
        <li class="attachment-item">
            <button type="button" class="attachment-open" data-action="open-attachment" data-attachment-id="${m(e.id)}" data-filename="${m(i)}" data-content-type="${m(e.content_type||"")}" title="${n?"View":"Download"} ${m(i)}">
                <span class="attachment-thumb">${n?`<img data-attachment-id="${m(e.id)}" alt="">`:Qd.file}</span>
                <span class="attachment-name">${u(i)}</span>
                <span class="attachment-meta">${s}</span>
            </button>
            ${pI(e,t)?`<button type="button" class="attachment-delete" data-action="delete-attachment" data-attachment-id="${m(e.id)}" data-filename="${m(i)}" title="Delete" aria-label="Delete ${m(i)}">${Qd.remove}</button>`:""}
        </li>`}const Hg=10*1024*1024,fI=/^(image\/|video\/|audio\/|font\/)|^application\/(zip|gzip|x-gzip|x-tar|x-7z-compressed|x-rar-compressed|vnd\.rar|x-bzip2|x-xz|java-archive|vnd\.android\.package-archive|x-msdownload|wasm)$/,hI=2*1024*1024;function gI(e){const t=(e==null?void 0:e.name)||"file",n=Fo(e==null?void 0:e.type);return!e||e.size===0&&!n?`${t} is empty or a folder`:e.size>Hg?`${t} is ${tu(e.size)}; the limit is ${tu(Hg)}`:n&&!Oo.has(n)&&fI.test(n)?`${t} can't be attached: only PNG, JPEG, GIF, WebP, PDF or plain text`:null}const vI="Drop files here, or use Add. PNG, JPEG, GIF, WebP, PDF or text, up to 10 MB.";function Fg(e,t){return e===null?'<p class="attachments-hint">Attachments could not be loaded.</p>':e.length?`<ul class="attachment-grid">${e.map(n=>mI(n,t)).join("")}</ul>`:`<p class="attachments-hint">${vI}</p>`}function bI(e,t,{userId:n=null,isAdmin:i=!1}={}){oe={issueId:e,attachments:t?[...t]:null,userId:n,isAdmin:i},Zd(t||[]);const s=(t==null?void 0:t.length)||0;return`
        <section class="attachments${Array.isArray(t)&&!s?" is-empty":""}" id="issue-attachments" aria-label="Attachments" data-issue-id="${m(e)}">
            <div class="related-head">
                <h3 id="attachments-heading" tabindex="-1">Attachments <span class="section-count">${s||""}</span></h3>
                <label class="ticket-gate-text-btn attachments-add">
                    + Add
                    <input type="file" multiple class="sr-only" data-action="pick-attachments" data-issue-id="${m(e)}" aria-label="Attach files">
                </label>
            </div>
            <div class="attachments-status" role="status" aria-live="polite"></div>
            <div class="attachments-body">${Fg(oe.attachments,{userId:n,isAdmin:i})}</div>
        </section>`}function nu(e){const t=document.getElementById("issue-attachments");return t&&oe&&oe.issueId===e&&t.dataset.issueId===e?t:null}function iu(e,t){var i;const n=(i=nu(e))==null?void 0:i.querySelector(".attachments-status");n&&(n.textContent=t)}function Ug(e){const t=nu(e);if(!t)return;const{attachments:n,userId:i,isAdmin:s}=oe;t.querySelector(".section-count").textContent=n!=null&&n.length?String(n.length):"",t.classList.toggle("is-empty",Array.isArray(n)&&n.length===0);const o=t.querySelector(".attachments-body");o.innerHTML=Fg(n,{userId:i,isAdmin:s}),Wr(o)}function yI(){if(typeof crypto<"u"&&typeof crypto.randomUUID=="function")return crypto.randomUUID();const e=crypto.getRandomValues(new Uint8Array(16));e[6]=e[6]&15|64,e[8]=e[8]&63|128;const t=[...e].map(n=>n.toString(16).padStart(2,"0")).join("");return`${t.slice(0,8)}-${t.slice(8,12)}-${t.slice(12,16)}-${t.slice(16,20)}-${t.slice(20)}`}const wI=e=>new Promise(t=>setTimeout(t,e)),Gg={inFlightRetryMs:1e3,inFlightTries:3},zg=e=>{var t;return((t=e==null?void 0:e.detail)==null?void 0:t.error_code)==="idempotency_in_flight"};async function $I(e,t){const n=yI(),i=()=>g.uploadAttachment(e,t,{idempotencyKey:n});try{return await i()}catch(s){if(!(s!=null&&s.isNetworkError)||t.size>hI)throw s}for(let s=1;;s++)try{return await i()}catch(o){if(!zg(o)||s>=Gg.inFlightTries)throw o;await wI(Gg.inFlightRetryMs)}}async function kI(e){try{const t=await g.getAttachments(e);return Zd(t),(oe==null?void 0:oe.issueId)===e&&(oe.attachments=[...t]),t}catch{return null}}let Vg=Promise.resolve();function Kg(e,t){const n=[...t||[]],i=Vg.then(()=>_I(e,n));return Vg=i.catch(()=>0),i}async function _I(e,t){if(!t.length)return 0;let n=0,i=!1;for(const[s,o]of t.entries()){const a=gI(o);if(a){E(a,"error");continue}iu(e,t.length>1?`Uploading ${o.name} (${s+1} of ${t.length})…`:`Uploading ${o.name}…`);try{const r=await $I(e,o);n+=1,Zd([r]),(oe==null?void 0:oe.issueId)===e&&oe.attachments&&(oe.attachments=[...oe.attachments.filter(l=>l.id!==r.id),r])}catch(r){r!=null&&r.isNetworkError||zg(r)?(i=!0,E(`${o.name} may not have been attached; the list shows what was`,"error")):I(`attach ${o.name}`,r)}}return(oe==null?void 0:oe.issueId)===e&&(i||n&&oe.attachments===null)&&await kI(e),Ug(e),iu(e,n?n===1?"1 file attached":`${n} files attached`:""),n&&E(n===1?"File attached":`${n} files attached`,"success"),n}async function EI(e,t){if(!Xs.test(e||"")||!confirm(`Delete ${t||"this attachment"}? Comments that show it will show it as missing.`))return!1;try{await g.deleteAttachment(e)}catch(a){return I("delete attachment",a),!1}Ho.delete(e);const n=oe==null?void 0:oe.issueId,i=(oe==null?void 0:oe.attachments)||[],s=i.findIndex(a=>a.id===e);oe!=null&&oe.attachments&&(oe.attachments=i.filter(a=>a.id!==e)),Ug(n);const o=nu(n);if(o){const a=oe.attachments||[],r=a[Math.min(Math.max(s,0),a.length-1)],l=r?o.querySelector(`.attachment-open[data-attachment-id="${r.id}"]`):(o.classList.contains("is-empty")?document.querySelector('.sidebar-actions input[data-action="pick-attachments"]'):null)||o.querySelector("#attachments-heading");l==null||l.focus(),iu(n,`${t||"Attachment"} deleted`)}return E("Attachment deleted","success"),!0}function xI(e,t,n){if(!e)return;const i=r=>{var l;return Array.from(((l=r.dataTransfer)==null?void 0:l.types)||[]).includes("Files")},s=r=>{var l;return(l=document.getElementById("issue-attachments"))==null?void 0:l.classList.toggle("is-dragover",r)};e.addEventListener("dragover",r=>{i(r)&&(r.preventDefault(),r.dataTransfer&&(r.dataTransfer.dropEffect="copy"),s(!0))},{signal:n}),e.addEventListener("dragleave",r=>{r.relatedTarget&&e.contains(r.relatedTarget)||s(!1)},{signal:n}),e.addEventListener("drop",r=>{i(r)&&(r.preventDefault(),s(!1),Kg(t,r.dataTransfer.files))},{signal:n});const o=new AbortController;n==null||n.addEventListener("abort",()=>o.abort(),{once:!0});const a=()=>e.isConnected&&!e.closest(".hidden");for(const r of["dragover","drop"])document.addEventListener(r,l=>{var c,d;if(!a()){o.abort();return}!i(l)||l.defaultPrevented||e.contains(l.target)||(d=(c=l.target)==null?void 0:c.closest)!=null&&d.call(c,'input[type="file"]')||(l.preventDefault(),l.dataTransfer&&(l.dataTransfer.dropEffect="none"),r==="drop"&&s(!1))},{signal:o.signal})}const su=(e,t)=>e.type==="click"||e.type==="keydown"&&t.tagName!=="A"&&t.tagName!=="BUTTON";function Wg(e){uI(e.dataset.attachmentId||e.dataset.attachmentRef,{filename:e.dataset.filename||e.getAttribute("alt")||"",contentType:e.dataset.contentType||""})}function II(e){var n,i;if(e.button!==1)return;const t=(i=(n=e.target)==null?void 0:n.closest)==null?void 0:i.call(n,'[data-action="open-attachment"]');t&&(e.preventDefault(),Wg(t))}se({"open-attachment":(e,t,n)=>{su(e,n)&&(e.preventDefault(),Wg(n))},"download-attachment":(e,t,n)=>{su(e,n)&&Og(t.attachmentId,t.filename)},"delete-attachment":(e,t,n)=>{su(e,n)&&EI(t.attachmentId,t.filename)},"pick-attachments":(e,t,n)=>{if(e.type!=="change")return;const i=[...n.files||[]];n.value="",Kg(t.issueId,i)}});const ns={check:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>',ring:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="12" cy="12" r="8"/></svg>',link:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>'};function Pn(e){return!!(e&&e.attestation&&!e.attestation.approved_at)}function Uo(e){return!!(e&&e.approval_mode==="gate"&&!e.attestation)}function ou(e){const t=e&&e.last_rejection;return t&&!t.superseded_at?t:null}function Yr(e){return Uo(e)&&!!ou(e)}function Qr(e,{canAct:t=!1}={}){const n=e&&e.pending_rituals||[],i=e&&e.completed_rituals||[],s=[],o=[];for(const a of n)((Pn(a)||Uo(a)&&!Yr(a))&&t?s:o).push(a);return{needsYou:s,waiting:o,done:i,total:n.length+i.length}}function au(e,t,n){return e===1?t:n}function Go(e){return Pn(e)?"Review":Yr(e)?"Ask again for":Uo(e)?"Sign off on":ou(e)?"Re-attest":"Attest"}function ru(e,t){return Pn(e)?"an admin":Uo(e)&&!Yr(e)?"a person":t||"the assignee"}function SI(e){return e&&e.trigger==="ticket_claim"?"needed to start":"needed to close"}function Yg(e,t){return`<div class="ticket-gate-kicker">Waiting on ${u(e)}<span class="ticket-gate-when"> · ${SI(t)}</span></div>`}function Qg(e){const t=e&&e.artifact_ref;if(!t||typeof t!="string")return"";if(/^https?:\/\//i.test(t))return`<a class="ticket-gate-artifact" href="${m(t)}" target="_blank" rel="noopener noreferrer">${ns.link}${u(t.replace(/^https?:\/\//i,""))}</a>`;const n=`/document/${encodeURIComponent(t)}`;return`<a class="ticket-gate-artifact" href="${m(n)}" data-action="open-gate-document" data-document-id="${m(t)}">${ns.link}Linked document</a>`}function Zg(e){const t=e.attestation;return t?`
        <div class="ticket-gate-attestation">
            <div class="ticket-gate-by">${u(t.attested_by_name||"Someone")} attested ${u(Ae(t.attested_at))}</div>
            ${t.note?`<div class="ticket-gate-note markdown-body">${yt(t.note)}</div>`:""}
            ${Qg(t)}
        </div>`:""}function Xg(e){const t=u(e.rejected_by_name||"Someone"),n=e.rejected_at?` ${u(Ae(e.rejected_at))}`:"";return`${t} sent it back${n}: “${u(e.note||"")}”`}function lu(e){const t=e&&e.last_rejection;return!t||!t.superseded_at||!Pn(e)?"":`<div class="ticket-gate-earlier">Sent back before: ${Xg(t)}</div>`}const is=(e,t)=>`data-ritual-id="${m(e.id)}" data-issue-id="${m(t)}" data-ritual-name="${m(e.name)}"`;function TI(e,t){const n=`<button type="button" class="ticket-gate-text-btn" data-action="reject-ticket-ritual" ${is(e,t)}>Send back…</button>`;return Pn(e)?`
            <button type="button" class="btn btn-primary" data-action="approve-ticket-ritual" ${is(e,t)}>Approve</button>
            ${n}`:`
        <button type="button" class="btn btn-primary" data-action="complete-ticket-ritual" ${is(e,t)} data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Sign off</button>
        ${n}`}function LI(e,t,n){return Yr(e)?n?`<button type="button" class="ticket-gate-text-btn" data-action="complete-ticket-ritual" ${is(e,t)} data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Sign off anyway</button>`:"":Pn(e)||Uo(e)?"":e.note_required||e.artifact?`<button type="button" class="ticket-gate-text-btn" data-action="attest-ticket-ritual-modal" ${is(e,t)} data-ritual-prompt="${m(e.prompt||"")}" data-ritual-artifact="${m(e.artifact||"")}" data-ritual-note-required="${e.note_required?"1":""}">Attest it yourself…</button>`:`<button type="button" class="ticket-gate-text-btn" data-action="attest-ticket-ritual" ${is(e,t)}>Attest it yourself</button>`}function Jg(e,t){if(e.length===0)return"";const[n,...i]=e,s=i.length?`, and ${i.length} more`:"";return`<div class="ticket-gate-then">${t}: ${u(Go(n).toLowerCase())} <b>${u(n.name)}</b>${s}.</div>`}function cu(e,t){const{needsYou:n,waiting:i,done:s,total:o}=e,a=(l,c,d,p)=>`<li class="${c}"><span class="ticket-gate-li-ic">${l}</span><span class="ticket-gate-li-name">${u(d)}</span><span class="ticket-gate-li-who">${u(p)}</span></li>`,r=[...s.map(l=>{var c;return a(ns.check,"done",l.name,(c=l.attestation)!=null&&c.attested_by_name?`by ${l.attestation.attested_by_name}`:"done")}),...n.map(l=>a(ns.ring,"you",l.name,"waiting on you")),...i.map(l=>a(ns.ring,"",l.name,`waiting on ${ru(l,t)}`))];return`
        <details class="ticket-gate-list">
            <summary>${s.length} of ${o} ${au(o,"ritual","rituals")} done</summary>
            <ul>${r.join("")}</ul>
        </details>`}function AI(e,{canAct:t=!1}={}){const{needsYou:n,waiting:i}=Qr(e,{canAct:t});return n[0]||i[0]||null}function CI(e,{canAct:t=!1,assigneeName:n=null}={}){const{needsYou:i,waiting:s,total:o}=Qr(e,{canAct:t});if(o===0)return"";const a=i[0]||s[0];return a?`Waiting on ${i.length?"you":ru(a,n)}: ${Go(a).toLowerCase()} ${a.name}.`:`All ${o} ${au(o,"ritual","rituals")} done.`}function BI(e,t,{canAct:n=!1,assigneeName:i=null}={}){const s=Qr(e,{canAct:n}),{needsYou:o,waiting:a,total:r}=s;if(r===0)return"";if(o.length===0&&a.length===0)return`
            <section class="ticket-gate clear" aria-label="Rituals" tabindex="-1">
                <span class="ticket-gate-clear-ic">${ns.check}</span>
                ${cu(s,i).replace(/<summary>[^<]*<\/summary>/,`<summary>All ${r} ${au(r,"ritual","rituals")} done</summary>`)}
            </section>`;if(o.length>0){const p=o[0];return`
            <section class="ticket-gate you" aria-label="Rituals" tabindex="-1" data-ritual-id="${m(p.id)}">
                ${Yg("you",p)}
                <h2 class="ticket-gate-step">${u(Go(p))} <b>${u(p.name)}</b></h2>
                ${p.prompt?`<div class="ticket-gate-asks markdown-body">${yt(p.prompt)}</div>`:""}
                ${Zg(p)}
                ${lu(p)}
                <div class="ticket-gate-actions">${TI(p,t)}</div>
                ${Jg([...o.slice(1),...a],"Then")}
                ${cu(s,i)}
            </section>`}const l=a[0],c=l.attestation?null:ou(l),d=LI(l,t,n);return`
        <section class="ticket-gate waiting" aria-label="Rituals" tabindex="-1" data-ritual-id="${m(l.id)}">
            ${Yg(ru(l,i),l)}
            <h2 class="ticket-gate-step">${u(Go(l))} <b>${u(l.name)}</b></h2>
            ${c?`<div class="ticket-gate-asks">${Xg(c)}</div>`:l.prompt?`<div class="ticket-gate-asks markdown-body">${yt(l.prompt)}</div>`:""}
            ${Zg(l)}
            ${lu(l)}
            ${d?`<div class="ticket-gate-actions">${d}</div>`:""}
            ${Jg(a.slice(1),"After that")}
            ${cu(s,i)}
        </section>`}function DI(e,{canAct:t=!1}={}){const{needsYou:n}=Qr(e,{canAct:t});if(n.length===0)return"";const i=n[0],s=n.length>1?`<span class="ticket-gate-sticky-more"> and ${n.length-1} more</span>`:"";return`
        <span class="ticket-gate-sticky-text">Waiting on you: ${u(Go(i).toLowerCase())} <b>${u(i.name)}</b>${s}</span>
        <button type="button" class="ticket-gate-text-btn accent" data-action="scroll-to-ticket-gate">Go to it ↑</button>`}const ev={doc:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',remove:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'},tv=(e,t,n)=>`<a href="/issue/${encodeURIComponent(t)}" class="related-link" data-action="navigate-issue" data-issue-id="${m(e)}" data-identifier="${m(t)}"><span class="related-id">${u(t)}</span><span class="related-title">${u(n)}</span></a>`;function MI(e){return e.relation_type==="blocked_by"||e.relation_type==="blocks"&&e.direction==="incoming"?"Blocked by":e.relation_type==="blocks"?"Blocks":e.relation_type==="duplicates"?e.direction==="incoming"?"Duplicated by":"Duplicates":"Related"}const nv={"Blocked by":0,"Sub-issue":1,Blocks:2,Duplicates:3,"Duplicated by":3,Related:4,Document:5},RI=e=>`<a href="/document/${encodeURIComponent(e.id)}" class="related-link" data-action="open-linked-document" data-document-id="${m(e.id)}"><span class="related-title">${u(e.title||"Untitled")}</span></a>`;function jI(e,t=[],n=[],{formatEstimate:i=null,documents:s=[]}={}){const o=r=>r.estimate==null?"":` · ${u(i?i(r.estimate,r.project_id||e.project_id):`${r.estimate} pts`)}`,a=[...(t||[]).map(r=>({kind:"Sub-issue",html:`
                <li class="related-row">
                    <span class="related-status">${ft(r.status)}</span>
                    ${tv(r.id,r.identifier,r.title)}
                    <span class="related-kind">Sub-issue${o(r)}</span>
                </li>`})),...(n||[]).map(r=>{const l=MI(r);return{kind:l,html:`
                <li class="related-row">
                    <span class="related-status">${ft(r.related_issue_status)}</span>
                    ${tv(r.related_issue_id,r.related_issue_identifier,r.related_issue_title)}
                    <span class="related-kind${l==="Blocked by"?" blocked":""}">${l}</span>
                    <button type="button" class="related-remove" data-action="remove-relation" data-issue-id="${m(e.id)}" data-relation-id="${m(r.id)}" title="Remove link" aria-label="Remove link to ${m(r.related_issue_identifier)}">${ev.remove}</button>
                </li>`}}),...(s||[]).map(r=>({kind:"Document",html:`
                <li class="related-row">
                    <span class="related-status">${ev.doc}</span>
                    ${RI(r)}
                    <span class="related-kind">Document</span>
                </li>`}))].sort((r,l)=>nv[r.kind]-nv[l.kind]);return`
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
        </section>`}const PI=e=>e&&e.is_agent?` title="${m(e.owner_name?`AI agent of ${e.owner_name}`:"AI agent")}"`:"";function qI(e){return`
        <li class="comment timeline-comment">
            <div class="comment-avatar">${u((e.author_name||"U").charAt(0).toUpperCase())}</div>
            <div class="comment-body">
                <div class="comment-header">
                    <span class="comment-author"${PI(e.author)}>${u(e.author_name||"User")}</span>
                    <span class="comment-date">${u(Ae(e.created_at))}</span>
                </div>
                <div class="comment-content markdown-body">${si(e.content).trim()}</div>
            </div>
        </li>`}const iv=(e,t,n=!1)=>`<details class="timeline-note"${n?" open":""}><summary>${e}</summary><div class="markdown-body comment-content">${si(t).trim()}</div></details>`;function NI(e,{formatText:t,formatActor:n,gateShowsIt:i,awaitingReview:s}){let o,a="",r="";return e.activity_type==="ritual_attested"?(o=`Attested <b>${u(e.field_name||"a ritual")}</b>`,i?a=' · <button type="button" class="ticket-gate-text-btn accent" data-action="scroll-to-ticket-gate">waiting for review ↑</button>':(s&&(a=" · waiting for review"),e.new_value&&(r=iv("Note",e.new_value)))):e.activity_type==="ritual_rejected"?(o=`Sent back <b>${u(e.field_name||"a ritual")}</b>`,e.new_value&&(r=iv("Reason",e.new_value,!0))):o=t(e),`
        <li class="timeline-event${e.activity_type==="ritual_rejected"?" sent-back":""}">
            <span class="timeline-dot" aria-hidden="true"></span>
            <div class="timeline-event-body">
                <span class="timeline-text">${o}</span>${a}
                <span class="timeline-meta">· ${u(n(e))} · ${u(Ae(e.created_at))}</span>
                ${r}
            </div>
        </li>`}function OI(e,t){const n=new Set((e||[]).filter(s=>s.activity_type==="ritual_attested").map(s=>s.field_name));return[...t&&t.pending_rituals||[],...t&&t.completed_rituals||[]].filter(s=>s.attestation&&!n.has(s.name)).map(s=>({activity_type:"ritual_attested",field_name:s.name,new_value:s.attestation.note||null,user_name:s.attestation.attested_by_name||null,user:s.attestation.attester||null,created_at:s.attestation.attested_at}))}function HI(e){const t=[];let n=[];const i=()=>{n.length>1?t.push(`<li class="timeline-run"><details><summary>${n.length} updates</summary><ol class="timeline timeline-run-list">${n.join("")}</ol></details></li>`):t.push(...n),n=[]};for(const s of e)s.fold?n.push(s.html):(i(),t.push(s.html));return i(),t.join("")}function FI({comments:e=[],activities:t=[],ritualStatus:n=null,gateRitualName:i=null,activitiesTruncated:s=!1,commentsLoadFailed:o=!1,issueId:a},r){const l=new Set((n&&n.pending_rituals||[]).filter(h=>h.attestation&&!h.attestation.approved_at).map(h=>h.name)),c=[...t||[],...OI(t,n)],d=new Map;for(const h of c){if(h.activity_type!=="ritual_attested"||!l.has(h.field_name))continue;const v=d.get(h.field_name);(!v||new Date(h.created_at)>new Date(v.created_at))&&d.set(h.field_name,h)}const p=[...(e||[]).map(h=>({at:h.created_at,html:qI(h),fold:!1})),...c.filter(h=>h.activity_type!=="commented").map(h=>{const v=d.get(h.field_name)===h;return{at:h.created_at,html:NI(h,{...r,awaitingReview:v,gateShowsIt:v&&h.field_name===i}),fold:!v&&h.activity_type!=="ritual_rejected"}})].sort((h,v)=>new Date(h.at)-new Date(v.at)),f=(e||[]).length;return`
        <section class="issue-detail-section ticket-timeline" id="comments-section" aria-label="Comments and activity">
            <h3>Activity${f?` <span class="section-count">· ${f} ${f===1?"comment":"comments"}</span>`:""}</h3>
            ${o?`
                <div class="comments-error">
                    Comments failed to load.
                    <button type="button" class="btn btn-secondary btn-sm" data-action="retry-issue-comments" data-issue-id="${m(a)}">Retry</button>
                </div>`:""}
            ${s?'<div class="timeline-truncated">Older activity is not shown.</div>':""}
            ${p.length?`<ol class="timeline comments-list">${HI(p)}</ol>`:o?"":'<div class="comments-empty">No comments yet</div>'}
        </section>`}async function sv(e){try{const t=await g.getIssue(e),n=await g.getSprints(t.project_id),s=ji(t.project_id).map(a=>`
            <option value="${a.value===null?"":a.value}" ${t.estimate===a.value?"selected":""}${a.value===0?` title="${m(Hc)}"`:""}>${u(a.label)}</option>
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
        `,z();const o=document.getElementById("edit-issue-description");if(o){const a=Li(e);let r=!1;const l=t.description||"";if(a&&a===l)xn(e,null),mu(e);else if(a){const c=Om(e),d=document.getElementById("edit-issue-description-draft-warning");c!==null&&c===l?(o.value=a,d&&(d.textContent="Restored your unsaved description draft.",d.classList.remove("hidden"))):(r=!0,o.readOnly=!0,o.classList.add("field-locked"),d&&(o.setAttribute("aria-describedby",d.id),d.textContent="You have an unsaved description draft that was not written against the current description. Review it in the description editor on the issue page; until then the description can't be edited here. Other fields can.",d.classList.remove("hidden")))}r||Bc("the description"),o.addEventListener("input",()=>{if(r)return;const c=o.value;c!==(t.description||"")?xn(e,c,t.description||""):xn(e,null),mu(e)})}}catch(t){I("load issue",t)}}async function UI(e,t){try{const n=document.getElementById("edit-issue-title"),i=document.getElementById("edit-issue-description"),s=document.getElementById("edit-issue-status"),o=document.getElementById("edit-issue-priority"),a=document.getElementById("edit-issue-type"),r=document.getElementById("edit-issue-estimate"),l=document.getElementById("edit-issue-sprint");if(!n||!s||!o||!a)throw new Error("Required form fields not found");const c={title:n.value,description:i?i.value:"",priority:o.value,issue_type:a.value,estimate:r&&r.value?parseInt(r.value):null,sprint_id:l&&l.value?l.value:null};(!s.dataset.original||s.value!==s.dataset.original)&&(c.status=s.value);const d=await g.updateIssue(t,c);Li(t)===c.description&&xn(t,null),F(),await ve(t),E("Issue updated!","success"),Bo(d)}catch(n){I("update issue",n)}}async function GI(e){if(confirm("Are you sure you want to delete this issue?"))try{await g.deleteIssue(e),await Vt(),await wt(),O("issues"),E("Issue deleted!","success")}catch(t){I("delete issue",t)}}se({"update-issue":(e,t)=>{UI(e,t.issueId)}});const zI=1,VI={bold:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/></svg>',italic:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="19" y1="5" x2="10" y2="5"/><line x1="14" y1="19" x2="5" y2="19"/><line x1="15" y1="5" x2="9" y2="19"/></svg>',code:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',link:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',bulletList:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg>',blockquote:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="5" y1="5" x2="5" y2="19"/><line x1="10" y1="8" x2="19" y2="8"/><line x1="10" y1="12" x2="19" y2="12"/><line x1="10" y1="16" x2="16" y2="16"/></svg>'},KI=[["bold","Bold"],["italic","Italic"],["code","Code"],["link","Link"],["bulletList","Bulleted list"],["blockquote","Quote"]],WI="This comment uses markdown the editor would change, so it stays as markdown.";let ss=null;function YI(){const e=document.querySelector('meta[name="chaotic-version"]'),t=e?e.getAttribute("data-editor"):"";return`/static/js/editor.bundle.js${!!t&&/^[0-9a-f]{8}$/.test(t)?`?v=${t}`:""}`}function Zr(e){return e&&e.API_VERSION===zI?e:null}function QI(){const e=Zr(window.ChaoticEditor);return e?Promise.resolve(e):ss||(ss=new Promise((t,n)=>{const i=document.createElement("script");i.src=YI(),i.async=!0,i.onload=()=>{const s=Zr(window.ChaoticEditor);s?t(s):n(new Error("editor bundle is a different version"))},i.onerror=()=>{i.remove(),n(new Error("editor bundle failed to load"))},document.head.appendChild(i)}).then(t=>(ss=null,t),t=>{throw ss=null,t}),ss)}const os=new Map;function ZI(e,{signal:t,mentionContext:n={},placeholder:i="",restore:s=null}={}){const o=document.getElementById(e);if(!o||o.dataset.richComposer==="true")return null;o.dataset.richComposer="true";const a=o.closest("form"),r={textarea:o,form:a,editor:null,api:null,wrapper:null,toolbar:null,note:null,mode:"markdown",syncing:!1,composing:!1,pendingApi:null,destroyed:!1,mentionContext:n,placeholder:i||o.getAttribute("placeholder")||"",start:null};return os.set(e,r),XI(r,t),o.addEventListener("compositionstart",()=>{r.composing=!0},{signal:t}),o.addEventListener("compositionend",()=>{if(r.composing=!1,r.pendingApi){const l=r.pendingApi;r.pendingApi=null,du(r,l,{focus:document.activeElement===o})}},{signal:t}),r.start=({focus:l=!1,restoreTo:c=null}={})=>{if(r.editor||r.destroyed||j$()==="markdown")return;const d=Zr(window.ChaoticEditor);if(d){du(r,d,{focus:l,restore:c});return}QI().then(p=>{if(!(r.destroyed||r.editor||!p)){if(r.composing){r.pendingApi=p;return}du(r,p,{focus:l||document.activeElement===o})}}).catch(()=>{})},o.addEventListener("focus",()=>r.start(),{signal:t}),pu(r,"markdown",{}),Zr(window.ChaoticEditor)&&r.start({restoreTo:s}),a==null||a.addEventListener("focusin",()=>a.classList.add("composer-active"),{signal:t}),a==null||a.addEventListener("focusout",l=>{!a.contains(l.relatedTarget)&&!o.value&&a.classList.remove("composer-active")},{signal:t}),s&&(a==null||a.classList.add("composer-active")),o.addEventListener("input",()=>{var l,c;if(!(r.syncing||r.mode!=="rich"||!r.editor)){if(!r.api.roundTripsCleanly(r.editor,o.value,si)){uu(r,{focus:!0,refused:!0});return}r.editor.commands.setContent(o.value,{contentType:"markdown",emitUpdate:!1}),r.editor.commands.focus("end"),(c=(l=r.wrapper).scrollIntoView)==null||c.call(l,{behavior:"smooth",block:"nearest"})}},{signal:t}),t==null||t.addEventListener("abort",()=>tS(e,r)),r}function XI(e,t){const{textarea:n,form:i}=e,s=document.createElement("div");s.className="toolbar rich-composer-toolbar",s.setAttribute("role","toolbar"),s.setAttribute("aria-label","Formatting"),s.innerHTML=`${KI.map(([r,l])=>`<button type="button" class="icon-btn" data-tool="${r}" title="${l}" aria-label="${l}" aria-pressed="false" tabindex="-1">${VI[r]}</button>`).join("")}
        <span class="toolbar-spacer"></span>
        <button type="button" class="btn-link rich-mode-toggle" data-tool="mode" aria-pressed="false" tabindex="0">Markdown</button>`;const o=document.createElement("div");o.className="rich-composer-note",o.setAttribute("role","status"),o.hidden=!0,s.addEventListener("mousedown",r=>{r.target.closest("button")&&r.preventDefault()},{signal:t}),s.addEventListener("click",r=>{const l=r.target.closest("button[data-tool]");if(l){if(l.dataset.tool==="mode"){e.mode==="rich"?uu(e,{focus:!0,remember:!0}):ov(e,{focus:!0});return}if(!(!e.editor||e.mode!=="rich")){if(l.dataset.tool==="link"){const c=e.editor.getAttributes("link").href||"",d=window.prompt("Link URL (leave empty to remove the link)",c);if(d===null){e.editor.commands.focus();return}e.api.COMMANDS.link(e.editor,d)||E("That link can’t be added. Use an http, https or mailto address.","error")}else e.api.COMMANDS[l.dataset.tool](e.editor);Xr(e)}}},{signal:t}),s.addEventListener("keydown",r=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(r.key))return;const l=[...s.querySelectorAll("button")].filter(p=>!p.disabled&&!p.hidden),c=l.indexOf(document.activeElement);if(c<0||!l.length)return;r.preventDefault();const d=r.key==="Home"?0:r.key==="End"?l.length-1:(c+(r.key==="ArrowRight"?1:-1)+l.length)%l.length;l.forEach(p=>{p.tabIndex=-1}),l[d].tabIndex=0,l[d].focus()},{signal:t});const a=i==null?void 0:i.querySelector(".comment-box-foot");a?(a.prepend(s),i.append(o),i.classList.add("has-rich-composer")):i?(i.append(s,o),i.classList.add("has-rich-composer")):(n.insertAdjacentElement("afterend",s),s.insertAdjacentElement("afterend",o)),e.toolbar=s,e.note=o}function du(e,t,{focus:n=!1,restore:i=null}={}){JI(e,t)&&(ov(e,{focus:n||!!i,remember:!1}),i&&e.mode==="rich"&&eS(e,i))}function JI(e,t){const{textarea:n,form:i}=e,s=document.createElement("div");s.className="rich-composer",s.hidden=!0,n.insertAdjacentElement("beforebegin",s);try{e.editor=t.createEditor({element:s,markdown:"",placeholder:e.placeholder,getMentionItems:o=>ph(o,e.mentionContext),getDocumentItems:async o=>(await ch(o)).map(a=>({...a,href:rh(a.id)})),onUpdate:o=>{e.syncing=!0,n.value=o,n.dispatchEvent(new Event("input",{bubbles:!0})),e.syncing=!1,Xr(e)},onSubmit:()=>i==null?void 0:i.requestSubmit(),onEscape:()=>e.editor.commands.blur()})}catch{return s.remove(),e.editor=null,!1}return e.wrapper=s,e.api=t,e.editor.on("selectionUpdate",()=>Xr(e)),!0}function ov(e,{focus:t=!1,remember:n=!0}={}){if(n&&Gm("rich"),!e.editor){e.start({focus:t});return}if(!e.api.roundTripsCleanly(e.editor,e.textarea.value,si)){uu(e,{focus:t,refused:!0});return}e.editor.commands.setContent(e.textarea.value||"",{contentType:"markdown",emitUpdate:!1}),pu(e,"rich",{focus:t})}function uu(e,{focus:t=!1,remember:n=!1,refused:i=!1}={}){n&&Gm("markdown"),pu(e,"markdown",{focus:t,refused:i})}function pu(e,t,{focus:n=!1,refused:i=!1}={}){const{textarea:s,editor:o,wrapper:a,toolbar:r,note:l}=e,c=t==="rich"&&!!o;e.mode=c?"rich":"markdown",s.hidden=c,a&&(a.hidden=!c),r.classList.toggle("markdown-mode",!c);const d=r.querySelector(".rich-mode-toggle");d.setAttribute("aria-pressed",String(!c)),d.title=c?"Write raw markdown":"Back to the formatted editor",l.hidden=!i,l.textContent=i?WI:"",n&&(c?o.commands.focus("end"):(s.focus(),s.setSelectionRange(s.value.length,s.value.length))),Xr(e)}function Xr(e){if(!e.toolbar)return;const t=!!e.editor&&e.mode==="rich",n=t?e.api.activeMarks(e.editor):{};e.toolbar.querySelectorAll(".icon-btn[data-tool]").forEach(o=>{const a=!!n[o.dataset.tool];o.setAttribute("aria-pressed",String(a)),o.classList.toggle("is-active",a),o.disabled=!t,o.hidden=!t});const i=[...e.toolbar.querySelectorAll("button")],s=i.filter(o=>!o.disabled&&!o.hidden);s.some(o=>o.tabIndex===0)||(i.forEach(o=>{o.tabIndex=-1}),(s[0]||i.at(-1)).tabIndex=0)}function eS(e,{from:t,to:n}){const i=e.editor.state.doc.content.size,s=o=>Math.max(1,Math.min(o,i));try{e.editor.chain().focus().setTextSelection({from:s(t),to:s(n)}).run()}catch{e.editor.commands.focus("end")}}function tS(e,t){t.destroyed=!0,t.editor&&t.editor.destroy(),t.editor=null,document.querySelectorAll(".rich-mention-suggestions").forEach(n=>n.remove()),os.get(e)===t&&os.delete(e)}function nS(e){var i,s,o;const t=os.get(e);if(t&&t.editor&&t.mode==="rich")return t.editor.commands.focus("end"),(s=(i=t.wrapper).scrollIntoView)==null||s.call(i,{behavior:"smooth",block:"nearest"}),!0;const n=document.getElementById(e);return n?(n.focus(),(o=n.scrollIntoView)==null||o.call(n,{behavior:"smooth",block:"nearest"}),!0):!1}function iS(e){const t=os.get(e);if(!t||!t.editor||t.mode!=="rich"||!t.editor.isFocused)return null;const{from:n,to:i}=t.editor.state.selection;return{from:n,to:i}}function sS(){for(const e of os.values())if(e.editor&&(e.editor.view.composing||e.editor.isFocused&&document.querySelector(".rich-mention-suggestions:not([hidden])")))return!0;return!1}function av(e){return e?'<span class="draft-indicator" title="Unsaved draft">Draft</span><span class="sr-only">: edit description (unsaved draft)</span>':'Edit<span class="sr-only"> description</span>'}function mu(e){const t=!!Li(e);document.querySelectorAll(".description-edit-btn[data-issue-id]").forEach(n=>{n.dataset.issueId===e&&n.classList.contains("has-draft")!==t&&(n.classList.toggle("has-draft",t),n.innerHTML=av(t))})}let fu=!1,hu=!1,Jr=null,zo=null,Vo=null,el=null,gu=!1,tl=null;function vu(e=null){gu=!0,e&&(tl=e)}function rv(e){return{created:"✨",updated:"✏️",status_changed:"🔄",priority_changed:"⚡",assigned:"👤",unassigned:"👤",commented:"💬",labeled:"🏷️",unlabeled:"🏷️",moved_to_sprint:"🏃",removed_from_sprint:"🏃",doc_created:"📄",doc_updated:"📝",doc_deleted:"🗑️",doc_commented:"💬",ritual_attested:"✅",ritual_rejected:"⛔",ritual_approved:"✅",intent_opened:"🚦",intent_cleared:"🔓",intent_canceled:"✖️",lease_expired:"⌛",email_delivery_failed:"⚠️",moved:"📦"}[e]||"•"}function nl(e){return e.user_name||e.user_email||"Unknown"}const bu=e=>String(e||"").toLowerCase()==="claim"?"start":"close";function oS(e,t){var i,s;if(!e)return null;const n=(t==null?void 0:t(e))||((i=bo(e))==null?void 0:i.identifier)||((s=(ie()||[]).find(o=>o.id===e))==null?void 0:s.identifier);return n?`<strong>${u(n)}</strong>`:null}function yu(e,t){var o,a;const n=((o=bo(t.issue_id))==null?void 0:o.project_id)||((a=me())==null?void 0:a.project_id),i=Number(e);if(Number.isNaN(i))return String(e);const s=In(i,n);return s==="1 points"?"1 point":s}function aS(e){const t=new Date(String(e).replace(" ","T"));return Number.isNaN(t.getTime())?String(e):t.toLocaleDateString(void 0,{timeZone:"UTC"})}function rS(e,t,n){const{field_name:i,old_value:s,new_value:o}=e,a=r=>r!=null&&r!=="";switch(i){case"parent_id":{if(!a(o))return"Removed from its parent issue";const r=oS(o,n);return r?`Moved under ${r}`:"Moved under another issue"}case"title":{if(!a(o))return"Renamed";const r=o.length>100?`${o.substring(0,100)}...`:o;return`Renamed to <strong>${u(r)}</strong>`}case"description":return a(o)?a(s)?"Edited the description":"Added a description":"Removed the description";case"estimate":return a(o)?a(s)?`Changed the estimate from <strong>${u(yu(s,e))}</strong> to <strong>${u(yu(o,e))}</strong>`:`Estimated at <strong>${u(yu(o,e))}</strong>`:"Removed the estimate";case"due_date":return a(o)?`Set the due date to <strong>${u(aS(o))}</strong>`:"Removed the due date";default:{const r=t[i]||String(i).replace(/_id$/,"").replace(/_/g," ").trim();return`Updated ${u(r)}`}}}function Ko(e,t={}){const n={status:"status",priority:"priority",assignee_id:"assignee",sprint_id:"sprint",title:"title",description:"description",estimate:"estimate"};switch(e.activity_type){case"created":return"Created issue";case"commented":{const i=e.new_value?u(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"",s=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return i?`<a href="#comments-section" class="activity-comment-link" title="${s}" data-action="scroll-to-comments">Added a comment</a>`:"Added a comment"}case"status_changed":return`Changed status from <strong>${u(Re(e.old_value))}</strong> to <strong>${u(Re(e.new_value))}</strong>`;case"priority_changed":return`Changed priority from <strong>${u(He(e.old_value))}</strong> to <strong>${u(He(e.new_value))}</strong>`;case"assigned":return"Assigned to someone";case"unassigned":return"Removed assignee";case"moved_to_sprint":return e.sprint_name?`Moved to sprint <strong>${u(e.sprint_name)}</strong>`:"Moved to sprint";case"moved":return e.old_value?`Moved from <strong>${u(e.old_value)}</strong> to <strong>${u(e.new_value||"")}</strong>`:"Moved to another project";case"removed_from_sprint":return e.sprint_name?`Removed from sprint <strong>${u(e.sprint_name)}</strong>`:"Removed from sprint";case"doc_created":return"Created document";case"doc_updated":return"Updated document";case"doc_deleted":return"Deleted document";case"doc_commented":return"Commented on document";case"ritual_attested":{const i=u(e.field_name||"ritual"),s=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return s?`<span class="activity-attestation-link" title="${s}">Attested to <strong>${i}</strong></span>`:`Attested to <strong>${i}</strong>`}case"ritual_rejected":{const i=u(e.field_name||"ritual"),s=e.new_value?m(e.new_value.substring(0,200))+(e.new_value.length>200?"...":""):"";return s?`<span class="activity-attestation-link" title="${s}">Rejected <strong>${i}</strong></span>`:`Rejected <strong>${i}</strong>`}case"ritual_approved":return`Approved <strong>${u(e.new_value||"a ritual")}</strong>`;case"intent_opened":return`Tried to ${bu(e.new_value)} it; waiting on rituals`;case"intent_cleared":return`No longer waiting on rituals to ${bu(e.new_value)}`;case"intent_canceled":return`Canceled the pending ${bu(e.new_value)}`;case"lease_expired":return"Claim expired; moved back to <strong>Todo</strong>";case"email_delivery_failed":return u(e.new_value||"An email could not be delivered");case"updated":return e.field_name==="issue_type"&&e.new_value?e.old_value?`Changed type from <strong>${u(Ze(e.old_value))}</strong> to <strong>${u(Ze(e.new_value))}</strong>`:`Changed type to <strong>${u(Ze(e.new_value))}</strong>`:e.field_name?rS(e,n,t.identifierOf):"Updated issue";default:{const i=String(e.activity_type||"").replace(/_/g," ").trim().toLowerCase();return i?u(i.charAt(0).toUpperCase()+i.slice(1)):"Activity"}}}async function Wo(e){const t=()=>{var i;const n=(i=me())==null?void 0:i.id;return!n||n===e};try{const n=await g.getTicketRitualsStatus(e);if(!t())return;Jr=n,_u(e)}catch(n){if(console.error("Failed to load ticket rituals:",n),!t())return;Jr=null,_u(e)}}function lv(){const e=te();if(!e||e.is_agent)return!1;const t=Et();if(!t||t.length===0)return!0;const n=t.find(i=>i.user_id===e.id);return!!n&&(n.role==="admin"||n.role==="owner")}function lS(e){const t=te(),n=le().find(a=>a.id===(e==null?void 0:e.project_id)),i=A(),s=Et()||[];if(!n||!i||n.team_id!==i.id||s.length===0)return{userId:(t==null?void 0:t.id)||null,isAdmin:null};const o=s.find(a=>a.user_id===(t==null?void 0:t.id));return{userId:(t==null?void 0:t.id)||null,isAdmin:!!o&&(o.role==="admin"||o.role==="owner")}}let Yo=null,wu=!0;function $u(){var o;const e=document.getElementById("ticket-gate-sticky");if(!e)return;const n=e.innerHTML.trim()!==""&&!wu;e.classList.toggle("hidden",!n);const i=document.getElementById("issue-detail-view"),s=n&&((o=e.firstElementChild)==null?void 0:o.offsetHeight)||0;i&&i.style.setProperty("--gate-bar-h",`${s}px`)}function cv(){Yo&&(Yo.disconnect(),Yo=null),wu=!0,$u()}const cS=()=>typeof CSS>"u"||typeof CSS.supports!="function"||CSS.supports("selector(:has(*))");function dS(){cv();const e=document.getElementById("ticket-gate");!e||typeof IntersectionObserver>"u"||!cS()||(Yo=new IntersectionObserver(t=>{wu=t[t.length-1].isIntersecting,$u()}),Yo.observe(e))}function uS(){var n,i;const e=document.getElementById("ticket-gate");if(!e||e.classList.contains("hidden"))return;(n=e.scrollIntoView)==null||n.call(e,{behavior:"smooth",block:"start"});const t=e.querySelector(".ticket-gate-actions .btn-primary");(i=t==null?void 0:t.focus)==null||i.call(t,{preventScroll:!0})}let ku=null;function _u(e){var h;const t=document.getElementById("ticket-gate"),n=document.getElementById("ticket-gate-sticky"),i=!!t&&t.dataset.issueId===e&&ku===e,s=document.activeElement,o=!!t&&!!s&&(t.contains(s)||s===document.body),a=Jr,r=lv(),l=me(),c=l&&l.id===e?l:null,d=c!=null&&c.assignee_id?Ft(c.assignee_id):null,p=d?Lt(d):(c==null?void 0:c.assignee_name)||null;if(((v,w)=>{v&&(v.innerHTML=w,v.classList.toggle("hidden",w.trim()===""))})(t,a?BI(a,e,{canAct:r,assigneeName:p}):""),t&&(t.dataset.issueId=e),ku=e,n){const v=a?DI(a,{canAct:r}):"";n.innerHTML=v?`<div class="ticket-gate-sticky-bar">${v}</div>`:"",$u()}if(i){const v=document.getElementById("ticket-gate-live");if(v&&(v.textContent=a?CI(a,{canAct:r,assigneeName:p}):""),o&&t&&!t.classList.contains("hidden")){const w=t.querySelector(".ticket-gate-actions .btn-primary")||t.querySelector(".ticket-gate");(h=w==null?void 0:w.focus)==null||h.call(w,{preventScroll:!0})}}}function il({focus:e=!1}={}){var n;const t=document.querySelector("#issue-detail-view details.related-add[open]");return t?(t.open=!1,e&&((n=t.querySelector("summary"))==null||n.focus()),!0):!1}function pS(e){document.addEventListener("keydown",t=>{t.key==="Escape"&&il({focus:!0})&&(t.stopPropagation(),t.preventDefault())},{capture:!0,signal:e}),document.addEventListener("click",t=>{var n,i;(i=(n=t.target).closest)!=null&&i.call(n,"details.related-add")||il()},{signal:e})}async function Qo(e,{scrollToTop:t=!1}={}){t&&vv()&&(qn(!0),window.scrollTo(0,0));try{let n;return e.includes("-")?n=await g.getIssueByIdentifier(e):n=await g.getIssue(e),n?(await ve(n.id,!1,{scrollToTop:t}),!0):(qn(!1),O("my-issues",!1),!1)}catch{return qn(!1),O("my-issues",!1),!1}}let Kt={issueId:null,identifier:null,prev:null,next:null},sl=null,as=null;function Eu(e){return xu=!0,ve(e)}let xu=!1;function rs(e){const t=io(),n=as===e?-1:t.findIndex(i=>i.id===e);if(n<0){const i=Kt.issueId===e;return{issueList:t,currentIndex:n,inList:!1,byNumber:!0,loading:!i,prevIssue:i?Kt.prev:null,nextIssue:i?Kt.next:null}}return{issueList:t,currentIndex:n,prevIssue:n>0?t[n-1]:null,nextIssue:n>=0&&n<t.length-1?t[n+1]:null,inList:n>=0,byNumber:!1}}const dv=50;async function uv(e,{force:t=!1}={}){var c,d;if(!(e!=null&&e.id)||!e.project_id||typeof e.identifier!="string")return;const n=`${e.id}|${e.identifier}`;if(sl===n||!t&&Kt.issueId===e.id&&Kt.identifier===e.identifier||!rs(e.id).byNumber)return;const i=e.identifier.lastIndexOf("-"),s=e.identifier.slice(0,i),o=Number.isInteger(e.number)?e.number:Number(e.identifier.slice(i+1));if(i<1||!Number.isInteger(o)||o<1)return;const a=(p,f)=>{const h=[];for(let v=p;v>=1&&h.length<dv;v+=f)h.push(`${s}-${v}`);return h},r=(p,f)=>p.length?g.queryIssues({projectId:e.project_id,where:`identifier=${p.join(",")}`,order:f,limit:1}):null,l=p=>{var h;const f=(h=p==null?void 0:p.issues)==null?void 0:h[0];return f?{id:f.id,identifier:f.identifier,title:f.title}:null};sl=n;try{const[p,f]=await Promise.all([r(a(o-1,-1),"-identifier"),r(a(o+1,1),"identifier")]);if(((c=me())==null?void 0:c.id)!==e.id)return;Kt={issueId:e.id,identifier:e.identifier,prev:l(p),next:l(f)},Su()}catch(p){console.error("Failed to load adjacent issues:",p),((d=me())==null?void 0:d.id)===e.id&&(Kt={issueId:e.id,identifier:e.identifier,prev:null,next:null},Su())}finally{sl===n&&(sl=null)}}function pv(e){const t=me(),n=document.getElementById("issue-detail-view");!t||!n||n.classList.contains("hidden")||Kt.issueId===t.id&&(e!=null&&e.project_id&&e.project_id!==t.project_id||uv(t,{force:!0}))}function Iu({issueList:e,currentIndex:t,prevIssue:n,nextIssue:i,inList:s,byNumber:o,loading:a}){if(!s&&!o)return"";const r=(c,d)=>o?d?`${c} issue (${d.identifier})`:a?`${c} issue (loading)`:`${c} issue (none within ${dv} numbers)`:`${c} issue`,l=o?'<span class="issue-nav-counter" title="Not opened from a list: the arrows step through this project by issue number">by number</span>':`<span class="issue-nav-counter">${t+1} / ${e.length}</span>`;return`
                        <div class="issue-nav-arrows"${o&&a?' aria-busy="true"':""}>
                            <button class="issue-nav-btn" ${n?`data-action="${o?"navigate-issue-by-number":"navigate-issue"}" data-issue-id="${m(n.id)}" data-identifier="${m(n.identifier)}"`:"disabled"} title="${m(r("Previous",n))}" aria-label="${m(r("Previous",n))}">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg>
                            </button>
                            ${l}
                            <button class="issue-nav-btn" ${i?`data-action="${o?"navigate-issue-by-number":"navigate-issue"}" data-issue-id="${m(i.id)}" data-identifier="${m(i.identifier)}"`:"disabled"} title="${m(r("Next",i))}" aria-label="${m(r("Next",i))}">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                            </button>
                        </div>`}function Su(){var a;const e=document.getElementById("issue-detail-view");if(!e||e.classList.contains("hidden"))return;const t=me();if(!t)return;const n=rs(t.id);zo=n.prevIssue?n.prevIssue.id:null,Vo=n.nextIssue?n.nextIssue.id:null;const i=e.querySelector(".issue-detail-nav");if(!i)return;const s=i.querySelector(".issue-nav-arrows"),o=Iu(n);s?o?s.outerHTML=o:s.remove():o&&((a=i.querySelector(".back-link"))==null||a.insertAdjacentHTML("afterend",o))}bt(e=>{e==="detailNavContext"&&Su()});let Zo=0;const mv=500;function mS(){Zo++,qn(!1)}let fv=0,Tu={seq:0,issueId:null},ol=!1;function hv(){if(document.querySelector(".description-inline-editor"))return"editor";if(pi())return"transient";const e=document.getElementById("issue-detail-view");if(e!=null&&e.querySelector("details.related-add[open]")||e!=null&&e.querySelector(".timeline-run details[open]"))return"transient";const t=document.getElementById("mention-suggestions");return t&&!t.classList.contains("hidden")||ol||sS()?"transient":null}function gv(e){return vu(),e==="editor"?"deferred":"retry"}function fS(e){var n;const t=document.getElementById("issue-detail-view");return!!t&&!t.classList.contains("hidden")&&((n=me())==null?void 0:n.id)===e}function hS(e){return ie().find(t=>t.id===e)||bo(e)||io().find(t=>t.id===e)||null}function vv(){const e=document.getElementById("issue-detail-view");return!!e&&!e.classList.contains("hidden")}function qn(e){const t=e?document.querySelector("#issue-detail-view:not(.hidden) #issue-detail-content"):document.getElementById("issue-detail-content");t&&(t.classList.toggle("detail-loading",e),e?t.setAttribute("aria-busy","true"):t.removeAttribute("aria-busy"))}function gS(e){const t=document.getElementById("issue-detail-view"),n=t==null?void 0:t.querySelector("#issue-detail-content");if(!n)return;cv(),ku=null,Mi(e);const i=rs(e.id);zo=i.prevIssue?i.prevIssue.id:null,Vo=i.nextIssue?i.nextIssue.id:null;const s=le().find(r=>r.id===e.project_id),o=e.assignee_id?Ft(e.assignee_id):null,a=C()||"my-issues";document.querySelectorAll(".view").forEach(r=>r.classList.add("hidden")),t.classList.remove("hidden"),qn(!1),n.innerHTML=`
            <div class="detail-layout detail-from-row" aria-busy="true">
                <div class="detail-main">
                    <div class="issue-detail-nav">
                        <button class="back-link" data-action="navigate-to" data-view="${m(a)}" title="Back" aria-label="Back">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        </button>
                        ${Iu(i)}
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
                        <div class="property-row"><span class="property-label">Type</span><span class="property-value"><span class="issue-type-badge type-${m(e.issue_type||"task")}">${Ze(e.issue_type)}</span></span></div>
                        <div class="property-row"><span class="property-label">Sprint</span><span class="property-value"><span class="skeleton skeleton-line" style="width: 6em"></span></span></div>
                        <div class="property-row"><span class="property-label">Labels</span><span class="property-value property-labels-btn">${Array.isArray(e.labels)&&e.labels.length>0?e.labels.map(r=>`<span class="issue-label" style="background: ${re(r.color)}20; color: ${re(r.color)}">${u(r.name)}</span>`).join(""):'<span class="text-muted">No Labels</span>'}</span></div>
                        ${s?`<div class="property-row"><span class="property-label">Project</span><span class="property-value-static">${u(s.name)}</span></div>`:""}
                        <div class="property-row"><span class="property-label">Estimate</span><span class="property-value"><span>${In(e.estimate,e.project_id)}</span></span></div>
                    </div>
                    </div>
                </aside>
            </div>`}async function ve(e,t=!0,{refresh:n=!1,scrollToTop:i=!1}={}){var d,p,f,h;const s=n?Zo:++Zo,o=vv()?(d=me())==null?void 0:d.id:null,a=!n&&o!==e;let r=!1;const l=()=>{a&&(t||i)&&!r&&(r=!0,window.scrollTo(0,0))},c=++fv;if(n){const v=hv();if(v)return gv(v)}try{t&&ut();let v=!1;if(!n&&Kt.issueId!==null&&(Kt={issueId:null,identifier:null,prev:null,next:null}),!n){const B=!t&&((p=history.state)==null?void 0:p.byNumber)&&history.state.issueId===e;as=xu||B?e:null,xu=!1}if(!n){const B=hS(e);B?gS(B):a&&o&&qn(!0),B&&(t&&(history.pushState({issueId:e,view:C(),...as===e?{byNumber:!0}:{}},"",`/issue/${B.identifier}`),v=!0),l())}let w=!1;const[y,k,$,_,S,q,U,P]=await Promise.all([g.getIssue(e),g.getComments(e).catch(B=>(console.error("Failed to load comments:",B),w=!0,[])),g.getActivities(e,0,mv),g.getSubIssues(e),g.getRelations(e),g.getTicketRitualsStatus(e).catch(()=>({pending_rituals:[],completed_rituals:[]})),g.getAttachments(e).catch(B=>(console.error("Failed to load attachments:",B),null)),g.getIssueDocuments(e).catch(B=>(console.error("Failed to load linked documents:",B),null))]),ee=[...k].sort((B,he)=>new Date(B.created_at)-new Date(he.created_at)),Z=[y.parent_id?g.getIssue(y.parent_id):Promise.resolve(null),g.getSprints(y.project_id).catch(B=>(console.error("Failed to load sprints:",B),[]))],[T,G]=await Promise.all(Z);if(s!==Zo)return"dropped";if(!n&&Tu.issueId===e&&Tu.seq>c){if(t&&!v){const B=((f=me())==null?void 0:f.identifier)||y.identifier;history.pushState({issueId:e,view:C(),...as===e?{byNumber:!0}:{}},"",`/issue/${B}`)}return"dropped"}let x=null,M=null,R=null;if(n){if(c!==fv||!fS(e))return"dropped";const B=hv();if(B)return gv(B);R=window.scrollY;const he=document.activeElement;M=iS("new-comment"),he!=null&&he.id&&document.getElementById("issue-detail-view").contains(he)&&(x={id:he.id,start:he.selectionStart,end:he.selectionEnd})}Jr=q,t&&!v&&history.pushState({issueId:e,view:C(),...as===e?{byNumber:!0}:{}},"",`/issue/${y.identifier}`),Mi(y),pf(G),gu=!1,tl=null,document.querySelectorAll(".view").forEach(B=>B.classList.add("hidden"));const fe=document.getElementById("issue-detail-view");fe.classList.remove("hidden");const nt=C()||"my-issues",it=le().find(B=>B.id===y.project_id),It=y.assignee_id?Ft(y.assignee_id):null,wn=It?Lt(It):null,Xt=y.sprint_id?G.find(B=>B.id===y.sprint_id):null,ue=rs(y.id),{prevIssue:de,nextIssue:Te}=ue;l(),qn(!1),fe.querySelector("#issue-detail-content").innerHTML=`
            <div class="detail-layout">
                <div class="detail-main">
                    <div id="ticket-gate-sticky" class="ticket-gate-sticky hidden" role="region" aria-label="Rituals waiting on you"></div>
                    <div class="issue-detail-nav">
                        <button class="back-link" data-action="navigate-to" data-view="${m(nt)}" title="Back" aria-label="Back">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                        </button>
                        ${Iu(ue)}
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
                            ${wn?`${vt(It,"avatar-small")}<span>${u(wn)}</span>`:'<span class="text-muted">Unassigned</span>'}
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

                    ${T?`
                    <div class="parent-issue-link">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                        Sub-issue of <a href="/issue/${encodeURIComponent(T.identifier)}" data-action="navigate-issue" data-issue-id="${m(T.id)}" data-identifier="${m(T.identifier)}">${T.identifier}: ${u(T.title)}</a>
                    </div>
                    `:""}

                    <div id="ticket-gate" class="ticket-gate-slot hidden"></div>
                    <div id="ticket-gate-live" class="sr-only" role="status" aria-live="polite"></div>

                    <div class="issue-detail-description">
                        <div class="section-header description-edit-row">
                            <button type="button" class="description-edit-btn${Li(y.id)?" has-draft":""}" data-action="edit-description" data-issue-id="${m(y.id)}">
                                ${av(!!Li(y.id))}
                            </button>
                        </div>
                        <div class="description-content markdown-body ${y.description?"":"empty"}" data-action="edit-description" data-issue-id="${m(y.id)}">
                            ${y.description?oi(y.description):'<span class="add-description-link">Add description...</span>'}
                        </div>
                    </div>

                    ${bI(y.id,U,lS(y))}

                    ${jI(y,_,S,{formatEstimate:In,documents:P})}

                    ${FI({comments:ee,activities:$,ritualStatus:q,commentsLoadFailed:w,issueId:y.id,gateRitualName:((h=AI(q,{canAct:lv()}))==null?void 0:h.name)||null,activitiesTruncated:$.length>=mv},{formatText:B=>Ko(B,{identifierOf:he=>he===y.parent_id?y.parent_identifier:void 0}),formatActor:nl})}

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
                                <span class="issue-type-badge type-${y.issue_type||"task"}">${Ze(y.issue_type)}</span>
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
                            <button class="property-value${or(y.estimate,y.project_id)?" out-of-scale":""}" ${or(y.estimate,y.project_id)?'title="Estimate outside current scale"':""}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                                <span>${In(y.estimate,y.project_id)}</span>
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
                            <span class="property-value-static">${y.creator?vt(y.creator,"avatar-small"):""}<span>${u(y.creator_name||"Unknown")}</span> ${Ya(y.creator)}</span>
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
        `,el&&el.abort(),el=new AbortController;const{signal:Jt}=el;dS(),_u(y.id),$r("new-comment","mention-suggestions",{projectId:y.project_id}),vh({signal:Jt}),pS(Jt),xI(fe.querySelector(".detail-main"),y.id,Jt),Wr(fe);const ae=document.getElementById("new-comment");if(ol=!1,ae){ae.addEventListener("compositionstart",()=>{ol=!0},{signal:Jt}),ae.addEventListener("compositionend",()=>{ol=!1},{signal:Jt});const B=qm(y.id);B&&(ae.value=B),ae.addEventListener("input",()=>{Ka(y.id,ae.value)}),ae.addEventListener("keydown",he=>{var js;he.key==="Enter"&&(he.metaKey||he.ctrlKey)&&(he.preventDefault(),(js=ae.closest("form"))==null||js.requestSubmit())}),ZI("new-comment",{signal:Jt,mentionContext:{projectId:y.project_id},placeholder:"Add a comment…",restore:M})}zo=de?de.id:null,Vo=Te?Te.id:null,uv(y);const Ii=B=>{var Ba,Da;if((B.metaKey||B.ctrlKey)&&B.shiftKey&&(B.key===">"||B.key==="."||B.code==="Period")&&kr()){B.preventDefault();return}if(B.metaKey||B.ctrlKey||B.altKey||document.getElementById("issue-detail-view").classList.contains("hidden")||B.target.tagName==="INPUT"||B.target.tagName==="TEXTAREA"||B.target.tagName==="SELECT"||B.target.isContentEditable||document.querySelector(".modal-overlay:not(.hidden)")||document.querySelector(".description-inline-editor")||pi())return;const he=rs((Ba=me())==null?void 0:Ba.id).byNumber?Eu:ve;B.key==="ArrowLeft"&&zo?(B.preventDefault(),he(zo)):B.key==="ArrowRight"&&Vo?(B.preventDefault(),he(Vo)):B.key==="c"?(B.preventDefault(),B.stopImmediatePropagation(),nS("new-comment")):B.key==="j"?(B.preventDefault(),B.stopImmediatePropagation(),al(1)):B.key==="k"?(B.preventDefault(),B.stopImmediatePropagation(),al(-1)):B.key==="d"&&(B.preventDefault(),(Da=document.querySelector('[data-action="edit-description"]'))==null||Da.click());const Ps={s:"status",p:"priority",a:"assignee",l:"labels",e:"estimate",t:"type"}[B.key];if(Ps){const $n=document.querySelector(`.property-row[data-field="${Ps}"]`);$n&&(B.preventDefault(),$n.click())}};if(document.addEventListener("keydown",Ii,{signal:Jt}),x){const B=document.getElementById(x.id);if(B&&(B.focus({preventScroll:!0}),typeof x.start=="number"&&typeof B.setSelectionRange=="function"))try{B.setSelectionRange(x.start,x.end)}catch{}}return R!==null&&window.scrollTo(0,R),n&&(Tu={seq:c,issueId:e}),"rendered"}catch(v){if(n)console.error("Failed to refresh issue detail:",v);else{if(s!==Zo)return"dropped";qn(!1),I("load issue",v);const w=document.querySelector("#issue-detail-content .detail-from-row .issue-detail-description");if(w){const y=(v==null?void 0:v.status)===403||(v==null?void 0:v.status)===404;w.innerHTML=X(y?{icon:W.issues,heading:"Issue not found",description:"It may have been deleted, or you no longer have access to it",variant:"error"}:{icon:W.issues,heading:"Failed to load issue",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-issue-comments",data:{"issue-id":e}},variant:"error"})}}return"failed"}}async function vS(e,t){if(e.preventDefault(),fu)return!1;const n=document.getElementById("new-comment").value;Ka(t,null),fu=!0;try{const i=await g.createComment(t,n);E("Comment added!","success"),Qn(i),await ve(t)}catch(i){Ka(t,n),I("add comment",i)}finally{fu=!1}return!1}async function bS(e){const t=me()||await g.getIssue(e),n=document.querySelector(".issue-detail-description");if(!n||n.querySelector(".description-inline-editor"))return;const i=n.querySelector(".section-header");i&&(i.style.display="none");const s=n.querySelector(".description-content");if(!s)return;s.innerHTML=`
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
    `,s.classList.remove("empty");const o=document.getElementById("edit-description"),a=Li(e),r=document.getElementById("description-draft-warning");if(a){o.value=a;const c=Om(e);r&&(c===null||c!==(t.description||""))&&(r.textContent="This description has changed since your draft — review before saving. If you overwrite it, the current version stays recoverable via Description history.",r.classList.remove("hidden"))}$r("edit-description","edit-description-mention-suggestions",{projectId:t.project_id}),o.addEventListener("input",()=>{const c=o.value;c!==(t.description||"")?xn(e,c,t.description||""):xn(e,null);const d=document.getElementById("edit-description-preview");d&&d.style.display!=="none"&&bv()}),o.addEventListener("keydown",c=>{var d,p;c.key==="Enter"&&(c.metaKey||c.ctrlKey)&&(c.preventDefault(),(d=document.getElementById("save-description-edit"))==null||d.click()),c.key==="Escape"&&(c.preventDefault(),c.stopPropagation(),(p=document.getElementById("cancel-description-edit"))==null||p.click())}),o.focus(),document.getElementById("cancel-description-edit").addEventListener("click",()=>{var p,f;if(!((((p=document.getElementById("edit-description"))==null?void 0:p.value)??"")!==(t.description||"")&&!confirm("Discard your unsaved description changes?"))){if(xn(e,null),gu){ve(e,!1);return}i&&(i.style.display=""),mu(e),s.className=`description-content markdown-body ${t.description?"":"empty"}`,s.setAttribute("data-action","edit-description"),s.setAttribute("data-issue-id",t.id),s.innerHTML=t.description?oi(t.description):'<span class="add-description-link">Add description...</span>',(f=n.querySelector('[data-action="edit-description"]'))==null||f.focus()}});let l=null;document.getElementById("save-description-edit").addEventListener("click",async()=>{var h,v,w;if(hu)return;const c=(h=document.getElementById("edit-description"))==null?void 0:h.value;if(c===void 0)return;const d=tl?tl.description||"":null;if(d!==null&&d!==(t.description||"")&&d!==c&&d!==l){const y=l!==null;l=d;const k=document.getElementById("description-draft-warning");k&&(k.textContent=y?"This description was changed AGAIN by someone else since the last warning, so nothing was saved. Review your text, then Save again to overwrite their newer version. It will stay recoverable via Description history.":"This description was changed by someone else while you were editing, so nothing was saved. Review your text, then Save again to overwrite their version. It will stay recoverable via Description history.",(v=k.scrollIntoView)==null||v.call(k,{block:"nearest"}),k.classList.remove("hidden"));return}const p=document.getElementById("save-description-edit");hu=!0,p&&(p.disabled=!0);const f=window.scrollY;try{await g.updateIssue(e,{description:c}),xn(e,null),E("Description updated","success"),await ve(e,!1),window.scrollTo(0,f),(w=document.querySelector('.issue-detail-description [data-action="edit-description"]'))==null||w.focus()}catch(y){I("update description",y)}finally{hu=!1,p&&(p.disabled=!1)}})}function bv(){const e=document.getElementById("edit-description"),t=document.getElementById("edit-description-preview");if(!e||!t)return;const n=e.value.trim();t.innerHTML=n?oi(n):'<span class="text-muted">Nothing to preview.</span>'}function yS(e){const t=document.getElementById("edit-description-tab-write"),n=document.getElementById("edit-description-tab-preview"),i=document.getElementById("edit-description"),s=document.getElementById("edit-description-preview");if(!t||!n||!i||!s)return;const o=e==="preview";t.classList.toggle("active",!o),n.classList.toggle("active",o),i.style.display=o?"none":"block",s.style.display=o?"block":"none",o?bv():i.focus()}function wS(e){document.getElementById("modal-title").textContent="Add Relation",document.getElementById("modal-content").innerHTML=`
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
    `,z(),document.getElementById("relation-issue-search").focus()}async function $S(e,t){var i;const n=document.getElementById("relation-search-results");if(!e||e.length<2){n.innerHTML='<p class="empty-state-small">Enter a search term to find issues</p>';return}try{const s=(i=A())==null?void 0:i.id,a=(await g.searchIssues(s,e)).filter(r=>r.id!==t);if(a.length===0){n.innerHTML='<p class="empty-state-small">No issues found</p>';return}n.innerHTML=a.map(r=>`
            <div class="link-result-item" data-action="select-issue-for-relation" data-issue-id="${m(r.id)}" data-identifier="${m(r.identifier)}" data-title="${m(r.title)}">
                <span class="link-result-id">${u(r.identifier)}</span>
                <span class="link-result-title">${u(r.title)}</span>
            </div>
        `).join("")}catch{n.innerHTML='<p class="empty-state-small error">Error searching issues</p>'}}function kS(e,t,n){document.getElementById("selected-related-issue-id").value=e,document.getElementById("selected-issue-info").textContent=`${t}: ${n}`,document.getElementById("selected-issue-display").style.display="flex",document.getElementById("relation-search-results").style.display="none",document.getElementById("relation-issue-search").value=t,document.getElementById("add-relation-btn").disabled=!1}function _S(){document.getElementById("selected-related-issue-id").value="",document.getElementById("selected-issue-display").style.display="none",document.getElementById("relation-search-results").style.display="block",document.getElementById("relation-issue-search").value="",document.getElementById("add-relation-btn").disabled=!0,document.getElementById("relation-issue-search").focus()}async function ES(e,t){e.preventDefault();const n=document.getElementById("relation-type").value,i=document.getElementById("selected-related-issue-id").value;if(!i)return E("Please select an issue","error"),!1;try{n==="blocked_by"?await g.createRelation(i,t,"blocks"):await g.createRelation(t,i,n),F(),E("Relation added","success"),ve(t)}catch(s){I("add relation",s)}return!1}async function xS(e,t){try{await g.deleteRelation(e,t),E("Relation removed","success"),ve(e)}catch(n){I("remove relation",n)}}function al(e){const t=me();if(!t)return;const n=io()||[],i=as===t.id?-1:n.findIndex(o=>o.id===t.id);if(i===-1){const o=rs(t.id),a=e>0?o.nextIssue:o.prevIssue;o.byNumber&&a&&Eu(a.id);return}const s=i+e;s<0||s>=n.length||ve(n[s].id)}function yv(e,t){e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button===1||(e.preventDefault(),ke(t))}se({"navigate-issue-by-number":(e,t)=>{e.metaKey||e.ctrlKey||e.shiftKey||e.button===1||(e.preventDefault(),Eu(t.issueId))},"retry-issue-comments":(e,t)=>{ve(t.issueId,!1)},"show-detail-dropdown":(e,t,n)=>{Ux(e,t.dropdownType,t.issueId,n)},"edit-description":(e,t)=>{if(e.target.closest("a"))return;const n=window.getSelection();n&&!n.isCollapsed&&n.toString().trim()||bS(t.issueId)},"open-gate-document":(e,t)=>yv(e,t.documentId),"open-linked-document":(e,t)=>yv(e,t.documentId),"scroll-to-ticket-gate":()=>{uS()},"save-comment":(e,t)=>{vS(e,t.issueId)},"show-add-relation-modal":(e,t)=>{il(),wS(t.issueId)},"remove-relation":(e,t)=>{xS(t.issueId,t.relationId)},"show-create-sub-issue-modal":(e,t)=>{il(),Kh(t.issueId,t.projectId)},"handle-add-relation":(e,t)=>{ES(e,t.issueId)},"search-issues-to-relate":(e,t,n)=>{$S(n.value,t.issueId)},"select-issue-for-relation":(e,t)=>{kS(t.issueId,t.identifier,t.title)},"clear-selected-relation":()=>{_S()},"set-description-editor-mode":(e,t)=>{yS(t.mode)},"scroll-to-comments":e=>{var t;e.preventDefault(),(t=document.getElementById("comments-section"))==null||t.scrollIntoView({behavior:"smooth"})},"navigate-prev-issue":()=>al(-1),"navigate-next-issue":()=>al(1),edit:(e,t)=>sv(t.issueId),delete:(e,t)=>GI(t.issueId)});function IS(e){return e==="gate"?"Sign off":"Approve"}function SS(e){return Object.entries(e||{}).filter(([,t])=>t!=null).map(([t,n])=>`data-${t.replace(/[A-Z]/g,i=>`-${i.toLowerCase()}`)}="${m(String(n))}"`).join(" ")}function wv(e,{approveAction:t,sendBackAction:n=null,data:i={},busy:s=!1,size:o="",sendBackClass:a="ticket-gate-text-btn"}={}){const r=SS(i),l=s?' aria-disabled="true" aria-busy="true"':"",d=[`<button type="button" class="${o==="sm"?"btn btn-primary btn-sm":"btn btn-primary"}" data-action="${m(t)}" ${r}${l}>${IS(e)}</button>`];return n&&d.push(`<button type="button" class="${m(a)}" data-action="${m(n)}" ${r}${l}>Send back…</button>`),d}const TS={gate_pending:"Gate pending",mention:"Mention",assignment:"Assignment",review_requested:"Review requested",agent_status:"Agent",gate_rejected:"Rejected",push_device_added:"New device",children_closed:"Nothing left open",sprint_ritual:"Sprint"};let ls=0,Wt=!1,Se=null,Nn=null;const cs=new Set,Xo=new Map,$v=new Set(["review_requested","gate_pending","sprint_ritual"]),Lu={all:null,approvals:["review_requested","gate_pending","sprint_ritual"],mentions:["mention"],assigned:["assignment"]};let lt="all";const Ct=new Map,hn=new Set,ds=new Map,rl=new Set,Yt=new Map,_t=new Map;function kv(e){Yt.get(e)===null&&Yt.set(e,ls)}function Au(e){const t=_t.get(e);t&&t.confirmedAfter===null&&(t.confirmedAfter=ls)}const ll="inbox-list";let qe={id:ll};function LS(e,t,{empty:n="",reload:i=null}={}){qe={id:e,empty:n,reload:i},Se=null,Ot(_v(t||[])),hs()}function _v(e){return e.filter(t=>!Yt.has(t.id)).map(t=>{const n=_t.get(t.id);return n&&!t.read_at?{...t,read_at:n.readAt}:t}).filter(t=>!(Wt&&_t.has(t.id)&&t.id!==Se))}function AS(e){for(const[t,n]of Yt)n!==null&&e>n&&Yt.delete(t);for(const[t,n]of _t)n.confirmedAfter!==null&&e>n.confirmedAfter&&_t.delete(t)}function CS(e,t){t!=null&&t.id&&(e==="archived"?(Yt.has(t.id)||Yt.set(t.id,null),kv(t.id)):e==="read"&&Au(t.id))}async function us(){const e=A();if(e){try{const t=await g.getInboxUnreadCount(e.id);ao(t.unread_count||0)}catch(t){console.error("Failed to refresh inbox unread count:",t)}ps()}}function ps(){const e=document.getElementById("inbox-unread-badge");if(!e)return;const t=Xa();e.textContent=t>99?"99+":String(t),e.classList.toggle("hidden",t===0);const n=document.getElementById("inbox-header-count");n&&(n.textContent=t>0&&lt==="all"?`${t} unread`:"")}async function fi({focusFirst:e=!1,background:t=!1}={}){var o;const n=A();if(!n)return;if(qe.id!==ll){const a=document.getElementById(qe.id);if(a&&!a.closest(".view.hidden")&&C()!=="inbox"){t&&((o=qe.reload)==null||o.call(qe));return}qe={id:ll}}const i=document.getElementById("inbox-list");if(!i)return;const s=++ls;t||(Nn={focusFirst:e||!!(Nn!=null&&Nn.focusFirst)},Se=null,BS(i));try{const a=await g.getInbox(n.id,{unread:Wt,kinds:Lu[lt],limit:100,includeArchived:lt==="approvals"});if(s!==ls)return;const r=new Set(Yt.keys());AS(s);const l=Bv(_v(a||[])),c=Nn;Nn=null,c?(Ot(l),hs(),c.focusFirst&&!Xe()&&RS()):DS(l,r)}catch(a){if(s!==ls)return;Nn?(Nn=null,i.innerHTML=X({icon:W.inbox,heading:"Failed to load inbox",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-inbox"},variant:"error"}),I("load inbox",a)):console.error("Failed to refresh inbox:",a)}us()}function BS(e){e.innerHTML=Array(3).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <div class="skeleton skeleton-badge"></div>
                    <div class="skeleton skeleton-badge" style="width: 100px"></div>
                </div>
            </div>
        </div>
    `).join("")}function cl(e){return e&&[...document.querySelectorAll(`#${qe.id} .inbox-row`)].find(t=>t.dataset.entryId===e)||null}function Ev(e){return(e==null?void 0:e.querySelector(".inbox-row-toggle"))||e||null}function xv(){var n,i;const e=document.activeElement,t=(n=e==null?void 0:e.closest)==null?void 0:n.call(e,`#${qe.id} .inbox-row`);return t?{entryId:t.dataset.entryId,inPanel:!!e.closest(".inbox-row-expanded-panel"),action:((i=e.dataset)==null?void 0:i.action)||null}:null}function Iv(e,t){if(!e)return;const n=cl(e.entryId);let i=null;n&&e.action&&(i=[...n.querySelectorAll(`[data-action="${e.action}"]`)].find(s=>!!s.closest(".inbox-row-expanded-panel")===e.inPanel)||null),i||(i=Ev(n||t)),i==null||i.focus({preventScroll:!0})}function DS(e,t){const n=document.getElementById(qe.id);if(!n)return;const i=ce(),s=[...n.querySelectorAll(".inbox-row")],o=n.querySelector(".inbox-row.keyboard-selected"),a=(o==null?void 0:o.dataset.entryId)||null,r=o?s.indexOf(o):-1,l=xv(),c=window.scrollY,d=n.scrollTop;let p=e,f=null;if(Se&&!e.some(w=>w.id===Se)){const w=i.find(y=>y.id===Se);if(w&&Wt&&!t.has(Se)){p=[...e];const y=p.findIndex(k=>k.created_at<w.created_at);p.splice(y===-1?p.length:y,0,w),p=Bv(p),$v.has(w.kind)&&(f=w)}else Se=null}Ot(p),hs(),f&&ms(f);let h=-1;a&&(h=p.findIndex(w=>w.id===a),h===-1&&p.length&&(h=Math.min(r,p.length-1))),h>=0?Jo(h,{focus:!1}):Za(-1);const v=h>=0?n.querySelectorAll(".inbox-row")[h]:null;Iv(l,v),n.scrollTop!==d&&(n.scrollTop=d),window.scrollY!==c&&window.scrollTo(0,c)}function MS(e,t){if(!(t!=null&&t.id))return!1;const n=ce().find(i=>i.id===t.id);return e==="read"?!n||!!n.read_at:e==="archived"?!n:!1}function On(e){const t=ce();for(const n of new Set(e)){const i=cl(n),s=t.find(l=>l.id===n);if(!i||!s)continue;const o=i.contains(document.activeElement)?xv():null,a=document.createElement("template");a.innerHTML=dl(s).trim();const r=a.content.firstElementChild;i.classList.contains("keyboard-selected")&&r.classList.add("keyboard-selected"),i.replaceWith(r),Iv(o,r)}}function Jo(e,{focus:t=!0}={}){const n=document.querySelectorAll(`#${qe.id} .inbox-row`);if(n.forEach(s=>s.classList.remove("keyboard-selected")),n.length===0){Za(-1);return}const i=Math.max(0,Math.min(e,n.length-1));n[i].classList.add("keyboard-selected"),Za(i),t&&Ev(n[i]).focus({preventScroll:!0})}function RS(){Jo(0)}async function hi(e){const t=ce(),n=t.findIndex(a=>a.id===e);if(n===-1)return;const i=t[n],s=!i.read_at,o=!!i.archived_at;if(Se===e&&(Se=null),Xo.delete(e),Ct.delete(e),rl.delete(e),ds.delete(e),Yt.set(e,null),Ot(t.filter(a=>a.id!==e)),s&&ao(Math.max(0,Xa()-1)),hs(),ps(),Jo(n,{focus:!Xe()}),!o)try{await g.archiveInbox(e),kv(e)}catch(a){Yt.delete(e),console.error("Failed to archive inbox entry:",a)}}function Sv(e){var s,o;const t=ce(),n=t.findIndex(a=>a.id===e);if(n===-1)return;const i=Se;Se=i===e?null:e,Se===e&&(Tv(e),ms(t[n])),On([i,e]),Jo(n),Se===e&&((o=(s=cl(e))==null?void 0:s.scrollIntoView)==null||o.call(s,{block:"nearest"}))}function Tv(e){const t=ce(),n=t.find(s=>s.id===e);if(!n||n.read_at)return;const i=new Date().toISOString();n.read_at=i,_t.set(e,{readAt:i,confirmedAfter:null}),Ot([...t]),ao(Math.max(0,Xa()-1)),ps(),g.markInboxRead(e).then(()=>Au(e),s=>{var a;((a=_t.get(e))==null?void 0:a.readAt)===i&&_t.delete(e);const o=ce().find(r=>r.id===e);o&&o.read_at===i&&(o.read_at=null,Ot([...ce()]),On([e])),us(),I("mark inbox entry read",s)})}function jS(e){var i;const n=ce().findIndex(s=>s.id===e);if(n!==-1){if(Tv(e),Wt)Se===e&&(Se=null),Ot(ce().filter(s=>s.id!==e)),hs(),Jo(n);else if(On([e]),!document.activeElement||document.activeElement===document.body){const s=cl(e);(i=s==null?void 0:s.querySelector(".inbox-row-toggle"))==null||i.focus({preventScroll:!0})}}}function PS(){if(Se===null)return!1;const e=Se;return Se=null,On([e]),!0}function Lv(e,t){document.querySelectorAll(`#${qe.id} [data-action="reassign-inbox-entry"]`).forEach(n=>{n.dataset.entryId===e&&(t?(n.setAttribute("aria-disabled","true"),n.setAttribute("aria-busy","true")):(n.removeAttribute("aria-disabled"),n.removeAttribute("aria-busy")))})}function qS(e){if(cs.has(e))return;const t=ce().find(d=>d.id===e);if(!t||!t.issue_id||!t.source_user_id)return;const n=t.source_user_name||"sender",i=t.issue_identifier||"this ticket",s=Xo.get(e)||"",o=s?`Already posted on ${u(i)}. Submitting reassigns it to ${u(n)} without posting it again, unless you change it.`:`Posted on ${u(i)} before it is reassigned, so ${u(n)} knows why.`;document.getElementById("modal-title").textContent=`Reassign ${i} back to ${n}`,document.getElementById("modal-content").innerHTML=`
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
    `;const a=document.getElementById("inbox-reassign-form"),r=document.getElementById("inbox-reassign-comment"),l=document.getElementById("inbox-reassign-error");r.addEventListener("input",()=>{r.value.trim()&&l.classList.add("hidden")}),r.addEventListener("keydown",d=>{d.key==="Enter"&&(d.metaKey||d.ctrlKey)&&(d.preventDefault(),a.requestSubmit?a.requestSubmit():a.dispatchEvent(new Event("submit",{cancelable:!0})))});let c=!1;a.addEventListener("submit",async d=>{var w;if(d.preventDefault(),c)return;if(!ce().some(y=>y.id===e)){E(`That inbox item is gone, so ${i} was not reassigned.`,"warning"),a.isConnected&&F();return}const p=r.value.trim();if(!p){l.classList.remove("hidden"),r.focus();return}const f=document.getElementById("inbox-reassign-submit");c=!0,f&&(f.disabled=!0);const h=await NS(e,p);c=!1;const v=a.isConnected&&Xe();if(h){if(v&&(F(),!document.activeElement||document.activeElement===document.body)){const y=document.querySelector(`#${qe.id} .inbox-row.keyboard-selected`);(w=y==null?void 0:y.querySelector(".inbox-row-toggle"))==null||w.focus({preventScroll:!0})}}else f&&f.isConnected&&(f.disabled=!1)}),z()}async function NS(e,t){if(cs.has(e))return!1;const n=ce().find(r=>r.id===e);if(!n||!n.issue_id||!n.source_user_id)return!1;const i=typeof t=="string"?t.trim():"";if(!i)return!1;const s=n.source_user_name||"sender",o=n.issue_identifier||"issue";cs.add(e),Lv(e,!0);const a=(r,l)=>(cs.delete(e),Lv(e,!1),I(r,l),!1);if(Xo.get(e)!==i){let r;try{r=await g.createComment(n.issue_id,i)}catch(l){return a(`comment on ${o}`,l)}Xo.set(e,i),Qn(r)}try{await g.updateIssue(n.issue_id,{assignee_id:n.source_user_id})}catch(r){return a(`reassign ${o} back to ${s}`,r)}return cs.delete(e),Xo.delete(e),hi(e),!0}function OS(){Av(!Wt)}function Av(e){e!==Wt&&(Wt=e,document.querySelectorAll('[data-action="set-inbox-filter"]').forEach(t=>{const n=t.dataset.filter==="unread"===Wt;t.classList.toggle("active",n),t.setAttribute("aria-pressed",n?"true":"false")}),fi({focusFirst:!0}))}function HS(e){!(e in Lu)||e===lt||(lt=e,Cv(),fi({focusFirst:!0}))}function FS(){const e=new URLSearchParams(window.location.search).get("kind");!e||!(e in Lu)||e===lt||(lt=e,Cv())}function Cv(){document.querySelectorAll('[data-action="mark-all-inbox-read"]').forEach(e=>{e.disabled=lt!=="all",e.title=lt==="all"?"":"Only on Everything: it marks every kind read"}),ps(),document.querySelectorAll('[data-action="set-inbox-kind"]').forEach(e=>{const t=e.dataset.kind===lt;e.classList.toggle("active",t),e.setAttribute("aria-pressed",t?"true":"false")})}async function ms(e,{force:t=!1}={}){var o;if(!e||!Cu(e)||e.state==="resolved")return;const n=Ct.get(e.id),i={};Ct.set(e.id,(n==null?void 0:n.state)==="ready"&&!t?{...n,token:i}:{state:"loading",token:i}),t&&On([e.id]);let s;try{if(e.kind==="sprint_ritual"){const a=await g.getLimboStatus(e.project_id);s={state:"ready",ritual:a!=null&&a.in_limbo&&(a.pending_rituals||[]).find(l=>l.id===e.ritual_id)||null,decided:null,sprintClosed:!(a!=null&&a.in_limbo)}}else{const a=await g.getTicketRitualsStatus(e.issue_id),r=((a==null?void 0:a.pending_rituals)||[]).find(c=>c.id===e.ritual_id)||null,l=r?null:((a==null?void 0:a.completed_rituals)||[]).find(c=>c.id===e.ritual_id)||null;s={state:"ready",ritual:r,decided:l}}}catch(a){console.error("Failed to load ritual for inbox entry:",a),s=(n==null?void 0:n.state)==="ready"&&!t?n:{state:"error"}}((o=Ct.get(e.id))==null?void 0:o.token)===i&&(Ct.set(e.id,s),On([e.id]))}function Bv(e){if(lt!=="approvals")return e;const t=e.filter(n=>n.kind==="sprint_ritual");return t.length?[...t,...e.filter(n=>n.kind!=="sprint_ritual")]:e}function US(e){e&&Y()===e&&To()}function Cu(e){return!$v.has(e.kind)||!e.ritual_id?!1:e.kind==="sprint_ritual"?!!e.project_id:!!e.issue_id}function Bu(e,t){return e.kind==="sprint_ritual"?(t==null?void 0:t.approval_mode)==="gate"?"gate":"review":e.kind==="review_requested"?"review":"gate"}function GS(e){return(e.actions||[]).some(t=>t.kind==="approve")}function zS(e){return(e.actions||[]).length>0}function VS(e){var c;const t=d=>({meta:"",body:`<div class="inbox-decision-status">${d}</div>`});if(e.state==="resolved")return t("Already decided. Nothing is waiting on you here.");const n=Ct.get(e.id);if(!n||n.state==="loading")return{meta:"",body:'<div class="inbox-decision-status" role="status">Loading the attestation…</div>'};if(n.state==="error")return t(`Couldn’t load the attestation.
            <button type="button" class="ticket-gate-text-btn accent" data-action="retry-inbox-decision"
                data-entry-id="${m(e.id)}">Try again</button>`);const i=n.ritual;if(!i){if(n.sprintClosed)return t("The sprint has closed. Nothing is waiting on you here.");if(e.kind==="sprint_ritual")return t("Already done. Nothing is waiting on you here.");if(n.decided){const d=(c=n.decided.attestation)==null?void 0:c.approved_by_name;return t(`Already decided${d?` by ${u(d)}`:""}. Nothing is waiting on you here.`)}return t("This ritual no longer applies to the ticket. Open it to see where it stands.")}const s=Bu(e,i)==="review",o=i.last_rejection&&!i.last_rejection.superseded_at?i.last_rejection:null,a=i.prompt?`<details class="inbox-decision-asks" data-entry-id="${m(e.id)}"${rl.has(e.id)?" open":""}><summary>What ${u(i.name)} asks</summary>
               <div class="inbox-decision-asks-text markdown-body">${yt(i.prompt)}</div></details>`:"";let r="";e.kind==="sprint_ritual"&&s&&!i.attestation?r='<div class="inbox-decision-status">Waiting on an attestation.</div>':s&&!Pn(i)?r=o?`<div class="inbox-decision-status">Sent back by ${u(o.rejected_by_name||"someone")}: “${u(o.note||"")}”. Waiting on a new attestation.</div>`:'<div class="inbox-decision-status">Not attested any more. Waiting on a new attestation.</div>':!s&&o&&(r=`<div class="inbox-decision-status">Sent back by ${u(o.rejected_by_name||"someone")}: “${u(o.note||"")}”.</div>`);const l=i.attestation;return s?l?{meta:Dv(l.attested_by_name||"Someone","attested"),body:`<div class="inbox-expanded-body inbox-expanded-markdown">
                ${l.note?`<div class="markdown-body">${yt(l.note)}</div>`:'<div class="text-muted">No note.</div>'}
                ${Qg(l)}
            </div>`,after:lu(i)+a+r}:{meta:"",body:"",after:a+r}:{meta:"Waiting on a sign-off",body:i.prompt?`<div class="inbox-expanded-body inbox-expanded-markdown"><div class="markdown-body">${yt(i.prompt)}</div></div>`:"",after:r}}function Dv(e,t){return`${u(e)} ${u(t)}`}const KS={assignment:"assigned you this",mention:"mentioned you",review_requested:"attested",gate_rejected:"sent it back",agent_status:"changed your agent"};function fs(e){const t=Ct.get(e.id),n=(t==null?void 0:t.state)==="ready"?t.ritual:null;if(!n||!GS(e))return null;if(e.kind==="sprint_ritual")return n.approval_mode==="gate"?n.attestation?null:n:n.attestation&&!n.attestation.approved_at?n:null;if(e.kind==="review_requested")return Pn(n)?n:null;const i=n.last_rejection&&!n.last_rejection.superseded_at;return!n.attestation&&!i?n:null}function WS(e){if(!Cu(e))return[];const t=fs(e);if(e.kind==="sprint_ritual"){if(!t)return[];const a=Bu(e,t);return wv(a,{approveAction:a==="review"?"approve-inbox-entry":"sign-off-inbox-entry",size:"sm",busy:hn.has(e.id),data:{entryId:e.id,ritualId:t.id,projectId:e.project_id,ritualName:t.name,...a==="gate"?{ritualArtifact:t.artifact||""}:{}}})}const n=zS(e)?`<button type="button" class="inbox-action-btn" data-action="comment-inbox-entry"
        data-entry-id="${m(e.id)}">Comment…</button>`:"";if(!t)return n?[n]:[];const i=e.kind==="review_requested",[s,o]=wv(i?"review":"gate",{approveAction:i?"approve-inbox-entry":"sign-off-inbox-entry",sendBackAction:"send-back-inbox-entry",size:"sm",sendBackClass:"inbox-action-btn",busy:hn.has(e.id),data:{entryId:e.id,ritualId:t.id,issueId:e.issue_id,ritualName:t.name,...i?{}:{ritualArtifact:t.artifact||""}}});return[s,o,n].filter(Boolean)}const YS=()=>["approve-inbox-entry","sign-off-inbox-entry","send-back-inbox-entry","comment-inbox-entry"].map(e=>`#${qe.id} [data-action="${e}"]`).join(", ");function Mv(e,t){document.querySelectorAll(YS()).forEach(n=>{n.dataset.entryId===e&&(t?(n.setAttribute("aria-disabled","true"),n.setAttribute("aria-busy","true")):(n.removeAttribute("aria-disabled"),n.removeAttribute("aria-busy")))})}async function Du(e,{comment:t=null}={}){if(hn.has(e))return!1;const n=ce().find(l=>l.id===e),i=n?fs(n):null;if(!i)return n&&E("This is no longer waiting on a decision from you.","error"),!1;const s=Bu(n,i)==="review",o=n.kind==="sprint_ritual";hn.add(e),Mv(e,!0);const a=`${s?"approve":"sign off on"} ${i.name}`;try{t&&s&&ds.get(e)!==t&&(Qn(await g.createComment(n.issue_id,t)),ds.set(e,t)),o?s?await g.approveAttestation(i.id,n.project_id):await g.completeGateRitual(i.id,n.project_id,t||null):s?await g.approveTicketRitual(i.id,n.issue_id):await g.completeTicketGateRitual(i.id,n.issue_id,t||null)}catch(l){return hn.delete(e),Mv(e,!1),I(a,l),ms(n,{force:!0}),!1}hn.delete(e),Ct.delete(e),ds.delete(e);const r=n.issue_identifier?` on ${n.issue_identifier}`:"";return o&&US(n.project_id),E(`${s?"Approved":"Signed off on"} ${i.name}${r}.`,"success"),hi(e),!0}function QS(e){if(hn.has(e.entryId))return;const t=ce().find(s=>s.id===e.entryId);if((t==null?void 0:t.kind)==="sprint_ritual"){const s=e.entryId,o=fs(t);sh(e.ritualId,e.projectId,e.ritualName,e.ritualArtifact||"",()=>{Ct.delete(s),hi(s)},!!(o!=null&&o.note_required),()=>ms(t,{force:!0}));return}const n=t?fs(t):null,i=!!(n!=null&&n.note_required);if(e.ritualArtifact||i){const s=e.entryId;ah(e.ritualId,e.issueId,e.ritualName,e.ritualArtifact||"",()=>{Ct.delete(s),hi(s)},i,()=>{t&&ms(t,{force:!0})});return}Du(e.entryId)}function ZS(e){const t=e.entryId;hn.has(t)||oh(e.ritualId,e.issueId,e.ritualName,()=>{Ct.delete(t),hi(t)})}function XS(e){const t=ce().find(c=>c.id===e);if(!t||!t.issue_id||hn.has(e))return;const n=fs(t),i=!!n&&!(t.kind==="gate_pending"&&n.artifact),s=t.kind==="review_requested"?"Comment and approve":"Comment and sign off",o=t.issue_identifier||"the ticket";document.getElementById("modal-title").textContent=`Comment on ${o}`,document.getElementById("modal-content").innerHTML=`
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
    `;const a=document.getElementById("inbox-comment-form"),r=document.getElementById("inbox-comment-text"),l=document.getElementById("inbox-comment-error");r.addEventListener("input",()=>{r.value.trim()&&l.classList.add("hidden")}),r.addEventListener("keydown",c=>{if(c.key==="Enter"&&(c.metaKey||c.ctrlKey)){c.preventDefault();const d=a.querySelector('button.btn-primary[type="submit"]');a.requestSubmit?a.requestSubmit(d||void 0):d==null||d.click()}}),a.addEventListener("submit",async c=>{var v,w;if(c.preventDefault(),!r.value.trim()){l.classList.remove("hidden"),r.focus();return}const d=[...a.querySelectorAll('button[type="submit"]')];d.forEach(y=>{y.disabled=!0});const p=((v=c.submitter)==null?void 0:v.value)==="decide";if(await JS(e,r.value,{decide:p})){F();return}d.forEach(y=>{document.contains(y)&&(y.disabled=!1)});const h=ce().find(y=>y.id===e);(!h||!fs(h))&&((w=a.querySelector('button[value="decide"]'))==null||w.remove())}),z(),r.focus()}async function JS(e,t,{decide:n=!1}={}){const i=(t||"").trim(),s=ce().find(a=>a.id===e);if(!i||!s||!s.issue_id)return!1;if(n)return Du(e,{comment:i});if(ds.get(e)===i)return ds.delete(e),E(`Comment posted on ${s.issue_identifier||"the ticket"}.`,"success"),!0;let o;try{o=await g.createComment(s.issue_id,i)}catch(a){return I(`comment on ${s.issue_identifier||"the ticket"}`,a),!1}return Qn(o),E(`Comment posted on ${s.issue_identifier||"the ticket"}.`,"success"),!0}const e1='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>',t1='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="12" height="3" rx="1"/><path d="M3 6v6.5a1 1 0 001 1h8a1 1 0 001-1V6M6.5 9h3"/></svg>';function n1(e){const t=[...(e||"").trim()][0];return t?t.toUpperCase():"•"}function dl(e){const t=!e.read_at,n=e.id===Se,i=TS[e.kind]||e.kind,s=`badge badge-inbox-${e.kind}`,o=e.kind==="sprint_ritual"&&e.project_id?le().find(c=>c.id===e.project_id):null,a=e.issue_identifier||e.document_title||(o==null?void 0:o.name)||"",r=[`data-entry-id="${m(e.id)}"`,e.issue_id?`data-issue-id="${m(e.issue_id)}"`:"",e.document_id?`data-document-id="${m(e.document_id)}"`:""].filter(Boolean).join(" "),l=`inbox-panel-${e.id}`;return`
        <div class="inbox-row${t?" inbox-row-unread":""}${n?" inbox-row-expanded":""}"
             ${r}>
            <div class="inbox-row-main">
                <button type="button" class="inbox-row-toggle" data-action="toggle-inbox-expand"
                        data-entry-id="${m(e.id)}"
                        aria-expanded="${n?"true":"false"}"${n?` aria-controls="${m(l)}"`:""}>
                    ${t?'<span class="inbox-row-unread-dot" title="Unread"></span>':'<span class="inbox-row-dot-spacer" aria-hidden="true"></span>'}
                    <span class="inbox-row-avatar" aria-hidden="true">${u(n1(e.source_user_name))}</span>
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
                ${n?i1(e,a,l):""}
            </div>
            <div class="inbox-row-meta">
                <span class="inbox-row-hover-actions">
                    ${t?`<button type="button" class="inbox-row-action" data-action="mark-inbox-read"
                        data-entry-id="${m(e.id)}" title="Mark read" aria-label="Mark read">${e1}</button>`:""}
                    ${e.archived_at?"":`<button type="button" class="inbox-row-archive inbox-row-action" data-action="archive-inbox-entry"
                        data-entry-id="${m(e.id)}" title="Archive (e)" aria-label="Archive">${t1}</button>`}
                </span>
                <span class="inbox-row-time">${u(_k(e.created_at))}</span>
            </div>
        </div>
    `}function i1(e,t,n){const i=e.kind==="assignment"&&e.source_user_id&&e.issue_id,s=e.issue_id||e.document_id,o=e.source_user_name,a=t?`Open ${u(t)}`:"Open",r=Cu(e),l=[...r?WS(e):[],i?`<button type="button" class="inbox-action-btn" data-action="reassign-inbox-entry"
                    data-entry-id="${m(e.id)}"${cs.has(e.id)?' aria-disabled="true" aria-busy="true"':""}>Reassign back${o?` to ${u(o)}`:""}</button>`:"",s?`<button type="button" class="inbox-action-btn" data-action="open-inbox-full"
                    data-entry-id="${m(e.id)}"
                    ${e.issue_id?`data-issue-id="${m(e.issue_id)}"`:""}
                    ${e.document_id?`data-document-id="${m(e.document_id)}"`:""}>${a}</button>`:"",e.archived_at?"":`<button type="button" class="inbox-action-btn" data-action="archive-inbox-entry"
                data-entry-id="${m(e.id)}">Archive</button>`].filter(Boolean).join(""),c=r?VS(e):null,d=KS[e.kind],p=o&&e.source_user_id!==e.recipient_user_id,f=c?c.meta:p&&d?Dv(o,d):"",h=c?c.body:e.body?`<div class="inbox-expanded-body">${u(e.body)}</div>`:"";return`
        <div class="inbox-row-expanded-panel" id="${m(n)}" role="region"
             aria-label="${m(e.title)}">
            ${f?`<div class="inbox-expanded-source">${f}</div>`:""}
            ${h||""}
            ${(c==null?void 0:c.after)||""}
            <div class="inbox-action-bar">${l}</div>
        </div>
    `}const Rv={all:{noun:"items",heading:"Inbox zero",description:"Approvals, mentions, assignments, and more will show up here."},approvals:{noun:"approvals",heading:"Nothing to approve",description:"Reviews, gates and sprint rituals waiting on you show up here. Rituals are the checks a project runs when tickets are claimed or closed and when a sprint closes."},mentions:{noun:"mentions",heading:"No mentions",description:"Comments that @mention you will show up here."},assigned:{noun:"assignments",heading:"Nothing newly assigned",description:"Tickets someone assigns to you will show up here."}};function hs(){const e=document.getElementById(qe.id);if(!e)return;const t=ce();if(qe.id!==ll){e.innerHTML=t.length?t.map(dl).join(""):qe.empty||"";return}if(t.length===0){const n=Rv[lt]||Rv.all;e.innerHTML=X({icon:W.inbox,heading:Wt?`No unread ${n.noun}`:n.heading,description:Wt?"Nothing unread right now.":n.description});return}e.innerHTML=o1(t)}function s1(e,t=new Date){const n=new Date(e);if(Number.isNaN(n.getTime()))return"Older";const i=o=>new Date(o.getFullYear(),o.getMonth(),o.getDate()).getTime(),s=Math.round((i(t)-i(n))/864e5);return s<=0?"Today":s===1?"Yesterday":s<7?"Last 7 days":"Older"}function o1(e){let t="";if(lt==="approvals"){const i=[];for(;e.length&&e[0].kind==="sprint_ritual";)i.push(e[0]),e=e.slice(1);i.length&&(t=`
        <section class="inbox-group inbox-sprint-close" aria-labelledby="inbox-group-sprint">
            <h3 class="inbox-group-header" id="inbox-group-sprint">Sprint close <span class="section-count">${i.length}</span></h3>
            <p class="inbox-group-note text-muted">The sprint closes when these are done.</p>
            ${i.map(s=>dl(s)).join("")}
        </section>`)}const n=[];for(const i of e){const s=s1(i.created_at),o=n[n.length-1];o&&o.label===s?o.entries.push(i):n.push({label:s,entries:[i]})}return t+n.map((i,s)=>`
        <section class="inbox-group" aria-labelledby="inbox-group-${s}">
            <h3 class="inbox-group-header" id="inbox-group-${s}">${u(i.label)}</h3>
            ${i.entries.map(o=>dl(o)).join("")}
        </section>
    `).join("")}async function a1(e){var s;const t=ce().find(o=>o.id===e);if(!t||t.read_at)return;const n=new Date().toISOString();_t.set(e,{readAt:n,confirmedAfter:null});try{await g.markInboxRead(e)}catch(o){((s=_t.get(e))==null?void 0:s.readAt)===n&&_t.delete(e);const a=ce().find(r=>r.id===e);a&&a.read_at===n&&(a.read_at=null,Ot([...ce()]),On([e])),console.error("Failed to mark inbox entry read:",o);return}Au(e);const i=ce().find(o=>o.id===e);i&&!i.read_at?(i.read_at=n,Ot([...ce()]),ao(Math.max(0,Xa()-1)),ps(),On([e])):us()}async function r1(){const e=A();if(!(!e||lt!=="all"))try{await g.markAllInboxRead(e.id);const t=new Date().toISOString();for(const n of ce())n.read_at||_t.set(n.id,{readAt:t,confirmedAfter:ls});Ot(ce().map(n=>({...n,read_at:n.read_at||t}))),ao(0),ps(),hs(),C()==="inbox"&&fi({background:!0})}catch(t){I("mark all inbox entries read",t)}}function l1(e){e.entryId&&a1(e.entryId),e.issueId?ve(e.issueId):e.documentId&&ke(e.documentId)}function c1(e){var n,i;const t=(n=e==null?void 0:e.dataset)==null?void 0:n.entryId;t&&((i=ce().find(s=>s.id===t))!=null&&i.archived_at||hi(t))}function d1(e){var t;(t=e==null?void 0:e.dataset)!=null&&t.entryId&&Sv(e.dataset.entryId)}const u1='a[href], button, input, textarea, select, label, summary, [contenteditable]:not([contenteditable="false"])';function p1(e,t){if(!e||e===t||!e.closest)return!1;const n=e.closest(u1);return n&&n!==t&&(t!=null&&t.contains(n))?!0:!!e.closest(".inbox-row-expanded-panel")}function m1(e){var n;const t=typeof window<"u"?(n=window.getSelection)==null?void 0:n.call(window):null;return!t||t.isCollapsed||t.toString()===""||!e?!1:e.contains(t.anchorNode)||e.contains(t.focusNode)}typeof document<"u"&&document.addEventListener("toggle",e=>{var n;const t=e.target;!((n=t==null?void 0:t.classList)!=null&&n.contains("inbox-decision-asks"))||!t.dataset.entryId||(t.open?rl.add(t.dataset.entryId):rl.delete(t.dataset.entryId))},!0),se({"toggle-inbox-expand":(e,t,n)=>{var i;e.type==="keydown"&&e.defaultPrevented||e.type==="click"&&m1((i=n==null?void 0:n.closest)==null?void 0:i.call(n,".inbox-row"))||p1(e.target,n)||(e.preventDefault(),t.entryId&&Sv(t.entryId))},"open-inbox-full":(e,t)=>{e.preventDefault(),l1(t)},"reassign-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&qS(t.entryId)},"close-inbox-reassign":e=>{e.preventDefault(),F()},"archive-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&hi(t.entryId)},"toggle-inbox-unread-filter":()=>OS(),"set-inbox-filter":(e,t)=>Av(t.filter==="unread"),"mark-inbox-read":(e,t)=>{e.preventDefault(),t.entryId&&jS(t.entryId)},"mark-all-inbox-read":()=>r1(),"set-inbox-kind":(e,t)=>HS(t.kind),"approve-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&Du(t.entryId)},"sign-off-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&QS(t)},"send-back-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&ZS(t)},"close-inbox-comment":e=>{e.preventDefault(),F()},"comment-inbox-entry":(e,t)=>{e.preventDefault(),t.entryId&&XS(t.entryId)},"retry-inbox-decision":(e,t)=>{e.preventDefault();const n=ce().find(i=>i.id===t.entryId);n&&ms(n,{force:!0})},"retry-load-inbox":()=>fi({focusFirst:!0})});let ea=[],gs=[],gi=[];function Mu(){return ea}function jv(e){ea=Array.isArray(e)?e:[],Pv()}function Et(){return gs}async function ul(e=null){try{ea=await(e||g.getMyTeams()),Pv()}catch(t){I("load teams",t)}}function Pv(){const e=document.getElementById("team-list");ea.length===0?e.innerHTML='<div class="dropdown-item" style="color: var(--text-secondary)">No teams yet</div>':e.innerHTML=ea.map(t=>`
            <button class="dropdown-item" data-action="select-team" data-team-json="${m(JSON.stringify(t))}">${u(t.name)}</button>
        `).join("")}async function pl(e,t=!1,{seed:n=null}={}){vi=null,Di(e),Hv(),document.getElementById("current-team-name").textContent=e.name;const i=document.getElementById("mobile-team-name");i&&(i.textContent=e.name);const s=document.getElementById("team-description-text");if(s&&(s.textContent=e.description||""),document.getElementById("team-dropdown").classList.add("hidden"),nh(e.id),n&&h1(n)){let o=!1;try{g1(n),vi=e.id,t?Zc():O(C()||"my-issues"),o=!0}catch(a){console.error("Failed to paint from the boot cache:",a),vi=null}if(o){qv(e).catch(a=>console.error("Failed to refresh team data:",a));return}}await qv(e),t?Zc():O(C()||"my-issues")}let vi=null;function f1(){var e;return vi&&vi===((e=A())==null?void 0:e.id)?vi:null}async function qv(e){var t;await Promise.all([wt(),M1(),b1(),m_(),us()]),((t=A())==null?void 0:t.id)===e.id&&(vi=e.id)}function h1(e){const t=new URLSearchParams(window.location.search).get("project"),n=t==null?void 0:t.toUpperCase();return!t||Array.isArray(e.projects)&&e.projects.some(i=>i.id===t||typeof i.key=="string"&&i.key.toUpperCase()===n)}function g1(e){Ck(Array.isArray(e.projects)?e.projects:[]),Ef(),_f(),so(Array.isArray(e.labels)?e.labels:[]),gs=Array.isArray(e.members)?e.members:[],u_(e.agents),ho(Et,pt),qi(),C_(e.issues)}function Nv(){document.getElementById("team-dropdown").classList.toggle("hidden")}function v1(){document.getElementById("user-dropdown").classList.toggle("hidden")}async function b1(){var t,n;const e=(t=A())==null?void 0:t.id;if(e)try{const i=await g.getTeamMembers(e);if(((n=A())==null?void 0:n.id)!==e)return;gs=i,ho(Et,pt),qi()}catch(i){console.error("Failed to load team members:",i),I("load team members",i)}}function y1(){return Array(3).fill(0).map(()=>`
        <div class="skeleton-list-item">
            <div style="flex: 1">
                <div class="skeleton skeleton-title"></div>
            </div>
        </div>
    `).join("")}let Ru=0;async function Ov(){var n,i;const e=(n=A())==null?void 0:n.id;if(!e)return;const t=++Ru;try{const s=await g.getTeamMembers(e);if(t!==Ru||((i=A())==null?void 0:i.id)!==e)return;gs=s,ho(Et,pt),qi()}catch(s){if(t!==Ru)return;gs=[],I("load team members",s)}w1()}function vs(){var n;const e=(n=te())==null?void 0:n.id,t=gs.find(i=>i.user_id===e);return(t==null?void 0:t.role)==="admin"||(t==null?void 0:t.role)==="owner"}function w1(){var t;const e=vs();for(const n of["invite-member-btn","edit-team-btn"])(t=document.getElementById(n))==null||t.classList.toggle("hidden",!e)}let ml=0;async function fl(){var i;if(!A())return;const e=++ml,t=A().id,n=document.getElementById("team-invitations-list");n&&(n.innerHTML=y1());try{const s=await g.getTeamInvitations(t);if(e!==ml||((i=A())==null?void 0:i.id)!==t)return;gi=s,ju()}catch(s){if(e!==ml)return;if((s==null?void 0:s.status)===403){gi=[],ju();return}console.error("Failed to load team invitations:",s),Fv(!0),document.getElementById("team-invitations-list").innerHTML=`
      <div class="empty-state empty-state-error" style="padding: 1rem">
        <h3>Couldn't load invitations</h3>
        <button class="btn btn-secondary btn-small" data-action="retry-load-team-invitations">Retry</button>
      </div>
    `}}function Hv(){ml++,gi=[],ju()}function Fv(e){var t;(t=document.getElementById("people-invitations"))==null||t.classList.toggle("hidden",!e)}function ju(){const e=document.getElementById("team-invitations-list");if(!e)return;const t=document.getElementById("people-invitations-count");if(t&&(t.textContent=String(gi.length)),Fv(gi.length>0),gi.length===0){e.innerHTML="";return}const n=vs();e.innerHTML=gi.map(i=>`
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
    `).join("")}function Uv(){document.getElementById("modal-title").textContent="Invite Team Member",document.getElementById("modal-content").innerHTML=`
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
    `,z()}async function $1(e){e.preventDefault();const t=document.getElementById("invite-email").value,n=document.getElementById("invite-role").value;try{const i=await g.createInvitation(A().id,t,n);if(await fl(),i&&i.accept_url)return E1(t,_1(i.accept_url),i.email_queued===!0),!1;F(),E("Invitation created. An email was queued; delivery isn't confirmed.","info")}catch(i){k1(i)?E(`${i.message} Its Cancel button is under Pending Invitations.`,"error"):I("send invitation",i)}return!1}function k1(e){if((e==null?void 0:e.status)!==409)return!1;const t=e.detail;return t&&typeof t=="object"?t.error_code==="invitation_pending":typeof t=="string"&&t.includes("pending invitation")}function Gv(e){let t=String(e??"").trim();if(!t||/[/?#@\\\s%]/.test(t))return!1;t.includes(":")&&!t.startsWith("[")&&(t=`[${t}]`);let n;try{n=new URL(`http://${t}/`).hostname}catch{return!1}return n=n.replace(/\.$/,""),n==="localhost"||n.endsWith(".localhost")||/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(n)||n==="0.0.0.0"?!0:/^\[::(1|ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}|ffff:0:0)?\]$/.test(n)}function _1(e,t=window.location.origin){let n,i;try{n=new URL(e),i=new URL(t)}catch{return e}return!Gv(n.hostname)||Gv(i.hostname)?e:i.origin+n.pathname}function E1(e,t,n=!1){var o;const i=u(e),s=n?`An email was queued to ${i}; delivery isn't confirmed, so you can also pass on this link. You won't be able to see it again.`:`This server does not send email: send this link to ${i} yourself. You won't be able to see it again.`;document.getElementById("modal-title").textContent="Invitation Created",document.getElementById("modal-content").innerHTML=`
        <div class="api-key-created">
            <p class="warning-text">${s}</p>
            <div class="api-key-display">
                <code id="invite-link">${u(t)}</code>
                <button type="button" class="btn btn-secondary" data-action="copy-invite-link">Copy link</button>
            </div>
            <button type="button" class="btn btn-secondary" data-action="dismiss-invite-link">Done</button>
        </div>
    `,Xe()||z(),(o=document.querySelector('[data-action="copy-invite-link"]'))==null||o.focus(),zv()}function zv(e="invite-link"){const t=document.getElementById("modal-overlay");if(!t||typeof MutationObserver>"u")return;const n=new MutationObserver(()=>{if(!t.classList.contains("hidden"))return;n.disconnect(),document.getElementById(e)&&(document.getElementById("modal-content").innerHTML="")});n.observe(t,{attributes:!0,attributeFilter:["class"]})}async function x1(){const e=document.getElementById("invite-link");if(e)try{await navigator.clipboard.writeText(e.textContent),E("Invitation link copied","success")}catch{const t=document.createRange();t.selectNodeContents(e);const n=window.getSelection();n.removeAllRanges(),n.addRange(t),E("Could not copy: the link is selected, copy it by hand","error")}}async function I1(e){let t;try{t=await g.issueInvitationVerificationCode(A().id,e)}catch(n){I("get a verification code",n);return}T1(t)}function S1(e,t){const n=new Date(e).getTime(),i=new Date(t).getTime();if(Number.isNaN(n)||Number.isNaN(i))return"invitation time unknown";const s=Math.abs(n-i)/1e3;let o;return s<3600?o=`${Math.max(1,Math.round(s/60))} min`:s<2*86400?o=`${Math.round(s/3600)} h`:o=`${Math.round(s/86400)} days`,`${o} ${n>=i?"after":"before"} the invitation was created`}function T1(e){const t=(e==null?void 0:e.account)||{},n=t.created_at?new Date(t.created_at).toLocaleString():"",i=S1(t.created_at,e==null?void 0:e.invitation_created_at),s=e!=null&&e.expires_at?new Date(e.expires_at).toLocaleTimeString():"";document.getElementById("modal-title").textContent="Invitation Code",document.getElementById("modal-content").innerHTML=`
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
    `,Xe()||z(),zv("invitation-code")}async function L1(e){if(confirm("Are you sure you want to remove this member?"))try{await g.removeMember(A().id,e),await Ov(),E("Member removed!","success"),window.dispatchEvent(new CustomEvent("chaotic:member-removed",{detail:{userId:e}}))}catch(t){I("remove member",t)}}async function A1(e){try{await g.deleteInvitation(A().id,e),await fl(),E("Invitation canceled!","success")}catch(t){I("cancel invitation",t)}}function Vv(){Nv(),document.getElementById("modal-title").textContent="Create Team",document.getElementById("modal-content").innerHTML=`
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
    `,z()}function C1(){A()&&(document.getElementById("modal-title").textContent="Edit Team",document.getElementById("modal-content").innerHTML=`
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
    `,z())}async function B1(e){e.preventDefault();const t={name:document.getElementById("team-name").value,key:document.getElementById("team-key").value.toUpperCase(),description:document.getElementById("team-description").value};try{const n=await g.createTeam(t);await ul(),await pl(n),F(),E("Team created!","success")}catch(n){I("create team",n)}return!1}async function D1(e){if(e.preventDefault(),!A())return!1;const t={name:document.getElementById("team-name").value,description:document.getElementById("team-description").value};try{const n=await g.updateTeam(A().id,t);Di(n),document.getElementById("current-team-name").textContent=n.name;const i=document.getElementById("team-description-text");i&&(i.textContent=n.description||""),await ul(),F(),E("Team updated!","success")}catch(n){I("update team",n)}return!1}async function M1(){var t,n;const e=(t=A())==null?void 0:t.id;if(e)try{const i=await g.getLabels(e);if(((n=A())==null?void 0:n.id)!==e)return;so(i)}catch(i){console.error("Failed to load labels:",i),I("load labels",i)}}document.addEventListener("click",e=>{if(!e.target.closest(".team-selector")&&!e.target.closest("#team-dropdown")){const t=document.getElementById("team-dropdown");t&&t.classList.add("hidden")}if(!e.target.closest(".user-menu")&&!e.target.closest("#user-dropdown")){const t=document.getElementById("user-dropdown");t&&t.classList.add("hidden")}}),se({"select-team":(e,t)=>{pl(JSON.parse(t.teamJson))},"remove-member":(e,t)=>{e!=null&&e.type&&e.type!=="click"||L1(t.userId)},"delete-invitation":(e,t)=>{e!=null&&e.type&&e.type!=="click"||A1(t.invitationId)},"issue-invitation-code":(e,t)=>{e!=null&&e.type&&e.type!=="click"||I1(t.invitationId)},"retry-load-team-invitations":()=>{fl()},"invite-member":e=>{$1(e)},"copy-invite-link":()=>{x1()},"dismiss-invite-link":()=>{F()},"create-team":e=>{B1(e)},"update-team":e=>{D1(e)}});let Qt=null,gn=0,bs=null,ys=null,ta=null,Pu=!1;function R1(){return S$()}function Kv(){T$()}function Wv(e){const t=e.trim().toUpperCase().split(/\s+/).filter(Boolean);return t.length===0?"":t.length===1?t[0].substring(0,4):t.slice(0,4).map(n=>n[0]).join("")}function j1(){Qt||(Qt=document.createElement("div"),Qt.id="onboarding-overlay",Qt.className="onboarding-overlay",document.getElementById("app").appendChild(Qt))}function na(){if(!Qt)return;const e=Pu?Qv():Yv(),t=e[gn],n=e.map((i,s)=>`<span class="onboarding-dot${s===gn?" active":""}${s<gn?" completed":""}"></span>`).join("");Qt.innerHTML=`
        <div class="onboarding-container">
            <div class="onboarding-progress">${n}</div>
            <div class="onboarding-step">
                ${t.html}
            </div>
        </div>
    `,t.onMount&&t.onMount()}function Yv(){return[{html:`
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
            `,onMount(){const e=document.getElementById("onboarding-team-name"),t=document.getElementById("onboarding-team-key");e.addEventListener("input",()=>{t.dataset.manual||(t.value=Wv(e.value))}),t.addEventListener("input",()=>{t.dataset.manual="true"}),e.focus()}},{html:`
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
            `,onMount(){const e=document.getElementById("onboarding-project-name"),t=document.getElementById("onboarding-project-key");e.addEventListener("input",()=>{t.dataset.manual||(t.value=Wv(e.value))}),t.addEventListener("input",()=>{t.dataset.manual="true"}),e.focus()}},{html:`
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
            `,onMount(){const e=document.getElementById("onboarding-done-team"),t=document.getElementById("onboarding-done-project"),n=document.getElementById("onboarding-done-issue");e&&bs&&(e.textContent=`${bs.name} (${bs.key})`),t&&ys&&(t.textContent=`${ys.name} (${ys.key})`),n&&ta&&(n.textContent=`${ta.identifier} - ${ta.title}`)}}]}function Qv(){const e='<div class="onboarding-skip"><a href="#" data-action="onboarding-finish">Close tour</a></div>';return[{html:`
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
            `}]}function qu(e,t){const n=document.getElementById(e);n&&(n.textContent=t,n.classList.remove("hidden"))}function Nu(e){const t=document.getElementById(e);t&&(t.textContent="",t.classList.add("hidden"))}function ws(e,t){const n=document.getElementById(e);n&&(n.disabled=t,t?(n.dataset.originalText=n.textContent,n.textContent="Creating..."):n.dataset.originalText&&(n.textContent=n.dataset.originalText))}function P1(){const e=Pu?Qv():Yv();gn<e.length-1&&(gn++,na())}function q1(){Kv(),Xv(),bi()}function N1(){Kv(),Xv(),bi()}async function O1(e){e.preventDefault(),Nu("onboarding-team-error"),ws("onboarding-team-submit",!0);const t=document.getElementById("onboarding-team-name").value.trim(),n=document.getElementById("onboarding-team-key").value.toUpperCase().trim();try{bs=await g.createTeam({name:t,key:n}),gn++,na()}catch(i){qu("onboarding-team-error",i.message||"Failed to create team"),ws("onboarding-team-submit",!1)}}async function H1(e){e.preventDefault(),Nu("onboarding-project-error"),ws("onboarding-project-submit",!0);const t=document.getElementById("onboarding-project-name").value.trim(),n=document.getElementById("onboarding-project-key").value.toUpperCase().trim();try{ys=await g.createProject(bs.id,{name:t,key:n}),gn++,na()}catch(i){qu("onboarding-project-error",i.message||"Failed to create project"),ws("onboarding-project-submit",!1)}}async function F1(e){e.preventDefault(),Nu("onboarding-issue-error"),ws("onboarding-issue-submit",!0);const t=document.getElementById("onboarding-issue-title").value.trim();try{ta=await g.createIssue(ys.id,{title:t}),gn++,na()}catch(n){qu("onboarding-issue-error",n.message||"Failed to create issue"),ws("onboarding-issue-submit",!1)}}function Zv(e=!1){Pu=e,gn=0,bs=null,ys=null,ta=null,j1(),na()}function Xv(){Qt&&(Qt.remove(),Qt=null)}function Jv(){L$(),Zv(!0)}se({"onboarding-next":e=>{e.preventDefault(),P1()},"onboarding-skip":e=>{e.preventDefault(),q1()},"onboarding-finish":e=>{e.preventDefault(),N1()},"onboarding-create-team":e=>{O1(e)},"onboarding-create-project":e=>{H1(e)},"onboarding-create-issue":e=>{F1(e)}});const eb="/oauth/consent/";function U1(e){if(!e||!e.startsWith(eb))return null;const t=e.slice(eb.length);return/^[A-Za-z0-9_-]{16,64}$/.test(t)?t:null}function G1(e){let t;try{t=new URL(e).protocol}catch{return!1}return e.startsWith(t)?t==="https:"||t==="http:"?!0:/^[a-z][a-z0-9+-]*(\.[a-z0-9+-]+)+:$/.test(t):!1}function z1(){let e=document.getElementById("oauth-consent-screen");return e||(e=document.createElement("div"),e.id="oauth-consent-screen",e.className="screen",(document.getElementById("app")||document.body).appendChild(e)),e}function V1(e){document.querySelectorAll(".screen").forEach(t=>t.classList.add("hidden")),e.classList.remove("hidden")}const tb={builtin:"Built-in sign-in",recognized:"Recognized app",cimd:"Identified by its website",unverified:"Unverified app (registered itself)"};function hl(e){const t=tb[e.trust]||tb.unverified,n=e.host?` · ${u(e.host)}`:"";return`<span class="oauth-badge oauth-badge-${m(e.trust)}">${u(t)}${n}</span>`}function K1(e,t){return e.teams.map(n=>`<option value="${m(n.id)}"${n.id===t?" selected":""}>${u(n.name)}</option>`).join("")}function W1(e,t){const n=e&&t?e.agents.find(o=>o.id===t):null;if(!n)return"";const i=n.owned_by_viewer?"Your agent":`${u(n.owner_name||"Another member")}'s agent`,s=n.active_api_keys?` It also has ${n.active_api_keys} active API key${n.active_api_keys===1?"":"s"}:
             disconnecting this app won't revoke them, and revoking them won't disconnect the app.`:"";return`${i}.${s}`}function nb(e,t){const n=['<option value="">Create a new agent</option>'];for(const i of e?e.agents:[]){const s=i.id===t?" selected":"",o=i.owned_by_viewer||!i.owner_name?"":` (${i.owner_name}'s)`;n.push(`<option value="${m(i.id)}"${s}>${u(i.name+o)}</option>`)}return n.join("")}function ib(e){return!e||e.projects.length===0?'<p class="oauth-muted">This team has no projects yet.</p>':e.projects.map(t=>`
        <label class="oauth-check">
            <input type="checkbox" name="oauth-project" value="${m(t.id)}">
            <span>${u(t.name)} <span class="oauth-muted">${u(t.key)}</span></span>
        </label>`).join("")}function Y1(e){return e.policies.map(t=>{const n=t.available&&t.requested,i=t.available?t.requested?"":" (not requested by the app)":" (coming soon)";return`
        <label class="oauth-check${n?"":" oauth-disabled"}">
            <input type="radio" name="oauth-policy" value="${m(t.name)}"
                ${n?"":"disabled"} ${t.name==="write"&&n?"checked":""}>
            <span>${u(t.name)}${u(i)}</span>
        </label>`}).join("")}function Q1(e,t){const n=u(t.client.name),i=t.offline_access?`<p class="oauth-note">You stay signed in on this device while you use the app at least once every
             ${t.refresh_idle_days} days, for at most ${t.refresh_absolute_days} days. You can sign
             the device out at any time from Connected apps.</p>`:"";e.innerHTML=`
        <div class="oauth-consent oauth-app-sign-in">
            <h1>Sign in to <span class="oauth-app">${n}</span> as you?</h1>
            <p>${hl(t.client)}</p>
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
        </div>`}function Z1(e,t){if(t.acts_as==="person"){Q1(e,t);return}const n=t.suggested_team_id||t.teams[0]&&t.teams[0].id||"",i=t.teams.find(l=>l.id===n),s=u(t.client.name),o=t.offline_access?`<p class="oauth-note">The app asked to stay connected while you're away. It stays connected while it
             is used at least once every ${t.refresh_idle_days} days, for at most
             ${t.refresh_absolute_days} days. You can disconnect it at any time.</p>`:"",a=t.loopback_redirect?`<p class="oauth-warning">The approval goes to a program on <strong>this computer</strong>
             (${u(t.redirect_host)}). Approve only if you just started connecting an app here.</p>`:"",r=t.teams.length===0;e.innerHTML=`
        <div class="oauth-consent">
            <h1>Connect <span class="oauth-app">${s}</span> to Chaotic?</h1>
            <p>${hl(t.client)}</p>
            <p class="oauth-redirect">Approving sends access to
                <strong class="oauth-redirect-host">${u(t.redirect_host)}</strong></p>
            ${a}
            <form id="oauth-consent-form">
                <fieldset>
                    <legend>Team</legend>
                    <select id="oauth-team" ${r?"disabled":""}>${K1(t,n)}</select>
                    ${r?'<p class="oauth-warning">You need to belong to a team first.</p>':""}
                </fieldset>
                <fieldset>
                    <legend>Acts as</legend>
                    <select id="oauth-agent">${nb(i,t.suggested_agent_id)}</select>
                    <input id="oauth-agent-name" type="text" maxlength="255"
                        value="${m(t.default_agent_name)}" aria-label="New agent name">
                    <p id="oauth-agent-info" class="oauth-note hidden"></p>
                    <p class="oauth-muted">The app works as this agent, not as you. A new agent is yours
                        and can be disconnected on its own.</p>
                </fieldset>
                <fieldset>
                    <legend>Projects</legend>
                    <p class="oauth-muted">Leave all unchecked to allow every project in the team.</p>
                    <div id="oauth-projects">${ib(i)}</div>
                </fieldset>
                <fieldset>
                    <legend>Access</legend>
                    ${Y1(t)}
                </fieldset>
                ${o}
                <p id="oauth-error" class="oauth-warning hidden" role="alert"></p>
                <div class="oauth-actions">
                    <button type="button" id="oauth-deny" class="btn btn-secondary">Deny</button>
                    <button type="submit" id="oauth-approve" class="btn btn-primary" ${r?"disabled":""}>
                        Approve</button>
                </div>
            </form>
        </div>`,Ou(e,t)}function Ou(e,t){var o;const n=e.querySelector("#oauth-agent"),i=e.querySelector("#oauth-agent-name");n&&i&&i.classList.toggle("hidden",n.value!=="");const s=e.querySelector("#oauth-agent-info");if(s&&n&&t){const a=(o=e.querySelector("#oauth-team"))==null?void 0:o.value,r=W1(t.teams.find(l=>l.id===a),n.value);s.innerHTML=r,s.classList.toggle("hidden",r==="")}}function X1(e){if(e.querySelector(".oauth-app-sign-in-form"))return{policy:"write"};const n=e.querySelector("#oauth-agent").value||null,i=[...e.querySelectorAll('input[name="oauth-project"]:checked')].map(a=>a.value),s=e.querySelector('input[name="oauth-policy"]:checked'),o={team_id:e.querySelector("#oauth-team").value,agent_id:n,project_ids:i.length?i:null,policy:s?s.value:"write"};if(!n){const a=e.querySelector("#oauth-agent-name").value.trim();a&&(o.agent_name=a)}return o}function J1(e,t){const n=e.querySelector("#oauth-error");n&&(n.textContent=t,n.classList.remove("hidden"))}function ia(e,t){e.innerHTML=`
        <div class="oauth-consent">
            <h1>This connection request can't be used</h1>
            <p>${u(t)}</p>
            <p>Start connecting the app again from the app itself.</p>
        </div>`}function eT(e,t){e.innerHTML=`
        <div class="oauth-consent">
            <h1>Sign in again to continue</h1>
            <p>To approve an app, sign in to Chaotic in this browser. A login made by the command-line tool
                can't approve apps.</p>
            <div class="oauth-actions">
                <button type="button" id="oauth-sign-in-again" class="btn btn-primary">Sign in again</button>
            </div>
        </div>`,e.querySelector("#oauth-sign-in-again").addEventListener("click",()=>{g.logout(),t()})}function tT(e,t,n,i){var r,l,c;const s=e.querySelector("#oauth-team");s==null||s.addEventListener("change",()=>{const d=n.teams.find(p=>p.id===s.value);e.querySelector("#oauth-agent").innerHTML=nb(d,null),e.querySelector("#oauth-projects").innerHTML=ib(d),Ou(e,n)}),(r=e.querySelector("#oauth-agent"))==null||r.addEventListener("change",()=>Ou(e,n));let o=!1;const a=async d=>{if(!o){o=!0;try{const p=d?await g.approveOAuthRequest(t,X1(e)):await g.denyOAuthRequest(t);if(!G1(p.redirect)){ia(e,"The app's return address isn't one a browser should be sent to.");return}i(p.redirect)}catch(p){if(o=!1,p&&p.status===404){ia(e,"It has expired, was already answered, or belongs to someone else.");return}J1(e,p&&p.message||"Something went wrong")}}};(l=e.querySelector("#oauth-consent-form"))==null||l.addEventListener("submit",d=>{d.preventDefault(),a(!0)}),(c=e.querySelector("#oauth-deny"))==null||c.addEventListener("click",()=>a(!1))}async function nT(e,t=i=>window.location.assign(i),n=()=>window.location.reload()){const i=z1();V1(i),i.innerHTML='<div class="oauth-consent"><p>Loading…</p></div>';let s;try{s=await g.getOAuthRequest(e)}catch(o){o&&o.status===404?ia(i,"It has expired, was already answered, or belongs to someone else."):o&&o.status===403&&o.detail&&o.detail.error_code==="web_login_required"?eT(i,n):o&&o.status===403?ia(i,"Only a person signed in to Chaotic can approve an app."):ia(i,o&&o.message||"Something went wrong");return}Z1(i,s),tT(i,e,s,t)}const Hu="/invite/",sa="/invite",Fu="chaotic.inviteToken",sb="invite-auth-notice";let Uu=null;const iT="This invitation is no longer valid.",sT={owner:"an owner",admin:"an admin",member:"a member"};function oT(e){if(!e||!e.startsWith(Hu))return null;const t=e.slice(Hu.length).replace(/\/$/,"");return/^[A-Za-z0-9_-]{16,128}$/.test(t)?t:null}function ob(){const{pathname:e}=window.location,t=oT(e);if(t){Uu=t;try{sessionStorage.setItem(Fu,t)}catch{}return history.replaceState(null,"",sa),t}if(!ab(e))return null;let n=null;try{n=sessionStorage.getItem(Fu)}catch{}const i=n||Uu;return i&&/^[A-Za-z0-9_-]{16,128}$/.test(i)?i:null}function ab(e){return e===sa||e===`${sa}/`}function rb(e){return ab(e)||!!(e&&e.startsWith(Hu))}function Gu(){Uu=null;try{sessionStorage.removeItem(Fu)}catch{}}function aT(e){const t=e||"",n=t.indexOf("@"),i=n===-1?"":t.slice(0,n),s=n===-1?"":t.slice(n+1);return!i||!s?"***":i.length===1?`***@${s}`:`${i[0]}***@${s}`}function rT(){let e=document.getElementById("invite-screen");return e||(e=document.createElement("div"),e.id="invite-screen",e.className="screen",(document.getElementById("app")||document.body).appendChild(e)),e}function zu(e){document.querySelectorAll(".screen").forEach(t=>t.classList.add("hidden")),e.classList.remove("hidden")}function lb(){const e=rT();return gl(),zu(e),e}function lT(){var e;(e=document.getElementById("invite-screen"))==null||e.classList.add("hidden"),gl()}function gl(){var e;(e=document.getElementById(sb))==null||e.remove()}function Vu(e){const t=e.invited_by_name?`<strong>${u(e.invited_by_name)}</strong> invited you to join`:"You have been invited to join",n=sT[e.role]||`a ${u(e.role)}`;return`
        <p class="invite-lead">${t}</p>
        <h1 class="invite-team">${u(e.team_name)}</h1>
        <p>on Chaotic, as ${n}.</p>
        <p class="invite-muted">Sent to <strong>${u(e.email_hint)}</strong>${cT(e)}</p>`}function cT(e){const t=new Date(e.expires_at);if(Number.isNaN(t.getTime()))return"";const n=t.toLocaleDateString(void 0,{year:"numeric",month:"long",day:"numeric"});return` · expires ${u(n)}`}const dT="Ask whoever invited you to send a new invitation.",uT="Reload the page to try again.";function Ku(e,t=iT,n=dT){e.innerHTML=`
        <div class="invite-page">
            <h1>${u(t)}</h1>
            <p class="invite-muted">${u(n)}</p>
            <div class="invite-actions">
                <a class="btn btn-secondary" href="/">Go to Chaotic</a>
            </div>
        </div>`}function pT(e){e.innerHTML=`
        <div class="invite-page">
            <h1>Open your invitation link again</h1>
            <p>This page doesn't have an invitation to show. Open the link in your
                invitation email again, all of it if it was split across lines.</p>
            <p class="invite-muted">If this happens each time you reload, your browser may be blocking
                site storage for Chaotic; open the link and accept without reloading.</p>
            <div class="invite-actions">
                <a class="btn btn-secondary" href="/">Go to Chaotic</a>
            </div>
        </div>`}function cb(){window.location.pathname!==sa&&history.replaceState(null,"",sa),pT(lb())}function mT(e,t){e.innerHTML=`
        <div class="invite-page">
            ${Vu(t)}
            <p>Sign in with that address to accept, or create an account with it.</p>
            <div class="invite-actions">
                <button type="button" id="invite-sign-up" class="btn btn-secondary">Create an account</button>
                <button type="button" id="invite-sign-in" class="btn btn-primary">Sign in to accept</button>
            </div>
        </div>`}function fT(e,t,n){const i=aT(n.email).toLowerCase()!==String(t.email_hint||"").toLowerCase(),s=`<p class="invite-muted">Signed in as <strong>${u(n.email)}</strong></p>`;if(i){e.innerHTML=`
            <div class="invite-page">
                ${Vu(t)}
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
            ${Vu(t)}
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
        </div>`}function hT(e){const t=new Date(e);return Number.isNaN(t.getTime())?"":t.toLocaleTimeString(void 0,{hour:"2-digit",minute:"2-digit"})}function gT(e,{onVerified:t,signOut:n}){const i=e.querySelector("#invite-verify"),s=e.querySelector("#invite-send-code"),o=e.querySelector("#invite-code-form"),a=e.querySelector("#invite-code"),r=e.querySelector("#invite-confirm-code"),l=e.querySelector("#invite-verify-status"),c=p=>{l.textContent=p,l.classList.remove("hidden")},d=()=>{var p;o.classList.remove("hidden"),(p=a.focus)==null||p.call(a)};s.addEventListener("click",async()=>{if(!s.disabled){s.disabled=!0;try{const p=await g.requestEmailVerification(),f=hT(p.expires_at);c(`We sent a code to ${p.email}${f?`; it works until ${f}`:""}.`),s.textContent="Send a new code",d()}catch(p){const f=p&&p.detail&&p.detail.error_code;if(p&&p.status===401){n();return}if(f==="email_already_verified"){t();return}c(p&&p.message||"Something went wrong"),p&&p.status===429&&d()}finally{s.disabled=!1}}}),o.addEventListener("submit",async p=>{var h;if(p.preventDefault(),r.disabled)return;const f=a.value.trim();if(f){r.disabled=!0;try{await g.confirmEmailVerification(f)}catch(v){r.disabled=!1;const w=v&&v.detail&&v.detail.error_code;v&&v.status===401?n():w==="email_already_verified"?t():(c(v&&v.message||"Something went wrong"),(h=a.select)==null||h.call(a));return}r.disabled=!1,i.classList.add("hidden"),t()}})}function vT(e,t){gl();const n=document.querySelector("#auth-screen .auth-container");if(!n)return;const i=document.createElement("div");i.id=sb,i.className="invite-auth-notice",i.innerHTML=`
        <p>Sign in or create an account to join <strong>${u(e.team_name)}</strong>.
            Use the address the invitation was sent to: <strong>${u(e.email_hint)}</strong>.</p>
        <p><a href="#" id="invite-back">Back to the invitation</a></p>`,n.insertBefore(i,n.firstChild),i.querySelector("#invite-back").addEventListener("click",s=>{s.preventDefault(),gl(),t()})}function vl(e,t){const n=e.querySelector("#invite-error");n&&(n.textContent=t,n.classList.remove("hidden"))}async function bT(e,{user:t=null,showAuth:n,enterTeam:i,signOut:s}={}){var d,p;const o=lb();o.innerHTML='<div class="invite-page"><p>Loading invitation…</p></div>';let a;try{a=await g.getInvitation(e)}catch(f){f&&f.status===404?(Gu(),Ku(o)):Ku(o,f&&f.message||"Something went wrong.",uT);return}if(!t){mT(o,a);const f=h=>{vT(a,()=>zu(o)),n(h)};o.querySelector("#invite-sign-in").addEventListener("click",()=>f("login")),o.querySelector("#invite-sign-up").addEventListener("click",()=>f("signup"));return}fT(o,a,t),(d=o.querySelector("#invite-sign-out"))==null||d.addEventListener("click",()=>s());const r=o.querySelector("#invite-accept");if(!r)return;let l=!1;const c=async f=>{var v,w;if(l)return;l=!0,r.disabled=!0;let h;try{h=f===void 0?await g.acceptInvitation(e):await g.acceptInvitation(e,f)}catch(y){l=!1,r.disabled=!1;const k=y&&y.detail&&y.detail.error_code;if(f!==void 0&&(k==="invalid_verification_code"||k==="invitation_code_expired"||y&&y.status===429)){vl(o,y&&y.message||"That code did not work."),(w=(v=o.querySelector("#invite-admin-code"))==null?void 0:v.select)==null||w.call(v);return}y&&y.status===401?s():y&&(y.status===404||y.status===400)?(Gu(),Ku(o)):y&&y.status===403&&y.detail&&y.detail.error_code==="email_unverified"?(vl(o,"Verify your email address to continue."),o.querySelector("#invite-accept-actions").classList.add("hidden"),o.querySelector("#invite-verify").classList.remove("hidden")):y&&y.status===403?vl(o,`This invitation is for a different email address. Only ${a.email_hint} can accept it.`):vl(o,y&&y.message||"Something went wrong");return}Gu(),db(o,a);try{await i(h.team_id,a.team_name)}catch(y){console.error("Joined the team but could not open it:",y),zu(o),db(o,a)}};r.addEventListener("click",()=>c()),(p=o.querySelector("#invite-admin-code-form"))==null||p.addEventListener("submit",f=>{f.preventDefault();const h=o.querySelector("#invite-admin-code").value.trim();h&&c(h)}),gT(o,{onVerified:()=>{o.querySelector("#invite-verify").classList.add("hidden"),o.querySelector("#invite-error").classList.add("hidden"),o.querySelector("#invite-accept-actions").classList.remove("hidden"),c()},signOut:s})}function db(e,t){e.innerHTML=`
        <div class="invite-page">
            <h1>You joined <span class="invite-team">${u(t.team_name)}</span></h1>
            <div class="invite-actions">
                <a class="btn btn-primary" href="/">Go to ${u(t.team_name)}</a>
            </div>
        </div>`}function Wu(e){return bT(e,{user:te(),showAuth:t=>{ra(),t==="signup"?hb():fb()},enterTeam:async(t,n)=>{history.replaceState(null,"","/"),lT(),await bi({teamId:t}),E(`You joined ${n}`,"success")},signOut:()=>{g.logout(),qt(null),Di(null),Wu(e)}})}async function ub(){const e=ob();if(e){await Wu(e);return}if(rb(window.location.pathname)){cb();return}ra()}async function bi({teamId:e,teamsRequest:t=null,snapshot:n=null}={}){var r,l;const i=U1(window.location.pathname);if(i){await nT(i);return}const s=ob();if(s){await Wu(s);return}if(rb(window.location.pathname)){cb();return}IT(),qf(),bl(),_T();const o=!e&&((l=(r=n==null?void 0:n.teams)==null?void 0:r.find)==null?void 0:l.call(r,c=>c.id===n.teamId));if(o){await yT(n,o,t);return}await ul(t);const a=Mu();if(a.length===0&&!R1()){Zv();return}a.length===0&&Zn("my-issues");try{if(a.length>0){const c=e&&a.find(d=>d.id===e)||a[0];await pl(c,!0)}}finally{Ff()}}async function yT(e,t,n){jv(e.teams);try{await pl(t,!0,{seed:e})}finally{Ff()}Promise.resolve(n||ul().then(Mu)).then(async i=>{var o;if(!Array.isArray(i))return;jv(i);const s=i.find(a=>a.id===t.id);if(!s){await $T(),window.location.reload();return}if(((o=A())==null?void 0:o.id)===s.id&&s.name!==A().name){Di(s);const a=document.getElementById("current-team-name");a&&(a.textContent=s.name)}},i=>console.error("Failed to refresh teams:",i))}const wT=2e3;let $s=null,pb=!1,mb=!1;function $T(){return mb=!0,clearTimeout($s),$s=null,Ic()}function Yu(){if(clearTimeout($s),$s=null,mb)return Promise.resolve();const e=te(),t=A();return!(e!=null&&e.id)||!(t!=null&&t.id)||Vm($c())!==e.id||f1()!==t.id?Promise.resolve():F$(e.id,{user:e,teams:Mu(),teamId:t.id,projects:le(),labels:Rc(),members:Et(),agents:pt(),issues:A_({maxQueries:3})})}function kT(){clearTimeout($s),$s=setTimeout(Yu,wT)}function _T(){pb||(pb=!0,E_(kT),document.addEventListener("visibilitychange",ET),window.addEventListener("pagehide",xT))}function ET(){document.visibilityState==="hidden"&&Yu()}function xT(){Yu()}let ks=null,oa=null,Bt=null,Dt=null;function aa(){ks||(ks=document.getElementById("auth-screen"),oa=document.getElementById("main-screen"),Bt=document.getElementById("login-form"),Dt=document.getElementById("signup-form"))}function ra(){aa(),ks&&ks.classList.remove("hidden"),oa&&oa.classList.add("hidden")}function IT(){aa(),ks&&ks.classList.add("hidden"),oa&&oa.classList.remove("hidden")}function fb(){aa(),Bt&&Bt.classList.remove("hidden"),Dt&&Dt.classList.add("hidden")}function hb(){aa(),Bt&&Bt.classList.add("hidden"),Dt&&Dt.classList.remove("hidden")}async function ST(e){e.preventDefault();const t=document.getElementById("login-email").value,n=document.getElementById("login-password").value;try{await g.login(t,n),qt(await g.getMe()),await bi(),E("Welcome back!","success")}catch(i){I("log in",i)}return!1}async function TT(e){e.preventDefault();const t=document.getElementById("signup-name").value,n=document.getElementById("signup-email").value,i=document.getElementById("signup-password").value;try{await g.signup(t,n,i),await g.login(n,i),qt(await g.getMe()),await bi(),E("Account created successfully!","success")}catch(s){I("sign up",s)}return!1}function gb(){g.logout(),qt(null),Di(null),ra(),E("Signed out","success")}function vb(e){return typeof e=="string"&&(e.startsWith("https://")||/^data:image\/(?:png|jpeg|webp|gif);base64,/.test(e)||/^\/api\/avatars\/[0-9a-f]{64}$/.test(e))}function bl(){var i;const e=te();if(!e)return;const t=document.getElementById("user-name");if(t){t.textContent=e.name;const s=(i=t.parentElement)==null?void 0:i.querySelector(".badge-agent");s&&s.remove(),e.is_agent&&t.insertAdjacentHTML("afterend",Xm(!0))}const n=document.getElementById("user-avatar");if(n){const s=e.avatar_url,o=s&&!vb(s)&&(/^[a-z][a-z0-9+.-]*:[\\/]{2}/i.test(s)||/^data:/i.test(s)||/^[\\/]/.test(s))?null:s;o?vb(o)?(n.className="avatar-small",n.innerHTML=`<img class="avatar-img" src="${m(o)}" alt="${m(e.name)}">`):(n.className="avatar-small avatar-emoji",n.textContent=o):(n.className="avatar-small",n.textContent=e.name.charAt(0).toUpperCase())}}function LT(){aa();const e=Bt==null?void 0:Bt.querySelector("form");e&&e.addEventListener("submit",s=>ST(s));const t=Dt==null?void 0:Dt.querySelector("form");t&&t.addEventListener("submit",s=>TT(s));const n=Bt==null?void 0:Bt.querySelector(".auth-switch a");n&&n.addEventListener("click",s=>{s.preventDefault(),hb()});const i=Dt==null?void 0:Dt.querySelector(".auth-switch a");i&&i.addEventListener("click",s=>{s.preventDefault(),fb()})}let Qu=[];async function Zu(){try{Qu=await g.getApiKeys(),AT()}catch(e){I("load API keys",e)}}function AT(){const e=document.getElementById("api-keys-list");if(e){if(Qu.length===0){e.innerHTML=X({icon:W.dashboard,heading:"No API keys yet",description:"Create one to get started"});return}e.innerHTML=Qu.map(t=>`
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
    `).join("")}}function CT(){document.getElementById("modal-title").textContent="Create API Key",document.getElementById("modal-content").innerHTML=`
        <form data-action="create-api-key">
            <div class="form-group">
                <label for="api-key-name">Key Name</label>
                <input type="text" id="api-key-name" placeholder="e.g., CLI, CI/CD, Personal" required>
                <p class="form-help">A descriptive name to identify this key.</p>
            </div>
            <button type="submit" class="btn btn-primary">Create Key</button>
        </form>
    `,z()}async function BT(e){e.preventDefault();const t=document.getElementById("api-key-name").value.trim();try{const n=await g.createApiKey(t);F(),document.getElementById("modal-title").textContent="API Key Created",document.getElementById("modal-content").innerHTML=`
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
        `,z()}catch(n){I("create API key",n)}return!1}async function DT(){const e=document.getElementById("new-api-key").textContent;try{await navigator.clipboard.writeText(e),E("API key copied to clipboard","success")}catch{E("Failed to copy","error")}}async function MT(e,t){if(confirm(`Revoke API key "${t}"? This cannot be undone.`))try{await g.revokeApiKey(e),E("API key revoked","success"),await Zu()}catch(n){I("revoke API key",n)}}se({"create-api-key":e=>{BT(e)},"copy-api-key":()=>{DT()},"dismiss-api-key-modal":()=>{F(),Zu()},"revoke-api-key":(e,t)=>{MT(t.keyId,t.keyName)}});async function RT(e){const t=e.querySelector("#current-password").value,n=e.querySelector("#new-password").value,i=e.querySelector("#confirm-new-password").value;if(n!==i)return E("The new passwords do not match","error"),!1;const s=e.querySelector('button[type="submit"]');s&&(s.disabled=!0);try{return await g.changePassword(t,n),e.reset(),E("Password changed","success"),!0}catch(o){return I("change password",o),!1}finally{s&&(s.disabled=!1)}}se({"change-password":(e,t,n)=>{RT(n)}});let Xu=[];async function bb(){try{Xu=await g.getConnections(),PT()}catch(e){I("load connected apps",e)}}function Ju(e){const t=e.client||{};return t.name||t.client_id||"Unknown app"}function jT(e){const t=e.team_name||"a team";if(e.project_ids===null||e.project_ids===void 0)return`all of ${t}`;const n=e.project_ids.length;return`${n} project${n===1?"":"s"} in ${t}`}function PT(){const e=document.getElementById("connected-apps-list");if(e){if(Xu.length===0){e.innerHTML=X({icon:W.dashboard,heading:"No connected apps",description:"Apps you approve over OAuth, such as an MCP connector or Chaotic for Android, appear here."});return}e.innerHTML=Xu.map(t=>t.acts_as==="person"?qT(t):`
        <div class="api-key-item connected-app-item">
            <div class="api-key-info">
                <div class="api-key-name">${u(Ju(t))} ${hl(t.client||{trust:"unverified"})}</div>
                <div class="api-key-meta">
                    <span>as ${u(t.agent?t.agent.name:"an agent")}</span>
                    <span>${u(jT(t))}</span>
                    <span>policy ${u(t.policy)}</span>
                    <span class="api-key-date">Connected ${Be(t.created_at)}</span>
                    ${t.last_used_at?`<span class="api-key-date">Last used ${Be(t.last_used_at)}</span>`:""}
                </div>
                ${t.client&&t.client.client_id!==t.client.name?`<div class="api-key-meta"><code>${u(t.client.client_id)}</code></div>`:""}
            </div>
            <button class="btn btn-danger-outline" data-action="revoke-connection" data-connection-id="${m(t.id)}" data-connection-name="${m(Ju(t))}">Disconnect</button>
        </div>
    `).join("")}}function qT(e){const n=`${e.device_name||"A device"} · ${Ju(e)}`;return`
        <div class="api-key-item connected-app-item connected-app-device">
            <div class="api-key-info">
                <div class="api-key-name">${u(n)} ${hl(e.client||{trust:"unverified"})}</div>
                <div class="api-key-meta">
                    <span>as you</span>
                    <span>every team you belong to</span>
                    <span class="api-key-date">Signed in ${Be(e.created_at)}</span>
                    ${e.last_used_at?`<span class="api-key-date">Last used ${Be(e.last_used_at)}</span>`:""}
                </div>
            </div>
            <button class="btn btn-danger-outline" data-action="revoke-connection" data-connection-id="${m(e.id)}" data-connection-name="${m(n)}">Sign out</button>
        </div>
    `}async function yb(e,t){if(confirm(`Disconnect "${t}"? It stops working on its next request and has to be approved again to reconnect.`))try{await g.revokeConnection(e),E("App disconnected","success"),await bb()}catch(n){I("disconnect app",n)}}se({"revoke-connection":(e,t)=>{yb(t.connectionId,t.connectionName)}});let ep=[];async function wb(){try{ep=await g.getPushDevices(),NT()}catch(e){I("load push devices",e)}}const $b={expired:"Paused: its sign-in expired. Open the app to resume.",needs_reregistration:"Paused: the server key changed. Open the app to resume."};function kb(e){return e.label||e.platform||"Unnamed device"}function NT(){const e=document.getElementById("push-devices-list");if(e){if(ep.length===0){e.innerHTML=X({icon:W.dashboard,heading:"No devices",description:"Phones you turn on notifications for in the Chaotic app appear here."});return}e.innerHTML=ep.map(t=>`
        <div class="api-key-item push-device-item">
            <div class="api-key-info">
                <div class="api-key-name">${u(kb(t))}</div>
                <div class="api-key-meta">
                    ${t.platform&&t.label?`<span>${u(t.platform)}</span>`:""}
                    <span>via ${u(t.endpoint_host)}</span>
                    <span class="api-key-date">Added ${Be(t.created_at)}</span>
                    ${t.last_success_at?`<span class="api-key-date">Last notified ${Be(t.last_success_at)}</span>`:""}
                    ${t.failure_count?`<span>${u(String(t.failure_count))} failed deliveries</span>`:""}
                    ${$b[t.status]?`<span class="push-device-status">${u($b[t.status])}</span>`:""}
                </div>
            </div>
            <button class="btn btn-danger-outline" data-action="remove-push-device" data-installation-id="${m(t.installation_id)}" data-device-name="${m(kb(t))}">Remove</button>
        </div>
    `).join("")}}async function OT(e,t){if(confirm(`Stop sending notifications to "${t}"? The app registers again the next time it starts while signed in.`))try{await g.deletePushDevice(e),E("Device removed","success"),await wb()}catch(n){I("remove push device",n)}}se({"remove-push-device":(e,t)=>{OT(t.installationId,t.deviceName)}});let yl=!1,Zt=0,xt=[],wl=[],tp=null,_b=()=>!0;const HT=/^([a-z0-9]{2,10})-(\d{1,9})$/i;function FT(e,t=()=>!0){tp=e,_b=t}function UT(e){wl=e,xt=[...e]}function Hn(){return yl}function GT(){if(yl)return;yl=!0,Zt=0,xt=[...wl];const e=document.createElement("div");e.id="command-palette-overlay",e.className="command-palette-overlay",e.onclick=n=>{n.target===e&&$l()},e.innerHTML=`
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
    `,document.body.appendChild(e);const t=e.querySelector(".command-input");t.addEventListener("input",n=>zT(n.target.value)),t.addEventListener("keydown",KT),e.addEventListener("mousemove",n=>{const i=n.target.closest('[data-action="execute-command"]'),s=i?Number(i.dataset.commandIndex):-1;i&&s!==Zt&&VT(s)}),la(),requestAnimationFrame(()=>t.focus())}function $l(){yl=!1;const e=document.getElementById("command-palette-overlay");e&&e.remove()}function zT(e){const t=e.toLowerCase().trim();if(!t)xt=[...wl];else{xt=wl.filter(s=>s.title.toLowerCase().includes(t)||s.subtitle.toLowerCase().includes(t)||s.category.toLowerCase().includes(t));const i=t.match(HT);if(i&&tp&&_b(i[1].toUpperCase())){const s=`${i[1].toUpperCase()}-${i[2].replace(/^0+(?=\d)/,"")}`;xt.unshift({id:"open-issue",title:`Open ${s}`,subtitle:"Go to this issue",icon:"🔗",category:"Issue",action:()=>tp(s)})}}const n=[];for(const i of xt)n.includes(i.category)||n.push(i.category);xt=n.flatMap(i=>xt.filter(s=>s.category===i)),Zt=0,la()}function la(){const e=document.getElementById("command-results");if(!e)return;if(xt.length===0){e.innerHTML='<div class="command-empty">No commands found</div>';return}const t={};xt.forEach(o=>{t[o.category]||(t[o.category]=[]),t[o.category].push(o)});let n="",i=0;for(const[o,a]of Object.entries(t)){n+=`<div class="command-group">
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
            `,i++;n+="</div>"}e.innerHTML=n;const s=e.querySelector(".command-item.selected");s&&s.scrollIntoView&&s.scrollIntoView({block:"nearest"})}function VT(e){Zt=e,la()}function Eb(e){const t=xt[e];t&&($l(),t.action())}function KT(e){switch(e.key){case"ArrowDown":e.preventDefault(),Zt=Math.min(Zt+1,xt.length-1),la();break;case"ArrowUp":e.preventDefault(),Zt=Math.max(Zt-1,0),la();break;case"Enter":e.preventDefault(),Eb(Zt);break;case"Escape":e.preventDefault(),$l();break}}se({"execute-command":(e,t)=>{Eb(Number(t.commandIndex))}});const np=new Map;function WT(e,t){np.set(e,t)}function YT(e){var n;const t=np.has(e)&&document.getElementById(np.get(e));return t?(t.focus(),(n=t.select)==null||n.call(t),!0):!1}const QT=[{title:"Navigation",shortcuts:[{key:"m",description:"Home"},{key:"i",description:"Issues"},{key:"b",description:"Issues as a board"},{key:"p",description:"Switch project"},{key:"g p",description:"Projects"},{key:"g s",description:"Sprints"},{key:"g d",description:"Documents"},{key:"g e",description:"Epics"},{key:"g r",description:"Rituals (in Project settings)"},{key:"g a",description:"Approvals"},{key:"g w",description:"Inbox"},{key:"g t",description:"People"},{key:"g ,",description:"Settings"}]},{title:"Actions",shortcuts:[{key:"⌘K",description:"Command palette"},{key:"/",description:"Filter this screen, or search issues"},{key:"c",description:"Create new item"},{key:"?",description:"Show shortcuts"},{key:"Esc",description:"Close modal / dropdown"}]},{title:"Issue List",shortcuts:[{key:"j / k",description:"Navigate list"},{key:"Enter",description:"Open selected issue"},{key:"e",description:"Edit selected issue"},{key:"s",description:"Change status"},{key:"p",description:"Change priority"},{key:"a",description:"Change assignee"}]},{title:"Issue Detail",shortcuts:[{key:"c",description:"Focus comment box"},{key:"d",description:"Edit description"},{key:"j / k",description:"Next / previous issue"},{key:"← / →",description:"Previous / next issue"},{key:"s",description:"Status"},{key:"p",description:"Priority"},{key:"a",description:"Assignee"},{key:"l",description:"Labels"},{key:"e",description:"Estimate"},{key:"t",description:"Type"},{key:"⌘⇧.",description:"Quote selection into comment"}]},{title:"Documents",shortcuts:[{key:"j / k",description:"Navigate list"},{key:"Enter",description:"Open selected document"},{key:"e",description:"Edit selected document"}]},{title:"Document Detail",shortcuts:[{key:"← / →",description:"Previous / next document"},{key:"⌘⇧.",description:"Quote selection into comment"}]},{title:"Board",shortcuts:[{key:"j / k",description:"Navigate cards"},{key:"Enter",description:"Open selected card"}]},{title:"Inbox",shortcuts:[{key:"j / k",description:"Navigate entries"},{key:"Enter",description:"Open selected entry (marks it read)"}]},{title:"General",shortcuts:[{key:"⌘Enter",description:"Submit form / comment"}]}];function ZT(e){return`<div class="shortcut-row">
        <span class="shortcut-description">${u(e.description)}</span>
        <span class="shortcut-keys">${e.key.split(" / ").map(t=>`<kbd class="kbd-hint">${u(t.trim())}</kbd>`).join('<span class="shortcut-separator">/</span>')}</span>
    </div>`}function XT(e){return`<div class="shortcut-group">
        <h4 class="shortcut-group-title">${u(e.title)}</h4>
        ${e.shortcuts.map(ZT).join("")}
    </div>`}function xb(){document.getElementById("modal-title").textContent="Keyboard Shortcuts",document.getElementById("modal-content").innerHTML=`
        <div class="shortcuts-help">
            ${QT.map(XT).join("")}
        </div>
    `,z()}const kl=100,ip="status!=done,canceled",JT=["created","updated","priority","status","title","estimate"];function De(e){return e==null?"":u(String(e))}function Ib(e,t,n){return`<a href="/issue/${encodeURIComponent(e)}" data-action="navigate-issue" data-issue-id="${m(t)}">${De(n)}</a>`}function Sb(e,t){var n;return e[`${t}_name`]||((n=e[t])==null?void 0:n.name)||""}const sp=[{id:"identifier",label:"ID",fixed:!0,render:e=>Ib(e.identifier,e.id,e.identifier)},{id:"title",label:"Title",fixed:!0,render:e=>Ib(e.identifier,e.id,e.title)},{id:"status",label:"Status",render:e=>De(Re(e.status))},{id:"priority",label:"Priority",render:e=>De(He(e.priority))},{id:"type",label:"Type",render:e=>De(Ze(e.issue_type))},{id:"assignee",label:"Assignee",render:e=>De(Sb(e,"assignee"))},{id:"creator",label:"Creator",render:e=>De(Sb(e,"creator"))},{id:"project",label:"Project",render:e=>De(e.project_key)},{id:"sprint",label:"Sprint",render:e=>De(e.sprint_name)},{id:"labels",label:"Labels",render:e=>(e.labels||[]).map(t=>{const n=re(t.color);return`<span class="issue-label" style="background: ${n}20; color: ${n}">${De(t.name)}</span>`}).join(" ")},{id:"estimate",label:"Estimate",render:e=>De(e.estimate)},{id:"parent",label:"Parent",render:e=>e.parent_identifier?`<a href="/issue/${encodeURIComponent(e.parent_identifier)}" data-action="navigate-issue" data-issue-id="${m(e.parent_id)}">${De(e.parent_identifier)}</a>`:""},{id:"created",label:"Created",render:e=>De(Be(e.created_at))},{id:"updated",label:"Updated",render:e=>De(Be(e.updated_at))},{id:"completed",label:"Completed",render:e=>De(Be(e.completed_at))},{id:"due",label:"Due",render:e=>De(Be(e.due_date))}],_l=Object.fromEntries(sp.map(e=>[e.id,e])),eL=sp.filter(e=>e.fixed).map(e=>e.id),op=["identifier","title","status","priority","assignee","updated"];function ap(e){const t=new Set,n=[];for(const s of e||[]){const o=String(s).trim();!_l[o]||t.has(o)||(t.add(o),n.push(o))}return n.length===0?[...op]:[...eL.filter(s=>!t.has(s)),...n]}function tL(e,t){return e.length===t.length&&e.every((n,i)=>n===t[i])}function nL(e){const t=new URLSearchParams(e||""),n=parseInt(t.get("page")||"1",10);return{projectId:t.get("project")||null,teamScope:t.get("scope")==="team",where:t.has("where")?t.get("where"):null,order:t.get("order")||null,cols:t.has("cols")?ap(t.get("cols").split(",")):[...op],group:t.get("group")||null,view:t.get("view")||null,page:Number.isSafeInteger(n)&&n>=1?n:1}}function iL(e){const t=new URLSearchParams;e.teamScope?t.set("scope","team"):e.projectId&&t.set("project",Ri(e.projectId)),e.where!==null&&e.where!==void 0&&t.set("where",e.where),e.order&&t.set("order",e.order),e.cols&&!tL(e.cols,op)&&t.set("cols",e.cols.join(",")),e.group&&t.set("group",e.group),e.view&&t.set("view",e.view),e.page&&e.page>1&&t.set("page",String(e.page));const n=t.toString();return n?`/query?${n}`:"/query"}function sL(e){return`'${String(e).replace(/'/g,"'\\''")}'`}function oL({where:e,order:t,teamScope:n,projectKey:i=null,limit:s=kl,skip:o=0}){const a=["chaotic","issue","list"];let r=e||"",l=null;n||i?(a.push("--all-projects"),n||(r=r?`project=${i} (${r})`:`project=${i}`)):l="Runs in your CLI's current project.",a.push("--where",sL(r));const c=(t||"").split(",").map(d=>d.trim()).filter(Boolean);if(c.length>0){const d=c[0],p=d.startsWith("-"),f=d.replace(/^[-+]/,"");let h=null;JT.includes(f)?(a.push("--sort",f,"--order",p?"desc":"asc"),c.length>1&&(h=`The CLI sorts by one field; only "${d}" was copied.`)):h=`The CLI cannot sort by "${f}"; the order was not copied.`,h&&(l=l?`${l} ${h}`:h)}return a.push("--limit",String(s)),o>0&&a.push("--skip",String(o)),{command:a.join(" "),warning:l}}function aL(e){if(!e)return"The query failed.";if(Array.isArray(e.detail)){const t=e.detail.map(n=>n&&typeof n.msg=="string"?n.msg:"").filter(Boolean);if(t.length)return t.join("; ")}return e.message||"The query failed."}function rL(e,t){const n=ap(t).map(o=>_l[o]),i=n.map(o=>`<th data-col="${m(o.id)}">${De(o.label)}</th>`).join(""),s=e.map(o=>`<tr class="query-row" data-issue-id="${m(o.id)}">${n.map(a=>`<td class="query-col-${m(a.id)}">${a.render(o)}</td>`).join("")}</tr>`).join("");return`<table class="query-table"><thead><tr>${i}</tr></thead><tbody>${s}</tbody></table>`}function lL(e,t,n){const i=e===1?"issue":"issues";if(e===0)return'<span class="query-total">0 issues</span>';const s=t>0,o=t+n<e;return`<span class="query-total">${n===0?`${e} ${i}`:`${t+1}–${t+n} of ${e} ${i}`}</span>
        <button type="button" class="btn btn-secondary btn-small" data-query-page="-1"${s?"":" disabled"}>Previous</button>
        <button type="button" class="btn btn-secondary btn-small" data-query-page="1"${o?"":" disabled"}>Next</button>`}let H=null,rp=null,ct=null,lp=0,_s=!1,Tb=!1;function $e(e){return document.getElementById(e)}function Lb(e){return{projectId:e.projectId,teamScope:e.teamScope,where:e.where,order:e.order,page:e.page}}function Ab(e){const t=iL({...rp,cols:H.cols,group:H.group,view:H.view}),n=window.location.pathname+window.location.search;e==="push"&&t!==n?history.pushState({view:"query"},"",t):history.replaceState({view:"query"},"",t)}function cp(){H&&uo(H.teamScope?null:H.projectId)}function cL(){H&&(!H.teamScope&&H.projectId!==Y()?Tt(H.projectId):cp())}function dL(){const e=$e("query-columns-menu");e&&(e.innerHTML=sp.map(t=>`
        <label class="query-column-option">
            <input type="checkbox" value="${m(t.id)}"${H.cols.includes(t.id)?" checked":""}${t.fixed?" disabled":""}>
            ${De(t.label)}
        </label>`).join(""))}function El(e){const t=$e("query-error");t&&(e?(t.innerHTML=`<strong>Query error:</strong> ${De(e)}`,t.classList.remove("hidden")):(t.innerHTML="",t.classList.add("hidden")))}function Cb(e){const t=$e("query-notice");t&&(t.textContent=e||"",t.classList.toggle("hidden",!e))}function dp(e){var t;(t=$e("query-pager"))==null||t.querySelectorAll("button[data-query-page]").forEach(n=>{e?n.disabled=!0:n.dataset.enabled==="true"&&(n.disabled=!1)})}function ca(){const e=$e("query-results"),t=$e("query-pager");if(!e)return;if(!ct){e.innerHTML="",t&&(t.innerHTML="");return}const{issues:n,total:i,skip:s}=ct;n.length===0?e.innerHTML=`<div class="empty-state">${i>0?"No issues on this page.":"No issues match this query."}</div>`:e.innerHTML=rL(n,H.cols),t&&(t.innerHTML=lL(i,s,n.length),t.querySelectorAll("button[data-query-page]").forEach(o=>{o.dataset.enabled=String(!o.disabled)}),_s&&dp(!0))}async function xl(e="replace",{onSuccess:t=null,onFailure:n=null}={}){if(!H)return;const i=A(),s=H.teamScope?{teamId:i==null?void 0:i.id}:{projectId:H.projectId};if(!s.teamId&&!s.projectId){ct=null,ca(),El(H.teamScope?"Select a team first.":"Select a project.");return}const o=++lp,a=H.where===null?ip:H.where,r=$e("query-results");_s=!0,r&&r.classList.add("loading"),dp(!0);const l=()=>o===lp&&C()==="query";try{const c=await g.queryIssues({...s,where:a,order:H.order,skip:(H.page-1)*kl,limit:kl});if(!l())return;H.where=c.where,H.order=c.order||null,rp=Lb(H),ct={issues:c.issues||[],total:c.total,skip:c.skip};const d=$e("query-where");d&&d.value.trim()===a.trim()&&(d.value=c.where),El(null),_s=!1,ca(),Ab(e),t&&t()}catch(c){if(!l())return;_s=!1,n?n():ct=null,ca(),El(aL(c))}finally{o===lp&&(_s=!1,r&&r.classList.remove("loading"),dp(!1))}}function Bb(){if(!H)return;const e=$e("query-where");return H.where=e?e.value.trim():"",H.page=1,xl("push")}function uL(e){if(!H)return;const t={teamScope:H.teamScope,projectId:H.projectId,page:H.page};return H.teamScope=!e,e&&(H.projectId=e),H.page=1,Cb(null),xl("push",{onSuccess:()=>{e?Tt(e):kf(),cp()},onFailure:()=>{Object.assign(H,t),cp()}})}function pL(e,t){if(!H||!_l[e]||_l[e].fixed)return;const n=H.cols.filter(i=>i!==e);H.cols=ap(t?[...n,e]:n),ca(),Ab("replace")}function mL(e){if(!H||!ct||_s)return;const t=H.page+e;if(t<1||e>0&&ct.skip+ct.issues.length>=ct.total)return;const n={page:H.page,result:ct};return H.page=t,xl("push",{onFailure:()=>{H.page=n.page,ct=n.result}})}async function fL(){if(!H)return null;const e=$e("query-where"),t=e?e.value.trim():H.where??ip,n=H.teamScope?null:le().find(a=>a.id===H.projectId),{command:i,warning:s}=oL({where:t,order:H.order,teamScope:H.teamScope,projectKey:(n==null?void 0:n.key)||null,limit:kl,skip:ct?ct.skip:0}),o=$e("query-cli-preview");try{await navigator.clipboard.writeText(i),E(s?`Copied. ${s}`:"Copied CLI command",s?"warning":"success"),o&&o.classList.add("hidden")}catch{o&&(o.textContent=i,o.classList.remove("hidden")),E("Could not copy; the command is shown below the box","warning")}return i}function hL(){var e,t,n,i,s,o;Tb||(Tb=!0,(e=$e("query-where"))==null||e.addEventListener("keydown",a=>{a.key==="Enter"&&!a.shiftKey&&!a.isComposing&&(a.preventDefault(),Bb())}),(t=$e("query-run-btn"))==null||t.addEventListener("click",()=>Bb()),(n=$e("query-copy-cli-btn"))==null||n.addEventListener("click",()=>fL()),(i=$e("query-columns-btn"))==null||i.addEventListener("click",a=>{a.stopPropagation();const r=$e("query-columns-menu");if(!r)return;const l=r.classList.toggle("hidden")===!1;a.currentTarget.setAttribute("aria-expanded",String(l))}),(s=$e("query-columns-menu"))==null||s.addEventListener("change",a=>{a.target.matches('input[type="checkbox"]')&&pL(a.target.value,a.target.checked)}),(o=$e("query-pager"))==null||o.addEventListener("click",a=>{const r=a.target.closest("button[data-query-page]");!r||r.disabled||mL(Number(r.dataset.queryPage))}),document.addEventListener("click",a=>{var l;const r=$e("query-columns-menu");r&&!r.classList.contains("hidden")&&!a.target.closest("#query-columns-picker")&&(r.classList.add("hidden"),(l=$e("query-columns-btn"))==null||l.setAttribute("aria-expanded","false"))}))}function gL(){var s,o;hL();const e=nL(window.location.search);e.projectId=co(e.projectId);const t=le();let n=null;if(!e.teamScope){const a=r=>r&&t.some(l=>l.id===r);if(!a(e.projectId)){const r=e.projectId;e.projectId=a(Y())?Y():null,r&&(n=e.projectId?"The project in this link is not available to you; showing your current project.":"The project in this link is not available to you; showing all projects.")}e.projectId||(e.teamScope=!0)}H=e,rp=Lb(H),ct=null;const i=$e("query-where");return i&&(i.value=H.where===null?ip:H.where),(s=$e("query-cli-preview"))==null||s.classList.add("hidden"),(o=$e("query-columns-menu"))==null||o.classList.add("hidden"),cL(),dL(),El(null),Cb(n),ca(),xl("replace")}let Es=[];function vL(){return Es}bt(e=>{e==="currentProject"&&C()==="epics"&&Fn()});let up=0;const xs=new Set(["done","canceled"]),pp={open:"Open",in_progress:"In progress",all_done:"All sub-issues done",needs_you:"Approvals",shipped:"Closed",all:"All"};let vn="open",da="",ua=new Set;WT("epics","epics-filter");function Db(e,t){var i;return t?[e.title,e.identifier,(i=e.owner)==null?void 0:i.name,...(e.in_flight||[]).map(s=>s.title)].filter(Boolean).join(`
`).toLowerCase().includes(t):!0}async function Fn({fromMemory:e=!1}={}){var o;oo(-1);const t=document.getElementById("epics-list");if(!t)return;const n=++up;t._epicProgress=null,Hb(t);const i=cd(),s=e?yr("epics",i):void 0;s?Mb(s,t):t.innerHTML=Array(4).fill(0).map(()=>`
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
        `).join("");try{if(!((o=A())!=null&&o.id)){Es=[],t.innerHTML=X({icon:W.projects,heading:"Select a team",description:"Choose a team to view its epics"});return}const a=Y(),r=a?await g.getProjectEpicProgress(a):await g.getTeamEpicProgress(A().id);if(n!==up||(Hi("epics",i,r),s&&wr(s,r)))return;Mb(r,t)}catch(a){if(n!==up)return;Es=[],t.innerHTML=X({icon:W.epics,heading:"Failed to load epics",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-epics"},variant:"error"}),I("load epics",a)}}function Mb(e,t){var n;if(!((n=e==null?void 0:e.epics)!=null&&n.length)){Es=[],t.innerHTML=X({icon:W.epics,heading:"No epics found",description:"Epics help you organize related issues into larger goals",cta:{label:"Create epic",action:"showCreateEpicModal"}});return}Sl(e,t)}function pa(e,t){return`${e} ${t}${e===1?"":"s"}`}function bL(e,t){return t<=0?"-":e>=t?"100%":`${Math.floor(e/t*100)}%`}function mp(e){const t=e?new Date(e).getTime():NaN;return Number.isNaN(t)?0:t}function yL(e){const t=Ae(e);return t?/ago$|^just now$|future/.test(t)?t:`on ${t}`:""}function Rb(e){if(!e||e.length===0)return'<span class="epic-sprint-strip" aria-hidden="true"></span>';const t=Math.max(1,...e.map(i=>i.points||0));return`<span class="epic-sprint-strip" aria-label="Points closed per sprint, oldest first">${e.map(i=>{const s=i.points?Math.max(15,Math.round(i.points/t*100)):0,o=`${i.name}${i.status==="active"?" (current)":""}: ${pa(i.closed||0,"issue")} closed, ${i.points||0} pts`;return`<span class="epic-sprint-tick${i.status==="active"?" epic-sprint-current":""}" title="${m(o)}"><span class="epic-sprint-fill" style="height: ${s}%"></span></span>`}).join("")}</span>`}const jb=[["in_progress","in progress"],["in_review","in review"],["todo","todo"],["backlog","backlog"]];function Pb(e){const n={...e.epic.children||{}};let i=mp(e.epic.last_activity_at),s=(e.epic.awaiting_human||[]).length;for(const o of e.subs){const a=Pb(o),r=o.epic.status;Il(a.children)>0&&n[r]>0&&(n[r]-=1,n.total=(n.total||0)-1);for(const l of["total","backlog","todo","in_progress","in_review","done","canceled"])n[l]=(n[l]||0)+(a.children[l]||0);i=Math.max(i,a.last),s+=a.asks}return e.rolled={children:n,last:i,asks:s},e.rolled}function Il(e){return(e.total||0)-(e.canceled||0)}function qb(e){return(e.backlog||0)+(e.todo||0)+(e.in_progress||0)+(e.in_review||0)}function Nb(e){const t=e.rolled.children;return!xs.has(e.epic.status)&&Il(t)>0&&qb(t)===0&&e.subs.every(n=>xs.has(n.epic.status))}const fp={open:e=>!xs.has(e.epic.status),in_progress:e=>!xs.has(e.epic.status)&&(e.rolled.children.in_progress||0)+(e.rolled.children.in_review||0)>0,all_done:Nb,needs_you:e=>e.rolled.asks>0,shipped:e=>xs.has(e.epic.status),all:()=>!0};function Ob(e,t=jb.slice(0,2)){const n=t.filter(([i])=>e[i]>0).map(([i,s])=>`${e[i]} ${s}`);return n.length?n.join(" · "):""}function wL(e){return(e.in_flight||[]).map(t=>`${t.assignee?t.assignee.name:"Unassigned"}: ${t.title}`).join(`
`)}function $L(e){const t=Il(e);if(t<=0)return'<span class="meter-label">No sub-issues</span>';const n=e.done||0,i=`${bL(n,t)} done: ${n} of ${t}`+(e.canceled?`, ${e.canceled} canceled`:"")+(qb(e)?`
${Ob(e,jb)}`:"");return`
        <div class="meter" title="${m(i)}"><div class="meter-fill" style="width: ${Math.round(n/t*100)}%"></div></div>
        <span class="meter-label">${n} of ${t}</span>`}function kL(e,{grouped:t,depth:n,shownSubs:i}){const s=e.epic,{children:o,last:a,asks:r}=e.rolled,l=xs.has(s.status),c=s.status_pinned&&!l?' <span class="epic-status-pinned-mark" title="Status set by hand, so it no longer follows its sub-issues">✎<span class="sr-only"> (status set by hand)</span></span>':"",d=s.status==="canceled"?' <span class="epic-canceled-tag">Canceled</span>':"",p=t?`<span class="epic-project-key">${u(s.project_key)}</span> `:"",f=s.owner?Ft(s.owner.id)||s.owner:null,h=`<span class="epic-assignee" title="${m(f?Lt(f):"Unassigned")}">${f?vt(f,"avatar-small"):'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>'}</span>`,v=Il(o)<=0,w=[];if(l)w.push(s.completed_at?`Closed ${u(yL(s.completed_at))}`:"Closed");else if(!Nb(e)){const _=Ob(o),S=wL(s);_?w.push(S?`<span title="${m(S)}">${_}</span>`:_):v&&w.push("No sub-issues yet")}r&&w.push(`<span class="epic-needs-you">${pa(r,"approval")}</span>`);const y=ua.has(s.id),k=i?`<button type="button" class="epic-subs-toggle" data-epic-toggle-subs="${m(s.id)}" aria-expanded="${y}" aria-label="${y?"Hide":"Show"} ${m(pa(i,"sub-epic"))}" title="${m(pa(i,"sub-epic"))}">${y?"▾":"▸"}</button> `:"",$=a?`${s.identifier} · updated ${Ae(new Date(a).toISOString())}`:s.identifier;return`
        <div class="list-row-2line epic-row${l?" epic-row-closed":""}${v?" epic-row-empty":""}${n?" epic-row-sub":""}" data-identifier="${m(s.identifier)}" title="${m($)}" style="--epic-depth: ${n}">
            <span class="epic-spark">${Rb(s.sprints)}</span>
            <span class="list-row-title">${k}${p}${u(s.title)}${c}${d}</span>
            <span class="list-row-sub">${w.join(" · ")}</span>
            <span class="list-row-right">${$L(o)}${h}</span>
        </div>`}function Sl(e,t){const n=(e==null?void 0:e.epics)||[],i=(e==null?void 0:e.untracked)||[],s=new Set([...n.map($=>$.project_key),...i.map($=>$.project_key)]).size>1,o=new Map(n.map($=>[$.id,{epic:$,subs:[],parent:null}]));for(const $ of o.values()){const _=$.epic.parent_epic_id&&o.get($.epic.parent_epic_id);_&&_!==$&&($.parent=_,_.subs.push($))}for(const $ of o.values())$.parent&&!_L($)&&($.parent=null);for(const $ of o.values())$.subs=[];for(const $ of o.values())$.parent&&$.parent.subs.push($);[...o.values()].filter($=>!$.parent).forEach(Pb);const a=fp[vn]||fp.open,r=$=>a($)&&Db($.epic,da),l=vn==="shipped"?($,_)=>mp(_.epic.completed_at||_.epic.last_activity_at)-mp($.epic.completed_at||$.epic.last_activity_at):($,_)=>_.rolled.last-$.rolled.last,c=$=>{for(let _=$.parent;_;_=_.parent)if(r(_))return _;return null},d=[...o.values()].filter(r),p=new Map,f=[];for(const $ of d){const _=c($);_?(p.has(_)||p.set(_,[]),p.get(_).push($)):f.push($)}const h=[],v=($,_)=>{const S=(p.get($)||[]).sort(l);h.push(kL($,{grouped:s,depth:_,shownSubs:S.length})),Es.push($.epic),S.length&&ua.has($.epic.id)&&S.forEach(q=>v(q,_+1))};Es=[],f.sort(l).forEach($=>v($,0));const w=Object.entries(pp).map(([$,_])=>{const S=[...o.values()].filter(q=>fp[$](q)&&Db(q.epic,da)).length;return`<button type="button" class="segmented-btn${$===vn?" active":""}" data-epics-filter="${$}" aria-pressed="${$===vn}">${_} <span class="segmented-count">${S}</span></button>`}).join(""),y=i.filter($=>$.open),k=y.length&&vn!=="shipped"?`<p class="epic-untracked-note">${y.map($=>`${s?`${u($.project_key)}: `:""}${pa($.open,"open issue")}`).join(", ")} in no epic.</p>`:"";t.innerHTML=`
        <div class="epic-sections">
            <div class="segmented epic-filter" role="group" aria-label="Show">${w}</div>
            <section class="epic-section epic-section-list">
                ${h.length?`<div class="epic-section-rows">${h.join("")}</div>`:`<p class="epic-filter-empty">${da?`No epics in ${u(pp[vn])} match “${u(da)}”.`:`No epics in ${u(pp[vn])}.`}</p>`}
            </section>
            ${k}
        </div>
    `,t._epicProgress=e,Hb(t),t._epicClickHandler||(t._epicClickHandler=$=>{const _=$.target.closest("[data-epics-filter]");if(_){if(_.dataset.epicsFilter===vn)return;vn=_.dataset.epicsFilter,oo(-1),Sl(t._epicProgress,t);return}const S=$.target.closest("[data-epic-toggle-subs]");if(S){const U=S.dataset.epicToggleSubs;ua.has(U)?ua.delete(U):ua.add(U),oo(-1),Sl(t._epicProgress,t);return}const q=$.target.closest(".epic-row");q&&q.dataset.identifier&&Nf(q.dataset.identifier)},t.addEventListener("click",t._epicClickHandler))}function Hb(e){const t=document.getElementById("epics-filter");t&&!t._epicFilterHandler&&(t._epicFilterHandler=()=>{da=t.value.trim().toLowerCase(),e._epicProgress&&(oo(-1),Sl(e._epicProgress,e))},t.addEventListener("input",t._epicFilterHandler),t.addEventListener("keydown",n=>{n.key==="Enter"&&(n.preventDefault(),t.blur())}))}function _L(e){const t=new Set;for(let n=e;n;n=n.parent){if(t.has(n))return!1;t.add(n)}return!0}function EL(){const e=Y(),t=le().map(n=>`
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
    `,z(),document.getElementById("create-epic-form").addEventListener("submit",xL),document.getElementById("create-epic-title").focus()}async function xL(e){e.preventDefault();const t=document.getElementById("create-epic-project").value,n=document.getElementById("create-epic-title").value.trim(),i=document.getElementById("create-epic-description").value.trim();if(!t){E("Please select a project","error");return}if(!n){E("Please enter a title","error");return}try{const s=await g.createIssue(t,{title:n,description:i||null,issue_type:"epic"});F(),E(`Created epic ${s.identifier}`,"success"),Fn()}catch(s){I("create epic",s)}}async function Fb(e){try{let t;if(e.includes("-")?t=await g.getIssueByIdentifier(e):t=await g.getIssue(e),t){if(t.issue_type!=="epic"){ve(t.id,!1);return}await ma(t.id,!1)}else O("epics",!1)}catch{O("epics",!1)}}async function ma(e,t=!0,{focus:n=null}={}){var i;try{t&&ut();const s=await g.getIssue(e);if(s.issue_type!=="epic"){ve(e,t);return}const{overview:o,progress:a,inbox:r}=await Ub(s);t&&history.pushState({epicId:e,view:C()},"",`/epic/${s.identifier}`),document.querySelectorAll(".view").forEach(d=>d.classList.add("hidden"));const l=document.getElementById("epic-detail-view");l.classList.remove("hidden");const c={epic:s,overview:o,progress:a,inbox:r||[]};l._epicState=c,Tl(l),zb(l,c),DL(l),n&&((i=document.getElementById(n))==null||i.scrollIntoView({block:"start"}))}catch(s){I("load epic",s)}}async function Ub(e){var o;const t=(o=A())==null?void 0:o.id,[n,i,s]=await Promise.all([g.getEpicOverview(e.id),g.getProjectEpicProgress(e.project_id).catch(()=>null),t?g.getInbox(t,{kinds:Wb,includeArchived:!0,limit:200}).catch(()=>[]):Promise.resolve([])]);return{overview:n,progress:i,inbox:s}}function yi(){const e=document.getElementById("epic-detail-view"),t=e==null?void 0:e._epicState;if(!e||e.classList.contains("hidden")||!t)return null;const n=new Set([t.epic.id]);for(const s of t.overview.tickets||[])n.add(s.id);for(const s of t.overview.issues||[])n.add(s.id);const i=new Set((t.overview.documents||[]).map(s=>s.id));return{epicId:t.epic.id,ids:n,documentIds:i}}function Gb(e){if(pi()||e.querySelector(".inbox-row-expanded, [data-epic-more-activity]:disabled"))return!0;const t=document.activeElement;return!!t&&e.contains(t)&&t.matches('input, textarea, select, [contenteditable="true"]')}async function IL(e){var r,l;const t=document.getElementById("epic-detail-view");if(((r=yi())==null?void 0:r.epicId)!==e)return"dropped";if(Gb(t))return"retry";const n=t._epicState;let i,s;try{if(i=await g.getIssue(e),i.issue_type!=="epic")return"dropped";s=await Ub(i)}catch(c){return console.error("Failed to refresh epic:",c),"failed"}if(((l=yi())==null?void 0:l.epicId)!==e||t._epicState!==n)return"dropped";if(Gb(t))return"retry";const o=window.scrollY,a={epic:i,...s,inbox:s.inbox||[]};return t._epicState=a,Tl(t),zb(t,a),window.scrollY!==o&&window.scrollTo(window.scrollX,o),"rendered"}function Tl(e){const t=e._epicState,n=e.querySelector("#epic-detail-content"),i=n.dataset.epicId===t.epic.id,s=r=>r.id||(r.closest(".epic-page-goal")?"goal":null),o=()=>[...n.querySelectorAll("details.epic-page-section, .epic-page-goal details")],a=i?new Map(o().map(r=>[s(r),r.open])):null;if(n.innerHTML=BL(t),n.dataset.epicId=t.epic.id,a)for(const r of o()){const l=s(r);a.has(l)&&(r.open=a.get(l))}AL(t)}function zb(e,t){const n=()=>e._epicState===t&&!e.classList.contains("hidden")&&e.querySelector("#epic-subissues");Hx({get:i=>n()?(t.overview.issues||[]).find(s=>s.id===i):void 0,set:i=>{t.overview.issues=(t.overview.issues||[]).map(s=>s.id===i.id?i:s),t.overview.tickets=t.overview.tickets.map(s=>s.id===i.id?{...s,status:i.status,estimate:i.estimate,updated_at:i.updated_at||s.updated_at,completed_at:i.completed_at??null}:s),Tl(e)}})}const Vb={open:"Open",in_progress:"In progress",in_review:"In review",todo:"Todo",backlog:"Backlog",done:"Done",all:"All"};let wi="open";const Kb=e=>e==="all"?()=>!0:e==="open"?t=>!Yb.has(t.status):t=>t.status===e;function SL(e){const t=Object.entries(Vb).map(([s,o])=>{const a=e.filter(Kb(s)).length;return`<button type="button" class="segmented-btn${s===wi?" active":""}" data-epic-sub-filter="${s}" aria-pressed="${s===wi}">${o} <span class="segmented-count">${a}</span></button>`}).join(""),n=wi==="done",i=e.filter(Kb(wi)).sort((s,o)=>n?Is(o.completed_at)-Is(s.completed_at):Is(o.updated_at)-Is(s.updated_at));return`
        <div class="segmented epic-filter" role="group" aria-label="Show">${t}</div>
        ${i.length?`<div class="issues-list epic-page-issues">${i.map(mi).join("")}</div>`:`<p class="epic-page-empty">No sub-issues in ${u(Vb[wi])}.</p>`}`}const Wb=["review_requested","gate_pending"],Yb=new Set(["done","canceled"]);function Is(e){const t=e?new Date(e).getTime():NaN;return Number.isNaN(t)?0:t}function TL(e){return new Set([e.epic.id,...e.overview.tickets.map(t=>t.id)])}function hp(e){const t=TL(e);return e.inbox.filter(n=>n.issue_id&&t.has(n.issue_id)&&n.state!=="resolved")}const LL='<p class="epic-page-empty">No approvals waiting.</p>';function AL(e){if(!hp(e).length)return;const t=()=>LS("epic-needs-you-rows",hp(e),{empty:LL,reload:()=>{var i;const n=(i=A())==null?void 0:i.id;n&&g.getInbox(n,{kinds:Wb,includeArchived:!0,limit:200}).then(s=>{e.inbox=s||[],document.getElementById("epic-needs-you-rows")&&t()}).catch(()=>{})}});t()}function gp(e,t,n,i,{open:s=!0,collapsible:o=!1}={}){const a=`${u(t)}${n==null?"":` <span class="section-count">${n}</span>`}`;return o?`
            <details class="issue-detail-section epic-page-section" id="${e}"${s?" open":""}>
                <summary><h3>${a}</h3></summary>
                ${i}
            </details>`:`
        <section class="issue-detail-section epic-page-section" id="${e}">
            <h3>${a}</h3>
            ${i}
        </section>`}function CL(e){return`<div class="epic-page-docs">${e.map(t=>`
        <div class="epic-page-doc" data-document-id="${m(t.id)}" role="link" tabindex="0">
            <span class="epic-page-doc-icon" aria-hidden="true">${u(t.icon||"📄")}</span>
            <span class="epic-page-doc-title">${u(t.title)}</span>
            <span class="epic-page-doc-links">${(t.linked_to||[]).map(n=>`<span class="epic-page-tag">${u(n)}</span>`).join("")}</span>
            ${t.updated_at?`<span class="epic-page-when">${u(Ae(t.updated_at))}</span>`:""}
        </div>`).join("")}</div>`}function Qb(e,t){return e.map(n=>`
        <div class="activity-item">
            <div class="activity-icon" aria-hidden="true">${rv(n.activity_type)}</div>
            <div class="activity-content">
                ${t.get(n.issue_id)?`<span class="epic-page-tag">${u(t.get(n.issue_id))}</span>`:""}
                <span class="activity-text">${Ko(n,{identifierOf:i=>t.get(i)})}</span>
                <span class="activity-actor">by ${u(nl(n))}</span>
                <span class="activity-time">${Ae(n.created_at)}</span>
            </div>
        </div>`).join("")}function BL(e){var Z;const{epic:t,overview:n,progress:i}=e,s=C()||"epics",o=le().find(T=>T.id===t.project_id),a=t.assignee_id?Ft(t.assignee_id):null,r=a?Lt(a):null,l=(i==null?void 0:i.epics)||[],d=new Map(l.map(T=>[T.id,T])).get(t.id),p=n.tickets.filter(T=>T.issue_type!=="epic"),f=p.filter(T=>T.status==="done"),h=p.filter(T=>T.status!=="canceled"),v=T=>T.reduce((G,x)=>G+(x.estimate??1),0),w=h.length?Math.round(f.length/h.length*100):0,y=Math.max(Is(t.updated_at),...n.tickets.map(T=>Is(T.updated_at))),k=vL(),$=k.findIndex(T=>T.id===t.id),_=$>0?k[$-1]:null,S=$>=0&&$<k.length-1?k[$+1]:null,q=$>=0,U=new Map([[t.id,t.identifier],...n.tickets.map(T=>[T.id,T.identifier])]),P=hp(e),ee=[`${ft(t.status)} ${u(Re(t.status))}`,r?u(r):'<span class="text-muted">Unassigned</span>',y?`Updated ${u(Ae(new Date(y).toISOString()))}`:""].filter(Boolean).join(' <span class="epic-page-dot">·</span> ');return`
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
                        <span class="issue-nav-counter">${$+1} / ${k.length}</span>
                        <button class="issue-nav-btn" ${S?`data-action="navigate-epic" data-epic-id="${m(S.id)}"`:"disabled"} title="Next epic">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
                        </button>
                    </div>
                    `:""}
                    <span class="issue-detail-breadcrumb">${o?u(o.name):"Project"} › ${u(t.identifier)}</span>
                    <button class="btn btn-secondary btn-small epic-page-open-ticket" data-action="epic-open-as-ticket" data-epic-id="${m(t.id)}">Edit issue</button>
                </div>

                <h1 class="issue-detail-title">${u(t.title)}</h1>
                <div class="epic-page-facts">${ee}</div>
                ${t.status_pinned&&!Yb.has(t.status)?`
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

                ${n.documents.length?gp("epic-documents","Documents",n.documents.length,CL(n.documents)):""}

                ${n.tickets.length?gp("epic-subissues","Sub-issues",n.tickets.length,SL(n.issues||[])):""}

                ${n.tickets.length?"":X({icon:W.issues,heading:"No sub-issues yet",description:"Break this epic down by creating sub-issues"})}

                ${gp("epic-activity","Activity",null,`
                    <div class="activity-list" id="epic-activity-rows">
                        ${n.activities.length?Qb(n.activities,U):'<p class="epic-page-empty">No activity yet.</p>'}
                    </div>
                    ${n.more_activity?`<button class="btn btn-secondary btn-small" data-epic-more-activity data-epic-id="${m(t.id)}" data-skip="${n.activities.length}">Show older activity</button>`:""}`)}
            </div>

            <aside class="detail-sidebar">
                <div class="sidebar-section epic-page-goal">
                    <details open>
                        <summary><h4>Description</h4></summary>
                        ${t.description?`<div class="description-content markdown-body">${oi(t.description)}</div>`:'<p class="text-muted">No description.</p>'}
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
                        <span class="property-value-static">${In(t.estimate,t.project_id)}</span>
                    </div>
                    ${t.labels&&t.labels.length>0?`
                    <div class="property-row">
                        <span class="property-label">Labels</span>
                        <span class="property-value-static property-labels-btn">
                            ${t.labels.map(T=>`
                                <span class="issue-label" style="background: ${re(T.color)}20; color: ${re(T.color)}">${u(T.name)}</span>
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
                        <span class="property-value-static epic-page-sprints" title="Points closed toward this goal in each recent sprint, oldest first">${Rb(d.sprints)}</span>
                    </div>`:""}
                    <div class="property-row">
                        <span class="property-label">Created</span>
                        <span class="property-value-static">${new Date(t.created_at).toLocaleDateString()}</span>
                    </div>
                </div>
            </aside>
        </div>
    `}function DL(e){e._epicPageHandler||(e._epicPageHandler=async t=>{var r;const n=e._epicState,i=t.target.closest("[data-epic-more-activity]");if(i&&n){i.disabled=!0;try{const l=await g.getEpicOverview(n.epic.id,{activitySkip:Number(i.dataset.skip)||0}),c=new Map([[n.epic.id,n.epic.identifier],...n.overview.tickets.map(d=>[d.id,d.identifier])]);(r=e.querySelector("#epic-activity-rows"))==null||r.insertAdjacentHTML("beforeend",Qb(l.activities,c)),l.more_activity?(i.dataset.skip=String((Number(i.dataset.skip)||0)+l.activities.length),i.disabled=!1):i.remove()}catch(l){i.disabled=!1,I("load activity",l)}return}const s=t.target.closest("[data-epic-sub-filter]");if(s){s.dataset.epicSubFilter!==wi&&(wi=s.dataset.epicSubFilter,Tl(e));return}const o=t.target.closest('.issue-row[data-issue-type="epic"] .issue-title');if(o&&!(t.metaKey||t.ctrlKey||t.shiftKey||t.button===1)){t.preventDefault(),t.stopPropagation(),ma(o.dataset.issueId);return}if(t.target.closest("#epic-needs-you-rows"))return;const a=t.target.closest(".epic-page-doc");if(a){ke(a.dataset.documentId);return}},e.addEventListener("click",e._epicPageHandler),e.addEventListener("keydown",t=>{var i,s;if(t.key!=="Enter")return;const n=(s=(i=t.target).closest)==null?void 0:s.call(i,".epic-page-doc");n&&ke(n.dataset.documentId)}))}se({"navigate-epic":(e,t)=>{ma(t.epicId)},"epic-open-as-ticket":(e,t)=>{ve(t.epicId)},"epic-follow-children":async(e,t)=>{try{await g.updateIssue(t.epicId,{status_follows_children:!0}),E("Status now follows its sub-issues"),await ma(t.epicId,!1)}catch(n){I("update epic",n)}}});function ML(e){let t=!1,n=null;return function(s){var a,r,l,c,d,p,f,h,v;if(s.metaKey||s.ctrlKey||s.altKey||s.isComposing)return;if(s.key==="Escape"&&((a=e.isInlineDropdownOpen)!=null&&a.call(e))){s.preventDefault(),e.closeInlineDropdowns();return}if(Jn(s.target)){s.key==="Escape"&&!s.defaultPrevented&&(e.isModalOpen()&&e.isModalDirty&&!e.isModalDirty()?(s.preventDefault(),e.closeModal()):s.target.blur());return}const o=e.isModalOpen();if(s.key==="Escape"){if(s.preventDefault(),o)if((r=e.isModalDirty)!=null&&r.call(e)){if(s.repeat)return;(l=e.confirmDiscardModal)!=null&&l.call(e)?e.closeModal():(c=e.focusModalField)==null||c.call(e)}else e.closeModal();else document.body.classList.contains("sidebar-open")&&e.closeSidebar?e.closeSidebar():e.leaveDetailView&&((d=e.isDetailViewActive)!=null&&d.call(e))&&e.isMenuOpen&&!e.isMenuOpen()?e.leaveDetailView():e.closeDropdowns();return}if(!o){if(s.key==="g"){t=!0,clearTimeout(n),n=setTimeout(()=>{t=!1},1e3);return}if(t){if(t=!1,clearTimeout(n),(p=e.isDetailViewActive)!=null&&p.call(e)&&["p","s","t","e","a","d"].includes(s.key))return;switch(s.key){case"i":e.navigateTo("issues");break;case"p":e.navigateTo("projects");break;case"s":e.navigateTo("sprints");break;case"d":e.navigateTo("documents");break;case"t":e.navigateTo("people");break;case"e":e.navigateTo("epics");break;case"r":e.navigateTo("rituals");break;case"w":e.navigateTo("inbox");break;case",":e.navigateTo("settings");break}return}switch(s.key){case"c":if((f=e.isDetailViewActive)!=null&&f.call(e))break;s.preventDefault(),e.showCreateIssueModal();break;case"m":s.preventDefault(),e.navigateTo("my-issues");break;case"i":s.preventDefault(),e.navigateTo("issues");break;case"b":s.preventDefault(),e.navigateTo("board");break;case"p":if((h=e.isDetailViewActive)!=null&&h.call(e))break;s.preventDefault(),(v=e.openProjectSwitcher)!=null&&v.call(e)||e.navigateTo("projects");break;case"?":s.preventDefault(),e.showKeyboardShortcutsHelp();break;case"/":s.preventDefault(),e.focusSearch();break}}}}function RL(e){return function(n){var i;if(n.metaKey||n.ctrlKey){if(n.key==="Enter"){if(e.isModalOpen()){const s=e.getModalForm();if(s)n.preventDefault(),s.dispatchEvent(new Event("submit",{cancelable:!0}));else{const o=e.getModalPrimaryBtn();o&&!o.disabled&&(n.preventDefault(),o.click())}}else{const s=(i=document.activeElement)==null?void 0:i.closest("form");s&&(n.preventDefault(),s.dispatchEvent(new Event("submit",{bubbles:!0,cancelable:!0})))}return}n.key==="k"&&(n.preventDefault(),e.isCommandPaletteOpen()?e.closeCommandPalette():e.isModalOpen()||e.openCommandPalette())}}}function bn(e,t,n=Ja){const i=document.querySelectorAll(n);i.length!==0&&(e=Math.max(0,Math.min(i.length-1,e)),i.forEach(s=>s.classList.remove("keyboard-selected")),t(e),i[e].classList.add("keyboard-selected"),i[e].scrollIntoView({block:"nearest",behavior:"smooth"}))}function Zb(){const e=document.querySelector(".main-content");e&&(e.hasAttribute("tabindex")||e.setAttribute("tabindex","-1"),e.focus({preventScroll:!0}))}function fa(e){var n,i;return(i=(n=e.target).closest)!=null&&i.call(n,".sidebar-nav")?!e.metaKey&&!e.ctrlKey&&!e.altKey&&(e.key==="j"||e.key==="k")?(Zb(),!1):!0:!1}function jL(e){const t=Ja;function n(s){return s<0?null:document.querySelectorAll(t)[s]||null}function i(s,o,a,r){const l=n(o);if(!l)return;const c=l.dataset.issueId;if(!c||c.startsWith("temp-"))return;s.preventDefault(),s.stopImmediatePropagation();const d=l.querySelector(`.${r}`);d&&e.showInlineDropdown&&e.showInlineDropdown(s,a,c,d)}return function(o){var l,c,d,p,f;if(e.getCurrentView()!=="issues"||(l=e.isDetailViewActive)!=null&&l.call(e)||Jn(o.target)||fa(o)||(o.key==="Enter"||o.key===" ")&&((d=(c=o.target).closest)!=null&&d.call(c,".issue-group-header"))||e.isModalOpen()||e.isCommandPaletteOpen()||(p=e.isInlineDropdownOpen)!=null&&p.call(e))return;["j","k","ArrowDown","ArrowUp"].includes(o.key)&&((f=e.beforeNavigate)==null||f.call(e));const a=document.querySelectorAll(t);if(a.length===0)return;const r=e.getSelectedIndex();switch(o.key){case"j":case"ArrowDown":o.preventDefault(),bn(r+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":o.preventDefault(),bn(r-1,e.setSelectedIndex,t);break;case"Enter":if(r>=0&&a[r]){o.preventDefault();const h=a[r].dataset.issueId;h&&!h.startsWith("temp-")&&e.viewIssue(h)}break;case"e":if(r>=0&&a[r]){o.preventDefault();const h=a[r].dataset.issueId;h&&!h.startsWith("temp-")&&e.showEditIssueModal(h)}break;case"s":i(o,r,"status","status-btn");break;case"p":i(o,r,"priority","priority-btn");break;case"a":i(o,r,"assignee","assignee-btn");break;case"Escape":r>=0&&(o.preventDefault(),a.forEach(h=>h.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function PL(e){const t="#documents-list .list-item, #documents-list .grid-item";return function(i){var a;if(e.getCurrentView()!=="documents"||(a=e.isDetailViewActive)!=null&&a.call(e)||Jn(i.target)||fa(i)||e.isModalOpen()||e.isCommandPaletteOpen())return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex();switch(i.key){case"j":case"ArrowDown":i.preventDefault(),bn(o+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":i.preventDefault(),bn(o-1,e.setSelectedIndex,t);break;case"Enter":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.documentId;r&&e.viewDocument(r)}break;case"e":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.documentId;r&&e.showEditDocumentModal&&e.showEditDocumentModal(r)}break;case"Escape":o>=0&&(i.preventDefault(),s.forEach(r=>r.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function Un(){return["issue-detail-view","epic-detail-view","document-detail-view","sprint-detail-view","channel-view","logbook-view"].some(e=>{const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")})}function qL(e){const t="#inbox-list .inbox-row";return function(i){var r,l,c,d,p,f;if(e.getCurrentView()!=="inbox"||(r=e.isDetailViewActive)!=null&&r.call(e)||Jn(i.target)||fa(i)||e.isModalOpen()||e.isCommandPaletteOpen()||i.isComposing||(l=e.isInlineDropdownOpen)!=null&&l.call(e))return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex(),a=h=>{var w,y,k,$;const v=!!((y=(w=document.activeElement)==null?void 0:w.closest)!=null&&y.call(w,"#inbox-list"));if((k=e.collapseInboxExpand)==null||k.call(e),bn(o+h,e.setSelectedIndex,t),v){const _=document.querySelector(`${t}.keyboard-selected`);($=(_==null?void 0:_.querySelector(".inbox-row-toggle"))||_)==null||$.focus({preventScroll:!0})}};switch(i.key){case"j":case"ArrowDown":i.preventDefault(),a(1);break;case"k":case"ArrowUp":i.preventDefault(),a(-1);break;case"Enter":if((d=(c=i.target).closest)!=null&&d.call(c,"#inbox-list")&&i.target.closest('a[href], button, summary, [contenteditable]:not([contenteditable="false"])'))break;o>=0&&s[o]&&(i.preventDefault(),e.toggleInboxExpand(s[o]));break;case"e":o>=0&&s[o]&&e.archiveInboxEntry&&(i.preventDefault(),e.archiveInboxEntry(s[o]));break;case"Escape":if((p=e.isEscapeLayerAbove)!=null&&p.call(e))break;if((f=e.collapseInboxExpand)!=null&&f.call(e)){i.preventDefault(),i.stopImmediatePropagation();break}o>=0&&(i.preventDefault(),i.stopImmediatePropagation(),s.forEach(h=>h.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function NL(e){const t="#kanban-board .kanban-card";return function(i){var a;if(e.getCurrentView()!=="board"||(a=e.isDetailViewActive)!=null&&a.call(e)||Jn(i.target)||fa(i)||e.isModalOpen()||e.isCommandPaletteOpen())return;const s=document.querySelectorAll(t);if(s.length===0)return;const o=e.getSelectedIndex();switch(i.key){case"j":case"ArrowDown":i.preventDefault(),bn(o+1,e.setSelectedIndex,t);break;case"k":case"ArrowUp":i.preventDefault(),bn(o-1,e.setSelectedIndex,t);break;case"Enter":if(o>=0&&s[o]){i.preventDefault();const r=s[o].dataset.id;r&&e.viewIssue(r)}break;case"Escape":o>=0&&(i.preventDefault(),s.forEach(r=>r.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}function OL(){const e=".sidebar-nav .nav-item";return function(n){const i=document.activeElement;if(!i||!i.classList.contains("nav-item"))return;const s=Array.from(document.querySelectorAll(e)),o=s.indexOf(i);if(o===-1)return;let a;switch(n.key){case"ArrowDown":a=s[Math.min(s.length-1,o+1)];break;case"ArrowUp":a=s[Math.max(0,o-1)];break;case"Home":a=s[0];break;case"End":a=s[s.length-1];break;default:return}a&&(n.preventDefault(),a.focus())}}function vp(e){const{view:t,selector:n,open:i}=e;return function(o){var l,c,d,p;if(e.getCurrentView()!==t||(l=e.isDetailViewActive)!=null&&l.call(e)||Jn(o.target)||fa(o)||e.isModalOpen()||e.isCommandPaletteOpen()||(c=e.isInlineDropdownOpen)!=null&&c.call(e))return;const a=document.querySelectorAll(n);if(a.length===0)return;const r=e.getSelectedIndex();switch(o.key){case"j":case"ArrowDown":o.preventDefault(),bn(r+1,e.setSelectedIndex,n);break;case"k":case"ArrowUp":o.preventDefault(),bn(r-1,e.setSelectedIndex,n);break;case"Enter":if((p=(d=o.target).closest)!=null&&p.call(d,'button, a[href], [role="button"]'))break;r>=0&&a[r]&&(o.preventDefault(),i(a[r]));break;case"Escape":r>=0&&(o.preventDefault(),a.forEach(f=>f.classList.remove("keyboard-selected")),e.setSelectedIndex(-1));break}}}const HL={document:{listLabel:"Document history",bodyField:"content",fetchList:e=>g.getDocumentRevisions(e),fetchOne:(e,t)=>g.getDocumentRevision(e,t)},issue:{listLabel:"Description history",bodyField:"description",fetchList:e=>g.getIssueDescriptionRevisions(e),fetchOne:(e,t)=>g.getIssueDescriptionRevision(e,t)}};let K=null,Gn=0;async function Xb(e,t){var o,a;const n=HL[e];if(!n){I("open revision history",new Error(`Unknown entity type: ${e}`));return}const i=++Gn;K=null;let s;try{s=await n.fetchList(t)}catch(r){I("load revision history",r);return}if(i===Gn){if(K={token:i,entityType:e,entityId:t,adapter:n,revisions:s,cache:new Map,mode:"view",viewVersion:((o=s[0])==null?void 0:o.version)??null,compareFromVersion:null,compareToVersion:null},K.viewVersion!=null)try{const r=await n.fetchOne(t,K.viewVersion);if(i!==Gn)return;K.cache.set(K.viewVersion,r)}catch(r){i===Gn&&I("load revision",r)}document.getElementById("modal-title").textContent=n.listLabel,(a=document.querySelector(".modal"))==null||a.classList.add("modal-wide"),Ll(),z()}}function Ll(){const e=document.getElementById("modal-content");if(!e||!K)return;if(K.revisions.length===0){e.innerHTML='<p class="text-muted">No revisions yet.</p>';return}const t=FL(),n=K.mode==="compare"?GL():UL();e.innerHTML=`
    <div class="revision-viewer">
      <aside class="revision-list">${t}</aside>
      <div class="revision-panel">${n}</div>
    </div>
  `}function FL(){const e=K.revisions.map(n=>{const i=K.mode==="view"?n.version===K.viewVersion:n.version===K.compareFromVersion||n.version===K.compareToVersion,s=K.mode==="compare"?n.version===K.compareFromVersion?' <span class="rev-tag">from</span>':n.version===K.compareToVersion?' <span class="rev-tag">to</span>':"":"";return`
      <button
        class="revision-list-item${i?" is-selected":""}"
        data-action="select-revision-version"
        data-version="${n.version}"
      >
        <div class="revision-version">v${n.version}${s}</div>
        <div class="revision-meta">
          <span class="revision-author">${u(n.author_name||"Unknown")} ${Ya(n.author)}</span>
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
  `}function UL(){const e=K.viewVersion;if(e==null)return'<p class="text-muted">Pick a version.</p>';const t=K.cache.get(e);if(!t)return'<p class="text-muted">Loading…</p>';const n=t.title?`<h3 class="revision-snapshot-title">${u(t.title)}</h3>`:"",i=t[K.adapter.bodyField]||"",s=i?`<div class="markdown-body">${yt(i)}</div>`:'<p class="text-muted">(empty)</p>';return`
    <div class="revision-panel-header">
      <div>
        <strong>v${t.version}</strong>
        <span class="text-muted"> &middot; ${u(t.author_name||"Unknown")} &middot; ${Ae(t.created_at)}</span>
      </div>
    </div>
    ${n}
    ${s}
  `}function GL(){const e=K.compareFromVersion,t=K.compareToVersion;if(e==null||t==null)return`
      <p class="text-muted">
        Pick two versions in the sidebar to compare.
        ${e!=null?`<br>From: v${e}`:""}
        ${t!=null?`<br>To: v${t}`:""}
      </p>
    `;const n=K.cache.get(e),i=K.cache.get(t);if(!n||!i)return'<p class="text-muted">Loading…</p>';const s=n[K.adapter.bodyField]||"",o=i[K.adapter.bodyField]||"",a=zL(s,o);let r="";return"title"in n&&n.title!==i.title&&(r=`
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
  `}function zL(e,t){const n=e.split(`
`),i=t.split(`
`),s=VL(n,i);return s.every(a=>a.type==="equal")?'<p class="text-muted">No changes.</p>':`<div class="revision-diff">${s.map(a=>a.type==="equal"?a.lines.map(r=>`<div class="diff-line diff-context">${u(r)||"&nbsp;"}</div>`).join(""):a.type==="add"?a.lines.map(r=>`<div class="diff-line diff-add">+ ${u(r)||"&nbsp;"}</div>`).join(""):a.type==="del"?a.lines.map(r=>`<div class="diff-line diff-del">- ${u(r)||"&nbsp;"}</div>`).join(""):"").join("")}</div>`}function VL(e,t){const n=e.length,i=t.length,s=Array(n+1).fill(null).map(()=>new Int32Array(i+1));for(let l=n-1;l>=0;l--)for(let c=i-1;c>=0;c--)e[l]===t[c]?s[l][c]=s[l+1][c+1]+1:s[l][c]=Math.max(s[l+1][c],s[l][c+1]);const o=[];let a=0,r=0;for(;a<n&&r<i;)e[a]===t[r]?(ha(o,"equal",e[a]),a++,r++):s[a+1][r]>=s[a][r+1]?(ha(o,"del",e[a]),a++):(ha(o,"add",t[r]),r++);for(;a<n;)ha(o,"del",e[a++]);for(;r<i;)ha(o,"add",t[r++]);return o}function ha(e,t,n){const i=e[e.length-1];i&&i.type===t?i.lines.push(n):e.push({type:t,lines:[n]})}async function KL(e){if(!K)return;const t=K.token,n=K;if(!n.cache.has(e))try{const i=await n.adapter.fetchOne(n.entityId,e);if(K!==n||Gn!==t)return;n.cache.set(e,i)}catch(i){K===n&&Gn===t&&I("load revision",i);return}n.mode==="view"?n.viewVersion=e:n.compareFromVersion==null?n.compareFromVersion=e:n.compareToVersion==null&&e!==n.compareFromVersion?e<n.compareFromVersion?(n.compareToVersion=n.compareFromVersion,n.compareFromVersion=e):n.compareToVersion=e:e<n.compareFromVersion?(n.compareToVersion=n.compareFromVersion,n.compareFromVersion=e):e!==n.compareFromVersion&&(n.compareToVersion=e),Ll()}function WL(){if(!K)return;const e=K.token,t=K;if(t.mode==="view"){t.mode="compare";const n=t.viewVersion,i=t.revisions.findIndex(a=>a.version===n);if(i>=0&&i+1<t.revisions.length){const a=t.revisions[i+1].version;t.compareFromVersion=a,t.compareToVersion=n}else t.compareFromVersion=n,t.compareToVersion=null;let s=null;const o=[t.compareFromVersion,t.compareToVersion].filter(a=>a!=null&&!t.cache.has(a));Promise.all(o.map(a=>t.adapter.fetchOne(t.entityId,a).then(r=>{K===t&&Gn===e&&t.cache.set(a,r)}).catch(r=>{s||(s=r)}))).then(()=>{K!==t||Gn!==e||(s&&I("load revisions to compare",s),Ll())})}else t.mode="view",t.compareFromVersion=null,t.compareToVersion=null;Ll()}se({"show-document-revisions":(e,t)=>{Xb("document",t.documentId)},"show-issue-description-revisions":(e,t)=>{Xb("issue",t.issueId)},"select-revision-version":(e,t)=>{KL(Number(t.version))},"toggle-revision-compare":()=>{WL()},"close-revision-viewer":()=>{K=null,F()}});function Al(e){return pt().find(t=>t.id===(e==null?void 0:e.user_id))||null}function Jb(e){if(!e)return"Team-wide";const t=le().find(n=>n.id===e);return t?`Project ${t.key}`:"One project"}function ey(e,t=te()){return!(e!=null&&e.is_agent)||!t||!Al(e)?!1:e.owner_id===t.id||vs()}function ty(e){const t=Al(e);return t?!!t.can_register:(e==null?void 0:e.kind)==="service"}function YL(e,t){var n,i;return((n=pt().find(s=>s.id===e))==null?void 0:n.name)||((i=t.find(s=>s.user_id===e))==null?void 0:i.name)}function yn(e,t){return`<dt>${u(e)}</dt><dd>${t}</dd>`}function Cl(e,t){return e?`<a href="/people/${m(e)}" data-action="view-person" data-user-id="${m(e)}">${u(t||"Unknown")}</a>`:u(t||"Unknown")}function QL(e,t=[]){if(!(e!=null&&e.is_agent))return"";const n=Al(e);if(!n)return`
        <section class="agent-profile-section">
            <div class="section-header"><h3>Access</h3></div>
            <dl class="agent-access">
                ${yn("Scope","A guest from another team, with a membership here")}
                ${yn("Owner",Cl(e.owner_id,e.owner_name))}
            </dl>
        </section>`;const i=(n.kind||e.kind)==="session",s=ty(e),o=[yn("Scope",u(Jb(n.agent_project_id??e.project_id))),yn("Owner",Cl(e.owner_id||n.parent_user_id,e.owner_name||n.parent_user_name))];if(n.is_active===!1&&o.push(yn("Status","Deactivated: its keys no longer sign in")),i){const f=n.registered_by_id;o.push(yn("Registered by",f?Cl(f,YL(f,t)):"A registrar")),o.push(yn("Last used",n.last_used_at?u(Be(n.last_used_at)):"Never"))}else o.push(yn("Registrar",s?"Yes: registers one identity per session and cannot write as itself":"No"));if(s){const f=pt().filter(h=>h.registered_by_id===e.user_id&&h.is_active!==!1);o.push(yn("Sessions registered",f.length?f.map(h=>Cl(h.id,h.name)).join(", "):"None active"))}const a=ey(e),r=m(e.user_id),l=m(e.name||"Agent"),c=n.is_active!==!1,d=a?`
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
    `}let ny=0;async function Bl(e){var r;if(((r=document.getElementById("agent-credentials"))==null?void 0:r.dataset.agentId)!==e)return;const t=++ny;let n,i;try{[n,i]=await Promise.all([g.getAgentKeys(e),g.getConnections().catch(()=>[])])}catch(l){n=null,console.error("Failed to load agent credentials:",l)}if(t!==ny)return;const s=document.getElementById("agent-credentials");if(!s||s.dataset.agentId!==e)return;if(s.removeAttribute("aria-busy"),n===null){s.innerHTML='<p class="person-bio-empty">Couldn’t load its keys.</p>';return}const o=(i||[]).filter(l=>{var c;return l.acts_as!=="person"&&((c=l.agent)==null?void 0:c.id)===e}),a=n.filter(l=>l.is_active);if(!a.length&&!o.length){s.innerHTML='<p class="person-bio-empty">No active keys or connected apps.</p>';return}s.innerHTML=[...a.map(l=>`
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
            </div>`})].join("")}async function ZL(e,t){if(confirm("Revoke this key? Anything signing in with it stops working at once."))try{await g.revokeApiKey(e),Bl(t)}catch(n){I("revoke the key",n)}}const Dl={bio:4e3,pronouns:40,tagline:120,name:255};let Me=[],ga=null,iy=new Map,bp=!1,Ml=0,va=null,Ss=null,ba=null,Rl=!1,yp=0,wp={teamId:null,role:null};function XL(){return Me}async function sy(e,t){const n=await g.getTeamRoster(e,{includeIdle:t}),i=te(),s=Array.isArray(n)?n.find(o=>o.user_id===(i==null?void 0:i.id)):null;return wp={teamId:e,role:(s==null?void 0:s.role)??null},n}function JL(e,t){!t||ga!==e||(Me=Me.map(n=>n.user_id===t.user_id?t:n))}function eA(){return Array(4).fill(0).map(()=>`
        <div class="list-row-2line person-row-skeleton">
            <div class="skeleton skeleton-title"></div>
        </div>
    `).join("")}async function tA(e){try{const t=await g.getTeamIssues(e,{status:["in_progress"],sort_by:"updated",order:"desc",limit:200}),n=new Map;for(const i of t||[])i.assignee_id&&(n.has(i.assignee_id)||n.set(i.assignee_id,[]),n.get(i.assignee_id).push(i));return n}catch(t){return console.error("Failed to load what the team is working on:",t),new Map}}async function jl(){const e=A();if(!e)return;const t=++Ml,n=bp,i=document.getElementById("people-list");i&&(i.innerHTML=eA(),i.setAttribute("aria-busy","true"));const s=document.getElementById("people-show-idle");s&&(s.checked=bp),Ov().then(()=>{t===Ml&&(vs()?fl():Hv(),ga===e.id&&Ts())});try{const[o,a]=await Promise.all([sy(e.id,n),tA(e.id)]);if(t!==Ml)return;Me=o,ga=e.id,iy=a,Ts()}catch(o){if(t!==Ml)return;i==null||i.removeAttribute("aria-busy"),i&&(i.innerHTML=X({icon:W.team,heading:"Couldn't load the roster",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-people"},variant:"error"})),I("load the roster",o)}}function Pl(e){if(!e.is_agent){const i=e.role||"member";return i.charAt(0).toUpperCase()+i.slice(1)}const n=[e.kind==="session"?"Session":e.kind==="service"?"Registrar":"Agent"];return e.owner_name&&n.push(`of ${e.owner_name}`),e.idle&&n.push("· idle"),n.join(" ")}function nA(e){const t=iy.get(e.user_id)||[];if(t.length){const[n]=t,i=t.length>1?` and ${t.length-1} more`:"";return`<span class="status-dot status-dot-in_progress" aria-hidden="true"></span>Working on ${u(n.identifier)} ${u(n.title)}${i}`}return e.is_agent?`${e.owner_name?`Agent of ${u(e.owner_name)}`:"Agent"}${e.idle?" · idle":""}`:e.tagline?u(e.tagline):u(Pl(e))}function iA(e){const t=m(e.user_id),n=e.mention_handle?` <span class="person-row-handle">@${u(e.mention_handle)}</span>`:"",i=[];return e.is_agent?(i.push(`<span class="badge badge-neutral">${u(Jb(e.project_id))}</span>`),ty(e)?i.push('<span class="badge badge-accent">Registrar</span>'):e.kind==="session"&&i.push('<span class="badge badge-neutral">Session</span>')):e.role&&e.role!=="member"&&i.push(`<span class="badge badge-neutral">${u(Pl(e))}</span>`),`
        <a class="list-row-2line person-row${e.idle?" person-row-idle":""}"
           href="/people/${t}" data-action="view-person" data-user-id="${t}">
            <span class="person-row-avatar" aria-hidden="true">${vt(e,`avatar person-avatar${e.is_agent?" person-avatar-agent":""}`)}</span>
            <span class="list-row-main">
                <span class="list-row-title">${u(e.name)}${n}</span>
                <span class="list-row-sub">${nA(e)}</span>
            </span>
            <span class="list-row-right">${i.join("")}</span>
        </a>
    `}function oy(e,t,n,i=""){return`
        <div class="section-header people-section-header">
            <h3>${e} <span class="section-count">${t.length}</span></h3>${i}
        </div>
        <div class="people-rows">${t.map(iA).join("")||`<p class="people-empty">${n}</p>`}</div>
    `}function Ts(){const e=document.getElementById("people-list");if(!e)return;e.removeAttribute("aria-busy");const t=Me.filter(o=>!o.is_agent),n=Me.filter(o=>o.is_agent),i=te(),s=i?`<button class="btn btn-secondary btn-small" data-action="edit-profile" data-user-id="${m(i.id)}">Edit your profile</button>`:"";e.innerHTML=oy("Humans",t,"No one yet.",s)+oy("Agents",n,"No agents yet.")+sA()}function sA(){var s;if(!vs())return"";const e=new Set(Me.map(o=>o.user_id)),t=new Set(pt().map(o=>o.id)),n=(s=te())==null?void 0:s.id,i=Et().filter(o=>!e.has(o.user_id)&&!t.has(o.user_id));return i.length?`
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
    `:""}function oA(e){return{user_id:e.id,name:e.name,avatar_url:e.avatar_url,pronouns:e.pronouns,tagline:e.tagline,bio:e.bio,mention_handle:null,is_agent:!0,role:null,kind:e.kind,owner_id:e.parent_user_id,owner_name:e.parent_user_name,project_id:e.agent_project_id,idle:!!e.idle,joined_at:e.created_at}}function aA(e){var i,s,o;const t=(i=A())==null?void 0:i.id;if(!t||!e)return!1;let n=null;return e.id===((s=te())==null?void 0:s.id)&&wp.teamId===t?n=wp.role:ga===t&&(n=((o=Me.find(a=>a.user_id===e.id))==null?void 0:o.role)??null),n==="admin"||n==="owner"}function ay(e,t=te()){return!e||!t?!1:e.user_id===t.id?!0:!!e.is_agent&&(e.owner_id===t.id||aA(t))}async function ry(e,t,{fresh:n=!1}={}){if(!n&&ga===e){const o=Me.find(a=>a.user_id===t);if(o)return o}const s=(await sy(e,!0)).find(o=>o.user_id===t)||null;return JL(e,s),s}let ly=0,ya=null;async function Ls(e,t=!0){var r;t&&ut(),lr();const n=++ly,i=A();if(!i)return;const s=window.location.pathname,o=()=>{var l;return n!==ly||((l=A())==null?void 0:l.id)!==i.id||window.location.pathname!==s};let a;try{a=await ry(i.id,e)}catch(l){if(o())return;I("load this profile",l),t||history.replaceState({view:"people"},"","/people"),O("people",t);return}if(!o()){if(!a){const l=pt().find(c=>c.id===e);l&&(a=oA(l))}if(!a){E("Not on this team’s roster","error"),t||history.replaceState({view:"people"},"","/people"),O("people",t);return}t&&history.pushState({personId:e,view:"people"},"",`/people/${encodeURIComponent(e)}`),Zn("people"),mo("people"),$p(a),window.scrollTo(0,0),(r=document.querySelector("#person-detail-view .person-profile-name"))==null||r.focus({preventScroll:!0})}}function rA(){let e=document.getElementById("person-detail-view");return e||(e=document.createElement("div"),e.id="person-detail-view",e.className="view",document.querySelector(".main-content").appendChild(e)),e}function $p(e,{withIssues:t=!0}={}){var l;document.querySelectorAll(".view").forEach(c=>c.classList.add("hidden"));const n=rA();n.classList.remove("hidden"),n.dataset.userId=e.user_id,ya=e;const i=m(e.user_id),s=ay(e),o=e.user_id===((l=te())==null?void 0:l.id),a=e.bio?`<div class="person-bio markdown-body">${oi(e.bio)}</div>`:`<p class="person-bio-empty">${o?"You haven’t written a bio yet.":"No bio yet."}</p>`,r=e.joined_at?`<span>Joined ${u(new Date(e.joined_at).toLocaleDateString())}</span>`:"";n.innerHTML=`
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
                <div class="person-role">${u(Pl(e))}${r?" · ":""}${r}</div>
            </div>
        </div>
        ${a}
        <div class="person-sections">
            <section class="person-work">
                <div class="section-header"><h3>Working on</h3></div>
                <div id="person-issues" class="person-issues"><div class="skeleton skeleton-title"></div></div>
            </section>
            ${e.is_agent?QL(e,Me):""}
            ${!e.is_agent||!Al(e)?lA(e):""}
        </div>
    `,t&&uA(e.user_id),ey(e)&&Bl(e.user_id)}function lA(e){var i;if(!vs())return"";const t=Et().find(s=>s.user_id===e.user_id);if(!t)return"";const n=e.user_id!==((i=te())==null?void 0:i.id)&&t.role!=="owner";return`
        <section class="agent-profile-section">
            <div class="section-header"><h3>Membership</h3></div>
            <dl class="agent-access">
                <dt>Role</dt><dd>${u(Pl(e))}</dd>
                ${t.user_email?`<dt>Email</dt><dd>${u(t.user_email)}</dd>`:""}
            </dl>
            ${n?`<div class="agent-profile-actions"><button class="btn btn-danger-outline" data-action="remove-member" data-user-id="${m(e.user_id)}">Remove from team</button></div>`:""}
        </section>
    `}function ql(){const e=document.getElementById("people-view");return!!e&&!e.classList.contains("hidden")}function cA(e){const{agentId:t,deleted:n,created:i,credentials:s}=e.detail||{};if(s){Bl(t);return}if(n){Me=Me.filter(o=>o.user_id!==t),wa(t)?O("people"):ql()&&Ts();return}if(i){ql()&&jl();return}wa(t)&&ya?$p(ya):ql()&&Ts()}function dA(e){const{userId:t}=e.detail||{};Me=Me.filter(n=>n.user_id!==t),wa(t)?O("people"):ql()&&Ts()}typeof window<"u"&&(window.addEventListener("chaotic:agent-changed",cA),window.addEventListener("chaotic:member-removed",dA));const cy=["in_progress","in_review","todo"];let dy=0;async function uA(e){const t=A();if(!t)return;const n=++dy;let i;try{i=await g.getTeamIssues(t.id,{assignee_id:e,status:cy,sort_by:"status",order:"asc",limit:20})}catch(a){i=null,console.error("Failed to load their issues:",a)}if(n!==dy)return;const s=document.getElementById("person-issues");if(!s)return;if(i===null){s.innerHTML='<p class="person-bio-empty">Couldn’t load their issues.</p>';return}if(!i.length){s.innerHTML='<p class="person-bio-empty">Nothing open assigned.</p>';return}const o=a=>cy.indexOf(a.status);s.innerHTML=[...i].sort((a,r)=>o(a)-o(r)).map(a=>`
        <a class="person-issue" href="/issue/${encodeURIComponent(a.identifier)}" data-action="person-open-issue" data-identifier="${m(a.identifier)}">
            <span class="person-issue-id">${u(a.identifier)}</span>
            <span class="person-issue-title">${u(a.title)}</span>
            <span class="person-issue-status">${u(String(a.status).replace("_"," "))}</span>
        </a>
    `).join("")}const kp=["name","avatar_url","pronouns","tagline","bio"];function pA(e){const t=(n,i)=>{const s=String(i??"").replace(/\r\n?/g,`
`);return n==="bio"&&s.startsWith(`
`)?s.slice(1):s};return Object.fromEntries(kp.map(n=>[n,t(n,e==null?void 0:e[n])]))}let _p=0;async function mA(e){var l;const t=te(),n=A();if(!t||!n)return;const i=++_p,s=window.location.pathname;let o;try{o=await ry(n.id,e,{fresh:!0})}catch(c){i===_p&&I("load this profile",c);return}if(i!==_p||window.location.pathname!==s||((l=A())==null?void 0:l.id)!==n.id||(!o&&e===t.id&&(o={...t,user_id:t.id}),!o||!ay(o,t)))return;va=e,ba=o,Ss=pA(o),yp++;const a=e===t.id,r=c=>m(c||"");document.getElementById("modal-title").textContent=a?"Edit your profile":`Edit ${o.name}`,document.getElementById("modal-content").innerHTML=`
        <form data-action="save-profile">
            <div class="form-group">
                <label for="profile-name">Name</label>
                <input type="text" id="profile-name" value="${r(o.name)}" maxlength="${Dl.name}" required>
            </div>
            <div class="form-group">
                <label for="profile-avatar">Avatar</label>
                <input type="text" id="profile-avatar" value="${r(o.avatar_url)}" placeholder="An emoji, or an https image URL">
            </div>
            <div class="form-group">
                <label for="profile-photo">Photo</label>
                <div class="profile-photo-row">
                    <input type="file" id="profile-photo" accept="image/png,image/jpeg,image/webp,image/gif" data-action="pick-profile-photo"${$a?" disabled":""}>
                    <button type="button" class="btn btn-secondary btn-small${Sc.test(o.avatar_url||"")?"":" hidden"}" id="profile-photo-remove" data-action="remove-profile-photo"${$a?" disabled":""}>Remove photo</button>
                </div>
                <p class="form-help">Uploads at once, cropped square and resized to ${my}px.</p>
            </div>
            <div class="form-group">
                <label for="profile-pronouns">Pronouns</label>
                <input type="text" id="profile-pronouns" value="${r(o.pronouns)}" maxlength="${Dl.pronouns}" placeholder="e.g. they/them">
            </div>
            <div class="form-group">
                <label for="profile-tagline">Tagline</label>
                <input type="text" id="profile-tagline" value="${r(o.tagline)}" maxlength="${Dl.tagline}" placeholder="One line under your name">
            </div>
            <div class="form-group">
                <label for="profile-bio">Bio</label>
                <textarea id="profile-bio" rows="8" maxlength="${Dl.bio}" placeholder="Markdown: who you are, what you work on, how to work with you">${u(o.bio||"")}</textarea>
                <p class="form-help">Leave a field blank to clear it.</p>
            </div>
            <button type="submit" class="btn btn-primary"${Rl?" disabled":""}>Save</button>
        </form>
    `,z()}function fA(e,t=null){const n=o=>{var a;return((a=e.querySelector(`#${o}`))==null?void 0:a.value)??""},i={name:n("profile-name"),avatar_url:n("profile-avatar").trim(),pronouns:n("profile-pronouns"),tagline:n("profile-tagline"),bio:n("profile-bio")},s={};for(const o of kp){const a=t?String(t[o]??""):null;(o==="avatar_url"?i[o]===(a==null?void 0:a.trim()):i[o]===a)||(s[o]=o==="avatar_url"?i[o]||null:i[o])}return s}function uy(e){var i;const t=window.scrollY,n=document.getElementById("person-issues");$p(e,{withIssues:!1}),n&&((i=document.getElementById("person-issues"))==null||i.replaceWith(n)),window.scrollTo(0,t)}function wa(e){const t=document.getElementById("person-detail-view");return!!t&&!t.classList.contains("hidden")&&t.dataset.userId===e}function py(){va=null,Ss=null,ba=null,F()}async function hA(e){e.preventDefault();const t=va;if(!t||Rl)return;const n=e.target.closest("form")||e.target,i=fA(n,Ss);if(!Object.keys(i).length){py();return}const s=te(),o=t===(s==null?void 0:s.id),a=ba,r=yp,l=n.querySelector('button[type="submit"]');Rl=!0,l&&(l.disabled=!0);try{const c=o?await g.updateMe(i):await g.updateAgent(t,i),d=Object.fromEntries(kp.map(p=>[p,(c==null?void 0:c[p])??null]));Me=Me.map(p=>p.user_id===t?{...p,...d}:p),o&&(qt({...s,...d}),bl()),r===yp&&py(),E("Profile saved","success"),Qn(c),wa(t)?uy({...a,...d}):Ts()}catch(c){I("save the profile",c)}finally{Rl=!1,l&&(l.disabled=!1);const c=document.querySelector('#modal-content form[data-action="save-profile"] button[type="submit"]');c&&(c.disabled=!1)}}const my=256;async function gA(e,t=my){var l;const n=await createImageBitmap(e),i=Math.min(n.width,n.height),s=document.createElement("canvas");s.width=t,s.height=t,s.getContext("2d").drawImage(n,(n.width-i)/2,(n.height-i)/2,i,i,0,0,t,t),(l=n.close)==null||l.call(n);const o=c=>new Promise(d=>s.toBlob(d,c,.9)),a=await o("image/webp");let r=a&&a.type==="image/webp"?a:null;if(!r){const c=s.getContext("2d");c.globalCompositeOperation="destination-over",c.fillStyle="#fff",c.fillRect(0,0,t,t),r=await o("image/jpeg")}if(!r)throw new Error("This browser could not convert the picture. Try a PNG or JPEG file.");return r}let $a=!1;function fy(e){for(const t of["profile-photo","profile-photo-remove"]){const n=document.getElementById(t);n&&(n.disabled=e)}}function vA(e,t){var s;if(!e||!t||t.id&&t.id!==e)return;const n=t.avatar_url??null;Me=Me.map(o=>o.user_id===e?{...o,avatar_url:n}:o);const i=te();if(i&&i.id===e&&(qt({...i,avatar_url:n}),bl()),va===e&&Ss){const o=document.getElementById("profile-avatar");o&&(o.value=n||""),Ss={...Ss,avatar_url:n||""},ba={...ba,avatar_url:n},(s=document.getElementById("profile-photo-remove"))==null||s.classList.toggle("hidden",!Sc.test(n||""))}ya&&wa(e)&&uy({...ya,avatar_url:n})}function hy(){const e=te(),t=va||(e==null?void 0:e.id);return t?{userId:t,self:t===(e==null?void 0:e.id)}:null}async function gy(e,t,n,i){if(!($a||!e)){$a=!0,fy(!0);try{vA(e.userId,await t()),E(n,"success")}catch(s){I(i,s)}finally{$a=!1,fy(!1)}}}async function bA(e,t=gA){var s;const n=(s=e.files)==null?void 0:s[0];if(!n)return;const i=hy();try{await gy(i,async()=>{const o=await t(n);return i.self?g.uploadAvatar(o):g.uploadAgentAvatar(i.userId,o)},"Photo uploaded","upload the photo")}finally{e.value=""}}function yA(){const e=hy();return gy(e,()=>e.self?g.deleteAvatar():g.deleteAgentAvatar(e.userId),"Photo removed","remove the photo")}function Ep(e){return e.metaKey||e.ctrlKey||e.shiftKey||e.button===1}se({"view-person":(e,t)=>{e.type!=="click"||Ep(e)||(e.preventDefault(),Ls(t.userId))},"edit-profile":(e,t)=>{e.type==="click"&&(e.preventDefault(),mA(t.userId))},"view-my-profile":e=>{var n;if(e.type!=="click")return;e.preventDefault(),(n=document.getElementById("user-dropdown"))==null||n.classList.add("hidden");const t=te();t&&Ls(t.id)},"pick-profile-photo":(e,t,n)=>{e.type==="change"&&bA(n)},"remove-profile-photo":e=>{e.type==="click"&&yA()},"save-profile":e=>{hA(e)},"retry-load-people":e=>{e.type==="click"&&jl()},"person-open-issue":(e,t)=>{e.type!=="click"||Ep(e)||(e.preventDefault(),cr(t.identifier))},"revoke-agent-key":(e,t)=>{e.type==="click"&&ZL(t.keyId,t.agentId)},"revoke-agent-connection":async(e,t)=>{e.type==="click"&&(await yb(t.connectionId,t.connectionName),Bl(t.agentId))},"back-to-roster":e=>{e.type!=="click"||Ep(e)||(e.preventDefault(),O("people"))},"toggle-people-idle":(e,t,n)=>{e.type==="change"&&(bp=!!n.checked,jl())}});const wA=[{key:"backlog",label:"Backlog"},{key:"todo",label:"Todo"},{key:"in_progress",label:"In Progress"},{key:"in_review",label:"In Review"},{key:"done",label:"Done"}];let Mt=[],Nl=null,Ol=null,xp=0;bt(e=>{e==="currentProject"&&C()==="board"&&ka()});async function ka({fromMemory:e=!1}={}){Qa(-1);const t=++xp,n=Y();if(!n){const a=document.getElementById("kanban-board");a&&(a.innerHTML=le().length===0?X({icon:W.projects,heading:"No projects yet",description:"Create a project first to add a board",cta:{label:"Create project",action:"showCreateProjectModal"}}):X({icon:W.board,heading:"Select a project",description:"Board shows one project at a time. Pick one in the sidebar switcher, or press P."}));return}const i=document.getElementById("kanban-board"),s=cd(),o=e?yr("board",s):void 0;o?(Mt=o,Nl=s,C()==="board"&&Nt(Mt),As()):i&&(i.innerHTML=Array(4).fill(0).map(()=>`
            <div class="kanban-column" style="opacity: 0.5;">
                <div class="kanban-column-header">
                    <div class="skeleton skeleton-title" style="width: 80px;"></div>
                </div>
                <div class="skeleton" style="height: 60px; border-radius: 6px; margin-bottom: 8px;"></div>
                <div class="skeleton" style="height: 60px; border-radius: 6px;"></div>
            </div>
        `).join(""));try{const a=await g.getIssues({project_id:n});if(t!==xp)return;const r=o&&wr(Mt,a);Mt=a,Nl=s,Hi("board",s,a),C()==="board"&&Nt(Mt),r||As()}catch(a){if(t!==xp)return;i&&(i.innerHTML=X({icon:W.issues,heading:"Failed to load board",description:"Check your connection and try again",cta:{label:"Retry",action:"retry-load-board"},variant:"error"})),I("load board",a)}}const Ip=K$(()=>ka(),200);function As(){var n;const e=document.getElementById("kanban-board");if(!e)return;const t=(n=e.querySelector(".kanban-card.keyboard-selected"))==null?void 0:n.dataset.id;Nl&&Hi("board",Nl,Mt),e.innerHTML=wA.map(i=>{const s=Mt.filter(o=>o.status===i.key);return`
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
                    `:s.map($A).join("")}
                </div>
            </div>
        `}).join(""),kA(t)}function $A(e){const t=e.assignee_id?Ft(e.assignee_id):null,n=t?Lt(t):null,i=e.estimate!=null?In(e.estimate,e.project_id):"",s=or(e.estimate,e.project_id),o=(e.labels||[]).slice(0,2);return`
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
    `}function kA(e){const t=df();if(t<0)return;const n=document.querySelectorAll("#kanban-board .kanban-card");if(n.length===0){Qa(-1);return}let i=e?Array.prototype.findIndex.call(n,s=>s.dataset.id===e):-1;i<0&&(i=Math.min(t,n.length-1)),Qa(i),n[i].classList.add("keyboard-selected")}function _A(e,t){e.dataTransfer.setData("text/plain",t.dataset.id),Ol=t.dataset.id,t.classList.add("dragging")}function EA(e,t){t.classList.remove("dragging"),Ol=null}function vy(e){const t=Mt.find(n=>n.id===Ol);return!!t&&t.status===e}function xA(e,t){e.preventDefault(),!vy(t.dataset.status)&&t.classList.add("drag-over")}function IA(e,t){t.classList.remove("drag-over")}function SA(e,t){e.preventDefault();const n=Mt.find(i=>i.id===t.dataset.id);n&&vy(n.status)||t.classList.add("drag-over")}function TA(e,t){t.classList.remove("drag-over")}async function LA(e,t){e.preventDefault(),t.classList.remove("drag-over");const n=e.dataTransfer.getData("text/plain"),i=t.dataset.status,s=Mt.find(a=>a.id===n);if(!s)return;const o=s.status;if(o!==i){s.status=i,As();try{const a=await g.updateIssue(n,{status:i});E("Status updated","success"),Bo(a)}catch(a){s.status=o,As(),I("update status",a)}}}async function AA(e,t){e.preventDefault(),t.classList.remove("drag-over");const n=Ol||e.dataTransfer.getData("text/plain"),i=t.dataset.id;if(!n||!i||n===i)return;const s=t.closest(".kanban-column"),o=s==null?void 0:s.dataset.status;if(!o)return;const a=Mt.find(l=>l.id===n);if(!a)return;const r=a.status;if(r!==o){a.status=o,As();try{const l=await g.updateIssue(n,{status:o});E("Status updated","success"),Bo(l)}catch(l){a.status=r,As(),I("update status",l)}}}se({"board-card":(e,t,n)=>{e.type==="click"?e.metaKey||e.ctrlKey||e.shiftKey||e.button===1?window.open(`/issue/${encodeURIComponent(t.identifier)}`,"_blank"):(e.preventDefault(),ve(t.id)):e.type==="dragstart"?_A(e,n):e.type==="dragend"?EA(e,n):e.type==="dragover"?SA(e,n):e.type==="dragleave"?TA(e,n):e.type==="drop"&&AA(e,n)},"board-column":(e,t,n)=>{e.type==="dragover"?xA(e,n):e.type==="dragleave"?IA(e,n):e.type==="drop"&&LA(e,n)},"retry-load-board":()=>ka()});const Cs=1e3,CA=200,BA=300*1e3,DA=80,MA=new Set(["created","status_changed","assigned","unassigned","updated","closed","reopened"]),RA=new Set(["status","assignee_id","priority","sprint_id","estimate","parent_id",null,void 0,""]),jA=8;let D=null,by=!1,Sp=0;function PA(){Sp++}function $i(e,t){return`/${e}/${encodeURIComponent(t)}/chat`}function ki(e){let t=0;for(const n of String(e||""))t=t*31+n.charCodeAt(0)>>>0;return t%jA}function qA(){let e=document.getElementById("channel-view");return e||(e=document.createElement("div"),e.id="channel-view",e.className="view hidden",document.querySelector(".main-content").appendChild(e)),e}function _a(){const e=document.getElementById("channel-view");return!!(D&&e&&!e.classList.contains("hidden"))}async function yy(e,t){const n=[];for(let i=0;;i+=Cs){const s=e==="issue"?await g.getCommentsPage(t,{skip:i,limit:Cs}):await g.getDocumentCommentsPage(t,{skip:i,limit:Cs});if(n.push(...s||[]),!s||s.length<Cs)return n}}async function Tp(e,t){if(e!=="issue")return[];try{return(await g.getActivities(t,0,CA)||[]).filter(i=>i.activity_type!=="commented"&&MA.has(i.activity_type)&&RA.has(i.field_name)).reverse()}catch{return[]}}async function Ea(e,t,{push:n=!0}={}){n&&ut(),lr();const i=++Sp,s=()=>i!==Sp;let o;try{if(e==="issue"){const l=await g.getIssueByIdentifier(t);o={id:l.id,key:l.identifier,title:l.title,projectId:l.project_id,status:l.status}}else{const l=await g.getDocument(t);o={id:l.id,key:null,title:l.title,projectId:l.project_id||null,status:null}}const[a,r]=await Promise.all([yy(e,o.id),Tp(e,o.id)]);o.comments=a,o.events=r}catch(a){return s()||(I(`open this ${e==="issue"?"ticket":"document"}'s chat`,a),n||(history.replaceState({view:"my-issues"},"","/my-issues"),O("my-issues",!1))),!1}return s()?!1:(D={kind:e,ref:t,...o,lastRead:NA(o.id)},n&&history.pushState({channel:{kind:e,ref:t}},"",$i(e,t)),by||(by=!0,we("comment",QA),we("activity",ZA),we("issue:updated",XA),we("connection:reconnected",()=>{_a()&&Ay()}),we("issue:deleted",a=>wy("issue",a==null?void 0:a.id)),we("document:deleted",a=>wy("document",a==null?void 0:a.id))),VA(),window.scrollTo(0,0),JA(),!0)}function wy(e,t){!_a()||D.kind!==e||D.id!==t||(E(`This ${e==="issue"?"ticket":"document"} was deleted`,"info"),D=null,O("my-issues"))}const $y="chaotic.chat.lastRead.";function NA(e){try{return localStorage.getItem($y+e)}catch{return null}}function Hl(){if(!D)return;const e=D.comments[D.comments.length-1];if(e)try{localStorage.setItem($y+D.id,e.id)}catch{}}function OA(){const e=new Map;for(const t of uh(Et()||[],pt()||[]))e.set(t.id,t);return e}function ky(e){var n,i;const t=new Map;for(const s of e){if(!s.author_id)continue;const o=t.get(s.author_id)||{id:s.author_id,name:s.author_name||"Deleted user",isAgent:!!((n=s.author)!=null&&n.is_agent),ownerName:((i=s.author)==null?void 0:i.owner_name)||null,lastAt:null,count:0};o.lastAt=s.created_at,o.count+=1,t.set(s.author_id,o)}for(const s of e)for(const o of s.recipients||[])t.has(o.id)||t.set(o.id,{id:o.id,name:o.name,isAgent:!1,lastAt:null,count:0});return[...t.values()].sort((s,o)=>(o.lastAt||"").localeCompare(s.lastAt||""))}function HA(e){var n;const t=String(e||"?").trim().split(/\s+/);return((((n=t[0])==null?void 0:n[0])||"?")+(t.length>1?t[t.length-1][0]:"")).toUpperCase()}function Lp(e,t,{size:n=""}={}){return`<span class="chat-avatar${n?` chat-avatar-${n}`:""}" data-who="${ki(e)}" aria-hidden="true">${u(HA(t))}</span>`}function FA(e){return`<span class="chat-chip" data-who="${ki(e.id)}">${u(e.name)}</span>`}function xa(e,t){return e.toDateString()===t.toDateString()}function _y(e){return e.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}function UA(e){const t=new Date,n=new Date(t);return n.setDate(t.getDate()-1),xa(e,t)?"Today":xa(e,n)?"Yesterday":e.toLocaleDateString([],{weekday:"long",month:"long",day:"numeric"})}const Ey=e=>e&&e.content!==void 0;function GA(e,t){if(!Ey(e)||e.author_id!==t.author_id||(t.recipients||[]).length)return!1;const n=new Date(t.created_at)-new Date(e.created_at);return n>=0&&n<BA&&xa(new Date(e.created_at),new Date(t.created_at))}function xy(e){return`<div class="chat-day" role="separator"><span>${u(UA(e))}</span></div>`}function Ap(e,t,n,{withDivider:i=!0,fresh:s=!1}={}){var S;const o=new Date(e.created_at),a=!t||!xa(new Date(t.created_at),o),r=a&&i?xy(o):"",l=e.recipients||[],c=n&&l.some(q=>q.id===n.id),d=n&&e.author_id===n.id,p=!a&&GA(t,e),f=["chat-msg"];p&&f.push("chat-msg-cont"),c&&f.push("chat-msg-to-me"),d&&f.push("chat-msg-mine"),s&&f.push("chat-msg-arrived");const h=e.updated_at&&e.updated_at!==e.created_at&&new Date(e.updated_at)-o>1e3?' <span class="chat-edited">(edited)</span>':"",v=`<time class="chat-time" datetime="${m(e.created_at)}" title="${m(o.toLocaleString())}">${u(_y(o))}</time>`,w=l.length?`<span class="chat-to"><span class="chat-to-arrow" aria-label="to">→</span>${l.map(FA).join("")}</span>`:"",y=(S=e.author)!=null&&S.is_agent?`<span class="chat-agent" title="${m(e.author.owner_name?`AI agent of ${e.author.owner_name}`:"AI agent")}">agent</span>`:"",k=p?`<div class="chat-gutter">${v}</div>`:`<div class="chat-gutter">${Lp(e.author_id,e.author_name)}</div>`,$=p?"":`
                <div class="chat-msg-head">
                    <span class="chat-author" data-who="${ki(e.author_id)}">${u(e.author_name||"Deleted user")}</span>${y}
                    ${v}
                    ${w}
                </div>`,_=`
            <div class="chat-actions" role="toolbar" aria-label="Message actions">
                ${e.author_id&&!d?`<button type="button" data-action="channel-reply" data-user-id="${m(e.author_id)}" title="Reply to ${m(e.author_name||"")}">Reply</button>`:""}
                <button type="button" data-action="channel-copy-link" data-comment-id="${m(e.id)}" title="Copy a link to this message">Copy link</button>
            </div>`;return`${r}
        <div class="${f.join(" ")}" id="c-${m(e.id)}" data-comment-id="${m(e.id)}">
            ${k}
            <div class="chat-msg-main">${$}
                <div class="chat-body markdown-body comment-content">${si(e.content).trim()}${h}</div>
            </div>${_}
        </div>`}function Iy(e,t){const n=new Date(e.created_at);return`${!t||!xa(new Date(t.created_at),n)?xy(n):""}
        <div class="chat-event" data-event-id="${m(e.id)}">
            <span class="chat-event-dot" data-who="${ki(e.user_id)}" aria-hidden="true"></span>
            <span><span class="chat-event-who">${u(nl(e))}</span> ${Ko(e)}</span>
            <time class="chat-time" datetime="${m(e.created_at)}" title="${m(n.toLocaleString())}">${u(_y(n))}</time>
        </div>`}const Ia=(e,t)=>e.created_at<t.created_at?-1:e.created_at>t.created_at?1:e.id<t.id?-1:e.id>t.id?1:0;function Cp(){return[...D.comments,...D.events||[]].sort(Ia)}function zA(){return'<div class="chat-new" role="separator" aria-label="New messages"><span>New</span></div>'}function Sy(e){const t=Cp();if(!D.comments.length)return`${t.map((o,a)=>Iy(o,t[a-1])).join("")}
            <div class="chat-empty">
                <p class="chat-empty-title">Nothing said here yet.</p>
            </div>`;const n=D.lastRead?D.comments.findIndex(o=>o.id===D.lastRead):-1,i=n>=0?D.comments[n+1]:null,s=i&&!(e&&i.author_id===e.id);return t.map((o,a)=>(s&&o===i?zA():"")+(Ey(o)?Ap(o,t[a-1],e):Iy(o,t[a-1]))).join("")}function Ty(){const e=ky(D.comments),t=e.slice(0,5).map(o=>Lp(o.id,o.name,{size:"sm"})).join(""),n=e.length>5?`<span class="chat-stack-more">+${e.length-5}</span>`:"",i=D.kind==="issue"?`data-action="channel-back" data-kind="issue" data-ref="${m(D.ref)}"`:`data-action="channel-back" data-kind="document" data-ref="${m(D.id)}"`,s=D.status?`<span class="chat-status">${Qm(D.status)}<span>${u(Re(D.status))}</span></span>`:"";return`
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
        </header>`}function Ly(){const e=ky(D.comments),t=e.map(n=>`
        <li>
            <button type="button" class="chat-person" data-action="channel-address" data-user-id="${m(n.id)}" title="Address ${m(n.name)}">
                ${Lp(n.id,n.name,{size:"sm"})}
                <span class="chat-person-text">
                    <span class="chat-person-name" data-who="${ki(n.id)}">${u(n.name)}${n.isAgent?' <span class="chat-agent">agent</span>':""}</span>
                    <span class="chat-person-meta">${n.lastAt?`Spoke ${u(Ae(n.lastAt))}`:"Addressed, has not spoken"}</span>
                </span>
            </button>
        </li>`).join("");return`
        <aside class="channel-rail" aria-label="Participants">
            <h3>In this conversation</h3>
            ${e.length?`<ul>${t}</ul>`:'<p class="chat-rail-empty">No one yet.</p>'}
        </aside>`}function VA(){const e=qA();document.querySelectorAll(".view").forEach(a=>a.classList.add("hidden")),e.classList.remove("hidden");const t=D.key?`Message ${D.key}`:"Message this document";e.innerHTML=`
        <div class="channel">
            ${Ty()}
            <div class="channel-body">
                <div class="channel-main">
                    <div class="channel-log" id="channel-log" role="log" aria-live="polite">${Sy(te())}</div>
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
                ${Ly()}
            </div>
        </div>`;const n=e.querySelector("#channel-log"),i=location.hash.startsWith("#c-")?e.querySelector(location.hash):null,s=a=>a.offsetTop-n.offsetTop;if(i)n.scrollTop=s(i)-n.clientHeight/2,i.classList.add("chat-msg-linked");else{const a=e.querySelector(".chat-new");n.scrollTop=a?s(a)-16:n.scrollHeight}Ul(n)&&Hl(),n.addEventListener("scroll",()=>{var a;Ul(n)&&((a=e.querySelector("#channel-jump"))==null||a.classList.add("hidden"),Hl())}),$r("channel-composer","channel-mention-suggestions",{projectId:D.projectId});const o=e.querySelector("#channel-composer");o.addEventListener("keydown",a=>{a.key==="Enter"&&!a.shiftKey&&!a.isComposing&&!a.defaultPrevented&&(a.preventDefault(),Cy())}),o.addEventListener("input",()=>Dp(o)),e.querySelector("#channel-composer-form").addEventListener("submit",a=>{a.preventDefault(),Cy()}),o.focus()}function Fl({stick:e}={}){const t=document.getElementById("channel-log");if(!t)return;const n=e??Ul(t),i=t.scrollTop;t.innerHTML=Sy(te()),t.scrollTop=n?t.scrollHeight:Math.min(i,t.scrollHeight),Bp()}function Bp(){const e=document.getElementById("channel-view");if(!e||!D)return;const t=e.querySelector(".channel-header");t&&(t.outerHTML=Ty());const n=e.querySelector(".channel-rail");n&&(n.outerHTML=Ly())}function Dp(e){e.style.height="auto",e.style.height=`${Math.min(e.scrollHeight,200)}px`}function Ul(e){return e.scrollHeight-e.scrollTop-e.clientHeight<DA}function Mp(e){var c;if(!D)return 0;const t=new Set(D.comments.map(d=>d.id)),n=e.filter(d=>d&&!t.has(d.id)).sort(Ia);if(!n.length)return 0;const i=document.getElementById("channel-log"),s=!i||Ul(i),o=te(),a=Cp(),r=a[a.length-1],l=D.comments.length>0&&r&&Ia(r,n[0])<0;if(D.comments=[...D.comments,...n].sort(Ia),!i)return n.length;if(l){let d=r;for(const p of n)i.insertAdjacentHTML("beforeend",Ap(p,d,o,{fresh:!0})),d=p;Bp(),s&&(i.scrollTop=i.scrollHeight)}else Fl({stick:s});return s?Hl():(c=document.getElementById("channel-jump"))==null||c.classList.remove("hidden"),n.length}function KA(e){const t=D.comments.findIndex(o=>o.id===e.id);if(t<0)return;D.comments[t]={...D.comments[t],...e};const n=document.getElementById(`c-${e.id}`);if(!n)return;const i=Cp(),s=i.indexOf(D.comments[t]);n.outerHTML=Ap(D.comments[t],i[s-1],te(),{withDivider:!1})}function WA(e){const t=D.comments.length;D.comments=D.comments.filter(n=>n.id!==e),D.comments.length!==t&&Fl()}function YA(e){return!D||!e?!1:D.kind==="issue"?e.issue_id===D.id&&!e.document_id:e.document_id===D.id}function QA(e,{type:t}={}){!_a()||!YA(e)||(t==="created"?Mp([e]):t==="updated"?KA(e):t==="deleted"&&e.id&&WA(e.id))}async function ZA(e){if(!_a()||D.kind!=="issue"||(e==null?void 0:e.issue_id)!==D.id)return;const t=D,n=await Tp("issue",t.id);if(D!==t)return;const i=new Set(t.events.map(s=>s.id));n.some(s=>!i.has(s.id))&&(t.events=n,Fl())}function XA(e){!_a()||D.kind!=="issue"||(e==null?void 0:e.id)!==D.id||!e.status||e.status===D.status&&e.title===D.title||(D.status=e.status,e.title&&(D.title=e.title),Bp())}async function JA(){const e=D,t=e.comments[e.comments.length-1];if(e.kind!=="issue"||!t)return Ay();try{const n=[];let i=t.id;for(;;){const s=await g.getCommentsPage(e.id,{after:i,limit:Cs});if(n.push(...s||[]),!s||s.length<Cs)break;i=s[s.length-1].id}D===e&&Mp(n)}catch{}}async function Ay(){const e=D;let t,n;try{[t,n]=await Promise.all([yy(e.kind,e.id),Tp(e.kind,e.id)])}catch{return}D===e&&(e.comments=t.sort(Ia),e.events=n,Fl())}let Rp=!1;async function Cy(){var s,o;const e=document.getElementById("channel-composer"),t=(e==null?void 0:e.value)??"",n=t.trim();if(!n||Rp||!D)return;const i=D;Rp=!0,(s=document.getElementById("channel-send"))==null||s.setAttribute("disabled","");try{const a=i.kind==="issue"?await g.createComment(i.id,n):await g.createDocumentComment(i.id,n);if(Qn(a),e.value=e.value.startsWith(t)?e.value.slice(t.length).trimStart():e.value,Dp(e),D===i){const r=document.getElementById("channel-log");r&&(r.scrollTop=r.scrollHeight),Mp([a])}}catch(a){I("send the message",a)}finally{Rp=!1,(o=document.getElementById("channel-send"))==null||o.removeAttribute("disabled"),e==null||e.focus()}}function By(e){const t=document.getElementById("channel-composer");if(!t)return;const n=OA().get(e);if(!n){E("That person can no longer be mentioned here","info");return}const i=`@${n.handle}`;new RegExp(`(^|\\s)${i.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}(\\s|$)`).test(t.value)||(t.value=`${i} ${t.value.trimStart()}`),Dp(t),t.focus(),t.setSelectionRange(t.value.length,t.value.length)}se({"open-channel":(e,t)=>{e.preventDefault(),Ea(t.kind,t.ref)},"channel-back":(e,t)=>{e.preventDefault(),t.kind==="issue"?(history.pushState({identifier:t.ref},"",`/issue/${encodeURIComponent(t.ref)}`),Qo(t.ref)):ke(t.ref)},"channel-jump":()=>{var t;const e=document.getElementById("channel-log");e&&(e.scrollTop=e.scrollHeight),(t=document.getElementById("channel-jump"))==null||t.classList.add("hidden"),Hl()},"channel-reply":(e,t)=>By(t.userId),"channel-address":(e,t)=>By(t.userId),"channel-at":()=>{const e=document.getElementById("channel-composer");if(!e)return;const t=e.selectionStart??e.value.length,n=e.value.slice(0,t),i=n&&!/\s$/.test(n)?" @":"@";e.value=n+i+e.value.slice(t),e.focus(),e.setSelectionRange(t+i.length,t+i.length),e.dispatchEvent(new Event("input",{bubbles:!0}))},"channel-copy-link":async(e,t)=>{if(!D)return;const n=`${location.origin}${$i(D.kind,D.ref)}#c-${t.commentId}`;try{await navigator.clipboard.writeText(n),E("Link copied","success")}catch{E(n,"info")}}});const Sa=100,Dy=15*1e3,eC=60*1e3,jp=["in_progress","in_review","todo"];let Q=null,My=!1,Pp=0,Gl=null,_i=null,Ta=null;function tC(){Pp++,Fp++,zl(),Ds&&clearTimeout(Ds),Ds=null}function nC(e){return`/people/${encodeURIComponent(e)}/logbook`}function iC(){let e=document.getElementById("logbook-view");return e||(e=document.createElement("div"),e.id="logbook-view",e.className="view hidden",document.querySelector(".main-content").appendChild(e)),e}function Bs(){const e=document.getElementById("logbook-view");return!!(Q&&e&&!e.classList.contains("hidden"))}async function sC(e,t){const n=(XL()||[]).find(s=>s.user_id===t);return n||(await g.getTeamRoster(e,{includeIdle:!0})||[]).find(s=>s.user_id===t)||null}async function qp(e,{push:t=!0}={}){t&&ut(),lr();const n=++Pp,i=()=>n!==Pp,s=A();if(!s)return!1;if(!t&&Ta&&Ta.userId===e&&Ta.teamId===s.id)return Q=Ta,Ry(),Uy(),Py(),Vl(),!0;let o,a,r,l;try{[o,a,r,l]=await Promise.all([sC(s.id,e),g.getTeamActivities(s.id,0,Sa,{userId:e}),g.getTeamIssues(s.id,{assignee_id:e,status:jp,limit:30}),g.getTeamPresence(s.id).catch(()=>null)])}catch{return i()||(t||history.replaceState({personId:e,view:"people"},"",`/people/${encodeURIComponent(e)}`),Ls(e,t)),!1}return i()?!1:o?(Q={userId:e,teamId:s.id,entry:o,rows:a||[],done:(a||[]).length<Sa,open:r||[],presence:jy(l,e),startedAt:(l==null?void 0:l.server_started_at)||null},Ta=Q,t&&history.pushState({logbook:e,view:"people"},"",nC(e)),Ry(),Uy(),t&&window.scrollTo(0,0),Py(),!0):(t||history.replaceState({view:"people"},"","/people"),O("people",t),!1)}function Ry(){if(!My){My=!0;for(const e of["activity","comment","issue:updated","document"])we(e,gC);we("connection:reconnected",()=>{Bs()&&Vl()})}}function jy(e,t){var n;return((n=e==null?void 0:e.entries)==null?void 0:n.find(i=>i.user_id===t))||null}function Py(){var e;if(zl(),!((e=Q==null?void 0:Q.entry)!=null&&e.is_agent))return Np();Gl=setInterval(async()=>{if(!Bs())return zl();const t=Q;let n;try{n=await g.getTeamPresence(t.teamId)}catch{return}if(Q!==t)return;t.presence=jy(n,t.userId),t.startedAt=(n==null?void 0:n.server_started_at)||t.startedAt;const i=document.getElementById("logbook-presence");i&&(i.outerHTML=qy())},Dy),Np()}function zl(){Gl&&clearInterval(Gl),Gl=null,_i&&clearInterval(_i),_i=null}function oC(e=Js()){var i;if(!Bs())return zl();let t=!1;const n=new Map([...document.querySelectorAll("#logbook-view .logbook-card")].map(s=>[s.dataset.issueId,s]));for(const s of Q.open){const o=n.get(s.id);if(!o)continue;const a=o.querySelector(".lease-held")!==null,r=od(s,{now:e,lapsedAt:Hy(s,Q.rows)});a&&((i=$o(s,e))==null?void 0:i.kind)!=="held"&&(t=!0);const l=o.querySelector(".lease-chip");((l==null?void 0:l.outerHTML)||"")!==r&&(l&&l.remove(),r&&o.insertAdjacentHTML("beforeend",r))}t&&Vl()}function Np(){var e;_i&&clearInterval(_i),_i=null,(e=Q==null?void 0:Q.open)!=null&&e.some(t=>{var n;return((n=$o(t))==null?void 0:n.kind)==="held"})&&(_i=setInterval(()=>oC(),Dy))}function qy(e=Date.now()){var s;if(!((s=Q==null?void 0:Q.entry)!=null&&s.is_agent))return'<span id="logbook-presence"></span>';const t=Q.presence;if(!t)return`<span id="logbook-presence" class="logbook-presence logbook-presence-idle">Not seen listening${Q.startedAt?` since the server started ${u(Ae(Q.startedAt))}`:""}</span>`;const n=e-new Date(t.seen_at)<eC;let i;return t.issue_identifier?i=`<a href="${m($i("issue",t.issue_identifier))}" data-action="logbook-open-chat" data-ref="${m(t.issue_identifier)}"><strong>${u(t.issue_identifier)}</strong> ${u(t.issue_title||"")}</a>`:t.document_title?i=`<a href="/document/${encodeURIComponent(t.document_id)}" data-action="logbook-open-doc" data-id="${m(t.document_id)}"><strong>${u(t.document_title)}</strong></a>`:t.kind==="project"&&t.project_key?i=`<strong>${u(t.project_key)}</strong>`:t.kind==="team"?i="the whole team":i=t.kind==="document"?"a document since deleted":"a ticket since deleted",`<span id="logbook-presence" class="logbook-presence${n?" logbook-presence-live":""}">
        ${n?"Listening on":"Last listened on"} ${i}
        <span class="logbook-seen">${u(Ae(t.seen_at))}</span>
    </span>`}function aC(e,t){return new Date(e).toDateString()===new Date(t).toDateString()}function rC(e){const t=new Date(e),n=new Date,i=new Date(n);return i.setDate(n.getDate()-1),t.toDateString()===n.toDateString()?"Today":t.toDateString()===i.toDateString()?"Yesterday":t.toLocaleDateString([],{weekday:"long",month:"long",day:"numeric"})}function lC(e){return new Date(e).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}const Ny=e=>e.document_id?`d:${e.document_id}`:`i:${e.issue_id}`;function cC(e){const t=[];for(const n of e){const i=t[t.length-1];i&&i.key===Ny(n)&&aC(i.rows[0].created_at,n.created_at)?i.rows.push(n):t.push({key:Ny(n),rows:[n]})}return t}const dC={doc_created:"Created the document",doc_updated:"Edited the document",doc_deleted:"Deleted the document",doc_commented:"Commented on the document"};function uC(e){return`<span class="chat-chip" data-who="${ki(e.id)}">${u(e.name)}</span>`}function Op(e){return`<time class="chat-time" datetime="${m(e)}" title="${m(new Date(e).toLocaleString())}">${u(lC(e))}</time>`}function pC(e){if(e.activity_type==="commented"&&e.issue_identifier&&e.new_value!=null){const n=`${$i("issue",e.issue_identifier)}${e.comment_id?`#c-${e.comment_id}`:""}`,i=(e.recipients||[]).length?`<span class="chat-to"><span class="chat-to-arrow" aria-label="to">→</span>${e.recipients.map(uC).join("")}</span>`:"";return`
            <div class="logbook-msg">
                <div class="logbook-msg-head">
                    <a class="logbook-msg-link" href="${m(n)}" data-action="logbook-open-chat" data-ref="${m(e.issue_identifier)}" data-comment-id="${m(e.comment_id||"")}" title="Open in the chat">${Op(e.created_at)}</a>${i}
                </div>
                <div class="chat-body markdown-body comment-content">${si(e.new_value).trim()}</div>
            </div>`}return e.activity_type==="commented"&&!e.document_id?`
        <div class="logbook-event">
            <span class="chat-event-dot" aria-hidden="true"></span>
            <span class="logbook-event-text">Deleted a comment</span>
            ${Op(e.created_at)}
        </div>`:`
        <div class="logbook-event">
            <span class="chat-event-dot" aria-hidden="true"></span>
            <span class="logbook-event-text">${e.document_id?u(dC[e.activity_type]||"Changed the document"):Ko(e)}</span>
            ${Op(e.created_at)}
        </div>`}function mC(e){const t=e.rows[0];if(t.document_id)return`
            <a class="logbook-run-head" href="/document/${encodeURIComponent(t.document_id)}" data-action="logbook-open-doc" data-id="${m(t.document_id)}">
                <span class="logbook-run-icon" aria-hidden="true">${u(t.document_icon||"📄")}</span>
                <span class="logbook-run-title">${u(t.document_title||"Untitled document")}</span>
            </a>`;const n=t.issue_identifier;return n?`
        <a class="logbook-run-head" href="${m($i("issue",n))}" data-action="logbook-open-chat" data-ref="${m(n)}">
            <span class="logbook-run-key">${u(n)}</span>
            <span class="logbook-run-title">${u(t.issue_title||"")}</span>
        </a>`:'<div class="logbook-run-head"><span class="logbook-run-title">A deleted ticket</span></div>'}function Oy(){if(!Q.rows.length)return'<p class="logbook-empty">Nothing yet.</p>';let e=null;const t=cC(Q.rows).map(i=>{const s=new Date(i.rows[0].created_at).toDateString(),o=s!==e?`<div class="chat-day" role="separator"><span>${u(rC(i.rows[0].created_at))}</span></div>`:"";return e=s,`${o}
            <section class="logbook-run">
                ${mC(i)}
                <div class="logbook-run-body">${i.rows.map(pC).join("")}</div>
            </section>`}),n=Q.done?"":'<button type="button" class="logbook-more" data-action="logbook-more">Older</button>';return t.join("")+n}const fC=5e3;function Hy(e,t){if(e.status!=="todo")return null;const n=t.find(i=>i.issue_id===e.id);return(n==null?void 0:n.activity_type)!=="lease_expired"||e.updated_at&&new Date(e.updated_at)-new Date(n.created_at)>fC?null:n.created_at}function Fy(e=Js()){if(!Q.open.length)return"";const t=i=>{var s;return((s=$o(i,e))==null?void 0:s.kind)==="held"?-1:jp.indexOf(i.status)};return`<div class="logbook-now" aria-label="Open tickets">${[...Q.open].sort((i,s)=>t(i)-t(s)).map(i=>`
        <a class="logbook-card" data-issue-id="${m(i.id)}" href="${m($i("issue",i.identifier))}" data-action="logbook-open-chat" data-ref="${m(i.identifier)}" title="${m(Re(i.status))}">
            <span class="logbook-card-status">${Qm(i.status)}</span>
            <span class="logbook-card-key">${u(i.identifier)}</span>
            <span class="logbook-card-title">${u(i.title)}</span>
            ${od(i,{now:e,lapsedAt:Hy(i,Q.rows)})}
        </a>`).join("")}</div>`}function hC(e){var n;const t=String(e||"?").trim().split(/\s+/);return((((n=t[0])==null?void 0:n[0])||"?")+(t.length>1?t[t.length-1][0]:"")).toUpperCase()}function Uy(){const e=iC();document.querySelectorAll(".view").forEach(i=>i.classList.add("hidden")),e.classList.remove("hidden");const t=Q.entry,n=ki(Q.userId);e.innerHTML=`
        <div class="logbook" data-who="${n}">
            <header class="logbook-header">
                <a class="back-link" href="/people/${encodeURIComponent(Q.userId)}" data-action="logbook-back" data-user-id="${m(Q.userId)}" aria-label="Back to the profile">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                </a>
                <span class="chat-avatar chat-avatar-lg" data-who="${n}" aria-hidden="true">${u(hC(t.name))}</span>
                <div class="logbook-heading">
                    <h2 class="logbook-name">${u(t.name)}${t.is_agent?'<span class="chat-agent">agent</span>':""}${t.mention_handle?`<span class="logbook-handle">@${u(t.mention_handle)}</span>`:""}</h2>
                    ${qy()}
                </div>
            </header>
            ${Fy()}
            <div class="logbook-stream" id="logbook-stream">${Oy()}</div>
        </div>`}function Hp(){const e=document.getElementById("logbook-stream");e&&(e.innerHTML=Oy())}let Ds=null,Fp=0;function gC(){!Bs()||Ds||(Ds=setTimeout(()=>{Ds=null,Vl()},2e3))}const vC=(e,t)=>e.created_at>t.created_at?-1:e.created_at<t.created_at?1:e.id>t.id?-1:e.id<t.id?1:0;async function Vl(){var r;if(!Bs())return;const e=Q,t=++Fp;let n,i;try{[n,i]=await Promise.all([g.getTeamActivities(e.teamId,0,Sa,{userId:e.userId}),g.getTeamIssues(e.teamId,{assignee_id:e.userId,status:jp,limit:30})])}catch{return}if(Q!==e||t!==Fp||!Bs())return;const s=new Map(e.rows.map(l=>[l.id,l]));for(const l of n||[])s.set(l.id,l);e.rows=[...s.values()].sort(vC),e.open=i||[];const o=document.querySelector("#logbook-view .logbook-now"),a=Fy();o&&o.outerHTML.replace(/\s+/g," ")!==a.replace(/\s+/g," ")?o.outerHTML=a||"":!o&&a&&((r=document.querySelector("#logbook-view .logbook-header"))==null||r.insertAdjacentHTML("afterend",a)),Hp(),Np()}async function bC(){const e=Q;let t;try{t=await g.getTeamActivities(e.teamId,e.rows.length,Sa,{userId:e.userId})}catch{if(Q!==e)return;e.done=!0,Hp();return}if(Q!==e)return;const n=new Set(e.rows.map(i=>i.id));e.rows.push(...(t||[]).filter(i=>!n.has(i.id))),e.done=(t||[]).length<Sa,Hp()}se({"open-logbook":(e,t)=>{e.preventDefault(),qp(t.userId)},"logbook-back":(e,t)=>{e.preventDefault(),Ls(t.userId)},"logbook-open-chat":(e,t)=>{e.preventDefault(),t.commentId?(ut(),history.pushState({channel:{kind:"issue",ref:t.ref}},"",`${$i("issue",t.ref)}#c-${t.commentId}`),Ea("issue",t.ref,{push:!1})):Ea("issue",t.ref)},"logbook-open-doc":(e,t)=>{e.preventDefault(),ut(),history.pushState({documentId:t.id},"",`/document/${encodeURIComponent(t.id)}`),ke(t.id,!1)},"logbook-more":()=>bC()});const zn=new Map,Gy=6e4,Up=100;let Ge=null,Kl=null,Wl=null,La=null,zy=!1;const Vy={backlog:"var(--status-backlog)",todo:"var(--status-todo)",in_progress:"var(--status-in-progress)",in_review:"var(--status-in-review)",done:"var(--status-done)",canceled:"var(--status-canceled)"},Ky={urgent:"var(--priority-urgent)",high:"var(--priority-high)",medium:"var(--priority-medium)",low:"var(--priority-low)",no_priority:"var(--priority-none)"},Wy={api:null};let Gp={...Wy};function yC(e={}){Gp={...Wy,...e},Ge||(Ge=document.createElement("div"),Ge.className="issue-tooltip",Ge.style.display="none",document.body.appendChild(Ge),Ge.addEventListener("mouseenter",()=>{clearTimeout(Kl)}),Ge.addEventListener("mouseleave",()=>{zp()})),zy||(document.addEventListener("mouseover",wC),document.addEventListener("mouseout",$C),zy=!0)}function wC(e){const t=e.target.closest(".issue-link, .activity-issue-link");if(!t)return;const n=kC(t);if(n){if(n===La&&Ge.style.display!=="none"){clearTimeout(Kl);return}clearTimeout(Wl),Wl=setTimeout(()=>{_C(t,n)},200)}}function $C(e){e.target.closest(".issue-link, .activity-issue-link")&&(clearTimeout(Wl),Kl=setTimeout(()=>{zp()},150))}function kC(e){const n=(e.getAttribute("href")||"").match(/\/issue\/([A-Z]{2,10}-\d+)/);if(n)return n[1];const s=e.textContent.trim().match(/^([A-Z]{2,10}-\d+)$/);return s?s[1]:null}async function _C(e,t){La=t;const n=e.getBoundingClientRect();Ge.style.left=`${n.left+window.scrollX}px`,Ge.style.top=`${n.bottom+window.scrollY+8}px`,Ge.innerHTML='<div class="issue-tooltip-loading">Loading...</div>',Ge.style.display="block";try{const i=await xC(t);if(La!==t)return;IC(i)}catch{if(La!==t)return;Ge.innerHTML='<div class="issue-tooltip-error">Could not load issue</div>'}}function zp(){clearTimeout(Wl),clearTimeout(Kl),Ge&&(Ge.style.display="none"),La=null}function EC(){const e=Date.now();for(const[t,n]of zn.entries())e-n.timestamp>=Gy&&zn.delete(t)}async function xC(e){zn.size>Up/2&&EC();const t=zn.get(e);if(t&&Date.now()-t.timestamp<Gy)return t.issue;if(!Gp.api)throw new Error("API not initialized");const n=await Gp.api.getIssueByIdentifier(e);if(zn.size>=Up){const i=Array.from(zn.entries());i.sort((o,a)=>o[1].timestamp-a[1].timestamp);const s=i.slice(0,Up/2);for(const[o]of s)zn.delete(o)}return zn.set(e,{issue:n,timestamp:Date.now()}),n}function IC(e){const t=Vy[e.status]||Vy.backlog,n=Ky[e.priority]||Ky.no_priority,i=(e.issue_type||"task").replace(/_/g," "),s=e.estimate!=null?`${e.estimate}pt`:"";Ge.innerHTML=`
        <div class="issue-tooltip-header">
            <span class="issue-tooltip-id">${u(e.identifier)}</span>
            <span class="issue-tooltip-type">${u(i)}</span>
            ${s?`<span class="issue-tooltip-estimate">${s}</span>`:""}
        </div>
        <div class="issue-tooltip-title">${u(e.title)}</div>
        <div class="issue-tooltip-meta">
            <span class="issue-tooltip-status" style="color: ${t}">${SC(e.status)}</span>
            <span class="issue-tooltip-priority" style="color: ${n}">${TC(e.priority)}</span>
        </div>
    `}function SC(e){return(e||"backlog").replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase())}function TC(e){return(e||"no_priority").replace(/_/g," ").replace(/\b\w/g,t=>t.toUpperCase())}function Yy(){return!!document.querySelector(".description-inline-editor")}function Vp(e){const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")}function Kp(){var e;return Vp("issue-detail-view")?((e=me())==null?void 0:e.id)??null:null}function Ei(e){return!!e&&Kp()===e}function LC(){we("issue:created",RC),we("issue:updated",jC),we("issue:deleted",PC),we("comment",NC),we("relation",HC),we("attestation",FC),we("activity",GC),we("project",VC),we("sprint",KC),we("document",OC),we("inbox",UC),we("connection:reconnected",WC),we("connection:unauthorized",CC),we("connection:forbidden",BC),we("connection:superseded",AC)}function AC(){E("Live updates stopped: you signed in again in another tab. Reload this tab to continue.","warning")}function CC(){g.logout(),qt(null),Di(null),ra(),E("Your session has ended. Please sign in again.","warning")}function BC(){E("Live updates stopped: you no longer have access to this team.","error")}function Qy(e,t){var n;return e&&e===((n=te())==null?void 0:n.id)?"You":t||"Someone"}function DC(e){var s;const t=Qy(e.creator_id,e.creator_name),n=e.title?`${t} created ${e.identifier}: ${e.title}`:`${t} created ${e.identifier}`,i=[];return e.issue_type&&i.push(Ze(e.issue_type)),e.priority&&e.priority!=="no_priority"&&i.push(`${He(e.priority)} priority`),e.estimate!=null&&i.push(`${e.estimate} pt${e.estimate===1?"":"s"}`),e.assignee_id&&i.push(e.assignee_id===((s=te())==null?void 0:s.id)?"assigned to you":`assigned to ${e.assignee_name||"someone"}`),e.parent_identifier&&i.push(`under ${e.parent_identifier}`),i.length?[n,i.join(" · ")]:[n]}function MC(e,t){const n=t?`${e.identifier}: ${t}`:e.identifier;return e.deleted_by_id||e.deleted_by_name?[`${Qy(e.deleted_by_id,e.deleted_by_name)} deleted ${n}`]:[`Issue ${n} was deleted`]}function Zy(e,t,n){const i=E(t.join(`
`),n);if(i&&(t.length>1&&i.classList.add("toast-multiline"),e!=null&&e.id)){const s=i.querySelector(".toast-message");if(s){i.classList.add("toast-clickable"),s.title=`Open ${e.identifier}`,s.setAttribute("role","button"),s.tabIndex=0;const o=()=>{var a;(a=i.querySelector(".toast-close"))==null||a.click(),Promise.resolve(ve(e.id)).catch(r=>console.error("Failed to open issue:",r))};s.addEventListener("click",o),s.addEventListener("keydown",a=>{(a.key==="Enter"||a.key===" ")&&(a.preventDefault(),o())})}}}function RC(e){var s;pv(e),ko(C(),"board","sprints","epics");const t=ie(),n=t.findIndex(o=>o.id===e.id),i=t.findIndex(o=>o._isOptimistic&&o.title===e.title);if(!(n>=0))if(i>=0){const o=[...t];o[i]=e,ot(o),C()==="issues"&&$t()}else ot([e,...t]),C()==="issues"&&$t(),Zy(e,DC(e),"info");if(e.assignee_id===((s=te())==null?void 0:s.id)){const o=Je(),a=o.findIndex(l=>l.id===e.id),r=o.findIndex(l=>l._isOptimistic&&l.title===e.title);if(a===-1&&r===-1)ci([e,...o]),C()==="my-issues"&&di();else if(r>=0){const l=[...o];l[r]=e,ci(l),C()==="my-issues"&&di()}}C()==="board"?Ip():C()==="sprints"?Aa():C()==="epics"&&Fn(),Ei(e.parent_id)&&xi(e.parent_id),Vn(e.id,e.parent_id)}function jC(e){ko(C(),"board","sprints","epics"),mr(e);const t=ie();t.some(s=>s.id===e.id)&&ot(t.map(s=>s.id===e.id?e:s));const n=Je();n.some(s=>s.id===e.id)&&ci(n.map(s=>s.id===e.id?e:s));const i=io();i.some(s=>s.id===e.id)&&Nt(i.map(s=>s.id===e.id?e:s)),C()==="issues"?$t():C()==="my-issues"?di():C()==="board"?Ip():C()==="sprints"?Aa():C()==="epics"&&Fn(),Ei(e.id)&&(Yy()?vu(e):xi(e.id)),Vn(e.id,e.parent_id)}function PC(e){var o,a,r;pv(e);const t=e.title??((o=ie().find(l=>l.id===e.id))==null?void 0:o.title)??((a=Je().find(l=>l.id===e.id))==null?void 0:a.title);ko(C(),"board","sprints","epics"),S_(e.id),ot(ie().filter(l=>l.id!==e.id)),ci(Je().filter(l=>l.id!==e.id));const n=io();n.some(l=>l.id===e.id)&&Nt(n.filter(l=>l.id!==e.id)),C()==="issues"?$t():C()==="my-issues"?(di(),Ki({showLoading:!1})):C()==="board"?Ip():C()==="sprints"?Aa():C()==="epics"&&Fn();const i=((r=yi())==null?void 0:r.epicId)===e.id,s=Ei(e.id)||i;Zy(null,MC(e,t),s?"warning":"info"),i?O("epics"):s?O("my-issues"):Vn(e.id,e.parent_id)}const Wp=250,Xy=1e3,Ms=new Map;function xi(e){Yy()?vu():Yp(e,Wp)}function Yp(e,t){let n=Ms.get(e);if(n||(n={timer:null,inFlight:!1,again:!1},Ms.set(e,n)),n.inFlight){n.again=!0;return}n.timer||(n.timer=setTimeout(()=>qC(e),t))}async function qC(e){const t=Ms.get(e);if(!t)return;if(t.timer=null,!Ei(e)){Ms.delete(e);return}t.inFlight=!0;let n;try{n=await ve(e,!1,{refresh:!0})}finally{t.inFlight=!1}Ms.get(e)===t&&(t.again?(t.again=!1,Yp(e,Wp)):n==="retry"?Yp(e,Xy):Ms.delete(e))}function NC(e){C()==="my-issues"&&Ki({showLoading:!1}),Ei(e.issue_id)&&xi(e.issue_id),e.document_id&&bd(e.document_id),Vn(e.issue_id)}function OC(e,{type:t}={}){var n;ko(C(),"documents"),_h(),t==="deleted"?Eh(e.id,e.title):bd(e.id),e.id&&((n=yi())!=null&&n.documentIds.has(e.id))&&Rs(yi().epicId)}function HC(e){const t=Kp();t&&(e.source_issue_id===t||e.target_issue_id===t)&&xi(t),Vn(e.source_issue_id,e.target_issue_id)}function FC(e){Ei(e.issue_id)&&xi(e.issue_id),Vn(e.issue_id)}function UC(e,t){var n;e.recipient_user_id===((n=te())==null?void 0:n.id)&&(Vn(e.issue_id),us(),CS(t==null?void 0:t.type,e),C()==="inbox"&&!MS(t==null?void 0:t.type,e)&&fi({background:!0}))}function GC(e){C()==="my-issues"&&Ki({showLoading:!1}),Ei(e.issue_id)&&xi(e.issue_id),Vn(e.issue_id)}const Ne={epicId:null,timer:null,inFlight:!1,again:!1};function Vn(...e){const t=yi();t&&e.some(n=>n&&t.ids.has(n))&&Rs(t.epicId)}function Rs(e,t=Wp){if(Ne.epicId!==e&&(Ne.timer&&clearTimeout(Ne.timer),Object.assign(Ne,{epicId:e,timer:null,again:!1})),Ne.inFlight){Ne.again=!0;return}Ne.timer||(Ne.timer=setTimeout(()=>zC(e),t))}async function zC(e){Ne.timer=null,Ne.inFlight=!0;let t;try{t=await IL(e)}finally{Ne.inFlight=!1}if(Ne.epicId!==e){Ne.again&&(Ne.again=!1,Rs(Ne.epicId));return}Ne.again?(Ne.again=!1,Rs(e)):t==="retry"&&Rs(e,Xy)}function VC(e,{type:t}){wt().then(()=>{C()==="projects"&&ei()}).catch(n=>console.error("Failed to reload projects:",n)),t==="created"?E(`New project: ${e.name}`,"info"):t==="deleted"&&E(`Project ${e.name} deleted`,"info")}function Aa(){const e=zE();e&&Vp("sprint-detail-view")?zi(e.id,!1).catch(t=>console.error("Failed to refresh sprint detail:",t)):Vp("sprints-view")&&Tn().catch(t=>console.error("Failed to reload sprints:",t))}function KC(e,{type:t}={}){if(ko(C(),"sprints"),Dh(),C()==="sprints"?Aa():C()==="my-issues"&&Lo(),t==="created")E(`New sprint: ${e.name}`,"info");else if(t==="closed"){const n=/^sprint\b/i.test(e.name||"")?e.name:`Sprint ${e.name}`,i=e.budget!=null&&e.points_spent!=null?` at ${e.points_spent}/${e.budget} points`:"";E(e.limbo?`${n} is closing${i}: rituals pending`:`${n} closed${i}`,"info")}}function WC(){const e=C();dd(),us(),e==="issues"?Vt().catch(s=>console.error("Failed to resync issues:",s)):e==="my-issues"?(Vi().catch(s=>console.error("Failed to resync my issues:",s)),Lo().catch(s=>console.error("Failed to resync sprint status:",s)),Ki({showLoading:!1})):e==="board"?ka():e==="sprints"?Aa():e==="epics"?Fn().catch(s=>console.error("Failed to resync epics:",s)):e==="projects"?wt().then(()=>{C()==="projects"&&ei()}).catch(s=>console.error("Failed to resync projects:",s)):e==="documents"?_h():e==="inbox"&&fi({background:!0});const t=Kp();t&&xi(t);const n=yi();n&&Rs(n.epicId);const i=bE();i&&bd(i)}const YC='a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';function Jy(e){return Array.from(e.querySelectorAll(YC)).filter(t=>!t.closest(".hidden, [hidden]"))}function ew(){const e=document.body.classList.contains("sidebar-open"),t=document.getElementById("hamburger-btn");t&&t.setAttribute("aria-expanded",String(e));const n=document.querySelector(".sidebar");n&&(e?(n.setAttribute("role","dialog"),n.setAttribute("aria-modal","true")):(n.removeAttribute("role"),n.removeAttribute("aria-modal")));const i=document.querySelector(".main-content");i&&(e?i.setAttribute("inert",""):i.removeAttribute("inert"))}function QC(){const e=document.body.classList.contains("sidebar-open");if(document.body.classList.toggle("sidebar-open"),ew(),e){const t=document.getElementById("hamburger-btn");t&&t.focus()}else{const t=document.querySelector(".sidebar");if(t){const[n]=Jy(t);n&&n.focus()}}}function Ca(){const e=document.body.classList.contains("sidebar-open");if(document.body.classList.remove("sidebar-open"),ew(),e){const t=document.getElementById("hamburger-btn");t&&t.focus()}}document.addEventListener("keydown",e=>{if(!document.body.classList.contains("sidebar-open")||e.key!=="Tab")return;const t=document.getElementById("modal-overlay");if(t&&!t.classList.contains("hidden"))return;const n=document.querySelector(".sidebar");if(!n)return;const i=Jy(n);if(i.length===0)return;const s=i[0],o=i[i.length-1];if(!n.contains(document.activeElement)){e.preventDefault(),s.focus();return}e.shiftKey&&document.activeElement===s?(e.preventDefault(),o.focus()):!e.shiftKey&&document.activeElement===o&&(e.preventDefault(),s.focus())}),window.addEventListener("resize",()=>{window.innerWidth>768&&document.body.classList.contains("sidebar-open")&&Ca()});async function ZC(e){if(e.key!=="Enter")return;const t=e.target,n=t.value.trim();if(!n)return;const i=Y();if(!i){E("Please select a project first","error");return}t.disabled=!0;const s=t.placeholder;t.placeholder="Creating...";const o="temp-"+Date.now(),a=le().find(c=>c.id===i),r={id:o,title:n,identifier:`${(a==null?void 0:a.key)||"NEW"}-?`,status:"backlog",priority:"no_priority",issue_type:"task",estimate:null,_isOptimistic:!0};ot([r,...ie()]),$t();const l=document.querySelector(`[data-id="${o}"]`);l&&l.classList.add("new");try{const c=await g.createIssue(i,{title:n,status:"backlog",priority:"no_priority"});t.value="";const d=ie();d.some(p=>p.id===c.id)?ot(d.filter(p=>p.id!==o)):d.some(p=>p.id===o)&&ot(d.map(p=>p.id===o?c:p)),$t(),wt(),E("Issue created!","success")}catch(c){ot(ie().filter(d=>d.id!==o)),$t(),I("create issue",c)}finally{t.disabled=!1,t.placeholder=s,t.focus()}}e_({beforeScrollRestore:Wd,beforeNavigate:()=>{mS(),PA(),tC(),qk(),Mi(null),pf(null),Ca(),zp(),uo()},detailRoute:e=>{if((e[0]==="issue"||e[0]==="document")&&e[1]&&e[2]==="chat")return Ea(e[0],decodeURIComponent(e[1]),{push:!1})||!0;if(e[0]==="epic"&&e[1])return Fb(e[1]),!0;if(e[0]==="issue"&&e[1])return Qo(e[1])||!0;if(e[0]==="issues"&&e[1]){const t=e[1],n=window.location.search;return Promise.resolve(Qo(t)).then(i=>{i&&history.replaceState({view:"issue",identifier:t},"",`/issue/${t}${n}`)}),!0}if(e[0]==="document"&&e[1])return l2(e[1]),!0;if(e[0]==="sprint"&&e[1])return WE(e[1]),!0;if(e[0]==="people"&&e[1]&&e[2]==="logbook")return qp(decodeURIComponent(e[1]),{push:!1}),!0;if(e[0]==="people"&&e[1])return Ls(decodeURIComponent(e[1]),!1),!0;if(e[0]==="projects"&&e[1]&&e[2]==="settings"){const t=new URLSearchParams(window.location.search).get("tab")||void 0;return ar(decodeURIComponent(e[1]),{tab:t,replace:!0}),!0}return!1},detailPopstate:e=>e.channel?Ea(e.channel.kind,e.channel.ref,{push:!1})||!0:e.epicId?(ma(e.epicId,!1),!0):e.issueId?ve(e.issueId,!1)||!0:e.identifier?Qo(e.identifier)||!0:e.documentId?(ke(e.documentId,!1),!0):e.sprintId?(zi(e.sprintId,!1),!0):e.logbook?qp(e.logbook,{push:!1})||!0:e.personId?(Ls(e.personId,!1),!0):e.settingsProjectId?(ar(e.settingsProjectId,{tab:e.tab,replace:!0}),!0):!1,restoreProject:({fromHistory:e=!1}={})=>{const t=Df();t!==Y()&&t&&le().some(n=>n.id===t)&&(e?Lk(t):Tt(t))},issueNavigate:e=>Qo(e,{scrollToTop:!0}),epicNavigate:e=>Fb(e)}),Jk({"my-issues":()=>{Lo(),Vi(),Ki()},inbox:()=>{FS(),fi({focusFirst:!0})},issues:()=>{x0()},query:()=>{gL()},epics:()=>{Fn({fromMemory:!0})},board:()=>{ka({fromMemory:!0})},projects:()=>{ei(),wt().then(ei)},sprints:()=>{Tn({fromMemory:!0})},rituals:()=>{ih()},documents:()=>{li(null,null,{fromMemory:!0})},people:jl,settings:()=>{Zu(),bb(),wb(),vo()}});function XC(){const e=document.getElementById("modal-overlay");e&&e.addEventListener("click",n=>{n.target.closest(".modal")||F()});const t=document.querySelector(".modal-close");t&&t.addEventListener("click",()=>F())}function JC(){const e=document.getElementById("project-settings-view");if(!e)return;e.querySelectorAll(".settings-tab[data-tab]").forEach(s=>{s.addEventListener("click",()=>Cf(s.dataset.tab))});const t=e.querySelector("#project-settings-tab-general .btn-primary");t&&t.addEventListener("click",()=>Nk());const n=e.querySelector("#project-settings-tab-rules .btn-primary");n&&n.addEventListener("click",()=>Ok()),Object.entries({"project-settings-tab-sprint-rituals":"every_sprint","project-settings-tab-close-rituals":"ticket_close","project-settings-tab-claim-rituals":"ticket_claim"}).forEach(([s,o])=>{const a=e.querySelector(`#${s} .btn-primary`);a&&a.addEventListener("click",()=>Fk(o))})}function e2(){const e=document.getElementById("doc-view-list");e&&e.addEventListener("click",()=>wh("list"));const t=document.getElementById("doc-view-grid");t&&t.addEventListener("click",()=>wh("grid"));const n=document.getElementById("doc-select-btn");n&&n.addEventListener("click",()=>$h());const i=document.getElementById("doc-search");i&&i.addEventListener("input",()=>mE());const s=document.getElementById("doc-sort");s&&s.addEventListener("change",()=>dn())}function t2(){const e=document.getElementById("my-issues-status-filter");e&&e.addEventListener("change",()=>qh())}function n2(){const e=document.getElementById("issue-search");e&&e.addEventListener("input",()=>k0());const t=document.getElementById("filter-menu-btn");t&&t.addEventListener("click",()=>i0());const n=document.getElementById("display-menu-btn");n&&n.addEventListener("click",()=>s0()),document.querySelectorAll(".multi-select-btn").forEach(h=>{const v=h.parentElement;v!=null&&v.querySelector("#status-filter-dropdown")?h.addEventListener("click",()=>Nr("status-filter-dropdown")):v!=null&&v.querySelector("#priority-filter-dropdown")?h.addEventListener("click",()=>Nr("priority-filter-dropdown")):v!=null&&v.querySelector("#label-filter-dropdown")?h.addEventListener("click",()=>Nr("label-filter-dropdown")):v!=null&&v.querySelector("#exclude-label-filter-dropdown")&&h.addEventListener("click",()=>Nr("exclude-label-filter-dropdown"))});const i=document.getElementById("status-filter-dropdown");if(i){i.querySelectorAll('input[type="checkbox"]').forEach(v=>{v.addEventListener("change",()=>Or())});const h=i.querySelector(".btn-small");h&&h.addEventListener("click",()=>Hr())}const s=document.getElementById("priority-filter-dropdown");if(s){s.querySelectorAll('input[type="checkbox"]').forEach(v=>{v.addEventListener("change",()=>Gd())});const h=s.querySelector(".btn-small");h&&h.addEventListener("click",()=>zd())}const o=document.getElementById("label-filter-dropdown");if(o){const h=o.querySelector(".btn-small");h&&h.addEventListener("click",()=>Fr())}const a=document.getElementById("exclude-label-filter-dropdown");if(a){const h=a.querySelector(".btn-small");h&&h.addEventListener("click",()=>Ur())}const r=document.getElementById("issue-type-filter");r&&r.addEventListener("change",()=>mt());const l=document.getElementById("assignee-filter");l&&l.addEventListener("change",()=>mt());const c=document.getElementById("sprint-filter");c&&c.addEventListener("change",()=>mt());const d=document.getElementById("sort-by-select");d&&d.addEventListener("change",()=>Vt());const p=document.getElementById("group-by-select");p&&p.addEventListener("change",()=>wg());const f=document.querySelector(".quick-create-input");f&&f.addEventListener("keydown",h=>ZC(h))}function tw(e){Qc(e);for(const t of["mouseenter","focus","pointerdown","contextmenu"])e.addEventListener(t,()=>Qc(e),{passive:!0})}function i2(){bt(a=>{a==="currentProject"&&i_()});const e=document.querySelector(".team-selector");e&&e.addEventListener("click",()=>Nv());const t=document.querySelector(".sidebar-create-btn");t&&t.addEventListener("click",()=>Co()),document.querySelectorAll(".sidebar-nav .nav-item[data-view]").forEach(a=>{tw(a),a.addEventListener("click",r=>{r.metaKey||r.ctrlKey||r.shiftKey||r.altKey||r.button!==0||(r.preventDefault(),O(a.dataset.view),r.detail>0&&Zb())})}),document.querySelectorAll(".issues-layout-toggle a[data-view]").forEach(a=>{tw(a),a.addEventListener("click",r=>{var c;if(r.metaKey||r.ctrlKey||r.shiftKey||r.altKey||r.button!==0)return;r.preventDefault();const l=a.dataset.view;C()!==l&&O(l),(c=document.querySelector(`#${l}-view .issues-layout-toggle a[data-view="${l}"]`))==null||c.focus()})});const n=document.querySelector(".user-menu");n&&n.addEventListener("click",()=>v1());const i=document.querySelector(".sidebar-backdrop");i&&i.addEventListener("click",()=>Ca());const s=document.getElementById("hamburger-btn");s&&s.addEventListener("click",()=>QC());const o=document.querySelector(".mobile-fab");o&&o.addEventListener("click",()=>Co())}function s2(e){Ca(),Un()&&O(C()),C()==="query"?uL(e):e?Tt(e):kf()}function nw(){return ek(document.getElementById(ir),{returnFocus:!0})}se({"navigate-to":(e,t)=>{O(t.view)},"switch-project":(e,t,n)=>{e.type==="change"&&s2(n.value)},showCreateIssueModal:()=>Co(),showCreateEpicModal:()=>EL(),"retry-load-epics":()=>Fn(),showCreateProjectModal:()=>If(),showCreateDocumentModal:()=>Ih(),showCreateTeamModal:()=>Vv(),showEditTeamModal:()=>C1(),showInviteModal:()=>Uv(),showCreateApiKeyModal:()=>CT(),showCreateAgentModal:()=>h_(),resetOnboarding:()=>Jv(),logout:()=>gb(),navigateToProjects:()=>O("projects")});async function o2(){if(!g.getToken()){await ub();return}qf();const e=g.getMyTeams();e.catch(()=>{});const t=g.getMe(),n=await H$(Vm(g.getToken()));if(n){t.then(i=>{qt(i),bl()},async i=>{if((i==null?void 0:i.status)===401||(i==null?void 0:i.status)===403){g.logout(),await Ic(),window.location.reload();return}console.error("Failed to confirm the session on boot:",i),E("Showing saved data — check your connection and reload","error")}),qt(n.user),await bi({teamsRequest:e,snapshot:n});return}try{const i=await t;qt(i),await bi({teamsRequest:e})}catch(i){if((i==null?void 0:i.status)===401||(i==null?void 0:i.status)===403){g.logout(),await ub();return}console.error("Failed to load current user on boot:",i),ra(),E("Failed to load your session — check your connection and retry","error")}}document.addEventListener("DOMContentLoaded",async()=>{var e;wk(),lI(),LT(),i2(),XC(),t2(),n2(),JC(),e2(),a2(),tk(),(e=document.querySelector(`[data-picker-for="${ir}"]`))==null||e.setAttribute("aria-keyshortcuts","P"),r2(),yC({api:g}),LC(),await o2()});function a2(){const e=document.getElementById("theme-toggle");if(!e)return;const t=x$()==="light";document.body.classList.toggle("theme-light",t),e.checked=t,e.addEventListener("change",()=>{const n=e.checked;document.body.classList.toggle("theme-light",n),I$(n?"light":"dark")})}function r2(){document.addEventListener("click",e=>{const t=e.target.closest("a.issue-link");if(!t||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;const i=(t.getAttribute("href")||"").match(/^(?:#)?\/issue\/([^/?#]+)$/);if(!i)return;let s;try{s=decodeURIComponent(i[1])}catch{return}e.preventDefault(),cr(s)})}async function l2(e){try{await ke(e,!1)}catch{O("documents",!1)}}document.addEventListener("keydown",jL({getCurrentView:C,getSelectedIndex:lf,setSelectedIndex:Xn,viewIssue:ve,showEditIssueModal:sv,showInlineDropdown:Od,isInlineDropdownOpen:pi,isModalOpen:Xe,isCommandPaletteOpen:Hn,isDetailViewActive:Un,beforeNavigate:Wd})),document.addEventListener("keydown",PL({getCurrentView:C,getSelectedIndex:dk,setSelectedIndex:cf,viewDocument:ke,showEditDocumentModal:Sh,isModalOpen:Xe,isCommandPaletteOpen:Hn,isDetailViewActive:Un})),document.addEventListener("keydown",NL({getCurrentView:C,getSelectedIndex:df,setSelectedIndex:Qa,viewIssue:ve,isModalOpen:Xe,isCommandPaletteOpen:Hn,isDetailViewActive:Un})),document.addEventListener("keydown",qL({getCurrentView:C,getSelectedIndex:uk,setSelectedIndex:Za,toggleInboxExpand:d1,collapseInboxExpand:PS,archiveInboxEntry:c1,isInlineDropdownOpen:pi,isEscapeLayerAbove:()=>document.body.classList.contains("sidebar-open")||["team-dropdown","user-dropdown"].some(e=>{const t=document.getElementById(e);return!!t&&!t.classList.contains("hidden")}),isModalOpen:Xe,isCommandPaletteOpen:Hn,isDetailViewActive:Un})),document.addEventListener("keydown",OL()),document.addEventListener("keydown",vp({view:"sprints",selector:"#sprints-list .sprint-card",open:e=>{e.dataset.sprintId&&zi(e.dataset.sprintId)},getCurrentView:C,getSelectedIndex:pk,setSelectedIndex:uf,isModalOpen:Xe,isCommandPaletteOpen:Hn,isDetailViewActive:Un})),document.addEventListener("keydown",vp({view:"epics",selector:"#epics-list .epic-row",open:e=>{e.dataset.identifier&&Nf(e.dataset.identifier)},getCurrentView:C,getSelectedIndex:mk,setSelectedIndex:oo,isModalOpen:Xe,isCommandPaletteOpen:Hn,isDetailViewActive:Un})),document.addEventListener("keydown",vp({view:"my-issues",selector:"#my-issues-list .issue-row",open:e=>{var t;return(t=e.querySelector(".issue-title"))==null?void 0:t.click()},getCurrentView:C,getSelectedIndex:fx,setSelectedIndex:hx,isInlineDropdownOpen:pi,isModalOpen:Xe,isCommandPaletteOpen:Hn,isDetailViewActive:Un}));function iw(){var e;YT(C())||(O("issues",!0,{transition:!1}),(e=document.getElementById("issue-search"))==null||e.focus())}function c2(){const e=t=>{const n=document.getElementById(t);return!!n&&!n.classList.contains("hidden")};return e("team-dropdown")||e("user-dropdown")||e("filter-menu-dropdown")||e("display-menu-dropdown")||!!document.querySelector("#issue-detail-view details.related-add[open]")||cE()}document.addEventListener("keydown",ML({closeModal:F,closeSidebar:Ca,navigateTo:O,openProjectSwitcher:nw,showCreateIssueModal:Co,showKeyboardShortcutsHelp:xb,isModalOpen:Xe,focusSearch:iw,isInlineDropdownOpen:pi,closeInlineDropdowns:lk,isModalDirty:ak,focusModalField:of,confirmDiscardModal:()=>window.confirm(sk()),closeDropdowns:()=>{document.getElementById("team-dropdown").classList.add("hidden"),document.getElementById("user-dropdown").classList.add("hidden"),Xi()},isDetailViewActive:()=>{var e;return!((e=document.getElementById("issue-detail-view"))!=null&&e.classList.contains("hidden"))},isMenuOpen:c2,leaveDetailView:()=>{var e;return(e=document.querySelector("#issue-detail-view .back-link"))==null?void 0:e.click()}})),FT(e=>cr(e),e=>le().some(t=>typeof t.key=="string"&&t.key.toUpperCase()===e)),UT([{id:"nav-my-issues",title:"Home",subtitle:"View issues assigned to you",icon:"👤",shortcut:"M",action:()=>O("my-issues"),category:"Navigation"},{id:"nav-issues",title:"Issues",subtitle:"View all issues",icon:"📋",shortcut:"I",action:()=>O("issues"),category:"Navigation"},{id:"nav-board",title:"Board",subtitle:"Issues laid out by status",icon:"📊",shortcut:"B",action:()=>O("board"),category:"Navigation"},{id:"switch-project",title:"Switch project",subtitle:"Change the project every view shows",icon:"🔀",shortcut:"P",action:()=>nw(),category:"Navigation"},{id:"nav-projects",title:"Go to Projects",subtitle:"View all projects",icon:"📁",shortcut:"G P",action:()=>O("projects"),category:"Navigation"},{id:"nav-sprints",title:"Go to Sprints",subtitle:"View all sprints",icon:"🏃",shortcut:"G S",action:()=>O("sprints"),category:"Navigation"},{id:"nav-documents",title:"Go to Documents",subtitle:"View all documents",icon:"📄",shortcut:"G D",action:()=>O("documents"),category:"Navigation"},{id:"nav-epics",title:"Go to Epics",subtitle:"View all epics",icon:"🎯",shortcut:"G E",action:()=>O("epics"),category:"Navigation"},{id:"nav-rituals",title:"Go to Rituals",subtitle:"The rituals tabs in Project settings",icon:"🔮",shortcut:"G R",action:()=>O("rituals"),category:"Navigation"},{id:"nav-inbox",title:"Go to Inbox",subtitle:"Approvals, mentions and assignments awaiting you",icon:"📥",shortcut:"G W",action:()=>O("inbox"),category:"Navigation"},{id:"nav-team",title:"Go to People",subtitle:"Everyone on the team, people and agents",icon:"👥",shortcut:"G T",action:()=>O("people"),category:"Navigation"},{id:"nav-settings",title:"Go to Settings",subtitle:"Project and team settings",icon:"⚙️",shortcut:"G ,",action:()=>O("settings"),category:"Navigation"},{id:"create-issue",title:"Create Issue",subtitle:"Add a new issue",icon:"➕",shortcut:"C",action:()=>{O("issues"),setTimeout(Co,100)},category:"Create"},{id:"create-project",title:"Create Project",subtitle:"Start a new project",icon:"📁",action:()=>{O("projects"),setTimeout(If,100)},category:"Create"},{id:"create-document",title:"Create Document",subtitle:"Write a new document",icon:"📝",action:()=>{O("documents"),setTimeout(Ih,100)},category:"Create"},{id:"create-team",title:"Create Team",subtitle:"Start a new team",icon:"👥",action:()=>Vv(),category:"Create"},{id:"search-issues",title:"Search Issues",subtitle:"Find issues by title or ID",icon:"🔍",shortcut:"/",action:iw,category:"Actions"},{id:"invite-member",title:"Invite Team Member",subtitle:"Send an invitation",icon:"✉️",action:()=>{O("people"),setTimeout(Uv,100)},category:"Actions"},{id:"show-shortcuts",title:"Keyboard Shortcuts",subtitle:"View all shortcuts",icon:"⌨️",shortcut:"?",action:()=>xb(),category:"Help"},{id:"show-me-around",title:"Show Me Around",subtitle:"Replay the onboarding tour",icon:"🎓",action:()=>Jv(),category:"Help"},{id:"logout",title:"Sign Out",subtitle:"Log out of your account",icon:"🚪",action:()=>gb(),category:"Account"}]),document.addEventListener("keydown",RL({isModalOpen:Xe,getModalForm:()=>document.querySelector("#modal-content form"),getModalPrimaryBtn:()=>document.querySelector("#modal-content .btn-primary"),isCommandPaletteOpen:Hn,openCommandPalette:GT,closeCommandPalette:$l})),window.marked=J,window.DOMPurify=Va,console.log("Chaotic frontend loaded via Vite")})();
