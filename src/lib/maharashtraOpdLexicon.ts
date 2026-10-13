// महाराष्ट्रातील प्रादेशिक नावे, मुस्लिम नावे, आडनावे आणि सर्वसामान्य वैद्यकीय आजार (Medical Conditions)

// १. प्रादेशिक व सामान्य नावे आणि ध्वनीसाधर्म्य दुरुस्त्या (Phonetic Name Corrections)
export const NAME_AND_SURNAME_REPLACEMENTS: [RegExp, string][] = [
  // महाराष्ट्रीयन लोकप्रिय पुरुष व महिला नावे
  [/\b(dnyaneshwar|dnyanesh|the nation|the nation war)\b/gi, "Dnyaneshwar"],
  [/\b(tukaram|to karam|tookaram)\b/gi, "Tukaram"],
  [/\b(pandharinath)\b/gi, "Pandharinath"],
  [/\b(maroti|maruti)\b/gi, "Maroti"],
  [/\b(vitthal|vithal)\b/gi, "Vitthal"],
  [/\b(sambhaji)\b/gi, "Sambhaji"],
  [/\b(shivaji)\b/gi, "Shivaji"],
  [/\b(gajanan)\b/gi, "Gajanan"],
  [/\b(dattatray|dattatreya)\b/gi, "Dattatray"],
  [/\b(samadhan)\b/gi, "Samadhan"],
  [/\b(ankush)\b/gi, "Ankush"],
  [/\b(ramdas)\b/gi, "Ramdas"],
  [/\b(amol|amolak)\b/gi, "Amol"],
  [/\b(onkar|omkar)\b/gi, "Omkar"],
  [/\b(pranav)\b/gi, "Pranav"],
  [/\b(sachin)\b/gi, "Sachin"],
  [/\b(mandakini)\b/gi, "Mandakini"],
  [/\b(kaushalya)\b/gi, "Kaushalya"],
  [/\b(droupadi|draupada)\b/gi, "Draupada"],
  [/\b(janabai)\b/gi, "Janabai"],
  [/\b(sakhubai)\b/gi, "Sakhubai"],
  [/\b(prayogabai|prayog bai|prayog)\b/gi, "Prayagbai"],
  [/\b(bhagirathi)\b/gi, "Bhagirathi"],
  [/\b(rukmini)\b/gi, "Rukmini"],
  [/\b(sulochana)\b/gi, "Sulochana"],
  [/\b(anusaya|anusuya)\b/gi, "Anusaya"],
  [/\b(prajakta)\b/gi, "Prajakta"],
  [/\b(ashwini)\b/gi, "Ashwini"],
  [/\b(snehal)\b/gi, "Snehal"],
  [/\b(priyanka)\b/gi, "Priyanka"],
  [/\b(vaishnavi)\b/gi, "Vaishnavi"],
  [/\b(bhagyashree|bhagyashri)\b/gi, "Bhagyashree"],
  [/\b(rutuja)\b/gi, "Rutuja"],
  [/\b(sakshi)\b/gi, "Sakshi"],
  [/\b(pallavi)\b/gi, "Pallavi"],
  [/\b(deepali|dipali)\b/gi, "Deepali"],
  [/\b(arnav)\b/gi, "Arnav"],
  [/\b(atharv|atharva)\b/gi, "Atharva"],
  [/\b(vedant)\b/gi, "Vedant"],
  [/\b(samarth)\b/gi, "Samarth"],
  [/\b(aarush|arush)\b/gi, "Aarush"],
  [/\b(vivaan|viwan)\b/gi, "Vivaan"],
  [/\b(shaurya)\b/gi, "Shaurya"],
  [/\b(sairaj)\b/gi, "Sairaj"],
  [/\b(rajveer)\b/gi, "Rajveer"],
  [/\b(swaraj)\b/gi, "Swaraj"],
  [/\b(aaradhya|aradhya)\b/gi, "Aaradhya"],
  [/\b(saanvi|sanvi)\b/gi, "Saanvi"],
  [/\b(anvi)\b/gi, "Anvi"],

  // मुस्लिम समाजातील प्रचलित नावे
  [/\b(altaf|all taff)\b/gi, "Altaf"],
  [/\b(imran|emran)\b/gi, "Imran"],
  [/\b(irfan|erfan)\b/gi, "Irfan"],
  [/\b(rizwan|rijwan)\b/gi, "Rizwan"],
  [/\b(azhar|ajhar)\b/gi, "Azhar"],
  [/\b(salman)\b/gi, "Salman"],
  [/\b(rehan|rayhan)\b/gi, "Rehan"],
  [/\b(sohel|sohail)\b/gi, "Sohail"],
  [/\b(sameer|samir)\b/gi, "Sameer"],
  [/\b(sajid)\b/gi, "Sajid"],
  [/\b(ashraf)\b/gi, "Ashraf"],
  [/\b(juneid|junaid|juned)\b/gi, "Junaid"],
  [/\b(tanveer|tanvir)\b/gi, "Tanveer"],
  [/\b(farhana)\b/gi, "Farhana"],
  [/\b(yasmeen|yasmin)\b/gi, "Yasmin"],
  [/\b(shabana)\b/gi, "Shabana"],
  [/\b(parveen|parvin)\b/gi, "Parveen"],
  [/\b(ayesha|aisha)\b/gi, "Ayesha"],
  [/\b(nazia|najiya)\b/gi, "Nazia"],
  [/\b(rukhsar|ruksar)\b/gi, "Rukhsar"],
  [/\b(tabassum)\b/gi, "Tabassum"],
  [/\b(sajida)\b/gi, "Sajida"],

  // आडनावे (मराठवाडा, महाराष्ट्र व मुस्लिम)
  [/\b(munde|mundhe|monde)\b/gi, "Munde"],
  [/\b(phad|fad)\b/gi, "Phad"],
  [/\b(karad)\b/gi, "Karad"],
  [/\b(dhakne)\b/gi, "Dhakne"],
  [/\b(sanap)\b/gi, "Sanap"],
  [/\b(andhale|aandhale)\b/gi, "Andhale"],
  [/\b(chate)\b/gi, "Chate"],
  [/\b(gitte)\b/gi, "Gitte"],
  [/\b(nagargoje)\b/gi, "Nagargoje"],
  [/\b(solanke|solunke)\b/gi, "Solanke"],
  [/\b(jagtap)\b/gi, "Jagtap"],
  [/\b(kadam)\b/gi, "Kadam"],
  [/\b(patil)\b/gi, "Patil"],
  [/\b(pawar)\b/gi, "Pawar"],
  [/\b(shinde)\b/gi, "Shinde"],
  [/\b(deshmukh)\b/gi, "Deshmukh"],
  [/\b(kale)\b/gi, "Kale"],
  [/\b(kamble)\b/gi, "Kamble"],
  [/\b(sayyad|sayed|syed)\b/gi, "Sayyad"],
  [/\b(shaikh|sheikh|shake)\b/gi, "Shaikh"],
  [/\b(pathan)\b/gi, "Pathan"],
  [/\b(bagwan)\b/gi, "Bagwan"],
  [/\b(inamdar)\b/gi, "Inamdar"],
  [/\b(qureshi|qureshi)\b/gi, "Qureshi"],
  [/\b(tamboli)\b/gi, "Tamboli"],
  [/\b(qazi|kazi)\b/gi, "Kazi"],
  [/\b(mulla)\b/gi, "Mulla"],
  [/\b(ansari)\b/gi, "Ansari"]
];

