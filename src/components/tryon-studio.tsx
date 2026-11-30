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
  RotateCcw,
  Shirt,
  Sparkles,
  Upload,
  User,
  X,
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

type MannequinPose = "front" | "side" | "back";

export function TryonStudio({
  garments,
  brandName,
}: {
  garments: Garment[];
  brandName: string;
}) {
  const [selected, setSelected] = useState(garments[0]);
  const [filter, setFilter] = useState("All pieces");
  const [pose, setPose] = useState<MannequinPose>("front");
  const [uploadedGarments, setUploadedGarments] = useState<Garment[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [storeMode, setStoreMode] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  const [rotateY, setRotateY] = useState(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [zoom, setZoom] = useState(1);
  const roomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const animationRef = useRef<ReturnType<typeof requestAnimationFrame>>(0);
  const rotateAngle = useRef(0);

  const allGarments = [...uploadedGarments, ...garments];
  const filtered = allGarments.filter(
    (item) => filter === "All pieces" || garmentCategory(item) === filter,
  );

  const handleSelect = useCallback((garment: Garment) => {
    setApplying(true);
    setApplied(false);
    setTimeout(() => {
      setSelected(garment);
      setApplying(false);
      setApplied(true);
      setTimeout(() => setApplied(false), 2000);
    }, 600);
  }, []);

  useEffect(() => {
    if (autoRotate) {
      const animate = () => {
        rotateAngle.current += 0.4;
        setRotateY(rotateAngle.current);
        animationRef.current = requestAnimationFrame(animate);
      };
      animationRef.current = requestAnimationFrame(animate);
      return () => cancelAnimationFrame(animationRef.current);
    } else {
      cancelAnimationFrame(animationRef.current);
    }
  }, [autoRotate]);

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

  function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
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

  const poseClass = pose === "side" ? "pose-side" : pose === "back" ? "pose-back" : "pose-front";
  const categories = ["All pieces", ...new Set(allGarments.map(garmentCategory))];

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
            <p>Pick a garment and see it on the 3D mannequin instantly.</p>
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
              <p className="eyebrow">3D FITTING ROOM</p>
              <h1>Find your next <em>look.</em></h1>
              <p className="page-description">
                Pick a piece. See it on the mannequin. Rotate to explore every angle.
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
                <span className="preview-title"><Shirt size={18} />3D Preview</span>
                <span className={cn("camera-status", applied && "is-live")}>
                  <span />
                  {applying ? "Applying garment…" : applied ? "Garment applied" : "Ready"}
                </span>
              </div>

              <div className="mannequin-stage">
                <div
                  className={cn("mannequin-scene", poseClass)}
                  style={{ transform: `rotateY(${rotateY}deg) scale(${zoom})` }}
                >
                  <div className="mannequin-body">
                    <div className="mannequin-head" />
                    <div className="mannequin-neck" />
                    <div className="mannequin-torso" />
                    <div className="mannequin-arm mannequin-arm-left" />
                    <div className="mannequin-arm mannequin-arm-right" />
                    <div className="mannequin-leg mannequin-leg-left" />
                    <div className="mannequin-leg mannequin-leg-right" />
                  </div>
                  <div className={cn("garment-overlay", applying && "applying")}>
                    <img src={selected.image} alt={selected.name} className="garment-render" />
                  </div>
                </div>

                {applying && (
                  <div className="connecting-overlay">
                    <LoaderCircle className="spin" size={28} />
                    <strong>Applying {selected.name}</strong>
                    <span>Dressing the mannequin…</span>
                  </div>
                )}

                <div className="stage-selected">
                  <span>SELECTED PIECE</span>
                  <strong>{selected.name}</strong>
                  <span className="selected-piece-category">{selected.color}</span>
                </div>
              </div>

              <div className="preview-controls">
                <div className="pose-controls">
                  <label>View angle</label>
                  <div className="pose-buttons">
                    {(["front", "side", "back"] as MannequinPose[]).map((p) => (
                      <button
                        key={p}
                        className={cn("pose-btn", pose === p && "active")}
                        onClick={() => { setPose(p); setAutoRotate(false); setRotateY(p === "side" ? -90 : p === "back" ? 180 : 0); rotateAngle.current = p === "side" ? -90 : p === "back" ? 180 : 0; }}
                      >
                        {p === "front" ? "Front" : p === "side" ? "Side" : "Back"}
                      </button>
                    ))}
                    <button
                      className={cn("pose-btn", autoRotate && "active")}
                      onClick={() => setAutoRotate(!autoRotate)}
                    >
                      <RotateCcw size={14} /> 360°
                    </button>
                  </div>
                </div>

                <div className="zoom-controls">
                  <label>Zoom</label>
                  <div className="zoom-buttons">
                    <button onClick={() => setZoom((z) => Math.max(0.6, z - 0.15))}>−</button>
                    <span>{Math.round(zoom * 100)}%</span>
                    <button onClick={() => setZoom((z) => Math.min(1.8, z + 0.15))}>+</button>
                  </div>
                </div>

                {applied && (
                  <p className="session-message" role="status">
                    <Check size={14} /> {selected.name} is now on the mannequin. Rotate to see it from any angle.
                  </p>
                )}

                <div className="camera-buttons">
                  <Button onClick={() => handleSelect(selected)} className="start-button">
                    <Sparkles size={18} />
                    Reapply garment
                  </Button>
                </div>
                <p className="camera-note">
                  <Shirt size={14} />
                  <span>3D mannequin preview — no camera or API key needed. Upload your own garment photos to see them here.</span>
                </p>
              </div>
            </section>
          </div>

          <footer className="workspace-footer">
            <span>3D styling preview. This is a visual mockup — check actual measurements before purchasing.</span>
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
            <p className="muted">Choose a front-facing product photo on a clean background for the best result.</p>
            <Button onClick={() => fileInputRef.current?.click()}>
              <Upload size={16} />
              Choose image
            </Button>
            <p className="form-note">JPEG, PNG or WebP. The image appears on the mannequin instantly.</p>
          </div>
        </div>
      )}

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent>
          <div className="dialog-heading-icon"><Sparkles size={24} /></div>
          <DialogTitle className="dialog-title">A better view of your next look.</DialogTitle>
          <DialogDescription className="muted">Get the most from the 3D fitting room.</DialogDescription>
          <div className="help-items">
            <div>
              <User size={22} />
              <p>
                <strong>Rotate the mannequin</strong>
                <span>Use Front, Side, Back or 360° auto-rotate to see the garment from every angle.</span>
              </p>
            </div>
            <div>
              <Shirt size={22} />
              <p>
                <strong>Start with a clean garment photo</strong>
                <span>Front-facing product images on simple backgrounds make details easier to see.</span>
              </p>
            </div>
            <div>
              <ImagePlus size={22} />
              <p>
                <strong>Upload your own</strong>
                <span>Add your own garment photos and they appear on the mannequin instantly.</span>
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
