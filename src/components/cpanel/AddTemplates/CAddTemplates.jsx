import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FileText, Check, Layers, Image as ImageIcon, Type, MessageSquare, Hash, Shield, RotateCcw, Send, X } from 'lucide-react';
import './AddTemplates.css';
import AddTemplateTable from './AddTemplateTable';
import { TEMPLATE_TYPES, SEND_TYPES, ADMINS } from './templateOptions';
import { getTemplateId, pickField, isTrue } from './templateUtils';
import { createTemplate, updateTemplate, getTemplates, setTemplateStatus } from '../../../api/superAdminService.js';
import { validateTemplate } from '../../../validations/superadmin/templateSchemas'; // Joi validation

const emptyForm = {
  templateType: '',
  mediaType: '',
  templateName: '',
  message: '',
  withUserName: false,
  noOfParameters: '',
  selectedAdmin: '',
};

const getErrorMessage = (err, fallback) => {
  const data = err.response?.data;
  if (data?.errors && typeof data.errors === 'object') {
    const first = Object.values(data.errors).flat()[0];
    if (first) return first;
  }
  if (typeof data === 'string' && data.trim()) return data;
  return data?.message || data?.title || err.message || fallback;
};

// Small helper component to show validation message under a field
const FieldError = ({ message }) =>
  message ? (
    <small style={{ color: '#dc3545', display: 'block', marginTop: 4 }} role="alert">
      {message}
    </small>
  ) : null;

