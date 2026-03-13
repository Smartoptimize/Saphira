import React from "react";
import { Link } from "wouter";
import { Button, AnimatedSection } from "@/components/ui";
import { Sparkles, Heart, Shield, ArrowRight } from "lucide-react";
import { useAuth } from "@workspace/replit-auth-web";

export default function Landing() {
  const { login } = useAuth();

  return (
    <div className="min-h-screen flex flex-col relative">
      <div className="absolute inset-0 bg-[url('/images/hero-bg.png')] bg-cover bg-center opacity-40 mix-blend-screen pointer-events-none z-0" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/50 to-background z-0" />

      <header className="relative z-10 flex items-center justify-between px-6 py-6 lg:px-12">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-fuchsia-600 flex items-center justify-center shadow-lg shadow-primary/20">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="font-display text-2xl font-bold text-gradient">Saphira</span>
        </div>
        <Button variant="glass" onClick={() => login()}>Log in / Sign up</Button>
      </header>

      <main className="flex-1 relative z-10 flex flex-col items-center justify-center text-center px-4 pt-10 pb-24">
        <AnimatedSection className="max-w-4xl mx-auto flex flex-col items-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass-card mb-8">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium tracking-wide">Your Personal Dating Energy Coach</span>
          </div>
          
          <h1 className="text-5xl sm:text-6xl md:text-7xl font-display font-bold leading-tight mb-8">
            Step Into Your <br />
            <span className="text-gradient">Magnetic Energy</span>
          </h1>
          
          <p className="text-lg md:text-xl text-foreground/80 max-w-2xl mx-auto mb-12 leading-relaxed">
            Build unshakeable real-world confidence, discover your unique flirting archetype, and master the art of connection with playful daily challenges and personalized coaching from Saphira.
          </p>

          <Button size="lg" className="rounded-full h-16 px-10 text-lg group" onClick={() => login()}>
            Start Your Journey
            <ArrowRight className="ml-2 w-5 h-5 transition-transform group-hover:translate-x-1" />
          </Button>
        </AnimatedSection>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto mt-32 w-full">
          <AnimatedSection delay={0.2} className="glass-card p-8 text-left rounded-3xl relative overflow-hidden group hover:-translate-y-2 transition-transform duration-500">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-3xl group-hover:bg-primary/20 transition-colors" />
            <Heart className="w-10 h-10 text-primary mb-6" />
            <h3 className="font-display text-2xl font-bold mb-3">Discover Your Archetype</h3>
            <p className="text-foreground/70 leading-relaxed">Find out if you're a Playful Tease, Magnetic Listener, or Bold Initiator. Lean into your natural strengths.</p>
          </AnimatedSection>
          
          <AnimatedSection delay={0.3} className="glass-card p-8 text-left rounded-3xl relative overflow-hidden group hover:-translate-y-2 transition-transform duration-500">
            <div className="absolute top-0 right-0 w-32 h-32 bg-accent/10 rounded-full blur-3xl group-hover:bg-accent/20 transition-colors" />
            <Shield className="w-10 h-10 text-accent mb-6" />
            <h3 className="font-display text-2xl font-bold mb-3">Real-World Missions</h3>
            <p className="text-foreground/70 leading-relaxed">Translate screen-time into real-life confidence with daily challenges designed to push your comfort zone gently.</p>
          </AnimatedSection>
          
          <AnimatedSection delay={0.4} className="glass-card p-8 text-left rounded-3xl relative overflow-hidden group hover:-translate-y-2 transition-transform duration-500">
            <div className="absolute top-0 right-0 w-32 h-32 bg-fuchsia-500/10 rounded-full blur-3xl group-hover:bg-fuchsia-500/20 transition-colors" />
            <Sparkles className="w-10 h-10 text-fuchsia-400 mb-6" />
            <h3 className="font-display text-2xl font-bold mb-3">Talk to Saphira</h3>
            <p className="text-foreground/70 leading-relaxed">Practice your banter, get date ideas, or debrief after a night out in a judgment-free, playful space.</p>
          </AnimatedSection>
        </div>
      </main>
    </div>
  );
}
