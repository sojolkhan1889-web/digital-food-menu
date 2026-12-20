import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { compressImage } from '../lib/imageCompressor';
import { uploadMediaFile } from '../lib/mediaStorageService';
import { getRestaurantPrimaryLanguage, toBengaliDigits, t } from '../utils/translations';
import './featuredSliderEditor.css';

const MAX_INCLUDED_ITEMS = 4;

const ICON_PATHS = {
  close: 'M6 6L18 18M6 18L18 6',
  tag: 'M3 3H12L22 13L13 22L3 12ZM8 8h.1',
  down: 'M6 9L12 15L18 9',
  plus: 'M5 12h14M12 5v14',
  list: 'M3 6l2 2 4-4M3 16l2 2 4-4M12 6h9M12 16h9',
  eye: 'M1 12Q12 -5 23 12Q12 29 1 12ZM15.5 12a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0',
  pic: 'M4 3h16q1 0 1 1v16q0 1-1 1H4q-1 0-1-1V4q0-1 1-1ZM3 17l5-5 4 4 5-6 4 5M8 8h.5',
  link: 'M10 13a5 5 0 0 0 7 .5l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7-.5l-4 4a5 5 0 0 0 7 7l2-2',
  arrow: 'M3 12h18M14 5l7 7-7 7',
  upload: 'M12 16V3m-6 6 6-6 6 6M3 15v6h18v-6',
  info: 'M12 11v5M12 7v.1M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0',
  edit: 'M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4',
  grip: 'M9 5h.1M15 5h.1M9 12h.1M15 12h.1M9 19h.1M15 19h.1'
};

function TemplateIcon({ name }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'grip' ? 4 : 1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICON_PATHS[name] || ''} />
    </svg>
  );
}

let rowCounter = 1;
const makeRow = (en = '', bn = '') => ({
  id: `fse_row_${Date.now()}_${rowCounter++}`,
  en: String(en || ''),
  bn: String(bn || '')
});

const getCurrencyCode = (symbol) => {
  if (symbol === '৳') return 'BDT';
  if (symbol === '$') return 'USD';
  if (symbol === '€') return 'EUR';
  if (symbol === '£') return 'GBP';
  if (symbol === '₹') return 'INR';
  if (symbol === 'RM') return 'MYR';
  if (symbol === '﷼' || symbol === 'SAR') return 'SAR';
  return String(symbol || 'BDT');
};

