// app/scan-id.tsx

import { CameraView, useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useScan } from "@/context/scan-context";
import { showAlert } from "@/services/alert";

// Student ID format: NN-NNNNN-N (e.g. 22-12345-1)
const ID_PATTERN = /^\d{2}-\d{5}-\d$/;

export default function ScanIdScreen() {
    const [permission, requestPermission] = useCameraPermissions();
    const { setScannedId } = useScan();

    // onBarcodeScanned fires many times per second: these flags make
    // sure we accept one code only, and ask for the camera only once
    const hasScanned = useRef(false);
    const hasAsked = useRef(false);

    const askForCamera = async () => {
        const result = await requestPermission();
        if (!result.granted) {
            showAlert("Camera permission needed", "Allow camera access for this app in your device settings to scan your student ID.");
        }
    };

    // Opening this screen is the moment of need, so ask here
    useEffect(() => {
        if (!permission || permission.granted || hasAsked.current) return;
        hasAsked.current = true;
        askForCamera();
    }, [permission]);

    const handleScan = ({ data }: { data: string }) => {
        if (hasScanned.current) return;

        const id = data.trim();
        if (!ID_PATTERN.test(id)) return; // ignore codes that do not match

        hasScanned.current = true;
        setScannedId(id);
        router.back();
    };

    // The permission status is still being read
    if (!permission) {
        return <View style={styles.screen} />;
    }

    if (!permission.granted) {
        const isBlocked = !permission.canAskAgain && Platform.OS !== "web";

        return (
            <View style={styles.screen}>
                <Text style={styles.message}>Camera access is needed to scan your student ID.</Text>
                <Pressable style={styles.button} onPress={isBlocked ? () => Linking.openSettings() : askForCamera}>
                    <Text style={styles.buttonText}>{isBlocked ? "Open Settings" : "Allow Camera"}</Text>
                </Pressable>
            </View>
        );
    }

    return (
        <View style={styles.screen}>
            <CameraView style={styles.camera} facing="back" barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={handleScan} />
            <Text style={styles.message}>Point the camera at the QR code of your student ID.</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: "#FFFFFF", justifyContent: "center", padding: 20 },
    camera: { flex: 1, borderRadius: 12, overflow: "hidden" },
    message: { fontSize: 14, color: "#0D1F4E", textAlign: "center", marginVertical: 16 },
    button: { alignSelf: "center", backgroundColor: "#0D9488", paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
    buttonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
});
