"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createDecartClient, models } from "@decartai/sdk";
import { TRYON_MODEL, type SessionToken } from "@/lib/provider";
import type { Garment } from "@/lib/products";

type RealtimeClient = Awaited<
  ReturnType<ReturnType<typeof createDecartClient>["realtime"]["connect"]>
>;
export type CameraFacing = "user" | "environment";

type Phase =
  | "idle"
  | "camera"
  | "ready"
  | "connecting"
  | "live"
  | "switching"
  | "ended"
  | "error";

export function useTryon(initialCost: number) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [cameraFacing, setCameraFacing] = useState<CameraFacing>("user");
  const facingRef = useRef<CameraFacing>("user");
  const [camera, setCamera] = useState<MediaStream | null>(null);
  const [output, setOutput] = useState<MediaStream | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [maxSeconds, setMaxSeconds] = useState(30);
  const [costPerSecond, setCostPerSecond] = useState(initialCost);
  const clientRef = useRef<RealtimeClient | null>(null);
  const cameraRef = useRef<MediaStream | null>(null);
  const outputRef = useRef<MediaStream | null>(null);
  const cameraPromise = useRef<Promise<MediaStream> | null>(null);
  const runRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef(true);
  const switchingRef = useRef(false);
  const startingRef = useRef(false);

  const release = useCallback(() => {
    runRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
    if (intervalRef.current) clearInterval(intervalRef.current);
    timerRef.current = null;
    intervalRef.current = null;
    const client = clientRef.current;
    clientRef.current = null;
    client?.disconnect();
    cameraRef.current?.getTracks().forEach((track) => track.stop());
    outputRef.current?.getTracks().forEach((track) => track.stop());
    cameraRef.current = null;
    outputRef.current = null;
    cameraPromise.current = null;
    switchingRef.current = false;
    startingRef.current = false;
  }, []);

  const stop = useCallback(
    (reason = "Camera and AI session stopped.") => {
      release();
      if (!mountedRef.current) return;
      setCamera(null);
      setOutput(null);
      setMessage(reason);
      setPhase("ended");
    },
    [release],
  );

  const fail = useCallback(
    (text: string) => {
      release();
      if (!mountedRef.current) return;
      setCamera(null);
      setOutput(null);
      setError(text);
      setPhase("error");
    },
    [release],
  );

  useEffect(() => {
    mountedRef.current = true;
    const onHidden = () => {
      if (document.hidden)
        stop("Session stopped when the tab went into the background.");
    };
    const onPageHide = () => release();
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      mountedRef.current = false;
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", onPageHide);
      release();
    };
  }, [release, stop]);

  const getCamera = useCallback(async () => {
    if (cameraRef.current?.active) return cameraRef.current;
    if (cameraPromise.current) return cameraPromise.current;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error(
        "Camera access requires HTTPS or localhost and a browser with webcam support.",
      );
    }
    const currentRun = runRef.current;
    const facing = facingRef.current;
    const model = models.realtime(TRYON_MODEL);
    const promise = navigator.mediaDevices
      .getUserMedia({
        audio: false,
        video: {
          facingMode: facing === "environment" ? { exact: facing } : { ideal: facing },
          width: { ideal: model.width },
          height: { ideal: model.height },
          frameRate: model.fps,
        },
      })
      .then((stream) => {
        if (currentRun !== runRef.current || !mountedRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          throw new Error("Camera request cancelled.");
        }
        cameraRef.current = stream;
        setCamera(stream);
        return stream;
      });
    cameraPromise.current = promise;
    try {
      return await promise;
    } finally {
      if (cameraPromise.current === promise) cameraPromise.current = null;
    }
  }, []);

  const previewCamera = useCallback(async () => {
    if (startingRef.current || clientRef.current || cameraPromise.current) return;
    const run = runRef.current;
    setError("");
    setMessage("");
    setPhase("camera");
    try {
      await getCamera();
      if (run === runRef.current) setPhase("ready");
    } catch (err) {
      if (run !== runRef.current) return;
      fail(cameraError(err, facingRef.current));
    }
  }, [getCamera, fail]);

  function selectCamera(facing: CameraFacing) {
    if (facing === facingRef.current || startingRef.current || clientRef.current || cameraPromise.current) return;
    const previewWasOpen = Boolean(cameraRef.current?.active);
    facingRef.current = facing;
    setCameraFacing(facing);
    setError("");
    if (!previewWasOpen) return;
    cameraRef.current?.getTracks().forEach((track) => track.stop());
    cameraRef.current = null;
    setCamera(null);
    void previewCamera();
  }

  const start = useCallback(
    async (garment: Garment) => {
      if (startingRef.current || clientRef.current) return;
      startingRef.current = true;
      const run = runRef.current;
      const current = () => mountedRef.current && run === runRef.current;
      setError("");
      setMessage("");
      setSeconds(0);
      setPhase("connecting");
      try {
        const stream = await getCamera();
        const imageResponse = await fetch(garment.image);
        if (!imageResponse.ok)
          throw new Error("The selected garment image could not be loaded.");
        const garmentImage = await imageResponse.blob();
        if (!current()) return;
        const response = await fetch("/api/realtime-token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
        const payload = await response.json();
        if (!response.ok)
          throw new Error(
            payload.error || "The AI session could not be authorized.",
          );
        if (!current()) return;
        const token: SessionToken = payload;
        setMaxSeconds(token.maxSeconds);
        setCostPerSecond(token.estimatedUsdPerSecond);
        const client = createDecartClient({ apiKey: token.apiKey });
        // Each deliberate start creates a fresh, budgeted token. Reconnection is
        // manual so retries cannot silently create further billable sessions.
        timerRef.current = setTimeout(() => {
          if (current())
            fail(
              "The AI service took too long to connect. Wait for the demo cooldown, then retry.",
            );
        }, 45000);
        const realtime = await client.realtime.connect(stream, {
          model: models.realtime(TRYON_MODEL),
          retries: 0,
          capacityRetryBudgetMs: 0,
          initialState: {
            image: garmentImage,
            prompt: { text: garment.prompt, enhance: false },
          },
          onRemoteStream(remote) {
            if (!current()) {
              remote.getTracks().forEach((track) => track.stop());
              return;
            }
            outputRef.current = remote;
            setOutput(remote);
            if (clientRef.current) setPhase("live");
          },
          onConnectionChange(state) {
            if (current() && state === "disconnected")
              stop(
                "The AI connection ended. You can start a new session after the demo cooldown.",
              );
          },
        });
        if (!current()) {
          realtime.disconnect();
          return;
        }
        clientRef.current = realtime;
        if (outputRef.current) setPhase("live");
        if (timerRef.current) clearTimeout(timerRef.current);
        const startedAt = performance.now();
        intervalRef.current = setInterval(() => {
          if (current())
            setSeconds(
              Math.min(
                token.maxSeconds,
                (performance.now() - startedAt) / 1000,
              ),
            );
        }, 250);
        timerRef.current = setTimeout(() => {
          if (!current()) return;
          setSeconds(token.maxSeconds);
          stop(
            "Session limit reached. Your camera and AI connection are now off.",
          );
        }, token.maxSeconds * 1000);
        realtime.on("error", () => {
          if (current())
            fail(
              "The AI stream encountered an error. Check the service status and account credits, then retry.",
            );
        });
        realtime.on("sessionEnded", (event) => {
          if (!current()) return;
          if (event.reason === "insufficient_credits")
            fail("The AI provider account needs more credits.");
          else if (event.reason === "moderation_violation")
            fail(
              "The AI provider could not process this session. Try another garment image.",
            );
          else stop("The AI provider ended this session. Your camera is off.");
        });
      } catch (err) {
        if (current()) fail(cameraError(err, facingRef.current));
      } finally {
        if (current()) startingRef.current = false;
      }
    },
    [getCamera, stop, fail],
  );

  const switchGarment = useCallback(
    async (garment: Garment) => {
      const realtime = clientRef.current;
      if (!realtime || switchingRef.current) return !realtime;
      const run = runRef.current;
      switchingRef.current = true;
      setPhase("switching");
      try {
        const response = await fetch(garment.image);
        if (!response.ok) throw new Error("Garment image unavailable.");
        const image = await response.blob();
        if (run !== runRef.current) return false;
        await realtime.setImage(image, {
          prompt: garment.prompt,
          enhance: false,
        });
        if (run !== runRef.current) return false;
        setPhase("live");
        return true;
      } catch {
        if (run === runRef.current)
          fail(
            "This garment could not be applied. Start a new session to try again.",
          );
        return false;
      } finally {
        switchingRef.current = false;
      }
    },
    [fail],
  );

  return {
    phase,
    error,
    message,
    camera,
    output,
    seconds,
    maxSeconds,
    costPerSecond,
    previewCamera,
    cameraFacing,
    selectCamera,
    start,
    stop,
    switchGarment,
  };
}

function cameraError(error: unknown, facing: CameraFacing) {
  if (error instanceof DOMException) {
    if (facing === "environment" && ["OverconstrainedError", "NotFoundError"].includes(error.name))
      return "No rear camera is available. Select Front camera to continue.";
    if (error.name === "NotAllowedError")
      return "Camera permission was declined. Allow camera access in your browser's site settings, then try again.";
    if (error.name === "NotFoundError")
      return "A camera could not be found. Connect a webcam or open this page on your phone.";
    if (error.name === "NotReadableError")
      return "Your camera is in use. Close the other camera application, then try again.";
  }
  return error instanceof Error
    ? error.message
    : "The camera or AI session could not be started.";
}
