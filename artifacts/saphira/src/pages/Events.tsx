import React from "react";
import { useListEvents, useLogEventAttendance } from "@workspace/api-client-react";
import { Card, Button, Badge, AnimatedSection } from "@/components/ui";
import { CalendarHeart, MapPin, Sparkles, Clock } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

export default function Events() {
  const { data: events } = useListEvents();
  const logMutation = useLogEventAttendance();
  const { toast } = useToast();

  const handleAttend = (id: number) => {
    logMutation.mutate({ id }, {
      onSuccess: () => {
        toast({
          title: "Attendance Logged!",
          description: "You earned Dating Energy points for stepping out.",
        });
      }
    });
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-4xl font-display font-bold mb-3">Real-World Events</h1>
        <p className="text-muted-foreground text-lg max-w-2xl">
          Curated local events perfect for practicing your magnetic energy in the wild.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {events?.map((event, i) => (
          <AnimatedSection key={event.id} delay={i * 0.1}>
            <Card glass className="p-0 overflow-hidden group">
              <div className="h-32 bg-gradient-to-r from-fuchsia-900/40 to-primary/40 relative">
                <div className="absolute inset-0 bg-[url('/images/hero-bg.png')] bg-cover opacity-30 mix-blend-overlay" />
                <div className="absolute bottom-4 left-4 bg-background/80 backdrop-blur-md px-3 py-1 rounded-full text-xs font-semibold flex items-center border border-white/10">
                  <CalendarHeart className="w-3.5 h-3.5 mr-1.5 text-primary" />
                  {formatDate(event.date)}
                </div>
              </div>
              
              <div className="p-6">
                <div className="flex justify-between items-start mb-3">
                  <h3 className="text-xl font-bold">{event.title}</h3>
                  <Badge variant="gold" className="shrink-0"><Sparkles className="w-3 h-3 mr-1"/> {event.points} pts</Badge>
                </div>
                
                <p className="text-foreground/70 text-sm mb-6 leading-relaxed">
                  {event.description}
                </p>
                
                <div className="flex items-center justify-between mt-auto pt-4 border-t border-white/5">
                  <div className="flex items-center text-sm text-muted-foreground">
                    <MapPin className="w-4 h-4 mr-1.5" /> {event.city}
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handleAttend(event.id)} disabled={logMutation.isPending}>
                    I Went Here
                  </Button>
                </div>
              </div>
            </Card>
          </AnimatedSection>
        ))}
        
        {events?.length === 0 && (
          <div className="col-span-full py-20 text-center">
             <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4">
                <Clock className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-bold mb-2">No upcoming events</h3>
              <p className="text-muted-foreground">Check back soon for new curated experiences in your city.</p>
          </div>
        )}
      </div>
    </div>
  );
}
