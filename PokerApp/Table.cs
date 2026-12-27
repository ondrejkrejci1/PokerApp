using System;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Net.NetworkInformation;
using System.Text;
using System.Linq;
using System.Collections.Generic;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Diagnostics;

/// <summary>Represents a player, contributions across four streets and remaining chip balance.</summary>
public class Seat {
    public string name;
    public int buys;
    public long paid, balance, last;
    public long[] bets;
    public bool folded;
    [ScriptIgnore]
    /// <summary>The total chips contributed to the current hand; not stored separately.</summary>
    public long Put { get {return bets.Sum();} }
}
/// <summary>Represents a complete serializable table snapshot.</summary>
public class Ledger {
    public List<Seat> players=new List<Seat>();
    public int hand=1, phase=0;
    public int[] chips=new int[]{25,100,500,1000,5000};
    public string result="";
    /// <summary>Validates limits and verifies that paid chips equal balances plus recorded contributions.</summary>
    public void Check(){
        if(players.Count>60 || hand<1 || phase<0 || phase>3 || chips.Length<1 || chips.Length>12 ||
           chips.Any(x=>x<=0) || result.Length>5000)throw new FormatException();
        foreach(var p in players){
            if(String.IsNullOrWhiteSpace(p.name)||p.name.Length>28||p.buys<1||p.buys>9999||
               p.paid<1||p.paid>22000000000000L||p.balance<0||p.bets.Length!=4||p.bets.Any(x=>x<0))
                throw new FormatException();
        }
        if(players.Sum(p=>p.paid)!=players.Sum(p=>checked(p.balance+p.Put)))throw new FormatException();
    }
}

