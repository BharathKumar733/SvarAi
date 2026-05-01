class AuthResponse {
  final String accessToken;
  final String tokenType;
  final String userId;
  final String email;
  final String? username;

  AuthResponse({
    required this.accessToken,
    required this.tokenType,
    required this.userId,
    required this.email,
    this.username,
  });

  factory AuthResponse.fromJson(Map<String, dynamic> json) {
    return AuthResponse(
      accessToken: json['access_token'] ?? '',
      tokenType: json['token_type'] ?? 'bearer',
      userId: json['user_id'] ?? '',
      email: json['email'] ?? '',
      username: json['username'],
    );
  }
}
