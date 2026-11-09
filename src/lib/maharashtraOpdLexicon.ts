// ================= १. क्लिनिकल व दंतवैद्यकीय औषधे (Dental Pharmacopoeia) =================
export const PHARMA_MEDICINE_MAP: [RegExp, string][] = [
  // अँटिबायोटिक्स (Antibiotics)
  [/\b(amoxiclav|augmentin|moxikind cv|amoxyclav|amoxicillin clavulanate|अमोक्सिक्लाव|ऑगमेंटिन)\b/gi, "Tab. Amoxiclav 625mg"],
  [/\b(amox|amoxicillin|amoxycillin|मोक्स|अमोक्सिसिलिन)\b/gi, "Cap. Amoxicillin 500mg"],
  [/\b(metrogyl|flagyl|metronidazole|मेट्रोजिल|मेट्रो)\b/gi, "Tab. Metrogyl 400mg"],
  [/\b(clavam 625|clavam)\b/gi, "Tab. Clavam 625mg"],
  [/\b(cefixime|zifi|taxim o|झिफाय|टॅक्सिम ओ)\b/gi, "Tab. Cefixime 200mg"],
  [/\b(dalacin c|clindamycin|क्लिंडामायसिन)\b/gi, "Cap. Clindamycin 300mg"],
  [/\b(azithromycin|azithral|एझिथ्रोमायसिन|अझिथ्रल)\b/gi, "Tab. Azithral 500mg"],

  // वेदनाशामक व सूज कमी करणारी औषधे (Analgesics & Anti-inflammatory)
  [/\b(zerodol sp|zerodol s p|झिरोडॉल एसपी|झिरोडोल एसपी)\b/gi, "Tab. Zerodol-SP"],
  [/\b(zerodol p|zerodol|झिरोडॉल पी)\b/gi, "Tab. Zerodol-P"],
  [/\b(ketorol dt|ketorol|ketorolac|केटोरॉल डीटी|केटोरॉल)\b/gi, "Tab. Ketorol-DT (Dispersible)"],
  [/\b(ultracet|tramadol|अल्ट्रासेट)\b/gi, "Tab. Ultracet"],
  [/\b(combiflam|ibuprofen|कॉम्बीफ्लॅम)\b/gi, "Tab. Combiflam"],
  [/\b(paracetamol|dolo 650|dolo|डोलो|पॅरासिटामॉल)\b/gi, "Tab. Dolo 650mg"],
  [/\b(voveran 50|voveran sr|diclofenac|व्होव्हेरान)\b/gi, "Tab. Voveran 50mg"],
  [/\b(chymoheal|chymoral forte|trypsin chymotrypsin|चायमोराल)\b/gi, "Tab. Chymoral Forte"],

  // ॲन्टॅसिड्स आणि गॅस्ट्रोप्रोटेक्टिव्ह (Antacids & PPIs)
  [/\b(pantocid dsr|pan d|pantop d|पॅन डी|पॅन्टॉसिड)\b/gi, "Cap. Pan-D (Before Food)"],
  [/\b(pan 40|pantocid 40|pantoprazole|पॅन ४०)\b/gi, "Tab. Pan 40mg"],
  [/\b(rantac|ranitidine|रॅन्टक)\b/gi, "Tab. Rantac 150mg"],
  [/\b(omiz|omeprazole|ओमेझ)\b/gi, "Cap. Omez 20mg"],

  // माउथवॉश आणि गम पेंट (Mouthwashes, Gels & Local Application)
  [/\b(chlorhexidine|clohex|hexidine|माउथवॉश|क्लोरहेक्सिडिन)\b/gi, "Chlorhexidine 0.2% Mouthwash (10ml twice daily)"],
  [/\b(betadine gargle|povidone iodine mouthwash)\b/gi, "Betadine 2% Gargle"],
  [/\b(dologel ct|mucopain|stoma gel|मुकोपेन|डोलोजेल)\b/gi, "Mucopain / Dologel CT (Topical Gel)"],
  [/\b(thermokind|sensodyne|dentoshine|सेन्सोडाइन)\b/gi, "Sensodyne Rapid Relief Toothpaste"],
  [/\b(kenacort|triamcinolone oral paste|केनाकॉर्ट)\b/gi, "Kenacort 0.1% Oral Paste"],

  // औषधांच्या वेळा व डोसेस (Frequencies & Dosage Formats)
  [/\b(divasatoon teen vela|teen vela|thrice a day|tid|तीन वेळा|दिवसातून तीन वेळा)\b/gi, "1-1-1 (TDS) x 3 days"],
  [/\b(divasatoon don vela|don vela|twice a day|bid|दोन वेळा|दिवसातून दोन वेळा)\b/gi, "1-0-1 (BD) x 3 days"],
  [/\b(ekch goli|ek vela|once a day|od|एक वेळा|दिवसातून एक वेळ)\b/gi, "1-0-0 (OD) x 3 days"],
  [/\b(jevananantar|jevan nantar|after food|जेवणानंतर)\b/gi, "After Food"],
  [/\b(jevanapoorvi|jevana aadhi|empty stomach|before food|जेवणापूर्वी)\b/gi, "Before Food (Empty Stomach)"],
  [/\b(garaj aslyas|emergency madhe|sos|गरज असल्यास)\b/gi, "SOS (When Needed for Severe Pain)"]
];

