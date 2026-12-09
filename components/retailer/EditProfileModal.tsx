'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, MapPin, Save, User, X } from 'lucide-react';
import {
  updateRetailerProfile,
  type RetailerProfileData,
} from '@/lib/retailer-profile-client';
import { formatRetailerAddressLine } from '@/lib/retailer-address';
import { useApp } from '@/lib/context/AppContext';

interface EditProfileModalProps {
  data: RetailerProfileData;
  onClose: () => void;
  onSaved: (updated: RetailerProfileData) => void;
}

const inputClass =
  'w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs font-medium text-stone-900 outline-none transition focus:border-[#831843] focus:bg-white focus:ring-2 focus:ring-rose-100';
const labelClass = 'mb-1 block text-[11px] font-semibold text-stone-700';

export default function EditProfileModal({
  data,
  onClose,
  onSaved,
}: EditProfileModalProps) {
  const { addToast } = useApp();

  const initialBillingText =
    data.profile.billingAddress?.trim() ||
    formatRetailerAddressLine(data.billingAddress) ||
    '';
  const initialShippingText =
    formatRetailerAddressLine(data.shippingAddress) || '';
  const initialSameAsBilling =
    !initialShippingText ||
    initialShippingText.toLowerCase() === initialBillingText.toLowerCase();

  const [applicantName, setApplicantName] = useState(data.profile.applicantName || '');
  const [gstin, setGstin] = useState(data.profile.gstin || '');
  const [pan, setPan] = useState(data.profile.pan || '');
  const [whatsapp, setWhatsapp] = useState(data.profile.whatsapp || '');
  const [email, setEmail] = useState(data.profile.email || '');
  const [billingAddress, setBillingAddress] = useState(initialBillingText);
  const [shippingAddress, setShippingAddress] = useState(
    initialSameAsBilling ? initialBillingText : initialShippingText
  );
  const [sameAsBilling, setSameAsBilling] = useState(initialSameAsBilling);

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSaving, onClose]);

  if (typeof document === 'undefined') return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);

    try {
      const trimmedBilling = billingAddress.trim();
      const updated = await updateRetailerProfile({
        applicantName: applicantName.trim(),
        gstin: gstin.trim() ? gstin.trim().toUpperCase() : null,
        pan: pan.trim() ? pan.trim().toUpperCase() : null,
        whatsapp: whatsapp.trim() || null,
        email: email.trim() || null,
        billingAddress: trimmedBilling,
        sameAsBilling,
        shippingAddress: sameAsBilling ? undefined : shippingAddress.trim(),
      });

      addToast({
        type: 'success',
        title: 'Profile Updated',
        message: 'Your boutique profile and addresses have been saved.',
      });
      onSaved(updated);
      onClose();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not update your profile. Please try again.';
      setError(message);
    } finally {
      setIsSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-profile-modal-title"
    >
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-3xl border border-stone-200 bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-200 bg-white/95 px-6 py-4 backdrop-blur-sm rounded-t-3xl">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#831843]">
              Boutique Settings
            </span>
            <h2
              id="edit-profile-modal-title"
              className="font-serif text-xl font-bold text-stone-900"
            >
              Edit Profile Details
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close edit profile dialog"
            className="rounded-xl p-2 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 p-6">
          {error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
              {error}
            </div>
          )}

          {/* Contact & Tax Details */}
          <section className="space-y-3">
            <h3 className="flex items-center gap-1.5 border-b border-stone-100 pb-2 font-serif text-sm font-bold text-stone-900">
              <User className="h-4 w-4 text-[#831843]" />
              Contact &amp; Tax Identifiers
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="edit-applicantName" className={labelClass}>
                  Name (Proprietor / Buyer) *
                </label>
                <input
                  id="edit-applicantName"
                  type="text"
                  required
                  maxLength={120}
                  value={applicantName}
                  onChange={(e) => setApplicantName(e.target.value)}
                  placeholder="Full name"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="edit-whatsapp" className={labelClass}>
                  WhatsApp Number
                </label>
                <input
                  id="edit-whatsapp"
                  type="tel"
                  maxLength={20}
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="+91 98250 12345"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="edit-email" className={labelClass}>
                  Email Address
                </label>
                <input
                  id="edit-email"
                  type="email"
                  maxLength={180}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="orders@yourboutique.com"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="edit-gstin" className={labelClass}>
                  GST Number (GSTIN)
                </label>
                <input
                  id="edit-gstin"
                  type="text"
                  maxLength={15}
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="15-character GSTIN"
                  className={`${inputClass} font-mono uppercase`}
                />
              </div>

              <div>
                <label htmlFor="edit-pan" className={labelClass}>
                  PAN Number
                </label>
                <input
                  id="edit-pan"
                  type="text"
                  maxLength={10}
                  value={pan}
                  onChange={(e) => setPan(e.target.value.toUpperCase())}
                  placeholder="e.g. ABCDE1234F"
                  className={`${inputClass} font-mono uppercase`}
                />
              </div>
            </div>
          </section>

          {/* Billing Address */}
          <section className="space-y-3">
            <h3 className="flex items-center gap-1.5 border-b border-stone-100 pb-2 font-serif text-sm font-bold text-stone-900">
              <MapPin className="h-4 w-4 text-[#831843]" />
              Registered Billing Address
            </h3>
            <div>
              <label htmlFor="edit-billingAddress" className={labelClass}>
                Billing Address *
              </label>
              <textarea
                id="edit-billingAddress"
                required
                rows={3}
                maxLength={500}
                value={billingAddress}
                onChange={(e) => {
                  const next = e.target.value;
                  setBillingAddress(next);
                  if (sameAsBilling) {
                    setShippingAddress(next);
                  }
                }}
                placeholder="Shop / building, street, city, state, pincode"
                className={inputClass}
              />
              <p className="mt-1 text-[11px] text-stone-500">
                Enter your complete billing address including city, state, and pincode.
              </p>
            </div>
          </section>

          {/* Shipping Address */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2">
              <h3 className="flex items-center gap-1.5 font-serif text-sm font-bold text-stone-900">
                <MapPin className="h-4 w-4 text-[#831843]" />
                Default Consignee Shipping Address
              </h3>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-700">
                <input
                  type="checkbox"
                  checked={sameAsBilling}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setSameAsBilling(checked);
                    if (checked) {
                      setShippingAddress(billingAddress);
                    }
                  }}
                  className="h-4 w-4 rounded accent-[#831843]"
                />
                Same as billing address
              </label>
            </div>

            {sameAsBilling ? (
              <p className="rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs text-stone-600">
                Shipping address will match your registered billing address.
              </p>
            ) : (
              <div>
                <label htmlFor="edit-shippingAddress" className={labelClass}>
                  Shipping Address *
                </label>
                <textarea
                  id="edit-shippingAddress"
                  required
                  rows={3}
                  maxLength={500}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Shop / godown, street, city, state, pincode"
                  className={inputClass}
                />
                <p className="mt-1 text-[11px] text-stone-500">
                  Enter your complete shipping address including city, state, and pincode.
                </p>
              </div>
            )}
          </section>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 border-t border-stone-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-100 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#831843] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#6b1236] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" />
                  Save Changes
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
