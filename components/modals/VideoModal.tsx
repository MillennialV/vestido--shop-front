"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import type { Garment } from "@/types/Garment";
import ThumbnailStrip from "@/components/product/ThumbnailStrip";
import QrCodeModal from "@/components/modals/QrCodeModal";
import { PUBLIC_URL } from "@/lib/seo";
import { slugify } from "@/lib/slugify";
import AccordionItem from "@/components/faq/AccordionItem";
import { useRemoteTheme } from "@/context/RemoteThemeContext";
import {
  CloseIcon,
  SpinnerIcon,
  WhatsappIcon,
  ShareIcon,
  QrCodeIcon,
  TikTokIcon,
  InstagramIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ShoppingCartIcon,
} from "@/components/ui/Icons";
import { useCart } from "@/context/CartContext";
import { trackWhatsAppClick, trackAddToCart } from "@/lib/analytics";

const getEmbedUrl = (url: string) => {
  if (!url) return null;
  if (url.includes("youtube.com") || url.includes("youtu.be")) {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=|shorts\/)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return match && match[2] && match[2].length === 11
      ? `https://www.youtube.com/embed/${match[2]}?autoplay=1&mute=1`
      : null;
  }
  if (url.includes("vimeo.com")) {
    const regExp =
      /vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^\/]*)\/videos\/|album\/(\d+)\/video\/|video\/|)(\d+)(?:$|\/|\?)/;
    const match = url.match(regExp);
    return match ? `https://player.vimeo.com/video/${match[3]}` : null;
  }
  return null;
};

interface VideoModalProps {
  isOpen: boolean;
  garment?: Garment;
  onClose: () => void;
  garmentList: Garment[];
  onChangeGarment: (garment: Garment) => void;
}

