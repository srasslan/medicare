/*
  MediCare / تذكير الدواء — local-first medication and appointment reminder
  Runs inside Capacitor (Android). Everything is stored on the phone.
  Native plugins used (see native adapter below):
    @capacitor/local-notifications  – reminders with Yes/No actions (work when app is closed)
    (contacts: Android system picker via AutoSms.pickPhone – no contacts permission needed)
    @capacitor/filesystem + @capacitor/share  – save the PDF, open the Android share sheet (WhatsApp, Drive…)
    @capacitor-community/text-to-speech – read reminders aloud
    PhonePicker (custom Java plugin) – Android system phone-number picker, no contacts permission
*/
import { useState, useEffect, useRef, useCallback } from "react";

/* ---------- i18n ---------- */
const T = {
  en: { app: "MediCare", sub: "Never miss a dose", name: "Name", pass: "Password", login: "Sign in", signup: "Create account", have: "I have an account", new: "New here? Create account", today: "Today", week: "Week", weekHint: "Last 7 days: which medication was taken", noData: "no data", stock: "Stock (pills in box)", perDose: "Pills per intake", perDay: "per day", daysLeft: "days left", pills: "pills", low: "Running low, refill soon:", exp: "Export", pdf: "Save / share PDF", wa: "WhatsApp text", prn: "Print", photo: "Add photo", rmPhoto: "Remove photo", left: "Left", plan: "Medication plan", ver: "Version", dev: "Developed by Samir Rasslan", supp: "Supported by madenatyapp", priv: "Your data stays on this phone. Nothing is uploaded.", agree: "I understand, continue", disc: "MediCare needs your permission to: show medication reminders (notifications); alert your emergency contacts by SMS – with your name, the missed medication and a map link to your location – when a dose is not confirmed; read your contacts only when you tap “From contacts”. All data stays on this phone. You can change permissions at any time in the Android settings.", pickErr: "Could not open the contact list. Please type the number.", voice: "Read reminders aloud", speak: "Read aloud", note: "Note (e.g. after meal)", vitals: "Vitals", bp: "Blood pressure", sugar: "Blood sugar", pulse: "Pulse", sys: "Systolic", dia: "Diastolic", value: "Value", addV: "Save reading", noV: "No readings yet.", shareDr: "Share with doctor", bk: "Backup", bkOut: "Save backup", bkIn: "Restore backup", bkOk: "Backup restored", bkBad: "Invalid backup file", lowSms: (n, m, l, d) => `Medication low: ${m} for ${n} – ${l} pills left (about ${d} days). Please buy more.`, meds: "Medications", people: "Emergency", settings: "Settings", took: "Did you take your medication?", yes: "Yes, taken", no: "Not yet", taken: "Taken", missed: "Missed", pending: "Waiting", asked: "Asked", add: "Add medication", medName: "Medication", dose: "Dose (e.g. 1 tablet)", time: "Time", addTime: "Add time", save: "Save", del: "Delete", pName: "Person's name", age: "Age", notes: "Notes (allergies, doctor…)", cName: "Contact name", phone: "Phone number", addC: "Add emergency contact", pick: "From contacts", max: "Maximum 4 contacts", out: "Sign out", lang: "Language", none: "Nothing scheduled today. Add a medication first.", wrong: "Wrong name or password", sms: "Alert sent to family", smsText: (n, m, t, l) => `Alert: ${n} has not confirmed taking ${m} (${t}). Please call now.${l ? "\n📍 " + l : ""}`, profile: "Person", perms: "Allow permissions", permsInfo: "Notifications, contacts and SMS must be allowed so alerts reach your family even when the app is closed.", empty: "No emergency contact yet." },
  de: { app: "MediCare", sub: "Keine Dosis vergessen", name: "Name", pass: "Passwort", login: "Anmelden", signup: "Konto erstellen", have: "Ich habe ein Konto", new: "Neu hier? Konto erstellen", today: "Heute", week: "Woche", weekHint: "Letzte 7 Tage: welches Medikament genommen wurde", noData: "keine Daten", stock: "Vorrat (Tabletten in der Packung)", perDose: "Tabletten pro Einnahme", perDay: "pro Tag", daysLeft: "Tage übrig", pills: "Stück", low: "Vorrat wird knapp, bald nachkaufen:", exp: "Exportieren", pdf: "PDF speichern / teilen", wa: "WhatsApp-Text", prn: "Drucken", photo: "Foto hinzufügen", rmPhoto: "Foto entfernen", left: "Übrig", plan: "Medikamentenplan", ver: "Version", dev: "Entwickelt von Samir Rasslan", supp: "Unterstützt von madenatyapp", priv: "Deine Daten bleiben auf diesem Handy. Es wird nichts hochgeladen.", agree: "Verstanden, weiter", disc: "MediCare braucht deine Erlaubnis, um: Medikamenten-Erinnerungen anzuzeigen (Benachrichtigungen); deine Notfallkontakte per SMS zu warnen – mit deinem Namen, dem verpassten Medikament und einem Kartenlink zu deinem Standort –, wenn eine Dosis nicht bestätigt wird; deine Kontakte nur zu lesen, wenn du „Aus Kontakten“ tippst. Alle Daten bleiben auf diesem Handy. Du kannst die Berechtigungen jederzeit in den Android-Einstellungen ändern.", pickErr: "Kontaktliste konnte nicht geöffnet werden. Bitte Nummer eintippen.", voice: "Erinnerungen vorlesen", speak: "Vorlesen", note: "Hinweis (z. B. nach dem Essen)", vitals: "Messwerte", bp: "Blutdruck", sugar: "Blutzucker", pulse: "Puls", sys: "Systolisch", dia: "Diastolisch", value: "Wert", addV: "Messwert speichern", noV: "Noch keine Messwerte.", shareDr: "Mit Arzt teilen", bk: "Datensicherung", bkOut: "Backup speichern", bkIn: "Backup wiederherstellen", bkOk: "Backup wiederhergestellt", bkBad: "Ungültige Backup-Datei", lowSms: (n, m, l, d) => `Medikament wird knapp: ${m} für ${n} – noch ${l} Stück (ca. ${d} Tage). Bitte nachkaufen.`, meds: "Medikamente", people: "Notfall", settings: "Einstellungen", took: "Hast du dein Medikament genommen?", yes: "Ja, genommen", no: "Noch nicht", taken: "Genommen", missed: "Verpasst", pending: "Wartet", asked: "Gefragt", add: "Medikament hinzufügen", medName: "Medikament", dose: "Dosis (z. B. 1 Tablette)", time: "Uhrzeit", addTime: "Zeit hinzufügen", save: "Speichern", del: "Löschen", pName: "Name der Person", age: "Alter", notes: "Notizen (Allergien, Arzt …)", cName: "Name des Kontakts", phone: "Telefonnummer", addC: "Notfallkontakt hinzufügen", pick: "Aus Kontakten", max: "Maximal 4 Kontakte", out: "Abmelden", lang: "Sprache", none: "Heute nichts geplant. Zuerst ein Medikament hinzufügen.", wrong: "Name oder Passwort falsch", sms: "Warnung an Familie gesendet", smsText: (n, m, t, l) => `Warnung: ${n} hat die Einnahme von ${m} (${t}) nicht bestätigt. Bitte jetzt anrufen.${l ? "\n📍 " + l : ""}`, profile: "Person", perms: "Berechtigungen erlauben", permsInfo: "Benachrichtigungen, Kontakte und SMS müssen erlaubt sein, damit Warnungen die Familie auch bei geschlossener App erreichen.", empty: "Noch kein Notfallkontakt." },
  ar: { app: "تذكير الدواء", sub: "لا تفوّت أي جرعة", name: "الاسم", pass: "كلمة المرور", login: "تسجيل الدخول", signup: "إنشاء حساب", have: "لدي حساب", new: "مستخدم جديد؟ أنشئ حساباً", today: "اليوم", week: "الأسبوع", weekHint: "آخر 7 أيام: أي دواء تم أخذه", noData: "لا بيانات", stock: "الكمية (عدد الحبوب في العلبة)", perDose: "عدد الحبوب في كل جرعة", perDay: "في اليوم", daysLeft: "أيام متبقية", pills: "حبة", low: "الكمية على وشك النفاد، اشترِ قريباً:", exp: "تصدير", pdf: "حفظ / مشاركة PDF", wa: "نص واتساب", prn: "طباعة", photo: "إضافة صورة", rmPhoto: "حذف الصورة", left: "المتبقي", plan: "جدول الأدوية", ver: "الإصدار", dev: "تطوير: Samir Rasslan", supp: "بدعم من madenatyapp", priv: "بياناتك تبقى على هذا الهاتف ولا يتم رفع أي شيء.", agree: "فهمت، متابعة", disc: "يحتاج MediCare إلى إذنك من أجل: عرض تذكيرات الدواء (الإشعارات)؛ تنبيه جهات الطوارئ برسالة SMS تتضمن اسمك والدواء الفائت ورابط خريطة بموقعك عندما لا تؤكد أخذ الجرعة؛ قراءة جهات الاتصال فقط عند الضغط على «من جهات الاتصال». تبقى كل البيانات على هذا الهاتف. يمكنك تغيير الأذونات في أي وقت من إعدادات أندرويد.", pickErr: "تعذّر فتح جهات الاتصال. اكتب الرقم يدوياً.", voice: "قراءة التذكير بصوت عالٍ", speak: "قراءة", note: "ملاحظة (مثال: بعد الأكل)", vitals: "القياسات", bp: "ضغط الدم", sugar: "سكر الدم", pulse: "النبض", sys: "الانقباضي", dia: "الانبساطي", value: "القيمة", addV: "حفظ القياس", noV: "لا توجد قياسات بعد.", shareDr: "مشاركة مع الطبيب", bk: "النسخ الاحتياطي", bkOut: "حفظ نسخة احتياطية", bkIn: "استعادة نسخة", bkOk: "تمت الاستعادة", bkBad: "ملف غير صالح", lowSms: (n, m, l, d) => `تنبيه: دواء ${m} لدى ${n} على وشك النفاد – بقي ${l} حبة (حوالي ${d} أيام). الرجاء شراء المزيد.`, meds: "الأدوية", people: "الطوارئ", settings: "الإعدادات", took: "هل أخذت دواءك؟", yes: "نعم، أخذته", no: "ليس بعد", taken: "تم", missed: "فائتة", pending: "بالانتظار", asked: "تم السؤال", add: "إضافة دواء", medName: "اسم الدواء", dose: "الجرعة (مثال: حبة واحدة)", time: "الوقت", addTime: "إضافة وقت", save: "حفظ", del: "حذف", pName: "اسم الشخص", age: "العمر", notes: "ملاحظات (حساسية، الطبيب…)", cName: "اسم جهة الاتصال", phone: "رقم الهاتف", addC: "إضافة شخص للطوارئ", pick: "من جهات الاتصال", max: "الحد الأقصى 4 أشخاص", out: "تسجيل الخروج", lang: "اللغة", none: "لا توجد جرعات اليوم. أضف دواءً أولاً.", wrong: "الاسم أو كلمة المرور غير صحيحة", sms: "تم إرسال تنبيه للأهل", smsText: (n, m, t, l) => `تنبيه: ${n} لم يؤكد أخذ ${m} (${t}). الرجاء الاتصال الآن.${l ? "\n📍 " + l : ""}`, profile: "الشخص", perms: "السماح بالأذونات", permsInfo: "يجب السماح بالإشعارات وجهات الاتصال والرسائل ليصل التنبيه للأهل حتى عند إغلاق التطبيق.", empty: "لا يوجد شخص للطوارئ بعد." },
};
const PERMISSION_MESSAGES = {
  en: {
    ready: "Background medication notifications are set up.",
    notificationsDenied: "Notifications are disabled. Allow them in Android settings for reminders to appear.",
    exactAlarmDenied: "Exact alarms are disabled. Android may delay reminders until you allow Alarms & reminders.",
    error: "Could not enable background reminders. Check notification and Alarms & reminders settings.",
  },
  de: {
    ready: "Hintergrund-Erinnerungen für Medikamente sind eingerichtet.",
    notificationsDenied: "Benachrichtigungen sind deaktiviert. Erlaube sie in den Android-Einstellungen.",
    exactAlarmDenied: "Exakte Alarme sind deaktiviert. Android kann Erinnerungen verzögern, bis du „Alarme und Erinnerungen“ erlaubst.",
    error: "Hintergrund-Erinnerungen konnten nicht aktiviert werden. Prüfe Benachrichtigungen und „Alarme und Erinnerungen“.",
  },
  ar: {
    ready: "تم تفعيل تذكيرات الدواء في الخلفية.",
    notificationsDenied: "الإشعارات متوقفة. اسمح بها من إعدادات أندرويد لظهور التذكيرات.",
    exactAlarmDenied: "التنبيهات الدقيقة متوقفة. قد يؤخر أندرويد التذكيرات حتى تسمح بالتنبيهات والتذكيرات.",
    error: "تعذّر تفعيل التذكيرات في الخلفية. تحقق من إعدادات الإشعارات والتنبيهات الدقيقة.",
  },
};
const PERMISSION_INFO = {
  en: "Allow notifications and Alarms & reminders for medication and appointment reminders to work in the background.",
  de: "Erlaube Benachrichtigungen und „Alarme und Erinnerungen“ für Medikamenten- und Terminerinnerungen im Hintergrund.",
  ar: "اسمح بالإشعارات والتنبيهات الدقيقة لتعمل تذكيرات الدواء والمواعيد في الخلفية.",
};
const PERMISSION_LIMIT = {
  en: "Scheduled notifications can work while the app is closed, but Android may delay them in battery saver or if permissions are revoked.",
  de: "Geplante Benachrichtigungen funktionieren auch bei geschlossener App. Energiesparfunktionen oder entzogene Berechtigungen können sie dennoch verzögern oder verhindern.",
  ar: "تعمل الإشعارات المجدولة عند إغلاق التطبيق، لكن قد يؤخرها وضع توفير الطاقة أو إلغاء الأذونات.",
};
const LANGS = [["en", "EN"], ["de", "DE"], ["ar", "عربي"]];
Object.assign(T.en, {
  doctors: "Doctors", doctorName: "Doctor name", specialty: "Specialty", call: "Call",
  addDoctor: "Add doctor", appointments: "Appointments", upcoming: "Next appointment",
  past: "Past", appointmentTitle: "Appointment", appointmentDate: "Date",
  appointmentTime: "Time", appointmentPlace: "Place", appointmentNote: "Note",
  reminders: "Reminders", reminderDay: "1 day before", reminder2h: "2 hours before",
  reminder1h: "1 hour before", reminder30m: "30 minutes before", addAppointment: "Add appointment",
  noAppointments: "No upcoming appointments.", noDoctors: "No doctors yet.",
  missedCall: "Call an emergency contact"
});
Object.assign(T.de, {
  doctors: "Ärzte", doctorName: "Name des Arztes", specialty: "Fachgebiet", call: "Anrufen",
  addDoctor: "Arzt hinzufügen", appointments: "Termine", upcoming: "Nächster Termin",
  past: "Vergangene", appointmentTitle: "Termin", appointmentDate: "Datum",
  appointmentTime: "Uhrzeit", appointmentPlace: "Ort", appointmentNote: "Notiz",
  reminders: "Erinnerungen", reminderDay: "1 Tag vorher", reminder2h: "2 Stunden vorher",
  reminder1h: "1 Stunde vorher", reminder30m: "30 Minuten vorher", addAppointment: "Termin hinzufügen",
  noAppointments: "Keine anstehenden Termine.", noDoctors: "Noch keine Ärzte.",
  missedCall: "Notfallkontakt anrufen"
});
Object.assign(T.ar, {
  doctors: "الأطباء", doctorName: "اسم الطبيب", specialty: "الاختصاص", call: "اتصال",
  addDoctor: "إضافة طبيب", appointments: "المواعيد", upcoming: "الموعد القادم",
  past: "السابقة", appointmentTitle: "موعد", appointmentDate: "التاريخ",
  appointmentTime: "الوقت", appointmentPlace: "المكان", appointmentNote: "ملاحظة",
  reminders: "التذكير", reminderDay: "قبل يوم", reminder2h: "قبل ساعتين",
  reminder1h: "قبل ساعة", reminder30m: "قبل 30 دقيقة", addAppointment: "إضافة موعد",
  noAppointments: "لا توجد مواعيد قادمة.", noDoctors: "لا يوجد أطباء بعد.",
  missedCall: "الاتصال بشخص طوارئ"
});
for (const [lang, values] of Object.entries({
  en: {
    snooze10: "Remind me in 10 minutes", scheduleType: "Schedule", daily: "Every day",
    weekdays: "Specific weekdays", alternate: "Every other day", asneeded: "As needed",
    startDate: "Start date", endDate: "End date", bloodType: "Blood type",
    allergies: "Allergies", chronic: "Chronic conditions", emergencyCard: "Emergency card",
    emergencyCall: "Emergency 112", familyCall: "Call family", userPhoto: "User photo",
    removeUserPhoto: "Remove photo", adherence30: "30-day adherence",
  },
  de: {
    snooze10: "In 10 Minuten erinnern", scheduleType: "Plan", daily: "Jeden Tag",
    weekdays: "Bestimmte Wochentage", alternate: "Jeden zweiten Tag", asneeded: "Bei Bedarf",
    startDate: "Startdatum", endDate: "Enddatum", bloodType: "Blutgruppe",
    allergies: "Allergien", chronic: "Chronische Erkrankungen", emergencyCard: "Notfallkarte",
    emergencyCall: "Notruf 112", familyCall: "Familie anrufen", userPhoto: "Benutzerfoto",
    removeUserPhoto: "Foto entfernen", adherence30: "Einhaltung 30 Tage",
  },
  ar: {
    snooze10: "ذكّرني بعد 10 دقائق", scheduleType: "الجدول", daily: "كل يوم",
    weekdays: "أيام محددة من الأسبوع", alternate: "يوماً بعد يوم", asneeded: "عند الحاجة",
    startDate: "تاريخ البداية", endDate: "تاريخ النهاية", bloodType: "فصيلة الدم",
    allergies: "الحساسيات", chronic: "الأمراض المزمنة", emergencyCard: "بطاقة الطوارئ",
    emergencyCall: "اتصال الطوارئ 112", familyCall: "الاتصال بالأهل", userPhoto: "صورة المستخدم",
    removeUserPhoto: "حذف الصورة", adherence30: "نسبة الالتزام 30 يوماً",
  }
})) Object.assign(T[lang], values);
Object.assign(T.en, {
  disc: "MediCare needs notification permission for medication and appointment reminders. Emergency contacts and doctors are used only for calls you start. Contacts are selected through the Android picker and no contacts permission is needed.",
  permsInfo: "Allow notifications and Alarms & reminders for medication and appointment reminders to work in the background."
});
Object.assign(T.de, {
  disc: "MediCare benoetigt Benachrichtigungen fuer Medikamenten- und Terminerinnerungen. Notfallkontakte und Aerzte werden nur fuer Anrufe verwendet, die du selbst startest. Kontakte werden ueber die Android-Auswahl gewaehlt; es ist keine Kontaktberechtigung erforderlich.",
  permsInfo: "Erlaube Benachrichtigungen und „Alarme und Erinnerungen“ fuer Hintergrund-Erinnerungen."
});
Object.assign(T.ar, {
  disc: "يحتاج MediCare إلى الإشعارات لتذكيرات الدواء والمواعيد. تُستخدم جهات الطوارئ والأطباء فقط للمكالمات التي تبدأها بنفسك. يتم اختيار جهات الاتصال عبر أندرويد بدون إذن وصول إلى جهات الاتصال.",
  permsInfo: "اسمح بالإشعارات والتنبيهات الدقيقة لتعمل تذكيرات الدواء والمواعيد في الخلفية."
});
for (const lang of Object.values(T)) {
  delete lang.sms;
  delete lang.smsText;
  delete lang.lowSms;
}