/// <summary>Implements persistent table state and the browser-host integration for the desktop window.</summary>
partial class PokerApp {
    TextBlock stats;
    Ledger table=new Ledger();
    bool tableError;
    static readonly JavaScriptSerializer json=new JavaScriptSerializer();
    string LedgerFile {get{return Path.Combine(Path.GetDirectoryName(file),"table.json");}}
    string revision=Guid.NewGuid().ToString("N");
    Stack<Ledger> undo=new Stack<Ledger>();
    TableHost local, phone;
    /// <summary>Restores the ledger and locks table editing if existing data is not readable.</summary>
    void LoadTable(){
        try{
            if(File.Exists(LedgerFile)){
                var saved=json.Deserialize<Ledger>(File.ReadAllText(LedgerFile));
                saved.Check();table=saved;
            }
        }catch{tableError=true;MessageBox.Show("Nelze načíst "+LedgerFile+". Evidence je uzamčená, aby nedošlo ke ztrátě dat.");}
    }
    /// <summary>Updates the desktop display using the current ledger snapshot.</summary>
    void ShowStats(int bb){
        if(tableError){stats.Text="Evidence stolu není dostupná";return;}
        var seats=table.players;
        int n=seats.Count(p=>p.balance+p.Put>0);
        long total=seats.Sum(p=>p.paid);
        if(n==0){stats.Text="Hráči a buy-iny   •   Nastav v nabídce Stůl";return;}
        decimal avg=(decimal)total/n;
        stats.Text=String.Format(System.Globalization.CultureInfo.GetCultureInfo("cs-CZ"),
            "Hráči  {0}/{1}     •     Buy-iny  {2}     •     Průměr  {3:N0}",n,seats.Count,seats.Sum(p=>p.buys),avg);
        if(bb>0) stats.Text+="  ("+(avg/bb).ToString("0.#")+" BB)";
        if(seats.Any(p=>p.Put>0))stats.Text+="     •     Pot  "+seats.Sum(p=>p.Put).ToString("N0");
    }
    // Called on the WPF dispatcher. Only accept writes based on the latest snapshot.
    /// <summary>Processes revision-checked requests on the dispatcher and returns the authoritative state.</summary>
    internal string Exchange(string body){
        string error="";
        try{
            if(body!=null){
                int split=body.IndexOf('\n');
                if(split<0 || body.Substring(0,split)!=revision) error="Stůl se změnil. Zkontroluj údaje a opakuj akci.";
                else{
                    string payload=body.Substring(split+1);
                    bool back=payload=="undo";
                    var nextTable=back?undo.Peek():json.Deserialize<Ledger>(payload);
                    nextTable.Check();
                    string path=LedgerFile;
                    Directory.CreateDirectory(Path.GetDirectoryName(path));
                    File.WriteAllText(path+".tmp",json.Serialize(nextTable));
                    if(File.Exists(path))File.Replace(path+".tmp",path,path+".bak");else File.Move(path+".tmp",path);
                    if(back)undo.Pop();
                    else{
                        undo.Push(table);
                        if(undo.Count>50)undo=new Stack<Ledger>(undo.Take(50).Reverse());
                    }
                    table=nextTable;Changed();Draw();
                }
            }
        }catch{error="Změnu se nepodařilo uložit. Zkontroluj hodnoty a oprávnění k zápisu.";}
        return json.Serialize(new {table=table,rev=revision,stack=stack,bb=plan[index][1],sb=plan[index][0],
            ante=plan[index][2],canUndo=undo.Count>0,error=error});
    }
    /// <summary>Invalidates outstanding clients by assigning a fresh revision identifier.</summary>
    void Changed(){revision=Guid.NewGuid().ToString("N");}
    /// <summary>Starts a loopback-only browser host and opens it in the default browser.</summary>
    void OpenTable(){
        if(tableError)return;
        try{
            if(local==null)local=new TableHost(this,IPAddress.Loopback);
            Process.Start(local.Url);
        }catch(Exception e){MessageBox.Show(e.Message);}
    }
    /// <summary>Lets the operator explicitly enable or stop a private-LAN browser host.</summary>
    void Mobile(){
        if(tableError)return;
        var panel=new StackPanel{Margin=new Thickness(22)};
        var dlg=new Window{Owner=this,Title="Připojit mobil",Content=panel,Width=530,SizeToContent=SizeToContent.Height,WindowStartupLocation=WindowStartupLocation.CenterOwner};
        panel.Children.Add(new TextBlock{Text="Vyber adresu počítače na domácí Wi-Fi. Na mobilu ve stejné síti otevři uvedený odkaz. Kdo ho zná, může upravovat stůl. Přenos HTTP není šifrovaný. Používej jen důvěryhodnou soukromou síť.",TextWrapping=TextWrapping.Wrap,FontSize=16,Margin=new Thickness(0,0,0,12)});
        var list=new ComboBox{FontSize=18};
        foreach(var nic in NetworkInterface.GetAllNetworkInterfaces().Where(n=>n.OperationalStatus==OperationalStatus.Up))
            foreach(var u in nic.GetIPProperties().UnicastAddresses){
                var b=u.Address.GetAddressBytes();
                if(b.Length==4 && (b[0]==10 || b[0]==192&&b[1]==168 || b[0]==172&&b[1]>=16&&b[1]<=31))list.Items.Add(u.Address);
            }
        if(list.Items.Count>0)list.SelectedIndex=0;
        panel.Children.Add(list);
        var url=new TextBox{IsReadOnly=true,FontSize=19,Padding=new Thickness(6),Margin=new Thickness(0,10,0,10)};
        panel.Children.Add(url);
        Button toggle=null;
        Action refresh=delegate{
            list.IsEnabled=phone==null;
            toggle.Content=phone==null?"Zapnout přístup z mobilu":"Odpojit mobil";
            url.Text=phone!=null?phone.Url:list.Items.Count==0?"Chybí připojení k soukromé síti.":"Přístup je vypnutý";
        };
        toggle=Add(panel,"",delegate{
            try{
                if(phone!=null){phone.Stop();phone=null;}
                else if(list.SelectedItem!=null)phone=new TableHost(this,(IPAddress)list.SelectedItem);
            }catch(Exception e){MessageBox.Show(e.Message);}
            refresh();
        });
        refresh();dlg.ShowDialog();
    }
}

