// services/DateService.ts

class DateService {
  private currentDate: string;
  private listeners: ((date: string) => void)[] = [];
  private static instanceCount = 0;

  constructor() {
    DateService.instanceCount++;
    console.log(`DateService instance #${DateService.instanceCount}`);
    this.currentDate = new Date().toLocaleDateString('en-CA');
    this.startDateWatcher();
  }

  private startDateWatcher() {

    setInterval(async () => {
      const newDate = new Date().toLocaleDateString('en-CA');
      if (newDate !== this.currentDate) {
        console.log(
          `🔄 Date changed from ${this.currentDate} to ${newDate} , changing DataSelector row...`,
        );

        this.currentDate = newDate;
        this.notifyListeners();
      }
    }, 30000);
  }

  getToday(): string {
    return this.currentDate;
  }

  getYesterday(): string {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    return yesterday.toLocaleDateString('en-CA');
  }

  getTodayFormatted(selectedDate: string): string {
    return this.formatDisplayDate(selectedDate);
  }

  getTodayDate(): Date {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  getNow(): Date {
    return new Date(); // Для времени используем реальное время
  }

  subscribe(listener: (date: string) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach(listener => listener(this.currentDate));
  }

  public formatDisplayDate = (dateString: string) => {
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return dateString;
    }
  };
}

export const dateService = new DateService();
