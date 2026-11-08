import { applyMaharashtraOpdLexicon } from "./maharashtraOpdLexicon";

export interface ParsedOpdData {
  name?: string;
  age?: string;
  gender?: string;
  mobile?: string;
  complaint?: string;
  notes?: string;
}

export function parseMultiFieldVoiceInput(rawText: string): ParsedOpdData {
  const result: ParsedOpdData = {};
  const cleanedText = applyMaharashtraOpdLexicon(rawText);

  // १. वय (Age extraction: "age 45", "45 years old")
  const ageMatch = cleanedText.match(/\b(?:age|वय)\s*[:=]?\s*(\d{1,3})\b/i) ||
                   cleanedText.match(/\b(\d{1,3})\s*(?:years|वर्षे)\b/i);
  if (ageMatch) {
    result.age = ageMatch[1];
  }

  // २. मोबाईल नंबर (१० अंकी क्रमांक शोधणे)
  const phoneMatch = cleanedText.match(/\b(?:mobile|phone|मोबाईल)?\s*[:=]?\s*([6-9]\d{9})\b/i);
  if (phoneMatch) {
    result.mobile = phoneMatch[1];
  }

  // ३. लिंग (Gender: Male/Female)
  if (/\b(male|purush|पुरुष|boy|man)\b/i.test(cleanedText)) {
    result.gender = "Male";
  } else if (/\b(female|mahila|महिला|girl|woman)\b/i.test(cleanedText)) {
    result.gender = "Female";
  }

  // ४. रुग्णाचे नाव (Patient Name)
  const nameMatch = cleanedText.match(/\b(?:patient(?:\s+name)?|नाव)\s*[:=]?\s*([A-Za-z\p{sc=Devanagari}]+(?:\s+[A-Za-z\p{sc=Devanagari}]+)?)/u);
  if (nameMatch) {
    result.name = nameMatch[1].trim();
  }

  // ५. चीफ कंप्लेंट आणि प्रोसिजर (Complaint / Treatment)
  const complaintMatch = cleanedText.match(/\b(?:complaint|pain|chief complaint|त्रास)\s*[:=]?(.*?)(?=\b(?:advise|treatment|notes|rx|$)\b)/i);
  if (complaintMatch) {
    result.complaint = complaintMatch[1].trim();
  }

  const notesMatch = cleanedText.match(/\b(?:advise|treatment|plan|notes|उपचार)\s*[:=]?(.*$)/i);
  if (notesMatch) {
    result.notes = notesMatch[1].trim();
  }

  return result;
}