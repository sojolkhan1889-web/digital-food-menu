import React from 'react';
import {
  X,
  Upload,
  Check,
  ChevronRight,
  ChevronLeft,
  Trash2,
  Plus,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Loader2,
  Image as ImageIcon
} from 'lucide-react';

export function MobileWizardHeaderAndStepper({
  isDark,
  editingFood,
  currentStep,
  setCurrentStep,
  canProceedStep1,
  canProceedStep2,
  resetForm,
  onClose
}) {
  return (
    <>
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
                  className={`h-[2px] w-[52%] sm:w-[55%] absolute top-[13px] left-[74%] sm:left-[73%] transition-colors ${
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
    </>
  );
}

export function MobileWizardFooter({
  isDark,
  editingFood,
  currentStep,
  setCurrentStep,
  isOptimizingImage,
  isSaving = false,
  canProceedStep1,
  canProceedStep2,
  resetForm,
  onClose,
  handleFinalSave
}) {
  return (
    <div className={`px-4 md:px-6 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))] md:py-3.5 border-t flex items-center justify-between gap-2.5 shrink-0 ${
      isDark ? 'bg-[#0a111c] border-[#2a394e]' : 'bg-white border-slate-200'
    }`}>
      {currentStep > 1 ? (
        <button
          type="button"
          onClick={() => setCurrentStep(prev => prev - 1)}
          className={`h-[38px] min-h-[38px] px-4 md:px-5 rounded-[9px] border text-[13px] font-bold inline-flex items-center justify-center text-center gap-1.5 active:scale-98 transition-all cursor-pointer ${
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
          className={`h-[38px] min-h-[38px] px-4 md:px-5 rounded-[9px] border text-[13px] font-bold inline-flex items-center justify-center text-center active:scale-98 transition-all cursor-pointer ${
            isDark
              ? 'bg-gradient-to-br from-[#1b293b] to-[#162131] border-[#35465d] text-white hover:brightness-115'
              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
          }`}
        >
          Cancel
        </button>
      )}

      <div className="flex items-center gap-2 flex-1 md:flex-none justify-end">
        {editingFood && currentStep < 4 && (
          <button
            type="button"
            disabled={isOptimizingImage || isSaving || !canProceedStep1}
            onClick={handleFinalSave}
            className={`h-[38px] min-h-[38px] px-4 md:px-5 rounded-[9px] font-bold text-[13px] inline-flex items-center justify-center text-center gap-1.5 active:scale-98 transition-all cursor-pointer shadow-sm ${
              isOptimizingImage || isSaving || !canProceedStep1
                ? 'bg-emerald-600/50 text-white/70 cursor-not-allowed'
                : 'bg-gradient-to-r from-[#009b71] to-[#008863] hover:brightness-110 text-white'
            }`}
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : isOptimizingImage ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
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
            className={`h-[38px] min-h-[38px] min-w-[38%] md:min-w-[150px] px-4 rounded-[9px] font-bold text-[13px] inline-flex items-center justify-center text-center gap-1.5 active:scale-98 transition-all cursor-pointer ${
              !isOptimizingImage && (currentStep === 1 ? canProceedStep1 : canProceedStep2)
                ? 'bg-gradient-to-r from-[#ff6400] to-[#f34c00] hover:brightness-110 text-white shadow-sm'
                : isDark
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            {isOptimizingImage && currentStep === 1 ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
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
            disabled={isOptimizingImage || isSaving}
            onClick={handleFinalSave}
            className="h-[38px] min-h-[38px] min-w-[44%] md:min-w-[170px] px-4 rounded-[9px] bg-gradient-to-r from-[#009b71] to-[#008863] hover:brightness-110 disabled:opacity-60 text-white font-bold text-[13px] inline-flex items-center justify-center text-center gap-1.5 active:scale-98 cursor-pointer transition-all shadow-sm"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4 stroke-[2.8]" />
                <span>{editingFood ? 'Save changes' : 'Publish Food Item'}</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

export default function AddFoodWizardMobile({
  isDark,
  currentStep,
  onRequestDelete,
  // Step 1
  foodName,
  setFoodName,
  foodNameNative,
  setFoodNameNative,
  category,
  setCategory,
  uniqueCategories,
  subcategory,
  setSubcategory,
  description,
  setDescription,
  descriptionNative,
  setDescriptionNative,
  badgeTag,
  setBadgeTag,
  imagePreview,
  setImagePreview,
  setFoodImage,
  setImageMeta,
  isOptimizingImage,
  handleImageDrop,
  handleImageFileChange,
  showGuidelines,
  setShowGuidelines,
  // Step 2
  currency,
  setCurrency,
  hasDifferentSizes,
  setHasDifferentSizes,
  singlePrice,
  singleOldPrice,
  discountMode,
  discountValue,
  handleRegularPriceChange,
  handleDiscountModeChange,
  handleDiscountValueChange,
  bulkDiscountMode,
  setBulkDiscountMode,
  bulkDiscountValue,
  setBulkDiscountValue,
  applyDiscountToAllPortions,
  portions,
  defaultSizeIndex,
  setDefaultSizeIndex,
  openSizeIndex,
  setOpenSizeIndex,
  addPortion,
  updatePortion,
  removePortion,
  // Step 3
  hasExtraChoices,
  setHasExtraChoices,
  selectedExtrasPortion,
  setSelectedExtrasPortion,
  activeExtrasConfig,
  updateActiveExtrasField,
  addExtraOption,
  updateExtraOption,
  removeExtraOption,
  moveExtraOption,
  draggedOptionIdx,
  handleExtraDragStart,
  handleExtraDragOver,
  handleExtraDragEnd
}) {
  return (
    <>
          {/* STEP 1: FOOD DETAILS */}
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
                {/* Photo Upload Block — Top on Mobile, Right Column on Tablet */}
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
                          onClick={() =>
                            onRequestDelete('Remove this food photo?', () => {
                              setImagePreview('');
                              setFoodImage('');
                              setImageMeta(null);
                            })
                          }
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

                {/* Form Fields Block (No example placeholder texts, 16px inputs & selects) */}
                <div className="md:col-start-1 md:row-start-1 space-y-3 md:space-y-4">
                  <div>
                    <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                      Food name (English) <span className="text-[#ff7062]">*</span>
                    </label>
                    <input
                      type="text"
                      value={foodName}
                      onChange={(e) => setFoodName(e.target.value)}
                      className={`w-full min-h-[43px] px-3 py-2.5 rounded-[9px] border text-[16px] font-medium focus:outline-none focus:border-[#ff741b] transition-colors ${
                        isDark ? 'bg-[#090f19] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                        Food name (Native language)
                      </label>
                      <span className={`text-[11px] font-medium ${isDark ? 'text-[#aebdd0]' : 'text-slate-500'}`}>Optional</span>
                    </div>
                    <input
                      type="text"
                      value={foodNameNative}
                      onChange={(e) => setFoodNameNative(e.target.value)}
                      className={`w-full min-h-[43px] px-3 py-2.5 rounded-[9px] border text-[16px] font-medium font-noto-bengali focus:outline-none focus:border-[#ff741b] transition-colors ${
                        isDark ? 'bg-[#090f19] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>

                  {/* Category & Subcategory Side-by-Side */}
                  <div className="grid grid-cols-2 gap-2.5 md:gap-3">
                    <div>
                      <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                        Category <span className="text-[#ff7062]">*</span>
                      </label>
                      <div className="relative">
                        <select
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          className={`w-full min-h-[45px] appearance-none pl-3 pr-8 rounded-[9px] border text-[16px] font-semibold focus:outline-none focus:border-[#ff741b] cursor-pointer ${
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
                        value={subcategory}
                        onChange={(e) => setSubcategory(e.target.value)}
                        className={`w-full min-h-[45px] px-3 py-2.5 rounded-[9px] border text-[16px] font-medium focus:outline-none focus:border-[#ff741b] transition-colors ${
                          isDark ? 'bg-[#090f19] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                      Food description (English)
                    </label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-[9px] border text-[16px] font-normal focus:outline-none focus:border-[#ff741b] resize-y ${
                        isDark ? 'bg-[#090f19] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                        Food description (Native language)
                      </label>
                      <span className={`text-[11px] font-normal ${isDark ? 'text-[#aebdd0]' : 'text-slate-500'}`}>Optional</span>
                    </div>
                    <textarea
                      rows={2}
                      value={descriptionNative}
                      onChange={(e) => setDescriptionNative(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-[9px] border text-[16px] font-normal font-noto-bengali focus:outline-none focus:border-[#ff741b] resize-y ${
                        isDark ? 'bg-[#090f19] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>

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
                        className={`w-full min-h-[45px] appearance-none pl-3 pr-9 rounded-[9px] border text-[16px] font-semibold focus:outline-none focus:border-[#ff741b] cursor-pointer ${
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

          {/* STEP 2: SIZE & PRICE (Aligned Title + Currency, No Subtitle, Exact Font Sizes) */}
          {currentStep === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2.5">
                <h3 className={`text-[19px] leading-none font-bold tracking-[-0.5px] ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  2. Size &amp; price
                </h3>

                <div className="relative shrink-0">
                  <select
                    aria-label="Currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className={`min-h-[45px] appearance-none pl-3.5 pr-9 rounded-[9px] border text-[16px] font-semibold font-noto-bengali cursor-pointer focus:outline-none focus:border-[#ff741b] ${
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
                  <ChevronDown className="w-4 h-4 text-slate-300 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Mode Switcher */}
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

              {!hasDifferentSizes ? (
                <div className="max-w-[640px] mx-auto w-full space-y-3.5">
                  <div>
                    <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                      Regular price (MRP) <span className="text-[#ff7062]">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-noto-bengali font-bold text-base">
                        {currency}
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        value={singleOldPrice || (discountMode === 'none' ? singlePrice : '')}
                        onChange={(e) => handleRegularPriceChange(e.target.value)}
                        className={`w-full min-h-[43px] pl-9 pr-3 py-2.5 rounded-[9px] border text-[16px] font-bold focus:outline-none focus:border-[#ff741b] transition-colors ${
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
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-noto-bengali font-bold text-base">
                          {discountMode === 'percent' ? '%' : currency}
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          value={discountValue}
                          onChange={(e) => handleDiscountValueChange(e.target.value)}
                          className={`w-full min-h-[43px] pl-9 pr-3 py-2.5 rounded-[9px] border text-[16px] font-bold focus:outline-none focus:border-[#ff741b] transition-colors ${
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
                      <b className={`text-[14px] font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                        Discount for all sizes
                      </b>
                      <button
                        type="button"
                        onClick={() => applyDiscountToAllPortions('none')}
                        className="md:hidden text-[13px] font-bold text-[#ff741b] cursor-pointer px-1.5 py-1"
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
                          className={`w-full min-h-[45px] appearance-none pl-3 pr-8 rounded-[9px] border text-[16px] font-semibold cursor-pointer ${
                            isDark ? 'bg-[#111c2c] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-800'
                          }`}
                        >
                          <option value="percent">Percent</option>
                          <option value="fixed">Flat ({currency})</option>
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>

                      <input
                        aria-label="Bulk discount amount"
                        type="number"
                        min="0"
                        inputMode="decimal"
                        value={bulkDiscountValue}
                        onChange={(e) => setBulkDiscountValue(e.target.value)}
                        className={`w-full md:w-24 min-h-[45px] px-3 py-2 rounded-[9px] border text-[16px] font-bold ${
                          isDark ? 'bg-[#111c2c] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-800'
                        }`}
                      />
                    </div>

                    <div className="flex items-center gap-2 md:order-3">
                      <button
                        type="button"
                        onClick={() => applyDiscountToAllPortions(bulkDiscountMode, bulkDiscountValue)}
                        className={`flex-1 md:flex-none min-h-[42px] px-4 rounded-[9px] border text-[14px] font-bold text-[#ff741b] inline-flex items-center justify-center cursor-pointer transition-colors ${
                          isDark ? 'bg-[#162131] border-[#35465d] hover:brightness-115' : 'bg-white border-orange-400 hover:bg-orange-50'
                        }`}
                      >
                        Apply to all
                      </button>
                      <button
                        type="button"
                        onClick={() => applyDiscountToAllPortions('none')}
                        className="hidden md:inline-flex min-h-[42px] px-3 items-center text-[13px] font-bold text-[#ff741b] cursor-pointer hover:opacity-80"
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
                                  name="defSizeRadioMobile"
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
                                  onClick={() =>
                                    onRequestDelete('Remove this size and its custom extras?', () => {
                                      removePortion(idx);
                                      setOpenSizeIndex(0);
                                    })
                                  }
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
                              className="w-full text-left text-[14px] font-bold text-[#ff741b] py-1 flex items-center justify-between cursor-pointer"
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
                                    value={portion.name}
                                    onChange={(e) => updatePortion(idx, 'name', e.target.value)}
                                    className={`w-full min-h-[43px] px-3 py-2 rounded-[9px] border text-[16px] font-medium focus:outline-none focus:border-[#ff741b] ${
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
                                    value={portion.nameNative || ''}
                                    onChange={(e) => updatePortion(idx, 'nameNative', e.target.value)}
                                    className={`w-full min-h-[43px] px-3 py-2 rounded-[9px] border text-[16px] font-medium font-noto-bengali focus:outline-none focus:border-[#ff741b] ${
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
                                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-noto-bengali font-bold text-base">{currency}</span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    inputMode="decimal"
                                    value={portion.regularPrice || (portion.discountMode === 'none' ? portion.price : '')}
                                    onChange={(e) => updatePortion(idx, 'regularPrice', e.target.value)}
                                    className={`w-full min-h-[43px] pl-8 pr-3 py-2 rounded-[9px] border text-[16px] font-bold focus:outline-none focus:border-[#ff741b] ${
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
                                      className={`w-full min-h-[45px] appearance-none pl-3 pr-8 rounded-[9px] border text-[16px] font-semibold cursor-pointer ${
                                        isDark ? 'bg-[#111c2c] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                                      }`}
                                    >
                                      <option value="none">None</option>
                                      <option value="percent">Percent</option>
                                      <option value="fixed">Flat ({currency})</option>
                                    </select>
                                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                                      value={portion.discountValue}
                                      onChange={(e) => updatePortion(idx, 'discountValue', e.target.value)}
                                      className={`w-full min-h-[45px] px-3 py-2 rounded-[9px] border text-[16px] font-bold ${
                                        isDark ? 'bg-[#111c2c] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                                      }`}
                                    />
                                  </div>
                                )}
                              </div>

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
                    className={`w-full min-h-[44px] py-2.5 rounded-[9px] border border-dashed font-bold text-[14px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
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

          {/* STEP 3: EXTRA CHOICES */}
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

              {/* Enable Extra Choices Toggle Panel */}
              <div
                onClick={() => setHasExtraChoices(!hasExtraChoices)}
                className={`p-3.5 rounded-[13px] border flex items-center justify-between cursor-pointer transition-colors ${
                  isDark ? 'bg-[#0a111c] border-[#2a394e]' : 'bg-white border-slate-200'
                }`}
              >
                <b className={`text-[14px] font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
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
                      <div className={`p-3.5 rounded-[13px] border space-y-3 ${
                        isDark ? 'bg-[#0a111c] border-[#2a394e]' : 'bg-slate-50 border-slate-200'
                      }`}>
                        <b className={`text-[14px] font-bold block ${isDark ? 'text-white' : 'text-slate-900'}`}>
                          Choose portions
                        </b>
                        <div className="relative">
                          <select
                            id="choose-portions-extras-mobile"
                            value={selectedExtrasPortion}
                            onChange={(e) => setSelectedExtrasPortion(e.target.value)}
                            className={`w-full min-h-[45px] appearance-none pl-3 pr-9 rounded-[9px] border text-[16px] font-semibold cursor-pointer focus:outline-none focus:border-[#ff741b] ${
                              isDark ? 'bg-[#111c2c] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                            }`}
                          >
                            <option value="none">All portions (Shared list)</option>
                            {portions.map((p, pIdx) => {
                              const pOpts = (p.addonsConfig?.extraOptions || []).filter(o => o.name.trim() !== '');
                              return (
                                <option key={pIdx} value={String(pIdx)}>
                                  {p.name || `Portion ${pIdx + 1}`}{pOpts.length > 0 ? ' · Custom' : ''}
                                </option>
                              );
                            })}
                          </select>
                          <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>

                        <p className={`text-[13px] leading-snug ${isDark ? 'text-[#aebdd0]' : 'text-slate-500'}`}>
                          All portions share the same list unless you customize a size.
                        </p>

                        {selectedExtrasPortion !== 'none' && (
                          <button
                            type="button"
                            onClick={() => setSelectedExtrasPortion('none')}
                            className={`w-full min-h-[43px] px-4 rounded-[9px] border text-[14px] font-bold text-[#ff741b] flex items-center justify-center text-center cursor-pointer transition-all active:scale-98 ${
                              isDark
                                ? 'bg-gradient-to-br from-[#1b293b] to-[#162131] border-[#35465d] hover:brightness-115'
                                : 'bg-white border-orange-300 hover:bg-orange-50'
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
                      <label className={`block text-[12px] font-semibold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                        Group name
                      </label>
                      <input
                        type="text"
                        value={activeExtrasConfig.choiceGroupName}
                        onChange={(e) => updateActiveExtrasField('choiceGroupName', e.target.value)}
                        className={`w-full min-h-[43px] px-3 py-2.5 rounded-[9px] border text-[16px] font-medium focus:outline-none focus:border-[#ff741b] ${
                          isDark ? 'bg-[#090f19] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>

                    <div>
                      <b className={`block text-[15px] font-bold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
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
                        <b className={`text-[15px] font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                          Maximum selections
                        </b>
                        <div className="relative shrink-0">
                          <select
                            aria-label="Maximum selections"
                            value={activeExtrasConfig.maxSelections}
                            onChange={(e) => updateActiveExtrasField('maxSelections', Number(e.target.value))}
                            className={`min-h-[45px] min-w-[84px] appearance-none pl-3 pr-8 rounded-[9px] border text-[16px] font-semibold cursor-pointer ${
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
                          <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                              <b className={`text-[15px] font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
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
                                onClick={() =>
                                  onRequestDelete('Remove this extra item?', () => removeExtraOption(idx))
                                }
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
                                value={opt.name}
                                onChange={(e) => updateExtraOption(idx, 'name', e.target.value)}
                                className={`w-full min-h-[43px] px-3 py-2 rounded-[9px] border text-[16px] font-medium focus:outline-none focus:border-[#ff741b] ${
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
                                value={opt.nameNative || ''}
                                onChange={(e) => updateExtraOption(idx, 'nameNative', e.target.value)}
                                className={`w-full min-h-[43px] px-3 py-2 rounded-[9px] border text-[16px] font-medium font-noto-bengali focus:outline-none focus:border-[#ff741b] ${
                                  isDark ? 'bg-[#111c2c] border-[#35465d] text-white' : 'bg-white border-slate-300 text-slate-900'
                                }`}
                              />
                            </div>

                            <div>
                              <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                                Extra price (<span className="font-noto-bengali text-[15px] leading-none font-bold inline-block align-middle">{currency}</span>) <span className="text-[#ff7062]">*</span>
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                inputMode="decimal"
                                value={opt.price}
                                onChange={(e) => updateExtraOption(idx, 'price', e.target.value)}
                                className={`w-full min-h-[43px] px-3 py-2 rounded-[9px] border text-[16px] font-bold focus:outline-none focus:border-[#ff741b] ${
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
                      className={`w-full min-h-[44px] py-2.5 rounded-[9px] border border-dashed font-bold text-[14px] text-[#ff741b] flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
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

          {/* STEP 3 END */}
    </>
  );
}
