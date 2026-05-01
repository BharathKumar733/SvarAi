import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/user_model.dart';
import '../utils/constants.dart';
import 'api_service.dart';

class AuthService extends ChangeNotifier {
  final ApiService _apiService = ApiService();
  UserModel? _currentUser;
  String? _token;

  UserModel? get currentUser => _currentUser;
  String? get token => _token;
  bool get isAuthenticated => _token != null && _currentUser != null;

  Future<void> initialize() async {
    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString(AppConstants.authTokenKey);
    
    if (_token != null) {
      _apiService.setToken(_token);
      try {
        _currentUser = await _apiService.getCurrentUser();
      notifyListeners();
      } catch (e) {
        // Token invalid, clear it
        await logout();
      }
    }
  }

  Future<void> login(String email, String password) async {
    final response = await _apiService.login(email: email, password: password);
    _token = response.accessToken;
    _apiService.setToken(_token);
    
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(AppConstants.authTokenKey, _token!);
    await prefs.setString(AppConstants.userIdKey, response.userId);
    await prefs.setString(AppConstants.userEmailKey, response.email);
    if (response.username != null) {
      await prefs.setString(AppConstants.usernameKey, response.username!);
    }
    
    _currentUser = await _apiService.getCurrentUser();
    notifyListeners();
  }

  Future<void> register(String email, String password, {String? username}) async {
    final response = await _apiService.register(
      email: email,
      password: password,
      username: username,
    );
    _token = response.accessToken;
    _apiService.setToken(_token);
    
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(AppConstants.authTokenKey, _token!);
    await prefs.setString(AppConstants.userIdKey, response.userId);
    await prefs.setString(AppConstants.userEmailKey, response.email);
    if (response.username != null) {
      await prefs.setString(AppConstants.usernameKey, response.username!);
    }
    
    _currentUser = await _apiService.getCurrentUser();
    notifyListeners();
  }

  Future<void> logout() async {
    _token = null;
    _currentUser = null;
    _apiService.setToken(null);
    
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(AppConstants.authTokenKey);
    await prefs.remove(AppConstants.userIdKey);
    await prefs.remove(AppConstants.userEmailKey);
    await prefs.remove(AppConstants.usernameKey);
    notifyListeners();
  }
}
