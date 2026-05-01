import '../utils/constants.dart';

class LanguageDetector {
  // Simple heuristic: if > 10% characters are non-ASCII, assume non-English
  // This covers Chinese, Hindi, Arabic, etc.
  static bool isLikelyEnglish(String text) {
    if (text.isEmpty) return true;
    
    final nonAsciiCount = RegExp(r'[^\x00-\x7F]').allMatches(text).length;
    final ratio = nonAsciiCount / text.length;
    
    // If less than 10% non-ASCII, likely English
    return ratio < 0.1;
  }
  
  static int getTextLimit(String text) {
    if (isLikelyEnglish(text)) {
      return AppConstants.maxTextLengthEnglish;
    }
    return AppConstants.maxTextLengthNonEnglish;
  }
}
