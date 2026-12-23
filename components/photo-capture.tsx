// components/photo-capture.tsx

import { useIsFocused } from "@react-navigation/native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { useRef, useState } from "react";
import { ActivityIndicator, Image, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { showAlert } from "../services/alert";

interface PhotoCaptureProps {
    value: string | null; // the current photo as a data URI, or null
    onChange: (photo: string | null) => void;
}

export default function PhotoCapture({ value, onChange }: PhotoCaptureProps) {
    // The standard permission hook pattern: [status, requestFunction].
    // permission is null for a moment while the OS is being asked.
    const [permission, requestPermission] = useCameraPermissions();

    const cameraRef = useRef<CameraView>(null);
    const [cameraOpen, setCameraOpen] = useState(false);
    const [isTaking, setIsTaking] = useState(false);

    // Only one camera preview can run at a time, so this one is
    // switched off while another screen (Scan ID) is on top.
    const isFocused = useIsFocused();

    // Denied and the OS will not ask again: only Settings can change it.
    // A web browser has no Settings page that an app can open.
    const isBlocked = Platform.OS !== "web" && permission !== null && !permission.granted && !permission.canAskAgain;

    const openCamera = async () => {
        // 1) Already granted: open the camera straight away
        if (permission?.granted) {
            setCameraOpen(true);
            return;
        }

        // 2) Not granted yet: ask. This shows the native OS dialog
        //    the first time (status "undetermined").
        const result = await requestPermission();
        if (result.granted) {
            setCameraOpen(true);
        } else {
            // 3) Denied: explain why we need it and what to do next
            showAlert("Camera permission needed", "Allow camera access for this app in your device settings to take a profile photo.");
        }
    };

    const takePhoto = async () => {
        if (!cameraRef.current || isTaking) return;
        setIsTaking(true);
        try {
            // base64: true gives us the image as text, so it can travel
            // inside the JSON body of the POST request.
            // A low quality keeps the upload small.
            const photo = await cameraRef.current.takePictureAsync({ quality: 0.2, base64: true, imageType: "jpg" });
            if (photo?.base64) {
                // The web browser already returns a full data URI
                onChange(photo.base64.startsWith("data:") ? photo.base64 : `data:image/jpeg;base64,${photo.base64}`);
            }
            setCameraOpen(false);
        } catch {
            showAlert("Error", "Could not take the photo. Please try again.");
        } finally {
            setIsTaking(false);
        }
    };

    // Pick an existing picture instead of using the camera
    const pickFromLibrary = async () => {
        try {
            const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.2, base64: true });
            if (result.canceled) return;

            const asset = result.assets[0];
            if (asset.base64) {
                // Same kind of value as the camera: a base64 data URI
                onChange(`data:${asset.mimeType ?? "image/jpeg"};base64,${asset.base64}`);
            }
        } catch {
            showAlert("Error", "Could not open the photo library. Please try again.");
        }
    };

    // ── Live camera view ─────────────────────────────────
    if (cameraOpen) {
        return (
            <View style={styles.container}>
                <Text style={styles.label}>Profile Photo</Text>
                {isFocused ? <CameraView ref={cameraRef} style={styles.camera} facing="front" /> : <View style={styles.camera} />}
                <View style={styles.row}>
                    <Pressable style={[styles.button, styles.primary]} onPress={takePhoto} disabled={isTaking}>
                        {isTaking ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryText}>Capture</Text>}
                    </Pressable>
                    <Pressable style={[styles.button, styles.secondary]} onPress={() => setCameraOpen(false)}>
                        <Text style={styles.secondaryText}>Cancel</Text>
                    </Pressable>
                </View>
            </View>
        );
    }

    // ── Preview + buttons ────────────────────────────────
    return (
        <View style={styles.container}>
            <Text style={styles.label}>Profile Photo</Text>
            <View style={styles.row}>
                {value ? (
                    <Image source={{ uri: value }} style={styles.preview} />
                ) : (
                    <View style={[styles.preview, styles.placeholder]}>
                        <Text style={styles.placeholderText}>No photo</Text>
                    </View>
                )}
                <View style={styles.column}>
                    <Pressable style={[styles.button, styles.primary]} onPress={openCamera}>
                        <Text style={styles.primaryText}>{value ? "Retake Photo" : "Take Photo"}</Text>
                    </Pressable>
                    <Pressable style={[styles.button, styles.secondary]} onPress={pickFromLibrary}>
                        <Text style={styles.secondaryText}>Choose from Library</Text>
                    </Pressable>
                    {isBlocked && (
                        <Pressable style={[styles.button, styles.secondary]} onPress={() => Linking.openSettings()}>
                            <Text style={styles.secondaryText}>Open Settings</Text>
                        </Pressable>
                    )}
                    {value && (
                        <Pressable style={[styles.button, styles.secondary]} onPress={() => onChange(null)}>
                            <Text style={styles.secondaryText}>Remove</Text>
                        </Pressable>
                    )}
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { marginBottom: 20 },
    label: { fontSize: 13, fontWeight: "600", color: "#0D1F4E", marginBottom: 8 },
    row: { flexDirection: "row", alignItems: "center", gap: 12 },
    column: { gap: 8 },
    camera: { height: 300, borderRadius: 12, overflow: "hidden", marginBottom: 12 },
    preview: { width: 88, height: 88, borderRadius: 44 },
    placeholder: { backgroundColor: "#E2E8F0", alignItems: "center", justifyContent: "center" },
    placeholderText: { fontSize: 11, color: "#64748B" },
    button: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, alignItems: "center" },
    primary: { backgroundColor: "#0D9488" },
    primaryText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
    secondary: { backgroundColor: "#F0F4F8" },
    secondaryText: { color: "#0D1F4E", fontWeight: "600", fontSize: 13 },
});