const VideoModal: React.FC<VideoModalProps> = ({
  isOpen,
  garment,
  onClose,
  garmentList = [],
  onChangeGarment,
}) => {
  const { storeInfo } = useRemoteTheme();
  const pathname = usePathname();
  const [isRendered, setIsRendered] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsRendered(true);
      setTimeout(() => setIsVisible(true), 10);
    } else {
      setIsVisible(false);
      const timer = setTimeout(() => setIsRendered(false), 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Gallery State & Logic
  interface MediaItem {
    id: string;
    type: "video" | "image";
    url: string;
    thumbnail?: string;
  }
  const [mediaList, setMediaList] = useState<MediaItem[]>([]);
  const [activeMedia, setActiveMedia] = useState<MediaItem | null>(null);

  useEffect(() => {
    if (garment) {
      const list: MediaItem[] = [];

      // 1. Video
      if (garment.videoUrl) {
        list.push({
          id: 'video',
          type: 'video',
          url: garment.videoUrl,
          thumbnail: garment.imagen_principal
        });
      }

      // 2. Main Image
      if (garment.imagen_principal) {
        list.push({
          id: 'main',
          type: 'image',
          url: garment.imagen_principal
        });
      }

      // 3. Extra Images
      if (garment.imagenes && garment.imagenes.length > 0) {
        garment.imagenes.forEach((img, idx) => {
          // Avoid adding the main image again if it is already in the list (simple URL check)
          const isDuplicate = list.some(existing => existing.url === img);
          if (!isDuplicate) {
            list.push({
              id: `extra-${idx}`,
              type: 'image',
              url: img
            });
          }
        });
      }

      setMediaList(list);
      // Reset active media to first item when garment changes
      setActiveMedia(list.length > 0 ? list[0] : null);
    }
  }, [garment]);

  const handleNextMedia = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!activeMedia || mediaList.length <= 1) return;
    const currentIndex = mediaList.findIndex(m => m.id === activeMedia.id);
    const nextIndex = (currentIndex + 1) % mediaList.length;
    setActiveMedia(mediaList[nextIndex]);
  };

  const handlePrevMedia = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!activeMedia || mediaList.length <= 1) return;
    const currentIndex = mediaList.findIndex(m => m.id === activeMedia.id);
    const prevIndex = (currentIndex - 1 + mediaList.length) % mediaList.length;
    setActiveMedia(mediaList[prevIndex]);
  };
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const thumbnailStripRef = useRef<HTMLDivElement>(null);
  const [isThumbnailStripVisible, setIsThumbnailStripVisible] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const productVariants = Array.isArray(
    (garment as unknown as { variants?: Array<{ id?: number | string; name?: string; sku?: string; price?: number | null; stock?: number | null; options?: Record<string, string> }> })?.variants
  )
    ? ((garment as unknown as { variants: Array<{ id?: number | string; name?: string; sku?: string; price?: number | null; stock?: number | null; options?: Record<string, string> }> }).variants)
    : [];
  const activeVariant = productVariants[selectedVariantIdx] ?? productVariants[0] ?? null;
  const displayStock = activeVariant?.stock ?? garment?.cantidad ?? 0;
  const displayPrice = activeVariant?.price ?? garment?.price ?? null;

  const [openAccordion, setOpenAccordion] = useState<string | null>(
    "description",
  );
  const [isVideoLoading, setIsVideoLoading] = useState(true);
  const [videoError, setVideoError] = useState<string | null>(null);
  const { addToCart } = useCart();

  const handleAccordionClick = (id: string) => {
    setOpenAccordion((prev) => (prev === id ? null : id));
  };

  const handleVideoCanPlay = () => {
    console.log("[VideoModal] Video can play");
    setIsVideoLoading(false);
    setVideoError(null);
  };

  const handleAddToCart = () => {
    if (garment) {
      addToCart(garment);
      trackAddToCart(garment.title, garment.id, typeof garment.price === "number" ? garment.price : parseFloat(String(garment.price || 0)));
      setToastMessage("¡Agregado al carrito!");
      setTimeout(() => setToastMessage(null), 3000);
    }
  };

  const handleVideoError = (
    e: React.SyntheticEvent<HTMLVideoElement, Event>,
  ) => {
    const event = e.nativeEvent as ErrorEvent;
    console.error("[VideoModal] Error loading video:", event);
    setIsVideoLoading(false);
    setVideoError("No se pudo cargar el video");
  };

  const handleVideoLoadStart = () => {
    console.log("[VideoModal] Video loading started");
    setIsVideoLoading(true);
    setVideoError(null);
  };

  const handleClose = () => {
    onClose();
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        handleClose();
        return;
      }

      if (!garment) return;
      const currentIndex = garmentList.findIndex((g) => g.id === garment.id);
      if (currentIndex === -1) return;

      let nextIndex = -1;

      if (event.key === "ArrowRight") {
        nextIndex = (currentIndex + 1) % garmentList.length;
      } else if (event.key === "ArrowLeft") {
        nextIndex =
          (currentIndex - 1 + garmentList.length) % garmentList.length;
      }

      if (nextIndex !== -1) {
        event.preventDefault();
        onChangeGarment(garmentList[nextIndex]);
      }
    };

    closeButtonRef.current?.focus();

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, garment, garmentList, onChangeGarment]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        isThumbnailStripVisible &&
        thumbnailStripRef.current &&
        !thumbnailStripRef.current.contains(event.target as Node)
      ) {
        setIsThumbnailStripVisible(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isThumbnailStripVisible]);

  useEffect(() => {
    // Reset video loading state only when active media changes and is a video
    if (activeMedia?.type === 'video') {
      setIsVideoLoading(true);
      setVideoError(null);
    }
  }, [activeMedia]);

  const handleShare = async () => {
    if (!garment) return;
    const currentSlug = garment.slug || slugify(garment.title);
    const shareUrl = `${PUBLIC_URL}/producto/${currentSlug}`;
    const shareText = `Mira este producto: ${garment.title}.`;

    try {
      const shareItem = {
        title: garment.title,
        text: shareText,
        url: shareUrl,
      };

      if (navigator.share) {
        await navigator.share({
          title: shareItem.title,
          text: shareItem.text,
          url: shareItem.url,
        });
        console.log("Contenido (solo texto) compartido exitosamente");
      } else {
        throw new Error("Funcion no disponible en este navegador");
      }

    } catch (error) {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      setToastMessage("¡Enlace copiado al portapapeles para compartir!");
    } finally {
      setTimeout(() => setToastMessage(null), 3000);
    }

  };


  const isMobileDevice = () => {
    if (typeof navigator === "undefined") return false;
    return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  };

  const shareFileToApps = async (fileUrl: string, garment: Garment) => {
    try {
      const response = await fetch(fileUrl);
      const blob = await response.blob();

      const file = new File([blob], "vestidos.mp4", {
        type: blob.type,
      });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `${garment.title}`,
          text: `Mira este producto: ${garment.title}.`,
        });
      } else {
        throw new Error("Share with files not supported");
      }
    } catch (err) {
      console.error(err);
      alert("Tu navegador no soporta compartir archivos directamente.");
    }
  };

  const handleSocialShare = async (platform: "TikTok" | "Instagram") => {
    if (!garment) return;

    const currentSlug = garment.slug || slugify(garment.title);
    const shareUrl = `${PUBLIC_URL}/producto/${currentSlug}`;
    const shareText = `Mira este vestido: ${garment.title} - Colección Womanity Boutique.`;

    const isMobile = isMobileDevice();

    // ----------- COMPARTIR NATIVO (Android/iOS) -----------
    if (isMobile && navigator.share) {
      try {
        await navigator.share({
          title: garment.title,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error("Error en navigator.share:", err);
        }
      }
    }

    // ----------- INSTAGRAM -----------
    if (platform === "Instagram") {

      if (isMobile) {

        if (garment.videoUrl) {
          try {
            await shareFileToApps(garment.videoUrl, garment);
            return;
          } catch (err) {
            console.warn("No se pudo compartir archivo, usamos fallback");
          }
        }

        await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);

        setToastMessage(
          "Elige Instagram en el menú para compartir, o pega el enlace copiado."
        );

        return;
      }

      // Desktop
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      setToastMessage("Comparte este enlace desde tu celular para Instagram.");
    }

    if (platform === "TikTok") {
      try {
        await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
        setToastMessage("Enlace copiado. ¡Pégalo en TikTok!");
        window.open("https://www.tiktok.com/messages", "_blank");
      } catch (err) {
        console.error("Error copiando enlace TikTok:", err);
        setToastMessage("No se pudo copiar el enlace.");
      }
    }
  };

  const isHome = pathname === "/" || pathname === "";
  const TitleTag = "h2";

  if (!garment) return null;

  let message = `Hola, me interesa el siguiente producto:\n\n`;
  message += `*Producto:* ${garment.title}\n`;
  if (garment.brand && garment.brand !== "No identificable") {
    message += `*Marca:* ${garment.brand}\n`;
  }
  message += `*ID de Producto:* ${garment.id}\n`;
  
  if (garment.atributos_dinamicos) {
    Object.entries(garment.atributos_dinamicos).forEach(([key, value]) => {
      if (value && String(value).trim() !== '' && String(value) !== 'undefined') {
        const formattedKey = key.charAt(0).toUpperCase() + key.slice(1);
        message += `*${formattedKey}:* ${value}\n`;
      }
    });
  }
  if (garment.price) {
    const priceValue =
      typeof garment.price === "string"
        ? parseFloat(garment.price)
        : garment.price;
    if (!isNaN(priceValue)) {
      message += `*Precio:* S/ ${priceValue.toFixed(2)}\n`;
    } else {
      message += `*Precio:* S/ ${garment.price}\n`;
    }
  }
  if (garment.slug) {
    const productUrl = `${PUBLIC_URL}/producto/${garment.slug}`;
    message += `*Enlace:* ${productUrl}\n`;
  }
  message += `\n¿Podrían darme más información sobre la disponibilidad?`;

  const phoneNumber = storeInfo?.whatsapp;
  const whatsappUrl = phoneNumber
    ? `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`
    : "#";

  const handleWhatsappClick = (e: React.MouseEvent) => {
    if (!phoneNumber) {
      e.preventDefault();
      setToastMessage("Debe configurar un número primero");
      setTimeout(() => setToastMessage(null), 3000);
    } else {
      trackWhatsAppClick(garment.title, garment.id);
    }
  };

  const productSchema = {
    "@context": "https://schema.org/",
    "@type": "Product",
    "name": garment.title,
    "image": garment.imagen_principal || (garment.imagenes && garment.imagenes[0]),
    "description": garment.description,
    "brand": {
      "@type": "Brand",
      "name": garment.brand && garment.brand !== "No identificable" ? garment.brand : "Womanity Boutique"
    },
    "offers": {
      "@type": "Offer",
      "priceCurrency": "PEN",
      "price": typeof garment.price === "number" ? garment.price : parseFloat(String(garment.price || 0)),
      "availability": garment.cantidad && garment.cantidad > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      "url": `${PUBLIC_URL}/producto/${garment.slug || slugify(garment.title)}`
    }
  };


  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />
      <div
        className={`fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-0 md:p-4 opacity-100`}
        onClick={handleClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <div
          className={`relative bg-color-four dark:bg-[#1a1a1a] rounded-none md:rounded-[25px] shadow-2xl w-full md:max-w-4xl h-full md:h-auto md:max-h-[min(90vh,800px)] flex flex-col overflow-hidden transition-all duration-300 ease-in-out ${isVisible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-8'}`}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            ref={closeButtonRef}
            onClick={handleClose}
            className="absolute top-4 right-4 text-stone-800 dark:text-stone-200 hover:text-black dark:hover:text-white bg-white/70 dark:bg-stone-700/70 hover:bg-white/90 dark:hover:bg-stone-700/90 backdrop-blur-sm rounded-full p-2 shadow-lg transition-all focus:outline-none z-20"
            aria-label="Cerrar modal"
          >
            <CloseIcon className="w-6 h-6" />
          </button>

          {toastMessage && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-cyan-500 text-white text-sm font-bold px-4 py-2 rounded-full animate-fade-in-out z-30">
              {toastMessage}
            </div>
          )}

          <div className="flex flex-col md:flex-row flex-grow overflow-y-auto md:overflow-hidden gap-0 custom-scrollbar">
            {/* Gallery Section - Video/Image Stage */}
            <div className="relative w-full md:w-1/2 flex flex-col flex-shrink-0">

              {/* Main Stage */}
              <div className="relative w-full flex-grow aspect-[3/4] md:aspect-[3/4] min-h-[300px] md:min-h-0 md:max-h-[min(80vh,700px)] p-0 md:p-[35px]">
                <div className="relative w-full h-full p-3 md:rounded-[15px] overflow-hidden">
                  {/* Navigation Arrows (Overlay) */}
                  {mediaList.length > 1 && (
                    <>
                      <button
                        onClick={handlePrevMedia}
                        className="absolute left-2 md:left-4 z-30 p-2 rounded-full bg-white/10 hover:bg-white/30 text-white transition-all backdrop-blur-sm group"
                        aria-label="Anterior elemento"
                      >
                        <ChevronLeftIcon className="w-6 h-6 md:w-8 md:h-8 opacity-75 group-hover:opacity-100" />
                      </button>
                      <button
                        onClick={handleNextMedia}
                        className="absolute right-2 md:right-4 z-30 p-2 rounded-full bg-white/10 hover:bg-white/30 text-white transition-all backdrop-blur-sm group"
                        aria-label="Siguiente elemento"
                      >
                        <ChevronRightIcon className="w-6 h-6 md:w-8 md:h-8 opacity-75 group-hover:opacity-100" />
                      </button>
                    </>
                  )}

                  {/* Media Content */}
                  <div className="relative w-full h-full flex items-center justify-center">
                    {activeMedia?.type === 'video' ? (
                      <>
                        {isVideoLoading && (
                          <div className="absolute inset-0 flex items-center justify-center z-20 bg-black/50">
                            <SpinnerIcon className="w-10 h-10 text-white animate-spin" />
                          </div>
                        )}
                        {videoError && (
                          <div className="absolute inset-0 flex items-center justify-center z-20 bg-black/80">
                            <div className="text-center text-white p-4">
                              <p className="text-lg font-semibold mb-2">Error</p>
                              <p className="text-sm opacity-80">{videoError}</p>
                            </div>
                          </div>
                        )}
                        {getEmbedUrl(activeMedia.url) ? (
                          <iframe
                            src={getEmbedUrl(activeMedia.url)!}
                            className="w-full h-full border-0 rounded-[15px]"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            onLoad={() => setIsVideoLoading(false)}
                          />
                        ) : (
                          <video
                            ref={videoRef}
                            key={activeMedia.url}
                            src={activeMedia.url}
                            autoPlay
                            loop
                            muted
                            controls={false}
                            playsInline
                            preload="auto"
                            onCanPlay={handleVideoCanPlay}
                            onError={handleVideoError}
                            onLoadStart={handleVideoLoadStart}
                            className="w-full h-full object-contain z-10 rounded-[15px]"
                          />
                        )}
                      </>
                    ) : activeMedia?.type === 'image' ? (
                      <Image
                        src={activeMedia.url}
                        alt={garment.title}
                        fill
                        unoptimized
                        className="object-cover z-10 rounded-[15px]"
                        sizes="(max-width: 1024px) 100vw, 75vw"
                        priority
                      />
                    ) : (
                      <div className="text-white text-center p-8">
                        <SpinnerIcon className="w-10 h-10 text-white animate-spin mb-4 mx-auto" />
                        <p className="text-sm opacity-80">Cargando...</p>
                      </div>
                    )}
                  </div>

                  <div className="absolute top-4 left-4 z-20 flex flex-col gap-3">
                    {/* Empty for now or maybe brand logo? */}
                  </div>

                  {(!garment.cantidad || garment.cantidad <= 0) && (
                    <div className="absolute inset-0 z-15 flex items-center justify-center bg-black/20 pointer-events-none m-3">
                      <span className="text-color-four text-[42px] font-[700]  uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.5)]">
                        No Disponible
                      </span>
                    </div>
                  )}

                  <div className="absolute bottom-6 right-6 z-20 flex flex-col items-center gap-3">
                    <button
                      onClick={() => setIsQrModalOpen(true)}
                      className="flex flex-col items-center text-white focus:outline-none rounded-full p-1 opacity-80 hover:opacity-100 transition-opacity"
                    >
                      <span className="bg-black/40 backdrop-blur-md rounded-full p-2.5 shadow-lg border border-white/10">
                        <QrCodeIcon className="w-5 h-5 text-white" />
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Internal Thumbnail Strip */}
              {mediaList.length > 1 && (
                <div className="w-full h-auto min-h-[80px] bg-slate-50 z-20 flex items-center gap-2 overflow-x-auto px-4 py-3 custom-scrollbar border-t border-slate-200 flex-shrink-0">
                  {mediaList.map((item, index) => (
                    <button
                      key={`${item.id}-${index}`}
                      onClick={(e) => { e.stopPropagation(); setActiveMedia(item); }}
                      className={`relative flex-shrink-0 w-14 h-14 md:w-16 md:h-16 rounded-lg overflow-hidden transition-all duration-300 border-2 ${activeMedia?.id === item.id ? 'border-stone-800 dark:border-white opacity-100 ring-1 ring-stone-800 dark:ring-white' : 'border-transparent opacity-60 hover:opacity-100 hover:border-stone-400'}`}
                    >
                      {item.type === 'video' ? (
                        <div className="w-full h-full bg-stone-900 flex items-center justify-center relative">
                          {item.thumbnail ? (
                            <Image src={item.thumbnail} alt="Video" fill unoptimized className="object-cover" />
                          ) : (
                            <div className="w-full h-full bg-stone-800" />
                          )}
                          <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                            <div className="w-6 h-6 bg-white/90 rounded-full flex items-center justify-center">
                              <span className="text-black text-[10px] ml-0.5">▶</span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <Image
                          src={item.url}
                          alt={`Vista ${index}`}
                          fill
                          unoptimized
                          className="object-cover"
                          sizes="80px"
                        />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex w-full md:w-1/2 p-6 md:p-8 lg:pt-[48px] lg:pb-[0px] lg:pr-[33px] lg:pl-[0px] flex flex-col md:overflow-y-auto custom-scrollbar">
              <div>
                <p className="font-info-product" >Stock: {displayStock}</p>
              </div>
              <div className="flex-shrink-0">
                <TitleTag
                  id="modal-title"
                  className="font-title-modal-product mt-[15px]"
                >
                  {garment.title}
                </TitleTag>
                {displayPrice !== null && displayPrice !== undefined && (
                  <p className={`font-price-modal-product mt-[17px] ${(!displayStock || displayStock <= 0) ? 'line-through opacity-50' : ''}`}>
                    S/{" "}
                    {typeof displayPrice === "number"
                      ? displayPrice.toFixed(2)
                      : Number(displayPrice).toFixed(2)}
                  </p>
                )}

                {productVariants.length > 1 && (
                  <div className="mt-5 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Opciones disponibles
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {productVariants.map((v, idx) => {
                        const isSelected = idx === selectedVariantIdx;
                        const outOfStock = v.stock !== null && v.stock !== undefined && Number(v.stock) <= 0;
                        return (
                          <button
                            key={v.id ?? idx}
                            type="button"
                            disabled={outOfStock}
                            onClick={() => setSelectedVariantIdx(idx)}
                            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
                              isSelected
                                ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                            } ${outOfStock ? 'opacity-45 line-through cursor-not-allowed' : ''}`}
                          >
                            {v.name || `Variante ${idx + 1}`}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className={`flex flex-col gap-3 ${productVariants.length > 1 ? 'mt-6' : 'mt-[47px]'}`}>
                  <button
                    onClick={handleAddToCart}
                    disabled={!displayStock || displayStock <= 0}
                    className={`w-full buttom-shop inline-flex items-center justify-center px-6 py-4 shadow-lg transition-all focus:outline-none focus:ring-4 focus:ring-stone-500/50 ${(!displayStock || displayStock <= 0) ? 'bg-color-disable cursor-not-allowed opacity-70' : 'hover:shadow-xl hover:-translate-y-0.5'}`}
                  >
                    <ShoppingCartIcon className="w-5 h-5 mr-3" />
                    Comprar
                  </button>

                  {storeInfo?.whatsapp && (
                    <div className="flex md:grid md:grid-cols-[1fr_auto] gap-3">
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={handleWhatsappClick}
                        className="flex-grow inline-flex items-center buttom-whatsapp justify-center px-6 py-3 bg-green-500 shadow-md hover:bg-green-600 transition-colors focus:outline-none focus:ring-4 focus:ring-green-500/50"
                      >
                        <WhatsappIcon className="w-5 h-5 mr-2" />
                        WhatsApp
                      </a>
                      <button
                        onClick={handleShare}
                        className="w-[70px] md:w-14 inline-flex items-center buttom-shared justify-center shadow-md border border-stone-200 transition-colors focus:outline-none focus:ring-4 focus:ring-stone-200 dark:focus:ring-stone-500"
                        aria-label="Copiar enlace"
                        title="Copiar enlace"
                      >
                        <ShareIcon className="w-5 h-5" />
                      </button>
                    </div>
                  )}
                  {!storeInfo?.whatsapp && (
                    <div className="flex md:grid md:grid-cols-[1fr] gap-3">
                      <button
                        onClick={handleShare}
                        className="w-full inline-flex items-center buttom-shared justify-center py-3 shadow-md border border-stone-200 transition-colors focus:outline-none focus:ring-4 focus:ring-stone-200 dark:focus:ring-stone-500"
                        aria-label="Copiar enlace"
                      >
                        <ShareIcon className="w-5 h-5 mr-2" />
                        Compartir Producto
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex-grow flex flex-col mt-8">
                <AccordionItem
                  title="Descripción"
                  isOpen={openAccordion === "description"}
                  onClick={() => handleAccordionClick("description")}
                >
                  <p className="leading-relaxed">{garment.description}</p>
                </AccordionItem>
                <AccordionItem
                  title="Detalles del Producto"
                  isOpen={openAccordion === "details"}
                  onClick={() => handleAccordionClick("details")}
                >
                  <ul className="space-y-2 list-disc list-inside">
                    {/* 1. Atributos Dinámicos (Personalizados) */}
                    {garment.atributos_dinamicos && Object.entries(garment.atributos_dinamicos).map(([key, value]) => {
                      if (!value || String(value).trim() === '') return null;
                      // Evitar duplicar campos que mostraremos en la sección "Fija" o variantes de talla
                      if (['size', 'talla', 'tallas', 'sizes', 'color', 'material', 'occasion', 'style_notes', 'variants', 'variantes', 'tags'].includes(key.toLowerCase())) return null;
                      
                      const formattedKey = key.charAt(0).toUpperCase() + key.slice(1);
                      return (
                        <li key={key}>
                          <strong>{formattedKey}:</strong> {String(value)}
                        </li>
                      );
                    })}

                    {/* 2. Características propias de la variante seleccionada */}
                    {activeVariant?.options &&
                      Object.entries(activeVariant.options).map(([optKey, optVal]) => (
                        <li key={`var-opt-${optKey}`}>
                          <strong>{optKey}:</strong> {String(optVal)}
                        </li>
                      ))}

                    {/* 3. Atributos Fijos (En duro) */}
                    {garment.material && (
                      <li>
                        <strong>Material:</strong> {garment.material}
                      </li>
                    )}
                    {garment.occasion && (
                      <li>
                        <strong>Ocasión Ideal:</strong> {garment.occasion}
                      </li>
                    )}
                    {garment.style_notes && (
                      <li>
                        <strong>Notas de Estilo:</strong> {garment.style_notes}
                      </li>
                    )}
                    {garment.color && (
                      <li>
                        <strong>Color:</strong> {garment.color}
                      </li>
                    )}
                    {garment.size && (
                      <li>
                        <strong>Tallas Disponibles:</strong> {garment.size}
                      </li>
                    )}

                    {/* 3. Disponibilidad / Stock (Al final) */}
                    {garment.cantidad !== undefined && (
                      <li className="pt-2 border-t border-stone-100 dark:border-stone-800 mt-2">
                        <strong>Disponibilidad:</strong> {garment.cantidad > 0 ? (
                          <span className="text-green-600 dark:text-green-400 font-semibold ml-1">
                            En Stock ({garment.cantidad} unidades)
                          </span>
                        ) : (
                          <span className="text-red-600 dark:text-red-400 font-semibold ml-1">
                            Agotado
                          </span>
                        )}
                      </li>
                    )}
                  </ul>
                </AccordionItem>
                <AccordionItem
                  title="Envíos y Devoluciones"
                  isOpen={openAccordion === "shipping"}
                  onClick={() => handleAccordionClick("shipping")}
                >
                  <p className="leading-relaxed">
                    Ofrecemos envío express a todo el país (24-48 horas).
                    Devoluciones aceptadas dentro de los 7 días posteriores a la
                    recepción, con la prenda en su estado original.
                  </p>
                </AccordionItem>
              </div>

              {!isThumbnailStripVisible && (
                <div className="flex justify-end flex-grow w-full md:flex flex-col justify-end items-end px-0 pb-[50px]">
                  <button
                    onClick={() => setIsThumbnailStripVisible(!isThumbnailStripVisible)}
                    className="group flex items-center gap-2 mt-5 text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200 transition-all duration-300 focus:outline-none"
                    aria-expanded={isThumbnailStripVisible}
                    aria-controls="thumbnail-strip-container"
                  >
                    <span className="text-[14px] font-[400] transition-colors">
                      Más Opciones
                    </span>
                    <span className="text-xl font-light leading-none mb-0.5">
                      +
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="w-full flex-shrink-0 bg-color-four/50 dark:bg-[#0f0f0f]/50" ref={thumbnailStripRef}>
            <div
              id="thumbnail-strip-container"
              className={`transition-all duration-500 ease-in-out overflow-hidden w-full ${isThumbnailStripVisible ? "max-h-[500px] opacity-100" : "max-h-0 opacity-0"}`}
            >
              <div className="flex justify-end flex-grow w-full md:flex flex-col justify-end items-end px-5 pb-0 ">
                <button
                  onClick={() => setIsThumbnailStripVisible(!isThumbnailStripVisible)}
                  className="group flex gap-2 mt-1 text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200 transition-all duration-300 focus:outline-none"
                  aria-expanded={isThumbnailStripVisible}
                  aria-controls="thumbnail-strip-container"
                >
                  <span className="text-[14px] font-[400] transition-colors">
                    Ocultar
                  </span>
                  <span className="text-xl font-light leading-none mb-0.5">
                    -
                  </span>
                </button>
              </div>
              <ThumbnailStrip
                garments={garmentList}
                currentGarment={garment}
                onSelectGarment={onChangeGarment}
              />
            </div>
          </div>

        </div>
      </div>

      <QrCodeModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        garment={garment}
      />
    </>
  );
};

export default VideoModal;