const CAddTemplates = () => {
  const [formData, setFormData] = useState(emptyForm);
  const [fieldErrors, setFieldErrors] = useState({}); // Joi errors mapped by field name
  const [templates, setTemplates] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState(null); // null = adding, number = editing that template
  const [refreshKey, setRefreshKey] = useState(0); // bumped after an edit so the table redraws

  const cardRef = useRef(null);
  const isEditing = editingId !== null;

  // Red border styling for invalid inputs matching your design system
  const invalidStyle = (name) =>
    fieldErrors[name] ? { borderColor: '#dc3545' } : undefined;

  const clearFieldError = (...names) =>
    setFieldErrors((prev) => {
      if (!names.some((n) => prev[n])) return prev;
      const next = { ...prev };
      names.forEach((n) => delete next[n]);
      return next;
    });

  /* ---------- GET ---------- */
  const loadTemplates = useCallback(async () => {
    try {
      const list = await getTemplates();
      setTemplates(list);
    } catch (err) {
      console.error('Load Templates Error:', err, err.response?.data);
      setError(getErrorMessage(err, 'Failed to load templates.'));
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  /* ---------- PATCH status ---------- */
  // API returns { success, templateId, nBit, message }; follow the real value it sends back
  const handleToggleStatus = useCallback(async (raw, enabled, rowId) => {
    const id = rowId ?? getTemplateId(raw);
    const res = await setTemplateStatus(id, enabled);
    const finalValue = res?.nBit ?? enabled;

    setTemplates((prev) =>
      prev.map((t) =>
        String(getTemplateId(t)) === String(id) ? { ...t, isEnabled: finalValue, nBit: finalValue } : t
      )
    );
  }, []);

  /* ---------- Edit: fill the form from the clicked table row ---------- */
  const handleEdit = useCallback((raw) => {
    const id = getTemplateId(raw);
    if (id === undefined || id === null) {
      setError(`Template id not found. Fields in the API row: ${Object.keys(raw || {}).join(', ')}`);
      return;
    }

    setEditingId(id);
    setFormData({
      templateType: String(pickField(raw, 'templateType', 'type', 'templateTypeId') ?? ''),
      mediaType: String(pickField(raw, 'sendType', 'mediaType') ?? ''),
      templateName: String(pickField(raw, 'templateName', 'name') ?? ''),
      message: String(pickField(raw, 'message', 'templateMessage', 'messageText') ?? ''),
      withUserName: isTrue(pickField(raw, 'withUserName', 'isWithUserName')),
      noOfParameters: String(pickField(raw, 'noOfParameters', 'parameterCount', 'paramCount') ?? ''),
      selectedAdmin: String(pickField(raw, 'templateAdminId', 'adminId') ?? ''),
    });
    setFieldErrors({});
    setMessage('');
    setError('');
    cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  // All admins from the static list + any extra admin ids already used by saved templates
  const adminOptions = useMemo(() => {
    const extra = [
      ...new Set(
        templates
          .map((t) => Number(pickField(t, 'templateAdminId', 'adminId')))
          .filter((n) => Number.isFinite(n) && n > 0 && !ADMINS.some((a) => a.value === n))
      ),
    ].map((id) => ({ value: id, label: `Admin ${id}` }));
    return [...ADMINS, ...extra];
  }, [templates]);

  // Bring form top into view whenever a global message appears
  useEffect(() => {
    if (!message && !error) return;
    cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [message, error]);

  // Hide success message after 6 seconds
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 6000);
    return () => clearTimeout(t);
  }, [message]);

  /* ---------- form handlers ---------- */
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    clearFieldError(name);
    setError('');
  };

  // Digits only for parameters field
  const handleParamsChange = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
    setFormData((prev) => ({ ...prev, noOfParameters: digits }));
    clearFieldError('noOfParameters');
    setError('');
  };

  // Block non-digit keys
  const blockNonDigitKeys = (e) => {
    const allowed = ['Backspace', 'Delete', 'Tab', 'Enter', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (allowed.includes(e.key) || e.ctrlKey || e.metaKey) return;
    if (!/^\d$/.test(e.key)) e.preventDefault();
  };

  // Reset (adding) or Cancel (editing): clears the form and leaves edit mode
  const handleReset = () => {
    setFormData(emptyForm);
    setFieldErrors({});
    setEditingId(null);
    setMessage('');
    setError('');
  };

  /* ---------- POST / PUT ---------- */
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setMessage('');
    setError('');

    // 1. Run Joi Validation
    const { value, errors } = validateTemplate(formData);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setSubmitting(true);

    const body = {
      templateType: value.templateType,
      sendType: value.mediaType,
      templateName: value.templateName,
      message: value.message,
      withUserName: value.withUserName,
      noOfParameters: value.noOfParameters,
      templateAdminId: value.selectedAdmin,
    };

    try {
      if (isEditing) {
        await updateTemplate(editingId, body);
        setMessage('Template updated successfully!');
      } else {
        await createTemplate(body);
        setMessage('Template submitted successfully!');
      }

      setFormData(emptyForm);
      setFieldErrors({});
      setEditingId(null);

      await loadTemplates();
      setRefreshKey((k) => k + 1); // redraw the table with the new values
    } catch (err) {
      console.error('Save Template Error:', err, err.response?.data);
      setError(getErrorMessage(err, isEditing ? 'Failed to update template.' : 'Failed to submit template.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="add-template-page-wrapper">
      <div className="at-card-container">
        <div className="at-card" ref={cardRef}>

          {message && (
            <div className="alert alert-success d-flex align-items-center gap-2" role="alert">
              <Check size={18} strokeWidth={3} />
              <span>{message}</span>
            </div>
          )}
          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}

          {/* Header Section */}
          <div className="at-header">
            <div className="at-icon-badge">
              <FileText className="header-icon" />
            </div>
            <div>
              <h2 className="at-title">{isEditing ? 'Edit Template' : 'Add New Template'}</h2>
              <p className="at-subtitle">
                {isEditing
                  ? 'Change the details below and click Update'
                  : 'Configure message template parameters and attributes'}
              </p>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="at-form" noValidate>

            {/* Select Template Type */}
            <div className="at-form-group">
              <label htmlFor="templateType" className="at-form-label">
                Select Template Type <span className="at-required">*</span>
              </label>
              <div className="at-input-wrapper">
                <Layers className="at-field-icon" size={18} />
                <select
                  id="templateType"
                  name="templateType"
                  className="at-form-input"
                  value={formData.templateType}
                  onChange={handleChange}
                  style={invalidStyle('templateType')}
                >
                  <option value="">-- Select Type --</option>
                  {TEMPLATE_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              <FieldError message={fieldErrors.templateType} />
            </div>

            {/* Select Image/Video Type */}
            <div className="at-form-group">
              <label htmlFor="mediaType" className="at-form-label">
                Select Image/Video Type <span className="at-required">*</span>
              </label>
              <div className="at-input-wrapper">
                <ImageIcon className="at-field-icon" size={18} />
                <select
                  id="mediaType"
                  name="mediaType"
                  className="at-form-input"
                  value={formData.mediaType}
                  onChange={handleChange}
                  style={invalidStyle('mediaType')}
                >
                  <option value="">-- Select Type --</option>
                  {SEND_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              <FieldError message={fieldErrors.mediaType} />
            </div>

            {/* Template Name */}
            <div className="at-form-group">
              <label htmlFor="templateName" className="at-form-label">
                Template Name <span className="at-required">*</span>
              </label>
              <div className="at-input-wrapper">
                <Type className="at-field-icon" size={18} />
                <input
                  type="text"
                  id="templateName"
                  name="templateName"
                  className="at-form-input"
                  placeholder="Enter Template Name"
                  value={formData.templateName}
                  onChange={handleChange}
                  maxLength={100}
                  style={invalidStyle('templateName')}
                />
              </div>
              <FieldError message={fieldErrors.templateName} />
            </div>

            {/* Message Textarea */}
            <div className="at-form-group">
              <label htmlFor="message" className="at-form-label">
                Message <span className="at-required">*</span>
              </label>
              <div className="at-input-wrapper textarea-wrapper">
                <MessageSquare className="at-field-icon textarea-icon" size={18} />
                <textarea
                  id="message"
                  name="message"
                  rows="4"
                  className="at-form-input at-form-textarea"
                  placeholder="Hello {{1}}, welcome to IT NetworkZ."
                  value={formData.message}
                  onChange={handleChange}
                  style={invalidStyle('message')}
                ></textarea>
              </div>
              <FieldError message={fieldErrors.message} />
            </div>

            {/* Checkbox: With UserName */}
            <div className="at-form-group at-checkbox-group">
              <label className="at-checkbox-label">
                <input
                  type="checkbox"
                  id="withUserName"
                  name="withUserName"
                  checked={formData.withUserName}
                  onChange={handleChange}
                  className="at-custom-checkbox-input"
                />
                <span className="at-checkbox-custom-box">
                  <Check size={12} strokeWidth={3} />
                </span>
                <span className="at-checkbox-text">With UserName</span>
              </label>
            </div>

            {/* No of parameters */}
            <div className="at-form-group">
              <label htmlFor="noOfParameters" className="at-form-label">
                No. of Parameters <span className="at-required">*</span>
              </label>
              <div className="at-input-wrapper">
                <Hash className="at-field-icon" size={18} />
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  id="noOfParameters"
                  name="noOfParameters"
                  className="at-form-input"
                  placeholder="e.g. 2"
                  value={formData.noOfParameters}
                  onChange={handleParamsChange}
                  onKeyDown={blockNonDigitKeys}
                  maxLength={2}
                  autoComplete="off"
                  style={invalidStyle('noOfParameters')}
                />
              </div>
              <FieldError message={fieldErrors.noOfParameters} />
            </div>

            {/* Select Admin Dropdown */}
            <div className="at-form-group">
              <label htmlFor="selectedAdmin" className="at-form-label">
                Select Admin <span className="at-required">*</span>
              </label>
              <div className="at-input-wrapper">
                <Shield className="at-field-icon" size={18} />
                <select
                  id="selectedAdmin"
                  name="selectedAdmin"
                  className="at-form-input"
                  value={formData.selectedAdmin}
                  onChange={handleChange}
                  style={invalidStyle('selectedAdmin')}
                >
                  <option value="">-- Select Admin --</option>
                  {adminOptions.map((a) => (
                    <option key={a.value} value={a.value}>{a.label}</option>
                  ))}
                </select>
              </div>
              <FieldError message={fieldErrors.selectedAdmin} />
            </div>

            {/* Action Buttons */}
            <div className="at-form-actions">
              <button
                type="button"
                onClick={handleReset}
                className="at-btn-secondary"
                disabled={submitting}
              >
                {isEditing ? (
                  <X size={16} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
                ) : (
                  <RotateCcw size={16} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
                )}
                {isEditing ? 'Cancel' : 'Reset'}
              </button>
              <button type="submit" className="submit-btn" disabled={submitting}>
                <Send size={16} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
                {submitting ? 'Saving...' : isEditing ? 'Update' : 'Submit'}
              </button>
            </div>

          </form>
        </div>
      </div>

      <AddTemplateTable
        templates={templates}
        loading={listLoading}
        onEdit={handleEdit}
        onToggleStatus={handleToggleStatus}
        refreshKey={refreshKey}
      />
    </div>
  );
};

export default CAddTemplates; 