/* ---------- storage (on-device) ---------- */
const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const hash = async (s) => { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("medicare:" + s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""); };
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const atTime = (hhmm, d = new Date()) => { const [h, m] = hhmm.split(":").map(Number); const x = new Date(d); x.setHours(h, m, 0, 0); return x; };
const uid = () => Math.random().toString(36).slice(2, 9);
const FOLLOW_UP = 30 * 60 * 1000;
const MEDICATION_CHANNEL_ID = "medicare-medication-reminders";
const APPOINTMENT_CHANNEL_ID = "medicare-appointment-reminders";
const perDay = (m) => (Number(m.perDose) || 1) * m.times.length;
const stockLeft = (m, log) => { if (m.stock === "" || m.stock == null) return null; const used = Object.entries(log).filter(([k, v]) => { const [d, id] = k.split("|"); return id === m.id && v.status === "taken" && d >= (m.stockDay || ""); }).length * (Number(m.perDose) || 1); return Math.max(0, Number(m.stock) - used); };
const daysLeftOf = (m, log) => { const l = stockLeft(m, log); return l == null ? null : Math.floor(l / perDay(m)); };
const medActive = (m, d = new Date()) => {
  if (m.schedule === "asneeded") return false;
  const key = dayKey(d);
  if (m.start && key < m.start) return false;
  if (m.end && key > m.end) return false;
  if (m.schedule === "weekdays" && !((m.weekdays || []).includes(d.getDay()))) return false;
  if (m.schedule === "alternate" && m.start) {
    const start = new Date(`${m.start}T12:00:00`);
    const days = Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(start.getFullYear(), start.getMonth(), start.getDate())) / 864e5);
    if (days % 2 !== 0) return false;
  }
  return true;
};
const medicationUnit = (m, t) => {
  const key = ({ tablet: "tabletsUnit", drops: "dropsUnit", ointment: "ointmentUnit", cream: "creamUnit", infusion: "infusionUnit", spray: "sprayUnit", injection: "injectionUnit" })[m.formType || "tablet"];
  return t[key] || t.pills;
};
for (const [lang, values] of Object.entries({
  en: {
    medicationType: "Form", dose: "Dose (e.g. 1 unit)", stock: "Stock remaining", perDose: "Units per intake", tablet: "Tablet", drops: "Drops", ointment: "Ointment",
    cream: "Cream", infusion: "Infusion", spray: "Spray", injection: "Injection",
    tabletsUnit: "tablets", dropsUnit: "drops", ointmentUnit: "applications",
    creamUnit: "applications", infusionUnit: "infusions", sprayUnit: "sprays",
    injectionUnit: "injections", unitsPerDose: "Units per dose", cancel: "Cancel",
    reminderAudioInfo: "Closed-app alerts use Android's notification sound (change it in Android notification settings); read-aloud works while the app is open.",
    doctorAddress: "Practice address", labTests: "Blood tests", addLabTest: "Add result",
    chooseTest: "Choose test", customTest: "Other test", resultValue: "Result",
    referenceMin: "Reference minimum", referenceMax: "Reference maximum",
    referenceRange: "Reference range", labNormal: "Within range", labLow: "Below range",
    labHigh: "Above range", labNote: "Reference ranges are indicative. Use the range on your lab report; this is not a diagnosis.",
    labEmpty: "No blood test results yet.", labPhoto: "Add report photo / camera",
    labDate: "Test date", removePhoto: "Remove photo", camera: "Camera", gallery: "Gallery",
    ringtone: "Choose medication ringtone", ringingInfo: "The ringtone repeats until you answer a dose reminder. Android silent mode and Do Not Disturb still apply.",
    textSize: "Text size", textSmall: "Small", textNormal: "Default", textLarge: "Large",
    showMenu: "Show sections", hideMenu: "Hide sections", ringtoneSet: "Medication ringtone saved.",
    ringtoneFailed: "Could not open the ringtone picker."
  },
  de: {
    medicationType: "Darreichungsform", dose: "Dosis (z. B. 1 Einheit)", stock: "Vorrat", perDose: "Einheiten pro Einnahme", tablet: "Tablette", drops: "Tropfen",
    ointment: "Salbe", cream: "Creme", infusion: "Infusion", spray: "Spray",
    injection: "Spritze", tabletsUnit: "Tabletten", dropsUnit: "Tropfen",
    ointmentUnit: "Anwendungen", creamUnit: "Anwendungen", infusionUnit: "Infusionen",
    sprayUnit: "Sprühstöße", injectionUnit: "Spritzen", unitsPerDose: "Einheiten pro Einnahme",
    cancel: "Abbrechen", doctorAddress: "Praxisadresse", labTests: "Blutuntersuchungen",
    reminderAudioInfo: "Bei geschlossener App ertönt der Android-Benachrichtigungston (in den Android-Benachrichtigungseinstellungen änderbar); Vorlesen funktioniert bei geöffneter App.",
    addLabTest: "Messwert hinzufügen", chooseTest: "Untersuchung wählen",
    customTest: "Andere Untersuchung", resultValue: "Messwert",
    referenceMin: "Referenzbereich von", referenceMax: "Referenzbereich bis",
    referenceRange: "Referenzbereich", labNormal: "Im Referenzbereich",
    labLow: "Unter dem Referenzbereich", labHigh: "Über dem Referenzbereich",
    labNote: "Referenzwerte sind Richtwerte. Maßgeblich ist der Bereich auf deinem Laborbefund; dies ist keine Diagnose.",
    labEmpty: "Noch keine Blutwerte gespeichert.", labPhoto: "Befund fotografieren / Foto hinzufügen",
    labDate: "Untersuchungsdatum", removePhoto: "Foto entfernen", camera: "Kamera", gallery: "Galerie",
    ringtone: "Medikamentenklingelton wählen", ringingInfo: "Der Klingelton wiederholt sich bis zur Antwort. Lautlosmodus und „Bitte nicht stören“ von Android gelten weiterhin.",
    textSize: "Textgröße", textSmall: "Klein", textNormal: "Standard", textLarge: "Groß",
    showMenu: "Bereiche anzeigen", hideMenu: "Bereiche ausblenden", ringtoneSet: "Medikamentenklingelton gespeichert.",
    ringtoneFailed: "Klingeltonauswahl konnte nicht geöffnet werden."
  },
  ar: {
    medicationType: "الشكل الدوائي", dose: "الجرعة (مثال: وحدة واحدة)", stock: "الكمية المتبقية", perDose: "الوحدات لكل جرعة", tablet: "قرص", drops: "قطرات", ointment: "مرهم",
    cream: "كريم", infusion: "تسريب", spray: "بخاخ", injection: "حقنة",
    tabletsUnit: "أقراص", dropsUnit: "قطرات", ointmentUnit: "مرات استخدام",
    creamUnit: "مرات استخدام", infusionUnit: "تسريبات", sprayUnit: "بخات",
    injectionUnit: "حقن", unitsPerDose: "الوحدات لكل جرعة", cancel: "إلغاء",
    reminderAudioInfo: "يستخدم صوت إشعار أندرويد عند إغلاق التطبيق ويمكن تغييره من إعدادات الإشعارات؛ وتعمل القراءة الصوتية عندما يكون التطبيق مفتوحاً.",
    doctorAddress: "عنوان العيادة", labTests: "فحوصات الدم", addLabTest: "إضافة نتيجة",
    chooseTest: "اختر الفحص", customTest: "فحص آخر", resultValue: "النتيجة",
    referenceMin: "الحد الأدنى المرجعي", referenceMax: "الحد الأعلى المرجعي",
    referenceRange: "النطاق المرجعي", labNormal: "ضمن النطاق", labLow: "أقل من النطاق",
    labHigh: "أعلى من النطاق", labNote: "النطاقات إرشادية. استخدم النطاق الموجود في تقرير المختبر؛ هذه ليست تشخيصاً.",
    labEmpty: "لا توجد نتائج فحوصات دم بعد.", labPhoto: "تصوير التقرير / إضافة صورة",
    labDate: "تاريخ الفحص", removePhoto: "حذف الصورة", camera: "الكاميرا", gallery: "المعرض",
    ringtone: "اختيار نغمة تذكير الدواء", ringingInfo: "تتكرر النغمة حتى الرد على التذكير. يظل الوضع الصامت وعدم الإزعاج في أندرويد فعالين.",
    textSize: "حجم النص", textSmall: "صغير", textNormal: "افتراضي", textLarge: "كبير",
    showMenu: "إظهار الأقسام", hideMenu: "إخفاء الأقسام", ringtoneSet: "تم حفظ نغمة تذكير الدواء.",
    ringtoneFailed: "تعذر فتح اختيار النغمة."
  }
})) Object.assign(T[lang], values);