const isValidPositivePrice = (val) => {
  const s = String(val ?? '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return false;
  const num = Number(s);
  return num > 0 && Number.isSafeInteger(Math.round(num * 100));
};

export default function FeaturedSliderWizard({
  isOpen,
  onClose,
  onSave,
  foods = [],
  editingSlider = null,
  currency = '৳',
  restaurant = null,
  theme = 'light'
}) {
  const isDark = theme === 'dark';

  const nativeLang = useMemo(
    () => getRestaurantPrimaryLanguage(restaurant || { currency }),
    [restaurant, currency]
  );

  // Viewport tracking: single controlled Offer price input moves between #costSlot (mobile) and .badges (tablet/desktop)
  const [isWide, setIsWide] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 760px)').matches : true
  );

  // Active section tab (used on mobile <= 759px)
  const [activeTab, setActiveTab] = useState('offer'); // 'offer' | 'includes' | 'preview'

  // Live form state
  const [selectedFoodId, setSelectedFoodId] = useState('');
  const [badgeText, setBadgeText] = useState('');
  const [badgeTextNative, setBadgeTextNative] = useState('');
  const [title, setTitle] = useState('');
  const [titleNative, setTitleNative] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [includedType, setIncludedType] = useState('list'); // 'list' | 'description'
  const [includedHeading, setIncludedHeading] = useState('Combo includes');
  const [includedHeadingNative, setIncludedHeadingNative] = useState('');
  const [includedRows, setIncludedRows] = useState([]);
  const [subtitle, setSubtitle] = useState('');
  const [subtitleNative, setSubtitleNative] = useState('');
  const [foodImage, setFoodImage] = useState('');
  const [bgImage, setBgImage] = useState('');
  const [isPng, setIsPng] = useState(true);

  // Preview state
  const [previewLang, setPreviewLang] = useState('en'); // 'en' | 'bn'
  const [previewView, setPreviewView] = useState('menu'); // 'menu' | 'details'

  // UI state
  const [isUploadingBg, setIsUploadingBg] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [subDialog, setSubDialog] = useState(null); // null | 'foodPicker' | 'bgActions' | 'discardConfirm'
  const [toastMsg, setToastMsg] = useState('');
  const [missingFoodWarning, setMissingFoodWarning] = useState(false);
  const [draggingIdx, setDraggingIdx] = useState(-1);
  const [dragOffsetY, setDragOffsetY] = useState(0);

  // Refs (strictly top-level)
  const hostRef = useRef(null);
  const mainScrollRef = useRef(null);
  const fileInputRef = useRef(null);
  const toastTimerRef = useRef(null);
  const savingRef = useRef(false);
  const baselineRef = useRef('');
  const dragStateRef = useRef(null);
  const prevFocusRef = useRef(null);
  const priceInputRef = useRef(null);
  const titleInputRef = useRef(null);
  const descInputRef = useRef(null);
  const addItemBtnRef = useRef(null);
  const itemRowRefs = useRef([]);
  const gripRefs = useRef([]);

  const notify = useCallback((msg) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMsg(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg('');
    }, 3000);
  }, []);

  const currentSnapshot = useMemo(() => {
    return JSON.stringify({
      selectedFoodId,
      badgeText,
      badgeTextNative,
      title,
      titleNative,
      customPrice,
      includedType,
      includedHeading,
      includedHeadingNative,
      includedRows: includedRows.map((r) => [r.en, r.bn]),
      subtitle,
      subtitleNative,
      bgImage
    });
  }, [
    selectedFoodId,
    badgeText,
    badgeTextNative,
    title,
    titleNative,
    customPrice,
    includedType,
    includedHeading,
    includedHeadingNative,
    includedRows,
    subtitle,
    subtitleNative,
    bgImage
  ]);

  // Listen to min-width: 760px breakpoint
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(min-width: 760px)');
    const handler = (e) => setIsWide(e.matches);
    setIsWide(mq.matches);
    if (mq.addEventListener) {
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
    mq.addListener(handler);
    return () => mq.removeListener(handler);
  }, []);

  // Body scroll lock + visualViewport height sync + restore previous focus on close
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return undefined;
    prevFocusRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const syncHeight = () => {
      if (hostRef.current && window.visualViewport && window.visualViewport.scale === 1) {
        hostRef.current.style.setProperty('--visible', `${window.visualViewport.height}px`);
        hostRef.current.style.setProperty('--vv-top', `${window.visualViewport.offsetTop}px`);
      }
    };
    syncHeight();
    window.visualViewport?.addEventListener('resize', syncHeight);
    window.visualViewport?.addEventListener('scroll', syncHeight);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.visualViewport?.removeEventListener('resize', syncHeight);
      window.visualViewport?.removeEventListener('scroll', syncHeight);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (prevFocusRef.current && typeof prevFocusRef.current.focus === 'function') {
        try {
          prevFocusRef.current.focus({ preventScroll: true });
        } catch {
          // ignore focus restore failure
        }
      }
    };
  }, [isOpen]);

  // Hydrate form ONCE per open or slider identity change (never wipe dirty edits on re-renders)
  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('offer');
    setPreviewView('menu');
    setPreviewLang('en');
    setSubDialog(null);
    setIsUploadingBg(false);
    setIsSaving(false);
    savingRef.current = false;
    setToastMsg('');
    setDraggingIdx(-1);
    setDragOffsetY(0);

    if (editingSlider) {
      const linkedFood = foods.find((f) => String(f.id) === String(editingSlider.foodId));
      const hasLinked = Boolean(linkedFood);
      setMissingFoodWarning(Boolean(editingSlider.foodId && !hasLinked));

      const nextFoodId = String(editingSlider.foodId || '');
      const nextBadge = editingSlider.badge || '';
      const nextBadgeBn = editingSlider.badge_native || editingSlider.badge_bn || '';
      const nextTitle = editingSlider.title || linkedFood?.title || '';
      const nextTitleBn = editingSlider.title_native || editingSlider.title_bn || '';
      const nextPrice = editingSlider.price !== undefined && editingSlider.price !== null
        ? String(editingSlider.price)
        : '';
      const nextMode = editingSlider.includedType === 'description' || editingSlider.includedType === 'text'
        ? 'description'
        : 'list';
      const nextHeading = editingSlider.includedHeading || 'Combo includes';
      const nextHeadingBn = editingSlider.includedHeading_native || editingSlider.includedHeading_bn || '';

      let parsedEn = [];
      let parsedBn = [];
      if (Array.isArray(editingSlider.includedItems) && editingSlider.includedItems.length > 0) {
        parsedEn = editingSlider.includedItems.map((it) =>
          typeof it === 'object' && it ? String(it.en || it.text || '') : String(it || '')
        );
        if (Array.isArray(editingSlider.includedItems_native) || Array.isArray(editingSlider.includedItems_bn)) {
          parsedBn = (editingSlider.includedItems_native || editingSlider.includedItems_bn || []).map((s) =>
            String(s || '')
          );
        } else {
          parsedBn = editingSlider.includedItems.map((it) =>
            typeof it === 'object' && it ? String(it.native || it.textNative || it.text_bn || '') : ''
          );
        }
      } else if (nextMode === 'list' && editingSlider.subtitle) {
        parsedEn = String(editingSlider.subtitle)
          .split(/\n|\+/)
          .map((s) => s.trim().replace(/^[-•*]\s*/, ''))
          .filter(Boolean);
        if (editingSlider.subtitle_native || editingSlider.subtitle_bn) {
          parsedBn = String(editingSlider.subtitle_native || editingSlider.subtitle_bn)
            .split(/\n|\+/)
            .map((s) => s.trim().replace(/^[-•*]\s*/, ''));
        }
      }

      const nextRows = parsedEn.slice(0, MAX_INCLUDED_ITEMS).map((en, idx) =>
        makeRow(en, parsedBn[idx] || '')
      );
      const nextSubtitle = editingSlider.subtitle || '';
      const nextSubtitleBn = editingSlider.subtitle_native || editingSlider.subtitle_bn || '';
      const nextBg = editingSlider.bgImage || editingSlider.bg_image || '';

      setSelectedFoodId(nextFoodId);
      setBadgeText(nextBadge);
      setBadgeTextNative(nextBadgeBn);
      setTitle(nextTitle);
      setTitleNative(nextTitleBn);
      setCustomPrice(nextPrice);
      setIncludedType(nextMode);
      setIncludedHeading(nextHeading);
      setIncludedHeadingNative(nextHeadingBn);
      setIncludedRows(nextRows.length > 0 ? nextRows : [makeRow('', '')]);
      setSubtitle(nextSubtitle);
      setSubtitleNative(nextSubtitleBn);
      setFoodImage(linkedFood?.image || editingSlider.image || '');
      setBgImage(nextBg);
      setIsPng(editingSlider.isPng !== false);

      baselineRef.current = JSON.stringify({
        selectedFoodId: nextFoodId,
        badgeText: nextBadge,
        badgeTextNative: nextBadgeBn,
        title: nextTitle,
        titleNative: nextTitleBn,
        customPrice: nextPrice,
        includedType: nextMode,
        includedHeading: nextHeading,
        includedHeadingNative: nextHeadingBn,
        includedRows: (nextRows.length > 0 ? nextRows : [makeRow('', '')]).map((r) => [r.en, r.bn]),
        subtitle: nextSubtitle,
        subtitleNative: nextSubtitleBn,
        bgImage: nextBg
      });
    } else {
      // New slider: use real first restaurant food item if available (no fake demo content)
      const defaultFood = foods[0] || null;
      const nextFoodId = defaultFood ? String(defaultFood.id) : '';
      const nextTitle = defaultFood?.title || '';
      const nextTitleBn = defaultFood?.title_bn || defaultFood?.name_bn || defaultFood?.name_native || '';
      const nextPrice = defaultFood?.price !== undefined && defaultFood?.price !== null
        ? String(defaultFood.price)
        : '';
      const nextSubtitle = defaultFood?.description || '';
      const nextSubtitleBn = defaultFood?.description_bn || defaultFood?.description_native || '';
      const initialRow = [makeRow('', '')];

      setMissingFoodWarning(false);
      setSelectedFoodId(nextFoodId);
      setBadgeText('');
      setBadgeTextNative('');
      setTitle(nextTitle);
      setTitleNative(nextTitleBn);
      setCustomPrice(nextPrice);
      setIncludedType('list');
      setIncludedHeading('Combo includes');
      setIncludedHeadingNative('');
      setIncludedRows(initialRow);
      setSubtitle(nextSubtitle);
      setSubtitleNative(nextSubtitleBn);
      setFoodImage(defaultFood?.image || '');
      setBgImage('');
      setIsPng(defaultFood?.isPng !== false);

      baselineRef.current = JSON.stringify({
        selectedFoodId: nextFoodId,
        badgeText: '',
        badgeTextNative: '',
        title: nextTitle,
        titleNative: nextTitleBn,
        customPrice: nextPrice,
        includedType: 'list',
        includedHeading: 'Combo includes',
        includedHeadingNative: '',
        includedRows: initialRow.map((r) => [r.en, r.bn]),
        subtitle: nextSubtitle,
        subtitleNative: nextSubtitleBn,
        bgImage: ''
      });
    }
    // Intentionally depend on [isOpen, editingSlider?.id] only so background refreshes never overwrite dirty state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingSlider?.id]);

  const requestClose = useCallback(() => {
    if (savingRef.current) return;
    if (baselineRef.current && currentSnapshot !== baselineRef.current) {
      setSubDialog('discardConfirm');
      return;
    }
    onClose();
  }, [currentSnapshot, onClose]);

  // Escape key closes sub-dialog first, otherwise triggers discard guard
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (subDialog) {
          setSubDialog(null);
        } else {
          requestClose();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, subDialog, requestClose]);

  const selectedFood = useMemo(
    () => foods.find((f) => String(f.id) === String(selectedFoodId)) || null,
    [foods, selectedFoodId]
  );

  const handlePickFood = (food) => {
    if (!food) return;
    const newId = String(food.id);
    setSubDialog(null);
    setMissingFoodWarning(false);
    if (newId === selectedFoodId) return;
    setSelectedFoodId(newId);
    setTitle(food.title || '');
    setTitleNative(food.title_bn || food.name_bn || food.name_native || '');
    setCustomPrice(food.price !== undefined && food.price !== null ? String(food.price) : '');
    setFoodImage(food.image || '');
    setIsPng(food.isPng !== false);
    if (food.description) {
      setSubtitle(food.description);
      setSubtitleNative(food.description_bn || food.description_native || '');
    }
  };

  const switchTab = (tabName) => {
    setActiveTab(tabName);
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
  };

  // Included rows management
  const addRow = () => {
    if (includedRows.length >= MAX_INCLUDED_ITEMS) return;
    const nextIdx = includedRows.length;
    setIncludedRows((prev) => [...prev, makeRow('', '')]);
    setTimeout(() => {
      const el = itemRowRefs.current[nextIdx]?.querySelector('input');
      if (el) el.focus();
    }, 30);
  };

  const updateRowField = (idx, field, val) => {
    setIncludedRows((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row)));
  };

  const removeRow = (idx) => {
    setIncludedRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const moveRow = (fromIdx, toIdx) => {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= includedRows.length) return;
    setIncludedRows((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
    setTimeout(() => {
      const grip = gripRefs.current[toIdx];
      if (grip) grip.focus({ preventScroll: true });
    }, 20);
  };

  const handleGripKeyDown = (e, idx) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveRow(idx, idx - 1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveRow(idx, idx + 1);
    }
  };

  const handleGripPointerDown = (e, idx) => {
    if (!e.isPrimary) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
    dragStateRef.current = {
      pointerId: e.pointerId,
      fromIdx: idx,
      startY: e.clientY,
      startScrollTop: mainScrollRef.current?.scrollTop || 0
    };
    setDraggingIdx(idx);
    setDragOffsetY(0);
  };

  const handleGripPointerMove = (e, idx) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId || st.fromIdx !== idx) return;
    const scroller = mainScrollRef.current;
    if (scroller) {
      const box = scroller.getBoundingClientRect();
      if (e.clientY < box.top + 45) scroller.scrollTop -= 9;
      if (e.clientY > box.bottom - 45) scroller.scrollTop += 9;
    }
    const delta = e.clientY - st.startY + ((scroller?.scrollTop || 0) - st.startScrollTop);
    setDragOffsetY(delta);
  };

  const clearDrag = () => {
    dragStateRef.current = null;
    setDraggingIdx(-1);
    setDragOffsetY(0);
  };

  const handleGripPointerUp = (e, idx) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId || st.fromIdx !== idx) return;
    const scroller = mainScrollRef.current;
    const offset = e.clientY - st.startY + ((scroller?.scrollTop || 0) - st.startScrollTop);
    const rowEl = itemRowRefs.current[idx];
    const stepH = (rowEl?.offsetHeight || 44) + 9;
    const deltaRows = Math.round(offset / stepH);
    const targetIdx = Math.max(0, Math.min(includedRows.length - 1, idx + deltaRows));
    clearDrag();
    if (targetIdx !== idx) moveRow(idx, targetIdx);
  };

  // Background image upload (existing compressImage + uploadMediaFile pipeline)
  const handleBgButtonClick = () => {
    if (!bgImage) {
      fileInputRef.current?.click();
    } else {
      setSubDialog('bgActions');
    }
  };

  const handleBgFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/webp', 'image/png'].includes(file.type)) {
      notify('Choose a JPG, PNG or WebP image.');
      return;
    }
    const prevBg = bgImage;
    setIsUploadingBg(true);
    try {
      const res = await compressImage(file, {
        maxWidth: 1280,
        maxHeight: 720,
        quality: 0.85,
        autoTrimTransparency: false,
        preferWebP: true
      });
      if (res && res.dataUrl) {
        const uploadRes = await uploadMediaFile(res.dataUrl, {
          filename: `banner_bg_${Date.now()}`
        });
        setBgImage(uploadRes?.url || res.dataUrl);
        notify('Background fitted to 16:9.');
      } else {
        throw new Error('Empty image result');
      }
    } catch (err) {
      console.error('Error uploading slider background:', err);
      setBgImage(prevBg);
      notify('Could not upload background image. Previous image kept.');
    } finally {
      setIsUploadingBg(false);
    }
  };

  // Validation helper (switches tab & focuses first invalid control)
  const failField = (tabName, ref, msg) => {
    switchTab(tabName);
    setTimeout(() => {
      if (ref && typeof ref.focus === 'function') {
        ref.focus();
        ref.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
      }
    }, 40);
    notify(msg);
    return false;
  };

  const validateForPublish = () => {
    if (!selectedFoodId) {
      notify('Please choose a food item first.');
      switchTab('offer');
      return false;
    }
    if (!isValidPositivePrice(customPrice)) {
      return failField('offer', priceInputRef.current, 'Enter a positive price with up to two decimal places.');
    }
    if (!title.trim()) {
      return failField('offer', titleInputRef.current, 'Enter an English title.');
    }
    if (includedType === 'list') {
      if (includedRows.length === 0) {
        return failField('includes', addItemBtnRef.current, 'Add at least one item or choose Short description.');
      }
      const emptyIdx = includedRows.findIndex((r) => !r.en.trim());
      if (emptyIdx >= 0) {
        const inputEl = itemRowRefs.current[emptyIdx]?.querySelector('input');
        return failField('includes', inputEl, 'Enter the item name in English or remove the row.');
      }
    } else if (!subtitle.trim()) {
      return failField('includes', descInputRef.current, 'Enter a short description.');
    }
    return true;
  };

  const handleSubmit = async (isDraft) => {
    if (savingRef.current || isUploadingBg) return;
    if (!isDraft && !validateForPublish()) return;
    if (isDraft && !selectedFoodId && !title.trim()) {
      notify('Select a food item or enter a title before saving a draft.');
      switchTab('offer');
      return;
    }

    savingRef.current = true;
    setIsSaving(true);
    try {
      const linkedFood = foods.find((f) => String(f.id) === String(selectedFoodId));
      const finalFoodImg = linkedFood?.image || foodImage || '';
      const validRows = includedRows
        .filter((r) => r.en.trim() !== '')
        .slice(0, MAX_INCLUDED_ITEMS);
      const cleanEnItems = validRows.map((r) => r.en.trim());
      const cleanBnItems = validRows.map((r) => r.bn.trim());
      const hasAnyBnItems = cleanBnItems.some(Boolean);

      const slideToSave = {
        id: editingSlider ? editingSlider.id : `slide_${Date.now()}`,
        badge: badgeText.trim(),
        badge_native: badgeTextNative.trim() || undefined,
        badge_bn: badgeTextNative.trim() || undefined,
        title: title.trim() || linkedFood?.title || 'Untitled Offer',
        title_native: titleNative.trim() || undefined,
        title_bn: titleNative.trim() || undefined,
        subtitle: includedType === 'description' ? subtitle.trim() : cleanEnItems.join(' + '),
        subtitle_native:
          includedType === 'description'
            ? subtitleNative.trim() || undefined
            : hasAnyBnItems
              ? cleanBnItems.join(' + ')
              : undefined,
        subtitle_bn:
          includedType === 'description'
            ? subtitleNative.trim() || undefined
            : hasAnyBnItems
              ? cleanBnItems.join(' + ')
              : undefined,
        includedType,
        includedHeading: includedHeading.trim() || 'Combo includes',
        includedHeading_native: includedHeadingNative.trim() || undefined,
        includedHeading_bn: includedHeadingNative.trim() || undefined,
        includedItems: cleanEnItems,
        includedItems_native: hasAnyBnItems ? cleanBnItems : undefined,
        includedItems_bn: hasAnyBnItems ? cleanBnItems : undefined,
        foodId: selectedFoodId,
        foodTitle: linkedFood?.title || title.trim(),
        price: Number(customPrice || 0),
        image: finalFoodImg,
        bgImage: bgImage ? bgImage.trim() : '',
        isPng,
        isActive: !isDraft,
        autoNotification: false,
        displayOrder: editingSlider ? editingSlider.displayOrder || Date.now() : Date.now()
      };

      const res = await onSave(slideToSave);
      if (res && res.ok === false) {
        notify(res.error || 'Could not save slider. Please try again.');
        return;
      }
      baselineRef.current = currentSnapshot;
      onClose();
    } catch (err) {
      console.error('Error saving featured slider:', err);
      notify(err?.message || 'Could not save slider. Please try again.');
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  // Derived preview values (strictly from live form state & linked restaurant food)
  const isBn = previewLang === 'bn';
  const isNativeBn = isBn && nativeLang?.code === 'bn';
  const activePreviewLangCode = isBn ? (nativeLang?.code || 'bn') : 'en';
  const tr = (en, bn) => (isBn && bn && String(bn).trim() ? String(bn) : String(en || ''));
  const currencyCode = getCurrencyCode(currency);
  const priceOk = isValidPositivePrice(customPrice);
  const formattedPrice = priceOk
    ? isNativeBn
      ? `${currency}${toBengaliDigits(Number(customPrice).toLocaleString('en-US', { maximumFractionDigits: 2 }))}`
      : `${currency}${Number(customPrice).toLocaleString('en-US', { maximumFractionDigits: 2 })}`
    : '—';

  const previewBadgeText = tr(badgeText, badgeTextNative).trim();
  const previewTitleText = tr(title, titleNative).trim() || '…';
  const previewHeadingText = tr(includedHeading, includedHeadingNative).trim();
  const previewItems = includedRows
    .map((r) => tr(r.en, r.bn).trim())
    .filter(Boolean);
  const previewDescText = tr(subtitle, subtitleNative).trim();
  const previewFoodTitle = selectedFood
    ? tr(selectedFood.title, selectedFood.title_bn || selectedFood.name_bn || selectedFood.name_native)
    : previewTitleText;
  const previewImgSrc = selectedFood?.image || foodImage || '';
  const hasRealRating = Boolean(selectedFood && selectedFood.rating !== undefined && selectedFood.rating !== null && Number(selectedFood.rating) > 0);
  const promoBgStyle = bgImage
    ? { backgroundImage: `linear-gradient(90deg, #080603ed, #09050477), url("${bgImage}")` }
    : undefined;
  const nativeLabel = nativeLang?.nativeName || 'বাংলা';
  const nativeCode = nativeLang?.code || 'bn';
  const nativeDir = nativeLang?.dir || 'ltr';
  const nativeOptionalLabel = nativeLang?.optionalLabel || 'Optional';

  const costInputNode = (
    <label className="pm-fse-cost">
      Offer price ({currency}) <em>*</em>
      <span className="pm-fse-amount-wrap">
        <input
          ref={priceInputRef}
          inputMode="decimal"
          value={customPrice}
          onChange={(e) => setCustomPrice(e.target.value)}
          required
        />
        <b>{currencyCode}</b>
      </span>
      <small>This price appears on the special offer.</small>
    </label>
  );

  return (
    <div
      ref={hostRef}
      className={`pm-fse-host ${isDark ? 'pm-fse-dark' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div
        className="pm-fse-editor"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pm-fse-heading"
        data-tab={activeTab}
      >
        <header className="pm-fse-header">
          <div className="pm-fse-head">
            <div>
              <h1 id="pm-fse-heading">
                {editingSlider ? 'Edit Featured Special Slider' : 'Create New Featured Special Slider'}
              </h1>
              <p>Choose a food item, add your offer and preview it live.</p>
            </div>
            <button
              type="button"
              className="pm-fse-x"
              aria-label="Close"
              onClick={requestClose}
            >
              <TemplateIcon name="close" />
            </button>
          </div>

          <nav className="pm-fse-nav" aria-label="Editor sections">
            <button
              type="button"
              aria-pressed={activeTab === 'offer'}
              onClick={() => switchTab('offer')}
            >
              <TemplateIcon name="tag" />
              Offer
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'includes'}
              onClick={() => switchTab('includes')}
            >
              <TemplateIcon name="list" />
              Includes
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'preview'}
              onClick={() => switchTab('preview')}
            >
              <TemplateIcon name="eye" />
              Preview
            </button>
          </nav>
        </header>

        <main ref={mainScrollRef} className="pm-fse-main">
          <article className="pm-fse-article">
            <div className="pm-fse-left">
              {/* Offer Details Card */}
              <section className="pm-fse-box pm-fse-offer pm-fse-offerTop">
                <h2>
                  <TemplateIcon name="tag" />
                  Offer details
                </h2>

                {missingFoodWarning && (
                  <div className="pm-fse-warn">
                    The linked food item is no longer in your menu. Please choose another food item below.
                  </div>
                )}

                <div>
                  <span className="pm-fse-label">
                    Food item <em>*</em>
                  </span>
                  <button
                    type="button"
                    className="pm-fse-pick"
                    aria-haspopup="dialog"
                    onClick={() => setSubDialog('foodPicker')}
                  >
                    {selectedFood ? (
                      <>
                        <img className="pm-fse-thumb" src={selectedFood.image || ''} alt="" />
                        <span className="pm-fse-foodName">
                          <strong>{selectedFood.title}</strong>
                          <small>
                            {selectedFood.category || 'Menu'} · {currency}
                            {Number(selectedFood.price || 0).toFixed(2)}
                          </small>
                        </span>
                      </>
                    ) : (
                      <span className="pm-fse-foodName">
                        <strong>Select a food item</strong>
                        <small>{foods.length} items available</small>
                      </span>
                    )}
                    <TemplateIcon name="down" />
                  </button>
                  <p className="pm-fse-hint">
                    <TemplateIcon name="link" />
                    Photo and menu price sync automatically.
                  </p>
                </div>

                {!isWide && <div>{costInputNode}</div>}
              </section>

              {/* Badge & Title Card */}
              <section className="pm-fse-box pm-fse-offer pm-fse-badgePanel">
                <h2>
                  <TemplateIcon name="edit" />
                  Badge &amp; title
                </h2>

                <div className="pm-fse-badges">
                  <label>
                    Badge text (EN)
                    <input
                      maxLength={50}
                      value={badgeText}
                      onChange={(e) => setBadgeText(e.target.value)}
                    />
                  </label>
                  <label>
                    Badge text ({nativeLabel})
                    <input
                      lang={nativeCode}
                      dir={nativeDir}
                      maxLength={60}
                      value={badgeTextNative}
                      onChange={(e) => setBadgeTextNative(e.target.value)}
                    />
                  </label>
                  {isWide && costInputNode}
                </div>

                <div className="pm-fse-titles">
                  <label>
                    Main title (English) <em>*</em>
                    <input
                      ref={titleInputRef}
                      required
                      maxLength={120}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </label>
                  <label>
                    Main title ({nativeLabel})
                    <input
                      lang={nativeCode}
                      dir={nativeDir}
                      maxLength={120}
                      value={titleNative}
                      onChange={(e) => setTitleNative(e.target.value)}
                    />
                  </label>
                </div>

                <p>{nativeLabel} fields are optional.</p>
              </section>

              {/* What's Included Card */}
              <section className="pm-fse-box pm-fse-includes">
                <div className="pm-fse-incHead">
                  <h2>
                    <TemplateIcon name="list" />
                    What’s included
                  </h2>
                  <div className="pm-fse-seg">
                    <button
                      type="button"
                      aria-pressed={includedType === 'list'}
                      onClick={() => setIncludedType('list')}
                    >
                      Item list
                    </button>
                    <button
                      type="button"
                      aria-pressed={includedType === 'description'}
                      onClick={() => setIncludedType('description')}
                    >
                      Short description
                    </button>
                  </div>
                </div>

                <div className="pm-fse-pair">
                  <label>
                    Heading (EN)
                    <input
                      maxLength={60}
                      value={includedHeading}
                      onChange={(e) => setIncludedHeading(e.target.value)}
                    />
                  </label>
                  <label>
                    Heading ({nativeLabel})
                    <input
                      lang={nativeCode}
                      dir={nativeDir}
                      maxLength={60}
                      value={includedHeadingNative}
                      onChange={(e) => setIncludedHeadingNative(e.target.value)}
                    />
                  </label>
                </div>

                {includedType === 'list' ? (
                  <div className="pm-fse-stack">
                    <div className="pm-fse-items">
                      <div className="pm-fse-item pm-fse-labels">
                        <span />
                        <strong>English</strong>
                        <strong>{nativeLabel} ({nativeOptionalLabel})</strong>
                      </div>
                      {includedRows.map((row, idx) => (
                        <div
                          key={row.id}
                          ref={(el) => {
                            itemRowRefs.current[idx] = el;
                          }}
                          className={`pm-fse-item pm-fse-entry ${draggingIdx === idx ? 'pm-fse-drag' : ''}`}
                          style={
                            draggingIdx === idx
                              ? { transform: `translateY(${dragOffsetY}px)` }
                              : undefined
                          }
                        >
                          <button
                            type="button"
                            ref={(el) => {
                              gripRefs.current[idx] = el;
                            }}
                            className="pm-fse-grip"
                            aria-label={`Reorder item ${idx + 1}`}
                            title="Drag or use arrow keys"
                            onKeyDown={(e) => handleGripKeyDown(e, idx)}
                            onPointerDown={(e) => handleGripPointerDown(e, idx)}
                            onPointerMove={(e) => handleGripPointerMove(e, idx)}
                            onPointerUp={(e) => handleGripPointerUp(e, idx)}
                            onPointerCancel={clearDrag}
                            onLostPointerCapture={clearDrag}
                          >
                            <TemplateIcon name="grip" />
                          </button>
                          <input
                            maxLength={100}
                            aria-label={`English item ${idx + 1}`}
                            value={row.en}
                            onChange={(e) => updateRowField(idx, 'en', e.target.value)}
                          />
                          <input
                            lang={nativeCode}
                            dir={nativeDir}
                            maxLength={100}
                            aria-label={`${nativeLabel} item ${idx + 1}`}
                            value={row.bn}
                            onChange={(e) => updateRowField(idx, 'bn', e.target.value)}
                          />
                          <button
                            type="button"
                            aria-label={`Remove item ${idx + 1}`}
                            onClick={() => removeRow(idx)}
                          >
                            <TemplateIcon name="close" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="pm-fse-addRow">
                      <button
                        ref={addItemBtnRef}
                        type="button"
                        className="pm-fse-add"
                        disabled={includedRows.length >= MAX_INCLUDED_ITEMS}
                        onClick={addRow}
                      >
                        <TemplateIcon name="plus" />
                        Add item ({includedRows.length}/{MAX_INCLUDED_ITEMS})
                      </button>
                      <p>
                        Up to {MAX_INCLUDED_ITEMS} items.{' '}
                        <span className="pm-fse-mobile">Drag the dots to reorder.</span>
                        <span className="pm-fse-wide">{nativeLabel} fields are optional.</span>
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="pm-fse-stack">
                    <label>
                      Short description (English)
                      <textarea
                        ref={descInputRef}
                        maxLength={350}
                        rows={3}
                        value={subtitle}
                        onChange={(e) => setSubtitle(e.target.value)}
                      />
                    </label>
                    <label>
                      Short description ({nativeLabel})
                      <textarea
                        lang={nativeCode}
                        dir={nativeDir}
                        maxLength={350}
                        rows={3}
                        value={subtitleNative}
                        onChange={(e) => setSubtitleNative(e.target.value)}
                      />
                    </label>
                  </div>
                )}
              </section>
            </div>

            <div className="pm-fse-right">
              {/* Live Preview Card */}
              <section className="pm-fse-box pm-fse-preview">
                <div className="pm-fse-row">
                  <h2>
                    <TemplateIcon name="eye" />
                    Live preview
                  </h2>
                  <div className="pm-fse-seg pm-fse-languages">
                    <button
                      type="button"
                      aria-pressed={previewLang === 'en'}
                      onClick={() => setPreviewLang('en')}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      aria-pressed={previewLang === 'bn'}
                      onClick={() => setPreviewLang('bn')}
                    >
                      {nativeLabel}
                    </button>
                  </div>
                </div>

                <div className="pm-fse-seg">
                  <button
                    type="button"
                    aria-pressed={previewView === 'menu'}
                    onClick={() => setPreviewView('menu')}
                  >
                    Menu slider
                  </button>
                  <button
                    type="button"
                    aria-pressed={previewView === 'details'}
                    onClick={() => setPreviewView('details')}
                  >
                    Food details
                  </button>
                </div>

                <div
                  className={`pm-fse-screen ${previewView === 'details' ? 'pm-fse-details' : ''}`}
                  lang={previewLang}
                >
                  {previewView === 'details' ? (
                    <>
                      <div className="pm-fse-row">
                        <h2>{previewFoodTitle}</h2>
                        <button
                          type="button"
                          className="pm-fse-x"
                          aria-label="Back to slider"
                          onClick={() => setPreviewView('menu')}
                        >
                          <TemplateIcon name="close" />
                        </button>
                      </div>

                      <div className="pm-fse-meta">
                        {selectedFood?.tag && (
                          <span className="pm-fse-chip">{selectedFood.tag}</span>
                        )}
                        {selectedFood?.subcategory && (
                          <small>{selectedFood.subcategory}</small>
                        )}
                        {hasRealRating && (
                          <small>
                            <b>★</b>{' '}
                            {isNativeBn
                              ? `${toBengaliDigits(selectedFood.rating)}${selectedFood.ratingCount ? ` (${toBengaliDigits(selectedFood.ratingCount)})` : ''}`
                              : `${selectedFood.rating}${selectedFood.ratingCount ? ` (${selectedFood.ratingCount})` : ''}`}
                          </small>
                        )}
                      </div>

                      <p>
                        {includedType === 'description'
                          ? previewDescText
                          : previewItems.join(' + ')}
                      </p>

                      <div className="pm-fse-promo" style={promoBgStyle}>
                        {previewImgSrc && <img src={previewImgSrc} alt="" />}
                        {previewBadgeText && (
                          <span className="pm-fse-chip">{previewBadgeText}</span>
                        )}
                        <h3>{previewTitleText}</h3>
                        <div className="pm-fse-desc">
                          {previewHeadingText && <b>{previewHeadingText}</b>}
                          {includedType === 'description' ? (
                            <>
                              <br />
                              {previewDescText}
                            </>
                          ) : (
                            <ul>
                              {previewItems.map((name, i) => (
                                <li key={i}>{name}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <div className="pm-fse-amount">{formattedPrice}</div>
                      </div>

                      <div className="pm-fse-total pm-fse-row">
                        <div>
                          <small>{isBn ? t('item_total', activePreviewLangCode) : 'Item total'}</small>
                          <strong>{formattedPrice}</strong>
                        </div>
                        <button
                          type="button"
                          className="pm-fse-gold"
                          onClick={() =>
                            notify(
                              isNativeBn
                                ? 'এটি প্রিভিউ। কোনো অর্ডার করা হয়নি।'
                                : 'Preview only. No order was placed.'
                            )
                          }
                        >
                          <TemplateIcon name="plus" />
                          {isBn ? t('add_to_order_list', activePreviewLangCode) : 'Add to order list'}
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="pm-fse-row pm-fse-previewTitle">
                        {isBn ? t('featured_specials', activePreviewLangCode) : 'FEATURED SPECIALS'}
                        <small>{isNativeBn ? '০১ / ০১' : '01 / 01'}</small>
                      </div>

                      <div className="pm-fse-promo" style={promoBgStyle}>
                        {previewImgSrc && <img src={previewImgSrc} alt="" />}
                        <div className="pm-fse-menuCopy">
                          {previewBadgeText && (
                            <span className="pm-fse-chip">{previewBadgeText}</span>
                          )}
                          <h3>{previewTitleText}</h3>
                          <div className="pm-fse-amount">{formattedPrice}</div>
                          <button
                            type="button"
                            className="pm-fse-gold"
                            onClick={() => setPreviewView('details')}
                          >
                            {isBn ? t('explore_combo', activePreviewLangCode) : 'Explore combo'}{' '}
                            <TemplateIcon name="arrow" />
                          </button>
                        </div>
                      </div>

                      <div className="pm-fse-dots">● ●</div>
                    </>
                  )}
                </div>

                <p className="pm-fse-hint">
                  <TemplateIcon name="info" />
                  <span>
                    {previewView === 'details'
                      ? 'Preview only. No order will be placed.'
                      : 'Explore combo opens the selected food item.'}
                  </span>
                </p>
              </section>

              {/* Images Card */}
              <section className="pm-fse-box pm-fse-imagesPanel">
                <h2>
                  <TemplateIcon name="pic" />
                  Images
                </h2>
                <div className="pm-fse-images">
                  <div className="pm-fse-tile">
                    <img className="pm-fse-thumb" src={previewImgSrc || ''} alt="" />
                    <div>
                      Food photo
                      <small>From menu</small>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="pm-fse-tile"
                    disabled={isUploadingBg}
                    onClick={handleBgButtonClick}
                  >
                    <span
                      className="pm-fse-thumb pm-fse-swatch"
                      style={bgImage ? { backgroundImage: `url("${bgImage}")` } : undefined}
                    />
                    <span>
                      Background
                      <small className="pm-fse-change">
                        <TemplateIcon name="upload" />
                        {isUploadingBg ? 'Uploading...' : 'Change'}
                      </small>
                    </span>
                  </button>
                </div>
                <p>Optional background · 16:9 · No food or text</p>
                <input
                  ref={fileInputRef}
                  hidden
                  type="file"
                  accept="image/jpeg,image/webp,image/png"
                  onChange={handleBgFileChange}
                />
              </section>
            </div>
          </article>
        </main>

        <footer className="pm-fse-footer">
          <button
            type="button"
            className="pm-fse-cancel"
            disabled={isSaving}
            onClick={requestClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="pm-fse-draft"
            disabled={isSaving || isUploadingBg}
            onClick={() => handleSubmit(true)}
          >
            {isSaving ? 'Saving...' : 'Save draft'}
          </button>
          {!isWide && activeTab !== 'preview' ? (
            <button
              type="button"
              className="pm-fse-primary"
              disabled={isSaving}
              onClick={() => switchTab(activeTab === 'offer' ? 'includes' : 'preview')}
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              className="pm-fse-primary"
              disabled={isSaving || isUploadingBg}
              onClick={() => handleSubmit(false)}
            >
              {isSaving ? 'Saving...' : editingSlider ? 'Update Slider' : 'Publish Slider'}
            </button>
          )}
        </footer>
      </div>

      {/* Sub-dialog: Food Picker / Background Actions / Discard Confirm */}
      {subDialog && (
        <div
          className="pm-fse-dialog-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSubDialog(null);
          }}
        >
          <div className="pm-fse-dialog" role="dialog" aria-modal="true">
            {subDialog === 'foodPicker' && (
              <>
                <div className="pm-fse-row">
                  <h2>Choose food item</h2>
                  <button
                    type="button"
                    className="pm-fse-x"
                    aria-label="Close dialog"
                    onClick={() => setSubDialog(null)}
                  >
                    <TemplateIcon name="close" />
                  </button>
                </div>
                <p>Changing food loads its photo, price and title.</p>
                {foods.length === 0 ? (
                  <p style={{ marginTop: 12 }}>No food items found in this restaurant menu.</p>
                ) : (
                  foods.map((food) => {
                    const isSel = String(food.id) === String(selectedFoodId);
                    return (
                      <button
                        key={String(food.id)}
                        type="button"
                        className={`pm-fse-foodOption ${isSel ? 'pm-fse-foodOption-active' : ''}`}
                        onClick={() => handlePickFood(food)}
                      >
                        <img className="pm-fse-thumb" src={food.image || ''} alt="" />
                        <span className="pm-fse-foodName">
                          <strong>{food.title}</strong>
                          <small>
                            {food.category || 'Menu'} · {currency}
                            {Number(food.price || 0).toFixed(2)}
                          </small>
                        </span>
                      </button>
                    );
                  })
                )}
              </>
            )}

            {subDialog === 'bgActions' && (
              <>
                <div className="pm-fse-row">
                  <h2>Offer background</h2>
                  <button
                    type="button"
                    className="pm-fse-x"
                    aria-label="Close dialog"
                    onClick={() => setSubDialog(null)}
                  >
                    <TemplateIcon name="close" />
                  </button>
                </div>
                <div className="pm-fse-stack">
                  <button
                    type="button"
                    className="pm-fse-btn"
                    onClick={() => {
                      setSubDialog(null);
                      fileInputRef.current?.click();
                    }}
                  >
                    Replace image
                  </button>
                  <button
                    type="button"
                    className="pm-fse-btn"
                    onClick={() => {
                      setSubDialog(null);
                      setBgImage('');
                      notify('Default background restored.');
                    }}
                  >
                    Restore default
                  </button>
                </div>
              </>
            )}

            {subDialog === 'discardConfirm' && (
              <>
                <div className="pm-fse-row">
                  <h2>Discard unsaved changes?</h2>
                  <button
                    type="button"
                    className="pm-fse-x"
                    aria-label="Close dialog"
                    onClick={() => setSubDialog(null)}
                  >
                    <TemplateIcon name="close" />
                  </button>
                </div>
                <div className="pm-fse-stack">
                  <p>Your last saved version will be kept.</p>
                  <button
                    type="button"
                    className="pm-fse-btn"
                    onClick={() => setSubDialog(null)}
                  >
                    Keep editing
                  </button>
                  <button
                    type="button"
                    className="pm-fse-btn pm-fse-primary"
                    onClick={() => {
                      setSubDialog(null);
                      onClose();
                    }}
                  >
                    Discard changes
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="pm-fse-toast" role="status">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
