class AppConstants {
  // API Base URL
  static const String baseUrl = 'https://3q5v5r40-8000.inc1.devtunnels.ms';
  
  // API Endpoints
  static const String registerEndpoint = '/api/register';
  static const String loginEndpoint = '/api/login';
  static const String meEndpoint = '/api/me';
  static const String voicesEndpoint = '/api/voices';
  static const String uploadEndpoint = '/api/upload';
  static const String synthesizeEndpoint = '/api/synthesize';
  static const String voiceFileEndpoint = '/api/voice_file';
  
  // Storage Keys
  static const String authTokenKey = 'auth_token';
  static const String userIdKey = 'user_id';
  static const String userEmailKey = 'user_email';
  static const String usernameKey = 'username';
  
  // App Colors (from logo: blue, purple, pink gradient)
  static const int primaryBlue = 0xFF6366F1; // Indigo
  static const int primaryPurple = 0xFF8B5CF6; // Purple
  static const int primaryPink = 0xFFEC4899; // Pink
  static const int backgroundDark = 0xFF0F172A; // Dark blue
  static const int cardBackground = 0xFF1E293B; // Card bg
  static const int textPrimary = 0xFFF8FAFC;
  static const int textSecondary = 0xFF94A3B8;
  static const int successGreen = 0xFF10B981;
  static const int dangerRed = 0xFFEF4444;
  
  // Text Limits
  static const int maxTextLengthEnglish = 10000;
  static const int maxTextLengthNonEnglish = 2500; // Increased limit
  static const int maxRecordingDuration = 120; // seconds
  static const int maxVoicesPerUser = 2;
}
