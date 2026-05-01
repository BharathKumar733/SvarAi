import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../utils/constants.dart';
import '../widgets/glass_container.dart';
import '../widgets/gradient_button.dart';
import '../services/auth_service.dart';
import '../services/voice_service.dart';
import 'login_screen.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  bool _isLoading = true;
  List<Map<String, dynamic>> _voices = [];

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    try {
      final voiceService = Provider.of<VoiceService>(context, listen: false);
      final authService = Provider.of<AuthService>(context, listen: false);
      voiceService.setAuthService(authService);
      await voiceService.loadVoices();
      setState(() {
        _voices = voiceService.voices.map((v) => {
          'id': v.voiceId,
          'name': v.voiceName,
          'duration': v.duration,
          'createdAt': v.createdAt,
        }).toList();
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _isLoading = false;
      });
    }
  }

  Future<void> _deleteVoice(String voiceId) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: const Color(AppConstants.cardBackground),
        title: const Text(
          'Delete Voice',
          style: TextStyle(color: Color(AppConstants.textPrimary)),
        ),
        content: const Text(
          'Are you sure you want to delete this voice?',
          style: TextStyle(color: Color(AppConstants.textSecondary)),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            style: TextButton.styleFrom(
              foregroundColor: const Color(AppConstants.dangerRed),
            ),
            child: const Text('Delete'),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      try {
        final voiceService = Provider.of<VoiceService>(context, listen: false);
        await voiceService.deleteVoice(voiceId);
        await _loadData();
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Voice deleted successfully'),
              backgroundColor: Color(AppConstants.successGreen),
            ),
          );
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Failed to delete voice: $e'),
              backgroundColor: const Color(AppConstants.dangerRed),
            ),
          );
        }
      }
    }
  }

  Future<void> _logout() async {
    final authService = Provider.of<AuthService>(context, listen: false);
    await authService.logout();
    if (!mounted) return;
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute(builder: (_) => const LoginScreen()),
      (route) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    final authService = Provider.of<AuthService>(context);
    final user = authService.currentUser;

    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              Color(AppConstants.backgroundDark),
              Color(0xFF1E293B),
            ],
          ),
        ),
        child: SafeArea(
          child: Column(
            children: [
              // Header
              Padding(
                padding: const EdgeInsets.all(16),
                child: Row(
                  children: [
                    IconButton(
                      icon: const Icon(
                        Icons.arrow_back,
                        color: Color(AppConstants.textPrimary),
                      ),
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                    const SizedBox(width: 8),
                    const Text(
                      'Profile',
                      style: TextStyle(
                        fontSize: 24,
                        fontWeight: FontWeight.bold,
                        color: Color(AppConstants.textPrimary),
                      ),
                    ),
                  ],
                ),
              ),
              // Content
              Expanded(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    children: [
                      // User Info Card
                      GlassContainer(
                        padding: const EdgeInsets.all(24),
                        child: Column(
                          children: [
                            // Avatar
                            Container(
                              width: 100,
                              height: 100,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                gradient: const LinearGradient(
                                  colors: [
                                    Color(AppConstants.primaryBlue),
                                    Color(AppConstants.primaryPurple),
                                  ],
                                ),
                              ),
                              child: const Icon(
                                Icons.person,
                                size: 50,
                                color: Colors.white,
                              ),
                            ),
                            const SizedBox(height: 16),
                            // User Name
                            Text(
                              user?.username ?? user?.email.split('@')[0] ?? 'User',
                              style: const TextStyle(
                                fontSize: 24,
                                fontWeight: FontWeight.bold,
                                color: Color(AppConstants.textPrimary),
                              ),
                            ),
                            const SizedBox(height: 4),
                            // Email
                            Text(
                              user?.email ?? '',
                              style: const TextStyle(
                                fontSize: 14,
                                color: Color(AppConstants.textSecondary),
                              ),
                              ),
                            if (user?.createdAt != null) ...[
                              const SizedBox(height: 8),
                              Text(
                                'Member since ${_formatDate(user!.createdAt!)}',
                                style: TextStyle(
                                  fontSize: 12,
                                  color: const Color(AppConstants.textSecondary)
                                      .withOpacity(0.7),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                      const SizedBox(height: 24),
                      // Voices Section
                      GlassContainer(
                        padding: const EdgeInsets.all(24),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                const Text(
                                  'My Voices',
                                  style: TextStyle(
                                    fontSize: 20,
                                    fontWeight: FontWeight.bold,
                                    color: Color(AppConstants.textPrimary),
                                  ),
                                ),
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 12,
                                    vertical: 6,
                                  ),
                                  decoration: BoxDecoration(
                                    color: _voices.length >=
                                            AppConstants.maxVoicesPerUser
                                        ? const Color(AppConstants.dangerRed)
                                            .withOpacity(0.2)
                                        : const Color(AppConstants.successGreen)
                                            .withOpacity(0.2),
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Text(
                                    '${_voices.length}/${AppConstants.maxVoicesPerUser}',
                                    style: TextStyle(
                                      color: _voices.length >=
                                              AppConstants.maxVoicesPerUser
                                          ? const Color(AppConstants.dangerRed)
                                          : const Color(AppConstants.successGreen),
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 16),
                            if (_isLoading)
                              const Center(
                                child: CircularProgressIndicator(),
                              )
                            else if (_voices.isEmpty)
                              Container(
                                padding: const EdgeInsets.all(32),
                                decoration: BoxDecoration(
                                  color: Colors.white.withOpacity(0.05),
                                  borderRadius: BorderRadius.circular(12),
                                  border: Border.all(
                                    color: Colors.white.withOpacity(0.1),
                                    style: BorderStyle.solid,
                                  ),
                                ),
                                child: Column(
                                  children: [
                                    Icon(
                                      Icons.voice_chat,
                                      size: 48,
                                      color: const Color(AppConstants.textSecondary)
                                          .withOpacity(0.5),
                                    ),
                                    const SizedBox(height: 16),
                                    Text(
                                      'No voices saved yet',
                                      style: TextStyle(
                                        color: const Color(AppConstants.textSecondary)
                                            .withOpacity(0.7),
                                        fontSize: 14,
                                      ),
                                    ),
                                  ],
                                ),
                              )
                            else
                              ..._voices.map((voice) => _buildVoiceItem(voice)),
                          ],
                        ),
                      ),
                      const SizedBox(height: 24),
                      // Logout Button
                      GradientButton(
                        text: 'Log Out',
                        onPressed: _logout,
                        icon: Icons.logout,
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildVoiceItem(Map<String, dynamic> voice) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white.withOpacity(0.05),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: Colors.white.withOpacity(0.1),
        ),
      ),
      child: Row(
        children: [
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [
                  Color(AppConstants.primaryBlue),
                  Color(AppConstants.primaryPurple),
                ],
              ),
              borderRadius: BorderRadius.circular(24),
            ),
            child: const Icon(
              Icons.mic,
              color: Colors.white,
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  voice['name'] ?? 'Untitled Voice',
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                    color: Color(AppConstants.textPrimary),
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'Duration: ${_formatDuration(voice['duration'] ?? 0)}',
                  style: const TextStyle(
                    fontSize: 12,
                    color: Color(AppConstants.textSecondary),
                  ),
                ),
              ],
            ),
          ),
          IconButton(
            icon: const Icon(
              Icons.delete_outline,
              color: Color(AppConstants.dangerRed),
            ),
            onPressed: () => _deleteVoice(voice['id']),
          ),
        ],
      ),
      );
  }

  String _formatDate(DateTime date) {
    return '${date.month}/${date.year}';
  }

  String _formatDuration(double seconds) {
    final minutes = (seconds / 60).floor();
    final secs = (seconds % 60).floor();
    return '${minutes}m ${secs}s';
  }
}
