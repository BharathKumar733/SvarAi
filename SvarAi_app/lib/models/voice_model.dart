class VoiceModel {
  final String voiceId;
  final String userId;
  final String voiceName;
  final String filePath;
  final double duration;
  final DateTime createdAt;
  final bool isActive;

  VoiceModel({
    required this.voiceId,
    required this.userId,
    required this.voiceName,
    required this.filePath,
    required this.duration,
    required this.createdAt,
    this.isActive = true,
  });

  factory VoiceModel.fromJson(Map<String, dynamic> json) {
    return VoiceModel(
      voiceId: json['_id'] ?? json['voice_id'] ?? '',
      userId: json['user_id'] ?? '',
      voiceName: json['voice_name'] ?? '',
      filePath: json['file_path'] ?? '',
      duration: (json['duration'] ?? 0).toDouble(),
      createdAt: json['created_at'] != null
          ? DateTime.parse(json['created_at'])
          : DateTime.now(),
      isActive: json['is_active'] ?? true,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      '_id': voiceId,
      'user_id': userId,
      'voice_name': voiceName,
      'file_path': filePath,
      'duration': duration,
      'created_at': createdAt.toIso8601String(),
      'is_active': isActive,
    };
  }
}
