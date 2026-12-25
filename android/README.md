# Saheilaidum Android V8

Native Android source for the original-style **private preview**, kept separately from the root website. Enter a sample nickname, create or join a demo room, then navigate Home, Together, Chat and Notes. Join code: MUNA-2468.

## Build locally

Open this `android/` folder in Android Studio, with Android SDK 37 and the Gradle wrapper's configured JDK. Run `./gradlew :app:assembleDebug :app:testDebugUnitTest`. For an already configured emulator, run `./gradlew :app:connectedDebugAndroidTest` with the appropriate preview tests. The native source-preview app has a separate application ID from the private pilot so it does not overwrite the existing APK.

## Privacy and staging

Without private configuration the app operates offline, with simulated chat and fixed sample activities. No activation control is available, no connection is made, and no real room is created. The public source contains no hosted project address, publishable key, test identities, passwords, signing credentials, test tokens, APKs or local QA data.

A developer may separately configure an authorized, closed, synthetic-only staging project using five environment variables: SAHEILAIDUM_PILOT_URL, SAHEILAIDUM_PILOT_PUBLIC_KEY (publishable key only), SAHEILAIDUM_PILOT_ACTOR_A, SAHEILAIDUM_PILOT_ACTOR_B (two distinct dummy account UUIDs), and SAHEILAIDUM_PILOT_RPC. All five must be present and validated, or all absent. No real user account, secret/service-role key or personal information belongs in this project. Configured debug builds are private; release builds are always offline. Do not commit configured binaries or logs. A configured build requires a separate verification of activation, account allowlisting and two-device confirmation before use.

This is not a production chat service and is not end-to-end encrypted. Real content is out of scope. The root website remains separate and unchanged.
