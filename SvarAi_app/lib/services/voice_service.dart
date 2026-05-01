import 'package:flutter/foundation.dart';
import '../models/voice_model.dart';
import 'api_service.dart';
import 'auth_service.dart';

class VoiceService extends ChangeNotifier {
  final ApiService _apiService = ApiService();
  final List<VoiceModel> _voicesList = [];
  VoiceModel? _selectedVoiceModel;
  AuthService? _authService;

  List<VoiceModel> get voices => List.unmodifiable(_voicesList);
  VoiceModel? get selectedVoice => _selectedVoiceModel;

  void setAuthService(AuthService authService) {
    _authService = authService;
    if (authService.token != null) {
      _apiService.setToken(authService.token);
    }
  }

  Future<void> loadVoices() async {
    if (_authService?.token == null) return;
    try {
      _voicesList.clear();
      _voicesList.addAll(await _apiService.getVoices());
      notifyListeners();
    } catch (e) {
      rethrow;
    }
  }

  Future<VoiceModel> saveVoice(String voiceName, String sessionId) async {
    try {
      final voice = await _apiService.saveVoice(
        voiceName: voiceName,
        sessionId: sessionId,
      );
      await loadVoices();
      notifyListeners();
      return voice;
    } catch (e) {
      rethrow;
    }
  }

  Future<void> deleteVoice(String voiceId) async {
    try {
      await _apiService.deleteVoice(voiceId);
      _voicesList.removeWhere((v) => v.voiceId == voiceId);
      if (_selectedVoiceModel?.voiceId == voiceId) {
        _selectedVoiceModel = null;
      }
      notifyListeners();
    } catch (e) {
      rethrow;
    }
  }

  void selectVoice(VoiceModel voice) {
    _selectedVoiceModel = voice;
    notifyListeners();
  }

  void clearSelection() {
    _selectedVoiceModel = null;
    notifyListeners();
  }
}