// २. सिस्टेमिक मेडिकल कंडिशन्स आणि क्लिनिकल हिस्ट्री (Medical History Lexicon)
export const SYSTEMIC_MEDICAL_REPLACEMENTS: [RegExp, string][] = [
  // कार्डिओव्हॅस्क्युलर आणि रक्तदाब
  [/\b(bp|bp ahe|blood pressure|high bp|high blood pressure|hypertension)\b/gi, "Hypertension (HTN)"],
  [/\b(low bp|low blood pressure|hypotension)\b/gi, "Hypotension"],
  [/\b(heart attack|heart attack aala hota|myocardial infarction)\b/gi, "H/o Myocardial Infarction"],
  [/\b(angioplasty|heart stenting)\b/gi, "H/o Angioplasty (Stented)"],
  [/\b(bypass surgery|heart bypass|cabg)\b/gi, "H/o CABG (Heart Bypass)"],
  [/\b(blood thinner|rakta patal honyachi goli|ecosprin|clopidogrel|on ecosprin)\b/gi, "On Antiplatelet Therapy (Ecosprin)"],
  [/\b(warfarin|anticoagulant therapy)\b/gi, "On Anticoagulant Therapy"],
  [/\b(pacemaker|heart pacemaker)\b/gi, "Cardiac Pacemaker Implantation"],

  // मधुमेह आणि एंडोक्राइन
  [/\b(diabetes|sugar|sugar ahe|type 2 diabetes|diabetic)\b/gi, "Type 2 Diabetes Mellitus (T2DM)"],
  [/\b(insulin|on insulin|insulin ghetat)\b/gi, "Insulin-Dependent Diabetes"],
  [/\b(hypothyroidism|thyroid ahe|thyroid)\b/gi, "Hypothyroidism"],
  [/\b(hyperthyroidism)\b/gi, "Hyperthyroidism"],

  // श्वसन, दमा आणि ॲलर्जी
  [/\b(asthma|dama ahe|bronchial asthma|dama)\b/gi, "Bronchial Asthma"],
  [/\b(inhaler|asthma pump)\b/gi, "On Inhaler Therapy"],
  [/\b(penicillin allergy|allergy to penicillin)\b/gi, "Known Allergy to Penicillin"],
  [/\b(sulfa allergy|sulpha allergy)\b/gi, "Known Allergy to Sulphonamides"],
  [/\b(drug allergy|allergic to medicines)\b/gi, "Known Drug Allergy"],

  // यकृत, मूत्रपिंड आणि न्यूरोलॉजी
  [/\b(jaundice|kavil zhali hoti|hepatitis|hepatitis b)\b/gi, "H/o Jaundice / Hepatitis"],
  [/\b(kidney problem|kidney disease|ckd)\b/gi, "Chronic Kidney Disease (CKD)"],
  [/\b(dialysis|kidney dialysis)\b/gi, "Undergoing Hemodialysis"],
  [/\b(epilepsy|fits yetat|seizure disorder|mirgi)\b/gi, "Epilepsy / Seizure Disorder"],

  // विशेष अवस्था
  [/\b(pregnant|garodar ahe|pregnancy)\b/gi, "Pregnancy"],
  [/\b(lactating mother|feeding mother|doodh pajte)\b/gi, "Lactating Mother"],
  [/\b(bleeding disorder|rakta thambat nahi)\b/gi, "Bleeding Tendency / Coagulopathy"]
];

// दोन्ही लायब्ररी एकत्र करून प्रोसेस करणारे फंक्शन
export function applyMaharashtraOpdLexicon(text: string): string {
  let processed = text;

  // नावे व आडनावे दुरुस्ती
  for (const [pattern, replacement] of NAME_AND_SURNAME_REPLACEMENTS) {
    processed = processed.replace(pattern, replacement);
  }

  // मेडिकल कंडिशन्स दुरुस्ती
  for (const [pattern, replacement] of SYSTEMIC_MEDICAL_REPLACEMENTS) {
    processed = processed.replace(pattern, replacement);
  }

  return processed;
}