const LAB_TESTS = [
  { id: "glucose", names: { en: "Glucose (fasting)", de: "Glukose (nüchtern)", ar: "سكر الدم (صائم)" }, unit: "mg/dL", min: 70, max: 99 },
  { id: "hba1c", names: { en: "HbA1c", de: "HbA1c", ar: "السكر التراكمي HbA1c" }, unit: "%", min: 4, max: 5.6 },
  { id: "hemoglobin", names: { en: "Hemoglobin", de: "Hämoglobin", ar: "الهيموغلوبين" }, unit: "g/dL", min: 12, max: 17.5 },
  { id: "leukocytes", names: { en: "Leukocytes", de: "Leukozyten", ar: "كريات الدم البيضاء" }, unit: "10⁹/L", min: 4, max: 10 },
  { id: "platelets", names: { en: "Platelets", de: "Thrombozyten", ar: "الصفائح الدموية" }, unit: "10⁹/L", min: 150, max: 400 },
  { id: "creatinine", names: { en: "Creatinine", de: "Kreatinin", ar: "الكرياتينين" }, unit: "mg/dL", min: 0.6, max: 1.3 },
  { id: "cholesterol", names: { en: "Total cholesterol", de: "Gesamtcholesterin", ar: "الكوليسترول الكلي" }, unit: "mg/dL", min: 0, max: 199 },
  { id: "tsh", names: { en: "TSH", de: "TSH", ar: "الهرمون المنبه للدرقية TSH" }, unit: "mIU/L", min: 0.4, max: 4 }
];
const labStatus = (value, min, max) => {
  if (!Number.isFinite(Number(value)) || !Number.isFinite(Number(min)) || !Number.isFinite(Number(max))) return "unknown";
  return Number(value) < Number(min) ? "low" : Number(value) > Number(max) ? "high" : "normal";
};

/* ---------- native adapter (no-ops in a normal browser) ---------- */
const P = () => window.Capacitor?.Plugins || {};
const N = {
  async permissions() {
    const p = P();
    const notifications = await p.LocalNotifications?.requestPermissions();
    let exactAlarm = await p.LocalNotifications?.checkExactNotificationSetting();
    if (p.LocalNotifications && exactAlarm?.exact_alarm !== "granted") {
      exactAlarm = await p.LocalNotifications.changeExactNotificationSetting();
    }
    exactAlarm = await p.LocalNotifications?.checkExactNotificationSetting() || exactAlarm;
    return {
      notifications: notifications?.display || "unavailable",
      exactAlarm: exactAlarm?.exact_alarm || "unavailable",
    };
  },
  // Local medication notifications; they remain scheduled when the app is closed.
  async schedule(meds, lang, contacts = [], who = "", log = {}) {
    const plugins = P(), L = plugins.LocalNotifications, ringing = [];
    if (!L && !plugins.MedicationAlarm) return;
    const list = [];
    for (let d = 0; d < 7; d++) for (const m of meds) {
      const day = new Date(Date.now() + d * 864e5);
      if (!medActive(m, day)) continue;
      for (const t of m.times) {
      const day = new Date(Date.now() + d * 864e5), base = atTime(t, day).getTime(), key = `${dayKey(day)}|${m.id}|${t}`, st = log[key]?.status;
      if (st === "taken" || st === "missed") continue;
      const snoozeUntil = Number(log[key]?.snoozeUntil) || 0;
      if (snoozeUntil > Date.now()) ringing.push({ id: `${key}#snooze`, at: snoozeUntil, title: m.name, text: T[lang].took });
      else [0, FOLLOW_UP].forEach((off) => { if (base + off > Date.now()) ringing.push({ id: `${key}#${off}`, at: base + off, title: m.name, text: T[lang].took }); });
      [0, FOLLOW_UP].forEach((off) => { if (base + off > Date.now()) list.push({ id: (Math.floor((base + off) / 6e4) % 1e6) * 1000 + (parseInt(m.id, 36) % 1000), title: m.name, body: T[lang].took, channelId: MEDICATION_CHANNEL_ID, schedule: { at: new Date(base + off), allowWhileIdle: true }, actionTypeId: "DOSE", extra: { medId: m.id, time: t, day: dayKey(day) } }); });
      }
    }
    if (L) {
      const channelName = lang === "de" ? "Medikamentenerinnerungen" : lang === "ar" ? "تذكيرات الدواء" : "Medication reminders";
      await L.createChannel({ id: MEDICATION_CHANNEL_ID, name: channelName, description: "Dose reminders and follow-ups", importance: 4, vibration: true });
      await L.registerActionTypes({ types: [{ id: "DOSE", actions: [{ id: "yes", title: T[lang].yes }, { id: "no", title: T[lang].no }] }] });
      const pend = await L.getPending();
      const medPending = pend.notifications.filter((n) => n.extra?.appointmentId == null);
      if (medPending.length) await L.cancel({ notifications: medPending });
      if (list.length) await L.schedule({ notifications: list.slice(0, 200) });
    }
    if (plugins.MedicationAlarm) await plugins.MedicationAlarm.schedule({ alarms: ringing });
  },
  async stopRinging(id) {
    if (P().MedicationAlarm?.stopRinging) await P().MedicationAlarm.stopRinging({ id });
  },
  async scheduleAppointments(appointments, lang) {
    const L = P().LocalNotifications; if (!L) return;
    await L.createChannel({ id: APPOINTMENT_CHANNEL_ID, name: lang === "ar" ? "تذكيرات المواعيد" : lang === "de" ? "Terminerinnerungen" : "Appointment reminders", importance: 4, vibration: true });
    const pend = await L.getPending();
    const apPending = pend.notifications.filter((n) => n.extra?.appointmentId != null);
    if (apPending.length) await L.cancel({ notifications: apPending });
    const list = [];
    for (const a of appointments) {
      const at = new Date(`${a.date}T${a.time}:00`).getTime();
      for (const minutes of (a.reminders?.length ? a.reminders : [1440, 60])) {
        const remindAt = at - Number(minutes) * 60 * 1000;
        if (remindAt <= Date.now()) continue;
        const body = `${a.doctor || T[lang].appointmentTitle}${a.specialty ? " · " + a.specialty : ""}${a.place ? " · " + a.place : ""}`;
        list.push({ id: (parseInt(a.id, 36) || 1) * 100 + (Number(minutes) || 30), title: T[lang].appointmentTitle, body, channelId: APPOINTMENT_CHANNEL_ID, schedule: { at: new Date(remindAt), allowWhileIdle: true }, extra: { appointmentId: a.id } });
      }
    }
    if (list.length) await L.schedule({ notifications: list.slice(0, 200) });
  },
  async snooze(m, t, lang) {
    const L = P().LocalNotifications; if (!L) return;
    await L.schedule({ notifications: [{ id: (parseInt(m.id, 36) || 1) * 1000 + 17, title: m.name, body: T[lang].took, channelId: MEDICATION_CHANNEL_ID, schedule: { at: new Date(Date.now() + 10 * 60 * 1000), allowWhileIdle: true }, actionTypeId: "DOSE", extra: { medId: m.id, time: t, day: dayKey() } }] });
  },
  // Android: system phone-number picker via the Android picker; no contacts permission.
  async pickContact() {
    try {
      if (P().PhonePicker?.pickPhone) { const r = await P().PhonePicker.pickPhone(); return r?.phone ? { name: r.name || "", phone: r.phone } : null; }
      if (navigator.contacts?.select) { const [c] = await navigator.contacts.select(["name", "tel"], { multiple: false }); return c?.tel?.[0] ? { name: c.name?.[0] || "", phone: c.tel[0] } : null; }
      return { error: "unsupported" };
    } catch (e) { return { error: String(e?.message || e) }; }
  },
};

