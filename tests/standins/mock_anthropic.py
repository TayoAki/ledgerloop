# Minimal stand-in for Anthropic's Messages API (streaming and not), for local tests only.
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
LOG=open("/tmp/mock_anthropic.log","a")
def last_user_text(body):
    for m in reversed(body.get("messages",[])):
        if m.get("role")=="user":
            c=m.get("content")
            if isinstance(c,str): return c
            return " ".join(p.get("text","") for p in c if isinstance(p,dict) and p.get("type")=="text")
    return ""
class H(BaseHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    def log_message(self,*a): pass
    def do_GET(self):
        b=json.dumps({"data":[{"id":"claude-sonnet-5-5","type":"model","display_name":"mock"}],"has_more":False}).encode()
        self.send_response(200); self.send_header("Content-Type","application/json"); self.send_header("Content-Length",str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_POST(self):
        n=int(self.headers.get("Content-Length",0)); body=json.loads(self.rfile.read(n) or b"{}")
        u=last_user_text(body); LOG.write(json.dumps({"path":self.path,"user":u[:20000],"system":str(body.get("system"))[:300],"tools":len(body.get("tools",[]))})+"\n"); LOG.flush()
        first=u.split("\n")[0][:120]; ctx="yes" if "LedgerLoop context" in u else "no"
        text=f"Mock answer from the stand-in model. You asked: \"{first}\". Screen context received: {ctx}."
        if "ledgerloop-report" in u:
            import re
            steps=re.findall(r"^\d+\. (.+?) \((\w+)\)", u, re.M)
            followed="yes" if "Last time this was done well" in u else "no"
            rep={"summary":f"Mock run finished. Followed the saved method: {followed}.","steps":[{"step":l,"status":"needs_approval" if k=="approval" else "done","did":f"Mock: handled {l.lower()}","tools":["composio-quickbooks/QUICKBOOKS_GET_REPORT_TRIAL_BALANCE"] if k=="tool" else []} for l,k in steps],"followups":["Review and approve the package"]}
            text="I worked through the workflow.\n\n```ledgerloop-report\n"+json.dumps(rep)+"\n```"
        if "ledgerloop-workflow" in u and "workflow" in first.lower() and "ledgerloop-report" not in u:
            wf={"name":"Answer new inquiries","category":"Mock New Category" if "new category" in first.lower() else "","worksOn":"business","stages":[],"trigger":"A new inquiry email","steps":[{"label":"Read the inquiry","detail":"Pull out what they want and when"},{"label":"Draft a reply","detail":"Answer from the price list and offer two times"}],"job":"Read each new inquiry, work out what they need, and draft a friendly reply from the price list that offers two appointment times.","approve":"the reply is sent","guardrail":"No discounts","apps":["gmail","slack"]}
            text="Here's a workflow for that.\n\n```ledgerloop-workflow\n"+json.dumps(wf)+"\n```"
        if not body.get("stream"):
            b=json.dumps({"id":"msg_mock","type":"message","role":"assistant","model":body.get("model"),"content":[{"type":"text","text":text}],"stop_reason":"end_turn","stop_sequence":None,"usage":{"input_tokens":10,"output_tokens":20}}).encode()
            self.send_response(200); self.send_header("Content-Type","application/json"); self.send_header("Content-Length",str(len(b))); self.end_headers(); self.wfile.write(b); return
        self.send_response(200); self.send_header("Content-Type","text/event-stream"); self.send_header("Cache-Control","no-cache"); self.send_header("Connection","close"); self.end_headers()
        def ev(t,d): self.wfile.write(f"event: {t}\ndata: {json.dumps(d)}\n\n".encode()); self.wfile.flush()
        ev("message_start",{"type":"message_start","message":{"id":"msg_mock","type":"message","role":"assistant","model":body.get("model"),"content":[],"stop_reason":None,"stop_sequence":None,"usage":{"input_tokens":10,"output_tokens":1}}})
        ev("content_block_start",{"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}})
        for i in range(0,len(text),24): ev("content_block_delta",{"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":text[i:i+24]}})
        ev("content_block_stop",{"type":"content_block_stop","index":0})
        ev("message_delta",{"type":"message_delta","delta":{"stop_reason":"end_turn","stop_sequence":None},"usage":{"output_tokens":20}})
        ev("message_stop",{"type":"message_stop"})
        self.close_connection=True
ThreadingHTTPServer(("0.0.0.0",8099),H).serve_forever()
