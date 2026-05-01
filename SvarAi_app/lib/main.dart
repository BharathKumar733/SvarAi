import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'screens/splash_screen.dart';
import 'services/auth_service.dart';
import 'services/voice_service.dart';

void main() {
  runApp(const MyApp());
}

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => AuthService()),
        ChangeNotifierProxyProvider<AuthService, VoiceService>(
          create: (_) => VoiceService(),
          update: (_, authService, voiceService) {
            voiceService?.setAuthService(authService);
            return voiceService ?? VoiceService();
          },
        ),
      ],
      child: MaterialApp(
        title: 'SvarAI',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          useMaterial3: true,
          brightness: Brightness.dark,
          colorScheme: const ColorScheme.dark(
            primary: Color(0xFF6366F1),
            secondary: Color(0xFF8B5CF6),
            surface: Color(0xFF0F172A),
          ),
        ),
        home: const SplashScreen(),
      ),
    );
  }
}