/* ---------- photo (stored on the phone as a small JPEG) ---------- */
const loadImg = (src) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
const toThumb = (file) => new Promise((res) => { const r = new FileReader(); r.onload = async () => { const im = await loadImg(r.result); if (!im) return res(""); const k = Math.min(1, 480 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = im.width * k; c.height = im.height * k; c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", 0.72)); }; r.readAsDataURL(file); });
function PhotoPicker({ t, onPhoto }) {
  const camera = useRef(null), gallery = useRef(null);
  const take = async (e) => {
    const file = e.target.files?.[0];
    if (file) onPhoto(await toThumb(file));
    e.target.value = "";
  };
  return <div className="row photo-picker">
    <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={take} />
    <input ref={gallery} type="file" accept="image/*" hidden onChange={take} />
    <button className="btn alt sm" onClick={() => camera.current?.click()}>{t.camera}</button>
    <button className="btn alt sm" onClick={() => gallery.current?.click()}>{t.gallery}</button>
  </div>;
}

/* ---------- export: medication table → canvas pages → PDF (no library, Arabic-safe) ---------- */
async function drawReport(t, lang, user, meds, log, vitals = [], doctors = [], appointments = []) {
  const W = 1240, H = 1754, M = 60, CW = W - 2 * M, rtl = lang === "ar", FONT = '"Atkinson Hyperlegible","Segoe UI",Arial,sans-serif';
  const pages = []; let x, y;
  const np = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.direction = rtl ? "rtl" : "ltr"; pages.push(c); y = M; };
  const px = (cx, w) => (rtl ? W - M - cx - w : M + cx);
  const tx = (s, cx, w, yy, o = {}) => { x.font = `${o.bold ? "700 " : ""}${o.size || 26}px ${FONT}`; x.fillStyle = o.color || "#081F2B"; x.textAlign = o.center ? "center" : rtl ? "right" : "left"; const X = o.center ? px(cx, w) + w / 2 : rtl ? px(cx, w) + w - 10 : px(cx, w) + 10; x.fillText(String(s), X, yy, w - 20); };
  const box = (cx, w, yy, h, fill) => { x.fillStyle = fill; x.beginPath(); x.roundRect(px(cx, w), yy, w, h, 12); x.fill(); };
  const imgs = {}; for (const m of meds) if (m.img) imgs[m.id] = await loadImg(m.img);
  np(); box(0, CW, y, 110, "#081F2B");
  tx("MediCare · " + t.plan, 0, CW, y + 52, { size: 38, bold: true, color: "#fff" });
  tx("\u2068" + (user.person || user.name) + "\u2069 · \u2068" + new Date().toLocaleDateString(lang === "ar" ? "ar" : lang) + "\u2069", 0, CW, y + 90, { size: 26, color: "#9FC3D0" });
  y += 140;
  const C = [[0, 100], [100, 250], [350, 200], [550, 230], [780, 120], [900, 220]];
  ["", t.medName, t.dose.split("(")[0].trim(), t.time, t.perDay, t.left].forEach((h, i) => tx(h, C[i][0], C[i][1], y + 20, { size: 22, color: "#5B7684", bold: true })); y += 36;
  for (const m of meds) {
    if (y + 110 > H - M) np();
    box(0, CW, y, 100, "#EAF2F4");
    const im = imgs[m.id]; if (im) { const k = Math.min(80 / im.width, 80 / im.height); x.drawImage(im, px(10, 80) + (80 - im.width * k) / 2, y + 10 + (80 - im.height * k) / 2, im.width * k, im.height * k); }
    const l = stockLeft(m, log), d = daysLeftOf(m, log), low = d != null && d <= 3;
    tx(m.name, 100, 250, y + (m.note ? 42 : 60), { bold: true, size: 28 }); if (m.note) tx(m.note, 100, 250, y + 82, { size: 20, color: "#5B7684" });
    tx(`${m.dose || ""}${m.formType ? " · " + (t[m.formType] || "") : ""}${(Number(m.perDose) || 1) > 1 ? ` ×${m.perDose}` : ""}`, 350, 200, y + 60);
    tx(m.times.join("  "), 550, 230, y + 60);
    tx(`${perDay(m)} ${medicationUnit(m, t)}`, 780, 120, y + 60, { bold: true, size: 22 });
    tx(l == null ? "–" : `${l} ${medicationUnit(m, t)} (${d} ${t.daysLeft})`, 900, 220, y + 60, { color: low ? "#F0584B" : "#081F2B", bold: low, size: 24 });
    y += 110;
  }
  if (y + 150 > H - M) np(); y += 30;
  tx(t.adherence30, 0, CW, y + 30, { size: 32, bold: true }); y += 56;
  let expected = 0, taken = 0;
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5);
    for (const m of meds) if (medActive(m, d)) for (const tm of m.times) {
      expected++;
      if (log[`${dayKey(d)}|${m.id}|${tm}`]?.status === "taken") taken++;
    }
  }
  const adherence = expected ? Math.round(taken * 100 / expected) : 100;
  box(0, CW, y, 80, "#EAF2F4");
  tx(`${adherence}%`, 0, CW, y + 55, { size: 44, bold: true, center: true, color: adherence >= 80 ? "#12C7A0" : "#F0584B" }); y += 110;
  if (doctors.length) {
    if (y + 140 > H - M) np(); y += 30; tx(t.doctors, 0, CW, y + 30, { size: 32, bold: true }); y += 56;
    for (const d of doctors.slice(0, 20)) { if (y + 54 > H - M) np(); box(0, CW, y, 48, "#EAF2F4"); tx(`${d.name}${d.specialty ? " · " + d.specialty : ""} · ${d.phone}`, 0, CW, y + 33, { size: 24 }); y += 54; }
  }
  if (appointments.length) {
    if (y + 140 > H - M) np(); y += 30; tx(t.appointments, 0, CW, y + 30, { size: 32, bold: true }); y += 56;
    for (const a of appointments.slice(0, 30)) { if (y + 54 > H - M) np(); box(0, CW, y, 48, "#EAF2F4"); tx(`${a.date} ${a.time} · ${a.doctor || ""}${a.place ? " · " + a.place : ""}`, 0, CW, y + 33, { size: 24 }); y += 54; }
  }
  if (y + 200 > H - M) np(); y += 30;
  tx(t.week, 0, CW, y + 30, { size: 32, bold: true }); y += 56;
  const days = Array.from({ length: 7 }, (_, i) => new Date(Date.now() - (6 - i) * 864e5));
  days.forEach((d, i) => tx(d.toLocaleDateString(lang === "ar" ? "ar" : lang, { weekday: "short" }) + " " + d.getDate(), 335 + i * 90, 80, y + 20, { size: 20, color: "#5B7684", bold: true, center: true })); y += 36;
  const sym = { taken: "✓", missed: "✕", asked: "?" }, col = { taken: "#12C7A0", missed: "#F0584B", asked: "#FFB547" };
  for (const m of meds) for (const tm of m.times) {
    if (y + 70 > H - M) np();
    tx(`${m.name} ${tm}`, 0, 330, y + 40, { size: 24, bold: true });
    let n = 0;
    days.forEach((d, i) => { const st = log[`${dayKey(d)}|${m.id}|${tm}`]?.status; if (st === "taken") n++; box(335 + i * 90, 80, y, 56, col[st] || "#E3EDF0"); tx(sym[st] || "·", 335 + i * 90, 80, y + 38, { size: 30, bold: true, center: true, color: st ? "#fff" : "#5B7684" }); });
    tx(`${n}/7`, 970, 150, y + 40, { bold: true, size: 28 });
    y += 66;
  }
  if (vitals.length) {
    if (y + 160 > H - M) np(); y += 30; tx(t.vitals, 0, CW, y + 30, { size: 32, bold: true }); y += 56;
    const U = { bp: "mmHg", sugar: "mg/dL", pulse: "bpm" };
    for (const v of vitals.slice(0, 30)) { if (y + 56 > H - M) np(); box(0, CW, y, 48, "#EAF2F4"); tx(new Date(v.ts).toLocaleString(lang === "ar" ? "ar" : lang), 0, 420, y + 33, { size: 22 }); tx(t[v.ty], 420, 300, y + 33, { size: 24, bold: true }); tx((v.ty === "bp" ? `${v.a}/${v.b}` : v.a) + " " + U[v.ty], 720, 400, y + 33, { size: 24 }); y += 54; }
  }
  return pages;
}
const makePdf = (pages) => {
  const enc = new TextEncoder(), parts = [], xr = []; let off = 0;
  const push = (b) => { b = typeof b === "string" ? enc.encode(b) : b; parts.push(b); off += b.length; };
  const jp = pages.map((c) => Uint8Array.from(atob(c.toDataURL("image/jpeg", 0.85).split(",")[1]), (ch) => ch.charCodeAt(0)));
  const n = pages.length, o = (id, body) => { xr[id] = off; push(`${id} 0 obj\n`); push(body); push("\nendobj\n"); };
  push("%PDF-1.4\n");
  o(1, "<< /Type /Catalog /Pages 2 0 R >>");
  o(2, `<< /Type /Pages /Count ${n} /Kids [${pages.map((_, i) => `${3 + 3 * i} 0 R`).join(" ")}] >>`);
  jp.forEach((b, i) => {
    const q = 3 + 3 * i, cs = "q 595 0 0 842 0 0 cm /Im0 Do Q";
    o(q, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${q + 2} 0 R >> >> /Contents ${q + 1} 0 R >>`);
    o(q + 1, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
    xr[q + 2] = off; push(`${q + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pages[i].width} /Height ${pages[i].height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${b.length} >>\nstream\n`); push(b); push("\nendstream\nendobj\n");
  });
  const sx = off, tot = 3 * n + 3; push(`xref\n0 ${tot}\n0000000000 65535 f \n`);
  for (let i = 1; i < tot; i++) push(String(xr[i]).padStart(10, "0") + " 00000 n \n");
  push(`trailer\n<< /Size ${tot} /Root 1 0 R >>\nstartxref\n${sx}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
};
async function sharePdf(blob, name, title) {
  const pl = window.Capacitor?.Plugins || {};
  if (pl.Filesystem && pl.Share) { // Android: cache file → share sheet (WhatsApp, Drive, Print…)
    try { const u = new Uint8Array(await blob.arrayBuffer()); let b = ""; for (let i = 0; i < u.length; i += 8192) b += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
      const r = await pl.Filesystem.writeFile({ path: name, data: btoa(b), directory: "CACHE" }); await pl.Share.share({ title, files: [r.uri] }); return; } catch (e) { console.warn(e); }
  }
  const f = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title }); return; } catch {} }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
}
const adherence30 = (meds, log) => {
  let expected = 0, taken = 0;
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5);
    for (const m of meds) if (medActive(m, d)) for (const tm of m.times) {
      expected++;
      if (log[`${dayKey(d)}|${m.id}|${tm}`]?.status === "taken") taken++;
    }
  }
  return expected ? Math.round(taken * 100 / expected) : 100;
};
const waText = (t, user, meds, log, doctors = [], appointments = []) => `💊 ${t.plan} – ${user.person || user.name}\n${t.adherence30}: ${adherence30(meds, log)}%\n` + meds.map((m) => { const l = stockLeft(m, log), unit = medicationUnit(m, t); return `• ${m.name}${m.dose ? ` (${m.dose})` : ""}${m.note ? ` – ${m.note}` : ""}: ${m.times.join(", ") || t.asneeded} · ${perDay(m)} ${unit} ${t.perDay}${l != null ? ` · ${l} ${unit}` : ""}`; }).join("\n") + (doctors.length ? `\n\n${t.doctors}: ` + doctors.map((d) => `${d.name}${d.specialty ? " · " + d.specialty : ""}`).join(", ") : "") + (appointments.length ? `\n\n${t.appointments}: ` + appointments.map((a) => `${a.date} ${a.time} · ${a.doctor || ""}${a.specialty ? " · " + a.specialty : ""}`).join("; ") : "");

