
import { GoogleGenAI } from "@google/genai";
import { Language } from "../types";

// Moved initialization inside the function to ensure up-to-date API key usage as per guidelines.
export const getMissionDebrief = async (score: number, distance: number, livesLost: number, language: Language = 'TR') => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const langNote = language === 'TR' ? "Write the response in Turkish." : "Write the response in English.";
    
    // Always use ai.models.generateContent to query GenAI with both the model name and prompt.
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `You are a high-ranking Commodore from a 1980s retro arcade military command. 
      The pilot just finished a mission in 'River Raid'.
      Stats: 
      Score: ${score}
      Distance reached: ${distance} units
      Lives lost: ${livesLost}
      
      ${langNote}
      Write a short (max 3 sentences) funny and encouraging retro-style debriefing, with a hint of 8-bit nostalgia. 
      End with a classic military sign-off.`,
    });

    // The GenerateContentResponse features a text property (not a method) that directly returns the string output.
    return response.text || (language === 'TR' ? "GÖREV BİTTİ. ANALİZ İÇİN ÜSSE DÖNÜN." : "MISSION OVER. RETURN TO BASE FOR ANALYSIS.");
  } catch (error) {
    console.error("Gemini failed:", error);
    return language === 'TR' ? "AFERİN PİLOT. NEHİR BİR SONRAKİ UÇUŞUNU BEKLİYOR." : "GOOD JOB PILOT. THE RIVER IS WAITING FOR YOUR NEXT RUN.";
  }
};
