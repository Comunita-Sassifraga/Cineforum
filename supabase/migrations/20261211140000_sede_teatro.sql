-- Le serate si tengono al Teatro comunale di Ronco Canavese (l'amministrazione
-- può cambiare il luogo di una singola serata).
update public.serate set luogo = 'Teatro comunale di Ronco Canavese' where luogo is null;