// ================= २. दंतवैद्यकीय निदान व क्लिनिकल संज्ञा (Dental Terminology) =================
export const DENTAL_CLINICAL_MAP: [RegExp, string][] = [
  // 🌟 SQA FIX: Specific Whisper mis-transcriptions and complex clinical terms
  [/\b(dye laser essence|die laser essence|dilaceration|डायलॅसरेशन)\b/gi, "Dilaceration"],
  [/\b(grossly decayed|crossly decayed|गॉसली डिकेड)\b/gi, "Grossly Decayed"],
  [/\b(root piece|route piece|रूट पीस)\b/gi, "Root Piece"],
  [/\b(b m p|bmp|biomechanical preparation)\b/gi, "Biomechanical Preparation (BMP)"],
  [/\b(r v g|rvg|आर व्ही जी)\b/gi, "RVG Radiograph"],
  
  [/\b(route can all|route canal|root can all|rct|आरसीटी|रूट कॅनॉल)\b/gi, "Root Canal Treatment (RCT)"],
  [/\b(pulp it is|pulpitis|पलपायटिस)\b/gi, "Irreversible Pulpitis"],
  [/\b(abscess|periapical abscess|pus ahe|पू भरला|सूज आणि पू)\b/gi, "Periapical Abscess with Draining Sinus"],
  [/\b(gingivitis|bleeding gums|masudyamadhun rakt|हिरड्यातून रक्त)\b/gi, "Generalized Chronic Marginal Gingivitis"],
  [/\b(periodontitis|halnare daat|हालणारे दात|पायोरिया)\b/gi, "Chronic Generalized Periodontitis"],
  [/\b(cavity|caries|keed lagli|दात किडला|कीड लागली)\b/gi, "Dental Caries with Enamel/Dentin Breakdown"],
  [/\b(third molar pain|wisdom tooth|akkal daad|अक्कलदाढ दुखते|अक्कलदाढ)\b/gi, "Impacted Third Molar (Pericoronitis)"],
  [/\b(attrition|abrasion|ghaslele daat|दात घासले)\b/gi, "Severe Cervical Abrasion / Attrition"],
  [/\b(scaling|cleaning|teeth cleaning|दात साफ करणे)\b/gi, "Full Mouth Ultrasonic Scaling & Polishing"],
  [/\b(extraction|daat kadhne|दात काढणे)\b/gi, "Therapeutic Tooth Extraction"],
  [/\b(filling|composite filling|cement bharne|सिमेंट भरणे)\b/gi, "Composite Resin Restoration (Light Cure)"],
  [/\b(iopa|x ray|daatacha photo|एक्स रे|आयओपीए)\b/gi, "Digital Diagnostic IOPA Radiograph"],
  [/\b(complete denture|khatpat daat|बत्तीशी|कवळी)\b/gi, "Complete Acrylic Denture Prosthesis"],
  [/\b(zirconia crown|cap basavne|कॅप बसवणे|झिर्कोनिया)\b/gi, "Monolithic Zirconia Crown Prosthesis"]
];

