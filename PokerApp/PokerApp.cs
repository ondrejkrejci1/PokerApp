using System;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Threading;
using System.Diagnostics;
using System.Collections.Generic;
using System.Globalization;
using System.Text.RegularExpressions;

/// <summary>Parses, formats and persists the configurable starting chip count.</summary>
static class StartingStack {
    public const int Default = 10000;
    static readonly CultureInfo Czech = CultureInfo.GetCultureInfo("cs-CZ");

    /// <summary>Accepts positive whole numbers, optionally grouped with Czech-style spaces.</summary>
    public static bool TryRead(string input, out int value) {
        value = 0;
        string text = (input ?? "").Trim().Replace('\u00a0',' ').Replace('\u202f',' ');
        if (!Regex.IsMatch(text, @"^([0-9]+|[0-9]{1,3}( [0-9]{3})+)$")) return false;
        return int.TryParse(text.Replace(" ",""), NumberStyles.None,
            CultureInfo.InvariantCulture, out value) && value > 0;
    }

    /// <summary>Formats a chip amount for the Czech user interface.</summary>
    public static string Format(int value) {
        return value.ToString("N0", Czech);
    }

    /// <summary>Converts an amount into big-blind units for the display.</summary>
    public static string InBlinds(int value, int bigBlind) {
        if (bigBlind <= 0) return "";
        decimal bb = (decimal)value / bigBlind;
        return bb < 0.01m ? "< 0,01 BB" : bb.ToString("#,0.##", Czech) + " BB";
    }

    /// <summary>Writes a new value through a temporary file before replacing the previous value.</summary>
    public static void Store(string path, int value) {
        Directory.CreateDirectory(Path.GetDirectoryName(path));
        string tmp = path + ".tmp";
        File.WriteAllText(tmp, value.ToString(CultureInfo.InvariantCulture));
        if (File.Exists(path)) File.Replace(tmp, path, null);
        else File.Move(tmp, path);
    }
}

