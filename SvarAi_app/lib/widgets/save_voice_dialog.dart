import 'package:flutter/material.dart';
import '../utils/constants.dart';
import 'glass_container.dart';
import 'gradient_button.dart';
import 'gradient_text_field.dart';

class SaveVoiceDialog extends StatefulWidget {
  final int currentVoiceCount;
  final Function(String) onSave;
  final VoidCallback onSkip;

  const SaveVoiceDialog({
    super.key,
    required this.currentVoiceCount,
    required this.onSave,
    required this.onSkip,
  });

  @override
  State<SaveVoiceDialog> createState() => _SaveVoiceDialogState();
}

class _SaveVoiceDialogState extends State<SaveVoiceDialog> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();

  @override
  void dispose() {
    _nameController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Dialog(
      backgroundColor: Colors.transparent,
      child: GlassContainer(
        padding: const EdgeInsets.all(24),
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Save Voice',
                style: TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.bold,
                  color: Color(AppConstants.textPrimary),
                ),
              ),
              const SizedBox(height: 8),
              Text(
                '${widget.currentVoiceCount}/${AppConstants.maxVoicesPerUser} voices saved',
                style: const TextStyle(
                  fontSize: 14,
                  color: Color(AppConstants.textSecondary),
                ),
              ),
              const SizedBox(height: 24),
              GradientTextField(
                label: 'Voice Name',
                hint: 'My Awesome Voice',
                controller: _nameController,
                prefixIcon: Icons.mic,
                validator: (value) {
                  if (value == null || value.trim().isEmpty) {
                    return 'Please enter a voice name';
                  }
                  if (value.length > 30) {
                    return 'Voice name must be 30 characters or less';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 24),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: widget.onSkip,
                      style: OutlinedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        side: BorderSide(
                          color: Colors.white.withOpacity(0.2),
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(30),
                        ),
                      ),
                      child: const Text(
                        'Skip',
                        style: TextStyle(
                          color: Color(AppConstants.textSecondary),
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: GradientButton(
                      text: 'Save',
                      onPressed: () {
                        if (_formKey.currentState!.validate()) {
                          widget.onSave(_nameController.text.trim());
                          Navigator.of(context).pop();
                        }
                      },
                      icon: Icons.save,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