// ================= ३. महाराष्ट्रातील आधुनिक, पारंपरिक, मुस्लिम नावे व आडनावे =================
export const CONTEMPORARY_NAMES_MAP: [RegExp, string][] = [
  // ग्रामीण व बोलभाषेतील दुरुस्त्या
  [/\b(बालासाहेद|balasahed)\b/gi, "बाळासाहेब"],
  [/\b(शेव|shev)\b/gi, "शिव"],
  [/\b(रामकिसण|ramkisan)\b/gi, "रामकिशन"],
  [/\b(शमकर|shamkar|sankar)\b/gi, "शंकर"],
  [/\b(रुगमी|rugmi)\b/gi, "रुक्मिणी"],
  [/\b(पारवती)\b/gi, "पार्वती"],
  [/\b(नावा देखा चाहता है|नाव देखना चाहता)\b/gi, "नाव पाहायचे आहे"],

  // आधुनिक व ट्रेंडिंग मुलांची नावे (Contemporary Boys)
  [/\b(aarav|arav)\b/gi, "Aarav"],
  [/\b(vivaan|viwan|vivan)\b/gi, "Vivaan"],
  [/\b(advik|aadwik|aadvik)\b/gi, "Advik"],
  [/\b(reyaan|reyansh|rayansh)\b/gi, "Reyansh"],
  [/\b(ayaan|ayan)\b/gi, "Ayaan"],
  [/\b(atharv|atharva)\b/gi, "Atharva"],
  [/\b(vedant|vedanth)\b/gi, "Vedant"],
  [/\b(arnav|aarnav)\b/gi, "Arnav"],
  [/\b(shaurya|shourya)\b/gi, "Shaurya"],
  [/\b(dhairya)\b/gi, "Dhairya"],
  [/\b(aarush|arush)\b/gi, "Aarush"],
  [/\b(kabir)\b/gi, "Kabir"],
  [/\b(ishaan|ishan)\b/gi, "Ishaan"],
  [/\b(samarth)\b/gi, "Samarth"],
  [/\b(swaraj)\b/gi, "Swaraj"],
  [/\b(sairaj|sai raj)\b/gi, "Sairaj"],
  [/\b(rajveer)\b/gi, "Rajveer"],
  [/\b(yug)\b/gi, "Yug"],
  [/\b(shlok|slok)\b/gi, "Shlok"],
  [/\b(anvay|anway)\b/gi, "Anvay"],
  [/\b(ojas|ojus)\b/gi, "Ojas"],
  [/\b(rudra|rudransh)\b/gi, "Rudransh"],
  [/\b(shivansh)\b/gi, "Shivansh"],
  [/\b(param)\b/gi, "Param"],
  [/\b(viraj)\b/gi, "Viraj"],
  [/\b(soham)\b/gi, "Soham"],
  [/\b(om|aum)\b/gi, "Om"],
  [/\b(yash)\b/gi, "Yash"],

  // आधुनिक व ट्रेंडिंग मुलींची नावे (Contemporary Girls)
  [/\b(aanvi|anvi)\b/gi, "Anvi"],
  [/\b(aaradhya|aradhya)\b/gi, "Aaradhya"],
  [/\b(aadhya|adhya)\b/gi, "Aadhya"],
  [/\b(saanvi|sanvi)\b/gi, "Saanvi"],
  [/\b(myra|mira)\b/gi, "Myra"],
  [/\b(kiara|kiyara)\b/gi, "Kiara"],
  [/\b(ira|eera)\b/gi, "Ira"],
  [/\b(ananya)\b/gi, "Ananya"],
  [/\b(avani|avni)\b/gi, "Avani"],
  [/\b(diya|deeya)\b/gi, "Diya"],
  [/\b(siya|seeya)\b/gi, "Siya"],
  [/\b(riddhi)\b/gi, "Riddhi"],
  [/\b(siddhi)\b/gi, "Siddhi"],
  [/\b(anika|aanika)\b/gi, "Anika"],
  [/\b(pari)\b/gi, "Pari"],
  [/\b(tanisha)\b/gi, "Tanisha"],
  [/\b(navya)\b/gi, "Navya"],
  [/\b(swara)\b/gi, "Swara"],
  [/\b(spruha)\b/gi, "Spruha"],
  [/\b(saee|sai)\b/gi, "Sai"],
  [/\b(sharanya)\b/gi, "Sharanya"],
  [/\b(samruddhi)\b/gi, "Samruddhi"],
  [/\b(shreya)\b/gi, "Shreya"],
  [/\b(tanvi)\b/gi, "Tanvi"],

  // लोकप्रिय पुरुष व महिला नावे (Young & Adult Men/Women)
  [/\b(dnyaneshwar|dnyanesh|the nation war|the nation)\b/gi, "Dnyaneshwar"],
  [/\b(tukaram|to karam)\b/gi, "Tukaram"],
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
  [/\b(rahul)\b/gi, "Rahul"],
  [/\b(rohit)\b/gi, "Rohit"],
  [/\b(ajay)\b/gi, "Ajay"],
  [/\b(vijay)\b/gi, "Vijay"],
  [/\b(akshay)\b/gi, "Akshay"],
  [/\b(swapnil)\b/gi, "Swapnil"],
  [/\b(suraj)\b/gi, "Suraj"],
  [/\b(prashant)\b/gi, "Prashant"],
  [/\b(sandeep|sandip)\b/gi, "Sandip"],
  [/\b(santosh)\b/gi, "Santosh"],
  [/\b(sunil)\b/gi, "Sunil"],
  [/\b(anil)\b/gi, "Anil"],
  [/\b(mandakini)\b/gi, "Mandakini"],
  [/\b(kaushalya)\b/gi, "Kaushalya"],
  [/\b(draupada|droupadi)\b/gi, "Draupada"],
  [/\b(janabai)\b/gi, "Janabai"],
  [/\b(sakhubai)\b/gi, "Sakhubai"],
  [/\b(prayagbai|prayog bai)\b/gi, "Prayagbai"],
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
  [/\b(pooja|puja)\b/gi, "Pooja"],
  [/\b(neha)\b/gi, "Neha"],
  [/\b(monika)\b/gi, "Monika"],
  [/\b(komal)\b/gi, "Komal"],
  [/\b(sonali)\b/gi, "Sonali"],
  [/\b(shital|sheetal)\b/gi, "Sheetal"],
  [/\b(swati)\b/gi, "Swati"],
  [/\b(archana)\b/gi, "Archana"],

  // आधुनिक व पारंपरिक मुस्लिम नावे (Muslim Community Names)
  [/\b(ayaan|ayan)\b/gi, "Ayaan"],
  [/\b(zaid|zayd)\b/gi, "Zaid"],
  [/\b(arham)\b/gi, "Arham"],
  [/\b(rehan|rayhan)\b/gi, "Rehan"],
  [/\b(daniyal)\b/gi, "Daniyal"],
  [/\b(faizan)\b/gi, "Faizan"],
  [/\b(farhan)\b/gi, "Farhan"],
  [/\b(armaan|arman)\b/gi, "Armaan"],
  [/\b(altaf|all taff)\b/gi, "Altaf"],
  [/\b(imran|emran)\b/gi, "Imran"],
  [/\b(irfan|erfan)\b/gi, "Irfan"],
  [/\b(rizwan|rijwan)\b/gi, "Rizwan"],
  [/\b(azhar|ajhar)\b/gi, "Azhar"],
  [/\b(salman)\b/gi, "Salman"],
  [/\b(sohel|sohail)\b/gi, "Sohail"],
  [/\b(sameer|samir)\b/gi, "Sameer"],
  [/\b(sajid)\b/gi, "Sajid"],
  [/\b(ashraf)\b/gi, "Ashraf"],
  [/\b(juneid|junaid|juned)\b/gi, "Junaid"],
  [/\b(tanveer|tanvir)\b/gi, "Tanveer"],
  [/\b(ayesha|aisha)\b/gi, "Ayesha"],
  [/\b(zoya)\b/gi, "Zoya"],
  [/\b(inaya|inaaya)\b/gi, "Inaya"],
  [/\b(aira|ayra)\b/gi, "Ayra"],
  [/\b(myra|maira)\b/gi, "Maira"],
  [/\b(aliza)\b/gi, "Aliza"],
  [/\b(sara|sarah)\b/gi, "Sara"],
  [/\b(farhana)\b/gi, "Farhana"],
  [/\b(yasmeen|yasmin)\b/gi, "Yasmin"],
  [/\b(shabana)\b/gi, "Shabana"],
  [/\b(parveen|parvin)\b/gi, "Parveen"],
  [/\b(nazia|najiya)\b/gi, "Nazia"],
  [/\b(rukhsar|ruksar)\b/gi, "Rukhsar"],
  [/\b(tabassum)\b/gi, "Tabassum"],
  [/\b(sajida)\b/gi, "Sajida"],

  // आडनावे (Surnames)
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
  [/\b(gaikwad|gayakwad)\b/gi, "Gaikwad"],
  [/\b(more|morey)\b/gi, "More"],
  [/\b(bhosale|bhosle)\b/gi, "Bhosale"],
  [/\b(chavan)\b/gi, "Chavan"],
  [/\b(jadhav)\b/gi, "Jadhav"],
  [/\b(thakur)\b/gi, "Thakur"],
  [/\b(sayyad|sayed|syed)\b/gi, "Sayyad"],
  [/\b(shaikh|sheikh|shake)\b/gi, "Shaikh"],
  [/\b(pathan)\b/gi, "Pathan"],
  [/\b(bagwan)\b/gi, "Bagwan"],
  [/\b(inamdar)\b/gi, "Inamdar"],
  [/\b(qureshi)\b/gi, "Qureshi"],
  [/\b(tamboli)\b/gi, "Tamboli"],
  [/\b(qazi|kazi)\b/gi, "Kazi"],
  [/\b(mulla)\b/gi, "Mulla"],
  [/\b(ansari)\b/gi, "Ansari"],
  [/\b(khan)\b/gi, "Khan"]
];

