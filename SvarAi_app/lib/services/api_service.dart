// import 'dart:io'; // Removed for Web compatibility
import 'package:dio/dio.dart';
import '../models/auth_response.dart';
import '../models/user_model.dart';
import '../models/voice_model.dart';
import '../utils/constants.dart';

class ApiService {
  late Dio _dio;
  String? _token;

  ApiService() {
    _dio = Dio(BaseOptions(
      baseUrl: AppConstants.baseUrl,
      connectTimeout: const Duration(seconds: 300),
      receiveTimeout: const Duration(seconds: 300),
    ));

    _dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) {
        if (_token != null) {
          options.headers['Authorization'] = 'Bearer $_token';
        }
        handler.next(options);
      },
    ));
  }

  void setToken(String? token) {
    _token = token;
  }

  // Authentication
  Future<AuthResponse> register({
    required String email,
    required String password,
    String? username,
  }) async {
    final formData = FormData.fromMap({
      'email': email,
      'password': password,
      if (username != null && username.isNotEmpty) 'username': username,
    });

    try {
      final response = await _dio.post(
        AppConstants.registerEndpoint,
        data: formData,
      );
      return AuthResponse.fromJson(response.data);
    } catch (e) {
      throw _handleError(e);
    }
  }

  Future<AuthResponse> login({
    required String email,
    required String password,
  }) async {
    final formData = FormData.fromMap({
      'email': email,
      'password': password,
    });

    try {
      final response = await _dio.post(
        AppConstants.loginEndpoint,
        data: formData,
      );
      return AuthResponse.fromJson(response.data);
    } catch (e) {
      throw _handleError(e);
    }
  }

  Future<UserModel> getCurrentUser() async {
    try {
      final response = await _dio.get(AppConstants.meEndpoint);
      return UserModel.fromJson(response.data);
    } catch (e) {
      throw _handleError(e);
    }
  }

  // Voice Management
  Future<List<VoiceModel>> getVoices() async {
    try {
      final response = await _dio.get(AppConstants.voicesEndpoint);
      final voices = (response.data['voices'] as List)
          .map((v) => VoiceModel.fromJson(v))
          .toList();
      return voices;
    } catch (e) {
      throw _handleError(e);
    }
  }

  Future<VoiceModel> saveVoice({
    required String voiceName,
    required String sessionId,
  }) async {
    final formData = FormData.fromMap({
      'voice_name': voiceName,
      'session_id': sessionId,
    });

    try {
      final response = await _dio.post(
        AppConstants.voicesEndpoint,
        data: formData,
      );
      // Fetch the created voice
      final voices = await getVoices();
      return voices.firstWhere(
        (v) => v.voiceId == response.data['voice_id'],
      );
    } catch (e) {
      throw _handleError(e);
    }
  }

  Future<void> deleteVoice(String voiceId) async {
    try {
      await _dio.delete('${AppConstants.voicesEndpoint}/$voiceId');
    } catch (e) {
      throw _handleError(e);
    }
  }

  Future<Map<String, dynamic>> getVoiceFile(String voiceId) async {
    try {
      final response = await _dio.get('${AppConstants.voiceFileEndpoint}/$voiceId');
      return response.data;
    } catch (e) {
      throw _handleError(e);
    }
  }

  // Upload & Synthesis
  Future<Map<String, dynamic>> uploadAudio({String? path, List<int>? bytes, String filename = 'audio.wav'}) async {
    final formData = FormData.fromMap({
      'file': bytes != null
          ? MultipartFile.fromBytes(bytes, filename: filename)
          : await MultipartFile.fromFile(path!, filename: filename),
    });

    try {
      final response = await _dio.post(
        AppConstants.uploadEndpoint,
        data: formData,
      );
      return response.data;
    } catch (e) {
      throw _handleError(e);
    }
  }

  Future<Map<String, dynamic>> synthesize({
    String? sessionId,
    String? voiceId,
    required String text,
    required String style,
  }) async {
    final formData = FormData.fromMap({
      if (sessionId != null && sessionId.isNotEmpty) 'session_id': sessionId,
      if (voiceId != null && voiceId.isNotEmpty) 'voice_id': voiceId,
      'text': text,
      'style': style,
    });

    try {
      final response = await _dio.post(
        AppConstants.synthesizeEndpoint,
        data: formData,
      );
      return response.data;
    } catch (e) {
      throw _handleError(e);
    }
  }

  String _handleError(dynamic error) {
    if (error is DioException) {
      if (error.response != null) {
        return error.response?.data['detail'] ?? 
               'Server error: ${error.response?.statusCode}';
      } else if (error.type == DioExceptionType.connectionTimeout ||
                 error.type == DioExceptionType.receiveTimeout) {
        return 'Connection timeout. Please check your internet connection.';
      } else if (error.type == DioExceptionType.connectionError) {
        return 'Cannot connect to server. Please check if the backend is running.';
      }
    }
    return error.toString();
  }
}
