import { JSDOM } from "jsdom";
import FakeTimers from "@sinonjs/fake-timers";
import fs from "node:fs";
import { webcrypto } from "node:crypto";

const dom = new JSDOM('<!doctype html><body><div id="root"></div></body>', { url: "https://localhost/", pretendToBeVisual: true, resources: "usable" });
const { window } = dom;
for (const k of ["window", "document", "localStorage", "HTMLElement", "Node", "Event", "MouseEvent", "FileReader", "Image"]) Object.defineProperty(globalThis, k, { value: k === "window" ? window : window[k], configurable: true, writable: true });
Object.defineProperty(globalThis, "navigator", { value: window.navigator, configurable: true });
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const spoken = []; const opened = [];
globalThis.speechSynthesis = { speak: (u) => spoken.push(u.text), cancel() {} }; globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
window.open = (u) => { opened.push(u); return null; };
const rec = { notif: [], arms: [], sms: [], cancels: [], cancelAll: 0, files: [], shares: [], perm: 0, setLoc: [], listener: null, ringing: [], ringingStops: [], ringtonePicked: 0 };
window.Capacitor = { isNativePlatform: () => true, Plugins: {
  LocalNotifications: { requestPermissions: async () => { rec.perm++; return { display: "granted" }; }, checkExactNotificationSetting: async () => ({ exact_alarm: "granted" }), changeExactNotificationSetting: async () => ({ exact_alarm: "granted" }), createChannel: async () => {}, registerActionTypes: async () => {}, getPending: async () => ({ notifications: [] }), cancel: async () => {}, schedule: async ({ notifications }) => { rec.notif = notifications; }, addListener: (n, cb) => { rec.listener = cb; return Promise.resolve({ remove() {} }); } },
  AutoSms: { requestPermissions: async () => {}, cancelAll: async () => { rec.cancelAll++; }, armMany: async ({ items }) => { rec.arms = items; }, arm: async () => {}, pickPhone: async () => (rec.pickMode === "cancel" ? {} : rec.pickMode === "error" ? Promise.reject(new Error("boom")) : { name: "Ali Sohn", phone: "+49 170 1234567" }), cancel: async ({ key }) => { rec.cancels.push(key); }, send: async (x) => { rec.sms.push(x); }, setLocation: async ({ link }) => { rec.setLoc.push(link); } },
  PhonePicker: { pickPhone: async () => (rec.pickMode === "cancel" ? {} : rec.pickMode === "error" ? Promise.reject(new Error("boom")) : { name: "Ali Sohn", phone: "+49 170 1234567" }) },
  Geolocation: { requestPermissions: async () => {}, getCurrentPosition: async () => ({ coords: { latitude: 51.7189, longitude: 8.7575 } }) },
  Filesystem: { writeFile: async ({ path, data }) => { rec.files.push({ path, data }); return { uri: "file:///cache/" + path }; } },
  Share: { share: async (x) => { rec.shares.push(x); } },
  MedicationAlarm: { schedule: async ({ alarms }) => { rec.ringing = alarms; }, stopRinging: async ({ id }) => { rec.ringingStops.push(id); }, pickRingtone: async () => { rec.ringtonePicked++; } },
  App: { getInfo: async () => ({ version: "1.2.3", build: "7" }) } } };

