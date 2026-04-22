import React, { useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Card, Input, Label, Slider, AnimatedSection } from "@/components/ui";
import { useCompleteOnboarding, getGetCurrentUserQueryKey } from "@workspace/api-client-react";
import { Sparkles, ArrowRight, ArrowLeft } from "lucide-react";

export default function Onboarding() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const mutation = useCompleteOnboarding();
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    name: "",
    ageVerified: false,
    city: "",
    goal: "",
    preferredVoice: "",
    confidenceLevel: 5,
    primaryStruggle: ""
  });

  const nextStep = () => setStep(s => s + 1);
  const prevStep = () => setStep(s => s - 1);

  const handleSubmit = () => {
    mutation.mutate({ data: formData }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() });
      }
    });
  };

  const isStepValid = () => {
    switch(step) {
      case 1: return formData.name.length > 1 && formData.city.length > 1;
      case 2: return formData.ageVerified;
      case 3: return formData.goal !== "" && formData.primaryStruggle !== "";
      case 4: return true;
      case 5: return formData.preferredVoice !== "";
      default: return false;
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[url('/images/hero-bg.png')] bg-cover bg-center opacity-20 pointer-events-none z-0" />
      
      <AnimatedSection className="w-full max-w-xl z-10">
        <div className="mb-8 flex justify-center">
          <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center shadow-lg shadow-primary/20 border border-primary/30">
            <Sparkles className="w-6 h-6 text-primary" />
          </div>
        </div>

        <Card glass className="p-8 md:p-10 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-white/5">
            <div className="h-full bg-gradient-to-r from-primary to-fuchsia-500 transition-all duration-500" style={{ width: `${(step / 5) * 100}%` }} />
          </div>

          {step === 1 && (
            <AnimatedSection key="step1" className="space-y-6">
              <h2 className="text-3xl font-display font-bold">Welcome to Saphira.</h2>
              <p className="text-muted-foreground">Let's get to know you before we uncover your magnetic energy.</p>
              
              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label>What should Saphira call you?</Label>
                  <Input 
                    placeholder="Your first name or nickname" 
                    value={formData.name}
                    onChange={e => setFormData({...formData, name: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Where are you based?</Label>
                  <Input 
                    placeholder="City (e.g., New York, London)" 
                    value={formData.city}
                    onChange={e => setFormData({...formData, city: e.target.value})}
                  />
                </div>
              </div>
            </AnimatedSection>
          )}

          {step === 2 && (
            <AnimatedSection key="step2" className="space-y-6">
              <h2 className="text-3xl font-display font-bold">Age Verification</h2>
              <p className="text-muted-foreground">Saphira is designed for adults. We discuss dating, flirting, and relationships openly.</p>
              
              <div className="pt-6">
                <label className="flex items-start gap-4 p-4 rounded-2xl border border-white/10 bg-white/5 cursor-pointer hover:bg-white/10 transition-colors">
                  <input 
                    type="checkbox" 
                    className="w-5 h-5 mt-1 accent-primary" 
                    checked={formData.ageVerified}
                    onChange={e => setFormData({...formData, ageVerified: e.target.checked})}
                  />
                  <div>
                    <span className="block font-medium text-lg">I am 18 years or older</span>
                    <span className="block text-sm text-muted-foreground mt-1">I agree to the <a className="underline" href="/terms" target="_blank" rel="noopener noreferrer">Terms of Service</a> and <a className="underline" href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>, and understand this app provides PG-13 coaching on dating topics.</span>
                  </div>
                </label>
              </div>
            </AnimatedSection>
          )}

          {step === 3 && (
            <AnimatedSection key="step3" className="space-y-6">
              <h2 className="text-3xl font-display font-bold">Your Journey</h2>
              
              <div className="space-y-6 pt-4">
                <div className="space-y-3">
                  <Label>What is your primary dating goal right now?</Label>
                  <div className="grid gap-3">
                    {['Find a serious relationship', 'Casual dating & fun', 'Build social confidence', 'Get over an ex'].map(goal => (
                      <button 
                        key={goal}
                        onClick={() => setFormData({...formData, goal})}
                        className={`p-3 text-left rounded-xl border transition-all ${formData.goal === goal ? 'border-primary bg-primary/10 text-primary' : 'border-white/10 hover:bg-white/5'}`}
                      >
                        {goal}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <Label>What's your biggest struggle?</Label>
                  <select 
                    className="w-full h-12 rounded-xl border border-white/10 bg-black/40 px-4 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                    value={formData.primaryStruggle}
                    onChange={e => setFormData({...formData, primaryStruggle: e.target.value})}
                  >
                    <option value="" disabled>Select a struggle...</option>
                    <option value="starting_conversations">Starting conversations</option>
                    <option value="flirting_naturally">Flirting naturally</option>
                    <option value="asking_out">Asking people out</option>
                    <option value="date_planning">Planning engaging dates</option>
                    <option value="in_person_confidence">In-person confidence</option>
                  </select>
                </div>
              </div>
            </AnimatedSection>
          )}

          {step === 4 && (
            <AnimatedSection key="step4" className="space-y-6">
              <h2 className="text-3xl font-display font-bold">Your Energy</h2>
              <p className="text-muted-foreground">How confident do you currently feel when flirting in person?</p>
              
              <div className="pt-10 pb-8 px-2 space-y-8">
                <Slider 
                  min={1} max={10} step={1}
                  value={formData.confidenceLevel}
                  onChange={e => setFormData({...formData, confidenceLevel: parseInt(e.target.value)})}
                />
                <div className="flex justify-between text-sm font-medium">
                  <span className="text-muted-foreground">Hiding in the corner (1)</span>
                  <span className="text-primary text-xl font-display">{formData.confidenceLevel}</span>
                  <span className="text-muted-foreground">Owning the room (10)</span>
                </div>
              </div>
            </AnimatedSection>
          )}

          {step === 5 && (
            <AnimatedSection key="step5" className="space-y-6">
              <h2 className="text-3xl font-display font-bold">Meet Saphira</h2>
              <p className="text-muted-foreground">How would you like Saphira to coach you?</p>
              
              <div className="grid gap-4 pt-4">
                {[
                  { id: 'warm', title: 'Warm & Encouraging', desc: 'Like a supportive best friend.' },
                  { id: 'playful', title: 'Playful & Teasing', desc: 'Keeps you on your toes.' },
                  { id: 'direct', title: 'Bold & Direct', desc: 'No-nonsense tough love.' }
                ].map(voice => (
                  <button 
                    key={voice.id}
                    onClick={() => setFormData({...formData, preferredVoice: voice.id})}
                    className={`p-4 text-left rounded-2xl border transition-all ${formData.preferredVoice === voice.id ? 'border-primary bg-primary/10 shadow-[0_0_15px_rgba(236,72,153,0.15)]' : 'border-white/10 hover:bg-white/5'}`}
                  >
                    <div className={`font-semibold text-lg ${formData.preferredVoice === voice.id ? 'text-primary' : ''}`}>{voice.title}</div>
                    <div className="text-sm text-muted-foreground mt-1">{voice.desc}</div>
                  </button>
                ))}
              </div>
            </AnimatedSection>
          )}

          <div className="mt-10 flex justify-between items-center pt-6 border-t border-white/5">
            {step > 1 ? (
              <Button variant="ghost" onClick={prevStep}><ArrowLeft className="w-4 h-4 mr-2"/> Back</Button>
            ) : <div />}
            
            {step < 5 ? (
              <Button onClick={nextStep} disabled={!isStepValid()}>
                Continue <ArrowRight className="w-4 h-4 ml-2"/>
              </Button>
            ) : (
              <Button onClick={handleSubmit} disabled={!isStepValid() || mutation.isPending}>
                {mutation.isPending ? "Setting up..." : "Complete Setup"} <Sparkles className="w-4 h-4 ml-2"/>
              </Button>
            )}
          </div>
        </Card>
      </AnimatedSection>
    </div>
  );
}
