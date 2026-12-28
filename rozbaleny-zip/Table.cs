using System;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Net.Security;
using System.Security.Cryptography.X509Certificates;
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

public class Seat {
    public string name;
    public int buys;
    public long paid, balance, last;
    public long[] bets;
    public bool folded;
    [ScriptIgnore]
    public long Put { get {return bets.Sum();} }
}
public class Ledger {
    public List<Seat> players=new List<Seat>();
    public int hand=1, phase=0;
    public int[] chips=new int[]{25,100,500,1000,5000};
    public string result="";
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

partial class PokerApp {
    TextBlock stats;
    Ledger table=new Ledger();
    bool tableError;
    static readonly JavaScriptSerializer json=new JavaScriptSerializer();
    string LedgerFile {get{return Path.Combine(Path.GetDirectoryName(file),"table.json");}}
    string revision=Guid.NewGuid().ToString("N");
    Stack<Ledger> undo=new Stack<Ledger>();
    TableHost local, phone;
    void LoadTable(){
        try{
            if(File.Exists(LedgerFile)){
                var saved=json.Deserialize<Ledger>(File.ReadAllText(LedgerFile));
                saved.Check();table=saved;
            }
        }catch{tableError=true;MessageBox.Show("Nelze načíst "+LedgerFile+". Evidence je uzamčená, aby nedošlo ke ztrátě dat.");}
    }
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
    void Changed(){revision=Guid.NewGuid().ToString("N");}
    void OpenTable(){
        if(tableError)return;
        try{
            if(local==null)local=new TableHost(this,IPAddress.Loopback);
            Process.Start(local.Url);
        }catch(Exception e){MessageBox.Show(e.Message);}
    }
    void Mobile(bool isCamera){
        if(tableError)return;
        var panel=new StackPanel{Margin=new Thickness(22)};
        var dlg=new Window{Owner=this,Title=isCamera?"Živá kamera":"Připojit mobil",Content=panel,Width=530,SizeToContent=SizeToContent.Height,WindowStartupLocation=WindowStartupLocation.CenterOwner};
        string info=isCamera?"Vyber adresu PC na domácí Wi-Fi. Po zapnutí se v prohlížeči na PC otevře mapa stolu s QR kódem pro kameru. Mobil musí být ve stejné síti.":
            "Vyber adresu počítače na domácí Wi-Fi. Kdo zná odkaz nebo QR kód, může upravovat stůl. Přenos HTTP není šifrovaný. Používej jen důvěryhodnou soukromou síť.";
        panel.Children.Add(new TextBlock{Text=info,TextWrapping=TextWrapping.Wrap,FontSize=16,Margin=new Thickness(0,0,0,12)});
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
        TableHost current=isCamera?camera:phone;
        string route=isCamera?"/camera":"/control";
        Button toggle=null,show=null;
        Action refresh=delegate{
            list.IsEnabled=current==null;
            toggle.Content=current==null?"Zapnout a zobrazit QR kód":"Odpojit";
            toggle.IsEnabled=current!=null||list.Items.Count>0;
            show.IsEnabled=current!=null;
            url.Text=current!=null?current.Url:list.Items.Count==0?"Chybí připojení k soukromé síti.":"Přístup je vypnutý";
        };
        toggle=Add(panel,"",delegate{
            try{
                if(current!=null){current.Stop();current=null;}
                else if(list.SelectedItem!=null)current=new TableHost(this,(IPAddress)list.SelectedItem,isCamera);
                if(isCamera){link.Clear();camera=current;}else phone=current;
                if(current!=null)OpenPanel(route);
            }catch(Exception e){MessageBox.Show(e.Message);}
            refresh();
        });
        show=Add(panel,isCamera?"Otevřít kameru a QR kód":"Zobrazit QR kód",()=>OpenPanel(route));
        refresh();dlg.ShowDialog();
    }
}

// One short HTTP request per connection. A random fragment key is sent only in a header.
class TableHost {
    readonly PokerApp app;
    readonly TcpListener listener;
    readonly string address,key,page;
    readonly Dictionary<string, string> videoAssets = new Dictionary<string, string>(StringComparer.Ordinal);
    volatile bool stopped;
    readonly X509Certificate2 certificate;
    string Origin {get{return (certificate==null?"http://":"https://")+address;}}
    public string Url {get{return Origin+"/#"+key;}}
    public TableHost(PokerApp window,IPAddress ip,bool isCamera=false){
        app=window;
        page=ReadResource(isCamera?"live/phone.html":"table.html");
        if(isCamera){
            certificate=CameraLink.Certificate(ip);
            videoAssets.Add("/live/rtc.js",ReadResource("live/rtc.js"));
        }else if(IPAddress.IsLoopback(ip)){
            videoAssets.Add("/camera",ReadResource("live/desk.html"));
            videoAssets.Add("/control",ReadResource("live/desk.html"));
            foreach(string name in new[]{"desk.js","tracker.js","rtc.js","qr.js","desk.css","mount.html"})
                videoAssets.Add("/live/"+name,ReadResource("live/"+name));
            foreach(string name in new[]{"index.html","style.css","chips.js","app.js"})
                videoAssets.Add("/video/"+name,ReadResource("video/"+name));
        }
        var bytes=new byte[16];
        using(var rng=new System.Security.Cryptography.RNGCryptoServiceProvider())rng.GetBytes(bytes);
        key=BitConverter.ToString(bytes).Replace("-","").ToLowerInvariant();
        listener=new TcpListener(ip,0);listener.Start(10);
        address=listener.LocalEndpoint.ToString();
        new Thread(Listen){IsBackground=true}.Start();
    }
    static string ReadResource(string name){
        using(var stream=typeof(TableHost).Assembly.GetManifestResourceStream(name)){
            if(stream==null)throw new FileNotFoundException("Chybí součást aplikace: "+name);
            using(var reader=new StreamReader(stream))return reader.ReadToEnd();
        }
    }
    public void Stop(){stopped=true;listener.Stop();if(certificate!=null)certificate.Dispose();}
    void Listen(){
        while(!stopped){
            try{
                var client=listener.AcceptTcpClient();
                ThreadPool.QueueUserWorkItem(delegate(object state){Serve((TcpClient)state);},client);
            }catch{break;}
        }
    }
    void Serve(TcpClient c){
        using(c)try{
            c.ReceiveTimeout=4000;c.SendTimeout=4000;
            using(Stream stream=OpenStream(c)){
            var h=new StringBuilder();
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
            string result,type="application/json",frames="DENY";
            var request=lines[0].Split(' ');
            string video;
            if(lines[0]=="GET / HTTP/1.1"){result=page;type="text/html";}
            else if(request.Length==3 && request[0]=="GET" && request[2]=="HTTP/1.1" &&
                    videoAssets.TryGetValue(request[1],out video)){
                result=video;
                string path=request[1];
                if(path=="/camera"||path=="/control")frames="DENY";else frames="SAMEORIGIN";
                type=path.EndsWith(".js",StringComparison.Ordinal)?"text/javascript":
                    path.EndsWith(".css",StringComparison.Ordinal)?"text/css":"text/html";
            }
            else{
                if(headers["X-Key"]!=key || (headers.ContainsKey("Origin") && headers["Origin"]!=Origin))return;
                if(request.Length!=3||request[2]!="HTTP/1.1")return;
                string path=request[1];
                if(path!="/signal" && path!="/pair" && path!="/api")return;
                if(certificate!=null && path!="/signal")return;
                string body=null;
                if(request[0]=="POST"){
                    int count=int.Parse(headers["Content-Length"]);if(count<=0||count>100000)return;
                    byte[] data=new byte[count];int offset=0;
                    while(offset<count){int n=stream.Read(data,offset,count-offset);if(n==0)return;offset+=n;}
                    body=Encoding.UTF8.GetString(data);
                }else if(request[0]!="GET")return;
                result=(string)app.Dispatcher.Invoke(new Func<string>(delegate{
                    if(stopped)return "{}";
                    return path=="/api"?app.Exchange(body):app.Pairing(path,body,this);
                }));
            }
            var output=Encoding.UTF8.GetBytes(result);
            var head=Encoding.ASCII.GetBytes("HTTP/1.1 200 OK\r\nContent-Type: "+type+"; charset=utf-8\r\nCache-Control: no-store\r\nX-Frame-Options: "+frames+"\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\nContent-Length: "+output.Length+"\r\n\r\n");
            stream.Write(head,0,head.Length);stream.Write(output,0,output.Length);
            }
        }catch(Exception){/* Disconnected, invalid or unauthorised request. */}
    }
    Stream OpenStream(TcpClient client){
        if(certificate==null)return client.GetStream();
        var secure=new SslStream(client.GetStream(),false);
        secure.AuthenticateAsServer(certificate,false,System.Security.Authentication.SslProtocols.Tls12,false);
        return secure;
    }
}