const SPEECH = { en: "en-US", de: "de-DE", ar: "ar-SA" };
const speak = (text, lang) => { try { const tts = P().TextToSpeech; if (tts) { tts.speak({ text, lang: SPEECH[lang], rate: 0.9 }); return; } const u = new SpeechSynthesisUtterance(text); u.lang = SPEECH[lang]; u.rate = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {} };
const doExport = async (kind, t, lang, user, meds, log, vitals, doctors = [], appointments = []) => { const blob = makePdf(await drawReport(t, lang, user, meds, log, vitals, doctors, appointments)); if (kind === "print" && !window.Capacitor?.isNativePlatform?.()) { const w = window.open(URL.createObjectURL(blob)); if (w) w.onload = () => w.print(); } else await sharePdf(blob, `medicare-${dayKey()}.pdf`, t.plan); };

/* ---------- dose engine: ask, follow up after 30 minutes, then mark missed ---------- */
function useEngine(user, meds, contacts, log, setLog, lang) {
  const [ask, setAsk] = useState(null), askRef = useRef(null); askRef.current = ask;
  const ref = useRef({ meds, contacts, log, lang, user }); ref.current = { meds, contacts, log, lang, user };
  const upd = useCallback((key, patch) => setLog((l) => { const n = { ...l, [key]: { ...l[key], ...patch } }; save("log:" + ref.current.user.id, n); return n; }), [setLog]);

  const tick = useCallback(() => {
    const { meds, log } = ref.current; const now = Date.now(); const day = dayKey();
    for (const m of meds) {
      if (!medActive(m)) continue;
      for (const t of m.times) {
      const key = `${day}|${m.id}|${t}`, due = atTime(t).getTime(), e = log[key];
      if (now < due || e?.status === "taken" || e?.status === "missed") continue;
      if (e?.snoozeUntil && now < e.snoozeUntil) continue;
      if (!e) { if (askRef.current && askRef.current.key !== key) continue; upd(key, { status: "asked", asks: 1, last: now }); setAsk({ key, m, t }); return; }
      if (now - e.last >= FOLLOW_UP) {
        if (e.asks < 2) { if (askRef.current && askRef.current.key !== key) continue; upd(key, { asks: 2, last: now }); setAsk({ key, m, t }); return; }
        upd(key, { status: "missed", sms: now }); if (askRef.current?.key === key) setAsk(null);
      }
      }
    }
  }, [upd]);

  useEffect(() => { tick(); const i = setInterval(tick, 15000); const v = () => document.visibilityState === "visible" && tick(); document.addEventListener("visibilitychange", v);
    const l = P().LocalNotifications?.addListener?.("localNotificationActionPerformed", (ev) => {
      const x = ev.notification.extra; if (!x || x.appointmentId) return;
      const key = `${x.day}|${x.medId}|${x.time}`;
      N.stopRinging(key).catch((e) => console.warn("Could not stop medication ringtone", e));
      if (ev.actionId === "yes") upd(key, { status: "taken" }); else tick();
    });
    return () => { clearInterval(i); document.removeEventListener("visibilitychange", v); l?.then?.((h) => h.remove()); }; }, [tick, upd]);

  const answer = (yes) => { N.stopRinging(ask.key).catch((e) => console.warn("Could not stop medication ringtone", e)); if (yes) upd(ask.key, { status: "taken", at: Date.now() }); else upd(ask.key, { last: Date.now() }); setAsk(null); };
  const snooze = () => { if (!ask) return; N.stopRinging(ask.key).catch((e) => console.warn("Could not stop medication ringtone", e)); upd(ask.key, { status: "asked", snoozeUntil: Date.now() + 10 * 60 * 1000, last: Date.now() }); N.snooze(ask.m, ask.t, lang); setAsk(null); };
  return { ask, answer, snooze, upd };
}

/* ---------- logo ---------- */
const Logo = ({ size = 72 }) => (
  <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
    <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#12C7A0" /><stop offset="1" stopColor="#0B5FA5" /></linearGradient></defs>
    <rect width="512" height="512" rx="120" fill="#081F2B" />
    <circle cx="256" cy="256" r="170" fill="none" stroke="url(#lg)" strokeWidth="26" />
    <g transform="rotate(-40 256 256)"><rect x="176" y="206" width="160" height="100" rx="50" fill="url(#lg)" /><path d="M256 206h34a50 50 0 0 1 0 100h-34z" fill="#F5FBFA" /></g>
    <path d="M150 256h40l22-44 34 88 24-44h92" fill="none" stroke="#F5FBFA" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" opacity=".0" />
  </svg>
);

/* ---------- UI ---------- */
const css = `
.mc{--ink:#081F2B;--ink2:#12384A;--mint:#12C7A0;--blue:#0B5FA5;--amber:#FFB547;--red:#F0584B;--bg:#EAF2F4;--card:#fff;--mut:#5B7684;--text-scale:1;
font-family:"Atkinson Hyperlegible","Segoe UI",system-ui,sans-serif;background:var(--bg);color:var(--ink);min-height:100vh;max-width:760px;margin:0 auto;padding:0;font-size:calc(18px * var(--text-scale))}
.mc.text-small{--text-scale:.9}.mc.text-large{--text-scale:1.15}
.mc *{box-sizing:border-box}.mc button{font:inherit;cursor:pointer;border:0}
.mc input,.mc textarea{font:inherit;width:100%;padding:14px 16px;border-radius:14px;border:2px solid #CFE0E5;background:#fff;color:var(--ink)}
.mc input:focus,.mc textarea:focus,.mc button:focus-visible{outline:3px solid var(--blue);outline-offset:2px}
.hd{background:linear-gradient(150deg,var(--ink),var(--ink2));color:#fff;padding:calc(22px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px))) 20px 26px;border-radius:0 0 32px 32px;display:flex;align-items:center;gap:14px}
.hd h1{margin:0;font-size:calc(26px * var(--text-scale));letter-spacing:.2px}.hd p{margin:2px 0 0;color:#9FC3D0;font-size:calc(15px * var(--text-scale))}
.bx{padding:18px}.card{background:var(--card);border-radius:22px;padding:16px;margin-bottom:14px;box-shadow:0 1px 0 #D6E4E8}
.row{display:flex;gap:10px;align-items:center}.sp{flex:1}.col{display:flex;flex-direction:column;gap:10px}
.btn{background:linear-gradient(135deg,var(--mint),var(--blue));color:#fff;padding:15px 20px;border-radius:16px;font-weight:700;width:100%}
.btn.alt{background:#fff;color:var(--ink);border:2px solid #CFE0E5}.btn.red{background:var(--red)}.btn.sm{width:auto;padding:10px 14px;font-size:15px}
.lnk{background:none;color:var(--blue);font-weight:700;padding:10px;width:100%}
.dose{display:flex;align-items:center;gap:14px;border-radius:20px;padding:14px 16px;margin-bottom:10px;border:2px solid transparent;background:#fff}
.dose .tm{font-size:24px;font-weight:700;font-variant-numeric:tabular-nums;min-width:70px}
.dose.taken{background:#DDF8EE;border-color:var(--mint)}.dose.missed{background:#FDE3E0;border-color:var(--red)}.dose.asked{background:#FFF1D6;border-color:var(--amber)}
.tag{font-size:14px;font-weight:700;padding:5px 10px;border-radius:99px;background:#E3EDF0}
.taken .tag{background:var(--mint);color:#04372B}.missed .tag{background:var(--red);color:#fff}.asked .tag{background:var(--amber);color:#4A3000}
.nav{position:sticky;top:var(--safe-area-inset-top, env(safe-area-inset-top, 0px));width:100%;max-width:760px;margin:0 auto;background:#fff;border-block:1px solid #D6E4E8;padding:6px;z-index:4}
.nav-toggle{width:100%;display:flex;justify-content:space-between;align-items:center;background:#fff;color:var(--ink);font-size:calc(15px * var(--text-scale));font-weight:700;padding:8px 12px;border-radius:12px}
.nav-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(72px,1fr));gap:4px;padding-top:5px}
.nav-options button{min-width:0;background:none;padding:8px 3px;color:var(--mut);font-size:calc(11px * var(--text-scale));font-weight:700;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;overflow-wrap:anywhere}
.nav-options button.on{color:var(--blue);background:#E4F1F7}
.lang{display:flex;gap:6px;flex-wrap:wrap}.lang button{padding:8px 12px;border-radius:99px;background:#fff;color:var(--ink);font-weight:700;font-size:calc(14px * var(--text-scale));border:2px solid #CFE0E5}.lang button.on{background:var(--ink);color:#fff;border-color:var(--ink)}
.mod{position:fixed;inset:0;background:rgba(8,31,43,.72);display:flex;align-items:flex-end;justify-content:center;z-index:9}
.mod>div{background:#fff;width:100%;max-width:520px;border-radius:32px 32px 0 0;padding:28px 22px calc(28px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));text-align:center}
.mod h2{margin:8px 0 4px;font-size:calc(28px * var(--text-scale))}.mod .big{font-size:calc(40px * var(--text-scale));font-weight:700}
.chip{display:inline-block;background:#E4F1F7;border-radius:99px;padding:4px 10px;margin:2px;font-size:calc(15px * var(--text-scale));font-weight:700}
.wk{overflow-x:auto;padding-bottom:6px}.wk table{border-collapse:separate;border-spacing:5px;width:100%;min-width:430px}.wk th{font-size:13px;color:var(--mut);font-weight:700;padding:2px 0}.wk th.td{color:var(--blue)}.wk td.nm{font-weight:700;font-size:15px;text-align:start;min-width:96px}.wk td.nm small{display:block;color:var(--mut);font-weight:400}
.cl{height:38px;min-width:38px;border-radius:12px;display:grid;place-items:center;font-weight:700;font-size:calc(18px * var(--text-scale));background:#E3EDF0;color:var(--mut)}.cl.taken{background:var(--mint);color:#04372B}.cl.missed{background:var(--red);color:#fff}.cl.asked{background:var(--amber);color:#4A3000}
.lg{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.ph{width:48px;height:48px;border-radius:12px;object-fit:cover;flex:none}.ph.big{width:96px;height:96px}.mod .ph{width:140px;height:140px;border-radius:20px}.mc button:disabled{opacity:.6}.err{color:var(--red);font-weight:700}.mut{color:var(--mut);font-size:15px}
.editor{position:fixed;inset:0;z-index:5;overflow-y:auto;overscroll-behavior:contain;background:var(--bg);padding:calc(18px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px))) 20px calc(110px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));width:100%;max-width:760px;margin:0 auto}
.editor h2{margin:0 0 8px;font-size:calc(26px * var(--text-scale))}
.lab-status{display:inline-block;padding:6px 10px;border-radius:99px;background:#DDF8EE;color:#04372B;font-weight:700;font-size:calc(14px * var(--text-scale))}
.lab-status.low,.lab-status.high{background:#FDE3E0;color:#8F2018}
.med-type{width:100%;padding:14px;border-radius:14px;border:2px solid #CFE0E5;background:#fff;font:inherit;color:var(--ink)}
.photo-picker{flex-wrap:wrap}
.mut{font-size:calc(15px * var(--text-scale))}
.tag{font-size:calc(14px * var(--text-scale))}
.dose .tm{font-size:calc(24px * var(--text-scale))}
.btn.sm{font-size:calc(15px * var(--text-scale))}
.checkrow label{font-size:calc(14px * var(--text-scale))}
.callbtn{font-size:calc(18px * var(--text-scale))}
.callbtn{display:flex;flex-direction:column;align-items:center;text-decoration:none;color:#fff;background:var(--red);border-radius:12px;padding:8px 10px;font-size:18px}.callbtn span{font-size:11px;max-width:70px;overflow:hidden;text-overflow:ellipsis}.checkrow{display:flex;flex-wrap:wrap;gap:8px}.checkrow label{display:flex;align-items:center;gap:6px;background:#E4F1F7;border-radius:99px;padding:8px 10px;font-size:14px}.checkrow input{width:18px;height:18px;padding:0}
`;
const IC = {
  vitals: "M3 12h4l3-8 4 16 3-8h4",
  week: "M4 20V10M10 20V4M16 20v-8M22 20H2",
  today: "M3 5h18v16H3zM3 10h18M8 3v4M16 3v4",
  meds: "M10.5 20.5l-7-7a4.9 4.9 0 017-7l7 7a4.9 4.9 0 01-7 7zM8.5 8.5l7 7",
  appointments: "M3 5h18v16H3zM3 10h18M8 3v4M16 3v4",
  emergency: "M12 2v20M2 12h20M12 2l3 3M12 2l-3 3",
  people: "M16 11a4 4 0 10-8 0 4 4 0 008 0zM4 21a8 8 0 0116 0",
  settings: "M12 15a3 3 0 100-6 3 3 0 000 6zM19 12l2-1-2-4-2 1-2-1-1-2h-4l-1 2-2 1-2-1-2 4 2 1v2l-2 1 2 4 2-1 2 1 1 2h4l1-2 2-1 2 1 2-4-2-1z"
};
const Ico = ({ d }) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;

function Auth({ t, onAuth }) {
  const [mode, setMode] = useState(load("users", []).length ? "login" : "signup");
  const [name, setName] = useState(""), [pass, setPass] = useState(""), [err, setErr] = useState("");
  const go = async () => {
    const users = load("users", []), h = await hash(pass);
    if (mode === "signup") { if (!name.trim() || pass.length < 4) return; const u = { id: uid(), name: name.trim(), h, person: "", age: "", notes: "", bloodType: "", allergies: "", chronic: "", img: "" }; save("users", [...users, u]); onAuth(u); }
    else { const u = users.find((x) => x.name.toLowerCase() === name.trim().toLowerCase() && x.h === h); u ? onAuth(u) : setErr(t.wrong); }
  };
  return (<div className="bx col" style={{ paddingTop: "calc(56px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px)))" }}>
    <div style={{ textAlign: "center" }}><Logo size={96} /><h1 style={{ margin: "12px 0 0" }}>{t.app}</h1><p className="mut">{t.sub}</p></div>
    <input placeholder={t.name} value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" />
    <input placeholder={t.pass} type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" />
    {err && <div className="err">{err}</div>}
    <button className="btn" onClick={go}>{mode === "signup" ? t.signup : t.login}</button>
    <button className="lnk" onClick={() => { setMode(mode === "signup" ? "login" : "signup"); setErr(""); }}>{mode === "signup" ? t.have : t.new}</button>
  </div>);
}

function Today({ t, meds, log, contacts = [], appointments = [] }) {
  const day = dayKey(), rows = meds.filter((m) => medActive(m)).flatMap((m) => m.times.map((tm) => ({ m, tm, e: log[`${day}|${m.id}|${tm}`] }))).sort((a, b) => a.tm.localeCompare(b.tm));
  const now = new Date();
  const next = appointments.filter((a) => new Date(`${a.date}T${a.time}:00`) >= now).sort((a, b) => new Date(`${a.date}T${a.time}:00`) - new Date(`${b.date}T${b.time}:00`))[0];
  const lowMeds = meds.filter((m) => { const d = daysLeftOf(m, log); return d != null && d <= 3; });
  if (!rows.length && !next && !lowMeds.length) return <div className="bx mut">{t.none}</div>;
  return (<div className="bx">
    {next && <div className="card"><b>{t.upcoming}</b><div style={{ marginTop: 6 }}>{next.doctor || t.appointmentTitle}</div>{next.specialty && <div className="mut">{t.specialty}: {next.specialty}</div>}<div className="mut" dir="ltr">{next.date} · {next.time}{next.place ? " · " + next.place : ""}</div></div>}
    {lowMeds.length > 0 && <div className="dose missed" style={{ display: "block" }}><b>{t.low}</b> {lowMeds.map((m) => `${m.name} (${stockLeft(m, log)} ${medicationUnit(m, t)})`).join(", ")}</div>}
    {rows.map(({ m, tm, e }) => { const s = e?.status || "pending"; return (
    <div key={m.id + tm} className={"dose " + s}>{m.img && <img className="ph" src={m.img} alt="" />}<div className="tm">{tm}</div><div className="sp"><b>{m.name}</b><div className="mut">{m.dose}{m.note ? " · " + m.note : ""}</div></div><span className="tag">{t[s]}</span>
      {s === "missed" && contacts.map((c) => <a key={c.id} className="callbtn" href={`tel:${c.phone}`} aria-label={t.missedCall}>☎<span>{c.name || c.phone}</span></a>)}
    </div>); })}
  </div>);
}

function Week({ t, lang, meds, log }) {
  const days = Array.from({ length: 7 }, (_, i) => new Date(Date.now() - (6 - i) * 864e5));
  const rows = meds.filter((m) => m.times.length).flatMap((m) => m.times.map((tm) => ({ m, tm }))).sort((a, b) => a.m.name.localeCompare(b.m.name) || a.tm.localeCompare(b.tm));
  if (!rows.length) return <div className="bx mut">{t.none}</div>;
  const sym = { taken: "✓", missed: "✕", asked: "?" };
  const st = (d, r) => { if (!medActive(r.m, d)) return "none"; const e = log[`${dayKey(d)}|${r.m.id}|${r.tm}`]; return e?.status || "none"; };
  return (<div className="bx"><p className="mut" style={{ marginTop: 0 }}>{t.weekHint}</p>
    <div className="lg">{["taken", "missed", "asked"].map((k) => <span key={k} className={"tag"} style={{ background: k === "taken" ? "var(--mint)" : k === "missed" ? "var(--red)" : "var(--amber)", color: k === "missed" ? "#fff" : "#04372B" }}>{sym[k]} {t[k]}</span>)}</div>
    <div className="card wk"><table><thead><tr><th />{days.map((d, i) => <th key={i} className={i === 6 ? "td" : ""}>{d.toLocaleDateString(lang === "ar" ? "ar" : lang, { weekday: "short" })}<br />{d.getDate()}</th>)}<th>Σ</th></tr></thead>
      <tbody>{rows.map((r) => { const ss = days.map((d) => st(d, r)); const n = ss.filter((x) => x === "taken").length; return (
        <tr key={r.m.id + r.tm}><td className="nm">{r.m.name}<small>{r.tm}</small></td>{ss.map((x, i) => <td key={i}><div className={"cl " + x} title={x === "none" ? t.noData : t[x]}>{sym[x] || "·"}</div></td>)}<td><b>{n}/7</b></td></tr>); })}</tbody></table></div></div>);
}

function LabResults({ t, lang, results, setResults }) {
  const [f, setF] = useState(null);
  const statusKey = { normal: "labNormal", low: "labLow", high: "labHigh" };
  const start = () => {
    const test = LAB_TESTS[0];
    setF({ id: uid(), testId: test.id, name: test.names[lang], value: "", unit: test.unit, min: test.min, max: test.max, date: dayKey(), photo: "" });
  };
  const updateTest = (testId) => {
    if (testId === "custom") {
      setF({ ...f, testId, name: "", value: "", unit: "", min: "", max: "" });
      return;
    }
    const test = LAB_TESTS.find((item) => item.id === testId);
    if (test) setF({ ...f, testId, name: test.names[lang], value: "", unit: test.unit, min: test.min, max: test.max });
  };
  const commit = () => {
    if (!f.name.trim() || f.value === "" || !Number.isFinite(Number(f.value)) || !Number.isFinite(Number(f.min)) || !Number.isFinite(Number(f.max)) || Number(f.min) > Number(f.max)) return;
    setResults([{ ...f, name: f.name.trim(), value: Number(f.value), min: Number(f.min), max: Number(f.max), unit: f.unit.trim() }, ...results]);
    setF(null);
  };
  if (f) return <div className="editor col">
    <h2>{t.addLabTest}</h2>
    <select className="med-type" value={f.testId} onChange={(e) => updateTest(e.target.value)}>
      <option value="">{t.chooseTest}</option>
      {LAB_TESTS.map((test) => <option key={test.id} value={test.id}>{test.names[lang]}</option>)}
      <option value="custom">{t.customTest}</option>
    </select>
    <input placeholder={t.chooseTest} aria-label={t.chooseTest} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
    <label className="mut">{t.resultValue}<input type="number" inputMode="decimal" step="any" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></label>
    <input aria-label={t.referenceRange} placeholder={t.referenceRange + " (" + t.referenceMin + ")"} type="number" inputMode="decimal" step="any" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} />
    <input aria-label={t.referenceRange + " " + t.referenceMax} placeholder={t.referenceRange + " (" + t.referenceMax + ")"} type="number" inputMode="decimal" step="any" value={f.max} onChange={(e) => setF({ ...f, max: e.target.value })} />
    <input aria-label={t.resultValue + " unit"} placeholder="Unit" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} />
    <label className="mut">{t.labDate}<input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
    <div className="row">{f.photo && <img className="ph big" src={f.photo} alt="" />}
      <PhotoPicker t={t} onPhoto={(photo) => setF({ ...f, photo })} />
      {f.photo && <button className="btn alt sm" onClick={() => setF({ ...f, photo: "" })}>{t.removePhoto}</button>}
    </div>
    <p className="mut">{t.labNote}</p>
    <button className="btn" onClick={commit}>{t.save}</button>
    <button className="btn alt" onClick={() => setF(null)}>{t.cancel}</button>
  </div>;
  return <div className="bx">
    <p className="mut">{t.labNote}</p>
    {!results.length && <p className="mut">{t.labEmpty}</p>}
    {results.map((result) => {
      const status = labStatus(result.value, result.min, result.max);
      return <div key={result.id} className="card">
        <div className="row"><b className="sp">{result.name}</b><button className="btn alt sm" aria-label={t.del} onClick={() => setResults(results.filter((item) => item.id !== result.id))}>✕</button></div>
        <div className="row" style={{ marginTop: 8 }}><b dir="ltr">{result.value} {result.unit}</b><span className={"lab-status " + status}>{t[statusKey[status]] || t.labNormal}</span></div>
        <div className="mut">{t.referenceRange}: <span dir="ltr">{result.min}–{result.max} {result.unit}</span> · {result.date}</div>
        {result.photo && <img className="ph big" src={result.photo} alt={t.labPhoto} />}
      </div>;
    })}
    <button className="btn" onClick={start}>+ {t.addLabTest}</button>
  </div>;
}