const { createCanvas, Image: NImage } = await import("canvas");
window.HTMLCanvasElement.prototype.getContext = function () { if (!this._c) this._c = createCanvas(this.width, this.height); return this._c.getContext("2d"); };
window.HTMLCanvasElement.prototype.toDataURL = function (...a) { return this._c.toDataURL(...a); };
globalThis.Image = NImage;
const React = await import("react"); const { act } = React; const { createRoot } = await import("react-dom/client");
const M = await import("./app.bundle.mjs"); const App = M.default;
const clock = FakeTimers.install({ now: new Date(2026, 10, 30, 7, 0, 0), toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
localStorage.setItem("lang", JSON.stringify("en"));

let pass = 0, fail = 0; const check = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log((cond ? "PASS " : "FAIL ") + name + (cond ? "" : "  <-- " + extra)); };
const box = document.getElementById("root"); let root = createRoot(box);
const $ = (s) => [...box.querySelectorAll(s)]; const txt = () => box.textContent;
const btn = (t, s = "button") => $(s).find((e) => e.textContent.trim().includes(t));
const inp = (ph) => box.querySelector(`input[placeholder="${ph}"],textarea[placeholder="${ph}"]`);
const A = (fn) => act(async () => { await fn(); });
const type = (el, v) => A(() => { const proto = el.tagName === "TEXTAREA" ? window.HTMLTextAreaElement : window.HTMLInputElement; Object.getOwnPropertyDescriptor(proto.prototype, "value").set.call(el, v); el.dispatchEvent(new window.Event("input", { bubbles: true })); });
const choose = (el, v) => A(() => { Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set.call(el, v); el.dispatchEvent(new window.Event("change", { bubbles: true })); });
const click = (el) => A(() => el.dispatchEvent(new window.MouseEvent("click", { bubbles: true })));
const nav = (label) => click($(".nav button").find((b) => b.textContent.trim() === label) || $(".nav button").find((b) => b.textContent.includes(label)));
const advance = async (ms) => { for (let t = 0; t < ms; t += 15000) await A(() => clock.tickAsync(Math.min(15000, ms - t))); };
const advanceTo = (h, m, s = 0) => { const n = new Date(Date.now()); const to = new Date(n.getFullYear(), n.getMonth(), n.getDate(), h, m, s); return advance(to - n); };
const until = async (cond, n = 200) => { for (let i = 0; i < n && !cond(); i++) await A(() => new Promise((r) => setImmediate(r))); };
const modal = () => box.querySelector(".mod[role=alertdialog]");
const day = M.dayKey(); const store = (k) => JSON.parse(localStorage.getItem(k) || "null");
const uid = () => store("users")[0].id;

// ---------- 1. sign-up, disclosure, permissions ----------
await A(() => root.render(React.createElement(App)));
check("auth screen shown, sign-up mode (no users yet)", !!btn("Create account"));
await type(inp("Name"), "samir"); await type(inp("Password"), "1234"); await click(btn("Create account")); await until(() => $(".nav").length === 1);
check("signed in, main screen shown", $(".nav").length === 1);
check("password stored only as SHA-256 hash", store("users")[0].h.length === 64 && !JSON.stringify(store("users")).includes('"1234"'));
check("permission disclosure shown BEFORE any permission request", !!box.querySelector(".mod[role=dialog]") && rec.perm === 0);
await click(btn("I understand"));
check("permissions requested after consent", rec.perm >= 1 && !box.querySelector(".mod[role=dialog]"));

// ---------- 2. settings: profile, voice, about ----------
await nav("Settings");
await type(inp("Person's name"), "Vater"); await type(inp("Age"), "78");
check("profile saved on device", store("users")[0].person === "Vater");
const profilePhotoInputs = box.querySelector(".photo-picker")?.querySelectorAll('input[type=file]');
check("user photo offers camera and gallery inputs", profilePhotoInputs?.length === 2 && box.querySelector(".photo-picker input[type=file][capture=\"environment\"]") !== null);
check("voice switch on by default", $("input[type=checkbox]")[0].checked === true);
check("About: developer + supporter + version", txt().includes("Samir Rasslan") && txt().includes("madenatyapp") && txt().includes("1.2.3 (7)"), txt().slice(-200));
await click(btn("Choose medication ringtone"));
check("medication ringtone picker is available", rec.ringtonePicked === 1);
await click(btn("Large")); check("large text scale persists", store("users")[0].textScale === "large" && box.querySelector(".mc").classList.contains("text-large"));
await click(btn("Default")); check("default text scale can be restored", store("users")[0].textScale === "normal");
check("text-size options are translated for every language", ["en", "de", "ar"].every((l) => M.T[l].textSmall && M.T[l].textNormal && M.T[l].textLarge));
check("top navigation starts expanded and can collapse", box.querySelector(".hd + .nav") !== null && box.querySelector(".nav-options") !== null);
await click(btn("Hide sections")); check("top navigation collapses", box.querySelector(".nav-options") === null);
await click(btn("Show sections")); check("top navigation reopens", box.querySelector(".nav-options") !== null);

// ---------- 3. emergency contacts (max 4, pick from phone book) ----------
await nav("Emergency");
rec.pickMode = "cancel"; await click(btn("From contacts")); check("cancelling the picker changes nothing", inp("Contact name").value === "");
rec.pickMode = "error"; await click(btn("From contacts")); check("picker error is shown, not swallowed", txt().includes("Could not open the contact list"));
rec.pickMode = "ok"; await click(btn("From contacts"));
check("pick from contacts fills name + number", inp("Contact name").value === "Ali Sohn" && inp("Phone number").value.includes("+49"));
await click(btn("Add emergency contact"));
for (const [n, p] of [["Mona", "0151 111"], ["Omar", "0152 222"], ["Lina", "0153 333"]]) { await type(inp("Contact name"), n); await type(inp("Phone number"), p); await click(btn("Add emergency contact")); }
check("4 contacts stored, phone numbers cleaned", store("contacts:" + uid()).length === 4 && store("contacts:" + uid())[0].phone === "+491701234567");
check("5th contact blocked (maximum 4)", !inp("Contact name") && txt().includes("Maximum 4 contacts"));

// ---------- 3b. doctors + appointments ----------
await click(btn("Add doctor")); await type(inp("Doctor name"), "Dr. Ada"); await type(inp("Specialty"), "Cardiology");
await type(inp("Phone number"), "+49 111 222"); await type(inp("Practice address"), "Main Street 1"); await click(btn("Save"));
check("doctor address saved and displayed", store("doctors:" + uid())[0].address === "Main Street 1" && txt().includes("Main Street 1"));
await nav("Appointments"); await click(btn("Add appointment"));
await choose(box.querySelector(".editor select"), store("doctors:" + uid())[0].id);
check("appointment editor shows selected doctor's specialty", box.querySelector(".editor").textContent.includes("Cardiology"));
await click(btn("Save"));
check("appointment retains doctor specialty", store("appointments:" + uid())[0].specialty === "Cardiology");
check("appointment reminder contains specialty", rec.notif.some((n) => n.extra?.appointmentId && n.body.includes("Cardiology")));

// ---------- 4. medications ----------
await nav("Medications");
const addMed = async (name, dose, perDose, stock, note, times) => {
  await click(btn("Add medication")); await type(inp("Medication"), name); await type(inp("Dose (e.g. 1 unit)"), dose);
  await type(box.querySelectorAll("input[type=number]")[0], String(perDose)); await type(box.querySelectorAll("input[type=number]")[1], String(stock));
  await type(inp("Note (e.g. after meal)"), note);
  for (const t of times) { box.querySelector("#nt").value = t; await click(btn("Add time")); }
  await click(btn("Save"));
};
  await nav("Medications");
  await click(btn("Add medication"));
  check("medication form offers camera and gallery inputs", box.querySelector('.editor input[type=file][capture="environment"]') !== null && box.querySelectorAll('.editor input[type=file]').length === 2);
  await click(btn("Cancel"));
await addMed("Aspirin", "100 mg", 2, 10, "after meal", ["08:00", "20:00"]);
await addMed("Metformin", "500 mg", 1, 100, "", ["08:00"]);
check("list shows medication units per day (2 x 2 = 4)", txt().includes("4 tablets per day"), txt().slice(0, 300));
check("list shows stock + days left", txt().includes("10 tablets (2 days left)"));
check("note shown in list", txt().includes("after meal"));
await advance(1000);
check("local notifications scheduled (dose + follow-up)", rec.notif.length >= 14 * 2 / 2 && rec.notif.every((n) => n.body === "Did you take your medication?"), rec.notif.length);
check("looping medication alarms are scheduled with dose and follow-up", rec.ringing.some((a) => a.id.endsWith("#0")) && rec.ringing.some((a) => a.id.endsWith("#1800000")));
check("notification ids unique (two meds at 08:00 do not collide)", new Set(rec.notif.map((n) => n.id)).size === rec.notif.length);
check("no unsupported background SMS alarms are armed", rec.arms.length === 0);

// ---------- 5. dose flow: ask, voice, no -> ask again -> missed ----------
await nav("Today");
await advanceTo(8, 0, 5); await advance(20000);
check("08:00 question appears with med name + note", !!modal() && modal().textContent.includes("Did you take your medication?") && modal().textContent.includes("Aspirin") && modal().textContent.includes("after meal"));
check("question read aloud (name + note)", spoken.some((s) => s.includes("Aspirin") && s.includes("after meal")), JSON.stringify(spoken));
await advance(30000);
check("second due dose does NOT replace the open question", modal() && modal().textContent.includes("Aspirin"));
await click(btn("Not yet", ".mod button"));
check("'Not yet' closes the question", !modal() || !modal().textContent.includes("Aspirin") );
await advance(16000);
check("next dose (Metformin) is asked afterwards", !!modal() && modal().textContent.includes("Metformin"));
await click(btn("Yes, taken", ".mod button"));
const keyB = Object.keys(store("log:" + uid())).find((k) => k.endsWith("|08:00") && store("log:" + uid())[k].status === "taken");
check("Yes -> dose status is taken", !!keyB && store("log:" + uid())[keyB]?.status === "taken", JSON.stringify(rec.cancels));
check("answering a dose stops its looping ringtone", rec.ringingStops.includes(keyB.split("|").slice(0, 3).join("|")));
await advanceTo(8, 31, 0); await advance(30000);
check("30 min later: Aspirin asked again (2nd time)", !!modal() && modal().textContent.includes("Aspirin"));
await advance(31 * 60000);
check("still unanswered dose is marked missed", store("log:" + uid())[`${day}|${store("meds:" + uid())[0].id}|08:00`]?.status === "missed");
check("question closed after escalation", !modal());
await nav("Today");
check("Today: missed dose red, taken dose green", $(".dose.missed .tm").length === 1 && $(".dose.taken .tm").length === 1);
check("Today: low-stock banner shown", txt().includes("Running low, refill soon:"));

// ---------- 7. evening dose: yes -> green, stock decreases ----------
await advanceTo(20, 0, 10); await advance(20000);
check("20:00 question appears", !!modal() && modal().textContent.includes("Aspirin"));
await click(btn("Yes, taken", ".mod button"));
await nav("Medications");
check("stock decreased by 2 tablets after 'Yes' (10 -> 8)", txt().includes("8 tablets (2 days left)"), txt().slice(0, 400));
await nav("Today");
check("Today: 2 taken, 1 missed", $(".dose.taken .tm").length === 2 && $(".dose.missed .tm").length === 1);

// ---------- 8. weekly status table ----------
await nav("Week");
check("Week: 3 rows x 7 days", $("tbody tr").length === 3 && $("tbody tr td .cl").length === 21);
check("Week: today shows 1 missed + 2 taken", $(".cl.missed").length === 1 && $(".cl.taken").length === 2);
check("Week: sums per row", txt().includes("0/7") && txt().includes("1/7"));

// ---------- 9. vitals ----------
await nav("Vitals");
await type(inp("Systolic"), "130"); await type(inp("Diastolic"), "85"); await click(btn("Save reading"));
await type(inp("Systolic"), "120"); await type(inp("Diastolic"), "80"); await click(btn("Save reading"));
check("blood pressure readings saved + chart drawn", txt().includes("130/85") && txt().includes("120/80") && !!box.querySelector("polyline"));
await click(btn("Blood sugar")); await type(inp("Value"), "110"); await click(btn("Save reading"));
check("blood sugar saved", store("vitals:" + uid()).some((v) => v.ty === "sugar" && v.a === 110));
await click($("button").find((b) => b.textContent === "✕"));
check("reading can be deleted", store("vitals:" + uid()).length === 2);
await click(btn("Blood tests")); await click(btn("Add result"));
await type(inp("Choose test"), "Glucose fasting");
await type(box.querySelector(".editor input[type=number]"), "90");
check("blood-test photo can come from camera or gallery", box.querySelector('.editor input[type=file][capture="environment"]') !== null && box.querySelectorAll('.editor input[type=file]').length === 2);
await click(btn("Save"));
check("blood result in default range is marked normal", box.querySelector(".lab-status.normal") !== null && store("labResults:" + uid())[0].value === 90);
await click(btn("Add result")); await type(inp("Choose test"), "Glucose fasting");
await type(box.querySelector(".editor input[type=number]"), "110"); await click(btn("Save"));
check("blood result outside range is visibly flagged", box.querySelector(".lab-status.high") !== null && store("labResults:" + uid())[0].value === 110);
check("reference-range boundary classification", M.labStatus(70, 70, 99) === "normal" && M.labStatus(100, 70, 99) === "high" && M.labStatus(69, 70, 99) === "low");

// ---------- 10. photo upload + export (PDF / WhatsApp / print) ----------
await nav("Medications");
await click($(".card").find((c) => c.textContent.includes("Aspirin")));
const cv = createCanvas(900, 600); const cx = cv.getContext("2d"); cx.fillStyle = "#c33"; cx.fillRect(0, 0, 900, 600); cx.fillStyle = "#fff"; cx.fillRect(200, 150, 500, 300);
const fileEl = box.querySelector("input[type=file]"); Object.defineProperty(fileEl, "files", { value: [new window.File([cv.toBuffer("image/png")], "p.png", { type: "image/png" })] });
await A(async () => { fileEl.dispatchEvent(new window.Event("change", { bubbles: true })); await new Promise((r) => setTimeout.__proto__ && setImmediate(r)); });
for (let i = 0; i < 20 && !box.querySelector("img.ph.big"); i++) await A(() => new Promise((r) => setImmediate(r)));
check("photo selected, resized and previewed", !!box.querySelector("img.ph.big"));
await click(btn("Save"));
const med = store("meds:" + uid()).find((m) => m.name === "Aspirin");
check("photo stored locally in the phone's storage (JPEG, <100 KB)", med.img?.startsWith("data:image/jpeg") && med.img.length < 100000, med.img?.slice(0, 40));
await click(btn("Save / share PDF"));
for (let i = 0; i < 30 && !rec.files.length; i++) await A(() => new Promise((r) => setImmediate(r)));
const pdf = rec.files.find((f) => f.path.endsWith(".pdf"));
check("PDF written to cache + share sheet opened", !!pdf && rec.shares.length >= 1 && rec.shares[0].files[0].endsWith(".pdf"));
if (pdf) { fs.mkdirSync("/tmp/mctest", { recursive: true }); fs.writeFileSync("/tmp/mctest/report-en.pdf", Buffer.from(pdf.data, "base64")); }
await click(btn("WhatsApp text"));
check("WhatsApp text link built", opened.at(-1)?.startsWith("https://wa.me/?text=") && decodeURIComponent(opened.at(-1)).includes("Aspirin") && decodeURIComponent(opened.at(-1)).includes("after meal"), opened.at(-1));
await click(btn("Print"));
for (let i = 0; i < 30 && rec.files.length < 2; i++) await A(() => new Promise((r) => setImmediate(r)));
check("Print on phone -> PDF shared for printing", rec.files.length >= 2);
await nav("Vitals"); await click(btn("Share with doctor"));
for (let i = 0; i < 30 && rec.files.length < 3; i++) await A(() => new Promise((r) => setImmediate(r)));
check("Vitals PDF for doctor shared", rec.files.length >= 3);

// ---------- 11. backup / restore ----------
await nav("Settings"); await click(btn("Save backup"));
for (let i = 0; i < 30 && !rec.files.find((f) => f.path.endsWith(".json")); i++) await A(() => new Promise((r) => setImmediate(r)));
const bk = rec.files.find((f) => f.path.endsWith(".json")); const bkJson = bk && JSON.parse(Buffer.from(bk.data, "base64").toString());
check("backup JSON has meds, contacts, log, vitals, lab results, photo; no password", bkJson && bkJson.meds.length === 2 && bkJson.contacts.length === 4 && Object.keys(bkJson.log).length >= 3 && bkJson.vitals.length === 2 && bkJson.labResults.length === 2 && !!bkJson.meds.find((m) => m.img) && !JSON.stringify(bkJson).includes('"h"'));
localStorage.removeItem("meds:" + uid()); localStorage.removeItem("contacts:" + uid());
localStorage.removeItem("labResults:" + uid());
const rf = box.querySelectorAll("input[type=file]"); const restoreEl = rf[rf.length - 1];
Object.defineProperty(restoreEl, "files", { configurable: true, value: [new File([JSON.stringify(bkJson)], "b.json")] });
await A(async () => { restoreEl.dispatchEvent(new window.Event("change", { bubbles: true })); await new Promise((r) => setImmediate(r)); });
for (let i = 0; i < 20 && !txt().includes("Backup restored"); i++) await A(() => new Promise((r) => setImmediate(r)));
check("restore brings meds, contacts + blood results back", txt().includes("Backup restored") && store("meds:" + uid()).length === 2 && store("contacts:" + uid()).length === 4 && store("labResults:" + uid()).length === 2);
Object.defineProperty(restoreEl, "files", { configurable: true, value: [new File(["{not json"], "bad.json")] });
await A(async () => { restoreEl.dispatchEvent(new window.Event("change", { bubbles: true })); await new Promise((r) => setImmediate(r)); });
for (let i = 0; i < 20 && !txt().includes("Invalid backup file"); i++) await A(() => new Promise((r) => setImmediate(r)));
check("invalid backup file rejected", txt().includes("Invalid backup file"));

// ---------- 12. notification action "Yes" while app was closed ----------
const idA = store("meds:" + uid())[0].id; const tomorrow = new Date(Date.now() + 864e5); const tk = `${M.dayKey(tomorrow)}|${idA}|08:00`;
await A(() => rec.listener({ actionId: "yes", notification: { extra: { medId: idA, time: "08:00", day: M.dayKey(tomorrow) } } }));
check("notification 'Yes' marks the dose as taken", store("log:" + uid())[tk]?.status === "taken");

// ---------- 13. languages ----------
await click(btn("عربي", ".lang button"));
check("Arabic: RTL layout + Arabic labels", document.querySelector(".mc").getAttribute("dir") === "rtl" && txt().includes("النسخ الاحتياطي") && txt().includes("بدعم من madenatyapp"));
await nav("القياسات"); check("Arabic: vitals tab", txt().includes("ضغط الدم"));
await nav("الإعدادات"); await click(btn("DE", ".lang button"));
check("German labels", txt().includes("Datensicherung") && txt().includes("Entwickelt von Samir Rasslan"));
await click(btn("EN", ".lang button"));

// ---------- 14. sign-out, wrong password, sign-in, persistence ----------
await click(btn("Sign out"));
check("signed out -> sign-in form", !!btn("Sign in"));
await type(inp("Name"), "samir"); await type(inp("Password"), "wrong"); await click(btn("Sign in")); await until(() => txt().includes("Wrong name"));
check("wrong password rejected", txt().includes("Wrong name or password"));
await type(inp("Password"), "1234"); await click(btn("Sign in")); await until(() => $(".nav").length === 1);
check("correct password signs in, data still there", $(".nav").length === 1);
await nav("Medications"); check("medications persisted", txt().includes("Aspirin") && txt().includes("Metformin"));
await click(btn("Add medication")); await choose(box.querySelector(".editor select"), "spray");
await type(inp("Medication"), "Inhaler"); await type(inp("Dose (e.g. 1 unit)"), "2 puffs");
await choose(box.querySelectorAll(".editor select")[1], "asneeded");
await type(box.querySelectorAll(".editor input[type=number]")[1], "100"); await click(btn("Save"));
check("spray formulation and matching stock unit are saved", store("meds:" + uid()).find((m) => m.name === "Inhaler")?.formType === "spray" && txt().includes("100 sprays"));

// ---------- 15. Arabic PDF + pure PDF validation ----------
const t = M.T.ar; const u = store("users")[0];
const pages = await M.drawReport(t, "ar", u, store("meds:" + uid()), store("log:" + uid()), store("vitals:" + uid()));
fs.mkdirSync("/tmp/mctest", { recursive: true });
fs.writeFileSync("/tmp/mctest/report-ar.pdf", Buffer.from(await M.makePdf(pages).arrayBuffer()));
pages.forEach((c, i) => fs.writeFileSync(`/tmp/mctest/page-ar-${i + 1}.png`, c._c.toBuffer("image/png")));
check("Arabic PDF built", pages.length >= 1);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
