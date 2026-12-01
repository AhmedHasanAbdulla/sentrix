SentriX website - how to publish
================================
Upload EVERYTHING in this folder (index.html at the top level) to your host.
The _build folder is only needed if you want to regenerate the pages.

To change names, links or the domain:
  1. Open _build/config.py and fill in: domain, email, team names/roles/LinkedIn links, YouTube links.
  2. Run:   python3 _build/build.py        (rebuilds the HTML pages)
            python3 _build/datasheets.py   (rebuilds the PDFs with your email/domain)
  (Or ask Claude to do it and send you a new zip.)

GitHub Pages (free hosting)
  1. New PUBLIC repository > Add file > Upload files > drag in everything from this folder > Commit.
  2. Settings > Pages > Deploy from a branch > main, / (root) > Save.
  3. Settings > Pages > Custom domain: www.sentrixfirewall.com > Save.
     (The CNAME file in this folder already says the same.)
  4. At your domain registrar, DNS records:
       A     @    185.199.108.153
       A     @    185.199.109.153
       A     @    185.199.110.153
       A     @    185.199.111.153
       CNAME www  YOUR-GITHUB-USERNAME.github.io
  5. When GitHub shows the domain as working, tick "Enforce HTTPS".

Domain email (free forwarding to Gmail with ImprovMX)
       MX    @    mx1.improvmx.com   priority 10
       MX    @    mx2.improvmx.com   priority 20
       TXT   @    v=spf1 include:spf.improvmx.com ~all

Contact form: uses Web3Forms (free, 250 messages a month). Put the access key
from web3forms.com into "web3forms_key" in _build/config.py and rebuild.