function Vitals({ t, lang, vitals, setVitals, labResults, setLabResults, exportPdf }) {
  const [ty, setTy] = useState("bp"), [a, setA] = useState(""), [b, setB] = useState(""), [view, setView] = useState("vitals");
  const U = { bp: "mmHg", sugar: "mg/dL", pulse: "bpm" };
  const add = () => { if (!a || (ty === "bp" && !b)) return; setVitals([{ id: uid(), ts: Date.now(), ty, a: Number(a), b: ty === "bp" ? Number(b) : null }, ...vitals].slice(0, 400)); setA(""); setB(""); };
  const ser = vitals.filter((v) => v.ty === ty).slice(0, 14).reverse(), W = 300, H = 90, vs = ser.map((v) => v.a), mx = Math.max(...vs, 1), mn = Math.min(...vs, mx);
  const pt = (v, i) => [ser.length > 1 ? (i / (ser.length - 1)) * W : W / 2, H - 10 - ((v - mn) / (mx - mn || 1)) * (H - 20)];
  if (view === "labs") return <><div className="bx"><div className="lang"><button className="on" onClick={() => setView("labs")}>{t.labTests}</button><button onClick={() => setView("vitals")}>{t.vitals}</button></div></div><LabResults t={t} lang={lang} results={labResults} setResults={setLabResults} /></>;
  return (<div className="bx">
    <div className="lang"><button className="on" onClick={() => setView("vitals")}>{t.vitals}</button><button onClick={() => setView("labs")}>{t.labTests}</button></div>
    <div className="lang">{["bp", "sugar", "pulse"].map((k) => <button key={k} className={ty === k ? "on" : ""} onClick={() => setTy(k)}>{t[k]}</button>)}</div>
    <div className="card col" style={{ marginTop: 12 }}>
      <div className="row"><input type="number" inputMode="decimal" placeholder={ty === "bp" ? t.sys : t.value} value={a} onChange={(e) => setA(e.target.value)} />
        {ty === "bp" && <input type="number" inputMode="decimal" placeholder={t.dia} value={b} onChange={(e) => setB(e.target.value)} />}<span className="mut" dir="ltr">{U[ty]}</span></div>
      <button className="btn" onClick={add}>{t.addV}</button></div>
    {ser.length > 1 && <div className="card"><svg viewBox={`0 0 ${W} ${H}`} width="100%" dir="ltr"><polyline fill="none" stroke="#0B5FA5" strokeWidth="3" strokeLinejoin="round" points={ser.map((v, i) => pt(v.a, i).join(",")).join(" ")} />{ser.map((v, i) => <circle key={v.id} cx={pt(v.a, i)[0]} cy={pt(v.a, i)[1]} r="4" fill="#12C7A0" />)}</svg></div>}
    {!vitals.length && <p className="mut">{t.noV}</p>}
    {vitals.slice(0, 20).map((v) => <div key={v.id} className="card row"><b className="sp">{t[v.ty]}: <span dir="ltr">{v.ty === "bp" ? `${v.a}/${v.b}` : v.a} {U[v.ty]}</span></b><span className="mut">{new Date(v.ts).toLocaleString()}</span><button className="btn alt sm" onClick={() => setVitals(vitals.filter((x) => x.id !== v.id))}>✕</button></div>)}
    {vitals.length > 0 && <button className="btn alt" onClick={exportPdf}>{t.shareDr}</button>}
  </div>);
}

function Meds({ t, lang, user, meds, setMeds, log, vitals, doctors, appointments }) {
  const [f, setF] = useState(null), [busy, setBusy] = useState(false);
  const out = (kind) => { setBusy(true); doExport(kind, t, lang, user, meds, log, vitals, doctors, appointments).finally(() => setBusy(false)); };
  const wa = () => window.open("https://wa.me/?text=" + encodeURIComponent(waText(t, user, meds, log, doctors, appointments)), "_blank");
  const commit = () => { if (!f.name.trim() || (f.schedule !== "asneeded" && !f.times.length)) return; const old = meds.find((m) => m.id === f.id); const g = { ...f, stock: f.stock === "" ? "" : Number(f.stock), perDose: Number(f.perDose) || 1 }; if (!old || String(old.stock) !== String(g.stock)) g.stockDay = dayKey(); setMeds(old ? meds.map((m) => (m.id === f.id ? g : m)) : [...meds, g]); setF(null); };
  if (f) return (<div className="editor col">
    <h2>{t.add}</h2>
    <label className="mut">{t.medicationType}
      <select className="med-type" value={f.formType || "tablet"} onChange={(e) => setF({ ...f, formType: e.target.value })}>
        {["tablet", "drops", "ointment", "cream", "infusion", "spray", "injection"].map((kind) => <option key={kind} value={kind}>{t[kind]}</option>)}
      </select>
    </label>
    <input placeholder={t.medName} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
    <input placeholder={t.dose} value={f.dose} onChange={(e) => setF({ ...f, dose: e.target.value })} />
    <label className="mut">{t.unitsPerDose} ({medicationUnit(f, t)})<input type="number" min="1" inputMode="numeric" value={f.perDose} onChange={(e) => setF({ ...f, perDose: e.target.value })} /></label>
    <label className="mut">{t.stock} ({medicationUnit(f, t)})<input type="number" min="0" inputMode="numeric" value={f.stock} onChange={(e) => setF({ ...f, stock: e.target.value })} /></label>
    <div className="mut">= {(Number(f.perDose) || 1) * f.times.length} {medicationUnit(f, t)} {t.perDay}</div>
    <b>{t.scheduleType}</b>
    <select value={f.schedule || "daily"} onChange={(e) => setF({ ...f, schedule: e.target.value, weekdays: e.target.value === "weekdays" ? (f.weekdays || [1,2,3,4,5]) : f.weekdays })} style={{ width: "100%", padding: 14, borderRadius: 14, border: "2px solid #CFE0E5", font: "inherit" }}>
      <option value="daily">{t.daily}</option><option value="weekdays">{t.weekdays}</option><option value="alternate">{t.alternate}</option><option value="asneeded">{t.asneeded}</option>
    </select>
    {f.schedule === "weekdays" && <div className="checkrow">{[0,1,2,3,4,5,6].map((n) => <label key={n}><input type="checkbox" checked={(f.weekdays || []).includes(n)} onChange={(e) => setF({ ...f, weekdays: e.target.checked ? [...(f.weekdays || []), n] : (f.weekdays || []).filter((x) => x !== n) })} /><span>{new Date(2023, 0, n + 1).toLocaleDateString(lang === "ar" ? "ar" : lang, { weekday: "short" })}</span></label>)}</div>}
    {f.schedule !== "asneeded" && <><label className="mut">{t.startDate}<input type="date" value={f.start || ""} onChange={(e) => setF({ ...f, start: e.target.value })} /></label><label className="mut">{t.endDate}<input type="date" value={f.end || ""} onChange={(e) => setF({ ...f, end: e.target.value })} /></label></>}
    <input placeholder={t.note} value={f.note || ""} onChange={(e) => setF({ ...f, note: e.target.value })} />
    <div className="row">{f.img && <img className="ph big" src={f.img} alt="" />}
      <PhotoPicker t={t} onPhoto={(img) => setF({ ...f, img })} />
      {f.img && <button className="btn alt sm" onClick={() => setF({ ...f, img: "" })}>{t.rmPhoto}</button>}</div>
    {f.schedule !== "asneeded" && <><div>{f.times.map((x) => <span key={x} className="chip" onClick={() => setF({ ...f, times: f.times.filter((y) => y !== x) })}>{x} ✕</span>)}</div>
    <div className="row"><input type="time" id="nt" defaultValue="08:00" /><button className="btn sm" onClick={() => { const v = document.getElementById("nt").value; if (v && !f.times.includes(v)) setF({ ...f, times: [...f.times, v].sort() }); }}>{t.addTime}</button></div></>}
    <button className="btn" onClick={commit}>{t.save}</button>
    <button className="btn alt" onClick={() => setF(null)}>{t.cancel}</button>
    {meds.some((m) => m.id === f.id) && <button className="btn alt red" style={{ color: "#fff" }} onClick={() => { setMeds(meds.filter((m) => m.id !== f.id)); setF(null); }}>{t.del}</button>}
  </div>);
  return (<div className="bx">{meds.map((m) => (<div key={m.id} className="card" onClick={() => setF(m)}>{m.img && <img className="ph" src={m.img} alt="" style={{ float: "inline-start", marginInlineEnd: 12 }} />}<b>{m.name}</b> <span className="mut">{m.dose}</span><div className="mut">{t[m.formType || "tablet"] || t.tablet}</div>{m.note && <div className="mut">📝 {m.note}</div>}<div>{m.times.map((x) => <span key={x} className="chip">{x}</span>)}</div>
      <div className="mut" style={{ marginTop: 6 }}>{perDay(m)} {medicationUnit(m, t)} {t.perDay}{stockLeft(m, log) != null && <> · <b style={{ color: daysLeftOf(m, log) <= 3 ? "var(--red)" : "inherit" }}>{stockLeft(m, log)} {medicationUnit(m, t)} ({daysLeftOf(m, log)} {t.daysLeft})</b></>}</div></div>))}
    <button className="btn" onClick={() => setF({ id: uid(), name: "", dose: "", times: [], stock: "", perDose: 1, formType: "tablet", schedule: "daily", weekdays: [1,2,3,4,5], start: "", end: "" })}>+ {t.add}</button>
    {meds.length > 0 && <div className="card col" style={{ marginTop: 14 }}><b>{t.exp}</b>
      <button className="btn" disabled={busy} onClick={() => out("pdf")}>{t.pdf}</button>
      <div className="row"><button className="btn alt sp" onClick={wa}>{t.wa}</button><button className="btn alt sp" disabled={busy} onClick={() => out("print")}>{t.prn}</button></div></div>}</div>);
}

