import React, { useState, useEffect, useMemo } from 'react';
import { compressImage } from '../lib/imageCompressor';
import { uploadMediaFile } from '../lib/mediaStorageService';
import {
  X,
  Upload,
  Check,
  ChevronRight,
  ChevronLeft,
  Trash2,
  Plus,
  Utensils,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Sparkles,
  Loader2,
  Image as ImageIcon,
  FileText,
  Tag,
  SlidersHorizontal,
  Pencil,
  Search,
  Menu,
  Info,
  Star,
  CheckCircle2
} from 'lucide-react';
import {
  getRestaurantPrimaryLanguage,
  toBengaliDigits,
  formatBadgeText,
  translateFoodTitle,
  translateFoodDescription,
  translateCategoryName,
  translateSubcategoryName,
  translatePortionName,
  translateAddonName
} from '../utils/translations';

export default function AddFoodWizard({
  isOpen,
  onClose,
  onSave,
  categories = [],
  editingFood = null,
  currency: propCurrency = '৳',
  restaurant = null,
  theme = 'light'
}) {
  const [currentStep, setCurrentStep] = useState(1);

  // Dynamic primary native language for the registered restaurant country
  const nativeLang = useMemo(() => {
    return getRestaurantPrimaryLanguage(restaurant || { currency: propCurrency });
  }, [restaurant, propCurrency]);

  // De-duplicate categories for dropdown
  const uniqueCategories = useMemo(() => {
    const list = Array.from(new Set(
      (categories || [])
        .map(c => (typeof c === 'object' && c ? c.name : c))
        .filter(c => Boolean(c) && String(c).trim().toLowerCase() !== 'all')
        .map(c => String(c).trim())
    ));
    if (list.length === 0) return ['Main Course', 'Appetizers', 'Beverages', 'Dessert'];
    return list;
  }, [categories]);

  // Currency State (default from prop, user selectable)
  const [currency, setCurrency] = useState(propCurrency || '৳');
  useEffect(() => {
    if (propCurrency) setCurrency(propCurrency);
  }, [propCurrency]);

  // Step 1: Food Details State (English + Native Language)
  const [foodName, setFoodName] = useState('');
  const [foodNameNative, setFoodNameNative] = useState('');
  const [category, setCategory] = useState(uniqueCategories[0] || 'Main Course');
  const [subcategory, setSubcategory] = useState('');
  const [description, setDescription] = useState('');
  const [descriptionNative, setDescriptionNative] = useState('');
  const [badgeTag, setBadgeTag] = useState('Best Selling');
  const [foodImage, setFoodImage] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [imageMeta, setImageMeta] = useState(null);
  const [isOptimizingImage, setIsOptimizingImage] = useState(false);
  const [showGuidelines, setShowGuidelines] = useState(false);

  // Step 2: Size & Price State
  const [hasDifferentSizes, setHasDifferentSizes] = useState(false);
  const [singlePrice, setSinglePrice] = useState('');
  const [singleOldPrice, setSingleOldPrice] = useState('');
  const [discountMode, setDiscountMode] = useState('none'); // 'none' | 'percent' | 'fixed'
  const [discountValue, setDiscountValue] = useState('');
  const [defaultSizeIndex, setDefaultSizeIndex] = useState(0);
  const [openSizeIndex, setOpenSizeIndex] = useState(0);
  const [bulkDiscountMode, setBulkDiscountMode] = useState('percent');
  const [bulkDiscountValue, setBulkDiscountValue] = useState('20');
  const [portions, setPortions] = useState([
    { name: 'Half', nameNative: '', regularPrice: '180', price: '144', discountMode: 'percent', discountValue: '20' },
    { name: 'Full', nameNative: '', regularPrice: '320', price: '320', discountMode: 'none', discountValue: '' }
  ]);

  // Step 3: Extra Choices / Addons State
  const [hasExtraChoices, setHasExtraChoices] = useState(false);
  const [selectedExtrasPortion, setSelectedExtrasPortion] = useState('none'); // 'none' | string portion index ('0', '1', ...)
  const [choiceGroupName, setChoiceGroupName] = useState('Extra Add-ons');
  const [selectionType, setSelectionType] = useState('multiple'); // 'multiple' | 'single' | 'required'
  const [maxSelections, setMaxSelections] = useState(2);
  const [extraOptions, setExtraOptions] = useState([
    { name: 'Extra Egg', nameNative: '', price: '30' },
    { name: 'Extra Meat', nameNative: '', price: '120' }
  ]);
  const [draggedOptionIdx, setDraggedOptionIdx] = useState(null);

  const createDefaultPortionAddonsConfig = (portionName = '') => ({
    choiceGroupName: portionName ? `${portionName} Add-ons` : 'Extra Add-ons',
    selectionType: 'multiple',
    maxSelections: 3,
    extraOptions: []
  });

  // Step 4: Preview State
  const [previewLang, setPreviewLang] = useState('en'); // 'en' | 'bn'
  const [previewSelectedPortion, setPreviewSelectedPortion] = useState(0);
  const [previewSelectedAddons, setPreviewSelectedAddons] = useState([]);

  // Form Reset Function
  const resetForm = () => {
    setCurrentStep(1);
    setShowGuidelines(false);
    if (editingFood) {
      setFoodName(editingFood.title || '');
      setFoodNameNative(
        editingFood.title_bn ||
        editingFood.name_bn ||
        editingFood.name_native ||
        editingFood.customizable?.title_bn ||
        editingFood.customizable?.name_native ||
        ''
      );
      setCategory(editingFood.category || uniqueCategories[0] || 'Main Course');
      setSubcategory(editingFood.subcategory || '');
      setDescription(editingFood.description || '');
      setDescriptionNative(
        editingFood.description_bn ||
        editingFood.description_native ||
        editingFood.customizable?.description_bn ||
        editingFood.customizable?.description_native ||
        ''
      );
      setBadgeTag(editingFood.tag || 'Best Selling');
      setFoodImage(editingFood.image || '');
      setImagePreview(editingFood.image || '');

      const hasPortions = editingFood.customizable?.portions && editingFood.customizable.portions.length > 0;
      setHasDifferentSizes(Boolean(hasPortions && editingFood.customizable.portions.length > 1));
      if (hasPortions) {
        const baseP = Number(editingFood.price || 0);
        const baseOldP = Number(editingFood.oldPrice || 0);
        setPortions(editingFood.customizable.portions.map(p => {
          const sellingP = p.price !== undefined ? Number(p.price) : (baseP + Number(p.extra || 0));
          const regularP = p.oldPrice !== undefined
            ? Number(p.oldPrice)
            : (baseOldP > baseP ? (baseOldP + Number(p.extra || 0)) : sellingP);
          const hasDiscount = regularP > sellingP;
          let mode = p.discountMode || (hasDiscount ? 'percent' : 'none');
          let val = p.discountValue || '';
          if (hasDiscount && !val) {
            const pct = Math.round(((regularP - sellingP) / regularP) * 100);
            val = String(pct);
          }
            return {
              name: p.name || '',
              nameNative: p.name_native || p.name_bn || p.nameNative || '',
              regularPrice: String(regularP || sellingP || ''),
              price: String(sellingP || ''),
              discountMode: mode,
              discountValue: val,
              addonsConfig: p.addonsConfig
                ? {
                    choiceGroupName: p.addonsConfig.choiceGroupName || (p.name ? `${p.name} Add-ons` : 'Extra Add-ons'),
                    selectionType: p.addonsConfig.selectionType || 'multiple',
                    maxSelections: Number(p.addonsConfig.maxSelections || 3),
                    extraOptions: Array.isArray(p.addonsConfig.addons)
                      ? p.addonsConfig.addons.map(a => ({
                          name: a.name || '',
                          nameNative: a.name_native || a.name_bn || a.nameNative || '',
                          price: String(a.price || 0)
                        }))
                      : []
                  }
                : undefined
            };
          }));
        setDefaultSizeIndex(0);
        setSinglePrice('');
        setSingleOldPrice('');
        setDiscountMode('none');
        setDiscountValue('');
      } else {
        const numOld = Number(editingFood.oldPrice);
        const numNew = Number(editingFood.price);
        const hasOldPrice = Boolean(numOld && numOld > numNew);
        if (hasOldPrice) {
          setSingleOldPrice(String(numOld));
          setSinglePrice(String(numNew));
          const diff = numOld - numNew;
          const pct = Math.round((diff / numOld) * 100);
          const savedMode = editingFood.discountMode ||
                            editingFood.discountType ||
                            editingFood.customizable?.discountMode ||
                            editingFood.customizable?.discountType;
          if (savedMode === 'fixed' || savedMode === 'flat') {
            setDiscountMode('fixed');
            setDiscountValue(String(editingFood.discountValue || editingFood.customizable?.discountValue || (diff % 1 === 0 ? diff : diff.toFixed(2))));
          } else if (savedMode === 'percent') {
            setDiscountMode('percent');
            setDiscountValue(String(editingFood.discountValue || editingFood.customizable?.discountValue || pct));
          } else if (Math.abs(numNew - (numOld * (1 - pct / 100))) < 0.1) {
            setDiscountMode('percent');
            setDiscountValue(String(pct));
          } else {
            setDiscountMode('fixed');
            setDiscountValue(String(diff % 1 === 0 ? diff : diff.toFixed(2)));
          }
        } else {
          setSinglePrice(String(editingFood.price || ''));
          setSingleOldPrice('');
          setDiscountMode('none');
          setDiscountValue('');
        }
        setPortions([
          { name: 'Half', nameNative: '', regularPrice: '180', price: '144', discountMode: 'percent', discountValue: '20' },
          { name: 'Full', nameNative: '', regularPrice: '320', price: '320', discountMode: 'none', discountValue: '' }
        ]);
        setDefaultSizeIndex(0);
      }

      const hasGlobalAddons = editingFood.customizable?.addons && editingFood.customizable.addons.length > 0;
      const firstPortionAddonIdx = hasPortions
        ? editingFood.customizable.portions.findIndex(p => Array.isArray(p?.addonsConfig?.addons) && p.addonsConfig.addons.length > 0)
        : -1;
      const hasPortionWiseAddons = editingFood.customizable?.portionWiseAddons !== undefined
        ? Boolean(editingFood.customizable.portionWiseAddons)
        : firstPortionAddonIdx >= 0;

      setHasExtraChoices(Boolean(hasGlobalAddons || hasPortionWiseAddons));
      if (hasPortionWiseAddons && Boolean(editingFood.customizable?.portions?.length > 1)) {
        setSelectedExtrasPortion(firstPortionAddonIdx >= 0 ? String(firstPortionAddonIdx) : '0');
      } else {
        setSelectedExtrasPortion('none');
      }

      if (hasGlobalAddons) {
        setExtraOptions(editingFood.customizable.addons.map(a => ({
          name: a.name || '',
          nameNative: a.name_native || a.name_bn || a.nameNative || '',
          price: String(a.price || 0)
        })));
        setChoiceGroupName(editingFood.customizable?.choiceGroupName || 'Extra Add-ons');
        setSelectionType(editingFood.customizable?.selectionType || 'multiple');
        setMaxSelections(editingFood.customizable?.maxSelections || 2);
      } else {
        setExtraOptions([
          { name: 'Extra Egg', nameNative: '', price: '30' },
          { name: 'Extra Meat', nameNative: '', price: '120' }
        ]);
        setChoiceGroupName('Extra Add-ons');
        setSelectionType('multiple');
        setMaxSelections(2);
      }
      setImageMeta(null);
    } else {
      setFoodName('');
      setFoodNameNative('');
      setCategory(uniqueCategories[0] || 'Main Course');
      setSubcategory('');
      setDescription('');
      setDescriptionNative('');
      setBadgeTag('Best Selling');
      setFoodImage('');
      setImagePreview('');
      setImageMeta(null);
      setIsOptimizingImage(false);
      setHasDifferentSizes(false);
      setSinglePrice('');
      setSingleOldPrice('');
      setDiscountMode('none');
      setDiscountValue('');
      setPortions([
        { name: 'Half', nameNative: '', regularPrice: '180', price: '144', discountMode: 'percent', discountValue: '20' },
        { name: 'Full', nameNative: '', regularPrice: '320', price: '320', discountMode: 'none', discountValue: '' }
      ]);
      setDefaultSizeIndex(0);
      setHasExtraChoices(false);
      setSelectedExtrasPortion('none');
      setChoiceGroupName('Extra Add-ons');
      setSelectionType('multiple');
      setMaxSelections(2);
      setExtraOptions([
        { name: 'Extra Egg', nameNative: '', price: '30' },
        { name: 'Extra Meat', nameNative: '', price: '120' }
      ]);
    }
    setPreviewLang('en');
    setPreviewSelectedPortion(0);
    setPreviewSelectedAddons([]);
    setOpenSizeIndex(0);
  };

  // Pricing & Discount Engine Helper Functions
  const calculateDiscountedPrice = (basePrice, mode, val) => {
    const numBase = Number(basePrice) || 0;
    const numVal = Number(val) || 0;
    if (mode === 'none' || numBase <= 0 || numVal <= 0) {
      return basePrice ? String(basePrice) : '';
    }
    if (mode === 'percent') {
      const pct = Math.min(100, Math.max(0, numVal));
      const discountAmt = (numBase * pct) / 100;
      const finalP = Math.max(0, numBase - discountAmt);
      return finalP % 1 === 0 ? String(finalP) : finalP.toFixed(2);
    }
    if (mode === 'fixed') {
      const discountAmt = Math.max(0, numVal);
      const finalP = Math.max(0, numBase - discountAmt);
      return finalP % 1 === 0 ? String(finalP) : finalP.toFixed(2);
    }
    return String(basePrice);
  };

  const handleRegularPriceChange = (val) => {
    setSingleOldPrice(val);
    if (discountMode === 'none') {
      setSinglePrice(val);
    } else {
      const finalP = calculateDiscountedPrice(val, discountMode, discountValue);
      setSinglePrice(finalP);
    }
  };

  const handleDiscountModeChange = (mode) => {
    setDiscountMode(mode);
    const base = singleOldPrice || singlePrice;
    if (mode === 'none') {
      setDiscountValue('');
      setSinglePrice(base);
      setSingleOldPrice('');
    } else {
      setSingleOldPrice(base);
      const finalP = calculateDiscountedPrice(base, mode, discountValue);
      setSinglePrice(finalP);
    }
  };

  const handleDiscountValueChange = (val) => {
    setDiscountValue(val);
    const base = singleOldPrice || singlePrice;
    const finalP = calculateDiscountedPrice(base, discountMode, val);
    setSinglePrice(finalP);
  };

  // Reset every time modal opens or editing food changes
  useEffect(() => {
    if (isOpen) {
      resetForm();
    }
  }, [isOpen, editingFood]);

  // Handle Photo Upload with Image Engine
  const processSelectedImageFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Please select a valid image file (.png, .jpg, .webp).');
      return;
    }
    setIsOptimizingImage(true);

    try {
      const res = await compressImage(file, {
        maxWidth: 1080,
        maxHeight: 1080,
        quality: 0.85,
        autoTrimTransparency: true,
        preferWebP: true
      });

      if (res && res.dataUrl) {
        setImagePreview(res.dataUrl);
        setImageMeta({
          width: res.origW || res.width,
          height: res.origH || res.height,
          trimmedW: res.width,
          trimmedH: res.height,
          ratio: (res.width / (res.height || 1)).toFixed(2),
          isOptimal: (res.origW || res.width) >= 500,
          autoTrimmed: res.didTrim
        });

        const safeName = (foodName || file.name || 'dish')
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '_')
          .substring(0, 30);

        const uploadRes = await uploadMediaFile(res.dataUrl, {
          filename: `dish_${safeName}`
        });

        if (uploadRes && uploadRes.url) {
          setFoodImage(uploadRes.url);
        } else {
          setFoodImage(res.dataUrl);
        }
      } else {
        throw new Error('Compression returned empty payload');
      }
    } catch (err) {
      console.warn('Image processing failed, falling back to direct FileReader:', err);
      const reader = new FileReader();
      reader.onloadend = async () => {
        const dataUrl = reader.result;
        if (dataUrl) {
          setImagePreview(dataUrl);
          const uploadRes = await uploadMediaFile(dataUrl, { filename: 'dish_fallback' });
          setFoodImage(uploadRes?.url || dataUrl);
          setImageMeta({
            width: 800,
            height: 800,
            trimmedW: 800,
            trimmedH: 800,
            ratio: '1.00',
            isOptimal: true,
            autoTrimmed: false
          });
        }
      };
      reader.readAsDataURL(file);
    } finally {
      setIsOptimizingImage(false);
    }
  };

  const handleImageFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      await processSelectedImageFile(file);
    }
    try {
      e.target.value = '';
    } catch (err) {}
  };

  const handleImageDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      await processSelectedImageFile(file);
    }
  };

  // Portions Management with Independent MRP & Discounts
  const addPortion = () => {
    setOpenSizeIndex(portions.length);
    setPortions(prev => [
      ...prev,
      {
        name: '',
        nameNative: '',
        regularPrice: '',
        price: '',
        discountMode: 'none',
        discountValue: ''
      }
    ]);
  };

  const updatePortion = (idx, field, val) => {
    setPortions(prev => {
      const next = [...prev];
      const p = { ...next[idx], [field]: val };

      if (field === 'regularPrice') {
        const regP = Number(val) || 0;
        if (p.discountMode === 'none') {
          p.price = val;
        } else {
          p.price = calculateDiscountedPrice(val, p.discountMode, p.discountValue);
        }
      } else if (field === 'discountMode') {
        p.discountMode = val;
        const regP = p.regularPrice || p.price;
        if (val === 'none') {
          p.discountValue = '';
          p.price = regP;
        } else {
          p.regularPrice = regP;
          p.price = calculateDiscountedPrice(regP, val, p.discountValue);
        }
      } else if (field === 'discountValue') {
        p.discountValue = val;
        const regP = p.regularPrice || p.price;
        p.price = calculateDiscountedPrice(regP, p.discountMode, val);
      } else if (field === 'price') {
        p.price = val;
        const numBase = Number(p.regularPrice) || 0;
        const numFinal = Number(val) || 0;
        if (numBase > numFinal && numFinal > 0) {
          if (p.discountMode === 'percent') {
            const pct = Math.round(((numBase - numFinal) / numBase) * 100);
            p.discountValue = String(pct);
          } else if (p.discountMode === 'fixed') {
            const amt = numBase - numFinal;
            p.discountValue = String(amt % 1 === 0 ? amt : amt.toFixed(2));
          }
        }
      }

      next[idx] = p;
      return next;
    });
  };

  // Quick apply discount to ALL portions simultaneously
  const applyDiscountToAllPortions = (mode, val = '') => {
    setPortions(prev => prev.map(p => {
      const reg = p.regularPrice || p.price;
      if (mode === 'none') {
        return {
          ...p,
          regularPrice: reg,
          price: reg,
          discountMode: 'none',
          discountValue: ''
        };
      }
      const finalP = calculateDiscountedPrice(reg, mode, val);
      return {
        ...p,
        regularPrice: reg,
        price: finalP,
        discountMode: mode,
        discountValue: String(val)
      };
    }));
  };

  const hasDifferentSizesCheck = (pts) => Boolean(Array.isArray(pts) && pts.length > 1);

  const removePortion = (idx) => {
    if (portions.length <= 1) return;
    setPortions(prev => prev.filter((_, i) => i !== idx));
    if (defaultSizeIndex === idx) {
      setDefaultSizeIndex(0);
    } else if (defaultSizeIndex > idx) {
      setDefaultSizeIndex(prev => prev - 1);
    }
    if (selectedExtrasPortion !== 'none') {
      const selIdx = Number(selectedExtrasPortion);
      if (selIdx === idx) setSelectedExtrasPortion('0');
      else if (selIdx > idx) setSelectedExtrasPortion(String(selIdx - 1));
    }
  };

  // Active Step 3 Extras Target: Global ('none' or single price) vs Individual Portion
  const isPortionExtrasTarget = hasDifferentSizes && selectedExtrasPortion !== 'none' && portions[Number(selectedExtrasPortion)];
  const activeExtrasPortionIdx = isPortionExtrasTarget ? Number(selectedExtrasPortion) : -1;
  const activeExtrasConfig = isPortionExtrasTarget
    ? (portions[activeExtrasPortionIdx]?.addonsConfig || createDefaultPortionAddonsConfig(portions[activeExtrasPortionIdx]?.name))
    : { choiceGroupName, selectionType, maxSelections, extraOptions };

  const updateActiveExtrasField = (field, value) => {
    if (isPortionExtrasTarget) {
      const pIdx = activeExtrasPortionIdx;
      setPortions(prev => prev.map((p, i) => {
        if (i !== pIdx) return p;
        const curr = p.addonsConfig || createDefaultPortionAddonsConfig(p.name);
        return { ...p, addonsConfig: { ...curr, [field]: value } };
      }));
      return;
    }
    if (field === 'choiceGroupName') setChoiceGroupName(value);
    else if (field === 'selectionType') setSelectionType(value);
    else if (field === 'maxSelections') setMaxSelections(value);
    else if (field === 'extraOptions') setExtraOptions(value);
  };

  // Extra Choices Management (works for either 'None' Global or Selected Portion)
  const addExtraOption = () => {
    if (isPortionExtrasTarget) {
      const pIdx = activeExtrasPortionIdx;
      setPortions(prev => prev.map((p, i) => {
        if (i !== pIdx) return p;
        const curr = p.addonsConfig || createDefaultPortionAddonsConfig(p.name);
        return {
          ...p,
          addonsConfig: { ...curr, extraOptions: [...(curr.extraOptions || []), { name: '', nameNative: '', price: '' }] }
        };
      }));
    } else {
      setExtraOptions(prev => [...prev, { name: '', nameNative: '', price: '' }]);
    }
  };
  const updateExtraOption = (idx, field, val) => {
    if (isPortionExtrasTarget) {
      const pIdx = activeExtrasPortionIdx;
      setPortions(prev => prev.map((p, i) => {
        if (i !== pIdx) return p;
        const curr = p.addonsConfig || createDefaultPortionAddonsConfig(p.name);
        const nextOpts = (curr.extraOptions || []).map((o, oi) => (oi === idx ? { ...o, [field]: val } : o));
        return { ...p, addonsConfig: { ...curr, extraOptions: nextOpts } };
      }));
    } else {
      setExtraOptions(prev => {
        const next = [...prev];
        next[idx] = { ...next[idx], [field]: val };
        return next;
      });
    }
  };
  const removeExtraOption = (idx) => {
    if (isPortionExtrasTarget) {
      const pIdx = activeExtrasPortionIdx;
      setPortions(prev => prev.map((p, i) => {
        if (i !== pIdx) return p;
        const curr = p.addonsConfig || createDefaultPortionAddonsConfig(p.name);
        return {
          ...p,
          addonsConfig: { ...curr, extraOptions: (curr.extraOptions || []).filter((_, oi) => oi !== idx) }
        };
      }));
    } else {
      setExtraOptions(prev => prev.filter((_, i) => i !== idx));
    }
  };

  const moveExtraOption = (idx, direction) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0) return;
    if (isPortionExtrasTarget) {
      const pIdx = activeExtrasPortionIdx;
      setPortions(prev => prev.map((p, i) => {
        if (i !== pIdx) return p;
        const curr = p.addonsConfig || createDefaultPortionAddonsConfig(p.name);
        const list = [...(curr.extraOptions || [])];
        if (targetIdx >= list.length) return p;
        const [moved] = list.splice(idx, 1);
        list.splice(targetIdx, 0, moved);
        return { ...p, addonsConfig: { ...curr, extraOptions: list } };
      }));
    } else {
      setExtraOptions(prev => {
        if (targetIdx >= prev.length) return prev;
        const next = [...prev];
        const [moved] = next.splice(idx, 1);
        next.splice(targetIdx, 0, moved);
        return next;
      });
    }
  };

  const handleExtraDragStart = (e, index) => {
    setDraggedOptionIdx(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleExtraDragOver = (e, index) => {
    e.preventDefault();
    if (draggedOptionIdx === null || draggedOptionIdx === index) return;
    if (isPortionExtrasTarget) {
      const pIdx = activeExtrasPortionIdx;
      const fromIdx = draggedOptionIdx;
      setPortions(prev => prev.map((p, i) => {
        if (i !== pIdx) return p;
        const curr = p.addonsConfig || createDefaultPortionAddonsConfig(p.name);
        const nextOpts = [...(curr.extraOptions || [])];
        const [dragged] = nextOpts.splice(fromIdx, 1);
        nextOpts.splice(index, 0, dragged);
        return { ...p, addonsConfig: { ...curr, extraOptions: nextOpts } };
      }));
    } else {
      setExtraOptions(prev => {
        const next = [...prev];
        const [dragged] = next.splice(draggedOptionIdx, 1);
        next.splice(index, 0, dragged);
        return next;
      });
    }
    setDraggedOptionIdx(index);
  };

  const handleExtraDragEnd = () => {
    setDraggedOptionIdx(null);
  };

  // Validation
  const canProceedStep1 = foodName.trim() !== '' && category.trim() !== '';
  const canProceedStep2 = hasDifferentSizes
    ? portions.length > 0 && portions.every(p => p.name.trim() !== '' && p.price !== '')
    : singlePrice !== '' && !isNaN(Number(singlePrice));

  // Save Execution
  const handleFinalSave = () => {
    try {
      const activeDefaultPortion = hasDifferentSizes ? (portions[defaultSizeIndex] || portions[0]) : null;
      const basePriceNum = hasDifferentSizes ? Number(activeDefaultPortion?.price || 0) : Number(singlePrice || 0);
      const baseOldPriceNum = hasDifferentSizes
        ? (activeDefaultPortion?.regularPrice && Number(activeDefaultPortion.regularPrice) > basePriceNum
            ? Number(activeDefaultPortion.regularPrice)
            : (singleOldPrice ? Number(singleOldPrice) : undefined))
        : (singleOldPrice && Number(singleOldPrice) > basePriceNum
            ? Number(singleOldPrice)
            : undefined);

      const customizableData = {
        ...(editingFood?.customizable || {})
      };

      if (foodNameNative.trim()) {
        customizableData.title_bn = foodNameNative.trim();
        customizableData.name_native = foodNameNative.trim();
      } else {
        delete customizableData.title_bn;
        delete customizableData.name_native;
      }

      if (descriptionNative.trim()) {
        customizableData.description_bn = descriptionNative.trim();
        customizableData.description_native = descriptionNative.trim();
      } else {
        delete customizableData.description_bn;
        delete customizableData.description_native;
      }

      const finalDiscountMode = hasDifferentSizes ? (activeDefaultPortion?.discountMode || 'none') : discountMode;
      const finalDiscountType = hasDifferentSizes
        ? (activeDefaultPortion?.discountMode === 'fixed' ? 'flat' : activeDefaultPortion?.discountMode || 'none')
        : (discountMode === 'fixed' ? 'flat' : discountMode);
      const finalDiscountVal = hasDifferentSizes ? (activeDefaultPortion?.discountValue || '') : discountValue;

      customizableData.discountMode = finalDiscountMode;
      customizableData.discountType = finalDiscountType;
      customizableData.discountValue = finalDiscountVal;
      customizableData.defaultSizeIndex = defaultSizeIndex;

      const isPortionWiseSave = Boolean(
        hasExtraChoices &&
        hasDifferentSizes &&
        selectedExtrasPortion !== 'none' &&
        portions.some(p => (p.addonsConfig?.extraOptions || []).some(opt => opt.name.trim() !== ''))
      );

      if (hasDifferentSizes) {
        customizableData.portions = portions.map((p, idx) => {
          const sellingP = Number(p.price || 0);
          const regularP = Number(p.regularPrice || p.price || 0);
          // Preserve per-portion extra items even when saving under "None (Apply to all portions)"
          const validPortionOpts = (p.addonsConfig?.extraOptions || []).filter(opt => opt.name.trim() !== '');
          return {
            name: p.name.trim(),
            name_native: p.nameNative?.trim() || undefined,
            name_bn: p.nameNative?.trim() || undefined,
            price: sellingP,
            oldPrice: regularP > sellingP ? regularP : undefined,
            discountMode: p.discountMode || (regularP > sellingP ? 'percent' : 'none'),
            discountValue: p.discountValue || '',
            isDefault: idx === defaultSizeIndex,
            extra: Math.max(0, sellingP - basePriceNum),
            addonsConfig: validPortionOpts.length > 0
              ? {
                  choiceGroupName: (p.addonsConfig?.choiceGroupName || `${p.name || 'Portion'} Add-ons`).trim(),
                  selectionType: p.addonsConfig?.selectionType || 'multiple',
                  maxSelections: Number(p.addonsConfig?.maxSelections || 3),
                  addons: validPortionOpts.map((opt, i) => ({
                    id: `addon_p${idx}_${Date.now()}_${i}`,
                    name: opt.name.trim(),
                    name_native: opt.nameNative?.trim() || undefined,
                    name_bn: opt.nameNative?.trim() || undefined,
                    price: Number(opt.price || 0)
                  }))
                }
              : undefined
          };
        });
      } else {
        delete customizableData.portions;
      }

      if (isPortionWiseSave) {
        customizableData.portionWiseAddons = true;
        delete customizableData.addons;
        delete customizableData.choiceGroupName;
      } else if (hasExtraChoices && extraOptions.some(opt => opt.name.trim() !== '')) {
        customizableData.portionWiseAddons = false;
        customizableData.choiceGroupName = choiceGroupName.trim();
        customizableData.selectionType = selectionType;
        customizableData.maxSelections = maxSelections;
        customizableData.addons = extraOptions
          .filter(opt => opt.name.trim() !== '')
          .map((opt, i) => ({
            id: `addon_${Date.now()}_${i}`,
            name: opt.name.trim(),
            name_native: opt.nameNative?.trim() || undefined,
            name_bn: opt.nameNative?.trim() || undefined,
            price: Number(opt.price || 0)
          }));
      } else {
        customizableData.portionWiseAddons = false;
        delete customizableData.addons;
        delete customizableData.choiceGroupName;
      }

      const newFood = {
        ...(editingFood || {}),
        id: editingFood ? editingFood.id : Date.now(),
        title: foodName.trim(),
        title_bn: foodNameNative.trim() || undefined,
        name_bn: foodNameNative.trim() || undefined,
        name_native: foodNameNative.trim() || undefined,
        tag: badgeTag && badgeTag !== 'No badge' ? badgeTag : undefined,
        rating: editingFood?.rating ?? 5.0,
        ratingCount: editingFood?.ratingCount ?? 1,
        category: category,
        subcategory: subcategory.trim() || undefined,
        price: basePriceNum,
        oldPrice: baseOldPriceNum,
        discountMode: finalDiscountMode,
        discountType: finalDiscountType,
        discountValue: finalDiscountVal,
        description: description.trim() || 'Prepared fresh with premium quality ingredients.',
        description_bn: descriptionNative.trim() || undefined,
        description_native: descriptionNative.trim() || undefined,
        ingredients: editingFood?.ingredients || ['Fresh Ingredients', 'Chef Selected Spices', 'Signature Sauce'],
        image: foodImage || editingFood?.image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500&auto=format&fit=crop&q=80',
        isPng: true,
        themeColor: editingFood?.themeColor || '#EA580C',
        ambientGlow: editingFood?.ambientGlow || 'rgba(234, 88, 12, 0.45)',
        gradient: editingFood?.gradient || 'from-orange-500/25 via-red-500/15 to-transparent',
        is_published: editingFood?.is_published !== undefined ? editingFood.is_published : true,
        status: editingFood?.status || 'published',
        customizable: Object.keys(customizableData).length > 0 ? customizableData : undefined
      };

      onSave(newFood);
      resetForm();
      onClose();
    } catch (err) {
      console.error('Error saving food item:', err);
    }
  };

  if (!isOpen) return null;

  const isDark = theme === 'dark';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 md:p-4 bg-black/80 overflow-hidden select-auto touch-auto font-menu-builder">
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full md:max-w-[990px] h-[100dvh] md:h-[min(94dvh,900px)] flex flex-col rounded-none md:rounded-[18px] border-0 md:border shadow-2xl overflow-hidden transition-all ${
          isDark
            ? 'bg-gradient-to-br from-[#101a2a] to-[#0e1522] border-[#35465d] text-[#f8faff]'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Top App Header */}
        <div className={`px-4 md:px-6 pt-[calc(12px+env(safe-area-inset-top))] pb-3 md:py-4 border-b flex items-center justify-between gap-3 shrink-0 ${
          isDark ? 'bg-[#0a111c] border-[#2a394e]' : 'bg-white border-slate-200'
        }`}>
          <div className="min-w-0">
            <span className="text-[11px] font-extrabold tracking-[0.55px] uppercase text-[#ff741b] block mb-0.5">
              MENU BUILDER
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className={`text-[22px] leading-[1.16] font-bold tracking-[-0.55px] ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {editingFood ? 'Edit Food Item' : 'Add New Food'}
              </h2>
              {editingFood && (
                <span className={`text-xs px-2.5 py-0.5 rounded-md font-semibold border truncate max-w-[200px] sm:max-w-[280px] ${
                  isDark
                    ? 'bg-orange-500/10 text-orange-400 border-orange-500/30'
                    : 'bg-orange-50 text-orange-700 border-orange-200'
                }`}>
                  {editingFood.title}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              resetForm();
              onClose();
            }}
            aria-label="Close"
            className={`min-h-[42px] min-w-[42px] px-2.5 rounded-[9px] border flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0 ${
              isDark
                ? 'bg-[#162131] border-[#35465d] hover:brightness-115 text-slate-200'
                : 'bg-slate-50 border-slate-300 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>

        {/* Connected 4-Step Progress Bar */}
        <nav
          aria-label="Progress"
          className={`px-1 sm:px-4 md:px-[7%] py-3 md:py-3.5 border-b flex items-center shrink-0 ${
            isDark ? 'bg-[#101929] border-[#2a394e]' : 'bg-slate-50 border-slate-200'
          }`}
        >
          {[
            { num: 1, title: 'Food details' },
            { num: 2, title: 'Size & price' },
            { num: 3, title: 'Extras' },
            { num: 4, title: 'Review' }
          ].map((step, idx, arr) => {
            const isCompleted = step.num < currentStep;
            const isCurrent = step.num === currentStep;
            const canClick = step.num < currentStep || (step.num === 2 && canProceedStep1) || (step.num === 3 && canProceedStep2);

            return (
              <button
                key={step.num}
                type="button"
                disabled={!canClick && !isCurrent}
                onClick={() => {
                  if (canClick) setCurrentStep(step.num);
                }}
                className={`flex-1 relative flex flex-col items-center gap-1.5 bg-transparent border-0 p-0 focus:outline-none ${
                  canClick ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                {idx < arr.length - 1 && (
                  <span
                    className={`hidden sm:block h-[2px] w-[55%] absolute top-[13px] left-[73%] transition-colors ${
                      isCompleted
                        ? 'bg-[#029f79]'
                        : isDark ? 'bg-[#304057]' : 'bg-slate-300'
                    }`}
                  />
                )}
                {idx < arr.length - 1 && (
                  <span
                    className={`sm:hidden h-[2px] w-[52%] absolute top-[13px] left-[74%] transition-colors ${
                      isCompleted
                        ? 'bg-[#029f79]'
                        : isDark ? 'bg-[#304057]' : 'bg-slate-300'
                    }`}
                  />
                )}

                <span
                  className={`relative z-10 w-[27px] h-[27px] rounded-full flex items-center justify-center text-[13px] font-bold transition-all ${
                    isCompleted
                      ? 'bg-gradient-to-br from-[#009b71] to-[#008863] text-white'
                      : isCurrent
                      ? 'bg-gradient-to-br from-[#ff6400] to-[#f34c00] text-white shadow-sm shadow-orange-500/30'
                      : isDark
                        ? 'bg-[#223147] text-[#aebdd0]'
                        : 'bg-white border border-slate-300 text-slate-500'
                  }`}
                >
                  {isCompleted ? <Check className="w-4 h-4 stroke-[2.8]" /> : step.num}
                </span>

                <span
                  className={`text-[10.5px] sm:text-[13px] leading-tight whitespace-nowrap transition-colors ${
                    isCurrent
                      ? 'text-[#ff963f] font-bold'
                      : isCompleted
                      ? isDark ? 'text-slate-200 font-semibold' : 'text-slate-700 font-semibold'
                      : isDark ? 'text-[#aebdd0] font-medium' : 'text-slate-500 font-medium'
                  }`}
                >
                  {step.title}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Wizard Step Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 md:p-6 space-y-5">

          {/* ======================================================== */}
          {/* STEP 1: FOOD DETAILS                                     */}
          {/* ======================================================== */}
          {currentStep === 1 && (
            <div className="space-y-4">
              <div>
                <h3 className={`text-[19px] font-bold tracking-[-0.5px] ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  1. Food details
                </h3>
                <p className={`text-[13px] mt-0.5 ${isDark ? 'text-[#aebdd0]' : 'text-slate-500'}`}>
                  Add the basic information about your food.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[1.55fr_1fr] gap-4 md:gap-6 items-start">
                {/* Photo Upload Block — Top on Mobile, Right Column on Tablet/Desktop */}
                <div className="md:col-start-2 md:row-start-1 space-y-3">
                  <div
                    onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                    onDrop={handleImageDrop}
                    className="grid grid-cols-[40%_1fr] md:grid-cols-1 gap-3.5 items-center"
                  >
                    {isOptimizingImage ? (
                      <div className="w-full aspect-square rounded-[11px] border border-orange-500/30 bg-orange-500/5 flex flex-col items-center justify-center text-orange-500 gap-2 p-3">
                        <Loader2 className="w-7 h-7 animate-spin" />
                        <span className="text-[11px] font-bold text-center">Optimizing WebP...</span>
                      </div>
                    ) : imagePreview ? (
                      <div className={`w-full aspect-square rounded-[11px] border overflow-hidden flex items-center justify-center p-1.5 ${
                        isDark ? 'bg-[#0b121f] border-[#2a394e]' : 'bg-slate-50 border-slate-200'
                      }`}>
                        <img
                          src={imagePreview}
                          alt="Food Preview"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className={`w-full aspect-square rounded-[11px] border-2 border-dashed flex flex-col items-center justify-center text-center p-3 gap-1.5 ${
                        isDark ? 'bg-[#0b121f] border-[#2a394e] text-[#aebdd0]' : 'bg-slate-50 border-slate-300 text-slate-500'
                      }`}>
                        <Upload className="w-6 h-6 text-[#ff741b]" />
                        <span className="text-[11px] font-bold leading-tight">Upload Photo</span>
                      </div>
                    )}

                    <div className="flex flex-col md:flex-row md:flex-wrap items-start md:items-center gap-2">
                      <label className={`inline-flex items-center justify-center gap-1.5 min-h-[39px] px-3 py-2 rounded-[9px] border text-[13px] font-semibold cursor-pointer transition-all active:scale-95 ${
                        isDark
                          ? 'bg-[#162131] border-[#35465d] hover:brightness-115 text-white'
                          : 'bg-white border-slate-300 hover:bg-slate-50 text-slate-800 shadow-xs'
                      } ${isOptimizingImage ? 'opacity-50 pointer-events-none' : ''}`}>
                        <ImageIcon className="w-4 h-4 text-[#ff741b]" />
                        <span>{imagePreview ? 'Change photo' : 'Upload photo'}</span>
                        <input type="file" accept="image/*" onChange={handleImageFileChange} className="hidden" />
                      </label>

                      {imagePreview && (
                        <button
                          type="button"
                          onClick={() => {
                            setImagePreview('');
                            setFoodImage('');
                            setImageMeta(null);
                          }}
                          className={`inline-flex items-center gap-1.5 min-h-[39px] px-3 py-2 rounded-[9px] border text-[13px] font-semibold transition-colors cursor-pointer ${
                            isDark
                              ? 'bg-[#162131] border-[#35465d] text-[#ff7569] hover:border-rose-500/50'
                              : 'bg-white border-slate-200 text-rose-600 hover:bg-rose-50'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      )}

                      <small className={`text-[11.5px] font-medium block w-full ${isDark ? 'text-[#aebdd0]' : 'text-slate-500'}`}>
                        PNG or WebP &bull; 1200 &times; 1200
                      </small>
                    </div>
                  </div>

                  {/* Photo Guidelines Accordion */}
                  <div className={`rounded-[9px] border overflow-hidden ${
                    isDark ? 'bg-[#172335] border-[#2a394e]' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <button
                      type="button"
                      onClick={() => setShowGuidelines(!showGuidelines)}
                      className={`w-full px-3 py-2.5 flex items-center justify-between text-[13px] font-semibold cursor-pointer ${
                        isDark ? 'text-white' : 'text-slate-800'
                      }`}
                    >
                      <span>Photo guidelines</span>
                      {showGuidelines ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>

                    {showGuidelines && (
                      <div className={`px-3 pb-3 pt-1 text-xs leading-relaxed space-y-1.5 border-t ${
                        isDark ? 'border-[#2a394e] text-[#aebdd0]' : 'border-slate-200 text-slate-600'
                      }`}>
                        <p><strong className="text-[#ff741b]">&bull; Resolution:</strong> 1200 &times; 1200 px (Square 1:1).</p>
                        <p><strong className="text-[#ff741b]">&bull; Format:</strong> Transparent PNG or WebP cutout without text/watermarks.</p>
                        <p><strong className="text-[#ff741b]">&bull; Framing:</strong> Center the dish filling 85–90% of the frame.</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Form Fields Block — Bottom on Mobile, Left Column on Tablet/Desktop */}
                <div className="md:col-start-1 md:row-start-1 space-y-3 md:space-y-4">
                  {/* Food Name (English) */}
                  <div>
                    <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                      Food name (English) <span className="text-[#ff7062]">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Double Smash Burger Combo"
                      value={foodName}
                      onChange={(e) => setFoodName(e.target.value)}
                      className={`w-full min-h-[43px] px-3 py-2.5 rounded-[9px] border text-[16px] md:text-[14px] font-medium focus:outline-none focus:border-[#ff741b] transition-colors ${
                        isDark ? 'bg-[#090f19] border-[#35465d] text-white placeholder-[#95a6bc]' : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                      }`}
                    />
                  </div>

                  {/* Food Name (Native language) */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                        Food name (Native language)
                      </label>
                      <span className={`text-[11px] font-medium ${isDark ? 'text-[#aebdd0]' : 'text-slate-500'}`}>Optional</span>
                    </div>
                    <input
                      type="text"
                      placeholder="Local name"
                      value={foodNameNative}
                      onChange={(e) => setFoodNameNative(e.target.value)}
                      className={`w-full min-h-[43px] px-3 py-2.5 rounded-[9px] border text-[16px] md:text-[14px] font-medium font-noto-bengali focus:outline-none focus:border-[#ff741b] transition-colors ${
                        isDark ? 'bg-[#090f19] border-[#35465d] text-white placeholder-[#95a6bc]' : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                      }`}
                    />
                  </div>

                  {/* Category & Subcategory — Side-by-Side 2-column Pair */}
                  <div className="grid grid-cols-2 gap-2.5 md:gap-3">
                    <div>
                      <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                        Category <span className="text-[#ff7062]">*</span>
                      </label>
                      <div className="relative">
                        <select
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          className={`w-full min-h-[45px] appearance-none pl-3 pr-8 rounded-[9px] border text-[15px] md:text-[14px] font-semibold focus:outline-none focus:border-[#ff741b] cursor-pointer ${
                            isDark ? 'bg-[#090f19] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                          }`}
                        >
                          {uniqueCategories.map(c => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-1 mb-1.5">
                        <label className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                          Subcategory
                        </label>
                        <span className={`text-[11px] font-normal ${isDark ? 'text-[#aebdd0]' : 'text-slate-500'}`}>Optional</span>
                      </div>
                      <input
                        type="text"
                        placeholder="Smash Burgers"
                        value={subcategory}
                        onChange={(e) => setSubcategory(e.target.value)}
                        className={`w-full min-h-[45px] px-3 py-2.5 rounded-[9px] border text-[16px] md:text-[14px] font-medium focus:outline-none focus:border-[#ff741b] transition-colors ${
                          isDark ? 'bg-[#090f19] border-[#35465d] text-white placeholder-[#95a6bc]' : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Food Description (English) */}
                  <div>
                    <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                      Food description (English)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Describe this food"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-[9px] border text-[16px] md:text-[14px] font-normal focus:outline-none focus:border-[#ff741b] resize-y ${
                        isDark ? 'bg-[#090f19] border-[#35465d] text-white placeholder-[#95a6bc]' : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                      }`}
                    />
                  </div>

                  {/* Food Description (Native language) */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                        Food description (Native language)
                      </label>
                      <span className={`text-[11px] font-normal ${isDark ? 'text-[#aebdd0]' : 'text-slate-500'}`}>Optional</span>
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Local description"
                      value={descriptionNative}
                      onChange={(e) => setDescriptionNative(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-[9px] border text-[16px] md:text-[14px] font-normal font-noto-bengali focus:outline-none focus:border-[#ff741b] resize-y ${
                        isDark ? 'bg-[#090f19] border-[#35465d] text-white placeholder-[#95a6bc]' : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                      }`}
                    />
                  </div>

                  {/* Food Badge */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                        Food badge
                      </label>
                      <span className={`text-[11px] font-normal ${isDark ? 'text-[#aebdd0]' : 'text-slate-500'}`}>Optional</span>
                    </div>
                    <div className="relative">
                      <select
                        value={badgeTag}
                        onChange={(e) => setBadgeTag(e.target.value)}
                        className={`w-full min-h-[45px] appearance-none pl-3 pr-9 rounded-[9px] border text-[15px] md:text-[14px] font-semibold focus:outline-none focus:border-[#ff741b] cursor-pointer ${
                          isDark ? 'bg-[#090f19] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      >
                        <option value="No badge">No badge</option>
                        <option value="Best Selling">Best Selling</option>
                        <option value="Chef Special">Chef Special</option>
                        <option value="Top Rated">Top Rated</option>
                        <option value="New Item">New Item</option>
                        <option value="Crispy & Spicy">Crispy &amp; Spicy</option>
                        <option value="Sweet Delight">Sweet Delight</option>
                        <option value="Popular">Popular</option>
                        <option value="Chef's Choice">Chef&apos;s Choice</option>
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* STEP 2: SIZE & PRICE                                     */}
          {/* ======================================================== */}
          {currentStep === 2 && (
            <div className="space-y-4">
              {/* Top Row: Title & Currency */}
              <div className="flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <h3 className={`text-[19px] font-bold tracking-[-0.5px] ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    2. Size &amp; price
                  </h3>
                  <p className={`text-[13px] ${isDark ? 'text-[#aebdd0]' : 'text-slate-500'}`}>
                    {hasDifferentSizes ? 'Set a price and optional discount for each size.' : 'Set your price and optional discount.'}
                  </p>
                </div>

                <div className="relative shrink-0">
                  <select
                    aria-label="Currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className={`min-h-[43px] appearance-none pl-3 pr-8 rounded-[9px] border text-[13px] font-bold cursor-pointer focus:outline-none focus:border-[#ff741b] ${
                      isDark ? 'bg-[#090f19] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-800'
                    }`}
                  >
                    <option value="৳">BDT (৳)</option>
                    <option value="$">USD ($)</option>
                    <option value="€">EUR (€)</option>
                    <option value="£">GBP (£)</option>
                    <option value="₹">INR (₹)</option>
                    <option value="AED">AED</option>
                    <option value="SAR">SAR</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Segmented Mode Switcher: Single price vs Multiple sizes */}
              <div className={`flex p-1 rounded-[10px] border gap-1 ${
                isDark ? 'bg-[#192638] border-[#2a394e]' : 'bg-slate-100 border-slate-200'
              }`}>
                <button
                  type="button"
                  onClick={() => setHasDifferentSizes(false)}
                  className={`flex-1 min-h-[38px] px-3 py-1.5 rounded-[7px] text-[13px] font-bold transition-all cursor-pointer ${
                    !hasDifferentSizes
                      ? 'bg-gradient-to-r from-[#ff6400] to-[#f34c00] text-white shadow-sm'
                      : isDark ? 'text-[#c8d4e3] hover:text-white' : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  Single price
                </button>
                <button
                  type="button"
                  onClick={() => setHasDifferentSizes(true)}
                  className={`flex-1 min-h-[38px] px-3 py-1.5 rounded-[7px] text-[13px] font-bold transition-all cursor-pointer ${
                    hasDifferentSizes
                      ? 'bg-gradient-to-r from-[#ff6400] to-[#f34c00] text-white shadow-sm'
                      : isDark ? 'text-[#c8d4e3] hover:text-white' : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  Multiple sizes
                </button>
              </div>

              {/* SINGLE PRICE MODE */}
              {!hasDifferentSizes ? (
                <div className="max-w-[640px] mx-auto w-full space-y-3.5">
                  <div>
                    <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                      Regular price (MRP) <span className="text-[#ff7062]">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-noto-bengali font-bold text-sm">
                        {currency}
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        placeholder="420"
                        value={singleOldPrice || (discountMode === 'none' ? singlePrice : '')}
                        onChange={(e) => handleRegularPriceChange(e.target.value)}
                        className={`w-full min-h-[43px] pl-9 pr-3 py-2.5 rounded-[9px] border text-[16px] md:text-[14px] font-bold focus:outline-none focus:border-[#ff741b] transition-colors ${
                          isDark ? 'bg-[#090f19] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                      Discount type
                    </label>
                    <div className={`flex p-1 rounded-[10px] border gap-1 ${
                      isDark ? 'bg-[#192638] border-[#2a394e]' : 'bg-slate-100 border-slate-200'
                    }`}>
                      {[
                        { id: 'none', label: 'None' },
                        { id: 'percent', label: 'Percent' },
                        { id: 'fixed', label: 'Flat' }
                      ].map(t => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => handleDiscountModeChange(t.id)}
                          className={`flex-1 min-h-[37px] px-2 py-1.5 text-[13px] font-bold rounded-[7px] transition-all cursor-pointer ${
                            discountMode === t.id
                              ? 'bg-gradient-to-r from-[#ff6400] to-[#f34c00] text-white shadow-sm'
                              : isDark ? 'text-[#c8d4e3] hover:text-white' : 'text-slate-700 hover:text-slate-900'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {discountMode !== 'none' && (
                    <div className="space-y-2">
                      <label className={`block text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                        {discountMode === 'percent' ? 'Discount (%)' : 'Discount amount'} <span className="text-[#ff7062]">*</span>
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-noto-bengali font-bold text-sm">
                          {discountMode === 'percent' ? '%' : currency}
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          placeholder={discountMode === 'percent' ? '15' : '40'}
                          value={discountValue}
                          onChange={(e) => handleDiscountValueChange(e.target.value)}
                          className={`w-full min-h-[43px] pl-9 pr-3 py-2.5 rounded-[9px] border text-[16px] md:text-[14px] font-bold focus:outline-none focus:border-[#ff741b] transition-colors ${
                            isDark ? 'bg-[#090f19] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                          }`}
                        />
                      </div>

                      {singleOldPrice && discountValue && (
                        <div className={`text-[19px] sm:text-[21px] font-bold tracking-tight flex items-center gap-1.5 pt-0.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                          <span className="font-noto-bengali">{currency}</span>{singleOldPrice}
                          <span className="text-slate-400 font-normal">&minus;</span>
                          <span>{discountMode === 'percent' ? `${discountValue}%` : `${currency}${discountValue}`}</span>
                          <span className="text-slate-400 font-normal">=</span>
                          <span className="text-[#20dcaa] font-noto-bengali">{currency}{singlePrice}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Emerald Cash Card */}
                  <div className={`p-3.5 sm:p-4 rounded-[11px] border space-y-3 ${
                    isDark
                      ? 'bg-gradient-to-br from-[#09242a] to-[#0c1d25] border-[#135653]'
                      : 'bg-[#F0FDF4] border-emerald-200'
                  }`}>
                    <div>
                      <p className={`text-xs font-semibold ${isDark ? 'text-[#dce6ed]' : 'text-slate-600'}`}>Selling price</p>
                      <strong className={`text-[28px] sm:text-[30px] font-black leading-tight block ${
                        isDark ? 'text-[#20dcaa]' : 'text-emerald-600'
                      }`}>
                        <span className="font-noto-bengali mr-1">{currency}</span>{singlePrice || '0'}
                      </strong>
                    </div>

                    {Number(singleOldPrice) > Number(singlePrice) && Number(singlePrice) > 0 && (
                      <div className={`grid grid-cols-2 gap-3 pt-2.5 border-t ${isDark ? 'border-[#135653]' : 'border-emerald-200'}`}>
                        <div>
                          <p className={`text-xs font-medium ${isDark ? 'text-[#dce6ed]' : 'text-slate-600'}`}>Customer saves</p>
                          <b className={`text-[18px] sm:text-[21px] font-extrabold ${isDark ? 'text-[#20dcaa]' : 'text-emerald-600'}`}>
                            <span className="font-noto-bengali mr-0.5">{currency}</span>
                            {(Number(singleOldPrice) - Number(singlePrice)).toFixed(0)}
                          </b>
                        </div>
                        <div>
                          <p className={`text-xs font-medium ${isDark ? 'text-[#dce6ed]' : 'text-slate-600'}`}>Regular price</p>
                          <s className={`text-[18px] sm:text-[21px] font-bold ${isDark ? 'text-[#9ab4c2]' : 'text-slate-400'}`}>
                            <span className="font-noto-bengali mr-0.5">{currency}</span>{singleOldPrice}
                          </s>
                        </div>
                      </div>
                    )}
                  </div>

                  <p className={`text-xs ${isDark ? 'text-[#aebdd0]' : 'text-slate-500'}`}>
                    Customers see the selling price on your menu.
                  </p>
                </div>
              ) : (
                /* MULTIPLE SIZES MODE */
                <div className="space-y-3.5">
                  {/* Bulk Discount Panel */}
                  <div className={`p-3.5 rounded-[13px] border space-y-2.5 md:space-y-0 md:flex md:items-center md:justify-between md:gap-3 ${
                    isDark ? 'bg-[#0a111c] border-[#2a394e]' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="flex items-center justify-between gap-2 md:order-1">
                      <b className={`text-[13px] font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                        Discount for all sizes
                      </b>
                      <button
                        type="button"
                        onClick={() => applyDiscountToAllPortions('none')}
                        className="md:hidden text-xs font-bold text-[#ff741b] cursor-pointer px-1.5 py-1"
                      >
                        Reset
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 md:flex md:items-center md:gap-2 md:flex-1 md:max-w-[300px] md:order-2">
                      <div className="relative flex-1">
                        <select
                          aria-label="Bulk discount type"
                          value={bulkDiscountMode}
                          onChange={(e) => setBulkDiscountMode(e.target.value)}
                          className={`w-full min-h-[43px] appearance-none pl-2.5 pr-7 rounded-[9px] border text-[13px] font-semibold cursor-pointer ${
                            isDark ? 'bg-[#111c2c] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-800'
                          }`}
                        >
                          <option value="percent">Percent (%)</option>
                          <option value="fixed">Flat ({currency})</option>
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>

                      <input
                        aria-label="Bulk discount amount"
                        type="number"
                        min="0"
                        inputMode="decimal"
                        placeholder="20"
                        value={bulkDiscountValue}
                        onChange={(e) => setBulkDiscountValue(e.target.value)}
                        className={`w-full md:w-24 min-h-[43px] px-3 py-2 rounded-[9px] border text-[16px] md:text-[14px] font-bold ${
                          isDark ? 'bg-[#111c2c] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-800'
                        }`}
                      />
                    </div>

                    <div className="flex items-center gap-2 md:order-3">
                      <button
                        type="button"
                        onClick={() => applyDiscountToAllPortions(bulkDiscountMode, bulkDiscountValue)}
                        className={`flex-1 md:flex-none min-h-[41px] px-4 rounded-[9px] border text-[13px] font-bold text-[#ff741b] cursor-pointer transition-colors ${
                          isDark ? 'bg-[#162131] border-[#35465d] hover:brightness-115' : 'bg-white border-orange-400 hover:bg-orange-50'
                        }`}
                      >
                        Apply to all
                      </button>
                      <button
                        type="button"
                        onClick={() => applyDiscountToAllPortions('none')}
                        className="hidden md:inline-flex min-h-[41px] px-3 items-center text-xs font-bold text-[#ff741b] cursor-pointer hover:opacity-80"
                      >
                        Reset
                      </button>
                    </div>
                  </div>

                  {/* Collapsible Size Accordion Cards */}
                  <div className="space-y-3">
                    {portions.map((portion, idx) => {
                      const isExpanded = openSizeIndex === idx;
                      const regNum = Number(portion.regularPrice || portion.price || 0);
                      const sellNum = Number(portion.price || portion.regularPrice || 0);
                      const saveAmt = Math.max(0, regNum - sellNum);

                      return (
                        <section
                          key={idx}
                          className={`p-3.5 rounded-[13px] border space-y-3 ${
                            isDark ? 'bg-[#0a111c] border-[#2a394e]' : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <b className={`text-[14px] font-bold whitespace-nowrap ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                Size {idx + 1}
                              </b>
                              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="radio"
                                  name="defSizeRadio"
                                  checked={defaultSizeIndex === idx}
                                  onChange={() => setDefaultSizeIndex(idx)}
                                  className="w-[17px] h-[17px] accent-[#ff6100] cursor-pointer"
                                />
                                <small className={`text-[12px] font-semibold whitespace-nowrap ${
                                  defaultSizeIndex === idx ? 'text-[#ff741b]' : isDark ? 'text-[#aebdd0]' : 'text-slate-600'
                                }`}>
                                  {defaultSizeIndex === idx ? 'Default size' : 'Set as default'}
                                </small>
                              </label>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {portions.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    removePortion(idx);
                                    setOpenSizeIndex(0);
                                  }}
                                  aria-label={`Delete size ${idx + 1}`}
                                  className="p-2 rounded-lg text-slate-400 hover:text-[#ff786b] cursor-pointer transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setOpenSizeIndex(isExpanded ? -1 : idx)}
                                aria-label={`Toggle size ${idx + 1}`}
                                className="p-2 rounded-lg text-[#ff741b] hover:bg-orange-500/10 cursor-pointer transition-colors"
                              >
                                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>

                          {!isExpanded ? (
                            <button
                              type="button"
                              onClick={() => setOpenSizeIndex(idx)}
                              className="w-full text-left text-[13px] font-bold text-[#ff741b] py-1 flex items-center justify-between cursor-pointer"
                            >
                              <span>{portion.name || `Edit size ${idx + 1}`} &middot; <span className="font-noto-bengali">{currency}</span>{sellNum}</span>
                              {saveAmt > 0 && <span className="text-[#20dcaa] text-xs">Save {currency}{saveAmt}</span>}
                            </button>
                          ) : (
                            <div className="space-y-3 pt-1">
                              <div className="grid grid-cols-2 gap-2.5">
                                <div>
                                  <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                                    Name (English) <span className="text-[#ff7062]">*</span>
                                  </label>
                                  <input
                                    type="text"
                                    placeholder="Half"
                                    value={portion.name}
                                    onChange={(e) => updatePortion(idx, 'name', e.target.value)}
                                    className={`w-full min-h-[43px] px-3 py-2 rounded-[9px] border text-[16px] md:text-[14px] font-medium focus:outline-none focus:border-[#ff741b] ${
                                      isDark ? 'bg-[#111c2c] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                                    }`}
                                  />
                                </div>
                                <div>
                                  <div className="flex items-center gap-1 mb-1">
                                    <label className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                                      Native name
                                    </label>
                                    <span className={`text-[10.5px] ${isDark ? 'text-[#aebdd0]' : 'text-slate-500'}`}>Optional</span>
                                  </div>
                                  <input
                                    type="text"
                                    placeholder="Local name"
                                    value={portion.nameNative || ''}
                                    onChange={(e) => updatePortion(idx, 'nameNative', e.target.value)}
                                    className={`w-full min-h-[43px] px-3 py-2 rounded-[9px] border text-[16px] md:text-[14px] font-medium font-noto-bengali focus:outline-none focus:border-[#ff741b] ${
                                      isDark ? 'bg-[#111c2c] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                                    }`}
                                  />
                                </div>
                              </div>

                              <div>
                                <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                                  Regular price <span className="text-[#ff7062]">*</span>
                                </label>
                                <div className="relative">
                                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-noto-bengali font-bold text-sm">{currency}</span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    inputMode="decimal"
                                    placeholder="180"
                                    value={portion.regularPrice || (portion.discountMode === 'none' ? portion.price : '')}
                                    onChange={(e) => updatePortion(idx, 'regularPrice', e.target.value)}
                                    className={`w-full min-h-[43px] pl-8 pr-3 py-2 rounded-[9px] border text-[16px] md:text-[14px] font-bold focus:outline-none focus:border-[#ff741b] ${
                                      isDark ? 'bg-[#111c2c] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                                    }`}
                                  />
                                </div>
                              </div>

                              <div className={`grid ${portion.discountMode !== 'none' ? 'grid-cols-2' : 'grid-cols-1'} gap-2.5`}>
                                <div>
                                  <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                                    Discount type
                                  </label>
                                  <div className="relative">
                                    <select
                                      value={portion.discountMode}
                                      onChange={(e) => updatePortion(idx, 'discountMode', e.target.value)}
                                      className={`w-full min-h-[43px] appearance-none pl-3 pr-8 rounded-[9px] border text-[14px] font-semibold cursor-pointer ${
                                        isDark ? 'bg-[#111c2c] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                                      }`}
                                    >
                                      <option value="none">None</option>
                                      <option value="percent">Percent</option>
                                      <option value="fixed">Flat ({currency})</option>
                                    </select>
                                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  </div>
                                </div>

                                {portion.discountMode !== 'none' && (
                                  <div>
                                    <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                                      {portion.discountMode === 'percent' ? 'Discount (%)' : 'Discount amount'} <span className="text-[#ff7062]">*</span>
                                    </label>
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      inputMode="decimal"
                                      placeholder="20"
                                      value={portion.discountValue}
                                      onChange={(e) => updatePortion(idx, 'discountValue', e.target.value)}
                                      className={`w-full min-h-[43px] px-3 py-2 rounded-[9px] border text-[16px] md:text-[14px] font-bold ${
                                        isDark ? 'bg-[#111c2c] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                                      }`}
                                    />
                                  </div>
                                )}
                              </div>

                              {/* Portion Selling Price Strip */}
                              <div className={`p-3 rounded-[10px] border flex items-center justify-between ${
                                isDark
                                  ? 'bg-gradient-to-br from-[#09242a] to-[#0c1d25] border-[#135653]'
                                  : 'bg-emerald-50 border-emerald-200'
                              }`}>
                                <div>
                                  <p className={`text-[11px] font-semibold ${isDark ? 'text-[#dce6ed]' : 'text-slate-600'}`}>Selling price</p>
                                  <b className={`text-base font-black ${isDark ? 'text-[#20dcaa]' : 'text-emerald-700'}`}>
                                    <span className="font-noto-bengali mr-0.5">{currency}</span>{portion.price || '0'}
                                  </b>
                                </div>
                                {saveAmt > 0 && (
                                  <b className={`text-xs sm:text-sm font-extrabold ${isDark ? 'text-[#20dcaa]' : 'text-emerald-700'}`}>
                                    Save <span className="font-noto-bengali">{currency}</span>{saveAmt}
                                  </b>
                                )}
                              </div>
                            </div>
                          )}
                        </section>
                      );
                    })}
                  </div>

                  {/* Full-width Dashed Add Size Button */}
                  <button
                    type="button"
                    onClick={addPortion}
                    className={`w-full min-h-[44px] py-2.5 rounded-[9px] border border-dashed font-bold text-[13px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      isDark
                        ? 'border-[#60718e] text-white hover:border-[#ff741b] hover:text-[#ff741b]'
                        : 'border-slate-300 text-slate-700 hover:border-orange-500 hover:text-orange-600'
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add size</span>
                  </button>

                  <p className={`text-xs ${isDark ? 'text-[#aebdd0]' : 'text-slate-500'}`}>
                    The default size appears first in your customer menu.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* STEP 3: EXTRA CHOICES (ADD-ONS)                          */}
          {/* ======================================================== */}
          {currentStep === 3 && (
            <div className="space-y-4">
              <div>
                <h3 className={`text-[19px] font-bold tracking-[-0.5px] ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  3. Extra choices
                </h3>
                <p className={`text-[13px] ${isDark ? 'text-[#aebdd0]' : 'text-slate-500'}`}>
                  Offer toppings, sides or drinks with this food.
                </p>
              </div>

              {/* Enable Extra Choices Panel */}
              <div
                onClick={() => setHasExtraChoices(!hasExtraChoices)}
                className={`p-3.5 rounded-[13px] border flex items-center justify-between cursor-pointer transition-colors ${
                  isDark ? 'bg-[#0a111c] border-[#2a394e]' : 'bg-white border-slate-200'
                }`}
              >
                <b className={`text-[13px] sm:text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Enable extra choices
                </b>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full min-h-[28px] px-2 py-1 text-[11px] font-extrabold text-white transition-all ${
                    hasExtraChoices ? 'bg-[#fa5a02]' : isDark ? 'bg-[#39475c]' : 'bg-slate-400'
                  }`}
                >
                  {hasExtraChoices ? (
                    <>
                      <span className="pl-1">ON</span>
                      <span className="w-[17px] h-[17px] rounded-full bg-white inline-block" />
                    </>
                  ) : (
                    <>
                      <span className="w-[17px] h-[17px] rounded-full bg-white inline-block" />
                      <span className="pr-1">OFF</span>
                    </>
                  )}
                </span>
              </div>

              {!hasExtraChoices ? (
                <p className={`text-[13px] ${isDark ? 'text-[#aebdd0]' : 'text-slate-500'}`}>
                  No extra choices will appear on the menu.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5 items-start">
                  {/* Left Column: Choose Portions + Selection Settings */}
                  <div className="space-y-3.5">
                    {hasDifferentSizes && portions.length > 0 && (
                      <div className={`p-3.5 rounded-[13px] border space-y-2.5 ${
                        isDark ? 'bg-[#0a111c] border-[#2a394e]' : 'bg-slate-50 border-slate-200'
                      }`}>
                        <b className={`text-[13px] block ${isDark ? 'text-white' : 'text-slate-900'}`}>
                          Choose portions
                        </b>
                        <div className="relative">
                          <select
                            id="choose-portions-extras"
                            value={selectedExtrasPortion}
                            onChange={(e) => setSelectedExtrasPortion(e.target.value)}
                            className={`w-full min-h-[43px] appearance-none pl-3 pr-8 rounded-[9px] border text-[14px] font-bold cursor-pointer focus:outline-none focus:border-[#ff741b] ${
                              isDark ? 'bg-[#111c2c] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                            }`}
                          >
                            <option value="none">All portions (Shared list)</option>
                            {portions.map((p, pIdx) => {
                              const pOpts = (p.addonsConfig?.extraOptions || []).filter(o => o.name.trim() !== '');
                              return (
                                <option key={pIdx} value={String(pIdx)}>
                                  {p.name || `Portion ${pIdx + 1}`}{pOpts.length > 0 ? ` (${pOpts.length} items)` : ''}
                                </option>
                              );
                            })}
                          </select>
                          <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {portions.map((p, pIdx) => {
                            const count = (p.addonsConfig?.extraOptions || []).filter(o => o.name.trim() !== '').length;
                            const isCurrent = String(pIdx) === selectedExtrasPortion;
                            return (
                              <button
                                key={pIdx}
                                type="button"
                                onClick={() => setSelectedExtrasPortion(String(pIdx))}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                                  isCurrent
                                    ? 'bg-[#ff6400] text-white border-[#ff6400]'
                                    : count > 0
                                    ? (isDark ? 'bg-emerald-950/50 text-emerald-300 border-emerald-800' : 'bg-emerald-50 text-emerald-700 border-emerald-200')
                                    : (isDark ? 'bg-[#111c2c] text-[#aebdd0] border-[#35465d]' : 'bg-white text-slate-600 border-slate-200')
                                }`}
                              >
                                {p.name || `Portion ${pIdx + 1}`}: {count} {count === 1 ? 'item' : 'items'}
                              </button>
                            );
                          })}
                        </div>

                        <p className={`text-xs leading-snug ${isDark ? 'text-[#aebdd0]' : 'text-slate-500'}`}>
                          All portions share the same list unless you customize a size.
                        </p>

                        {selectedExtrasPortion !== 'none' && (
                          <button
                            type="button"
                            onClick={() => setSelectedExtrasPortion('none')}
                            className={`px-3 py-1.5 rounded-[8px] border text-xs font-bold text-[#ff741b] cursor-pointer ${
                              isDark ? 'bg-[#162131] border-[#35465d]' : 'bg-white border-orange-300'
                            }`}
                          >
                            Use shared list
                          </button>
                        )}
                      </div>
                    )}

                    <h3 className={`text-[15px] font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      Selection settings
                    </h3>

                    <div>
                      <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                        Group name
                      </label>
                      <input
                        type="text"
                        placeholder="Extra Add-ons"
                        value={activeExtrasConfig.choiceGroupName}
                        onChange={(e) => updateActiveExtrasField('choiceGroupName', e.target.value)}
                        className={`w-full min-h-[43px] px-3 py-2.5 rounded-[9px] border text-[16px] md:text-[14px] font-medium focus:outline-none focus:border-[#ff741b] ${
                          isDark ? 'bg-[#090f19] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>

                    <div>
                      <b className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                        Customers can choose
                      </b>
                      <div className={`flex p-1 rounded-[10px] border gap-1 ${
                        isDark ? 'bg-[#192638] border-[#2a394e]' : 'bg-slate-100 border-slate-200'
                      }`}>
                        {[
                          { id: 'single', label: 'One option' },
                          { id: 'multiple', label: 'Multiple options' },
                          { id: 'included', label: 'Options Include' }
                        ].map(opt => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateActiveExtrasField('selectionType', opt.id)}
                            className={`flex-1 min-h-[37px] px-2 py-1 rounded-[7px] text-[12px] font-bold transition-all cursor-pointer ${
                              activeExtrasConfig.selectionType === opt.id
                                ? 'bg-gradient-to-r from-[#ff6400] to-[#f34c00] text-white shadow-sm'
                                : isDark ? 'text-[#c8d4e3] hover:text-white' : 'text-slate-700 hover:text-slate-900'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {activeExtrasConfig.selectionType === 'included' ? (
                      <div className={`p-3 rounded-[9px] border text-xs font-medium ${
                        isDark ? 'bg-orange-950/20 border-orange-900/50 text-orange-300' : 'bg-orange-50/80 border-orange-200 text-orange-800'
                      }`}>
                        All extra items will appear pre-selected and locked as included items on the customer menu.
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3 pt-1">
                        <b className={`text-[13px] font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                          Maximum selections
                        </b>
                        <div className="relative shrink-0">
                          <select
                            aria-label="Maximum selections"
                            value={activeExtrasConfig.maxSelections}
                            onChange={(e) => updateActiveExtrasField('maxSelections', Number(e.target.value))}
                            className={`min-h-[43px] min-w-[78px] appearance-none pl-3 pr-8 rounded-[9px] border text-[13px] font-bold cursor-pointer ${
                              isDark ? 'bg-[#090f19] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-800'
                            }`}
                          >
                            <option value={1}>1</option>
                            <option value={2}>2</option>
                            <option value={3}>3</option>
                            <option value={4}>4</option>
                            <option value={5}>5</option>
                            <option value={999}>Unlimited</option>
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right Column: Extra Items Cards */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className={`text-[15px] font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        Extra items
                      </h3>
                      <small className={`text-xs font-semibold ${isDark ? 'text-[#aebdd0]' : 'text-slate-500'}`}>
                        {(activeExtrasConfig.extraOptions || []).length} items
                      </small>
                    </div>

                    {(activeExtrasConfig.extraOptions || []).length === 0 ? (
                      <div className={`p-4 rounded-[13px] border text-center text-xs ${
                        isDark ? 'border-[#2a394e] text-[#aebdd0] bg-[#0a111c]' : 'border-slate-200 text-slate-500 bg-slate-50'
                      }`}>
                        No extra items added yet. Tap <strong>+ Add extra item</strong> below to add one.
                      </div>
                    ) : (
                      (activeExtrasConfig.extraOptions || []).map((opt, idx, arr) => (
                        <section
                          key={idx}
                          draggable
                          onDragStart={(e) => handleExtraDragStart(e, idx)}
                          onDragOver={(e) => handleExtraDragOver(e, idx)}
                          onDragEnd={handleExtraDragEnd}
                          className={`p-3.5 rounded-[13px] border space-y-2.5 transition-all ${
                            draggedOptionIdx === idx ? 'opacity-45 border-[#ff741b]' : ''
                          } ${
                            isDark ? 'bg-[#0a111c] border-[#2a394e]' : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <GripVertical className="w-4 h-4 text-slate-500 cursor-grab hidden md:block" />
                              <b className={`text-[13px] font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                Extra {idx + 1}
                              </b>
                            </div>

                            <div className="flex items-center gap-1">
                              {idx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => moveExtraOption(idx, -1)}
                                  aria-label="Move up"
                                  className="w-[34px] h-[34px] rounded-lg text-[#ff741b] hover:bg-orange-500/10 flex items-center justify-center font-bold cursor-pointer"
                                >
                                  ↑
                                </button>
                              )}
                              {idx < arr.length - 1 && (
                                <button
                                  type="button"
                                  onClick={() => moveExtraOption(idx, 1)}
                                  aria-label="Move down"
                                  className="w-[34px] h-[34px] rounded-lg text-[#ff741b] hover:bg-orange-500/10 flex items-center justify-center font-bold cursor-pointer"
                                >
                                  ↓
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => removeExtraOption(idx)}
                                aria-label={`Delete extra ${idx + 1}`}
                                className="w-[34px] h-[34px] rounded-lg text-[#bac8d9] hover:text-[#ff786b] flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 md:grid-cols-[1.25fr_1fr_0.8fr] gap-2.5">
                            <div className="col-span-2 md:col-span-1">
                              <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                                Name (English) <span className="text-[#ff7062]">*</span>
                              </label>
                              <input
                                type="text"
                                placeholder="Extra name"
                                value={opt.name}
                                onChange={(e) => updateExtraOption(idx, 'name', e.target.value)}
                                className={`w-full min-h-[43px] px-3 py-2 rounded-[9px] border text-[16px] md:text-[14px] font-medium focus:outline-none focus:border-[#ff741b] ${
                                  isDark ? 'bg-[#111c2c] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                                }`}
                              />
                            </div>

                            <div>
                              <div className="flex items-center gap-1 mb-1">
                                <label className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                                  Native name
                                </label>
                                <span className={`text-[10.5px] ${isDark ? 'text-[#aebdd0]' : 'text-slate-500'}`}>Optional</span>
                              </div>
                              <input
                                type="text"
                                placeholder="Local name"
                                value={opt.nameNative || ''}
                                onChange={(e) => updateExtraOption(idx, 'nameNative', e.target.value)}
                                className={`w-full min-h-[43px] px-3 py-2 rounded-[9px] border text-[16px] md:text-[14px] font-medium font-noto-bengali focus:outline-none focus:border-[#ff741b] ${
                                  isDark ? 'bg-[#111c2c] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                                }`}
                              />
                            </div>

                            <div>
                              <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                                Extra price ({currency}) <span className="text-[#ff7062]">*</span>
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                inputMode="decimal"
                                placeholder="30"
                                value={opt.price}
                                onChange={(e) => updateExtraOption(idx, 'price', e.target.value)}
                                className={`w-full min-h-[43px] px-3 py-2 rounded-[9px] border text-[16px] md:text-[14px] font-bold focus:outline-none focus:border-[#ff741b] ${
                                  isDark ? 'bg-[#111c2c] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                                }`}
                              />
                            </div>
                          </div>
                        </section>
                      ))
                    )}

                    <button
                      type="button"
                      onClick={addExtraOption}
                      className={`w-full min-h-[44px] py-2.5 rounded-[9px] border border-dashed font-bold text-[13px] text-[#ff741b] flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        isDark ? 'border-[#60718e] hover:border-[#ff741b]' : 'border-orange-300 hover:bg-orange-50'
                      }`}
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add extra item</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* STEP 4: PREVIEW & REVIEW                                 */}
          {/* ======================================================== */}
          {currentStep === 4 && (() => {
            const previewBasePrice = hasDifferentSizes
              ? Number(portions[previewSelectedPortion]?.price || 0)
              : Number(singlePrice || 0);

            const isPreviewPortionWise = Boolean(
              hasExtraChoices &&
              hasDifferentSizes &&
              selectedExtrasPortion !== 'none' &&
              portions.some(p => (p.addonsConfig?.extraOptions || []).some(o => o.name.trim() !== ''))
            );
            const previewExtrasCfg = isPreviewPortionWise
              ? (portions[previewSelectedPortion]?.addonsConfig || createDefaultPortionAddonsConfig(portions[previewSelectedPortion]?.name))
              : { choiceGroupName, selectionType, maxSelections, extraOptions };
            const previewExtrasList = (previewExtrasCfg.extraOptions || []).filter(o => o.name.trim() !== '');

            const isPreviewIncluded = previewExtrasCfg.selectionType === 'included';
            const previewAddonsTotal = isPreviewIncluded
              ? previewExtrasList.reduce((sum, opt) => sum + Number(opt?.price || 0), 0)
              : previewSelectedAddons.reduce((sum, idx) => sum + Number(previewExtrasList[idx]?.price || 0), 0);

            const previewTotalPrice = previewBasePrice + previewAddonsTotal;

            const togglePreviewAddon = (idx) => {
              if (isPreviewIncluded) return;
              setPreviewSelectedAddons(prev => {
                if (prev.includes(idx)) return prev.filter(i => i !== idx);
                if (previewExtrasCfg.selectionType === 'single') return [idx];
                if (previewExtrasCfg.maxSelections > 0 && prev.length >= Number(previewExtrasCfg.maxSelections)) return prev;
                return [...prev, idx];
              });
            };

            const isBn = previewLang === 'bn';

            // Fully localized customer menu variables matching frontend
            const displayTitle = isBn
              ? (foodNameNative.trim() || translateFoodTitle(foodName, 'bn'))
              : (foodName || 'Food Item');

            const displayCategory = isBn
              ? `${translateCategoryName(category, 'bn')}${subcategory ? ` • ${translateSubcategoryName(subcategory, 'bn')}` : ''}`
              : `${category}${subcategory ? ` • ${subcategory}` : ''}`;

            const displayDescription = isBn
              ? (descriptionNative.trim() || translateFoodDescription(description, 'bn'))
              : (description || 'Prepared fresh with premium quality ingredients.');

            const displayBadge = isBn && badgeTag && badgeTag !== 'No badge'
              ? formatBadgeText(badgeTag, 'bn')
              : badgeTag;

            return (
              <div className="space-y-6">
                <div>
                  <h3 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    Review your food item
                  </h3>
                  <p className={`text-xs font-normal ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Check the customer view before saving.
                  </p>
                </div>

                {/* 2-Column Layout: Customer Preview on Left (Size Increased) & Item Summary on Right */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
                  
                  {/* LEFT COLUMN: Customer Preview Section (Size Increased & Authentic Live Experience) */}
                  <div className="lg:col-span-6 space-y-3.5">
                    <div className="flex items-center justify-between">
                      <span className={`text-sm font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        Customer preview
                      </span>

                      {/* Language Switch Pills */}
                      <div className="flex items-center p-0.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                        <button
                          type="button"
                          onClick={() => setPreviewLang('en')}
                          className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                            previewLang === 'en'
                              ? 'bg-orange-600 text-white shadow-sm'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          English
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewLang('bn')}
                          className={`px-3 py-1 rounded-full text-xs font-semibold font-noto-bengali transition-all cursor-pointer ${
                            previewLang === 'bn'
                              ? 'bg-orange-600 text-white shadow-sm'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {nativeLang.nativeName || 'বাংলা'}
                        </button>
                      </div>
                    </div>

                    {/* Dark Mobile Device Frame - Enhanced Width & Authentic Frontend Layout */}
                    <div className="bg-[#080B11] text-white rounded-2xl p-4 sm:p-5 border border-slate-800/90 shadow-2xl space-y-4">
                      {/* Phone Menu Header with Verified Tick Icon */}
                      <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-md bg-orange-600 flex items-center justify-center text-white shadow-sm">
                            <Utensils className="w-3.5 h-3.5" />
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold tracking-tight">PhoneMenu</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 text-slate-400">
                          <Search className="w-4 h-4 cursor-pointer hover:text-white transition-colors" />
                          <Menu className="w-4 h-4 cursor-pointer hover:text-white transition-colors" />
                        </div>
                      </div>

                      {/* Food Image Card - Expanded Height */}
                      <div className="relative rounded-xl overflow-hidden bg-slate-900 h-44 sm:h-48 flex items-center justify-center border border-slate-800/60 shadow-inner">
                        {imagePreview || foodImage ? (
                          <img
                            src={imagePreview || foodImage}
                            alt={foodName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Utensils className="w-12 h-12 text-slate-600" />
                        )}

                        {badgeTag && badgeTag !== 'No badge' && (
                          <div className={`absolute top-2.5 left-2.5 px-2.5 py-1 rounded-md bg-black/75 backdrop-blur-md border border-amber-500/50 text-amber-400 text-[10px] font-bold flex items-center gap-1 shadow-lg ${
                            isBn ? 'font-noto-bengali' : ''
                          }`}>
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                            <span>{displayBadge.toUpperCase()}</span>
                          </div>
                        )}
                      </div>

                      {/* Food Title & Description - Fully Localized */}
                      <div className="space-y-1">
                        <h4 className={`text-base font-bold text-white leading-snug ${isBn ? 'font-noto-bengali' : ''}`}>
                          {displayTitle}
                        </h4>
                        <span className={`text-xs font-semibold text-orange-400 block ${isBn ? 'font-noto-bengali' : ''}`}>
                          {displayCategory}
                        </span>
                        <p className={`text-xs font-normal text-slate-300 pt-0.5 line-clamp-3 leading-relaxed ${isBn ? 'font-noto-bengali' : ''}`}>
                          {displayDescription}
                        </p>
                      </div>

                      {/* Portion Interactive Selector - Fully Localized in Bengali */}
                      {hasDifferentSizes && (
                        <div className="space-y-2 pt-2.5 border-t border-slate-800/80">
                          <span className={`text-xs font-bold uppercase tracking-wider text-orange-400 block ${isBn ? 'font-noto-bengali' : ''}`}>
                            {isBn ? 'পরিমাণ সাইজ' : 'PORTION'}
                          </span>
                          <div className="space-y-1.5">
                            {portions.map((p, i) => {
                              const isSelected = previewSelectedPortion === i;
                              const pName = isBn
                                ? (p.nameNative?.trim() || translatePortionName(p.name, 'bn'))
                                : (p.name || `Portion ${i+1}`);
                              const formattedPrice = isBn ? toBengaliDigits(p.price) : p.price;
                              const formattedOldPrice = isBn ? toBengaliDigits(p.regularPrice) : p.regularPrice;

                              return (
                                <div
                                  key={i}
                                  onClick={() => {
                                    setPreviewSelectedPortion(i);
                                    setPreviewSelectedAddons([]);
                                  }}
                                  className={`p-2.5 rounded-lg border flex items-center justify-between text-xs cursor-pointer transition-colors ${
                                    isSelected
                                      ? 'bg-orange-950/30 border-orange-500/70 font-semibold'
                                      : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5">
                                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                                      isSelected ? 'border-orange-500' : 'border-slate-600'
                                    }`}>
                                      {isSelected && <div className="w-2 h-2 rounded-full bg-orange-500" />}
                                    </div>
                                    <span className={isBn ? 'font-noto-bengali font-semibold' : ''}>{pName}</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className={`text-white font-bold flex items-center ${isBn ? 'font-noto-bengali' : ''}`}>
                                      <span className="font-noto-bengali font-bold mr-0.5">{currency}</span>
                                      {formattedPrice}
                                    </span>
                                    {Number(p.regularPrice) > Number(p.price) && (
                                      <span className={`line-through text-slate-500 text-[11px] flex items-center ${isBn ? 'font-noto-bengali' : ''}`}>
                                        <span className="font-noto-bengali font-normal mr-0.5">{currency}</span>
                                        {formattedOldPrice}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Extras Interactive Selector - Fully Localized in Bengali */}
                      {hasExtraChoices && previewExtrasList.length > 0 && (
                        <div className="space-y-2 pt-2.5 border-t border-slate-800/80">
                          <span className={`text-xs font-bold uppercase tracking-wider text-orange-400 block ${isBn ? 'font-noto-bengali' : ''}`}>
                            {isBn ? 'অতিরিক্ত আইটেম (অ্যাড-অন)' : (previewExtrasCfg.choiceGroupName || 'EXTRAS')}
                          </span>
                          <div className="space-y-1.5">
                            {previewExtrasList.map((opt, i) => {
                              const isChecked = isPreviewIncluded || previewSelectedAddons.includes(i);
                              const optName = isBn
                                ? (opt.nameNative?.trim() || translateAddonName(opt.name, 'bn'))
                                : (opt.name || `Extra ${i+1}`);
                              const formattedPrice = isBn ? toBengaliDigits(opt.price) : opt.price;

                              return (
                                <div
                                  key={i}
                                  onClick={() => togglePreviewAddon(i)}
                                  className={`p-2.5 rounded-lg border flex items-center justify-between text-xs transition-colors ${
                                    isPreviewIncluded ? 'cursor-default' : 'cursor-pointer'
                                  } ${
                                    isChecked
                                      ? 'bg-orange-950/30 border-orange-500/70 font-semibold'
                                      : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5">
                                    <div className={`w-4 h-4 rounded border flex items-center justify-center ${
                                      isChecked ? 'border-orange-500 bg-orange-500 text-white' : 'border-slate-600'
                                    }`}>
                                      {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                                    </div>
                                    <span className={isBn ? 'font-noto-bengali font-medium' : ''}>{optName}</span>
                                  </div>
                                  <span className={`text-slate-200 font-bold flex items-center ${isBn ? 'font-noto-bengali' : ''}`}>
                                    {isPreviewIncluded && Number(opt.price || 0) === 0 ? (
                                      <span className="text-[11px] text-emerald-400 font-bold">
                                        {isBn ? 'অন্তর্ভুক্ত' : 'Included'}
                                      </span>
                                    ) : (
                                      <>
                                        +<span className="font-noto-bengali font-bold mr-0.5">{currency}</span>
                                        {formattedPrice}
                                      </>
                                    )}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Total Settlement Bar */}
                      <div className="pt-3 border-t border-slate-800 flex items-center justify-between font-bold">
                        <span className={`text-xs text-slate-300 ${isBn ? 'font-noto-bengali font-semibold' : ''}`}>
                          {isBn ? 'আইটেমের মোট মূল্য' : 'Total'}
                        </span>
                        <span className={`text-xl text-amber-400 font-black flex items-center ${isBn ? 'font-noto-bengali' : ''}`}>
                          <span className="font-noto-bengali font-black mr-1">{currency}</span>
                          {isBn ? toBengaliDigits(previewTotalPrice) : previewTotalPrice}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* RIGHT COLUMN: Item Summary Cards (High-Contrast Professional Typography) */}
                  <div className="lg:col-span-6 space-y-4">
                    <span className={`text-sm font-bold tracking-tight block ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      Item summary
                    </span>

                    {/* Card 1: Food Details */}
                    <div className={`rounded-xl border overflow-hidden ${
                      isDark ? 'bg-[#0B0F19] border-slate-700' : 'bg-white border-slate-200'
                    }`}>
                      <div className={`px-4 py-2.5 border-b flex items-center justify-between ${
                        isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'
                      }`}>
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-orange-600" />
                          <h4 className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                            Food details
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => setCurrentStep(1)}
                          className="text-xs font-semibold text-orange-600 hover:text-orange-500 flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                      </div>

                      <div className="p-4 space-y-3 text-xs">
                        {/* High-Contrast Clear Labels */}
                        <div className="grid grid-cols-12 gap-2">
                          <span className={`col-span-4 font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                            Name
                          </span>
                          <span className={`col-span-8 font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                            {foodName || '—'}
                          </span>
                        </div>
                        <div className="grid grid-cols-12 gap-2">
                          <span className={`col-span-4 font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                            Category
                          </span>
                          <span className={`col-span-8 font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                            {category} {subcategory ? `• ${subcategory}` : ''}
                          </span>
                        </div>
                        <div className="grid grid-cols-12 gap-2">
                          <span className={`col-span-4 font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                            Food description
                          </span>
                          <span className={`col-span-8 font-normal leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                            {description || '—'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Card 2: Sizes & Pricing */}
                    <div className={`rounded-xl border overflow-hidden ${
                      isDark ? 'bg-[#0B0F19] border-slate-700' : 'bg-white border-slate-200'
                    }`}>
                      <div className={`px-4 py-2.5 border-b flex items-center justify-between ${
                        isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'
                      }`}>
                        <div className="flex items-center gap-2">
                          <Tag className="w-4 h-4 text-orange-600" />
                          <h4 className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                            Sizes & pricing
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => setCurrentStep(2)}
                          className="text-xs font-semibold text-orange-600 hover:text-orange-500 flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                      </div>

                      <div className="p-4 space-y-2.5 text-xs">
                        {!hasDifferentSizes ? (
                          <div className="grid grid-cols-12 gap-2 items-center">
                            <span className={`col-span-4 font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                              Single Price
                            </span>
                            <div className="col-span-8 flex items-center gap-2.5">
                              <span className={`font-bold text-sm flex items-center ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                <span className={`font-noto-bengali font-bold text-sm sm:text-base inline-block align-baseline mr-0.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                  {currency}
                                </span>
                                {singlePrice}
                              </span>
                              {singleOldPrice && (
                                <span className="line-through text-slate-400 font-semibold text-xs flex items-center">
                                  <span className="font-noto-bengali font-semibold text-xs inline-block align-baseline mr-0.5 text-slate-400">
                                    {currency}
                                  </span>
                                  {singleOldPrice}
                                </span>
                              )}
                            </div>
                          </div>
                        ) : (
                          portions.map((p, i) => (
                            <div key={i} className="flex items-center justify-between py-1 border-b last:border-b-0 border-slate-100 dark:border-slate-800/80">
                              <div className="flex items-center gap-2">
                                <span className={`font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                                  {p.name || `Size ${i+1}`}
                                </span>
                                {defaultSizeIndex === i && (
                                  <span className="bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-400 border border-orange-200/60 px-2 py-0.5 rounded text-[10px] font-bold">
                                    Default
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <span className={`font-bold text-sm flex items-center ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                  <span className={`font-noto-bengali font-bold text-sm sm:text-base inline-block align-baseline mr-0.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                    {currency}
                                  </span>
                                  {p.price}
                                </span>
                                {Number(p.regularPrice) > Number(p.price) && (
                                  <span className="line-through text-slate-400 text-xs flex items-center">
                                    <span className="font-noto-bengali font-semibold text-xs inline-block align-baseline mr-0.5 text-slate-400">
                                      {currency}
                                    </span>
                                    {p.regularPrice}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Card 3: Extra Choices */}
                    <div className={`rounded-xl border overflow-hidden ${
                      isDark ? 'bg-[#0B0F19] border-slate-700' : 'bg-white border-slate-200'
                    }`}>
                      <div className={`px-4 py-2.5 border-b flex items-center justify-between ${
                        isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'
                      }`}>
                        <div className="flex items-center gap-2">
                          <SlidersHorizontal className="w-4 h-4 text-orange-600" />
                          <h4 className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                            Extra choices
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => setCurrentStep(3)}
                          className="text-xs font-semibold text-orange-600 hover:text-orange-500 flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                      </div>

                      <div className="p-4 space-y-3 text-xs">
                        {!hasExtraChoices ? (
                          <span className={`font-normal ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            No extras configured for this item.
                          </span>
                        ) : isPreviewPortionWise ? (
                          <div className="space-y-3">
                            {portions.map((p, pIdx) => {
                              const pCfg = p.addonsConfig || {};
                              const pOpts = (pCfg.extraOptions || []).filter(o => o.name.trim() !== '');
                              return (
                                <div key={pIdx} className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-orange-600">{p.name || `Portion ${pIdx + 1}`}</span>
                                    <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                      {pCfg.choiceGroupName || 'Extra Add-ons'} · {pCfg.selectionType === 'included' ? 'Options Include' : pCfg.selectionType === 'single' ? 'One' : `Max ${pCfg.maxSelections || 3}`}
                                    </span>
                                  </div>
                                  {pOpts.length === 0 ? (
                                    <div className={`text-[11px] ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>No extras for this portion</div>
                                  ) : (
                                    pOpts.map((opt, oi) => (
                                      <div key={oi} className="flex items-center justify-between text-xs">
                                        <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>{opt.name}</span>
                                        <span className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>+{currency}{opt.price || 0}</span>
                                      </div>
                                    ))
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <>
                            <div className="grid grid-cols-12 gap-2">
                              <span className={`col-span-4 font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                                Group
                              </span>
                              <span className={`col-span-8 font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                {choiceGroupName}
                              </span>
                            </div>
                            <div className="grid grid-cols-12 gap-2">
                              <span className={`col-span-4 font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                                Selection
                              </span>
                              <span className={`col-span-8 font-normal ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                                {selectionType === 'included' ? 'Options Include • All locked' : selectionType === 'multiple' ? 'Choose multiple • Optional' : 'Choose one'}
                              </span>
                            </div>
                            <div className="grid grid-cols-12 gap-2">
                              <span className={`col-span-4 font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                                Maximum
                              </span>
                              <span className={`col-span-8 font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                {maxSelections}
                              </span>
                            </div>
                            <div className="pt-2 space-y-1.5 border-t border-slate-200 dark:border-slate-800">
                              {extraOptions.map((opt, i) => (
                                <div key={i} className="flex items-center justify-between">
                                  <span className={`font-medium ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                                    {opt.name}
                                  </span>
                                  <span className={`font-bold text-xs sm:text-sm flex items-center ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                    +<span className={`font-noto-bengali font-bold text-xs sm:text-sm inline-block align-baseline mr-0.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                      {currency}
                                    </span>
                                    {opt.price}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <Info className="w-4 h-4 text-orange-500 shrink-0" />
                      <span className="font-normal">Preview selections do not change your saved defaults.</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Sticky App Footer Controls */}
        <div className={`px-4 md:px-6 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] md:py-4 border-t flex items-center justify-between gap-2.5 shrink-0 ${
          isDark ? 'bg-[#0a111c] border-[#2a394e]' : 'bg-white border-slate-200'
        }`}>
          {currentStep > 1 ? (
            <button
              type="button"
              onClick={() => setCurrentStep(prev => prev - 1)}
              className={`min-h-[46px] px-4 md:px-5 rounded-[9px] border text-[13px] font-bold flex items-center justify-center gap-1.5 active:scale-98 transition-all cursor-pointer ${
                isDark
                  ? 'bg-gradient-to-br from-[#1b293b] to-[#162131] border-[#35465d] text-white hover:brightness-115'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                resetForm();
                onClose();
              }}
              className={`min-h-[46px] px-4 md:px-5 rounded-[9px] border text-[13px] font-bold flex items-center justify-center active:scale-98 transition-all cursor-pointer ${
                isDark
                  ? 'bg-gradient-to-br from-[#1b293b] to-[#162131] border-[#35465d] text-white hover:brightness-115'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Cancel
            </button>
          )}

          <div className="flex items-center gap-2.5 flex-1 md:flex-none justify-end">
            {editingFood && currentStep < 4 && (
              <button
                type="button"
                disabled={isOptimizingImage || !canProceedStep1}
                onClick={handleFinalSave}
                className={`min-h-[46px] px-4 md:px-5 rounded-[9px] font-bold text-[13px] flex items-center justify-center gap-1.5 active:scale-98 transition-all cursor-pointer shadow-sm ${
                  isOptimizingImage || !canProceedStep1
                    ? 'bg-emerald-600/50 text-white/70 cursor-not-allowed'
                    : 'bg-gradient-to-r from-[#009b71] to-[#008863] hover:brightness-110 text-white'
                }`}
              >
                {isOptimizingImage ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="hidden sm:inline">Uploading...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span className="hidden sm:inline">Update Food Item</span>
                    <span className="sm:hidden">Update</span>
                  </>
                )}
              </button>
            )}

            {currentStep < 4 ? (
              <button
                type="button"
                disabled={isOptimizingImage || (currentStep === 1 ? !canProceedStep1 : !canProceedStep2)}
                onClick={() => setCurrentStep(prev => prev + 1)}
                className={`min-h-[46px] min-w-[42%] md:min-w-[160px] px-5 rounded-[9px] font-bold text-[13px] flex items-center justify-center gap-1.5 active:scale-98 transition-all cursor-pointer ${
                  !isOptimizingImage && (currentStep === 1 ? canProceedStep1 : canProceedStep2)
                    ? 'bg-gradient-to-r from-[#ff6400] to-[#f34c00] hover:brightness-110 text-white shadow-sm'
                    : isDark
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                {isOptimizingImage && currentStep === 1 ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <span>Continue</span>
                    <ChevronRight className="w-4 h-4" />
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                disabled={isOptimizingImage}
                onClick={handleFinalSave}
                className="min-h-[46px] min-w-[46%] md:min-w-[175px] px-5 rounded-[9px] bg-gradient-to-r from-[#009b71] to-[#008863] hover:brightness-110 text-white font-bold text-[13px] flex items-center justify-center gap-2 active:scale-98 cursor-pointer transition-all shadow-sm"
              >
                <Check className="w-4 h-4 stroke-[2.8]" />
                <span>{editingFood ? 'Save changes' : 'Publish Food Item'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