// One short HTTP request per connection. A random fragment key is sent only in a header.
/// <summary>Serves the embedded page and a revision-checked JSON exchange endpoint over local HTTP.</summary>
class TableHost {
    readonly PokerApp app;
    readonly TcpListener listener;
    readonly string address,key,page;
    volatile bool stopped;
    /// <summary>Returns the session URL with its secret key in the URL fragment.</summary>
    public string Url {get{return "http://"+address+"/#"+key;}}
    /// <summary>Loads the embedded page, generates a session key and starts a background listener.</summary>
    public TableHost(PokerApp window,IPAddress ip){
        app=window;
        using(var reader=new StreamReader(typeof(TableHost).Assembly.GetManifestResourceStream("table.html")))page=reader.ReadToEnd();
        var bytes=new byte[9];
        using(var rng=new System.Security.Cryptography.RNGCryptoServiceProvider())rng.GetBytes(bytes);
        key=BitConverter.ToString(bytes).Replace("-","").ToLowerInvariant();
        listener=new TcpListener(ip,0);listener.Start(10);
        address=listener.LocalEndpoint.ToString();
        new Thread(Listen){IsBackground=true}.Start();
    }
    /// <summary>Stops accepting connections; stopped hosts no longer dispatch table writes.</summary>
    public void Stop(){stopped=true;listener.Stop();}
    /// <summary>Accepts client connections and dispatches each to a thread-pool worker.</summary>
    void Listen(){
        while(!stopped){
            try{
                var client=listener.AcceptTcpClient();
                ThreadPool.QueueUserWorkItem(delegate(object state){Serve((TcpClient)state);},client);
            }catch{break;}
        }
    }
    /// <summary>Parses one bounded HTTP request, validates its origin/key and sends a no-cache response.</summary>
    void Serve(TcpClient c){
        using(c)try{
            c.ReceiveTimeout=4000;c.SendTimeout=4000;
            var stream=c.GetStream();var h=new StringBuilder();
            while(h.Length<8192){
                int b=stream.ReadByte();if(b<0)return;
                h.Append((char)b);
                if(b==10 && h.Length>=4 && h.ToString(h.Length-4,4)=="\r\n\r\n")break;
            }
            if(h.Length>=8192)return;
            var lines=h.ToString().Split(new string[]{"\r\n"},StringSplitOptions.RemoveEmptyEntries);
            var headers=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
            foreach(string header in lines.Skip(1)){
                int i=header.IndexOf(':');if(i<1)return;
                headers.Add(header.Substring(0,i),header.Substring(i+1).Trim());
            }
            if(headers["Host"]!=address || headers.ContainsKey("Transfer-Encoding"))return;
            string result,type="application/json";
            if(lines[0]=="GET / HTTP/1.1"){result=page;type="text/html";}
            else{
                if(headers["X-Key"]!=key || (headers.ContainsKey("Origin") && headers["Origin"]!="http://"+address))return;
                string body=null;
                if(lines[0]=="POST /api HTTP/1.1"){
                    int count=int.Parse(headers["Content-Length"]);if(count<=0||count>100000)return;
                    byte[] data=new byte[count];int offset=0;
                    while(offset<count){int n=stream.Read(data,offset,count-offset);if(n==0)return;offset+=n;}
                    body=Encoding.UTF8.GetString(data);
                }else if(lines[0]!="GET /api HTTP/1.1")return;
                result=(string)app.Dispatcher.Invoke(new Func<string>(delegate{return stopped?"{}":app.Exchange(body);}));
            }
            var output=Encoding.UTF8.GetBytes(result);
            var head=Encoding.ASCII.GetBytes("HTTP/1.1 200 OK\r\nContent-Type: "+type+"; charset=utf-8\r\nCache-Control: no-store\r\nX-Frame-Options: DENY\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\nContent-Length: "+output.Length+"\r\n\r\n");
            stream.Write(head,0,head.Length);stream.Write(output,0,output.Length);
        }catch(Exception){/* Disconnected, invalid or unauthorised request. */}
    }
}
