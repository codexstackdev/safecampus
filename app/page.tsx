"use client";

import React, { useState, type ChangeEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  ChevronRight,
  LifeBuoy,
  LockKeyhole,
  Mail,
  Phone,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";
import { loginFunc, registerFunc } from "@/hooks/action";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/spinner";
import { useRouter } from "next/navigation";

const ROLE_HOME: Record<string, string> = {
  admin: "/admin",
  reporter: "/reporter",
  security: "/security",
};


const Page = () => {
  const [register, setRegister] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const [regData, setReg] = useState({
    fullName: "",
    email: "",
    password: "",
    phoneNumber: "",
  });

  const handleRegData = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setReg((previous) => ({ ...previous, [name]: value }));
  };

  const handleRegister = async (e: React.SubmitEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await registerFunc(
        regData.fullName,
        regData.email,
        regData.password,
        Number(regData.phoneNumber),
      );
      if (data.success) {
        toast.success(data.message);
        setRegister(false);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.SubmitEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await loginFunc(regData.email, regData.password);
      if(data.success){
        toast.success(data.message);
        router.replace(ROLE_HOME[data.role] ?? "/");
        router.refresh(); 
      }
      else{
        toast.error(data.message);
      }
    } catch (error) {
      console.error(error);
    }
    finally{
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-2">
      <section className="relative hidden min-h-screen overflow-hidden bg-primary text-primary-foreground lg:flex lg:flex-col lg:justify-between lg:px-14 lg:py-12 xl:px-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-48 -top-48 size-136 rounded-full border border-primary-foreground/10 shadow-[0_0_0_5rem_hsl(var(--primary-foreground)/0.04),0_0_0_10rem_hsl(var(--primary-foreground)/0.03)]"
        />

        <div className="relative flex items-center gap-3">
          <div className="grid size-12 place-items-center rounded-xl bg-primary-foreground text-primary shadow-sm">
            <ShieldCheck className="size-6.5" strokeWidth={2.4} />
          </div>
          <div>
            <strong className="block text-xl font-bold tracking-tight">
              SafeCampus
            </strong>
            <span className="mt-0.5 block text-[10px] uppercase tracking-[0.12em] text-primary-foreground/70">
              CHMSU Emergency Response
            </span>
          </div>
        </div>

        <div className="relative max-w-xl py-16">
          <div className="mb-5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary-foreground/75">
            <span className="h-0.5 w-6 rounded-full bg-primary-foreground/70" />
            University-wide safety network
          </div>
          <h1 className="max-w-lg text-5xl font-bold leading-[1.05] tracking-[-0.045em] xl:text-6xl">
            Help is closer than you think.
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-primary-foreground/75 xl:text-lg">
            Report campus emergencies, coordinate responders, and keep our
            community informed—all in one secure place.
          </p>
        </div>

        <div className="relative grid grid-cols-3 gap-5 border-t border-primary-foreground/20 pt-7">
          <div className="grid grid-cols-[1.5rem_1fr] items-center gap-x-2">
            <ShieldCheck className="row-span-2 size-5 text-primary-foreground/75" />
            <strong className="text-lg">24/7</strong>
            <span className="text-xs text-primary-foreground/70">
              Campus monitoring
            </span>
          </div>
          <div className="grid grid-cols-[1.5rem_1fr] items-center gap-x-2">
            <Activity className="row-span-2 size-5 text-primary-foreground/75" />
            <strong className="text-lg">&lt; 3 min</strong>
            <span className="text-xs text-primary-foreground/70">
              Average response
            </span>
          </div>
          <div className="grid grid-cols-[1.5rem_1fr] items-center gap-x-2">
            <Users className="row-span-2 size-5 text-primary-foreground/75" />
            <strong className="text-lg">18,000+</strong>
            <span className="text-xs text-primary-foreground/70">
              Protected community
            </span>
          </div>
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center bg-background px-5 py-10 sm:px-8 lg:bg-card lg:px-12">
        <div className="w-full max-w-md">
          <div className="mb-12 flex items-center gap-3 lg:hidden">
            <div className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <ShieldCheck className="size-6" strokeWidth={2.4} />
            </div>
            <div>
              <strong className="block text-lg font-bold tracking-tight">
                SafeCampus
              </strong>
              <span className="mt-0.5 block text-[9px] uppercase tracking-[0.11em] text-muted-foreground">
                CHMSU Emergency Response
              </span>
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={register ? "register" : "login"}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
            >
              <div className="mb-7">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-primary">
                  <LockKeyhole className="size-3.25" />
                  Secure access
                </span>
                <h2 className="mt-3 text-3xl font-bold tracking-tight">
                  {register ? "Create your account" : "Welcome back"}
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {register
                    ? "Join the CHMSU emergency response network."
                    : "Sign in to continue to SafeCampus."}
                </p>
              </div>

              <form
                onSubmit={register ? handleRegister : handleLogin}
                className="space-y-3.75"
              >
                {register && (
                  <div className="space-y-2">
                    <label htmlFor="full-name" className="text-sm font-medium">
                      Full name
                    </label>
                    <div className="flex min-h-12 items-center gap-3 rounded-lg border border-input bg-background px-3 text-muted-foreground transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
                      <User className="size-4.5 shrink-0" />
                      <input
                        id="full-name"
                        name="fullName"
                        value={regData.fullName}
                        onChange={handleRegData}
                        type="text"
                        placeholder="Juan Dela Cruz"
                        autoComplete="name"
                        required
                        className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <label
                    htmlFor="university-email"
                    className="text-sm font-medium"
                  >
                    University email
                  </label>
                  <div className="flex min-h-12 items-center gap-3 rounded-lg border border-input bg-background px-3 text-muted-foreground transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
                    <Mail className="size-4.5 shrink-0" />
                    <input
                      id="university-email"
                      name="email"
                      value={regData.email}
                      onChange={handleRegData}
                      type="email"
                      placeholder="name@chmsu.edu.ph"
                      autoComplete="email"
                      required
                      className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                    />
                  </div>
                </div>

                {register && (
                  <div className="space-y-2">
                    <label
                      htmlFor="contact-number"
                      className="text-sm font-medium"
                    >
                      Contact number
                    </label>
                    <div className="flex min-h-12 items-center gap-3 rounded-lg border border-input bg-background px-3 text-muted-foreground transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
                      <Phone className="size-4.5 shrink-0" />
                      <input
                        id="contact-number"
                        name="phoneNumber"
                        value={regData.phoneNumber}
                        onChange={handleRegData}
                        type="tel"
                        placeholder="+63 9XX XXX XXXX"
                        autoComplete="tel"
                        required
                        className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <label htmlFor="password" className="text-sm font-medium">
                      Password
                    </label>
                    {!register && (
                      <button
                        type="button"
                        className="text-xs font-semibold text-primary transition-colors hover:text-primary/80"
                      >
                        Contact administrator
                      </button>
                    )}
                  </div>
                  <div className="flex min-h-12 items-center gap-3 rounded-lg border border-input bg-background px-3 text-muted-foreground transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
                    <LockKeyhole className="size-4.5 shrink-0" />
                    <input
                      id="password"
                      name="password"
                      value={regData.password}
                      onChange={handleRegData}
                      type="password"
                      placeholder={
                        register ? "Create a password" : "Enter your password"
                      }
                      autoComplete={
                        register ? "new-password" : "current-password"
                      }
                      required
                      className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  {loading ? (
                    <>
                      <Spinner className="size-5" />{" "}
                      {register ? "Creating Account" : "Logging in"}
                    </>
                  ) : (
                    <>
                      {register ? "Create account" : "Login"}
                      <ChevronRight className="size-4.5" />
                    </>
                  )}
                </button>
              </form>

              <div className="my-4.5 flex items-center gap-3 text-[11px] text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                or
                <span className="h-px flex-1 bg-border" />
              </div>

              <button
                type="button"
                onClick={() => setRegister((current) => !current)}
                className="inline-flex min-h-12 w-full items-center justify-center rounded-lg border border-input bg-background px-4 text-sm font-semibold text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                {register
                  ? "Already have an account? Login"
                  : "Create an account"}
              </button>
            </motion.div>
          </AnimatePresence>

          <p className="mt-8 flex flex-wrap items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
            <LifeBuoy className="size-3.5" />
            Need help? Call Campus Security at
            <strong className="font-semibold text-foreground">
              (034) 454-0529
            </strong>
          </p>
        </div>
      </section>
    </main>
  );
};

export default Page;