// ================= ४. सर्वसमावेशक सिस्टेमिक मेडिकल हिस्ट्री डिक्शनरी =================
export const COMPREHENSIVE_MEDICAL_MAP: [RegExp, string][] = [
  // कार्डिओव्हॅस्क्युलर (हार्ट व बीपी)
  [/\b(bp|bp ahe|blood pressure|high bp|high blood pressure|hypertension)\b/gi, "Hypertension (HTN)"],
  [/\b(low bp|low blood pressure|hypotension)\b/gi, "Hypotension"],
  [/\b(heart attack|heart attack aala hota|myocardial infarction|mi)\b/gi, "H/o Myocardial Infarction (MI)"],
  [/\b(angioplasty|heart stenting|stent takla ahe)\b/gi, "H/o Angioplasty (Stented)"],
  [/\b(bypass surgery|heart bypass|cabg)\b/gi, "H/o CABG (Heart Bypass)"],
  [/\b(blood thinner|rakta patal honyachi goli|ecosprin|clopidogrel|on ecosprin)\b/gi, "On Antiplatelet Therapy (Ecosprin)"],
  [/\b(warfarin|anticoagulant therapy|acitrom)\b/gi, "On Anticoagulant Therapy"],
  [/\b(pacemaker|heart pacemaker)\b/gi, "Cardiac Pacemaker Implantation"],
  [/\b(congestive heart failure|heart failure|chf)\b/gi, "Congestive Heart Failure (CHF)"],
  [/\b(rheumatic heart disease|rhd)\b/gi, "Rheumatic Heart Disease (RHD) - Infective Endocarditis Prophylaxis Required"],
  [/\b(valvular heart disease|valve replacement)\b/gi, "Prosthetic Heart Valve Replacement"],

  // एंडोक्राइन (मधुमेह, थायरॉईड)
  [/\b(diabetes|sugar|sugar ahe|type 2 diabetes|diabetic)\b/gi, "Type 2 Diabetes Mellitus (T2DM)"],
  [/\b(type 1 diabetes|t1dm)\b/gi, "Type 1 Diabetes Mellitus"],
  [/\b(insulin|on insulin|insulin ghetat)\b/gi, "Insulin-Dependent Diabetes Mellitus"],
  [/\b(hypothyroidism|thyroid ahe|thyroid|thyronorm)\b/gi, "Hypothyroidism (On Thyronorm)"],
  [/\b(hyperthyroidism)\b/gi, "Hyperthyroidism"],

  // श्वसन व फुफ्फुस (Respiratory)
  [/\b(asthma|dama ahe|bronchial asthma|dama)\b/gi, "Bronchial Asthma"],
  [/\b(inhaler|asthma pump|pump ghetat)\b/gi, "On Inhaler Therapy"],
  [/\b(copd|chronic bronchitis)\b/gi, "COPD"],
  [/\b(tuberculosis|tb|tb jhala hota)\b/gi, "H/o Tuberculosis (Completed ATT)"],

  // ॲलर्जी व औषधांची रिॲक्शन (Allergies)
  [/\b(penicillin allergy|allergy to penicillin)\b/gi, "Known Allergy to Penicillin (Use Macrolides)"],
  [/\b(sulfa allergy|sulpha allergy)\b/gi, "Known Allergy to Sulphonamides"],
  [/\b(nsaid allergy|painkiller allergy)\b/gi, "Known Allergy to NSAIDs"],
  [/\b(local anesthesia allergy|la allergy)\b/gi, "Reported Local Anesthetic Sensitivity"],
  [/\b(drug allergy|allergic to medicines)\b/gi, "Known Drug Allergy"],

  // यकृत, मूत्रपिंड व रक्तविकार (Hepatic, Renal, Hematology)
  [/\b(jaundice|kavil zhali hoti|hepatitis|hepatitis b)\b/gi, "H/o Jaundice / Hepatitis"],
  [/\b(hepatitis c|hep c)\b/gi, "Hepatitis C Positive"],
  [/\b(kidney problem|kidney disease|ckd)\b/gi, "Chronic Kidney Disease (CKD)"],
  [/\b(dialysis|kidney dialysis)\b/gi, "Undergoing Hemodialysis"],
  [/\b(bleeding disorder|rakta thambat nahi|hemophilia)\b/gi, "Bleeding Tendency / Hemophilia"],
  [/\b(severe anemia|anemic|rakta kami ahe)\b/gi, "Severe Anemia"],
  [/\b(thalassemia|thalassemia minor)\b/gi, "Thalassemia Carrier"],

  // न्यूरोलॉजी व हाडांचे विकार (Neuro & Bone)
  [/\b(epilepsy|fits yetat|seizure disorder|mirgi)\b/gi, "Epilepsy / Seizure Disorder"],
  [/\b(stroke|paralysis|lakva)\b/gi, "H/o Cerebrovascular Accident (Stroke / Hemiplegia)"],
  [/\b(osteoporosis|bisphosphonate|on bisphosphonates)\b/gi, "Osteoporosis (On Bisphosphonate Therapy - MRONJ Risk)"],

  // ऑन्कोलॉजी आणि विशेष अवस्था
  [/\b(cancer history|chemotherapy|radiotherapy|radiation to head and neck)\b/gi, "H/o Cancer / Post-Head & Neck Radiotherapy"],
  [/\b(pregnant|garodar ahe|pregnancy)\b/gi, "Pregnancy (Evaluate Trimester)"],
  [/\b(lactating mother|feeding mother|doodh pajte)\b/gi, "Lactating Mother"],
  [/\b(tobacco chewer|gutkha|masala)\b/gi, "Habit: Chronic Smokeless Tobacco / Gutkha Chewer"],
  [/\b(cigarette smoker|bidi)\b/gi, "Habit: Chronic Cigarette / Bidi Smoker"],
  [/\b(alcohol history|alcohol consumption)\b/gi, "Habit: Alcohol Intake"]
];

export function applyMaharashtraOpdLexicon(text: string): string {
  let processed = text;
  
  // १. औषधे आणि डोसेस (Dental Medicines)
  for (const [pattern, replacement] of PHARMA_MEDICINE_MAP) {
    processed = processed.replace(pattern, replacement);
  }

  // २. क्लिनिकल संज्ञा व आजार (Procedures)
  for (const [pattern, replacement] of DENTAL_CLINICAL_MAP) {
    processed = processed.replace(pattern, replacement);
  }

  // ३. कंटेम्पररी नावे व आडनावे (All Regional Names & Surnames)
  for (const [pattern, replacement] of CONTEMPORARY_NAMES_MAP) {
    processed = processed.replace(pattern, replacement);
  }

  // ४. सिस्टेमिक आजार (All Systemic Medical Conditions)
  for (const [pattern, replacement] of COMPREHENSIVE_MEDICAL_MAP) {
    processed = processed.replace(pattern, replacement);
  }

  return processed;
}