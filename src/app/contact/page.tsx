'use client';

import React, { useState, useEffect } from 'react';
import { PublicNavbar, PublicFooter } from '@/components/layout';
import { Card, Input, Textarea, Select, Button, Badge, Alert } from '@/components/ui';
import { publicService } from '@/services/publicService';
import { parseApiError } from '@/lib/utils';
import { sanitizeMobileInput } from '@/utils/validators';
import { Phone, Mail, MapPin, Send, CheckCircle2 } from 'lucide-react';

export default function ContactPage() {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [topic, setTopic] = useState('General Enquiry');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const t = params.get('topic');
      if (t) setTopic(t);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = name.trim();
    const digits = phone.replace(/\D/g, '');
    if (cleanName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (digits.length < 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }

    setSubmitting(true);
    try {
      await publicService.submitEnquiry({
        name: cleanName,
        phone: digits.slice(-10),
        topic,
        message: message.trim() || undefined,
      });
      setSubmitted(true);
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      <PublicNavbar />

      {/* Hero */}
      <section className="bg-slate-900 text-white py-16 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <Badge variant="harvest" size="md">
            Support &amp; Regional Centers
          </Badge>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight">
            Contact AgriFlow &amp; Sri Siva Sai Seeds
          </h1>
          <p className="text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
            Reach out to our dedicated agronomists, regional seed distribution centers, and warehouse managers.
          </p>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 py-16 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            {/* Contact Details & Regional Centers */}
            <div className="lg:col-span-6 space-y-8">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 mb-2">Farmer Support Helpline</h2>
                <p className="text-sm text-slate-600">
                  Our Kisan advisory team is available 6 days a week to answer all questions regarding seed varieties, booking slots, and payments.
                </p>
              </div>

              <div className="space-y-4">
                <Card className="p-5 flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">
                    <Phone className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">Toll-Free Phone</h4>
                    <p className="text-base font-bold text-brand-700 mt-0.5">1800-425-7890</p>
                    <p className="text-xs text-slate-500">Mon - Sat: 8:00 AM - 7:00 PM</p>
                  </div>
                </Card>

                <Card className="p-5 flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-harvest-50 text-harvest-700 flex items-center justify-center shrink-0">
                    <Mail className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">Official Email</h4>
                    <p className="text-sm font-semibold text-slate-800 mt-0.5">support@srisivasaiseeds.com</p>
                    <p className="text-xs text-slate-500">Response within 24 hours</p>
                  </div>
                </Card>

                <Card className="p-5 flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                    <MapPin className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">Main Processing &amp; Research Facility</h4>
                    <p className="text-sm text-slate-700 mt-0.5">
                      Sri Siva Sai Seeds Complex, Hyderabad - Guntur Agro Corridor, Andhra Pradesh / Telangana, India
                    </p>
                  </div>
                </Card>
              </div>
            </div>

            {/* Quick Contact Form */}
            <div className="lg:col-span-6">
              <Card className="p-8">
                <h3 className="text-xl font-bold text-slate-900 mb-1">Send a Message</h3>
                <p className="text-xs text-slate-500 mb-6">
                  Leave your contact details and our field representative will get in touch with you.
                </p>

                {error && (
                  <div className="mb-4">
                    <Alert variant="error">{error}</Alert>
                  </div>
                )}

                {submitted ? (
                  <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
                    <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                    <h4 className="font-bold text-emerald-900">Enquiry Received!</h4>
                    <p className="text-xs text-emerald-800">
                      Thank you for contacting Sri Siva Sai Seeds. An agronomist from your district will call you shortly on {phone}.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSubmitted(false);
                        setMessage('');
                      }}
                    >
                      Send Another Message
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} noValidate className="space-y-4">
                    <Input
                      label="Farmer / Contact Name"
                      placeholder="e.g. Ramesh Kumar"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />

                    <Input
                      label="Mobile Number"
                      placeholder="e.g. 9876543210"
                      required
                      maxLength={18}
                      inputMode="numeric"
                      value={phone}
                      onChange={(e) => setPhone(sanitizeMobileInput(e.target.value))}
                    />

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">Enquiry Topic</label>
                      <Select value={topic} onChange={(e) => setTopic(e.target.value)}>
                        <option value="General Enquiry">General Enquiry</option>
                        <option value="Farmer Registration">Farmer Onboarding / Registration</option>
                        <option value="Seed Order Enquiry">Certified Seed Order Enquiry</option>
                        <option value="Warehouse Storage">Warehouse Storage Booking</option>
                        <option value="Grain Sale Enquiry">Grain Sale &amp; Mandi Payouts</option>
                        {![
                          'General Enquiry',
                          'Farmer Registration',
                          'Seed Order Enquiry',
                          'Warehouse Storage',
                          'Grain Sale Enquiry',
                        ].includes(topic) && <option value={topic}>{topic}</option>}
                      </Select>
                    </div>

                    <Textarea
                      label="Message / Crop Query"
                      placeholder="Ask about hybrid seeds, warehouse space, or registration..."
                      rows={4}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                    />

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      className="w-full"
                      isLoading={submitting}
                      leftIcon={<Send className="w-4 h-4" />}
                    >
                      Submit Enquiry
                    </Button>
                  </form>
                )}
              </Card>
            </div>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