/// <summary>Owns the WPF window, tournament clock and persisted blind structure.</summary>
partial class PokerApp : Window {
    const string DefaultPlan = "25 50 0 15\n50 100 0 15\n75 150 0 15\n100 200 200 15\n0 0 0 10\n150 300 300 15\n200 400 400 15\n300 600 600 15\n400 800 800 15";
    List<int[]> plan;
    int index;
    double seconds;
    Stopwatch watch = new Stopwatch();
    string file = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"PokerApp","game.txt");
    StackPanel board = new StackPanel {VerticalAlignment=VerticalAlignment.Center};
    TextBlock status, clock, blinds, next, stackLine;
    int stack = StartingStack.Default;
    // Keep game.txt compatible with version 0.1, even after changing the stack.
    string StackFile { get { return Path.Combine(Path.GetDirectoryName(file), "stack.txt"); } }
    ProgressBar progress;
    Button play;
    bool sound=true, ended;
    Brush mint = new SolidColorBrush(Color.FromRgb(84,235,184));
    /// <summary>Starts the desktop application on a single-threaded apartment.</summary>
    [STAThread] public static void Main(){ new Application().Run(new PokerApp()); }
    /// <summary>Creates a centered status label on the tournament board.</summary>
    TextBlock LabelLine(int size, Brush color){
        var t = new TextBlock{FontSize=size,Foreground=color,HorizontalAlignment=HorizontalAlignment.Center,FontWeight=FontWeights.SemiBold};
        board.Children.Add(t); return t;
    }
    /// <summary>Adds a button and wires its click callback.</summary>
    Button Add(StackPanel panel,string title,Action action){
        var b=new Button{Content=title,FontSize=17,Margin=new Thickness(4),Padding=new Thickness(16,9,16,9),Background=mint,BorderThickness=new Thickness(0),Focusable=false};
        b.Click+=delegate{action();}; panel.Children.Add(b); return b;
    }
    /// <summary>Constructs controls, restores saved state, and starts the dispatcher timer.</summary>
    PokerApp(){
        Title="PokerApp 0.3"; Width=1080; Height=730; MinWidth=640; MinHeight=440;
        Background=new SolidColorBrush(Color.FromRgb(12,23,34));
        Content=new Viewbox{Child=board,Margin=new Thickness(24)};
        LabelLine(18,mint).Text="♠   P O K E R   /   T U R N A J";
        status=LabelLine(24,Brushes.LightGray);
        clock=LabelLine(148,Brushes.White); clock.FontFamily=new FontFamily("Consolas");
        progress=new ProgressBar{Height=6,Width=740,Maximum=1,Foreground=mint,Background=Brushes.DarkSlateGray,BorderThickness=new Thickness(0)};
        board.Children.Add(progress);
        blinds=LabelLine(47,Brushes.White); next=LabelLine(22,Brushes.LightGray);
        stackLine=LabelLine(21,mint);
        stackLine.Margin=new Thickness(0,12,0,0);
        stats=LabelLine(21,Brushes.White); LoadTable();
        var row=new StackPanel{Orientation=Orientation.Horizontal,HorizontalAlignment=HorizontalAlignment.Center,Margin=new Thickness(0,30,0,0)};
        board.Children.Add(row);
        Add(row,"◀",()=>Move(index-1)); play=Add(row,"Start",Toggle); Add(row,"▶",()=>Move(index+1));
        Add(row,"−1 min",()=>Adjust(-60)); Add(row,"+1 min",()=>Adjust(60));
        Add(row,"Struktura",Edit);
        Add(row,"Stack",EditStack);
        Add(row,"Stůl",OpenTable);
        Add(row,"Mobil",Mobile);
        Button audio=null;
        audio=Add(row,"Zvuk ✓",delegate{sound=!sound;audio.Content=sound?"Zvuk ✓":"Zvuk ×";});
        Add(row,"Reset",delegate{if(MessageBox.Show("Vrátit turnaj na začátek?","Reset",MessageBoxButton.YesNo)==MessageBoxResult.Yes){watch.Reset();Move(0);}});
        LabelLine(15,Brushes.LightSteelBlue).Text="Mezerník   Start / Pauza        •        F11   Celá obrazovka        •        Esc   Zavřít celou obrazovku";
        PreviewKeyDown+=(s,e)=>{
            if(e.IsRepeat)return;
            if(e.Key==System.Windows.Input.Key.Space){Toggle();e.Handled=true;}
            if(e.Key==System.Windows.Input.Key.F11 || e.Key==System.Windows.Input.Key.Escape){
                bool full=WindowStyle!=WindowStyle.None && e.Key==System.Windows.Input.Key.F11;
                WindowState=WindowState.Normal; WindowStyle=full?WindowStyle.None:WindowStyle.SingleBorderWindow;
                if(full)WindowState=WindowState.Maximized;
            }
        };
        plan=Parse(DefaultPlan); seconds=Duration;
        try{
            if(File.Exists(file)){
                var lines=File.ReadAllLines(file);
                var p=Parse(string.Join("\n",lines.Skip(2)));
                int i=int.Parse(lines[0]), left=int.Parse(lines[1]);
                if(i<0||i>=p.Count||left<0)throw new FormatException();
                plan=p;index=i;seconds=left;ended=left==0;
            }
        }catch{MessageBox.Show("Uloženou hru nelze načíst. Použiji výchozí strukturu.");}
        try {
            if (File.Exists(StackFile)) {
                int saved;
                if (!StartingStack.TryRead(File.ReadAllText(StackFile), out saved)) throw new FormatException();
                stack = saved;
            }
        } catch {
            MessageBox.Show("Startovní stack se nepodařilo načíst. Použiji 10 000. Hodnotu můžeš změnit tlačítkem Stack.");
        }
        Closing+=delegate{if(phone!=null)phone.Stop();if(local!=null)local.Stop();Save();};
        var timer=new DispatcherTimer{Interval=TimeSpan.FromMilliseconds(100)};
        timer.Tick+=delegate{Tick();};timer.Start();Draw();
    }
    /// <summary>Returns the configured duration of the selected level in seconds.</summary>
    double Duration{get{return plan[index][3]*60;}}
    /// <summary>Derives remaining time from elapsed monotonic stopwatch time.</summary>
    double Remaining{get{return seconds-watch.Elapsed.TotalSeconds;}}
    int lastSaved=-1;
    bool warned;
    /// <summary>Persists clock state and blind structure; warns once on a write failure.</summary>
    void Save(){
        try{
            Directory.CreateDirectory(Path.GetDirectoryName(file));
            File.WriteAllText(file+".tmp",index+"\n"+Math.Max(0,Math.Ceiling(Remaining))+"\n"+PlanText());
            if(File.Exists(file))File.Replace(file+".tmp",file,null);else File.Move(file+".tmp",file);
        }catch{if(!warned){warned=true;MessageBox.Show("Hru se nepodařilo uložit.");}}
    }
    /// <summary>Advances expired levels, periodically saves the clock, and refreshes the UI.</summary>
    void Tick(){
        if(!watch.IsRunning)return;
        if(Remaining<=0){
            while(Remaining<=0 && index+1<plan.Count){index++;seconds+=Duration;}
            if(Remaining<=0){ended=true;seconds=0;watch.Reset();}
            if(sound)System.Media.SystemSounds.Exclamation.Play();
            Save();
        }
        int left=(int)Math.Ceiling(Remaining);
        if(left!=lastSaved && left%5==0){lastSaved=left;Save();}
        Draw();
    }
    /// <summary>Starts or pauses the stopwatch unless the structure has ended.</summary>
    void Toggle(){
        if(ended)return;
        if(watch.IsRunning)watch.Stop();else watch.Start();
        Draw();Save();
    }
    /// <summary>Selects another level while preserving whether the clock is running.</summary>
    void Move(int i){
        if(i<0||i>=plan.Count)return;
        bool run=watch.IsRunning;watch.Reset();index=i;seconds=Duration;ended=false;
        if(run)watch.Start();Draw();Save();
    }
    /// <summary>Adjusts the remaining level time without allowing an active level to expire immediately.</summary>
    void Adjust(int delta){
        if(ended)return;
        seconds=Math.Max(watch.Elapsed.TotalSeconds+1,seconds+delta);Draw();Save();
    }
    /// <summary>Creates the label for a blind level or break.</summary>
    string Info(int[] a){return a[0]==0?"PŘESTÁVKA":a[0]+" / "+a[1]+(a[2]>0?"    BBA "+a[2]:"");}
    /// <summary>Formats remaining seconds as a minutes-and-seconds label.</summary>
    string Time(double t){int n=(int)Math.Max(0,Math.Ceiling(t));return (n/60).ToString("00")+":"+(n%60).ToString("00");}
    /// <summary>Refreshes the displayed level, time, progress, blinds and table statistics.</summary>
    void Draw(){
        var a=plan[index];bool rest=a[0]==0;
        status.Text=ended?"KONEC STRUKTURY":(rest?"PŘESTÁVKA":"LEVEL "+plan.Take(index+1).Count(x=>x[0]>0))+(watch.IsRunning?(rest?"":"   •   HRAJE SE"):"   •   POZASTAVENO");
        clock.Text=Time(Remaining);clock.Foreground=Remaining<=60?Brushes.Orange:Brushes.White;
        progress.Value=Math.Min(1,Math.Max(0,Remaining/Duration));
        blinds.Text=ended?"":rest?"Pauza":Info(a);
        ShowStats(ended?0:a[1]);
        stackLine.Text = "Nový buy-in   " + StartingStack.Format(stack);
        if (!rest && !ended) stackLine.Text += "    •    " + StartingStack.InBlinds(stack, a[1]);
        next.Text=index+1<plan.Count?"Následuje   "+Info(plan[index+1]):"Poslední úsek";
        int b=plan.FindIndex(index+1,x=>x[0]==0);
        if(!rest && b>=0)next.Text+="      •      Přestávka za "+Time(Remaining+plan.Skip(index+1).Take(b-index-1).Sum(x=>60*x[3]));
        play.Content=watch.IsRunning?"Pauza":"Start";play.IsEnabled=!ended;
    }
    /// <summary>Serializes all configured levels for editing and persistence.</summary>
    string PlanText(){return string.Join(Environment.NewLine,plan.Select(a=>string.Join(" ",a)));}
    /// <summary>Validates level rows and enforces the supported break representation.</summary>
    List<int[]> Parse(string input){
        var rows=new List<int[]>();
        foreach(var line in input.Split('\n')){
            if(string.IsNullOrWhiteSpace(line))continue;
            var a=line.Split((char[])null,StringSplitOptions.RemoveEmptyEntries).Select(int.Parse).ToArray();
            if(a.Length!=4||a.Any(x=>x<0)||a[3]<1||a[3]>999||rows.Count>=200||
                (a[0]==0?a[1]!=0||a[2]!=0:a[1]<a[0]))throw new FormatException();
            rows.Add(a);
        }
        if(!rows.Any(a=>a[0]>0))throw new FormatException();
        return rows;
    }
    /// <summary>Opens the starting-stack editor; changes affect subsequent buy-ins.</summary>
    void EditStack() {
        var panel = new StackPanel { Margin = new Thickness(24) };
        var dialog = new Window {
            Owner = this, Title = "Startovní stack", Content = panel,
            Width = 448, SizeToContent = SizeToContent.Height, ResizeMode = ResizeMode.NoResize,
            WindowStartupLocation = WindowStartupLocation.CenterOwner, Background = Background
        };
        panel.Children.Add(new TextBlock {
            Text = "Startovní stack na hráče", Foreground = Brushes.White,
            FontSize = 23, FontWeight = FontWeights.SemiBold
        });
        panel.Children.Add(new TextBlock {
            Text = "Platí pro další nákupy. Dosavadní stacky zůstanou.",
            Foreground = Brushes.LightGray, FontSize = 15, Margin = new Thickness(0,4,0,14)
        });
        var input = new TextBox {
            Text = StartingStack.Format(stack), FontSize = 28, Padding = new Thickness(10,6,10,6),
            MaxLength = 32, HorizontalContentAlignment = HorizontalAlignment.Right
        };
        panel.Children.Add(input);
        var choices = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0,8,0,4) };
        panel.Children.Add(choices);
        foreach (int amount in new int[] {5000,10000,20000,50000}) {
            string label = StartingStack.Format(amount);
            Button preset = Add(choices,label,delegate { input.Text = label; input.SelectAll(); input.Focus(); });
            preset.Padding = new Thickness(11,6,11,6);
            preset.Background = Brushes.LightSteelBlue;
        }
        var preview = new TextBlock { FontSize = 16, TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0,8,0,14) };
        panel.Children.Add(preview);
        var actions = new StackPanel {Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right};
        panel.Children.Add(actions);
        Button cancel = Add(actions,"Zrušit",delegate { dialog.Close(); });
        cancel.Background = Brushes.LightGray;
        cancel.IsCancel = true;
        cancel.Focusable = true;
        Button save = Add(actions,"Uložit",delegate {
            int amount;
            if (!StartingStack.TryRead(input.Text, out amount)) return;
            try { StartingStack.Store(StackFile, amount); }
            catch {
                MessageBox.Show(dialog,"Stack se nepodařilo uložit. Zkontroluj oprávnění k zápisu.","PokerApp");
                return;
            }
            stack = amount; Changed();
            Draw();
            dialog.Close();
        });
        save.IsDefault = true;
        save.Focusable = true;
        int firstBB = plan.First(level => level[1] > 0)[1];
        Action refresh = delegate {
            int amount;
            save.IsEnabled = StartingStack.TryRead(input.Text, out amount);
            preview.Foreground = save.IsEnabled ? mint : Brushes.Orange;
            preview.Text = save.IsEnabled
                ? "V prvním levelu při BB " + StartingStack.Format(firstBB) + "  •  " + StartingStack.InBlinds(amount,firstBB)
                : "Zadej celé číslo od 1 do 2 147 483 647.";
        };
        input.TextChanged += delegate { refresh(); };
        dialog.Loaded += delegate { input.Focus(); input.SelectAll(); };
        refresh();
        dialog.ShowDialog();
    }
    /// <summary>Pauses the clock and opens the blind-structure editor.</summary>
    void Edit(){
        if(watch.IsRunning)Toggle();
        var panel=new DockPanel{Margin=new Thickness(18)};
        var dialog=new Window{Owner=this,Title="Struktura turnaje",Content=panel,Width=490,Height=510,WindowStartupLocation=WindowStartupLocation.CenterOwner};
        var hint=new TextBlock{Text="SB    BB    Big Blind Ante    minuty\nPřestávka na 10 minut = 0 0 0 10",FontSize=17,Margin=new Thickness(5)};
        DockPanel.SetDock(hint,Dock.Top);panel.Children.Add(hint);
        var box=new TextBox{Text=PlanText(),FontFamily=new FontFamily("Consolas"),FontSize=20,AcceptsReturn=true,VerticalScrollBarVisibility=ScrollBarVisibility.Auto};
        var buttons=new StackPanel();DockPanel.SetDock(buttons,Dock.Bottom);panel.Children.Add(buttons);
        Add(buttons,"Uložit a začít od prvního levelu",delegate{
            List<int[]> p;
            try{p=Parse(box.Text);}catch{MessageBox.Show("Zkontroluj čtyři celá čísla na řádku, SB ≤ BB a délku 1 až 999 minut.");return;}
            plan=p;Move(0);dialog.Close();
        });
        panel.Children.Add(box);dialog.ShowDialog();
    }
}
