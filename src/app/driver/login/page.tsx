"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fetchApi } from "@/lib/api";
import {
  Car, Phone, Lock, Eye, EyeOff, AlertCircle, ArrowLeft, ShieldCheck, Info
} from "lucide-react";

export default function DriverLoginPage() {
  const router = useRouter();

  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/driver/auth/me", { credentials: "same-origin" })
      .then((res) => {
        if (res.ok && active) {
          router.replace("/driver/rides");
        } else if (active) {
          setCheckingSession(false);
        }
      })
      .catch(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (!phone.trim() || !password) {
        throw new Error("Please enter both your phone number and password.");
      }

      await fetchApi("/driver/auth/login", {
        method: "POST",
        body: JSON.stringify({
          phone: phone.trim(),
          password,
        }),
      });

      router.replace("/driver/rides");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Invalid phone number or password.";
      setError(message);
      setSubmitting(false);
    }
  };

  if (checkingSession) {
    return (
      <div className="container" style={{ padding: "4rem 1.25rem", maxWidth: "460px", textAlign: "center" }}>
        <div className="card" style={{ padding: "2.5rem" }}>
          <Car size={32} color="var(--color-primary)" style={{ margin: "0 auto 0.75rem auto" }} />
          <p style={{ color: "var(--color-secondary-text)", fontSize: "0.95rem" }}>
            Checking driver session...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: "2.5rem 1.25rem", maxWidth: "480px" }}>
      <Link
        href="/"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.4rem",
          color: "var(--color-secondary-text)",
          marginBottom: "1.5rem",
          fontSize: "0.9rem",
        }}
      >
        <ArrowLeft size={16} /> Back to Home
      </Link>

      <div className="card" style={{ padding: "2rem" }}>
        <div style={{ textAlign: "center", marginBottom: "1.75rem" }}>
          <div
            style={{
              width: "52px",
              height: "52px",
              borderRadius: "var(--radius-full)",
              backgroundColor: "var(--alert-info-bg)",
              color: "var(--color-primary)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 0.9rem auto",
              border: "1px solid var(--alert-info-border)",
            }}
          >
            <ShieldCheck size={26} />
          </div>
          <h1 style={{ fontSize: "1.55rem", fontWeight: 800, color: "var(--color-dark-navy)" }}>
            Driver Board Sign In
          </h1>
          <p style={{ color: "var(--color-secondary-text)", fontSize: "0.9rem", marginTop: "0.35rem" }}>
            Access Kuala Lumpur open passenger requests and manage your active trips.
          </p>
        </div>

        <div
          style={{
            backgroundColor: "var(--alert-info-bg)",
            border: "1px solid var(--alert-info-border)",
            color: "var(--alert-info-text)",
            padding: "0.85rem 1rem",
            borderRadius: "var(--radius-md)",
            fontSize: "0.83rem",
            display: "flex",
            gap: "0.6rem",
            alignItems: "flex-start",
            marginBottom: "1.5rem",
            lineHeight: 1.45,
          }}
        >
          <Info size={18} style={{ flexShrink: 0, marginTop: "2px" }} />
          <div>
            <strong>Verified Drivers Only:</strong> Driver accounts are created directly by TripMate KL management. There is no public sign-up.
          </div>
        </div>

        {error && (
          <div
            style={{
              backgroundColor: "var(--alert-error-bg)",
              border: "1px solid var(--alert-error-border)",
              color: "var(--alert-error-text)",
              padding: "0.85rem 1rem",
              borderRadius: "var(--radius-md)",
              fontSize: "0.88rem",
              marginBottom: "1.25rem",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
            }}
          >
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
          <div>
            <label
              htmlFor="driver-phone"
              style={{ display: "block", fontSize: "0.88rem", fontWeight: 700, marginBottom: "0.35rem" }}
            >
              <Phone size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "4px" }} />
              Phone Number
            </label>
            <input
              id="driver-phone"
              type="tel"
              required
              autoComplete="tel"
              placeholder="e.g. 012-3456789"
              className="input-field"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <div>
            <label
              htmlFor="driver-password"
              style={{ display: "block", fontSize: "0.88rem", fontWeight: 700, marginBottom: "0.35rem" }}
            >
              <Lock size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "4px" }} />
              Password
            </label>
            <div style={{ position: "relative" }}>
              <input
                id="driver-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="Enter your driver password"
                className="input-field"
                style={{ paddingRight: "2.75rem" }}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                style={{
                  position: "absolute",
                  right: "0.65rem",
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  color: "var(--color-secondary-text)",
                  display: "flex",
                  alignItems: "center",
                  padding: "0.25rem",
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn btn-primary"
            style={{ marginTop: "0.4rem", padding: "0.85rem", fontWeight: 700, fontSize: "1rem" }}
          >
            {submitting ? "Signing In..." : "Sign In to Driver Board"}
          </button>
        </form>
      </div>
    </div>
  );
}
