import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Calendar, Clock, Zap, BarChart3 } from 'lucide-react';

export default function Scheduler() {
  const [smartSchedule, setSmartSchedule] = useState(false);
  const [videosPerWeek, setVideosPerWeek] = useState('3');
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  return (
    <div className="space-y-6">
      <Card className="rounded-none border-muted">
        <CardHeader>
          <CardTitle className="status-label">Scheduling System</CardTitle>
          <CardDescription className="text-xs uppercase font-bold">Configure your automated upload schedule</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="text-sm font-bold uppercase">Smart Schedule</Label>
              <p className="text-xs text-muted-foreground">AI-driven optimal posting times</p>
            </div>
            <Switch 
              checked={smartSchedule} 
              onCheckedChange={setSmartSchedule} 
            />
          </div>

          {!smartSchedule && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-sm font-bold uppercase">Videos per Week</Label>
                <Select value={videosPerWeek} onValueChange={setVideosPerWeek}>
                  <SelectTrigger className="rounded-none border-muted bg-muted/50">
                    <SelectValue placeholder="Select frequency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 video/week</SelectItem>
                    <SelectItem value="2">2 videos/week</SelectItem>
                    <SelectItem value="3">3 videos/week</SelectItem>
                    <SelectItem value="5">5 videos/week</SelectItem>
                    <SelectItem value="7">Daily</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-bold uppercase">Preferred Days</Label>
                <div className="grid grid-cols-2 gap-2">
                  {days.map((day) => (
                    <div key={day} className="flex items-center space-x-2">
                      <Checkbox id={day} />
                      <label htmlFor={day} className="text-xs font-medium">{day}</label>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {smartSchedule && (
            <div className="p-4 border border-primary/20 bg-primary/5 rounded-none flex items-center gap-4">
              <BarChart3 className="h-8 w-8 text-primary" />
              <p className="text-xs text-muted-foreground">
                Smart Schedule is active. Our AI will analyze your audience engagement data to automatically determine the best times to post your videos for maximum reach.
              </p>
            </div>
          )}

          <Button className="w-full cta-button bg-foreground text-background h-12">
            Save Schedule
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
