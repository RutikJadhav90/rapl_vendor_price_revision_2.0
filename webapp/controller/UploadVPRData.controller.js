sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (Controller, JSONModel, MessageBox, MessageToast) {
    "use strict";

    return Controller.extend("vendorpricerevision2.0.controller.UploadVPRData", {

        onInit: function () {
            var oModel = new JSONModel({ vprData: [], columns: [] });
            this.getView().setModel(oModel, "vprModel");
            var oUIModel = new JSONModel({ 
                showExtraColumns: false ,
                showConfirm: false 
            });
            this.getView().setModel(oUIModel, "ui");
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("RouteView1");                
        },

        onConfirm: function () {
            var oModel = this.getOwnerComponent().getModel("stepModel");
            oModel.setProperty("/step2", true);
            MessageToast.show("Confirm Successfully");
            this.getView().getModel("ui").setProperty("/showConfirm", false);
            // this.getOwnerComponent().getRouter().navTo("VPRApproval");
            // MessageToast.show("Confirmed Successfully",{
            //         onClose: () => {
            //             this.getOwnerComponent().getRouter().navTo("VPRApproval");
            //         }
            //     }
            // );
        },
        
        onFileChange: function (oEvent) {
            var that = this;
            var oFile = oEvent.getParameter("files")[0];
            if (!oFile) {
                return;
            }
            this.byId("fileNameText").setText(oFile.name);
            this.byId("fileNameText").setVisible(true);
            var reader = new FileReader();
            reader.onload = function (e) {
                var data = new Uint8Array(e.target.result);
                var workbook = XLSX.read(data, { type: "array" });
                var sheetName = workbook.SheetNames[0];
                var worksheet = workbook.Sheets[sheetName];
                var jsonData = XLSX.utils.sheet_to_json(worksheet);
                that._buildTable(jsonData);
            };
            reader.readAsArrayBuffer(oFile);
        },

        _buildTable: function (aData) {

            var that = this;
            var oModel = this.getView().getModel("vprModel");

            var totalGRN = 0;
            var totalMiro = 0;
            var totalInvAmt = 0;
            var totalInvTotal = 0;
            var totaldeltaAmt =0;

            var normalizedData = aData
                .filter(function(row){
                    return (row["Company Code"] || "").toLowerCase() !== "total"
                        && Number(row["GRN QTY"]) === Number(row["Miro QTY"]);
                })
                .map(function(row) {

                    var grn = Number(row["GRN QTY"]) || 0;
                    var miro = Number(row["Miro QTY"]) || 0;
                    var invAmt = Number(row["Inv Amt w/o Tax"]) || 0;
                    var totalAmt = Number(row["Total Inv Amount"]) || 0;

                    var poPrice = Number(row["Po Net Price"]) || 0;
                    var newPrice = Number(row["New Price"]) || 0;
                    var purRetQty = Number(row["Purchase Return Qty"]) || 0;

                    var CMiroRate = invAmt !== 0 ? (invAmt / miro).toFixed(2) : "0.00";

                    var priceDiff = "";
                    var deltaAmt = "";

                    if (newPrice) {
                        priceDiff = newPrice - poPrice;

                        if (purRetQty > 0) {
                            var effectiveQty = grn - purRetQty;
                            deltaAmt = priceDiff * effectiveQty;
                        } else {
                            deltaAmt = priceDiff * grn;
                        }
                    }

                    totalGRN += grn;
                    totalMiro += miro;
                    totalInvAmt += invAmt;
                    totalInvTotal += totalAmt;
                    totaldeltaAmt += deltaAmt;

                    return {
                        CompanyCode: row["Company Code"] || "",
                        Plant: row["Plant"] || "",
                        GRNNo: row["GRN No"] || "",
                        GRNNoItem: row["GRN No Item"] || "",
                        GRNPOSTINGDATE: that.formatExcelDate(row["GRN Pstg Date"]),
                        GRNQTY: grn,
                        PONO: row["PO NO"] || "",
                        PODATE: that.formatExcelDate(row["PO Date"]),
                        POItem: row["PO Item"] || "",
                        Supplier: row["Supplier"] || "",
                        SupllerInvoiceNo: row["Supller Invoice No"] || "",
                        SupllerInvoiceDate: that.formatExcelDate(row["Supplier Invoice Date"]),
                        MiroDocNo: row["Miro Doc No"] || "",
                        MiroPostingDate: that.formatExcelDate(row["Miro Posting Date"]),
                        FiscalYear: row["Fiscal Year"] || "",
                        MaterialNo: row["Material No"] || "",
                        MaterialDescription: row["Material Description"] || "",
                        MiroQTY: miro,
                        BaseUnit: row["Base Unit"] || "",
                        PoNetPrice: row["Po Net Price"] || "",
                        MiroRate: CMiroRate,
                        PurRetQty: row["Pur Ret Qty"] || "",
                        Remarks: "",
                        NewPrice: row["New Price"] || "",
                        PriceDiff: priceDiff !== "" ? priceDiff : "",
                        DeltaAmt: deltaAmt !== "" ? deltaAmt : "",
                        CondType: "PPR0",
                        CondFromDate: "",
                        CondToDate: "",
                        PoPriceUnit: row["Po Price Unit"] || "",
                        TaxCode: row["Invoice Tax Code"] || "",
                        POTaxCode: row["PO Tax Code"] || "",
                        InvAmtwoTax: invAmt,
                        InvCGSTAmount: row["Inv CGST Amount"] || "",
                        InvSGSTAmount: row["Inv SGST Amount"] || "",
                        InvIGSTAmount: row["Inv IGST Amount"] || "",
                        TotalInvAmount: totalAmt,
                        BusinessPlace: row["Business Place"] || "",
                        IsSubsequentDebitORCredit: row["Is Subsequent Debit OR Credit"] || "",
                        POStatus: row["PO Status"] || ""
                    };
                })

            normalizedData.push({
                CompanyCode: "Total",
                GRNQTY: totalGRN,
                MiroQTY: totalMiro,
                InvAmtwoTax: totalInvAmt,
                TotalInvAmount: totalInvTotal,
                DeltaAmt: totaldeltaAmt
            });
            oModel.setProperty("/vprData", normalizedData);
        },

        onToggleColumns: function () {

            var oUIModel = this.getView().getModel("ui");
            var current = oUIModel.getProperty("/showExtraColumns");

            oUIModel.setProperty("/showExtraColumns", !current);

        },

        Decimal: function (value) {
            if (value === null || value === undefined || value === "") {
                return "";
            }
            var num = Number(value);
            if (isNaN(num)) {
                return value;
            }
            return num.toFixed(2);
        },

        formatExcelDate: function (value) {

            if (!value) return "";
            if (typeof value === "string" && !isNaN(value)) {
                value = Number(value);
            }
            if (typeof value === "number") {

                var utc_days = Math.floor(value - 25569);
                var utc_value = utc_days * 86400;
                var date = new Date(utc_value * 1000);

                var day = ("0" + date.getDate()).slice(-2);
                var month = ("0" + (date.getMonth() + 1)).slice(-2);
                var year = date.getFullYear();

                return day + "." + month + "." + year;
            }
            var d = new Date(value);
            if (!isNaN(d)) {
                var day = ("0" + d.getDate()).slice(-2);
                var month = ("0" + (d.getMonth() + 1)).slice(-2);
                var year = d.getFullYear();
                return day + "." + month + "." + year;
            }
            return "";
        },

        onPriceSubmit: function (oEvent) {

            var oInput = oEvent.getSource();
            var oContext = oInput.getBindingContext("vprModel");
            var oModel = this.getView().getModel("vprModel");
            var sPath = oContext.getPath();
            var oRow = oContext.getObject();

            var newPrice = Number(oInput.getValue()) || 0;
            var poPrice = Number(oRow.PoNetPrice) || 0;
            var grnQty = Number(oRow.GRNQTY) || 0;
            var PurRetQty = oRow.PurRetQty ? Number(oRow.PurRetQty) : 0;

            if (!newPrice) {
                oModel.setProperty(sPath + "/PriceDiff", "");
                oModel.setProperty(sPath + "/DeltaAmt", "");
                this._updateTotals();
                return;
            }

            var priceDiff = newPrice - poPrice;
            var deltaAmt;

            if (PurRetQty > 0) {
                var effectiveQty = grnQty - PurRetQty;
                deltaAmt = priceDiff * effectiveQty;
            } else {
                deltaAmt = priceDiff * grnQty;
            }

            oModel.setProperty(sPath + "/PriceDiff", priceDiff.toFixed(2));
            oModel.setProperty(sPath + "/DeltaAmt", deltaAmt.toFixed(2));
            this._updateTotals(); 
        },
        
        _updateTotals: function () {

            var oModel = this.getView().getModel("vprModel");
            var aData = oModel.getProperty("/vprData");

            var totalDelta = 0;

            aData.forEach(function (row) {
                if (row.CompanyCode !== "Total") {
                    totalDelta += parseFloat(row.DeltaAmt) || 0;
                }
            });

            var totalIndex = aData.findIndex(function (row) {
                return row.CompanyCode === "Total";
            });

            if (totalIndex !== -1) {
                oModel.setProperty("/vprData/" + totalIndex + "/DeltaAmt", totalDelta.toFixed(2));
            }
        },

        onCreateAmmendmentNumber: function () {

            var that = this;
            var oLocalModel = this.getView().getModel("vprModel");
            var aData = oLocalModel.getProperty("/vprData");

            var aValidData = aData.filter(function(row){
                return row.CompanyCode !== "Total";
            });

            for (var i = 0; i < aValidData.length; i++) {

                var row = aValidData[i];

                if (!row.NewPrice || !row.PriceDiff || !row.DeltaAmt || !row.CondType) {
                    MessageBox.error("Please Fill All Mandatory Fields (NewPrice, PriceDiff, DeltaAmt, CondType) Before Creating VPR Number...");
                    return;
                }

                if (row.PurRetQty && (!row.Remarks || row.Remarks.trim() === "")) {
                    MessageBox.error("Please Enter Reason Or Invoice PurRetQty is Provided...");
                    return;
                }
            }

            sap.ui.core.BusyIndicator.show(0);

            var plantCode = aData[0].Plant || "000";

            var oDate = new Date();
            var day = String(oDate.getDate()).padStart(2, '0');
            var month = String(oDate.getMonth() + 1).padStart(2, '0');
            var year = oDate.getFullYear();

            var baseNumber = plantCode + day + month + year;

            var oDataModel = this.getView().getModel("YY1_NEWVPRCBO_CDS");

            oDataModel.read("/YY1_NEWVPRCBO", {
                filters: [new sap.ui.model.Filter("VPRNO", sap.ui.model.FilterOperator.StartsWith, baseNumber)],
                success: function (oData) {

                    var maxSerial = 0;

                    oData.results.forEach(function (item) {

                        var serialPart = item.VPRNO.slice(-3);
                        var serialNum = parseInt(serialPart, 10);

                        if (serialNum > maxSerial) {
                            maxSerial = serialNum;
                        }
                    });

                    var nextSerial = String(maxSerial + 1).padStart(3, "0");
                    var poamNumber = baseNumber + nextSerial;

                    var finaldata = [];

                    var aValidData = aData.filter(function(row){
                        return row.CompanyCode !== "Total";
                    });

                    aValidData.forEach(function (data) {

                        if (data.CompanyCode === "TOTAL") return; 

                        var item = {
                            "VPRNO": poamNumber,
                            "CompanyCode": data.CompanyCode,
                            "Plant": data.Plant,
                            "GRNNO": data.GRNNo,
                            "GRNNOItem": data.GRNNoItem,
                            "GRNPstgDate": data.GRNPOSTINGDATE,
                            "GRNQty": String(data.GRNQTY || ""),
                            "PoNo": data.PONO,
                            "PoDate": data.PODATE,
                            "PoItemNo": data.POItem,
                            "Supplier": data.Supplier,
                            "SupllerInvoiceNo": data.SupllerInvoiceNo,
                            "SupplierInvoiceDate": data.SupllerInvoiceDate,
                            "MIRODocNo": data.MiroDocNo,
                            "MIROPstgDt": data.MiroPostingDate,
                            "FiscalYear": data.FiscalYear,
                            "MaterialNo": data.MaterialNo,
                            "MaterialDesc": (data.MaterialDescription || "").substring(0, 20),
                            "MIROQTY": String(data.MiroQTY || ""),
                            "BaseUnit": data.BaseUnit,
                            "PONetPrice": String(data.PoNetPrice || ""),
                            "MiroRate": String(data.MiroRate || ""),
                            "PurRetQty": String(data.PurRetQty || ""),
                            "Remark": data.Remarks,
                            "NewPrice": String(data.NewPrice || ""),
                            "PriceDiff": String(data.PriceDiff || ""),
                            "DeltaAmt": String(data.DeltaAmt || ""),
                            "CondType": data.CondType,
                            "CondFromDt": data.CondFromDate,
                            "CondTODt": data.CondToDate,
                            "POPriceUnit": data.PoPriceUnit,
                            "TaxCode": data.TaxCode,
                            "POTaxCode": data.POTaxCode,
                            "InvAmtwoTax": String(data.InvAmtwoTax || ""),
                            "InvCGSTAmount": String(data.InvCGSTAmount || ""),
                            "InvSGSTAmount": String(data.InvSGSTAmount || ""),
                            "InvIGSTAmount": String(data.InvIGSTAmount || ""),
                            "TotalInvAmt": String(data.TotalInvAmount || ""),
                            "BusinessPlace": data.BusinessPlace,
                            "IsSubsequentDebitORCredit": data.IsSubsequentDebitORCredit,
                            "POStatus": data.POStatus,
                            "PurchaseApproved": "false",
                            "ParkApproved": "false",
                            "PostApproved": "false"
                        };
                        finaldata.push(item);
                    });

                    const seen = new Set();
                    const uniqueData = [];

                    finaldata.forEach(function (item) {
                        const key = [
                            item.PoNo,item.Supplier,item.GRNNO,item.GRNNOItem
                        ].join("|");

                        if (!seen.has(key)) {
                            seen.add(key);
                            uniqueData.push(item);
                        }
                    });

                    that.createMultipleData("YY1_NEWVPRCBO_CDS", "YY1_NEWVPRCBO", uniqueData)
                        .then(function (result) {
                            sap.ui.core.BusyIndicator.hide();
                            if (result.failed.length > 0) {
                                var aMessages = result.failed.map(function (err) {
                                    try {
                                        var oError = JSON.parse(err.responseText);
                                        return oError.error.message.value;
                                    } catch (e) {
                                        return err.message || "Unknown error occurred";
                                    }
                                });
                                MessageBox.error(aMessages.join("\n"));
                            } else {
                                MessageBox.success("Created " + result.succeeded.length +" Entries With VPR NO " + poamNumber,
                                    {
                                        onClose: function () {
                                            that._clearData();
                                            that.getView().getModel("ui").setProperty("/showConfirm", true);
                                        }
                                    }
                                );
                            }
                        });
                },
                error: function () {
                    sap.ui.core.BusyIndicator.hide();
                    MessageBox.error("Error reading VPR numbers");
                }
            });
        },

        _clearData: function () {
            let oModel = this.getView().getModel("vprModel");
            if (oModel) {
                oModel.setData({});
                oModel.refresh(true);
            }
        },

        createMultipleData: function (modelName, entitySetPath, payloadArray) {
            return new Promise((resolve, reject) => {
                
                if (!entitySetPath) {
                    reject("entitySetPath is undefined");
                    return;
                }

                if (!Array.isArray(payloadArray) || payloadArray.length === 0) {
                    reject("payload is invalid");
                    return;
                }
                if (!entitySetPath.startsWith("/")) {
                    entitySetPath = "/" + entitySetPath;
                }

                let oModel = modelName
                    ? this.getView().getModel(modelName)
                    : this.getView().getModel();

                let aPromises = payloadArray.map(payload => {
                    return new Promise((res, rej) => {
                        oModel.create(entitySetPath, payload, {
                            method: "POST",
                             success: function (oData) {
                                res(oData);
                            },
                            error: function (oError) {
                                console.error(oError);
                                rej(oError);
                            }
                        });
                    });
                });

                Promise.allSettled(aPromises)
                    .then(results => {
                        let succeeded = results.filter(r => r.status === "fulfilled");
                        let failed = results.filter(r => r.status === "rejected");

                        resolve({
                            succeeded: succeeded.map(r => r.value),
                            failed: failed.map(r => r.reason),
                            total: payloadArray.length
                        });
                    });
            });
        }
    });
});