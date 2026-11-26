"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  Check,
  ChevronDown,
  CircleHelp,
  ImagePlus,
  Layers2,
  LoaderCircle,
  LogIn,
  Monitor,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Video,
} from "lucide-react";
import { brand } from "@/lib/brand";
import { garmentCategory, sampleGarments, type Garment } from "@/lib/products";
import { useTryon } from "@/hooks/use-tryon";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { UploadDialog } from "@/components/upload-dialog";
import { cn } from "@/lib/utils";
import { EditGarment } from "@/components/edit-garment";
import { ShopifyButton } from "@/components/shopify-button";
import { CatalogEditor } from "@/components/catalog-editor";
import { readCatalog, storeGarment, type Catalog } from "@/lib/catalog-client";
import { isOutfitType, outfitTypes } from "@/lib/pakistani-outfits";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Setup = {
  auth: boolean;
  owner: boolean;
  provider: boolean;
  configured: boolean;
};

export function TryonStudio({
  setup,
  isOwner,
  isTester,
  costPerSecond,
  catalogSlug,
  garmentId,
}: {
  setup: Setup;
  isOwner: boolean;
  isTester: boolean;
  costPerSecond: number;
  catalogSlug?: string;
  garmentId?: string;
}) {
  const [garments, setGarments] = useState(sampleGarments);
  const [selected, setSelected] = useState(sampleGarments[0]);
  const [filter, setFilter] = useState("All pieces");
  const [view, setView] = useState<"fitting" | "catalog">("fitting");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [consent, setConsent] = useState(false);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogState, setCatalogState] = useState(catalogSlug ? "loading" : "ready");
  const [catalogError, setCatalogError] = useState("");
  const [storeMode, setStoreMode] = useState(false);
  const [allowance, setAllowance] = useState<number | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(0);
  const [feedback, setFeedback] = useState<"off" | "pending" | "sending" | "sent">("off");
  const [feedbackError, setFeedbackError] = useState("");
  const roomRef = useRef<HTMLDivElement>(null);
  const previousPhase = useRef("");
  const sawOutput = useRef(false);
  const [savingGarment, setSavingGarment] = useState(false);
  const localImages = useRef<string[]>([]);
  const tryon = useTryon(costPerSecond);
  const videoRef = useRef<HTMLVideoElement>(null);
  const miniVideoRef = useRef<HTMLVideoElement>(null);
  const active = [
    "camera",
    "ready",
    "connecting",
    "live",
    "switching",
  ].includes(tryon.phase);
  const busy = ["camera", "connecting", "switching"].includes(tryon.phase);
  const generating = tryon.phase === "live" || tryon.phase === "switching";
  const filtered = garments.filter(
    (item) => filter === "All pieces" || garmentCategory(item) === filter,
  );
  const canStart = setup.provider;
  const trackUsage = canStart && (isOwner || isTester);
  const stream = tryon.output || tryon.camera;
  const hasOutput = Boolean(tryon.output);
  const brandName = catalogSlug && catalog ? catalog.name : brand.name;
  const fullOutfit = Boolean(selected.outfitType && selected.outfitType !== "top");
  const cooldown = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));
  const loginPath = catalogSlug ? `/login?brand=${catalogSlug}${garmentId ? `&garment=${garmentId}` : ""}` : "/login";
  const canManage = canStart && !catalogSlug;

  useEffect(() => {
    if (!setup.auth || (!catalogSlug && !canStart)) return;
    let current = true;
    readCatalog(catalogSlug, garmentId).then(({ catalog, garments: saved }) => {
      if (!current) return;
      setCatalog(catalog);
      if (catalogSlug) {
        const linked = saved.find((item) => item.id === garmentId);
        setCatalogState(!catalog ? "missing" : garmentId && !linked ? "unavailable" : saved.length ? "ready" : "empty");
        if (saved.length) {
          setGarments(saved);
          setSelected(linked ?? saved[0]);
        }
      } else if (saved.length) {
        setGarments((items) => [...saved, ...items.filter((item) => !saved.some((piece) => piece.id === item.id))]);
      }
    }).catch(() => {
      if (!current) return;
      if (catalogSlug) setCatalogState("error");
      else setCatalogError("Could not load your saved catalog.");
    });
    return () => { current = false; };
  }, [setup.auth, canStart, catalogSlug, garmentId]);

  useEffect(() => {
    if (!trackUsage || ["connecting", "switching", "camera"].includes(tryon.phase)) return;
    let current = true;
    async function refreshAllowance() {
      const { data } = await createSupabaseBrowserClient().rpc("tryon_allowance");
      if (!current || !data?.length) return;
      const clock = Date.now();
      setNow(clock);
      setAllowance(data[0].remaining);
      setCooldownUntil(clock + data[0].retry_after * 1000);
    }
    void refreshAllowance();
    const timer = window.setInterval(refreshAllowance, 60_000);
    return () => {
      current = false;
      window.clearInterval(timer);
    };
  }, [trackUsage, tryon.phase]);

  useEffect(() => {
    if (cooldownUntil <= Date.now()) return;
    const timer = window.setInterval(() => {
      const clock = Date.now();
      setNow(clock);
      if (clock >= cooldownUntil) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

  function logEvent(event: string, match?: { garment_match: boolean; appearance_match: boolean }, garment = selected) {
    if (!trackUsage) return Promise.resolve({} as never);
    return createSupabaseBrowserClient().from("tryon_events").insert({
      event,
      garment_category: garment.outfitType || garment.category,
      garment_name: garment.sample || garment.color === "Brand garment" ? garment.name : "Uploaded garment",
      catalog_slug: catalogSlug,
      diagnostic: event.endsWith("_failed") ? describeTryonIssue(tryon.error) : undefined,
      ...match,
    });
  }

  useEffect(() => {
    const previous = previousPhase.current;
    if (previous === tryon.phase) return;
    previousPhase.current = tryon.phase;
    if (!trackUsage) return;
    if (tryon.phase === "ready") void logEvent("camera_ready").then(() => {});
    if (tryon.phase === "live" && !sawOutput.current) {
      sawOutput.current = true;
      setFeedback("off");
      void logEvent("session_started").then(() => {});
    }
    if (tryon.phase === "error") {
      const event = previous === "camera" ? "camera_failed" : "session_failed";
      void logEvent(event).then(() => {});
    }
    if (sawOutput.current && (tryon.phase === "ended" || tryon.phase === "error")) {
      sawOutput.current = false;
      setFeedback("pending");
    }
  }, [tryon.phase, canStart]);

  async function savePiece() {
    setSavingGarment(true);
    setCatalogError("");
    try {
      await storeGarment(selected);
      setGarments((items) => items.map((item) => item.id === selected.id ? { ...item, color: "Brand garment" } : item));
      setSelected({ ...selected, color: "Brand garment" });
    } catch {
      setCatalogError("Could not save this garment. Check your connection and try again.");
    } finally { setSavingGarment(false); }
  }

  async function removePiece() {
    setSavingGarment(true);
    setCatalogError("");
    try {
      const { error } = await createSupabaseBrowserClient().from("tryon_garments").delete().eq("id", selected.id);
      if (error) throw error;
      setGarments((items) => items.filter((item) => item.id !== selected.id));
      setSelected(sampleGarments[0]);
    } catch {
      setCatalogError("Could not remove this garment.");
    } finally { setSavingGarment(false); }
  }

  useEffect(() => {
    function exitStoreMode() {
      if (!document.fullscreenElement) setStoreMode(false);
    }
    document.addEventListener("fullscreenchange", exitStoreMode);
    return () => document.removeEventListener("fullscreenchange", exitStoreMode);
  }, []);

  function toggleStoreMode() {
    if (storeMode) {
      setStoreMode(false);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      return;
    }
    setStoreMode(true);
    changeView("fitting");
    void roomRef.current?.requestFullscreen?.().catch(() => {});
  }

  function resetRoom() {
    sawOutput.current = false;
    tryon.stop();
    setConsent(false);
    setFeedback("off");
    setFeedbackError("");
    setSelected(garments[0]);
    setFilter("All pieces");
    setView("fitting");
  }

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
    if (miniVideoRef.current) miniVideoRef.current.srcObject = tryon.camera;
  }, [stream, tryon.camera, view]);

  useEffect(
    () => () => localImages.current.forEach((url) => URL.revokeObjectURL(url)),
    [],
  );

  async function choose(garment: Garment) {
    if (busy) return;
    const applied = await tryon.switchGarment(garment);
    if (applied) {
      setSelected(garment);
      if (generating && trackUsage) void logEvent("garment_switched", undefined, garment).then(() => {});
    }
  }

  function start() {
    if (!canStart) return setConnectOpen(true);
    if (!consent || (trackUsage && (cooldown > 0 || allowance === 0))) return;
    void tryon.start(selected);
  }

  function changeView(next: "fitting" | "catalog") {
    if (next !== view && active)
      tryon.stop("Session stopped while opening the catalog.");
    setView(next);
  }

  function openUpload() {
    if (active) tryon.stop("Session stopped to add a new garment.");
    setUploadOpen(true);
  }

  const status = {
    idle: "Camera off",
    camera: "Opening camera",
    ready: "Camera preview",
    connecting: "Connecting to AI",
    live: "Live AI try-on",
    switching: "Applying garment",
    ended: "Camera off",
    error: "Needs attention",
  }[tryon.phase];

  if (catalogSlug && catalogState !== "ready") return <main className="standalone-page">
    <h1>{catalog?.name || "Brand fitting room"}</h1>
    <p role="status">{{
      loading: "Loading the brand catalog…",
      empty: "This catalog has no garments yet.",
      missing: "This fitting-room link is unavailable.",
      unavailable: "This garment is no longer available in the fitting room.",
      error: "The catalog could not load. Refresh to try again.",
    }[catalogState]}</p>
    <Link href="/">Open Try On Studio</Link>
  </main>;

  return (
    <div ref={roomRef} className={cn("app-shell", storeMode && "store-mode")}>
      <aside className="sidebar">
        <Link href="/" className="wordmark" aria-label={`${brandName} home`}>
          <span className="brand-mark">
            {catalogSlug && catalog?.logo ? <img src={catalog.logo} alt="" className="catalog-logo" /> : <Layers2 size={21} strokeWidth={1.7} />}
          </span>
          <span>{brandName}</span>
        </Link>
        <div className="workspace-label">YOUR WORKSPACE</div>
        <nav className="side-navigation" aria-label="Workspace">
          <button
            className={cn("nav-item", view === "fitting" && "active")}
            onClick={() => changeView("fitting")}
          >
            <Monitor size={19} />
            Fitting room
          </button>
          <button
            className={cn("nav-item", view === "catalog" && "active")}
            onClick={() => changeView("catalog")}
          >
            <Layers2 size={19} />
            Demo catalog<span className="nav-count">{garments.length}</span>
          </button>
          <Link className="nav-item" href="/setup">
            <Settings2 size={19} />
            Project setup
          </Link>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="sidebar-note-icon">
              <Sparkles size={19} />
            </span>
            <strong>
              Your brand.
              <br />
              Their next look.
            </strong>
            <p>Building your virtual fitting experience.</p>
          </div>
          <button className="nav-item" onClick={() => setHelpOpen(true)}>
            <CircleHelp size={18} />
            How it works
          </button>
          <div className="workspace-account">
            <span className="account-avatar">{brand.name.slice(0, 1)}</span>
            <div>
              <strong>Development workspace</strong>
              <span>
                {isOwner ? "Owner signed in" : isTester ? "Tester signed in" : "Sign-in needed"}
              </span>
            </div>
          </div>
        </div>
      </aside>

      <div className="workspace-main">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace<span>/</span>
            <strong>
              {view === "fitting" ? "Fitting room" : "Demo catalog"}
            </strong>
          </div>
          <div className="topbar-actions">
            {!catalogSlug && !canStart && <Link href="/retailers" className={buttonVariants({ variant: "secondary", size: "small" })}>For retailers</Link>}
            <Button variant="secondary" onClick={toggleStoreMode}>{storeMode ? "Exit store mode" : "Store mode"}</Button>
            {storeMode && <Button variant="secondary" onClick={resetRoom}>Reset</Button>}
            <Link
              href={isOwner ? "/owner" : isTester ? "#main-content" : loginPath}
              className={buttonVariants({
                variant: "secondary",
                size: "small",
              })}
            >
              {isOwner ? <Settings2 size={15} /> : <LogIn size={15} />}
              {isOwner ? "Owner dashboard" : isTester ? "Fitting room" : "Sign in"}
            </Link>
          </div>
        </header>

        <main id="main-content" className="main-content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">THE FITTING ROOM</p>
              <h1>
                Find your next <em>look.</em>
              </h1>
              <p className="page-description">
                Pick a piece. Open your camera. Make it yours.
              </p>
            </div>
            <Button variant="secondary" onClick={openUpload} disabled={busy}>
              <ImagePlus size={18} />
              Upload a garment
            </Button>
          </div>

          {!setup.configured && (
            <div className="setup-banner">
              <span className="setup-banner-icon">
                <SlidersHorizontal size={18} />
              </span>
              <p>
                <strong>Your studio is taking shape.</strong> Connect your
                services to enable live AI try-on.
              </p>
              <Link href="/setup">Complete setup</Link>
            </div>
          )}
          {setup.configured && !canStart && (
            <div className="setup-banner">
              <span className="setup-banner-icon">
                <ShieldCheck size={18} />
              </span>
              <p>
                <strong>Live testing is ready.</strong> Sign in to start a live
                AI session.
              </p>
              <Link href={loginPath}>Sign in</Link>
            </div>
          )}

          {view === "catalog" && canManage && <CatalogEditor catalog={catalog} onSave={setCatalog} />}
          {catalogError && <p className="error-message" role="alert">{catalogError}</p>}
          {canManage && catalog && !selected.sample && (
            selected.color === "Brand garment"
              ? <Button variant="secondary" onClick={removePiece} disabled={savingGarment || active}>Remove selected garment from catalog</Button>
              : <Button variant="secondary" onClick={savePiece} disabled={savingGarment || active}>Save {selected.name} to catalog</Button>
          )}
          {canManage && catalog && selected.color === "Brand garment" && (
            <EditGarment key={selected.id} garment={selected} disabled={active} onSave={(updated) => {
              setSelected(updated);
              setGarments((items) => items.map((item) => item.id === updated.id ? updated : item));
            }} />
          )}
          {canManage && catalog?.published && selected.color === "Brand garment" && (
            <ShopifyButton slug={catalog.slug} garmentId={selected.id} />
          )}
          {view === "catalog" ? (
            <section className="catalog-page" aria-label="Demo catalog">
              <div className="section-heading">
                <h2>Pieces to try</h2>
                <span>{garments.length} garments</span>
              </div>
              <p className="muted catalog-description">
                Select a garment to open
                the fitting room.
              </p>
              <div className="catalog-grid">
                {garments.map((garment) => (
                  <button
                    key={garment.id}
                    className="catalog-card"
                    onClick={() => {
                      setSelected(garment);
                      setView("fitting");
                    }}
                  >
                    <div className="catalog-image">
                      <img src={garment.image} alt={garment.name} />
                    </div>
                    <span className="garment-category">
                      {garment.sample ? "Demo garment" : garment.color === "Brand garment" ? "Saved garment" : "Session upload"}
                    </span>
                    <strong>{garment.name}</strong>
                    <span className="muted">{garment.color}</span>
                  </button>
                ))}
              </div>
              <p className="sample-note">
                Sample garments come from Decart's open-source examples and
                retain their original branding. Upload your own product photos
                to test your catalog.
              </p>
            </section>
          ) : (
            <>
              <div className="fitting-layout">
                <section
                  className="collection-panel"
                  aria-label="Garment selection"
                >
                  <div className="section-heading">
                    <h2>Pick your piece</h2>
                    <span>{garments.length} garments</span>
                  </div>
                  <div className="filter-tabs" aria-label="Filter garments">
                    {["All pieces", ...new Set(garments.map(garmentCategory))].map((item) => (
                      <button
                        key={item}
                        aria-pressed={filter === item}
                        className={cn(
                          "filter-tab",
                          filter === item && "selected",
                        )}
                        onClick={() => setFilter(item)}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                  <div className="garment-grid">
                    {filtered.map((garment) => (
                      <button
                        key={garment.id}
                        aria-pressed={selected.id === garment.id}
                        className={cn(
                          "garment-card",
                          selected.id === garment.id && "selected",
                        )}
                        onClick={() => void choose(garment)}
                        disabled={busy}
                      >
                        <div className="garment-image">
                          <img src={garment.image} alt={garment.name} />
                          {selected.id === garment.id && (
                            <span className="selected-check">
                              <Check size={14} strokeWidth={2.5} />
                            </span>
                          )}
                        </div>
                        <span className="garment-category">
                          {garmentCategory(garment)}
                        </span>
                        <strong>{garment.name}</strong>
                        <span className="garment-color">{garment.color}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    className="add-piece"
                    onClick={openUpload}
                    disabled={busy}
                  >
                    <ImagePlus size={19} />
                    <span>Add your own garment</span>
                  </button>
                  <p className="sample-note">
                    {catalogSlug ? "Garments from this brand's catalog." : "Save uploads to a brand catalog to use them across visits."}
                  </p>
                </section>

                <section
                  className="preview-panel"
                  aria-label="Camera and live try-on"
                >
                  <div className="preview-toolbar">
                    <span className="preview-title">
                      <Video size={18} />
                      Your fitting room
                    </span>
                    <span
                      className={cn("camera-status", generating && "is-live")}
                    >
                      <span />
                      {status}
                    </span>
                  </div>
                  <div className={cn("video-stage", stream && "has-stream", fullOutfit && "full-outfit-stage")}>
                    {stream ? (
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className={cn("main-video", !hasOutput && tryon.cameraFacing === "user" && "mirrored")}
                        aria-label={
                          hasOutput
                            ? "Live AI garment preview"
                            : "Original camera preview"
                        }
                      />
                    ) : (
                      <div className="garment-poster">
                        <div className="poster-grain" />
                        <span className="poster-label">GARMENT REFERENCE</span>
                        <h2>
                          See it
                          <br />
                          <em>on you.</em>
                        </h2>
                        <img
                          src={selected.image}
                          alt={`${selected.name}, selected garment reference`}
                          className="poster-garment"
                        />
                        <span className="poster-footnote">
                          Your camera preview will appear here
                        </span>
                      </div>
                    )}
                    {stream && (
                      <span className="feed-label">
                        {hasOutput ? "AI try-on" : "Original camera"}
                      </span>
                    )}
                    {hasOutput && tryon.camera && (
                      <div className={cn("original-preview", tryon.cameraFacing === "environment" && "rear-preview")}>
                        <video
                          ref={miniVideoRef}
                          autoPlay
                          playsInline
                          muted
                          aria-label="Original camera"
                        />
                        <span>Original</span>
                      </div>
                    )}
                    {tryon.phase === "connecting" && (
                      <div className="connecting-overlay">
                        <LoaderCircle className="spin" size={30} />
                        <strong>Getting your look ready</strong>
                        <span>Connecting to the live AI service</span>
                      </div>
                    )}
                    {tryon.phase === "camera" && (
                      <div className="connecting-overlay">
                        <Camera size={30} />
                        <strong>Allow camera access</strong>
                        <span>Check your browser's permission prompt</span>
                      </div>
                    )}
                    <div className="stage-selected">
                      <span>SELECTED PIECE</span>
                      <strong>{selected.name}</strong>
                      <span className="selected-piece-category">
                        {selected.color}
                      </span>
                    </div>
                  </div>
                  <div className="preview-controls">
                    <p className="tryon-steps">1. Choose an outfit · 2. Preview camera · 3. Start live try-on</p>
                    {fullOutfit && <p className="camera-note">Step back until the camera shows you from head to toe. {selected.outfitType && isOutfitType(selected.outfitType) && outfitTypes[selected.outfitType].label + " preview."}</p>}
                    {canStart && allowance !== null && <p className="session-message" role="status">
                      {allowance} sessions remaining today{cooldown ? ` · Try again in ${cooldown}s` : ""}
                    </p>}
                    <div className="session-readout">
                      <div>
                        <span>Session time</span>
                        <strong>
                          {Math.floor(tryon.seconds)
                            .toString()
                            .padStart(2, "0")}
                          <small> / {tryon.maxSeconds}s</small>
                        </strong>
                      </div>
                      <div>
                        <span>Estimated AI cost</span>
                        <strong>
                          ${(tryon.seconds * tryon.costPerSecond).toFixed(2)}
                          <small> USD</small>
                        </strong>
                      </div>
                    </div>
                    {tryon.error && (
                      <p className="error-message" role="alert">
                        {tryon.error}
                      </p>
                    )}
                    {tryon.message && (
                      <p className="session-message" role="status">
                        {tryon.message}
                      </p>
                    )}
                    {canStart && !generating && (
                      <label className="consent-label">
                        <input
                          type="checkbox"
                          checked={consent}
                          onChange={(event) => setConsent(event.target.checked)}
                        />
                        <span>
                          I agree to send my camera video and selected garment
                          to Decart for live try-on. The operator can review garment activity and feedback.
                        </span>
                      </label>
                    )}
                    <fieldset className="camera-facing" disabled={busy || generating}>
                      <legend>Camera</legend>
                      <label>
                        <input type="radio" name="camera-facing" checked={tryon.cameraFacing === "user"}
                          onChange={() => tryon.selectCamera("user")} />
                        Front camera
                      </label>
                      <label>
                        <input type="radio" name="camera-facing" checked={tryon.cameraFacing === "environment"}
                          onChange={() => tryon.selectCamera("environment")} />
                        Rear camera
                      </label>
                    </fieldset>
                    {tryon.cameraFacing === "environment" && !generating && <p className="camera-note">
                      Prop up your phone or ask someone to hold it so the rear camera can frame you from head to toe.
                    </p>}
                    <div className="camera-buttons">
                      {generating || tryon.phase === "connecting" ? (
                        <Button
                          onClick={() => tryon.stop()}
                          className="start-button"
                        >
                          <Square size={17} fill="currentColor" />
                          Stop session
                        </Button>
                      ) : (
                        <Button
                          onClick={start}
                          disabled={busy || (canStart && (!consent || cooldown > 0 || allowance === 0))}
                          className="start-button"
                        >
                          <Sparkles size={18} />
                          Start live try-on
                        </Button>
                      )}
                      {active && !generating && tryon.phase !== "connecting" ? (
                        <Button
                          variant="secondary"
                          onClick={() => tryon.stop()}
                        >
                          <CameraOff size={18} />
                          Camera off
                        </Button>
                      ) : (
                        !generating &&
                        tryon.phase !== "connecting" && (
                          <Button
                            variant="secondary"
                            onClick={() => void tryon.previewCamera()}
                            disabled={busy}
                          >
                            <Camera size={18} />
                            Preview camera
                          </Button>
                        )
                      )}
                    </div>
                    <p className="camera-note">
                      <ShieldCheck size={14} />
                      <span>
                        Camera preview stays on your device. AI starts when you
                        choose.
                      </span>
                    </p>
                    {feedback === "sent" && <p role="status">Thanks for your feedback.</p>}
                    {(feedback === "pending" || feedback === "sending") && <form className="tryon-feedback" onSubmit={async (event) => {
                      event.preventDefault();
                      const fields = new FormData(event.currentTarget);
                      setFeedback("sending");
                      setFeedbackError("");
                      const { error } = await logEvent("feedback", {
                        garment_match: fields.get("garment") === "yes",
                        appearance_match: fields.get("appearance") === "yes",
                      });
                      if (error) {
                        setFeedback("pending");
                        setFeedbackError("Feedback could not be saved. Try again.");
                      } else setFeedback("sent");
                    }}>
                      <strong>How did it look?</strong>
                      <label>Did the garment match? <select name="garment" required defaultValue=""><option value="" disabled>Choose</option><option value="yes">Yes</option><option value="no">No</option></select></label>
                      <label>Did your appearance stay consistent? <select name="appearance" required defaultValue=""><option value="" disabled>Choose</option><option value="yes">Yes</option><option value="no">No</option></select></label>
                      <Button type="submit" variant="secondary" disabled={feedback === "sending"}>Send feedback</Button>
                      {feedbackError && <p role="alert">{feedbackError}</p>}
                    </form>}
                  </div>
                </section>
              </div>
              <footer className="workspace-footer">
                <span>
                  Live styling preview. Check the retailer's measurements for
                  sizing.
                </span>
                <button onClick={() => setHelpOpen(true)}>
                  Tips for a better try-on <ChevronDown size={14} />
                </button>
              </footer>
            </>
          )}
        </main>
      </div>

      <UploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onAdd={(garment) => {
          localImages.current.push(garment.image);
          setGarments((items) => [garment, ...items]);
          setSelected(garment);
          setFilter("All pieces");
        }}
      />
      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent>
          <div className="dialog-heading-icon">
            <Sparkles size={24} />
          </div>
          <DialogTitle className="dialog-title">
            A better view of your next look.
          </DialogTitle>
          <DialogDescription className="muted">
            Get the most from a live fitting session.
          </DialogDescription>
          <div className="help-items">
            <div>
              <Camera size={22} />
              <p>
                <strong>Give your camera a clear view</strong>
                <span>
                  Face a light source, keep your upper body in frame, and use a
                  stable connection.
                </span>
              </p>
            </div>
            <div>
              <Layers2 size={22} />
              <p>
                <strong>Start with a clean garment photo</strong>
                <span>
                  Front-facing product images on simple backgrounds make details
                  easier to reproduce.
                </span>
              </p>
            </div>
            <div>
              <ShieldCheck size={22} />
              <p>
                <strong>Use the preview for styling</strong>
                <span>
                  Check the retailer's size guide and garment measurements
                  before purchasing.
                </span>
              </p>
            </div>
          </div>
          <p className="form-note">
            The application keeps camera video out of its database. Live try-on
            transmits video and the selected garment to Decart for processing
            under its terms.
          </p>
        </DialogContent>
      </Dialog>
      <Dialog open={connectOpen} onOpenChange={setConnectOpen}>
        <DialogContent>
          <div className="dialog-heading-icon">
            <Settings2 size={24} />
          </div>
          <DialogTitle className="dialog-title">
            {!setup.configured
              ? "Connect your studio."
              : !canStart
                ? "Sign in to try it live."
                : "Ready when you are."}
          </DialogTitle>
          <DialogDescription className="muted">
            {!setup.configured
              ? "Your catalog and camera preview are available. Complete the service connections to activate the AI fitting room."
              : !canStart
                ? "Sign in with your approved demo account."
                : "Accept the camera-processing agreement below the preview, then start your session."}
          </DialogDescription>
          <div className="connection-checks">
            <span>
              <Check size={17} />
              Catalog and garment selection
            </span>
            <span>
              <Check size={17} />
              Local camera preview
            </span>
            <span className={!setup.configured ? "muted" : ""}>
              <Settings2 size={17} />
              {setup.configured
                ? "AI credentials present"
                : "AI service connection required"}
            </span>
          </div>
          <Link
            href={
              !setup.configured
                ? "/setup"
                : !canStart
                  ? loginPath
                  : "#main-content"
            }
            onClick={() => {
              if (canStart) setConnectOpen(false);
            }}
            className={buttonVariants()}
          >
            {!setup.configured
              ? "Open project setup"
              : !canStart
                ? "Sign in"
                : "Back to fitting room"}
          </Link>
        </DialogContent>
      </Dialog>
    </div>
  );
}


function describeTryonIssue(message: string) {
  if (/permission|declined/i.test(message)) return "Camera permission was declined.";
  if (/camera.+(found|available|support)|webcam/i.test(message)) return "The selected camera is unavailable.";
  if (/camera is in use/i.test(message)) return "The camera is in use by another app.";
  if (/credit/i.test(message)) return "Check provider credits or service availability.";
  if (/cool|allowance|wait/i.test(message)) return "The session was limited or cooling down.";
  if (/garment|image/i.test(message)) return "The garment reference could not load or apply.";
  if (/connect|stream/i.test(message)) return "The live stream could not connect or continue.";
  return "The try-on could not start or continue.";
}