function Appointments({ t, lang, doctors, appointments, setAppointments }) {
  const [f, setF] = useState(null);
  const reminderLabels = { 1440: t.reminderDay, 120: t.reminder2h, 60: t.reminder1h, 30: t.reminder30m };
  const now = new Date();
  const stamp = (a) => new Date(`${a.date}T${a.time}:00`);
  const upcoming = appointments.filter((a) => stamp(a) >= now).sort((a, b) => stamp(a) - stamp(b));
  const past = appointments.filter((a) => stamp(a) < now).sort((a, b) => stamp(b) - stamp(a));
  if (f) return (<div className="editor col">
    <h2>{t.addAppointment}</h2>
    <select className="card" value={f.doctorId || ""} onChange={(e) => setF({ ...f, doctorId: e.target.value, doctor: doctors.find((d) => d.id === e.target.value)?.name || "" })} style={{ width: "100%", padding: 14, borderRadius: 14, border: "2px solid #CFE0E5", font: "inherit" }}>
      <option value="">-- {t.doctors} --</option>{doctors.map((d) => <option key={d.id} value={d.id}>{d.name}{d.specialty ? " · " + d.specialty : ""}</option>)}
    </select>
    {f.doctorId && doctors.find((d) => d.id === f.doctorId)?.specialty && <div className="card"><b>{t.specialty}:</b> {doctors.find((d) => d.id === f.doctorId).specialty}</div>}
    <label className="mut">{t.appointmentDate}<input type="date" value={f.date || ""} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
    <label className="mut">{t.appointmentTime}<input type="time" value={f.time || ""} onChange={(e) => setF({ ...f, time: e.target.value })} /></label>
    <input placeholder={t.appointmentPlace} value={f.place || ""} onChange={(e) => setF({ ...f, place: e.target.value })} />
    <textarea rows={3} placeholder={t.appointmentNote} value={f.note || ""} onChange={(e) => setF({ ...f, note: e.target.value })} />
    <b>{t.reminders}</b><div className="checkrow">{[1440, 120, 60, 30].map((m) => <label key={m}><input type="checkbox" checked={(f.reminders || [1440, 60]).includes(m)} onChange={(e) => { const current = f.reminders || [1440, 60]; setF({ ...f, reminders: e.target.checked ? [...current, m] : current.filter((x) => x !== m) }); }} /><span>{reminderLabels[m]}</span></label>)}</div>
    <button className="btn" onClick={() => { if (!f.date || !f.time) return; const old = appointments.find((a) => a.id === f.id), doctor = doctors.find((d) => d.id === f.doctorId); const next = { ...f, doctor: doctor?.name || f.doctor || "", specialty: doctor?.specialty || "" }; setAppointments(old ? appointments.map((a) => a.id === f.id ? next : a) : [...appointments, next]); setF(null); }}>{t.save}</button>
    <button className="btn alt" onClick={() => setF(null)}>{t.cancel}</button>
    {appointments.some((a) => a.id === f.id) && <button className="btn alt red" style={{ color: "#fff" }} onClick={() => { setAppointments(appointments.filter((a) => a.id !== f.id)); setF(null); }}>{t.del}</button>}
  </div>);
  return (<div className="bx">
    {upcoming.map((a) => <div key={a.id} className="card" onClick={() => setF(a)}><b>{a.doctor || t.appointmentTitle}</b>{a.specialty && <div className="mut">{t.specialty}: {a.specialty}</div>}<div dir="ltr" className="mut">{a.date} · {a.time}{a.place ? " · " + a.place : ""}</div>{a.note && <div className="mut">{a.note}</div>}</div>)}
    {!upcoming.length && <p className="mut">{t.noAppointments}</p>}
    {past.length > 0 && <div style={{ marginTop: 18 }}><b>{t.past}</b>{past.map((a) => <div key={a.id} className="card" onClick={() => setF(a)}><b>{a.doctor || t.appointmentTitle}</b>{a.specialty && <div className="mut">{t.specialty}: {a.specialty}</div>}<div dir="ltr" className="mut">{a.date} · {a.time}{a.place ? " · " + a.place : ""}</div>{a.note && <div className="mut">{a.note}</div>}</div>)}</div>}
    <button className="btn" onClick={() => setF({ id: uid(), doctorId: "", doctor: "", specialty: "", date: dayKey(), time: "09:00", place: "", note: "", reminders: [1440, 60] })}>+ {t.addAppointment}</button>
  </div>);
}

function EmergencyCard({ t, user, meds, log, contacts }) {
  return (<div className="bx">
    <div className="card" style={{ textAlign: "center", fontSize: 22 }}>
      {user.img && <img className="ph big" src={user.img} alt="" />}
      <h2 style={{ margin: "10px 0", fontSize: 32 }}>{user.person || user.name}</h2>
      {user.age && <div><b>{t.age}:</b> <span dir="ltr">{user.age}</span></div>}
      {user.bloodType && <div><b>{t.bloodType}:</b> <span dir="ltr">{user.bloodType}</span></div>}
      {user.allergies && <div><b>{t.allergies}:</b> {user.allergies}</div>}
      {user.chronic && <div><b>{t.chronic}:</b> {user.chronic}</div>}
      {meds.length > 0 && <div style={{ marginTop: 14 }}><b>{t.meds}</b>{meds.map((m) => <div key={m.id} className="mut" style={{ fontSize: 20 }}>{m.name}{m.dose ? " · " + m.dose : ""}{m.times.length ? " · " + m.times.join(", ") : ""}</div>)}</div>}
    </div>
    <a className="btn red" style={{ display: "block", textAlign: "center", textDecoration: "none", marginBottom: 12, fontSize: 24 }} href="tel:112">{t.emergencyCall}</a>
    {contacts[0] && <a className="btn" style={{ display: "block", textAlign: "center", textDecoration: "none", fontSize: 22 }} href={`tel:${contacts[0].phone}`}>{t.familyCall}: {contacts[0].name || contacts[0].phone}</a>}
  </div>);
}

function People({ t, contacts, setContacts, doctors, setDoctors }) {
  const [c, setC] = useState({ name: "", phone: "" }), [err, setErr] = useState("");
  const [d, setD] = useState(null);
  const add = () => { if (!c.phone.trim() || contacts.length >= 4) return; setContacts([...contacts, { id: uid(), name: c.name.trim(), phone: c.phone.replace(/[^\d+]/g, "") }]); setC({ name: "", phone: "" }); };
  return (<div className="bx">
    <b>{t.people}</b>
    {!contacts.length && <p className="mut">{t.empty}</p>}
    {contacts.map((x) => <div key={x.id} className="card row"><div className="sp"><b>{x.name}</b><div className="mut" dir="ltr">{x.phone}</div></div><button className="btn alt sm" onClick={() => setContacts(contacts.filter((y) => y.id !== x.id))}>✕</button></div>)}
    {contacts.length < 4 ? (<div className="card col">
      <input placeholder={t.cName} value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} />
      <input placeholder={t.phone} type="tel" dir="ltr" value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} />
      {err && <div className="err">{err}</div>}
      <div className="row"><button className="btn alt sm sp" onClick={async () => { const r = await N.pickContact(); if (r?.error) setErr(t.pickErr); else if (r) { setC(r); setErr(""); } }}>{t.pick}</button><button className="btn sm sp" onClick={add}>{t.addC}</button></div>
    </div>) : <p className="mut">{t.max}</p>}
    <div style={{ marginTop: 18 }}><b>{t.doctors}</b></div>
    {d ? <div className="editor col">
      <h2>{t.addDoctor}</h2>
      <input placeholder={t.doctorName} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
      <input placeholder={t.specialty} value={d.specialty || ""} onChange={(e) => setD({ ...d, specialty: e.target.value })} />
      <input placeholder={t.phone} type="tel" dir="ltr" value={d.phone || ""} onChange={(e) => setD({ ...d, phone: e.target.value })} />
      <input placeholder={t.doctorAddress} value={d.address || ""} onChange={(e) => setD({ ...d, address: e.target.value })} />
      <button className="btn" onClick={() => { if (!d.name.trim() || !d.phone.trim()) return; const old = doctors.find((x) => x.id === d.id); const clean = { ...d, name: d.name.trim(), phone: d.phone.replace(/[^\d+]/g, "") }; setDoctors(old ? doctors.map((x) => x.id === d.id ? clean : x) : [...doctors, clean]); setD(null); }}>{t.save}</button>
      <button className="btn alt" onClick={() => setD(null)}>{t.cancel}</button>
      {doctors.some((x) => x.id === d.id) && <button className="btn alt red" style={{ color: "#fff" }} onClick={() => { setDoctors(doctors.filter((x) => x.id !== d.id)); setD(null); }}>{t.del}</button>}
    </div> : <>
      {!doctors.length && <p className="mut">{t.noDoctors}</p>}
      {doctors.map((x) => <div key={x.id} className="card row" onClick={() => setD(x)}><div className="sp"><b>{x.name}</b>{x.specialty && <div className="mut">{x.specialty}</div>}{x.address && <div className="mut">{x.address}</div>}<div className="mut" dir="ltr">{x.phone}</div></div><a className="btn sm" style={{ textAlign: "center", width: "auto", textDecoration: "none" }} href={`tel:${x.phone}`} onClick={(e) => e.stopPropagation()}>{t.call}</a></div>)}
      <button className="btn alt" onClick={() => setD({ id: uid(), name: "", specialty: "", phone: "", address: "" })}>+ {t.addDoctor}</button>
    </>}
  </div>);
}

