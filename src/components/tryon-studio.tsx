"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import {
  Camera,
  CameraOff,
  Check,
  ChevronDown,
  CircleHelp,
  ImagePlus,
  Layers2,
  LoaderCircle,
  Maximize2,
  Monitor,
  Shirt,
  Sparkles,
  Upload,
  User,
  X,
  Move,
  Scale,
  RotateCw,
  SlidersHorizontal,
} from "lucide-react";
import { garmentCategory, type Garment } from "@/lib/products";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type Phase = "idle" | "camera" | "live" | "error";
type Facing = "user" | "environment";

export function TryonStudio({
  garments,
  brandName,
}: {
  garments: Garment[];
  brandName: string;
}) {
  const [selected, setSelected] = useState(garments[0]);
  const [filter, setFilter] = useState("All pieces");
  const [uploadedGarments, setUploadedGarments] = useState<Garment[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [storeMode, setStoreMode] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [facing, setFacing] = useState<Facing>("user");
  const [cameraError, setCameraError] = useState("");
  const [applying, setApplying] = useState(false);

  // Garment transform controls
  const [garmentX, setGarmentX] = useState(50);
  const [garmentY, setGarmentY] = useState(38);
  const [garmentScale, setGarmentScale] = useState(55);
  const [garmentRotation, setGarmentRotation] = useState(0);
  const [garmentOpacity, setGarmentOpacity] = useState(85);
  const [showControls, setShowControls] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const roomRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const allGarments = [...uploadedGarments, ...garments];
  const filtered = allGarments.filter(
    (item) => filter === "All pieces" || garmentCategory(item) === filter,
  );
  const categories = ["All pieces", ...new Set(allGarments.map(garmentCategory))];
  const live = phase === "live";

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setPhase("idle");
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError("");
    setPhase("camera");
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera requires HTTPS or localhost.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: facing === "environment" ? { exact: "environment" } : { ideal: "user" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setPhase("live");
    } catch (err) {
      const e = err as DOMException;
      if (e.name === "NotAllowedError")
        setCameraError("Camera permission denied. Allow it in your browser settings.");
      else if (e.name === "NotFoundError")
        setCameraError("No camera found. Connect a webcam or use a phone.");
      else if (e.name === "NotReadableError")
        setCameraError("Camera is in use by another app. Close it and retry.");
      else if (facing === "environment")
        setCameraError("No rear camera available. Switch to front camera.");
      else
        setCameraError(e.message || "Could not start the camera.");
      setPhase("error");
    }
  }, [facing]);

  const switchCamera = useCallback(() => {
    stopCamera();
    setFacing((f) => (f === "user" ? "environment" : "user"));
  }, [stopCamera]);

  // Restart camera when facing changes
  useEffect(() => {
    if (phase === "camera" || phase === "error") return;
    // only auto-restart if user explicitly switched
  }, [facing]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleSelect = useCallback((garment: Garment) => {
    setApplying(true);
    setTimeout(() => {
      setSelected(garment);
      setApplying(false);
    }, 500);
  }, []);

  function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    const newGarment: Garment = {
      id: `upload-${Date.now()}`,
      name: file.name.replace(/\.[^.]+$/, "").slice(0, 40),
      category: "Essentials",
      color: "Custom upload",
      image: url,
      prompt: "",
      sample: false,
    };
    setUploadedGarments((items) => [newGarment, ...items]);
    setSelected(newGarment);
    setUploadOpen(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function toggleStoreMode() {
    if (storeMode) {
      setStoreMode(false);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      return;
    }
    setStoreMode(true);
    void roomRef.current?.requestFullscreen?.().catch(() => {});
  }

  useEffect(() => {
    function exitStoreMode() {
      if (!document.fullscreenElement) setStoreMode(false);
    }
    document.addEventListener("fullscreenchange", exitStoreMode);
    return () => document.removeEventListener("fullscreenchange", exitStoreMode);
  }, []);

  useEffect(() => {
    function onHidden() {
      if (document.hidden) stopCamera();
    }
    document.addEventListener("visibilitychange", onHidden);
    return () => document.removeEventListener("visibilitychange", onHidden);
  }, [stopCamera]);

  const garmentStyle: React.CSSProperties = {
    left: `${garmentX}%`,
    top: `${garmentY}%`,
    width: `${garmentScale}%`,
    transform: `translate(-50%, -50%) rotate(${garmentRotation}deg)`,
    opacity: garmentOpacity / 100,
  };

  return (
    <div ref={roomRef} className={cn("app-shell", storeMode && "store-mode")}>
      <aside className="sidebar">
        <div className="wordmark">
          <span className="brand-mark"><Layers2 size={21} strokeWidth={1.7} /></span>
          <span>{brandName}</span>
        </div>
        <div className="workspace-label">YOUR WORKSPACE</div>
        <nav className="side-navigation">
          <button className={cn("nav-item", "active")}>
            <Monitor size={19} />
            Fitting room
          </button>
          <button className="nav-item" onClick={() => setHelpOpen(true)}>
            <CircleHelp size={18} />
            How it works
          </button>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="sidebar-note-icon"><Sparkles size={19} /></span>
            <strong>Your brand.<br />Their next look.</strong>
            <p>Open your camera, pick a garment, and see it on you in real time.</p>
          </div>
        </div>
      </aside>

      <div className="workspace-main">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace<span>/</span><strong>Fitting room</strong>
          </div>
          <div className="topbar-actions">
            <Button variant="secondary" onClick={toggleStoreMode}>
              <Maximize2 size={15} />
              {storeMode ? "Exit full screen" : "Full screen"}
            </Button>
          </div>
        </header>

        <main className="main-content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">LIVE FITTING ROOM</p>
              <h1>Find your next <em>look.</em></h1>
              <p className="page-description">
                Open your camera. Pick a garment. See it on you instantly.
              </p>
            </div>
            <Button variant="secondary" onClick={() => setUploadOpen(true)}>
              <Upload size={16} />
              Upload garment
            </Button>
          </div>

          <div className="fitting-layout">
            <section className="collection-panel">
              <div className="section-heading">
                <h2>Pick your piece</h2>
                <span>{filtered.length} garments</span>
              </div>
              <div className="filter-tabs">
                {categories.map((item) => (
                  <button
                    key={item}
                    aria-pressed={filter === item}
                    className={cn("filter-tab", filter === item && "selected")}
                    onClick={() => setFilter(item)}
                  >{item}</button>
                ))}
              </div>
              <div className="garment-grid">
                {filtered.map((garment) => (
                  <button
                    key={garment.id}
                    aria-pressed={selected.id === garment.id}
                    className={cn("garment-card", selected.id === garment.id && "selected")}
                    onClick={() => handleSelect(garment)}
                  >
                    <div className="garment-image">
                      <img src={garment.image} alt={garment.name} />
                      {selected.id === garment.id && (
                        <span className="selected-check"><Check size={14} strokeWidth={2.5} /></span>
                      )}
                    </div>
                    <span className="garment-category">{garmentCategory(garment)}</span>
                    <strong>{garment.name}</strong>
                    <span className="garment-color">{garment.color}</span>
                  </button>
                ))}
              </div>
              <button className="add-piece" onClick={() => setUploadOpen(true)}>
                <ImagePlus size={19} />
                <span>Add your own garment</span>
              </button>
            </section>

            <section className="preview-panel">
              <div className="preview-toolbar">
                <span className="preview-title"><Shirt size={18} />Live Preview</span>
                <span className={cn("camera-status", live && "is-live")}>
                  <span />
                  {phase === "idle" ? "Camera off" : phase === "camera" ? "Starting camera…" : phase === "error" ? "Camera error" : "Live try-on"}
                </span>
              </div>

              <div ref={containerRef} className="camera-stage">
                {live && (
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className={cn("camera-feed", facing === "user" && "mirrored")}
                      aria-label="Live camera preview"
                    />
                    <div
                      className={cn("live-garment-overlay", applying && "applying")}
                      style={garmentStyle}
                    >
                      <img src={selected.image} alt={selected.name} draggable={false} />
                    </div>
                    {applying && (
                      <div className="connecting-overlay">
                        <LoaderCircle className="spin" size={28} />
                        <strong>Applying {selected.name}</strong>
                        <span>Dressing you up…</span>
                      </div>
                    )}
                    <div className="stage-selected">
                      <span>WEARING</span>
                      <strong>{selected.name}</strong>
                      <span className="selected-piece-category">{selected.color}</span>
                    </div>
                  </>
                )}

                {phase === "camera" && (
                  <div className="camera-placeholder">
                    <LoaderCircle className="spin" size={32} />
                    <strong>Starting camera…</strong>
                    <span>Allow camera access when prompted</span>
                  </div>
                )}

                {phase === "idle" && (
                  <div className="camera-placeholder">
                    <div className="placeholder-icon"><Camera size={48} /></div>
                    <h2>See it <em>on you.</em></h2>
                    <p>Open your camera and try any garment live.</p>
                    <div className="placeholder-preview">
                      <img src={selected.image} alt={selected.name} />
                      <span>{selected.name}</span>
                    </div>
                  </div>
                )}

                {phase === "error" && (
                  <div className="camera-placeholder camera-error-state">
                    <div className="placeholder-icon"><CameraOff size={48} /></div>
                    <strong>Camera unavailable</strong>
                    <p className="error-message">{cameraError}</p>
                    <Button onClick={startCamera}><Camera size={16} />Retry camera</Button>
                  </div>
                )}
              </div>

              <div className="preview-controls">
                {!live ? (
                  <>
                    <div className="camera-buttons">
                      <Button onClick={startCamera} className="start-button">
                        <Camera size={18} />
                        Open camera
                      </Button>
                    </div>
                    <p className="camera-note">
                      <Shirt size={14} />
                      <span>No sign-in or API key needed. Your camera stays on your device.</span>
                    </p>
                  </>
                ) : (
                  <>
                    <div className="camera-buttons">
                      <Button onClick={stopCamera} className="start-button">
                        <CameraOff size={17} />
                        Stop camera
                      </Button>
                      <Button variant="secondary" onClick={switchCamera}>
                        <RotateCw size={16} />
                        {facing === "user" ? "Rear camera" : "Front camera"}
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => setShowControls(!showControls)}
                      >
                        <SlidersHorizontal size={16} />
                        {showControls ? "Hide" : "Adjust"} fit
                      </Button>
                    </div>

                    {showControls && (
                      <div className="fit-controls">
                        <div className="fit-control-row">
                          <label><Move size={14} /> Position X</label>
                          <input type="range" min={0} max={100} value={garmentX}
                            onChange={(e) => setGarmentX(Number(e.target.value))} />
                          <span>{garmentX}%</span>
                        </div>
                        <div className="fit-control-row">
                          <label><Move size={14} /> Position Y</label>
                          <input type="range" min={0} max={100} value={garmentY}
                            onChange={(e) => setGarmentY(Number(e.target.value))} />
                          <span>{garmentY}%</span>
                        </div>
                        <div className="fit-control-row">
                          <label><Scale size={14} /> Size</label>
                          <input type="range" min={20} max={120} value={garmentScale}
                            onChange={(e) => setGarmentScale(Number(e.target.value))} />
                          <span>{garmentScale}%</span>
                        </div>
                        <div className="fit-control-row">
                          <label><RotateCw size={14} /> Rotation</label>
                          <input type="range" min={-45} max={45} value={garmentRotation}
                            onChange={(e) => setGarmentRotation(Number(e.target.value))} />
                          <span>{garmentRotation}°</span>
                        </div>
                        <div className="fit-control-row">
                          <label><Shirt size={14} /> Opacity</label>
                          <input type="range" min={30} max={100} value={garmentOpacity}
                            onChange={(e) => setGarmentOpacity(Number(e.target.value))} />
                          <span>{garmentOpacity}%</span>
                        </div>
                        <Button variant="secondary" size="small" onClick={() => {
                          setGarmentX(50); setGarmentY(38); setGarmentScale(55);
                          setGarmentRotation(0); setGarmentOpacity(85);
                        }}>
                          Reset fit
                        </Button>
                      </div>
                    )}

                    <p className="camera-note">
                      <Shirt size={14} />
                      <span>Use "Adjust fit" to position the garment on your body. Drag sliders to match your torso.</span>
                    </p>
                  </>
                )}
              </div>
            </section>
          </div>

          <footer className="workspace-footer">
            <span>Live camera try-on. Adjust the fit sliders to match the garment to your body.</span>
            <button onClick={() => setHelpOpen(true)}>Tips for a better try-on <ChevronDown size={14} /></button>
          </footer>
        </main>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleFileUpload}
        style={{ display: "none" }}
      />

      {uploadOpen && (
        <div className="upload-modal" onClick={() => setUploadOpen(false)}>
          <div className="upload-modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="upload-close" onClick={() => setUploadOpen(false)}><X size={20} /></button>
            <div className="dialog-heading-icon"><ImagePlus size={24} /></div>
            <h2 className="dialog-title">Upload a garment</h2>
            <p className="muted">Choose a front-facing product photo on a clean background.</p>
            <Button onClick={() => fileInputRef.current?.click()}>
              <Upload size={16} />
              Choose image
            </Button>
            <p className="form-note">JPEG, PNG or WebP. The garment appears on you instantly.</p>
          </div>
        </div>
      )}

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent>
          <div className="dialog-heading-icon"><Sparkles size={24} /></div>
          <DialogTitle className="dialog-title">A better view of your next look.</DialogTitle>
          <DialogDescription className="muted">Get the most from the live fitting room.</DialogDescription>
          <div className="help-items">
            <div>
              <Camera size={22} />
              <p>
                <strong>Light and distance matter</strong>
                <span>Stand 3–5 feet from the camera in good lighting. Keep your upper body centered.</span>
              </p>
            </div>
            <div>
              <SlidersHorizontal size={22} />
              <p>
                <strong>Adjust the fit</strong>
                <span>Use the position, size, rotation and opacity sliders to align the garment with your body.</span>
              </p>
            </div>
            <div>
              <Shirt size={22} />
              <p>
                <strong>Clean photos work best</strong>
                <span>Front-facing product images on plain backgrounds blend most naturally.</span>
              </p>
            </div>
            <div>
              <ImagePlus size={22} />
              <p>
                <strong>Upload your own</strong>
                <span>Add your own garment photos and try them on instantly.</span>
              </p>
            </div>
          </div>
          <p className="form-note">
            Camera video stays on your device. No video is uploaded or stored.
          </p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
