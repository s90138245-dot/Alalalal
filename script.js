// مثل سایت پاپی: کلیدها داخل همین فایل است
var EMBEDDED_METIS_KEY = "tpsg-OgScobvE9uEgcZRg54DVqSoEVXn5mlV";
var EMBEDDED_GENERAL_KEY = "sk-r0D5jXRcBFK3N03s72mXBWejWxyzjsknRvuqxSXWv91lI4dP";
var EMBEDDED_GENERAL_BASE = "https://api.openai.com/v1/chat/completions";
const CONFIG = {
metis: {
urls: ["https://api.metisai.ir/v1/chat", "https://api.metisai.ir/openai/v1/chat/completions"],
models: [
{id: "gpt-4o-mini", name: "GPT-4o Mini"},
{id: "gpt-4o", name: "GPT-4o"},
{id: "gpt-5.6-sol", name: "GPT-5.6 Sol"},
{id: "deepseek-v4-pro", name: "DeepSeek V4 Pro"}
]
},
general: {
urls: ["https://api.openai.com/v1/chat/completions", "https://1xai.ir/v1/chat/completions"],
models: [
{id: "gpt-4o-mini", name: "GPT-4o Mini"},
{id: "gpt-4o", name: "GPT-4o"},
{id: "gemini-2.5-flash", name: "Gemini 2.5 Flash"},
{id: "deepseek-chat", name: "DeepSeek Chat"}
]
}
};
const gatewayEl = document.getElementById("gateway");
const modelEl = document.getElementById("model");
const customBaseEl = document.getElementById("customBase");
const tempEl = document.getElementById("temp");
const tempVal = document.getElementById("tempVal");
const msgEl = document.getElementById("messages");
const inputEl = document.getElementById("input");
const statusEl = document.getElementById("status");
const previewEl = document.getElementById("preview");
customBaseEl.value = localStorage.getItem("arzan_base") || EMBEDDED_GENERAL_BASE;
let pendingImages = [];
let pendingFiles = [];
let history = [{role: "system", content: "تو ارزون هوش هستی، دستیار فارسی‌زبان، دقیق و کاربردی. اگر عکس آمد توصیفش کن و اگر متن فایل آمد از آن استفاده کن."}];
function refreshModels(){
const g = CONFIG[gatewayEl.value];
modelEl.innerHTML = "";
g.models.forEach(m => {
const o = document.createElement("option");
o.value = m.id; o.textContent = m.name;
modelEl.appendChild(o);
});
}
gatewayEl.onchange = refreshModels;
tempEl.oninput = () => tempVal.textContent = tempEl.value;
customBaseEl.oninput = () => localStorage.setItem("arzan_base", customBaseEl.value.trim());
document.getElementById("clear").onclick = () => {
msgEl.innerHTML = "";
history = history.slice(0,1);
pendingImages = []; pendingFiles = []; renderPreview();
};
document.getElementById("imgBtn").onclick = () => document.getElementById("imgInput").click();
document.getElementById("fileBtn").onclick = () => document.getElementById("fileInput").click();
document.getElementById("imgInput").onchange = (e) => {
const f = e.target.files[0];
if(!f) return;
if(f.size > 4*1024*1024){ alert("عکس حداکثر ۴ مگ باشد"); return; }
const r = new FileReader();
r.onload = () => { pendingImages.push({name: f.name, dataUrl: r.result}); renderPreview(); };
r.readAsDataURL(f);
e.target.value = "";
};
document.getElementById("fileInput").onchange = (e) => {
const f = e.target.files[0];
if(!f) return;
const r = new FileReader();
r.onload = () => {
let t = String(r.result || "");
if(t.length > 50000) t = t.slice(0,50000) + "\n...[برش خورد]";
pendingFiles.push({name: f.name, text: t});
renderPreview();
};
r.readAsText(f);
e.target.value = "";
};
function renderPreview(){
previewEl.innerHTML = "";
pendingImages.forEach((im,i) => {
const d = document.createElement("div");
d.className = "preview-item";
const img = document.createElement("img");
img.src = im.dataUrl;
const s = document.createElement("span");
s.textContent = im.name;
const b = document.createElement("button");
b.textContent = "حذف";
b.onclick = () => { pendingImages.splice(i,1); renderPreview(); };
d.appendChild(img); d.appendChild(s); d.appendChild(b);
previewEl.appendChild(d);
});
pendingFiles.forEach((fl,i) => {
const d = document.createElement("div");
d.className = "preview-item";
const s = document.createElement("span");
s.textContent = "فایل: " + fl.name;
const b = document.createElement("button");
b.textContent = "حذف";
b.onclick = () => { pendingFiles.splice(i,1); renderPreview(); };
d.appendChild(s); d.appendChild(b);
previewEl.appendChild(d);
});
}
function addMsg(text, cls, images){
const d = document.createElement("div");
d.className = "msg " + cls;
d.textContent = text;
if(images && images.length){
images.forEach(src => {
const im = document.createElement("img");
im.src = src;
d.appendChild(im);
});
}
msgEl.appendChild(d); msgEl.scrollTop = msgEl.scrollHeight;
return d;
}
function buildUserContent(text){
let fullText = text || "";
pendingFiles.forEach(fl => {
fullText += "\n\n[محتوای فایل " + fl.name + "]:\n" + fl.text;
});
if(pendingImages.length === 0) return fullText || "سلام";
const parts = [{type: "text", text: fullText || "این عکس را توصیف کن"}];
pendingImages.forEach(im => {
parts.push({type: "image_url", image_url: {url: im.dataUrl}});
});
return parts;
}
function getKey(gateway){
if(gateway === "metis") return (EMBEDDED_METIS_KEY || "").trim();
return (EMBEDDED_GENERAL_KEY || "").trim();
}
async function postDirect(urls, apiKey, payload){
let lastErr = "اتصال ناموفق بود";
for(const url of urls){
try{
const res = await fetch(url, {
method: "POST",
headers: {"Content-Type": "application/json", "Authorization": "Bearer " + apiKey},
body: JSON.stringify(payload)
});
const txt = await res.text();
if(txt.trim().startsWith("<") || txt.includes("405 Not Allowed")){
lastErr = "این آدرس HTML برگرداند: " + url;
continue;
}
if(!res.ok){
if(res.status === 401) throw new Error("کلید معتبر نیست (401). کلید تازه بگذار.");
throw new Error(txt.slice(0,400));
}
const data = JSON.parse(txt);
if(data.choices && data.choices[0] && data.choices[0].message) return data.choices[0].message.content;
if(typeof data.message === "string") return data.message;
if(data.reply) return data.reply;
throw new Error("پاسخ نامعتبر بود");
}catch(e){
if(e.message.includes("Failed to fetch")) lastErr = "به شبکه وصل نشد. فیلترشکن را خاموش کن و دوباره بزن.";
else lastErr = e.message;
if(lastErr.includes("401")) throw new Error(lastErr);
}
}
throw new Error(lastErr);
}
async function send(){
const text = inputEl.value.trim();
if(!text && pendingImages.length===0 && pendingFiles.length===0) return;
const gateway = gatewayEl.value;
const apiKey = getKey(gateway);
if(!apiKey){
addMsg("خطا: کلید داخل script.js خالی است.", "bot");
statusEl.textContent = "کلید داخلی خالی است";
return;
}
const userContent = buildUserContent(text);
const showImages = pendingImages.map(x => x.dataUrl);
addMsg((text || "ارسال عکس") + (pendingFiles.length ? " ["+pendingFiles.length+" فایل]" : ""), "user", showImages);
history.push({role: "user", content: userContent});
inputEl.value = "";
pendingImages = []; pendingFiles = []; renderPreview();
const loading = addMsg("در حال فکر کردن...", "bot");
const model = modelEl.value;
const temperature = parseFloat(tempEl.value);
try{
let urls = CONFIG[gateway].urls.slice();
if(gateway === "general"){
let b = (customBaseEl.value.trim() || EMBEDDED_GENERAL_BASE).replace(/\/$/,"");
if(b.endsWith("/chat")) urls = [b];
else if(b.includes("/chat/completions")) urls = [b];
else urls = [b + "/chat/completions"];
localStorage.setItem("arzan_base", customBaseEl.value.trim());
}
const reply = await postDirect(urls, apiKey, {model, messages: history, temperature});
history.push({role: "assistant", content: reply});
loading.textContent = reply;
statusEl.textContent = "وصل شد";
}catch(e){
loading.textContent = "خطا: " + e.message;
statusEl.textContent = "خطا در اتصال";
}
msgEl.scrollTop = msgEl.scrollHeight;
}
document.getElementById("send").onclick = send;
inputEl.addEventListener("keydown", e => { if(e.key==="Enter") send(); });
refreshModels();
renderPreview();
addMsg("کلیدها داخل فایل است. درگاه را انتخاب کن و شروع کن.", "bot");