class UserModel {
  final String userId;
  final String email;
  final String? username;
  final DateTime? createdAt;

  UserModel({
    required this.userId,
    required this.email,
    this.username,
    this.createdAt,
  });

  factory UserModel.fromJson(Map<String, dynamic> json) {
    return UserModel(
      userId: json['user_id'] ?? json['_id'] ?? '',
      email: json['email'] ?? '',
      username: json['username'],
      createdAt: json['created_at'] != null
          ? DateTime.parse(json['created_at'])
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'user_id': userId,
      'email': email,
      'username': username,
      'created_at': createdAt?.toIso8601String(),
    };
  }
}
