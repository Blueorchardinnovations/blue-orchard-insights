import React, { useState, useRef } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  Animated,
  ActivityIndicator,
  Platform,
  Alert,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/api";
import * as DocumentPicker from "expo-document-picker";
import { ChevronLeft, Upload, FileAudio, FileText, Send } from "lucide-react-native";

const NAVY = "#0A0F1E";
const CARD_BG = "#131929";
const PRIMARY = "#4F8EF7";
const TEXT_PRIMARY = "#F0F4FF";
const TEXT_SECONDARY = "#8A9BBF";
const BORDER = "rgba(255,255,255,0.08)";
const INPUT_BG = "rgba(255,255,255,0.05)";
const DANGER = "#FF6B6B";

const IS_WEB = Platform.OS === "web";

type UploadTab = "audio" | "text";
type ProcessingStep = "uploading" | "transcribing" | "analyzing" | null;

export default function UploadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<UploadTab>("audio");
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    uri: string;
    mimeType?: string;
    file?: File;
  } | null>(null);
  const [transcriptText, setTranscriptText] = useState("");
  const [textFile, setTextFile] = useState<{ name: string } | null>(null);
  const [processingStep, setProcessingStep] = useState<ProcessingStep>(null);
  const [error, setError] = useState<string | null>(null);

  const filePickerAnim = useRef(new Animated.Value(1)).current;

  const handlePickFile = async () => {
    Animated.sequence([
      Animated.timing(filePickerAnim, { toValue: 0.97, duration: 80, useNativeDriver: true }),
      Animated.timing(filePickerAnim, { toValue: 1, duration: 80, useNativeDriver: true }),
    ]).start();
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["audio/*", "audio/mpeg", "audio/mp4", "audio/wav", "audio/x-m4a"],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets[0]) {
        setSelectedFile(result.assets[0]);
        setError(null);
      }
    } catch {
      Alert.alert("Error", "Could not select file. Please try again.");
    }
  };

  const handlePickTextFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["text/plain", "text/*"],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        const text = await fetch(asset.uri).then((r) => r.text());
        setTranscriptText(text);
        setTextFile({ name: asset.name });
        setError(null);
      }
    } catch {
      Alert.alert("Error", "Could not read file. Please try again.");
    }
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      setError(null);
      if (activeTab === "audio") {
        if (!selectedFile) throw new Error("Please select an audio file.");
        setProcessingStep("uploading");

        const formData = new FormData();
        if (IS_WEB) {
          const nativeFile: File | undefined = (selectedFile as any).file;
          if (nativeFile) {
            formData.append("audio", nativeFile, selectedFile.name);
          } else {
            const response = await fetch(selectedFile.uri);
            const blob = await response.blob();
            formData.append("audio", blob, selectedFile.name);
          }
        } else {
          formData.append("audio", {
            uri: selectedFile.uri,
            name: selectedFile.name,
            type: selectedFile.mimeType ?? "audio/mpeg",
          } as any);
        }
        await api.upload(`/api/attachment/${id}/upload`, formData);

        setProcessingStep("transcribing");
        await api.post(`/api/attachment/${id}/transcribe`);
      } else {
        if (!transcriptText.trim()) throw new Error("Please paste your transcript.");
        setProcessingStep("uploading");
        await api.post(`/api/attachment/${id}/upload`, { transcriptText: transcriptText.trim() });
      }

      setProcessingStep("analyzing");
      await api.post(`/api/attachment/${id}/analyze`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attachment-assessments"] });
      queryClient.invalidateQueries({ queryKey: ["attachment", id] });
      router.replace({ pathname: "/(app)/attachment-flow/[id]/result" as any, params: { id } });
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Something went wrong.";
      setError(message);
      setProcessingStep(null);
    },
  });

  const isProcessing = submitMutation.isPending;

  const processingLabel =
    processingStep === "uploading"
      ? activeTab === "audio"
        ? "Uploading audio file..."
        : "Uploading transcript..."
      : processingStep === "transcribing"
      ? "Transcribing your responses..."
      : processingStep === "analyzing"
      ? "Analyzing your attachment patterns..."
      : "Processing...";

  return (
    <LinearGradient colors={[NAVY, "#0D1526", "#0A1220"]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]} testID="upload-screen">
        {/* Header */}
        <View
          style={{
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: 16,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            maxWidth: 440,
            width: "100%",
            alignSelf: "center",
          }}
        >
          <Pressable
            onPress={() => router.back()}
            testID="back-button"
            disabled={isProcessing}
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              backgroundColor: CARD_BG,
              borderWidth: 1,
              borderColor: BORDER,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ChevronLeft size={20} color={TEXT_SECONDARY} />
          </Pressable>
          <View>
            <Text style={{ fontSize: 20, fontWeight: "700", color: TEXT_PRIMARY, letterSpacing: -0.3 }}>
              Upload Responses
            </Text>
            <Text style={{ fontSize: 13, color: TEXT_SECONDARY, marginTop: 1 }}>
              Audio file or written transcript
            </Text>
          </View>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: 40,
            maxWidth: 440,
            width: "100%",
            alignSelf: "center",
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {isProcessing ? (
            /* Processing State */
            <View
              style={{
                backgroundColor: CARD_BG,
                borderRadius: 24,
                padding: 48,
                alignItems: "center",
                gap: 20,
                borderWidth: 1,
                borderColor: BORDER,
              }}
              testID="processing-state"
            >
              <View
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: 36,
                  backgroundColor: "rgba(79,142,247,0.12)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ActivityIndicator color={PRIMARY} size="large" />
              </View>
              <View style={{ alignItems: "center", gap: 8 }}>
                <Text style={{ fontSize: 18, fontWeight: "700", color: TEXT_PRIMARY, textAlign: "center" }}>
                  {processingLabel}
                </Text>
                <Text style={{ fontSize: 14, color: TEXT_SECONDARY, textAlign: "center", lineHeight: 22 }}>
                  Hang tight, this may take a minute or two.
                </Text>
              </View>

              {/* Progress dots */}
              <View style={{ flexDirection: "row", gap: 8 }}>
                {(["uploading", "transcribing", "analyzing"] as ProcessingStep[]).map((step) => (
                  <View
                    key={step}
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor:
                        processingStep === step
                          ? PRIMARY
                          : (["uploading", "transcribing", "analyzing"] as ProcessingStep[]).indexOf(step) <
                            (["uploading", "transcribing", "analyzing"] as ProcessingStep[]).indexOf(processingStep)
                          ? "#52D9A0"
                          : "rgba(255,255,255,0.15)",
                    }}
                  />
                ))}
              </View>
            </View>
          ) : (
            <View
              style={{
                backgroundColor: CARD_BG,
                borderRadius: 24,
                padding: 24,
                borderWidth: 1,
                borderColor: BORDER,
              }}
            >
              {error ? (
                <View
                  style={{
                    backgroundColor: "rgba(255,107,107,0.12)",
                    borderRadius: 12,
                    padding: 14,
                    marginBottom: 20,
                    borderWidth: 1,
                    borderColor: "rgba(255,107,107,0.3)",
                  }}
                >
                  <Text style={{ color: DANGER, fontSize: 14, lineHeight: 20 }}>{error}</Text>
                </View>
              ) : null}

              {/* Tabs */}
              <View
                style={{
                  flexDirection: "row",
                  backgroundColor: "rgba(255,255,255,0.04)",
                  borderRadius: 14,
                  padding: 4,
                  marginBottom: 24,
                  borderWidth: 1,
                  borderColor: BORDER,
                }}
              >
                <Pressable
                  testID="tab-audio"
                  onPress={() => setActiveTab("audio")}
                  style={{
                    flex: 1,
                    paddingVertical: 10,
                    borderRadius: 11,
                    alignItems: "center",
                    flexDirection: "row",
                    justifyContent: "center",
                    gap: 7,
                    backgroundColor: activeTab === "audio" ? PRIMARY : "transparent",
                  }}
                >
                  <FileAudio size={15} color={activeTab === "audio" ? "white" : TEXT_SECONDARY} />
                  <Text
                    style={{
                      fontSize: 14,
                      fontWeight: "600",
                      color: activeTab === "audio" ? "white" : TEXT_SECONDARY,
                    }}
                  >
                    Audio File
                  </Text>
                </Pressable>
                <Pressable
                  testID="tab-text"
                  onPress={() => setActiveTab("text")}
                  style={{
                    flex: 1,
                    paddingVertical: 10,
                    borderRadius: 11,
                    alignItems: "center",
                    flexDirection: "row",
                    justifyContent: "center",
                    gap: 7,
                    backgroundColor: activeTab === "text" ? PRIMARY : "transparent",
                  }}
                >
                  <FileText size={15} color={activeTab === "text" ? "white" : TEXT_SECONDARY} />
                  <Text
                    style={{
                      fontSize: 14,
                      fontWeight: "600",
                      color: activeTab === "text" ? "white" : TEXT_SECONDARY,
                    }}
                  >
                    Text Transcript
                  </Text>
                </Pressable>
              </View>

              {/* Audio Tab */}
              {activeTab === "audio" ? (
                <View testID="audio-tab-content">
                  <Text
                    style={{
                      fontSize: 13,
                      color: TEXT_SECONDARY,
                      marginBottom: 16,
                      lineHeight: 20,
                    }}
                  >
                    Upload an audio recording of your answers from any app (Otter.ai, Voice Memos, etc.)
                  </Text>
                  <Animated.View style={{ transform: [{ scale: filePickerAnim }] }}>
                    <Pressable
                      testID="file-picker-button"
                      onPress={handlePickFile}
                      style={{
                        borderRadius: 16,
                        padding: 28,
                        borderWidth: 1.5,
                        borderColor: selectedFile ? "rgba(82,217,160,0.4)" : BORDER,
                        borderStyle: "dashed",
                        alignItems: "center",
                        backgroundColor: selectedFile ? "rgba(82,217,160,0.06)" : INPUT_BG,
                        gap: 12,
                        marginBottom: 24,
                      }}
                    >
                      {selectedFile ? (
                        <>
                          <View
                            style={{
                              width: 52,
                              height: 52,
                              borderRadius: 16,
                              backgroundColor: "rgba(82,217,160,0.15)",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <FileAudio size={24} color="#52D9A0" />
                          </View>
                          <Text
                            style={{
                              fontSize: 15,
                              fontWeight: "600",
                              color: "#52D9A0",
                              textAlign: "center",
                            }}
                          >
                            {selectedFile.name}
                          </Text>
                          <Text style={{ fontSize: 12, color: TEXT_SECONDARY }}>Tap to change</Text>
                        </>
                      ) : (
                        <>
                          <View
                            style={{
                              width: 52,
                              height: 52,
                              borderRadius: 16,
                              backgroundColor: "rgba(138,155,191,0.1)",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Upload size={24} color={TEXT_SECONDARY} />
                          </View>
                          <Text style={{ fontSize: 15, fontWeight: "600", color: TEXT_PRIMARY }}>
                            Choose audio file
                          </Text>
                          <Text style={{ fontSize: 13, color: TEXT_SECONDARY }}>MP3, M4A, WAV supported</Text>
                        </>
                      )}
                    </Pressable>
                  </Animated.View>
                </View>
              ) : (
                /* Text Tab */
                <View testID="text-tab-content">
                  <Text
                    style={{
                      fontSize: 13,
                      color: TEXT_SECONDARY,
                      marginBottom: 16,
                      lineHeight: 20,
                    }}
                  >
                    Paste your written transcript from Otter.ai, a notes app, or type your answers directly.
                  </Text>
                  <Pressable
                    testID="pick-text-file-button"
                    onPress={handlePickTextFile}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                      padding: 12,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: BORDER,
                      backgroundColor: INPUT_BG,
                      marginBottom: 12,
                    }}
                  >
                    <FileText size={16} color={TEXT_SECONDARY} />
                    <Text style={{ color: TEXT_SECONDARY, fontSize: 13 }}>
                      {textFile ? textFile.name : "Pick a .txt file instead"}
                    </Text>
                  </Pressable>
                  <TextInput
                    testID="transcript-input"
                    value={transcriptText}
                    onChangeText={setTranscriptText}
                    placeholder={"Paste your transcript here...\n\nQ1: I remember feeling close to my mother when...\nQ2: When my friend pulled away, I felt..."}
                    placeholderTextColor="rgba(138,155,191,0.35)"
                    multiline
                    style={{
                      backgroundColor: INPUT_BG,
                      borderRadius: 16,
                      padding: 18,
                      fontSize: 15,
                      color: TEXT_PRIMARY,
                      borderWidth: 1,
                      borderColor: BORDER,
                      height: Dimensions.get("window").height * 0.45,
                      marginBottom: 24,
                      textAlignVertical: "top",
                      lineHeight: 24,
                    }}
                  />
                </View>
              )}

              {/* Submit button */}
              <Pressable
                testID="submit-button"
                onPress={() => submitMutation.mutate()}
                disabled={isProcessing}
                style={{ borderRadius: 50, overflow: "hidden" }}
              >
                <LinearGradient
                  colors={["#FF6B9D", "#FF8C61"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{
                    paddingVertical: 17,
                    alignItems: "center",
                    flexDirection: "row",
                    justifyContent: "center",
                    gap: 10,
                  }}
                >
                  <Send size={18} color="white" />
                  <Text style={{ color: "white", fontSize: 17, fontWeight: "700" }}>
                    Analyze My Responses
                  </Text>
                </LinearGradient>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
