# Local Studio Audio Packs

Place optional studio-recorded `.mp3`, `.m4a`, or `.wav` clips in this folder and register their relative paths in `data/audio-manifest.json`.

Example structure:
- `assets/audio/vi/pronunciation/<lesson-id>.mp3`
- `assets/audio/vi/sign-language/<sign-id>.mp3`
- `assets/audio/vi/aac/<card-id>.mp3`

When an entry exists in `data/audio-manifest.json`, VANHMICO automatically plays the local recording first before falling back to online AI voice or device speech synthesis.