function Settings({ t, lang, setLang, user, setUser, out, requestPermissions, doctors, appointments }) {
  const set = (k) => (e) => { const u = { ...user, [k]: e.target.value }; setUser(u); save("users", load("users", []).map((x) => (x.id === u.id ? u : x))); };
  const [msg, setMsg] = useState(""), [permissionMsg, setPermissionMsg] = useState(""), [ringtoneMsg, setRingtoneMsg] = useState(""), [ver, setVer] = useState("1.0.0");
  useEffect(() => { P().App?.getInfo?.().then((i) => setVer(`${i.version} (${i.build})`)).catch(() => {}); }, []);
  const chooseRingtone = async () => {
    try {
      if (!P().MedicationAlarm?.pickRingtone) throw new Error("Native ringtone picker unavailable");
      await P().MedicationAlarm.pickRingtone();
      setRingtoneMsg(t.ringtoneSet);
    } catch (e) {
      console.warn("Ringtone selection failed", e);
      setRingtoneMsg(t.ringtoneFailed);
    }
  };
  const backupOut = () => sharePdf(new Blob([JSON.stringify({ v: 4, at: Date.now(), profile: { person: user.person, age: user.age, notes: user.notes, bloodType: user.bloodType, allergies: user.allergies, chronic: user.chronic, img: user.img }, meds: load("meds:" + user.id, []), contacts: load("contacts:" + user.id, []), doctors: doctors || [], appointments: appointments || [], log: load("log:" + user.id, {}), vitals: load("vitals:" + user.id, []), labResults: load("labResults:" + user.id, []) })], { type: "application/json" }), `medicare-backup-${dayKey()}.json`, "MediCare backup");
  const backupIn = async (e) => { const f = e.target.files?.[0]; if (!f) return; try { const d = JSON.parse(await f.text()); if (![1, 2, 3, 4].includes(d.v) || !Array.isArray(d.meds) || !Array.isArray(d.contacts)) throw 0;
    save("meds:" + user.id, d.meds); save("contacts:" + user.id, d.contacts); save("doctors:" + user.id, d.doctors || []); save("appointments:" + user.id, d.appointments || []); save("log:" + user.id, d.log || {}); save("vitals:" + user.id, d.vitals || []); save("labResults:" + user.id, d.labResults || []);
    const u = { ...user, ...d.profile }; save("users", load("users", []).map((x) => (x.id === u.id ? u : x))); setMsg(t.bkOk); setTimeout(() => location.reload(), 700); } catch { setMsg(t.bkBad); } };
  return (<div className="bx col">
    <div className="card col"><b>{t.profile}</b>
      {user.img && <img className="ph big" src={user.img} alt="" />}
      <div className="row"><PhotoPicker t={t} onPhoto={(img) => { const u = { ...user, img }; setUser(u); save("users", load("users", []).map((x) => x.id === u.id ? u : x)); }} />{user.img && <button className="btn alt sm" onClick={() => { const u = { ...user, img: "" }; setUser(u); save("users", load("users", []).map((x) => x.id === u.id ? u : x)); }}>{t.removeUserPhoto}</button>}</div>
      <input placeholder={t.pName} value={user.person} onChange={set("person")} />
      <input placeholder={t.age} inputMode="numeric" value={user.age} onChange={set("age")} />
      <input placeholder={t.bloodType} value={user.bloodType || ""} onChange={set("bloodType")} />
      <textarea rows={2} placeholder={t.allergies} value={user.allergies || ""} onChange={set("allergies")} />
      <textarea rows={3} placeholder={t.chronic} value={user.chronic || ""} onChange={set("chronic")} />
      <textarea rows={2} placeholder={t.notes} value={user.notes} onChange={set("notes")} /></div>
    <div className="card col"><b>{t.lang}</b><div className="lang">{LANGS.map(([k, l]) => <button key={k} className={lang === k ? "on" : ""} onClick={() => setLang(k)}>{l}</button>)}</div></div>
    <div className="card col"><b>{t.textSize}</b><div className="lang">{["small", "normal", "large"].map((size) => <button key={size} className={(user.textScale || "normal") === size ? "on" : ""} onClick={() => { const u = { ...user, textScale: size }; setUser(u); save("users", load("users", []).map((x) => (x.id === u.id ? u : x))); }}>{t["text" + size[0].toUpperCase() + size.slice(1)]}</button>)}</div></div>
    <label className="card row"><span className="sp"><b>🔊 {t.voice}</b><span className="mut" style={{ display: "block" }}>{t.reminderAudioInfo}</span></span><input type="checkbox" style={{ width: 28, height: 28, padding: 0 }} checked={user.voice !== false} onChange={(e) => { const u = { ...user, voice: e.target.checked }; setUser(u); save("users", load("users", []).map((x) => (x.id === u.id ? u : x))); }} /></label>
    <div className="card col"><b>{t.ringtone}</b><span className="mut">{t.ringingInfo}</span><button className="btn alt" onClick={chooseRingtone}>{t.ringtone}</button>{ringtoneMsg && <span className="mut" role="status">{ringtoneMsg}</span>}</div>
    <div className="card col"><b>{t.bk}</b><button className="btn alt" onClick={backupOut}>{t.bkOut}</button>
      <label className="btn alt" style={{ textAlign: "center" }}>{t.bkIn}<input type="file" accept=".json,application/json" hidden onChange={backupIn} /></label>{msg && <span className="mut">{msg}</span>}</div>
    <div className="card col"><b>{t.perms}</b><span className="mut">{PERMISSION_INFO[lang]} {PERMISSION_LIMIT[lang]}</span><button className="btn alt" onClick={async () => {
      try {
        const result = await requestPermissions();
        const messages = PERMISSION_MESSAGES[lang];
        const status = result.notifications !== "granted" ? "notificationsDenied"
          : result.exactAlarm !== "granted" ? "exactAlarmDenied"
            : result.scheduleError ? "error" : "ready";
        setPermissionMsg(messages[status]);
      } catch (e) {
        console.warn("Permission request failed", e);
        setPermissionMsg(PERMISSION_MESSAGES[lang].error);
      }
    }}>{t.perms}</button>{permissionMsg && <span className="mut" role="status">{permissionMsg}</span>}</div>
    <div className="card col" style={{ textAlign: "center", alignItems: "center" }}><Logo size={56} /><b>{t.app}</b><span className="mut">{t.ver} <span dir="ltr">{ver}</span></span><span>{t.dev}</span><span className="mut">{t.supp}</span><span className="mut" style={{ fontSize: 13 }}>{t.priv}</span></div>
    <button className="btn alt" onClick={out}>{t.out}</button>
  </div>);
}

function Main({ user, setUser, lang, setLang, out }) {
  const t = T[lang], [tab, setTab] = useState("today");
  const [navOpen, setNavOpen] = useState(true);
  const [meds, setMedsS] = useState(load("meds:" + user.id, [])), [contacts, setContactsS] = useState(load("contacts:" + user.id, []));
  const [doctors, setDoctorsS] = useState(load("doctors:" + user.id, []));
  const [appointments, setAppointmentsS] = useState(load("appointments:" + user.id, []));
  const setDoctors = (v) => { setDoctorsS(v); save("doctors:" + user.id, v); };
  const setAppointments = (v) => { setAppointmentsS(v); save("appointments:" + user.id, v); N.scheduleAppointments(v, lang).catch((e) => console.warn("Appointment scheduling failed", e)); };
  const [log, setLog] = useState(load("log:" + user.id, {}));
  const setMeds = (v) => { setMedsS(v); save("meds:" + user.id, v); N.schedule(v, lang, contacts, user.person || user.name, log).catch((e) => console.warn("Reminder scheduling failed", e)); };
  const setContacts = (v) => { setContactsS(v); save("contacts:" + user.id, v); N.schedule(meds, lang, v, user.person || user.name, log).catch((e) => console.warn("Reminder scheduling failed", e)); };
  const [vitals, setVitalsS] = useState(load("vitals:" + user.id, []));
  const setVitals = (v) => { setVitalsS(v); save("vitals:" + user.id, v); };
  const [labResults, setLabResultsS] = useState(load("labResults:" + user.id, []));
  const setLabResults = (v) => { setLabResultsS(v); save("labResults:" + user.id, v); };
  const { ask, answer, snooze } = useEngine(user, meds, contacts, log, setLog, lang);
  useEffect(() => { if (!ask || user.voice === false) return; const say = () => speak(`${t.took} ${ask.m.name}. ${ask.m.dose || ""}. ${ask.m.note || ""}`, lang); say(); const i = setInterval(say, 45000); return () => { clearInterval(i); try { speechSynthesis.cancel(); } catch {} }; }, [ask]); // eslint-disable-line
  const [disc, setDisc] = useState(!load("disclosed", false));
  const requestPermissions = async () => {
    const result = await N.permissions();
    try {
      await N.schedule(meds, lang, contacts, user.person || user.name, log);
      return result;
    } catch (e) {
      console.warn("Reminder scheduling failed", e);
      return { ...result, scheduleError: true };
    }
  };
  useEffect(() => { if (disc) return; requestPermissions().catch((e) => console.warn("Permission request failed", e)); }, [lang, disc]); // eslint-disable-line
  useEffect(() => { N.schedule(meds, lang, contacts, user.person || user.name, log).catch((e) => console.warn("Reminder scheduling failed", e)); }, [log]); // eslint-disable-line
  useEffect(() => { N.scheduleAppointments(appointments, lang).catch((e) => console.warn("Appointment scheduling failed", e)); }, [appointments, lang]); // eslint-disable-line
  const tabs = [["today", t.today], ["week", t.week], ["meds", t.meds], ["appointments", t.appointments], ["emergency", t.emergencyCard], ["vitals", t.vitals], ["people", t.people], ["settings", t.settings]];
  const activeTabLabel = tabs.find(([key]) => key === tab)?.[1] || t.today;
  return (<>
    <div className="hd"><Logo size={52} /><div><h1>{user.person || user.name}</h1><p>{new Date().toLocaleDateString(lang === "ar" ? "ar" : lang, { weekday: "long", day: "numeric", month: "long" })}</p></div></div>
    <nav className="nav" aria-label={t.showMenu}>
      <button className="nav-toggle" aria-expanded={navOpen} onClick={() => setNavOpen(!navOpen)}><span>{navOpen ? t.hideMenu : `${t.showMenu} · ${activeTabLabel}`}</span><span aria-hidden="true">{navOpen ? "⌃" : "⌄"}</span></button>
      {navOpen && <div className="nav-options">{tabs.map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}><Ico d={IC[k]} />{l}</button>)}</div>}
    </nav>
    {tab === "today" && <Today t={t} meds={meds} log={log} contacts={contacts} appointments={appointments} />}
    {tab === "week" && <Week t={t} lang={lang} meds={meds} log={log} />}
    {tab === "vitals" && <Vitals t={t} lang={lang} vitals={vitals} setVitals={setVitals} labResults={labResults} setLabResults={setLabResults} exportPdf={() => doExport("pdf", t, lang, user, meds, log, vitals, doctors, appointments)} />}
    {tab === "meds" && <Meds t={t} lang={lang} user={user} meds={meds} setMeds={setMeds} log={log} vitals={vitals} doctors={doctors} appointments={appointments} />}
    {tab === "appointments" && <Appointments t={t} lang={lang} doctors={doctors} appointments={appointments} setAppointments={setAppointments} />}
    {tab === "emergency" && <EmergencyCard t={t} user={user} meds={meds} log={log} contacts={contacts} />}
    {tab === "people" && <People t={t} contacts={contacts} setContacts={setContacts} doctors={doctors} setDoctors={setDoctors} />}
    {tab === "settings" && <Settings t={t} lang={lang} setLang={setLang} user={user} setUser={setUser} out={out} requestPermissions={requestPermissions} doctors={doctors} appointments={appointments} />}
    {disc && <div className="mod" role="dialog"><div><Logo size={64} /><h2>{t.perms}</h2><p style={{ textAlign: "start", fontSize: 17 }}>{t.disc}</p><button className="btn" onClick={() => { save("disclosed", true); setDisc(false); }}>{t.agree}</button></div></div>}
    {ask && <div className="mod" role="alertdialog"><div>{ask.m.img ? <img className="ph" src={ask.m.img} alt="" /> : <Logo size={64} />}<h2>{t.took}</h2><div className="big">{ask.t}</div><p className="mut" style={{ fontSize: 22 }}>{ask.m.name} · {ask.m.dose}</p>{ask.m.note && <p className="mut" style={{ fontSize: 20 }}>📝 {ask.m.note}</p>}
      <div className="col"><button className="btn" style={{ fontSize: 24, padding: 22 }} onClick={() => answer(true)}>{t.yes}</button><button className="btn alt" onClick={() => answer(false)}>{t.no}</button><button className="lnk" onClick={snooze}>⏰ {t.snooze10}</button><button className="lnk" onClick={() => speak(`${t.took} ${ask.m.name}. ${ask.m.dose || ""}. ${ask.m.note || ""}`, lang)}>🔊 {t.speak}</button></div></div></div>}
  </>);
}

export default function App() {
  const [lang, setLangS] = useState(load("lang", "de")), [user, setUser] = useState(null);
  const setLang = (l) => { setLangS(l); save("lang", l); };
  useEffect(() => { const id = load("session", null); if (id) setUser(load("users", []).find((u) => u.id === id) || null); }, []);
  const auth = (u) => { save("session", u.id); setUser(u); };
  return (<div className={`mc text-${user?.textScale || "normal"}`} dir={lang === "ar" ? "rtl" : "ltr"}><style>{css}</style>
    {!user && <div className="bx" style={{ paddingBottom: 0, paddingTop: "calc(18px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px)))" }}><div className="lang">{LANGS.map(([k, l]) => <button key={k} className={lang === k ? "on" : ""} onClick={() => setLang(k)}>{l}</button>)}</div></div>}
    {user ? <Main key={user.id} user={user} setUser={setUser} lang={lang} setLang={setLang} out={() => { save("session", null); setUser(null); }} /> : <Auth t={T[lang]} onAuth={auth} />}
  </div>);
}
